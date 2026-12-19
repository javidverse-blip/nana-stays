import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bath,
  BedDouble,
  CalendarDays,
  Check,
  ChefHat,
  ChevronDown,
  CircleCheck,
  DoorOpen,
  House,
  MapPin,
  Menu,
  MessageSquare,
  Phone,
  Refrigerator,
  ShieldCheck,
  Sofa,
  Sparkles,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type BookingForm = {
  fullName: string;
  email: string;
  checkIn: string;
  checkOut: string;
  guests: string;
  specialRequests: string;
};

type GalleryItem = {
  title: string;
  description: string;
  image: string;
  position: string;
};

type Amenity = {
  title: string;
  description: string;
  icon: LucideIcon;
};

type FormErrors = Partial<Record<keyof BookingForm, string>>;

const RATE_PER_NIGHT = 3000;
const ownerPhone = '+254 701 544 593';

const amenities: Amenity[] = [
  { title: 'One bedroom', description: 'A calm, private retreat for your stay.', icon: BedDouble },
  { title: 'Cozy living', description: 'Relaxed lounge with a smart TV.', icon: Sofa },
  { title: 'Equipped kitchen', description: 'Cook comfortably with the essentials close by.', icon: ChefHat },
  { title: 'Clean bathroom', description: 'Fresh, bright, and thoughtfully kept.', icon: Bath },
  { title: 'Free Wi-Fi', description: 'Stay connected while you settle in.', icon: Wifi },
  { title: 'Lift access', description: 'Convenient elevator access to the 5th floor.', icon: DoorOpen },
  { title: 'Fridge & microwave', description: 'Easy everyday storage and reheating.', icon: Refrigerator },
  { title: 'Safe & secure', description: 'A comfortable place to unwind with peace of mind.', icon: ShieldCheck },
];

const gallery: GalleryItem[] = [
  { title: 'Living room', description: 'A warm lounge for slow mornings and easy evenings.', image: '/living-room.jpeg', position: '50% 42%' },
  { title: 'Living room detail', description: 'Comfortable seating, a coffee table, and smart TV.', image: '/livingroom-detail.jpeg', position: '50% 48%' },
  { title: 'Bedroom', description: 'A restful bedroom with crisp linens and soft accents.', image: '/bed-room.jpeg', position: '50% 45%' },
  { title: 'Kitchen', description: 'A practical kitchen ready for simple home cooking.', image: '/kit-chen.jpeg', position: '50% 45%' },
  { title: 'Cooking essentials', description: 'Cooker and everyday kitchen details at a glance.', image: '/cooking-essentials.jpeg', position: '50% 48%' },
  { title: 'Bathroom', description: 'A clean, bright bathroom to refresh after the day.', image: '/bath-room.jpeg', position: '50% 48%' },
];

const initialForm: BookingForm = {
  fullName: '',
  email: '',
  checkIn: '',
  checkOut: '',
  guests: '1',
  specialRequests: '',
};

function getNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  const difference = end - start;
  return difference > 0 ? Math.round(difference / 86_400_000) : 0;
}

function formatCurrency(value: number): string {
  return `KSh ${value.toLocaleString('en-KE')}`;
}

function formatDate(value: string): string {
  if (!value) return 'Not selected';
  return new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}

function App() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedGallery, setSelectedGallery] = useState<GalleryItem | null>(null);
  const [form, setForm] = useState<BookingForm>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const nights = useMemo(() => getNights(form.checkIn, form.checkOut), [form.checkIn, form.checkOut]);
  const estimatedTotal = nights * RATE_PER_NIGHT;
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!selectedGallery) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedGallery(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGallery]);

  const updateField = (field: keyof BookingForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError('');
    setIsSubmitted(false);
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Please enter your full name.';
    else if (form.fullName.trim().length > 120) nextErrors.fullName = 'Please keep your name under 120 characters.';
    if (!form.email.trim()) nextErrors.email = 'Please enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) nextErrors.email = 'Please enter a valid email address.';
    else if (form.email.trim().length > 160) nextErrors.email = 'Please keep your email under 160 characters.';
    if (!form.checkIn) nextErrors.checkIn = 'Please choose a check-in date.';
    else if (form.checkIn < today) nextErrors.checkIn = 'Check-in cannot be in the past.';
    if (!form.checkOut) nextErrors.checkOut = 'Please choose a check-out date.';
    else if (form.checkIn && nights < 1) nextErrors.checkOut = 'Check-out must be after check-in.';
    if (!Number.isInteger(Number(form.guests)) || Number(form.guests) < 1 || Number(form.guests) > 20) nextErrors.guests = 'Please choose between 1 and 20 guests.';
    if (form.specialRequests.length > 2000) nextErrors.specialRequests = 'Please keep requests under 2,000 characters.';
    return nextErrors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    setIsSubmitted(false);

    try {
      if (!supabase) {
        setSubmitError('Booking requests are temporarily unavailable. Please call Nana Stays directly.');
        return;
      }

      const { data, error } = await supabase.functions.invoke('submit-booking', {
        body: {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          checkIn: form.checkIn,
          checkOut: form.checkOut,
          guests: Number(form.guests),
          specialRequests: form.specialRequests.trim(),
        },
      });

      if (error || !data?.ok) {
        setSubmitError('We could not send your request right now. Please try again or call Nana Stays directly.');
        return;
      }

      setIsSubmitted(true);
      setForm(initialForm);
      setErrors({});
    } catch {
      setSubmitError('We could not send your request right now. Please try again or call Nana Stays directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <header className={`site-header ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="container nav-wrap">
          <a className="brand" href="#home" onClick={() => setIsMenuOpen(false)} aria-label="Nana Stays home">
            <span className="brand-mark"><House size={18} strokeWidth={2.4} /></span>
            <span><strong>Nana Stays</strong><small>Feel at home</small></span>
          </a>
          <nav className={`main-nav ${isMenuOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
            {['Home', 'About', 'Amenities', 'Gallery'].map((item) => (
              <a key={item} href={`#${item.toLowerCase()}`} onClick={() => setIsMenuOpen(false)}>{item}</a>
            ))}
          </nav>
          <a className="button button-gold nav-cta" href="#book">Book your stay <ArrowRight size={16} /></a>
          <button className="menu-toggle" type="button" onClick={() => setIsMenuOpen((open) => !open)} aria-label={isMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={isMenuOpen}>
            {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-orb hero-orb-one" />
          <div className="hero-orb hero-orb-two" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <div className="eyebrow light-eyebrow"><Sparkles size={14} /> Modern furnished stay in Utawala</div>
              <h1>Come in. <em>Slow down.</em> Feel at home.</h1>
              <p className="hero-lede">A warm, thoughtfully furnished one-bedroom stay at Piah Plaza, created for comfortable nights and easy days in Utawala.</p>
              <div className="hero-actions">
                <a className="button button-gold" href="#book">Book your stay <ArrowRight size={17} /></a>
                <a className="text-link light-link" href="#gallery">Explore the space <ChevronDown size={16} /></a>
              </div>
              <div className="hero-details">
                <div className="price-lockup"><span>From</span><strong>{formatCurrency(RATE_PER_NIGHT)}</strong><small>per night</small></div>
                <div className="hero-detail-divider" />
                <div className="hero-detail"><MapPin size={17} /><span><strong>Utawala</strong><small>Piah Plaza, 5th floor</small></span></div>
                <div className="hero-detail"><BedDouble size={17} /><span><strong>1 bedroom</strong><small>Modern furnished BnB</small></span></div>
              </div>
            </div>
            <div className="hero-image-wrap">
              <div className="hero-image-frame">
                <img src="/living-room.jpeg" alt="Furnished living room at Nana Stays" />
              </div>
              <div className="hero-stamp"><span>Comfort</span><b>•</b><span>Cleanliness</span><b>•</b><span>Modern style</span></div>
              <div className="hero-note"><CircleCheck size={18} /><span><strong>Lift access</strong><small>Easy arrival on the 5th floor</small></span></div>
            </div>
          </div>
        </section>

        <section className="trust-strip" aria-label="Property highlights">
          <div className="container trust-items">
            <div><Check size={16} /><span>Prime location</span></div>
            <div><Check size={16} /><span>Affordable rates</span></div>
            <div><Check size={16} /><span>Ideal for short & long stays</span></div>
          </div>
        </section>

        <section className="section about-section" id="about">
          <div className="container about-grid">
            <div className="about-visual">
              <div className="about-photo"><img src="/livingroom-detail.jpeg" alt="Couch and coffee table in the Nana Stays living room" /></div>
              <div className="about-badge"><span>01</span><strong>Stay easy.</strong><small>Rest well. Feel welcome.</small></div>
            </div>
            <div className="section-copy">
              <div className="eyebrow"><span /> About Nana Stays</div>
              <h2>A little more comfort in every detail.</h2>
              <p>Nana Stays is a modern furnished one-bedroom BnB in Utawala, set on the 5th floor of Piah Plaza. It brings together the everyday things that make a stay feel effortless: a cozy living room, a practical kitchen, a clean bathroom, and the ease of lift access.</p>
              <p className="muted-copy">Whether you are visiting for a short reset or settling in for longer, the space is designed to feel welcoming from the moment you arrive.</p>
              <div className="address-line"><MapPin size={18} /><span><strong>Piah Plaza, 5th Floor</strong><small>Utawala · Above I&amp;M Plaza opposite AP</small></span></div>
              <a className="text-link dark-link" href="#amenities">See everything included <ArrowRight size={16} /></a>
            </div>
          </div>
        </section>

        <section className="section amenities-section" id="amenities">
          <div className="container">
            <div className="section-heading centered-heading">
              <div className="eyebrow"><span /> Made for feeling settled</div>
              <h2>Everything you need, right where you need it.</h2>
              <p>Thoughtful essentials, relaxed spaces, and a convenient location for a stay that feels simple.</p>
            </div>
            <div className="amenities-grid">
              {amenities.map(({ title, description, icon: Icon }) => (
                <article className="amenity-card" key={title}>
                  <div className="amenity-icon"><Icon size={22} strokeWidth={1.7} /></div>
                  <div><h3>{title}</h3><p>{description}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section gallery-section" id="gallery">
          <div className="container">
            <div className="gallery-heading">
              <div>
                <div className="eyebrow"><span /> Take a look around</div>
                <h2>Your next easy stay starts here.</h2>
              </div>
              <p>Take a closer look at the rooms and thoughtful details waiting for you. Tap any photo to see it full size.</p>
            </div>
            <div className="gallery-grid">
              {gallery.map((item, index) => (
                <button className={`gallery-card gallery-card-${index + 1}`} type="button" key={item.title} onClick={() => setSelectedGallery(item)} aria-label={`View ${item.title} photo`}>
                  <img src={item.image} alt={item.title} style={{ objectPosition: item.position }} />
                  <span className="gallery-overlay"><strong>{item.title}</strong><small>View photo <ArrowRight size={14} /></small></span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="booking-section" id="book">
          <div className="container booking-grid">
            <div className="booking-intro">
              <div className="eyebrow light-eyebrow"><span /> Make it yours</div>
              <h2>Plan the stay you have been looking forward to.</h2>
              <p>Send a booking request and Nana Stays will review availability before confirming your reservation.</p>
              <div className="booking-rate"><span>Nightly rate</span><strong>{formatCurrency(RATE_PER_NIGHT)}</strong><small>Simple, comfortable, and transparent.</small></div>
              <div className="booking-contact"><Phone size={18} /><span>Questions first?<strong>{ownerPhone}</strong><small>Call or WhatsApp</small></span></div>
            </div>
            <div className="booking-card">
              {isSubmitted ? (
                <div className="success-state">
                  <div className="success-icon"><CircleCheck size={30} /></div>
                  <div className="eyebrow success-eyebrow">Request received</div>
                  <h3>Your stay request is on its way.</h3>
                  <p>We have sent your request details to Nana Stays and an acknowledgement to your email. Your dates are pending owner review and are not confirmed yet.</p>
                  <button className="button button-navy" type="button" onClick={() => setIsSubmitted(false)}>Send another request <ArrowRight size={16} /></button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="form-heading"><div><span className="form-kicker">Booking request</span><h3>Tell us about your stay.</h3></div><span className="pending-pill">Pending review</span></div>
                  <div className="form-grid">
                    <label className="field field-full">Full name *<input type="text" value={form.fullName} onChange={(event) => updateField('fullName', event.target.value)} placeholder="Your full name" autoComplete="name" minLength={2} maxLength={120} required aria-invalid={Boolean(errors.fullName)} />{errors.fullName && <small className="field-error">{errors.fullName}</small>}</label>
                    <label className="field field-full">Email address *<input type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} placeholder="you@example.com" autoComplete="email" maxLength={160} required aria-invalid={Boolean(errors.email)} />{errors.email && <small className="field-error">{errors.email}</small>}</label>
                    <label className="field">Check-in *<span className="input-with-icon"><CalendarDays size={16} /><input type="date" min={today} value={form.checkIn} onChange={(event) => updateField('checkIn', event.target.value)} required aria-invalid={Boolean(errors.checkIn)} /></span>{errors.checkIn && <small className="field-error">{errors.checkIn}</small>}</label>
                    <label className="field">Check-out *<span className="input-with-icon"><CalendarDays size={16} /><input type="date" min={form.checkIn || today} value={form.checkOut} onChange={(event) => updateField('checkOut', event.target.value)} required aria-invalid={Boolean(errors.checkOut)} /></span>{errors.checkOut && <small className="field-error">{errors.checkOut}</small>}</label>
                    <label className="field field-full">Number of guests *<span className="input-with-icon"><Users size={16} /><input type="number" min="1" max="20" step="1" value={form.guests} onChange={(event) => updateField('guests', event.target.value)} required aria-invalid={Boolean(errors.guests)} /></span>{errors.guests && <small className="field-error">{errors.guests}</small>}</label>
                    <label className="field field-full">Additional message <span className="optional-label">Optional</span><span className="input-with-icon textarea-icon"><MessageSquare size={16} /><textarea value={form.specialRequests} onChange={(event) => updateField('specialRequests', event.target.value)} placeholder="Anything you would like us to know?" rows={3} maxLength={2000} aria-invalid={Boolean(errors.specialRequests)} /></span>{errors.specialRequests && <small className="field-error">{errors.specialRequests}</small>}</label>
                  </div>

                  <div className="summary-card">
                    <div className="summary-top"><span>Your stay summary</span><strong>{nights > 0 ? `${nights} ${nights === 1 ? 'night' : 'nights'}` : 'Choose your dates'}</strong></div>
                    <div className="summary-row"><span>Guest</span><strong>{form.fullName || 'Your name'} · {form.guests || '1'} guest{Number(form.guests) === 1 ? '' : 's'}</strong></div>
                    <div className="summary-row"><span>Dates</span><strong>{formatDate(form.checkIn)} — {formatDate(form.checkOut)}</strong></div>
                    <div className="summary-total"><span>Estimated total</span><strong>{estimatedTotal > 0 ? formatCurrency(estimatedTotal) : '—'}</strong></div>
                  </div>
                  {submitError && <div className="form-alert" role="alert">{submitError}</div>}
                  <button className="button button-gold submit-button" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Sending request…' : 'Send booking request'} {!isSubmitting && <ArrowRight size={17} />}</button>
                  <p className="form-note"><ShieldCheck size={14} /> Your request is private and only used to respond to your stay enquiry.</p>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand"><a className="brand brand-light" href="#home"><span className="brand-mark"><House size={18} strokeWidth={2.4} /></span><span><strong>Nana Stays</strong><small>Feel at home</small></span></a><p>Comfort, cleanliness, and modern style in the heart of Utawala.</p></div>
          <div className="footer-column"><span className="footer-title">Explore</span><a href="#about">About</a><a href="#amenities">Amenities</a><a href="#gallery">Gallery</a><a href="#book">Book now</a></div>
          <div className="footer-column"><span className="footer-title">Find us</span><span>Piah Plaza, 5th Floor</span><span>Utawala, Nairobi</span><a href="tel:+254701544593"><Phone size={14} /> {ownerPhone}</a><a href="tel:+254727734975"><Phone size={14} /> +254 727 734 975</a></div>
          <div className="footer-cta"><span className="footer-title">Ready to settle in?</span><p>Send a request and make your next stay feel easy.</p><a className="button button-gold" href="#book">Book your stay <ArrowRight size={16} /></a></div>
        </div>
        <div className="container footer-bottom"><span>© {new Date().getFullYear()} Nana Stays. All rights reserved.</span><span>Designed by <a href="https://javidverse.com" target="_blank" rel="noreferrer">JavidVerse</a> · Email us at <a href="mailto:javidverse@gmail.com">javidverse@gmail.com</a></span></div>
      </footer>

      {selectedGallery && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${selectedGallery.title} photo`} onClick={() => setSelectedGallery(null)}>
          <div className="lightbox-content" onClick={(event) => event.stopPropagation()}>
            <button className="lightbox-close" type="button" onClick={() => setSelectedGallery(null)} aria-label="Close photo"><X size={20} /></button>
            <img src={selectedGallery.image} alt={selectedGallery.title} style={{ objectPosition: selectedGallery.position }} />
            <div className="lightbox-caption"><div><strong>{selectedGallery.title}</strong><span>{selectedGallery.description}</span></div><span>Nana Stays · Utawala</span></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
