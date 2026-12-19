import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const OWNER_EMAIL = "elijahmacharia44@gmail.com";
const NIGHTLY_RATE = 3000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

type BookingPayload = {
  fullName?: unknown;
  email?: unknown;
  checkIn?: unknown;
  checkOut?: unknown;
  guests?: unknown;
  specialRequests?: unknown;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    };
    return entities[character];
  });
}

function calculateNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  const difference = end - start;
  return difference > 0 ? Math.round(difference / 86_400_000) : 0;
}

function displayDate(value: string): string {
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

function emailHtml(heading: string, fullName: string, email: string, checkIn: string, checkOut: string, guests: number, nights: number, specialRequests: string, estimatedTotal: number, isOwner: boolean): string {
  const safeName = escapeHtml(fullName);
  const safeEmail = escapeHtml(email);
  const safeRequests = escapeHtml(specialRequests || "None provided");
  return `<div style="background:#fbf4e4;padding:32px 16px;font-family:Arial,sans-serif;color:#1a2941"><div style="max-width:600px;margin:0 auto;background:#fffcf4;border:1px solid #eadfc8;border-radius:16px;overflow:hidden"><div style="background:#0b2348;padding:28px 30px;color:#fff"><div style="color:#f9d96c;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Nana Stays</div><h1 style="margin:10px 0 0;font-family:Georgia,serif;font-size:30px;font-weight:normal">${heading}</h1></div><div style="padding:30px"><p style="font-size:16px;line-height:1.6">Hello ${safeName},</p><p style="font-size:14px;line-height:1.7;color:#4a576d">${isOwner ? "A new booking request has been submitted and is waiting for your review." : "Thank you for choosing Nana Stays. We have received your booking request."}</p><div style="border:1px solid #eadfc8;border-radius:10px;padding:18px;margin:22px 0"><p style="margin:0 0 10px;font-size:12px;color:#748096;text-transform:uppercase;letter-spacing:1px">Stay details</p><p style="margin:7px 0;font-size:14px"><strong>Guest:</strong> ${safeName}</p><p style="margin:7px 0;font-size:14px"><strong>Email:</strong> ${safeEmail}</p><p style="margin:7px 0;font-size:14px"><strong>Check-in:</strong> ${displayDate(checkIn)}</p><p style="margin:7px 0;font-size:14px"><strong>Check-out:</strong> ${displayDate(checkOut)}</p><p style="margin:7px 0;font-size:14px"><strong>Guests:</strong> ${guests}</p><p style="margin:7px 0;font-size:14px"><strong>Nights:</strong> ${nights}</p><p style="margin:7px 0;font-size:14px"><strong>Estimated total:</strong> KSh ${estimatedTotal.toLocaleString("en-KE")}</p><p style="margin:7px 0 0;font-size:14px"><strong>Special requests:</strong> ${safeRequests}</p></div><p style="font-size:13px;line-height:1.7;color:#4a576d">${isOwner ? "Please contact the guest after reviewing availability. This request is not a confirmed reservation yet." : "Your request is pending owner review. The stay is not confirmed until Nana Stays replies with availability."}</p><p style="margin:26px 0 0;color:#748096;font-size:12px">Piah Plaza, 5th Floor · Utawala</p></div></div></div>`;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const payload = await request.json() as BookingPayload;
    const fullName = typeof payload.fullName === "string" ? payload.fullName.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const checkIn = typeof payload.checkIn === "string" ? payload.checkIn : "";
    const checkOut = typeof payload.checkOut === "string" ? payload.checkOut : "";
    const guests = typeof payload.guests === "number" ? payload.guests : Number(payload.guests);
    const specialRequests = typeof payload.specialRequests === "string" ? payload.specialRequests.trim() : "";

    if (fullName.length < 2 || fullName.length > 120 || !EMAIL_PATTERN.test(email) || email.length > 160 || !DATE_PATTERN.test(checkIn) || !DATE_PATTERN.test(checkOut) || !Number.isInteger(guests) || guests < 1 || guests > 20 || specialRequests.length > 2000) {
      return jsonResponse({ error: "Please check the booking details and try again." }, 400);
    }

    const nights = calculateNights(checkIn, checkOut);
    if (nights < 1) return jsonResponse({ error: "Check-out must be after check-in." }, 400);

    const estimatedTotal = nights * NIGHTLY_RATE;
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const resendFromEmail = Deno.env.get("RESEND_FROM_EMAIL");
    if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !resendFromEmail) return jsonResponse({ error: "Booking delivery is temporarily unavailable." }, 503);

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: requestRow, error: insertError } = await supabase.from("booking_requests").insert({
      full_name: fullName,
      email,
      check_in: checkIn,
      check_out: checkOut,
      guests,
      special_requests: specialRequests || null,
      nights,
      estimated_total: estimatedTotal,
      status: "pending",
    }).select("id").maybeSingle();

    if (insertError || !requestRow) return jsonResponse({ error: "Booking delivery is temporarily unavailable." }, 503);

    const ownerEmail = emailHtml("New booking request", fullName, email, checkIn, checkOut, guests, nights, specialRequests, estimatedTotal, true);
    const guestEmail = emailHtml("Your request is received", fullName, email, checkIn, checkOut, guests, nights, specialRequests, estimatedTotal, false);
    const sendEmail = async (to: string, subject: string, html: string): Promise<boolean> => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: resendFromEmail, to: [to], subject, html }),
      });
      return response.ok;
    };

    const [ownerSent, guestSent] = await Promise.all([
      sendEmail(OWNER_EMAIL, `New Nana Stays booking request · ${fullName}`, ownerEmail),
      sendEmail(email, "Nana Stays booking request received", guestEmail),
    ]);

    if (!ownerSent || !guestSent) return jsonResponse({ error: "Booking delivery is temporarily unavailable." }, 502);
    return jsonResponse({ ok: true, requestId: requestRow.id });
  } catch (error) {
    console.error("submit-booking failed", error);
    return jsonResponse({ error: "Booking delivery is temporarily unavailable." }, 500);
  }
});
