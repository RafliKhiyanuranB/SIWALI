-- SIWALI Laboratorium Teknik Informatika UTM
-- Migration 001: Core Schema, Indexes, Grants, Triggers, and RLS Policies

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

-- 1. Core Tables
CREATE TABLE public.labs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  room text NOT NULL,
  coordinator_name text
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nim text UNIQUE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'calon' CHECK (role IN ('calon', 'anggota', 'panitia', 'pengurus')),
  angkatan integer,
  semester integer,
  ipk numeric(3, 2),
  phone text,
  homebase_lab_id bigint REFERENCES public.labs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX profiles_homebase_lab_id_idx ON public.profiles (homebase_lab_id);
CREATE INDEX profiles_role_idx ON public.profiles (role);

CREATE TABLE public.recruitment_periods (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  academic_year text NOT NULL,
  semester_label text NOT NULL,
  status text NOT NULL CHECK (status IN ('DRAFT', 'OPEN', 'SELEKSI', 'VERIFIKASI', 'ESKALASI_0_LOLOS', 'CLOSED')),
  registration_start timestamptz NOT NULL,
  registration_end timestamptz NOT NULL,
  min_ipk numeric(3, 2) NOT NULL DEFAULT 3.00,
  min_semester integer NOT NULL DEFAULT 3,
  quota_target integer NOT NULL DEFAULT 24,
  passing_score numeric(5, 2) NOT NULL DEFAULT 75.00,
  selection_group_prefix text NOT NULL DEFAULT 'Kelompok Seleksi',
  group_channel_url text NOT NULL,
  day1_date date NOT NULL,
  day2_date date NOT NULL,
  day3_date date NOT NULL,
  day1_location text NOT NULL,
  day2_location text NOT NULL,
  day3_location text NOT NULL,
  document_requirements jsonb NOT NULL,
  rubric_config jsonb NOT NULL,
  mk_selection_open boolean NOT NULL DEFAULT false,
  meetup_schedule text,
  meetup_location text,
  pembekalan_schedule text,
  pembekalan_location text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX recruitment_periods_created_by_idx ON public.recruitment_periods (created_by);
CREATE INDEX recruitment_periods_status_idx ON public.recruitment_periods (status);

CREATE TABLE public.applications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period_id bigint NOT NULL REFERENCES public.recruitment_periods(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nim text NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  angkatan integer NOT NULL,
  semester integer NOT NULL,
  ipk numeric(3, 2) NOT NULL,
  preferred_lab_id bigint REFERENCES public.labs(id) ON DELETE SET NULL,
  motivation text NOT NULL,
  skills jsonb NOT NULL DEFAULT '[]'::jsonb,
  bpmn_state text NOT NULL DEFAULT 'MENUNGGU_VALIDASI',
  validation_result jsonb,
  revision_count integer NOT NULL DEFAULT 0,
  selection_group text,
  test_schedule jsonb,
  day1_attended boolean,
  day1_score numeric(5, 2),
  day1_rubric jsonb,
  day1_notes text,
  day1_graded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  day2_attended boolean,
  day2_score numeric(5, 2),
  day2_rubric jsonb,
  day2_notes text,
  day2_graded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  day3_attended boolean,
  day3_score numeric(5, 2),
  day3_rubric jsonb,
  day3_notes text,
  day3_graded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  total_score numeric(5, 2),
  rank_position integer,
  final_decision text NOT NULL DEFAULT 'PENDING' CHECK (final_decision IN ('PENDING', 'LOLOS', 'TIDAK_LOLOS')),
  final_notes text,
  verified_at timestamptz,
  assigned_homebase_lab_id bigint REFERENCES public.labs(id) ON DELETE SET NULL,
  meetup_confirmed boolean NOT NULL DEFAULT false,
  meetup_confirmed_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, user_id)
);

CREATE INDEX applications_period_id_idx ON public.applications (period_id);
CREATE INDEX applications_user_id_idx ON public.applications (user_id);
CREATE INDEX applications_preferred_lab_id_idx ON public.applications (preferred_lab_id);
CREATE INDEX applications_homebase_lab_id_idx ON public.applications (assigned_homebase_lab_id);
CREATE INDEX applications_day1_graded_by_idx ON public.applications (day1_graded_by);
CREATE INDEX applications_day2_graded_by_idx ON public.applications (day2_graded_by);
CREATE INDEX applications_day3_graded_by_idx ON public.applications (day3_graded_by);

CREATE TABLE public.application_documents (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id bigint NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_key text NOT NULL,
  doc_label text NOT NULL,
  original_filename text NOT NULL,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL,
  is_valid boolean NOT NULL DEFAULT true,
  validation_message text,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, doc_key)
);

CREATE INDEX application_documents_application_id_idx ON public.application_documents (application_id);
CREATE INDEX application_documents_user_id_idx ON public.application_documents (user_id);

CREATE TABLE public.special_escalations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period_id bigint NOT NULL REFERENCES public.recruitment_periods(id) ON DELETE CASCADE,
  triggered_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason text NOT NULL,
  status text NOT NULL CHECK (status IN ('OPEN', 'RESOLVED')),
  resolution_action text CHECK (resolution_action IN ('PERPANJANG_PERIODE', 'REKRUTMEN_SUSULAN', 'PENURUNAN_AMBANG_BATAS')),
  new_registration_end timestamptz,
  resolution_notes text,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX special_escalations_period_id_idx ON public.special_escalations (period_id);
CREATE INDEX special_escalations_triggered_by_idx ON public.special_escalations (triggered_by);
CREATE INDEX special_escalations_resolved_by_idx ON public.special_escalations (resolved_by);

CREATE TABLE public.courses (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  semester_paket integer NOT NULL,
  min_grade text NOT NULL DEFAULT 'B',
  lab_id bigint REFERENCES public.labs(id) ON DELETE SET NULL
);

CREATE INDEX courses_lab_id_idx ON public.courses (lab_id);

CREATE TABLE public.student_course_grades (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id bigint NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  grade text NOT NULL,
  UNIQUE (user_id, course_id)
);

CREATE INDEX student_course_grades_user_id_idx ON public.student_course_grades (user_id);
CREATE INDEX student_course_grades_course_id_idx ON public.student_course_grades (course_id);

CREATE TABLE public.course_schedules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period_id bigint NOT NULL REFERENCES public.recruitment_periods(id) ON DELETE CASCADE,
  course_id bigint NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  class_name text NOT NULL,
  day_of_week text NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  room text NOT NULL,
  quota integer NOT NULL DEFAULT 2,
  min_grade_override text
);

CREATE INDEX course_schedules_period_id_idx ON public.course_schedules (period_id);
CREATE INDEX course_schedules_course_id_idx ON public.course_schedules (course_id);

CREATE TABLE public.assistant_selections (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period_id bigint NOT NULL REFERENCES public.recruitment_periods(id) ON DELETE CASCADE,
  application_id bigint NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  schedule_id bigint NOT NULL REFERENCES public.course_schedules(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('VALID_MENUNGGU_PEMBEKALAN', 'SIAP_BERTUGAS', 'AKTIF_BERTUGAS', 'DIBATALKAN')),
  pembekalan_completed boolean NOT NULL DEFAULT false,
  pembekalan_completed_at timestamptz,
  validation_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX assistant_selections_active_unique_idx
  ON public.assistant_selections (user_id, schedule_id)
  WHERE status != 'DIBATALKAN';
CREATE INDEX assistant_selections_period_id_idx ON public.assistant_selections (period_id);
CREATE INDEX assistant_selections_application_id_idx ON public.assistant_selections (application_id);
CREATE INDEX assistant_selections_user_id_idx ON public.assistant_selections (user_id);
CREATE INDEX assistant_selections_schedule_id_idx ON public.assistant_selections (schedule_id);

CREATE TABLE public.assignment_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sk_number text UNIQUE NOT NULL,
  period_id bigint NOT NULL REFERENCES public.recruitment_periods(id) ON DELETE RESTRICT,
  period_name text NOT NULL,
  academic_year text NOT NULL,
  semester_label text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  nim text NOT NULL,
  assistant_name text NOT NULL,
  homebase_lab_name text NOT NULL,
  course_code text NOT NULL,
  course_name text NOT NULL,
  class_name text NOT NULL,
  schedule_text text NOT NULL,
  room text NOT NULL,
  status text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE INDEX assignment_history_period_id_idx ON public.assignment_history (period_id);
CREATE INDEX assignment_history_user_id_idx ON public.assignment_history (user_id);

CREATE TABLE public.notifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id bigint REFERENCES public.applications(id) ON DELETE CASCADE,
  bpmn_task_id text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  category text NOT NULL CHECK (category IN ('INFO', 'WARNING', 'SUCCESS', 'ERROR')),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_id_idx ON public.notifications (user_id);
CREATE INDEX notifications_application_id_idx ON public.notifications (application_id);

CREATE TABLE public.process_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period_id bigint REFERENCES public.recruitment_periods(id) ON DELETE CASCADE,
  application_id bigint REFERENCES public.applications(id) ON DELETE CASCADE,
  actor_lane text NOT NULL,
  bpmn_node_id text NOT NULL,
  bpmn_node_name text NOT NULL,
  is_automated boolean NOT NULL DEFAULT false,
  duration_ms integer NOT NULL DEFAULT 0,
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX process_events_period_id_idx ON public.process_events (period_id);
CREATE INDEX process_events_application_id_idx ON public.process_events (application_id);

-- 2. Private Role Helpers (never trusting user_metadata)
CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.profiles WHERE id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT role IN ('panitia', 'pengurus') FROM public.profiles WHERE id = (SELECT auth.uid())),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION private.current_user_role(), private.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_user_role(), private.is_staff() TO authenticated;

-- 3. Role Escalation Guard & Auth Signup Trigger
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Allow postgres/service_role (auth.uid() IS NULL) or panitia/pengurus staff
    IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_staff()) THEN
      RAISE EXCEPTION 'Tidak diizinkan mengubah peran akun sendiri.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_role();

CREATE OR REPLACE FUNCTION public.guard_application_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := (current_setting('app.in_bpmn_rpc', true) = '1');
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_staff()) THEN
    IF NEW.day1_attended IS DISTINCT FROM OLD.day1_attended
       OR NEW.day1_score IS DISTINCT FROM OLD.day1_score
       OR NEW.day1_rubric IS DISTINCT FROM OLD.day1_rubric
       OR NEW.day2_attended IS DISTINCT FROM OLD.day2_attended
       OR NEW.day2_score IS DISTINCT FROM OLD.day2_score
       OR NEW.day2_rubric IS DISTINCT FROM OLD.day2_rubric
       OR NEW.day3_attended IS DISTINCT FROM OLD.day3_attended
       OR NEW.day3_score IS DISTINCT FROM OLD.day3_score
       OR NEW.day3_rubric IS DISTINCT FROM OLD.day3_rubric
       OR NEW.total_score IS DISTINCT FROM OLD.total_score
       OR NEW.rank_position IS DISTINCT FROM OLD.rank_position
       OR NEW.final_decision IS DISTINCT FROM OLD.final_decision
       OR NEW.final_notes IS DISTINCT FROM OLD.final_notes
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.assigned_homebase_lab_id IS DISTINCT FROM OLD.assigned_homebase_lab_id THEN
      RAISE EXCEPTION 'Tidak berhak mengubah hasil seleksi atau homebase secara langsung.';
    END IF;

    IF NOT v_in_rpc AND (
       NEW.selection_group IS DISTINCT FROM OLD.selection_group
       OR NEW.test_schedule IS DISTINCT FROM OLD.test_schedule
       OR NEW.validation_result IS DISTINCT FROM OLD.validation_result
       OR NEW.bpmn_state IS DISTINCT FROM OLD.bpmn_state
    ) THEN
      IF NOT (OLD.bpmn_state IN ('DRAFT', 'PERLU_REVISI', 'MENUNGGU_VALIDASI') AND NEW.bpmn_state = 'MENUNGGU_VALIDASI') THEN
        RAISE EXCEPTION 'Perubahan status BPMN hanya boleh melalui prosedur sistem.';
      END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_application_fields
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_application_fields();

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
  v_phone text;
  v_course record;
  v_idx int := 0;
  v_grades text[] := ARRAY['A', 'A-', 'B+', 'B'];
BEGIN
  v_nim := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'nim', '')), '');
  v_name := COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''), split_part(NEW.email, '@', 1));
  v_angkatan := COALESCE(NULLIF(NEW.raw_user_meta_data->>'angkatan', '')::int, 2025);
  v_semester := COALESCE(NULLIF(NEW.raw_user_meta_data->>'semester', '')::int, 3);
  v_ipk := COALESCE(NULLIF(NEW.raw_user_meta_data->>'ipk', '')::numeric(3, 2), 3.50);
  v_phone := COALESCE(NEW.raw_user_meta_data->>'phone', '');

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

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. Explicit Data API Grants (Required on Supabase 2026+)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.labs, public.recruitment_periods TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.labs,
  public.profiles,
  public.recruitment_periods,
  public.applications,
  public.application_documents,
  public.special_escalations,
  public.courses,
  public.student_course_grades,
  public.course_schedules,
  public.assistant_selections,
  public.assignment_history,
  public.notifications,
  public.process_events
TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 5. Enable Row Level Security & Policies
ALTER TABLE public.labs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruitment_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_escalations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_course_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.process_events ENABLE ROW LEVEL SECURITY;

-- labs
CREATE POLICY labs_public_read ON public.labs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY labs_staff_insert ON public.labs FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY labs_staff_update ON public.labs FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY labs_staff_delete ON public.labs FOR DELETE TO authenticated USING ((SELECT private.is_staff()));

-- profiles
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR (SELECT private.is_staff()));
CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id OR (SELECT private.is_staff()))
  WITH CHECK ((SELECT auth.uid()) = id OR (SELECT private.is_staff()));

-- recruitment_periods
CREATE POLICY periods_read ON public.recruitment_periods FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY periods_staff_insert ON public.recruitment_periods FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY periods_staff_update ON public.recruitment_periods FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY periods_staff_delete ON public.recruitment_periods FOR DELETE TO authenticated USING ((SELECT private.is_staff()));

-- applications
CREATE POLICY apps_select ON public.applications FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY apps_insert ON public.applications FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY apps_update ON public.applications FOR UPDATE TO authenticated
  USING (((SELECT auth.uid()) = user_id) OR (SELECT private.is_staff()))
  WITH CHECK (((SELECT auth.uid()) = user_id) OR (SELECT private.is_staff()));

-- application_documents
CREATE POLICY docs_select ON public.application_documents FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY docs_insert ON public.application_documents FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY docs_update ON public.application_documents FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()))
  WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY docs_delete ON public.application_documents FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));

-- special_escalations
CREATE POLICY esc_staff_all ON public.special_escalations FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

-- courses & course_schedules
CREATE POLICY courses_read ON public.courses FOR SELECT TO authenticated USING (true);
CREATE POLICY courses_staff_write ON public.courses FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY schedules_read ON public.course_schedules FOR SELECT TO authenticated USING (true);
CREATE POLICY schedules_staff_write ON public.course_schedules FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

-- student_course_grades
CREATE POLICY grades_select ON public.student_course_grades FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY grades_staff_write ON public.student_course_grades FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

-- assistant_selections
CREATE POLICY selections_select ON public.assistant_selections FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY selections_insert ON public.assistant_selections FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY selections_update ON public.assistant_selections FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()))
  WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY selections_delete ON public.assistant_selections FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));

-- assignment_history (PC-06 permanent archive)
CREATE POLICY history_select ON public.assignment_history FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_staff()));
CREATE POLICY history_insert ON public.assignment_history FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_staff())
    OR (
      (SELECT auth.uid()) = user_id
      AND EXISTS (
        SELECT 1
        FROM public.assistant_selections s
        JOIN public.course_schedules cs ON cs.id = s.schedule_id
        JOIN public.courses c ON c.id = cs.course_id
        WHERE s.user_id = (SELECT auth.uid())
          AND s.period_id = assignment_history.period_id
          AND s.pembekalan_completed = true
          AND c.code = assignment_history.course_code
          AND cs.class_name = assignment_history.class_name
      )
    )
  );

-- notifications
CREATE POLICY notif_select ON public.notifications FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY notif_update ON public.notifications FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY notif_insert ON public.notifications FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_staff()) OR ((SELECT auth.uid()) = user_id AND current_setting('app.in_bpmn_rpc', true) = '1'));

-- process_events
CREATE POLICY events_select ON public.process_events FOR SELECT TO authenticated USING (true);
CREATE POLICY events_insert ON public.process_events FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_staff())
    OR current_setting('app.in_bpmn_rpc', true) = '1'
  );
