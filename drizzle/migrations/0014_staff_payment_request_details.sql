ALTER TABLE public.staff_time_settings
  ADD COLUMN address text,
  ADD COLUMN social_security_number text;

COMMENT ON COLUMN public.staff_time_settings.address IS 'Optional payee address for payment-request PDFs. Uses the existing staff time/pay row access rules.';
COMMENT ON COLUMN public.staff_time_settings.social_security_number IS 'Sensitive optional payee Social Security number. Never include in staff-directory feeds or Excel exports; mask on PDF by default.';