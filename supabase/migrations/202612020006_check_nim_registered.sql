-- Check whether a student NIM is already registered in public.profiles
-- Returns only a boolean without exposing profile PII.
CREATE OR REPLACE FUNCTION public.is_nim_registered(p_nim text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean text := btrim(COALESCE(p_nim, ''));
BEGIN
  IF v_clean = '' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE nim = v_clean
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_nim_registered(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_nim_registered(text) TO anon, authenticated;
