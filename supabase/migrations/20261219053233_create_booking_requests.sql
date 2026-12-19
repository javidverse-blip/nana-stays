/*
# Create Nana Stays booking requests

1. New Tables
- `booking_requests` stores guest-submitted booking requests for Nana Stays.
- `id` is the unique request identifier.
- `full_name` stores the guest's name.
- `email` stores the guest's reply-to address.
- `check_in` and `check_out` store the requested stay dates.
- `guests` stores the requested number of guests.
- `special_requests` stores optional guest notes.
- `nights` stores the server-calculated number of nights.
- `estimated_total` stores the server-calculated total in Kenyan shillings.
- `status` records the owner review state and starts as `pending`.
- `created_at` records when the request was received.

2. Security
- Row level security is enabled on `booking_requests`.
- Anonymous browser roles receive no direct table privileges; all submissions go through the server function.
- The service role can insert and read stored requests for server-side processing.
- Four deny-by-default policies protect the table if a role is granted later.

3. Important Notes
- The server, not the browser, calculates `nights` and `estimated_total`.
- No account or sign-in data is required for guests to submit a request.
*/

CREATE TABLE IF NOT EXISTS public.booking_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  check_in date NOT NULL,
  check_out date NOT NULL,
  guests integer NOT NULL,
  special_requests text,
  nights integer NOT NULL,
  estimated_total integer NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT booking_requests_guests_check CHECK (guests >= 1 AND guests <= 20),
  CONSTRAINT booking_requests_dates_check CHECK (check_out > check_in),
  CONSTRAINT booking_requests_nights_check CHECK (nights >= 1),
  CONSTRAINT booking_requests_total_check CHECK (estimated_total >= 3000),
  CONSTRAINT booking_requests_status_check CHECK (status IN ('pending', 'confirmed', 'declined'))
);

ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.booking_requests FROM anon, authenticated;
GRANT INSERT, SELECT ON TABLE public.booking_requests TO service_role;

DROP POLICY IF EXISTS "Booking requests are not publicly readable" ON public.booking_requests;
CREATE POLICY "Booking requests are not publicly readable"
ON public.booking_requests FOR SELECT
TO anon, authenticated
USING (false);

DROP POLICY IF EXISTS "Booking requests use server intake" ON public.booking_requests;
CREATE POLICY "Booking requests use server intake"
ON public.booking_requests FOR INSERT
TO anon, authenticated
WITH CHECK (false);

DROP POLICY IF EXISTS "Booking requests are not publicly editable" ON public.booking_requests;
CREATE POLICY "Booking requests are not publicly editable"
ON public.booking_requests FOR UPDATE
TO anon, authenticated
USING (false)
WITH CHECK (false);

DROP POLICY IF EXISTS "Booking requests are not publicly removable" ON public.booking_requests;
CREATE POLICY "Booking requests are not publicly removable"
ON public.booking_requests FOR DELETE
TO anon, authenticated
USING (false);

CREATE INDEX IF NOT EXISTS booking_requests_created_at_idx
ON public.booking_requests (created_at DESC);
