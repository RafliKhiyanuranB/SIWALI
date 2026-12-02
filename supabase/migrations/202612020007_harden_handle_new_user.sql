-- Harden handle_new_user() against Indonesian comma decimals (e.g. '3,99') and out-of-range numeric inputs
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_nim text;
  v_name text;
  v_angkatan int;
  v_semester int;
  v_ipk numeric(3, 2);
  v_ipk_raw text;
  v_phone text;
  v_course record;
  v_idx int := 0;
  v_grades text[] := ARRAY['A', 'A-', 'B+', 'B'];
BEGIN
  v_nim := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'nim', '')), '');
  v_name := COALESCE(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''), split_part(NEW.email, '@', 1));
  v_angkatan := LEAST(2035, GREATEST(2015, COALESCE(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'angkatan', '')), '')::int, 2025)));
  v_semester := LEAST(14, GREATEST(1, COALESCE(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'semester', '')), '')::int, 3)));
  v_ipk_raw := replace(btrim(COALESCE(NEW.raw_user_meta_data->>'ipk', '')), ',', '.');
  v_ipk := LEAST(4.00, GREATEST(0.00, COALESCE(NULLIF(v_ipk_raw, '')::numeric(4, 2), 3.50)))::numeric(3, 2);
  v_phone := COALESCE(btrim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), '');

  -- Always enforce least-privilege role 'calon' for new self-registered accounts
  INSERT INTO public.profiles (id, nim, email, full_name, role, angkatan, semester, ipk, phone)
  VALUES (NEW.id, v_nim, NEW.email, v_name, 'calon', v_angkatan, v_semester, v_ipk, v_phone)
  ON CONFLICT (id) DO NOTHING;

  -- Baseline transcript snapshot for downstream MK prerequisite validation
  FOR v_course IN SELECT id FROM public.courses ORDER BY semester_paket ASC LIMIT 4 LOOP
    v_idx := v_idx + 1;
    INSERT INTO public.student_course_grades (user_id, course_id, grade)
    VALUES (NEW.id, v_course.id, v_grades[1 + ((v_idx - 1) % 4)])
    ON CONFLICT (user_id, course_id) DO NOTHING;
  END LOOP;

  RETURN NEW;
END;
$$;
