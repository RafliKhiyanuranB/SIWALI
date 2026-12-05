-- Migration: Production Hardening, Strict Lane RBAC, Atomic Submit/Revalidate, Gating & Self-SK Prevention

-- 1. Strict Lane Role Helpers
CREATE OR REPLACE FUNCTION private.is_panitia()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT role = 'panitia' FROM public.profiles WHERE id = (SELECT auth.uid())),
    false
  );
$$;

CREATE OR REPLACE FUNCTION private.is_pengurus()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT role = 'pengurus' FROM public.profiles WHERE id = (SELECT auth.uid())),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION private.is_panitia(), private.is_pengurus() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_panitia(), private.is_pengurus() TO authenticated;

-- 2. Harden Profile Guard (protect both role and homebase_lab_id from non-pengurus tampering)
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := (current_setting('app.in_bpmn_rpc', true) = '1');
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_pengurus()) AND NOT v_in_rpc THEN
      RAISE EXCEPTION 'Tidak diizinkan mengubah peran akun secara langsung.';
    END IF;
  END IF;
  IF NEW.homebase_lab_id IS DISTINCT FROM OLD.homebase_lab_id THEN
    IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_pengurus()) THEN
      RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak menetapkan homebase lab.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 3. Harden Applications Insert & Update Triggers
CREATE OR REPLACE FUNCTION public.guard_application_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := (current_setting('app.in_bpmn_rpc', true) = '1');
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_staff()) AND NOT v_in_rpc THEN
    IF NEW.bpmn_state NOT IN ('DRAFT', 'MENUNGGU_VALIDASI')
       OR NEW.final_decision <> 'PENDING'
       OR NEW.assigned_homebase_lab_id IS NOT NULL
       OR NEW.meetup_confirmed IS DISTINCT FROM false
       OR NEW.total_score IS NOT NULL
       OR NEW.rank_position IS NOT NULL
       OR NEW.day1_score IS NOT NULL
       OR NEW.day2_score IS NOT NULL
       OR NEW.day3_score IS NOT NULL THEN
      RAISE EXCEPTION 'Tidak berhak menetapkan status seleksi atau nilai saat pendaftaran.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_application_insert
  BEFORE INSERT ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_application_insert();

CREATE OR REPLACE FUNCTION public.guard_application_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := (current_setting('app.in_bpmn_rpc', true) = '1');
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_staff()) AND NOT v_in_rpc THEN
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
       OR NEW.assigned_homebase_lab_id IS DISTINCT FROM OLD.assigned_homebase_lab_id
       OR NEW.selection_group IS DISTINCT FROM OLD.selection_group
       OR NEW.test_schedule IS DISTINCT FROM OLD.test_schedule
       OR NEW.validation_result IS DISTINCT FROM OLD.validation_result
       OR NEW.meetup_confirmed IS DISTINCT FROM OLD.meetup_confirmed
       OR NEW.meetup_confirmed_at IS DISTINCT FROM OLD.meetup_confirmed_at THEN
      RAISE EXCEPTION 'Tidak berhak mengubah hasil seleksi atau homebase secara langsung.';
    END IF;

    IF NEW.bpmn_state IS DISTINCT FROM OLD.bpmn_state THEN
      IF NOT (OLD.bpmn_state IN ('DRAFT', 'PERLU_REVISI', 'MENUNGGU_VALIDASI') AND NEW.bpmn_state = 'MENUNGGU_VALIDASI') THEN
        RAISE EXCEPTION 'Perubahan status BPMN hanya boleh melalui prosedur sistem.';
      END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 4. Guard assistant_selections against self-approval of pembekalan/SK via direct REST
CREATE OR REPLACE FUNCTION public.guard_assistant_selections()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := (current_setting('app.in_bpmn_rpc', true) = '1');
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_pengurus()) THEN
    IF TG_OP = 'INSERT' THEN
      IF NOT v_in_rpc OR NEW.pembekalan_completed IS DISTINCT FROM false OR NEW.status <> 'VALID_MENUNGGU_PEMBEKALAN' THEN
        RAISE EXCEPTION 'Pemilihan MK wajib melalui validasi sistem.';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF OLD.pembekalan_completed = true OR NEW.pembekalan_completed IS DISTINCT FROM OLD.pembekalan_completed OR NEW.status <> 'DIBATALKAN' THEN
        RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak mengesahkan pembekalan dan mengubah status penugasan.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_assistant_selections
  BEFORE INSERT OR UPDATE ON public.assistant_selections
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_assistant_selections();

REVOKE EXECUTE ON FUNCTION
  public.guard_application_insert(),
  public.guard_assistant_selections()
FROM PUBLIC, anon, authenticated;

-- 5. Tighten RLS Policies for Strict Lane Separation & No Student Self-SK Minting
ALTER POLICY labs_staff_insert ON public.labs WITH CHECK ((SELECT private.is_pengurus()));
ALTER POLICY labs_staff_update ON public.labs USING ((SELECT private.is_pengurus())) WITH CHECK ((SELECT private.is_pengurus()));
ALTER POLICY labs_staff_delete ON public.labs USING ((SELECT private.is_pengurus()));

ALTER POLICY periods_staff_insert ON public.recruitment_periods WITH CHECK ((SELECT private.is_panitia()));
ALTER POLICY periods_staff_delete ON public.recruitment_periods USING ((SELECT private.is_panitia()));
ALTER POLICY periods_staff_update ON public.recruitment_periods
  USING ((SELECT private.is_panitia()) OR ((SELECT private.is_pengurus()) AND (SELECT current_setting('app.in_bpmn_rpc', true)) = '1'))
  WITH CHECK ((SELECT private.is_panitia()) OR ((SELECT private.is_pengurus()) AND (SELECT current_setting('app.in_bpmn_rpc', true)) = '1'));

ALTER POLICY schedules_staff_write ON public.course_schedules
  USING ((SELECT private.is_pengurus()))
  WITH CHECK ((SELECT private.is_pengurus()));

ALTER POLICY history_insert ON public.assignment_history
  WITH CHECK ((SELECT private.is_pengurus()));

-- 6. Enforce Period Min IPK & Min Semester in handle_new_user() on Server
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
  v_min_ipk numeric(3, 2);
  v_min_sem int;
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

  SELECT min_ipk, min_semester INTO v_min_ipk, v_min_sem
  FROM public.recruitment_periods
  WHERE status <> 'CLOSED'
  ORDER BY id DESC
  LIMIT 1;

  IF v_min_ipk IS NOT NULL AND v_ipk < v_min_ipk THEN
    RAISE EXCEPTION 'IPK (%) di bawah syarat minimal periode (%).', v_ipk, v_min_ipk;
  END IF;
  IF v_min_sem IS NOT NULL AND v_semester < v_min_sem THEN
    RAISE EXCEPTION 'Semester (%) di bawah syarat minimal periode (Semester %).', v_semester, v_min_sem;
  END IF;

  INSERT INTO public.profiles (id, nim, email, full_name, role, angkatan, semester, ipk, phone)
  VALUES (NEW.id, v_nim, NEW.email, v_name, 'calon', v_angkatan, v_semester, v_ipk, v_phone)
  ON CONFLICT (id) DO NOTHING;

  FOR v_course IN SELECT id FROM public.courses ORDER BY semester_paket ASC LIMIT 4 LOOP
    v_idx := v_idx + 1;
    INSERT INTO public.student_course_grades (user_id, course_id, grade)
    VALUES (NEW.id, v_course.id, v_grades[1 + ((v_idx - 1) % 4)])
    ON CONFLICT (user_id, course_id) DO NOTHING;
  END LOOP;

  RETURN NEW;
END;
$$;

-- 7. Protect evaluate_application_documents from regressing post-test candidates & keep revision open while before registration_end
CREATE OR REPLACE FUNCTION public.evaluate_application_documents(p_application_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_started timestamptz := clock_timestamp();
  v_app public.applications%ROWTYPE;
  v_period public.recruitment_periods%ROWTYPE;
  v_req jsonb;
  v_doc public.application_documents%ROWTYPE;
  v_ext text;
  v_max_bytes bigint;
  v_ext_ok boolean;
  v_size_ok boolean;
  v_valid boolean;
  v_msg text;
  v_missing_keys text[] := '{}';
  v_missing_labels text[] := '{}';
  v_invalid_docs jsonb := '[]'::jsonb;
  v_issues text[] := '{}';
  v_ipk_ok boolean;
  v_sem_ok boolean;
  v_passed boolean;
  v_summary text;
  v_validation jsonb;
  v_elapsed_ms int;
  v_pass_cnt int;
  v_letters text[] := ARRAY['A', 'B', 'C', 'D'];
  v_slots text[] := ARRAY['08:30 - 10:30 WIB', '10:30 - 12:30 WIB', '13:00 - 15:00 WIB', '15:00 - 17:00 WIB'];
  v_group_letter text;
  v_group_name text;
  v_time_slot text;
  v_sched jsonb;
  v_still_open boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu.';
  END IF;

  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_app FROM public.applications WHERE id = p_application_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pendaftaran tidak ditemukan.';
  END IF;
  IF v_app.user_id <> v_uid AND NOT (SELECT private.is_panitia()) THEN
    RAISE EXCEPTION 'Tidak berhak mengakses pendaftaran ini.';
  END IF;

  IF v_app.bpmn_state NOT IN ('DRAFT', 'MENUNGGU_VALIDASI', 'PERLU_REVISI', 'GUGUR_BERKAS', 'LOLOS_BERKAS')
     OR v_app.day1_attended IS NOT NULL
     OR v_app.final_decision <> 'PENDING' THEN
    RAISE EXCEPTION 'Peserta sudah melewati tahap seleksi berkas; status tidak dapat divalidasi ulang.';
  END IF;

  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = v_app.period_id;

  FOR v_req IN SELECT * FROM jsonb_array_elements(v_period.document_requirements) LOOP
    SELECT * INTO v_doc
    FROM public.application_documents
    WHERE application_id = p_application_id AND doc_key = (v_req->>'key');

    IF NOT FOUND THEN
      IF COALESCE((v_req->>'required')::boolean, true) THEN
        v_missing_keys := array_append(v_missing_keys, v_req->>'key');
        v_missing_labels := array_append(v_missing_labels, v_req->>'label');
      END IF;
      CONTINUE;
    END IF;

    v_ext := lower(regexp_replace(v_doc.original_filename, '^.*\.', ''));
    v_max_bytes := COALESCE((v_req->>'max_mb')::bigint, 5) * 1048576;
    v_ext_ok := (
      jsonb_array_length(COALESCE(v_req->'allowed_ext', '[]'::jsonb)) = 0
      OR EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(v_req->'allowed_ext') e
        WHERE lower(e) = v_ext
      )
    );
    v_size_ok := v_doc.size_bytes > 0 AND v_doc.size_bytes <= v_max_bytes;

    IF NOT v_ext_ok THEN
      v_valid := false;
      v_msg := 'Format berkas (.' || COALESCE(v_ext, '?') || ') tidak sesuai syarat.';
    ELSIF NOT v_size_ok THEN
      v_valid := false;
      v_msg := 'Ukuran berkas melebihi batas maksimal ' || COALESCE(v_req->>'max_mb', '5') || ' MB.';
    ELSE
      v_valid := true;
      v_msg := 'Berkas terverifikasi otomatis oleh sistem';
    END IF;

    UPDATE public.application_documents
    SET is_valid = v_valid, validation_message = v_msg
    WHERE id = v_doc.id;

    IF NOT v_valid THEN
      v_invalid_docs := v_invalid_docs || jsonb_build_object(
        'key', v_req->>'key',
        'label', v_req->>'label',
        'reason', v_msg
      );
    END IF;
  END LOOP;

  v_ipk_ok := v_app.ipk >= v_period.min_ipk;
  v_sem_ok := v_app.semester >= v_period.min_semester;
  v_passed := (COALESCE(array_length(v_missing_keys, 1), 0) = 0)
    AND (jsonb_array_length(v_invalid_docs) = 0)
    AND v_ipk_ok
    AND v_sem_ok;

  IF NOT v_ipk_ok THEN
    v_issues := array_append(v_issues, format('IPK (%s) di bawah syarat minimal (%s).', v_app.ipk, v_period.min_ipk));
  END IF;
  IF NOT v_sem_ok THEN
    v_issues := array_append(v_issues, format('Semester (%s) di bawah syarat minimal (Semester %s).', v_app.semester, v_period.min_semester));
  END IF;
  IF COALESCE(array_length(v_missing_labels, 1), 0) > 0 THEN
    v_issues := array_append(v_issues, 'Berkas belum diunggah: ' || array_to_string(v_missing_labels, ', ') || '.');
  END IF;
  IF jsonb_array_length(v_invalid_docs) > 0 THEN
    v_issues := array_append(v_issues, 'Ada berkas dengan format/ukuran tidak sesuai.');
  END IF;

  IF v_passed THEN
    v_summary := 'Semua persyaratan akademik dan 5 berkas wajib tervalidasi lengkap oleh Sistem Informasi Lab.';
  ELSE
    v_summary := array_to_string(v_issues, ' ');
  END IF;

  v_validation := jsonb_build_object(
    'passed', v_passed,
    'checked_at', now(),
    'ipk_ok', v_ipk_ok,
    'semester_ok', v_sem_ok,
    'missing_docs', to_jsonb(v_missing_keys),
    'missing_labels', to_jsonb(v_missing_labels),
    'invalid_docs', v_invalid_docs,
    'summary', v_summary
  );

  v_elapsed_ms := GREATEST(12, extract(milliseconds FROM (clock_timestamp() - v_started))::int);

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (v_period.id, v_app.id, 'Sistem Informasi Lab', 'Task_ValidasiBerkas', 'Memvalidasi Kelengkapan Berkas Otomatis', true, v_elapsed_ms, v_summary);

  IF v_passed THEN
    v_pass_cnt := (SELECT private.count_passed_in_period(v_period.id, v_app.id));
    v_group_letter := v_letters[1 + (v_pass_cnt % 4)];
    v_group_name := v_period.selection_group_prefix || ' — Grup ' || v_group_letter;
    v_time_slot := v_slots[1 + (v_pass_cnt % 4)];
    v_sched := jsonb_build_object(
      'group', v_group_name,
      'channel', v_period.group_channel_url,
      'day1', jsonb_build_object('date', v_period.day1_date::text, 'time', v_time_slot, 'location', v_period.day1_location),
      'day2', jsonb_build_object('date', v_period.day2_date::text, 'time', v_time_slot, 'location', v_period.day2_location),
      'day3', jsonb_build_object('date', v_period.day3_date::text, 'time', v_time_slot, 'location', v_period.day3_location)
    );

    UPDATE public.applications
    SET bpmn_state = 'LOLOS_BERKAS',
        validation_result = v_validation,
        selection_group = v_group_name,
        test_schedule = v_sched,
        updated_at = now()
    WHERE id = v_app.id;

    INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
    VALUES (
      v_app.user_id,
      v_app.id,
      'Task_NotifJadwal',
      'Berkas Lengkap — Masuk Grup & Jadwal Seleksi Otomatis',
      format('Selamat %s, 5 berkas Anda valid. Anda otomatis tergabung di %s dan jadwal Tes Hari 1–3 sudah tersedia di portal.', v_app.full_name, v_group_name),
      'SUCCESS'
    );

    INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
    VALUES (v_period.id, v_app.id, 'Sistem Informasi Lab', 'Task_NotifJadwal', 'Memasukkan ke Grup & Mengirim Jadwal Tes', true, 16, v_app.full_name || ' otomatis masuk ' || v_group_name || '.');

    RETURN jsonb_build_object('state', 'LOLOS_BERKAS', 'validation', v_validation, 'test_schedule', v_sched);
  END IF;

  v_still_open := (now() <= v_period.registration_end) AND (v_period.status IN ('OPEN', 'SELEKSI', 'ESKALASI_0_LOLOS'));

  IF v_still_open THEN
    UPDATE public.applications
    SET bpmn_state = 'PERLU_REVISI',
        validation_result = v_validation,
        updated_at = now()
    WHERE id = v_app.id;

    INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
    VALUES (
      v_app.user_id,
      v_app.id,
      'Task_NotifKurang',
      'Revisi Berkas Diperlukan',
      v_summary || ' Masa pendaftaran masih aktif; silakan lengkapi melalui portal.',
      'WARNING'
    );

    INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
    VALUES (v_period.id, v_app.id, 'Sistem Informasi Lab', 'Task_NotifKurang', 'Mengirim Notifikasi Kekurangan Berkas', true, 14, v_app.full_name || ' diminta melengkapi berkas.');

    RETURN jsonb_build_object('state', 'PERLU_REVISI', 'validation', v_validation);
  END IF;

  UPDATE public.applications
  SET bpmn_state = 'GUGUR_BERKAS',
      validation_result = v_validation,
      final_decision = 'TIDAK_LOLOS',
      final_notes = 'Gugur pada seleksi berkas karena masa pendaftaran berakhir sebelum berkas dilengkapi.',
      updated_at = now()
  WHERE id = v_app.id;

  INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
  VALUES (
    v_app.user_id,
    v_app.id,
    'End_GugurBerkas',
    'Gugur Seleksi Berkas',
    'Masa pendaftaran telah ditutup sebelum seluruh 5 berkas dilengkapi.',
    'ERROR'
  );

  RETURN jsonb_build_object('state', 'GUGUR_BERKAS', 'validation', v_validation);
END;
$$;

-- 8. NEW Atomic Submit/Update & Validate RPC (guarantees zero partial MENUNGGU_VALIDASI state)
CREATE OR REPLACE FUNCTION public.submit_application_and_evaluate(
  p_period_id bigint,
  p_nim text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_angkatan integer,
  p_semester integer,
  p_ipk numeric,
  p_preferred_lab_id bigint,
  p_motivation text,
  p_docs jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_app public.applications%ROWTYPE;
  v_period public.recruitment_periods%ROWTYPE;
  v_app_id bigint;
  v_doc jsonb;
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu.';
  END IF;

  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = p_period_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Periode rekrutmen tidak ditemukan.';
  END IF;

  SELECT * INTO v_app FROM public.applications WHERE period_id = p_period_id AND user_id = v_uid;

  IF FOUND THEN
    IF v_app.bpmn_state NOT IN ('DRAFT', 'PERLU_REVISI', 'MENUNGGU_VALIDASI') THEN
      RAISE EXCEPTION 'Formulir dan berkas sudah terkunci pada tahap saat ini.';
    END IF;

    UPDATE public.applications
    SET nim = btrim(p_nim),
        full_name = btrim(p_full_name),
        email = btrim(p_email),
        phone = btrim(p_phone),
        angkatan = p_angkatan,
        semester = p_semester,
        ipk = p_ipk::numeric(3, 2),
        preferred_lab_id = p_preferred_lab_id,
        motivation = btrim(p_motivation),
        revision_count = v_app.revision_count + 1,
        bpmn_state = 'MENUNGGU_VALIDASI',
        updated_at = now()
    WHERE id = v_app.id
    RETURNING id INTO v_app_id;
  ELSE
    IF now() > v_period.registration_end OR v_period.status NOT IN ('OPEN', 'ESKALASI_0_LOLOS') THEN
      RAISE EXCEPTION 'Pendaftaran baru sudah ditutup untuk periode ini.';
    END IF;

    INSERT INTO public.applications (
      period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id, motivation, bpmn_state
    ) VALUES (
      p_period_id, v_uid, btrim(p_nim), btrim(p_full_name), btrim(p_email), btrim(p_phone),
      p_angkatan, p_semester, p_ipk::numeric(3, 2), p_preferred_lab_id, btrim(p_motivation), 'MENUNGGU_VALIDASI'
    )
    RETURNING id INTO v_app_id;
  END IF;

  UPDATE public.profiles
  SET full_name = btrim(p_full_name),
      phone = btrim(p_phone),
      angkatan = p_angkatan,
      semester = p_semester,
      ipk = p_ipk::numeric(3, 2),
      updated_at = now()
  WHERE id = v_uid;

  FOR v_doc IN SELECT * FROM jsonb_array_elements(COALESCE(p_docs, '[]'::jsonb)) LOOP
    INSERT INTO public.application_documents (
      application_id, user_id, doc_key, doc_label, original_filename, storage_path, mime_type, size_bytes, uploaded_at
    ) VALUES (
      v_app_id,
      v_uid,
      v_doc->>'doc_key',
      v_doc->>'doc_label',
      v_doc->>'original_filename',
      v_doc->>'storage_path',
      COALESCE(v_doc->>'mime_type', 'application/pdf'),
      (v_doc->>'size_bytes')::bigint,
      now()
    )
    ON CONFLICT (application_id, doc_key) DO UPDATE SET
      doc_label = EXCLUDED.doc_label,
      original_filename = EXCLUDED.original_filename,
      storage_path = EXCLUDED.storage_path,
      mime_type = EXCLUDED.mime_type,
      size_bytes = EXCLUDED.size_bytes,
      uploaded_at = now();
  END LOOP;

  v_result := public.evaluate_application_documents(v_app_id);
  RETURN jsonb_build_object(
    'application_id', v_app_id,
    'state', v_result->>'state',
    'validation', v_result->'validation',
    'test_schedule', v_result->'test_schedule'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_application_and_evaluate(bigint, text, text, text, text, integer, integer, numeric, bigint, text, jsonb) TO authenticated;

-- 9. Enforce Strict Lane Ownership on Panitia & Pengurus RPCs + Strict Stage 3 -> Stage 4 Gating
CREATE OR REPLACE FUNCTION public.run_auto_rekap(p_period_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_started timestamptz := clock_timestamp();
  v_period public.recruitment_periods%ROWTYPE;
  v_w1 numeric;
  v_w2 numeric;
  v_w3 numeric;
  v_wsum numeric;
  v_count int := 0;
  v_elapsed_ms int;
BEGIN
  IF NOT (SELECT private.is_panitia()) THEN
    RAISE EXCEPTION 'Hanya Panitia Rekrutmen yang berhak menjalankan rekap nilai.';
  END IF;

  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = p_period_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Periode tidak ditemukan.';
  END IF;

  v_w1 := COALESCE((v_period.rubric_config->'day1'->>'weight')::numeric, 0.40);
  v_w2 := COALESCE((v_period.rubric_config->'day2'->>'weight')::numeric, 0.35);
  v_w3 := COALESCE((v_period.rubric_config->'day3'->>'weight')::numeric, 0.25);
  v_wsum := COALESCE(NULLIF(v_w1 + v_w2 + v_w3, 0), 1);

  WITH ranked AS (
    SELECT
      id,
      round(((day1_score * v_w1 + day2_score * v_w2 + day3_score * v_w3) / v_wsum)::numeric, 2) AS computed_total,
      row_number() OVER (
        ORDER BY
          round(((day1_score * v_w1 + day2_score * v_w2 + day3_score * v_w3) / v_wsum)::numeric, 2) DESC,
          ipk DESC,
          submitted_at ASC
      ) AS rk
    FROM public.applications
    WHERE period_id = p_period_id
      AND day1_attended = true AND day1_score IS NOT NULL
      AND day2_attended = true AND day2_score IS NOT NULL
      AND day3_attended = true AND day3_score IS NOT NULL
  ),
  upd AS (
    UPDATE public.applications a
    SET total_score = r.computed_total,
        rank_position = r.rk,
        bpmn_state = CASE
          WHEN a.bpmn_state IN ('TES_HARI_3_SELESAI', 'TEREKAP') THEN 'TEREKAP'
          ELSE a.bpmn_state
        END,
        updated_at = now()
    FROM ranked r
    WHERE a.id = r.id
    RETURNING a.id
  )
  SELECT count(*)::int INTO v_count FROM upd;

  v_elapsed_ms := GREATEST(8, extract(milliseconds FROM (clock_timestamp() - v_started))::int);

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (p_period_id, NULL, 'Sistem Informasi Lab', 'Task_RekapOtomatis', 'Merekap Nilai & Pemeringkatan Otomatis', true, v_elapsed_ms,
    format('Rekap nilai & pemeringkatan otomatis selesai untuk %s peserta dalam %s ms.', v_count, v_elapsed_ms));

  RETURN jsonb_build_object('count', v_count, 'durationMs', v_elapsed_ms);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_day_assessment(
  p_application_id bigint,
  p_day integer,
  p_attended boolean,
  p_criteria_scores jsonb DEFAULT '{}'::jsonb,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_app public.applications%ROWTYPE;
  v_period public.recruitment_periods%ROWTYPE;
  v_day_key text;
  v_criteria jsonb;
  v_crit jsonb;
  v_sum numeric := 0;
  v_wsum numeric := 0;
  v_raw numeric;
  v_max numeric;
  v_weight numeric;
  v_sanitized jsonb := '{}'::jsonb;
  v_final_score numeric(5, 2);
  v_rekap jsonb := NULL;
BEGIN
  IF NOT (SELECT private.is_panitia()) THEN
    RAISE EXCEPTION 'Hanya Panitia Rekrutmen yang dapat menginput nilai.';
  END IF;
  IF p_day NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'Hari tes harus 1, 2, atau 3.';
  END IF;

  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_app FROM public.applications WHERE id = p_application_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data peserta tidak ditemukan.';
  END IF;

  IF p_day = 1 AND v_app.bpmn_state NOT IN ('LOLOS_BERKAS', 'TES_HARI_1_SELESAI', 'GUGUR_HARI_1') THEN
    RAISE EXCEPTION 'Peserta belum lolos seleksi berkas untuk mengikuti Tes Hari 1.';
  ELSIF p_day = 2 AND (v_app.day1_attended IS NOT TRUE OR v_app.day1_score IS NULL) THEN
    RAISE EXCEPTION 'Tes Hari 1 harus diselesaikan dan hadir sebelum menilai Tes Hari 2.';
  ELSIF p_day = 3 AND (v_app.day2_attended IS NOT TRUE OR v_app.day2_score IS NULL) THEN
    RAISE EXCEPTION 'Tes Hari 2 harus diselesaikan dan hadir sebelum menilai Tes Hari 3.';
  END IF;

  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = v_app.period_id;

  IF NOT p_attended THEN
    IF p_day = 1 THEN
      UPDATE public.applications
      SET day1_attended = false, day1_score = NULL, day1_rubric = NULL, day1_notes = NULLIF(p_notes, ''), day1_graded_by = v_uid,
          bpmn_state = 'GUGUR_HARI_1', final_decision = 'TIDAK_LOLOS', final_notes = 'Gugur karena tidak hadir pada Tes Hari 1.', updated_at = now()
      WHERE id = p_application_id;
    ELSIF p_day = 2 THEN
      UPDATE public.applications
      SET day2_attended = false, day2_score = NULL, day2_rubric = NULL, day2_notes = NULLIF(p_notes, ''), day2_graded_by = v_uid,
          bpmn_state = 'GUGUR_HARI_2', final_decision = 'TIDAK_LOLOS', final_notes = 'Gugur karena tidak hadir pada Tes Hari 2.', updated_at = now()
      WHERE id = p_application_id;
    ELSE
      UPDATE public.applications
      SET day3_attended = false, day3_score = NULL, day3_rubric = NULL, day3_notes = NULLIF(p_notes, ''), day3_graded_by = v_uid,
          bpmn_state = 'GUGUR_HARI_3', final_decision = 'TIDAK_LOLOS', final_notes = 'Gugur karena tidak hadir pada Tes Hari 3.', updated_at = now()
      WHERE id = p_application_id;
    END IF;

    INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
    VALUES (
      v_app.user_id, v_app.id, 'End_Gugur' || p_day,
      format('Status Seleksi: Gugur pada Tes Hari %s', p_day),
      format('Kehadiran Tes Hari %s tercatat Tidak Hadir. Proses seleksi berhenti pada tahap ini.', p_day),
      'ERROR'
    );

    INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
    VALUES (v_period.id, v_app.id, 'Calon Pendaftar', 'Gw_Hadir' || p_day, format('Hadir Hari %s? -> Tidak', p_day), false, 4000,
      format('%s tidak hadir Tes Hari %s.', v_app.full_name, p_day));

    RETURN jsonb_build_object('bpmn_state', 'GUGUR_HARI_' || p_day, 'autoRekap', NULL);
  END IF;

  v_day_key := 'day' || p_day;
  v_criteria := COALESCE(v_period.rubric_config->v_day_key->'criteria', '[]'::jsonb);

  FOR v_crit IN SELECT * FROM jsonb_array_elements(v_criteria) LOOP
    v_max := COALESCE((v_crit->>'max')::numeric, 100);
    v_weight := COALESCE((v_crit->>'weight')::numeric, 1);
    v_raw := LEAST(v_max, GREATEST(0, COALESCE((p_criteria_scores->>(v_crit->>'key'))::numeric, 0)));
    v_sanitized := v_sanitized || jsonb_build_object(v_crit->>'key', v_raw);
    v_sum := v_sum + ((v_raw / NULLIF(v_max, 0)) * 100.0 * v_weight);
    v_wsum := v_wsum + v_weight;
  END LOOP;

  v_final_score := round((CASE WHEN v_wsum > 0 THEN v_sum / v_wsum ELSE 0 END)::numeric, 2);

  IF p_day = 1 THEN
    UPDATE public.applications
    SET day1_attended = true, day1_score = v_final_score, day1_rubric = v_sanitized, day1_notes = p_notes, day1_graded_by = v_uid,
        bpmn_state = 'TES_HARI_1_SELESAI', updated_at = now()
    WHERE id = p_application_id;
  ELSIF p_day = 2 THEN
    UPDATE public.applications
    SET day2_attended = true, day2_score = v_final_score, day2_rubric = v_sanitized, day2_notes = p_notes, day2_graded_by = v_uid,
        bpmn_state = 'TES_HARI_2_SELESAI', updated_at = now()
    WHERE id = p_application_id;
  ELSE
    UPDATE public.applications
    SET day3_attended = true, day3_score = v_final_score, day3_rubric = v_sanitized, day3_notes = p_notes, day3_graded_by = v_uid,
        bpmn_state = 'TES_HARI_3_SELESAI', updated_at = now()
    WHERE id = p_application_id;
  END IF;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (v_period.id, v_app.id, 'Panitia Rekrutmen', 'Task_Nilai' || p_day, format('Menilai Tes Hari %s via Rubrik Digital', p_day), false, 20000,
    format('Nilai Tes Hari %s untuk %s: %s.', p_day, v_app.full_name, v_final_score));

  IF p_day = 3 THEN
    v_rekap := public.run_auto_rekap(v_period.id);
  END IF;

  RETURN jsonb_build_object('bpmn_state', CASE WHEN p_day = 3 THEN 'TEREKAP' ELSE 'TES_HARI_' || p_day || '_SELESAI' END, 'score', v_final_score, 'autoRekap', v_rekap);
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_and_publish_results(
  p_period_id bigint,
  p_passed_ids bigint[] DEFAULT '{}'::bigint[],
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_period public.recruitment_periods%ROWTYPE;
  v_cand public.applications%ROWTYPE;
  v_pengurus record;
  v_passed_count int := 0;
  v_failed_count int := 0;
  v_esc_id bigint;
BEGIN
  IF NOT (SELECT private.is_panitia()) THEN
    RAISE EXCEPTION 'Hanya Panitia Rekrutmen yang dapat memverifikasi hasil.';
  END IF;

  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = p_period_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Periode tidak ditemukan.';
  END IF;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (p_period_id, NULL, 'Panitia Rekrutmen', 'Task_Verifikasi', 'Memverifikasi Hasil & Menetapkan Kelulusan', false, 30000,
    format('Verifikasi kelulusan dijalankan dengan %s peserta dipilih lolos.', COALESCE(array_length(p_passed_ids, 1), 0)));

  IF COALESCE(array_length(p_passed_ids, 1), 0) = 0 THEN
    UPDATE public.applications
    SET bpmn_state = 'GUGUR_AKHIR',
        final_decision = 'TIDAK_LOLOS',
        final_notes = COALESCE(NULLIF(p_notes, ''), 'Belum memenuhi ambang batas kelulusan pada evaluasi akhir.'),
        verified_at = now(),
        updated_at = now()
    WHERE period_id = p_period_id
      AND bpmn_state IN ('TEREKAP', 'TES_HARI_3_SELESAI', 'LOLOS_WARGALAB', 'GUGUR_AKHIR');

    GET DIAGNOSTICS v_failed_count = ROW_COUNT;

    UPDATE public.recruitment_periods SET status = 'ESKALASI_0_LOLOS' WHERE id = p_period_id;

    SELECT id INTO v_esc_id FROM public.special_escalations WHERE period_id = p_period_id AND status = 'OPEN' LIMIT 1;
    IF v_esc_id IS NULL THEN
      INSERT INTO public.special_escalations (period_id, triggered_by, reason, status)
      VALUES (
        p_period_id,
        v_uid,
        COALESCE(NULLIF(p_notes, ''), 'Gw_AdaLolos = Tidak: 0 peserta lolos verifikasi akhir. Memerlukan SOP Pengurus.'),
        'OPEN'
      )
      RETURNING id INTO v_esc_id;
    END IF;

    FOR v_pengurus IN SELECT id FROM public.profiles WHERE role = 'pengurus' LOOP
      INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
      VALUES (
        v_pengurus.id, NULL, 'Gw_AdaLolos',
        'SOP Kondisi Khusus: 0 Peserta Lolos',
        format('Periode "%s" memiliki 0 peserta lolos. Harap tindak lanjuti SOP eskalasi Pengurus.', v_period.name),
        'WARNING'
      );
    END LOOP;

    INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
    VALUES (p_period_id, NULL, 'Panitia Rekrutmen', 'Gw_AdaLolos', 'Peserta Lolos? -> Tidak (SOP Kondisi Khusus PC-07)', false, 1000,
      '0 peserta lolos: eskalasi SOP baku dikirim ke Pengurus Lab.');

    RETURN jsonb_build_object('outcome', 'ESKALASI_0_LOLOS', 'escalationId', v_esc_id, 'passedCount', 0, 'failedCount', v_failed_count);
  END IF;

  FOR v_cand IN
    SELECT * FROM public.applications
    WHERE period_id = p_period_id
      AND bpmn_state IN ('TEREKAP', 'TES_HARI_3_SELESAI', 'LOLOS_WARGALAB', 'GUGUR_AKHIR')
  LOOP
    IF v_cand.id = ANY(p_passed_ids) THEN
      v_passed_count := v_passed_count + 1;
      UPDATE public.applications
      SET bpmn_state = CASE
            WHEN bpmn_state IN ('HOMEBASE_DITETAPKAN', 'MENUNGGU_MINGGU_34', 'PILIH_MK', 'VALID_PEMBEKALAN', 'BERTUGAS') THEN bpmn_state
            ELSE 'LOLOS_WARGALAB'
          END,
          final_decision = 'LOLOS',
          final_notes = COALESCE(NULLIF(p_notes, ''), 'Selamat! Ditetapkan lolos menjadi Warga Lab Teknik Informatika UTM.'),
          verified_at = now(),
          updated_at = now()
      WHERE id = v_cand.id;

      UPDATE public.profiles SET role = 'anggota' WHERE id = v_cand.user_id AND role = 'calon';

      INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
      VALUES (
        v_cand.user_id, v_cand.id, 'Task_NotifAkhir',
        'Pengumuman Akhir: Lolos Warga Lab TI UTM',
        format('Selamat %s! Anda LOLOS pada peringkat #%s dengan nilai akhir %s.', v_cand.full_name, COALESCE(v_cand.rank_position::text, '-'), COALESCE(v_cand.total_score::text, '-')),
        'SUCCESS'
      );
    ELSE
      v_failed_count := v_failed_count + 1;
      UPDATE public.applications
      SET bpmn_state = 'GUGUR_AKHIR',
          final_decision = 'TIDAK_LOLOS',
          final_notes = COALESCE(NULLIF(p_notes, ''), 'Belum lolos pemeringkatan akhir periode ini.'),
          verified_at = now(),
          updated_at = now()
      WHERE id = v_cand.id;

      INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
      VALUES (
        v_cand.user_id, v_cand.id, 'Task_NotifAkhir',
        'Pengumuman Akhir Seleksi Warga Lab',
        format('Nilai akhir Anda %s (peringkat #%s) dan belum dapat diterima pada periode ini.', COALESCE(v_cand.total_score::text, '-'), COALESCE(v_cand.rank_position::text, '-')),
        'INFO'
      );
    END IF;
  END LOOP;

  UPDATE public.recruitment_periods SET status = 'VERIFIKASI' WHERE id = p_period_id;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (p_period_id, NULL, 'Sistem Informasi Lab', 'Task_NotifAkhir', 'Mengirim Notifikasi Status Akhir di Portal', true, 24,
    format('Notifikasi status akhir dikirim (%s lolos, %s belum lolos).', v_passed_count, v_failed_count));

  RETURN jsonb_build_object('outcome', 'PUBLISHED', 'passedCount', v_passed_count, 'failedCount', v_failed_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_special_escalation(
  p_escalation_id bigint,
  p_action text,
  p_new_end timestamptz DEFAULT NULL,
  p_new_passing numeric DEFAULT 65,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_esc public.special_escalations%ROWTYPE;
  v_effective_end timestamptz := COALESCE(p_new_end, now() + interval '7 days');
BEGIN
  IF NOT (SELECT private.is_pengurus()) THEN
    RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak menyelesaikan eskalasi SOP 0 Lolos.';
  END IF;
  IF p_action NOT IN ('PERPANJANG_PERIODE', 'REKRUTMEN_SUSULAN', 'PENURUNAN_AMBANG_BATAS') THEN
    RAISE EXCEPTION 'Pilihan tindakan SOP tidak valid.';
  END IF;

  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_esc FROM public.special_escalations WHERE id = p_escalation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Data eskalasi tidak ditemukan.'; END IF;
  IF v_esc.status = 'RESOLVED' THEN RAISE EXCEPTION 'Eskalasi sudah diselesaikan.'; END IF;

  IF p_action = 'PERPANJANG_PERIODE' THEN
    UPDATE public.recruitment_periods SET status = 'OPEN', registration_end = v_effective_end WHERE id = v_esc.period_id;
  ELSIF p_action = 'REKRUTMEN_SUSULAN' THEN
    UPDATE public.recruitment_periods SET status = 'OPEN', registration_end = v_effective_end, selection_group_prefix = 'Gelombang Susulan' WHERE id = v_esc.period_id;
  ELSE
    UPDATE public.recruitment_periods SET status = 'VERIFIKASI', passing_score = p_new_passing WHERE id = v_esc.period_id;
    UPDATE public.applications SET bpmn_state = 'TEREKAP', final_decision = 'PENDING' WHERE period_id = v_esc.period_id AND bpmn_state = 'GUGUR_AKHIR';
  END IF;

  UPDATE public.special_escalations
  SET status = 'RESOLVED',
      resolution_action = p_action,
      new_registration_end = v_effective_end,
      resolution_notes = COALESCE(NULLIF(p_notes, ''), 'SOP Kondisi Khusus 0 Lolos diselesaikan Pengurus.'),
      resolved_by = v_uid,
      resolved_at = now()
  WHERE id = p_escalation_id;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (v_esc.period_id, NULL, 'Pengurus', 'Gw_AdaLolos', 'SOP Eskalasi 0 Peserta Lolos (PC-07)', false, 15000,
    'Pengurus menyelesaikan SOP 0 Lolos: ' || p_action);

  RETURN jsonb_build_object('status', 'RESOLVED', 'resolution_action', p_action);
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_homebase(p_application_id bigint, p_lab_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_app public.applications%ROWTYPE;
  v_lab public.labs%ROWTYPE;
BEGIN
  IF NOT (SELECT private.is_pengurus()) THEN
    RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak menetapkan homebase.';
  END IF;
  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_app FROM public.applications WHERE id = p_application_id;
  IF NOT FOUND OR v_app.final_decision <> 'LOLOS' THEN
    RAISE EXCEPTION 'Peserta belum berstatus lolos Warga Lab.';
  END IF;

  SELECT * INTO v_lab FROM public.labs WHERE id = p_lab_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Laboratorium tidak ditemukan.'; END IF;

  UPDATE public.applications
  SET assigned_homebase_lab_id = p_lab_id,
      bpmn_state = CASE WHEN bpmn_state = 'LOLOS_WARGALAB' THEN 'HOMEBASE_DITETAPKAN' ELSE bpmn_state END,
      updated_at = now()
  WHERE id = p_application_id;

  UPDATE public.profiles SET homebase_lab_id = p_lab_id WHERE id = v_app.user_id;

  INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
  VALUES (
    v_app.user_id, v_app.id, 'Task_Homebase',
    'Penetapan Homebase: ' || v_lab.name,
    format('Pengurus menempatkan Anda di %s (%s). Silakan konfirmasi kehadiran Meet Up di portal.', v_lab.name, v_lab.room),
    'INFO'
  );

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (v_app.period_id, v_app.id, 'Pengurus', 'Task_Homebase', 'Menentukan Homebase di Sistem', false, 20000,
    v_app.full_name || ' ditempatkan di ' || v_lab.name);

  RETURN jsonb_build_object('ok', true, 'lab_name', v_lab.name);
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_mk_window(p_period_id bigint, p_open boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NOT (SELECT private.is_pengurus()) THEN
    RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak membuka atau menutup pemilihan MK.';
  END IF;
  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  UPDATE public.recruitment_periods SET mk_selection_open = p_open WHERE id = p_period_id;

  IF p_open THEN
    UPDATE public.applications
    SET bpmn_state = 'PILIH_MK', updated_at = now()
    WHERE period_id = p_period_id
      AND meetup_confirmed = true
      AND assigned_homebase_lab_id IS NOT NULL
      AND final_decision = 'LOLOS'
      AND bpmn_state IN ('HOMEBASE_DITETAPKAN', 'MENUNGGU_MINGGU_34');
  END IF;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (p_period_id, NULL, 'Anggota Aktif', 'Timer_Minggu34', 'Menunggu Minggu ke-3–4 Semester Baru', false, 1000,
    CASE WHEN p_open THEN 'Pemilihan MK Minggu ke-3–4 DIBUKA oleh Pengurus.' ELSE 'Pemilihan MK sementara DITUTUP.' END);

  RETURN jsonb_build_object('mk_selection_open', p_open);
END;
$$;

-- Strict Stage 3 -> Stage 4 gating in validate_and_select_course
CREATE OR REPLACE FUNCTION public.validate_and_select_course(p_schedule_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_started timestamptz := clock_timestamp();
  v_sched public.course_schedules%ROWTYPE;
  v_course public.courses%ROWTYPE;
  v_period public.recruitment_periods%ROWTYPE;
  v_app public.applications%ROWTYPE;
  v_req_grade text;
  v_student_grade text;
  v_grade_ok boolean;
  v_filled int;
  v_quota_ok boolean;
  v_dup boolean;
  v_conflict text;
  v_conflict_ok boolean;
  v_valid boolean;
  v_reasons text[] := '{}';
  v_checks jsonb;
  v_sel_id bigint;
  v_elapsed_ms int;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Silakan masuk terlebih dahulu.'; END IF;
  PERFORM set_config('app.in_bpmn_rpc', '1', true);
  PERFORM pg_advisory_xact_lock(910000 + COALESCE(p_schedule_id, 0));

  SELECT * INTO v_sched FROM public.course_schedules WHERE id = p_schedule_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Jadwal mata kuliah tidak ditemukan.', 'checks', '{}'::jsonb);
  END IF;

  SELECT * INTO v_course FROM public.courses WHERE id = v_sched.course_id;
  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = v_sched.period_id;

  IF NOT v_period.mk_selection_open THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Pemilihan MK belum dibuka. Menunggu Timer Minggu ke-3–4.', 'checks', jsonb_build_object('timer_open', false));
  END IF;

  SELECT * INTO v_app FROM public.applications
  WHERE period_id = v_sched.period_id AND user_id = v_uid AND final_decision = 'LOLOS';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Anda belum berstatus Warga Lab lolos pada periode ini.', 'checks', jsonb_build_object('is_wargalab', false));
  END IF;

  IF v_app.assigned_homebase_lab_id IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Homebase Lab Anda belum ditetapkan oleh Pengurus.', 'checks', jsonb_build_object('homebase_assigned', false));
  END IF;

  IF NOT v_app.meetup_confirmed THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Konfirmasikan kehadiran Meet Up & Homebase pada Tahap 3 terlebih dahulu.', 'checks', jsonb_build_object('meetup_confirmed', false));
  END IF;

  v_req_grade := COALESCE(v_sched.min_grade_override, v_course.min_grade, 'B');
  SELECT grade INTO v_student_grade FROM public.student_course_grades WHERE user_id = v_uid AND course_id = v_sched.course_id;
  v_grade_ok := (v_student_grade IS NOT NULL AND public.grade_points(v_student_grade) >= public.grade_points(v_req_grade));

  v_filled := (SELECT private.count_schedule_filled(p_schedule_id));
  v_quota_ok := v_filled < v_sched.quota;

  SELECT EXISTS (
    SELECT 1 FROM public.assistant_selections
    WHERE user_id = v_uid AND schedule_id = p_schedule_id AND status <> 'DIBATALKAN'
  ) INTO v_dup;

  SELECT c2.name || ' (' || cs2.class_name || ', ' || cs2.day_of_week || ' ' || cs2.start_time || '-' || cs2.end_time || ')'
  INTO v_conflict
  FROM public.assistant_selections asel
  JOIN public.course_schedules cs2 ON cs2.id = asel.schedule_id
  JOIN public.courses c2 ON c2.id = cs2.course_id
  WHERE asel.user_id = v_uid
    AND asel.period_id = v_sched.period_id
    AND asel.status <> 'DIBATALKAN'
    AND asel.schedule_id <> p_schedule_id
    AND cs2.day_of_week = v_sched.day_of_week
    AND cs2.start_time < v_sched.end_time
    AND v_sched.start_time < cs2.end_time
  LIMIT 1;

  v_conflict_ok := (NOT v_dup) AND (v_conflict IS NULL);
  v_valid := v_grade_ok AND v_quota_ok AND v_conflict_ok;

  IF NOT v_grade_ok THEN
    v_reasons := array_append(v_reasons, format('Nilai MK %s (%s) belum memenuhi syarat minimal (%s).', v_course.name, COALESCE(v_student_grade, 'Belum Ambil'), v_req_grade));
  END IF;
  IF NOT v_quota_ok THEN
    v_reasons := array_append(v_reasons, format('Kuota asisten kelas %s sudah penuh (%s/%s).', v_sched.class_name, v_filled, v_sched.quota));
  END IF;
  IF NOT v_conflict_ok THEN
    v_reasons := array_append(v_reasons, 'Jadwal bentrok dengan ' || COALESCE(v_conflict, 'jadwal yang sudah Anda pilih') || '.');
  END IF;

  v_checks := jsonb_build_object(
    'timer_open', true,
    'grade_ok', v_grade_ok,
    'student_grade', COALESCE(v_student_grade, 'Belum Ambil'),
    'required_grade', v_req_grade,
    'quota_ok', v_quota_ok,
    'filled_count', v_filled,
    'quota', v_sched.quota,
    'conflict_ok', v_conflict_ok,
    'conflicting_with', CASE WHEN v_dup THEN 'Jadwal ini sudah dipilih sebelumnya' ELSE v_conflict END
  );

  v_elapsed_ms := GREATEST(10, extract(milliseconds FROM (clock_timestamp() - v_started))::int);

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (
    v_sched.period_id, v_app.id, 'Sistem Informasi Lab', 'Task_ValidasiMK', 'Memvalidasi Kelulusan MK, Kuota & Jadwal', true, v_elapsed_ms,
    CASE WHEN v_valid
      THEN format('Pilihan %s (%s) tervalidasi: nilai %s, kuota tersedia, bebas bentrok.', v_course.code, v_sched.class_name, v_student_grade)
      ELSE format('Pilihan %s (%s) ditolak: %s', v_course.code, v_sched.class_name, array_to_string(v_reasons, ' '))
    END
  );

  IF NOT v_valid THEN
    RETURN jsonb_build_object('valid', false, 'reason', array_to_string(v_reasons, ' '), 'checks', v_checks);
  END IF;

  INSERT INTO public.assistant_selections (period_id, application_id, user_id, schedule_id, status, pembekalan_completed, validation_summary)
  VALUES (v_sched.period_id, v_app.id, v_uid, p_schedule_id, 'VALID_MENUNGGU_PEMBEKALAN', false, v_checks)
  RETURNING id INTO v_sel_id;

  UPDATE public.applications
  SET bpmn_state = CASE
        WHEN bpmn_state IN ('LOLOS_WARGALAB', 'HOMEBASE_DITETAPKAN', 'MENUNGGU_MINGGU_34') THEN 'PILIH_MK'
        ELSE bpmn_state
      END,
      updated_at = now()
  WHERE id = v_app.id;

  INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
  VALUES (
    v_uid, v_app.id, 'Gw_MKValid',
    format('Pilihan MK Tervalidasi: %s (%s)', v_course.name, v_sched.class_name),
    format('Sistem memvalidasi nilai (%s), sisa kuota, dan bebas bentrok (%s %s–%s). Menunggu pengesahan pembekalan oleh Pengurus.', v_student_grade, v_sched.day_of_week, v_sched.start_time, v_sched.end_time),
    'SUCCESS'
  );

  RETURN jsonb_build_object('valid', true, 'selection_id', v_sel_id, 'checks', v_checks);
END;
$$;

-- Only Pengurus Lab can certify pembekalan & mint SK in assignment_history
CREATE OR REPLACE FUNCTION public.complete_pembekalan_and_record(p_selection_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_started timestamptz := clock_timestamp();
  v_sel public.assistant_selections%ROWTYPE;
  v_prof public.profiles%ROWTYPE;
  v_period public.recruitment_periods%ROWTYPE;
  v_sched public.course_schedules%ROWTYPE;
  v_course public.courses%ROWTYPE;
  v_app public.applications%ROWTYPE;
  v_lab_id bigint;
  v_homebase_name text;
  v_hist public.assignment_history%ROWTYPE;
  v_cnt int;
  v_sk text;
  v_sched_text text;
BEGIN
  IF NOT (SELECT private.is_pengurus()) THEN
    RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak mengesahkan pembekalan dan menerbitkan SK.';
  END IF;
  PERFORM set_config('app.in_bpmn_rpc', '1', true);

  SELECT * INTO v_sel FROM public.assistant_selections WHERE id = p_selection_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Data pemilihan MK tidak ditemukan.'; END IF;
  IF v_sel.status = 'DIBATALKAN' THEN RAISE EXCEPTION 'Pilihan jadwal sudah dibatalkan.'; END IF;

  UPDATE public.assistant_selections
  SET pembekalan_completed = true,
      pembekalan_completed_at = now(),
      status = 'AKTIF_BERTUGAS'
  WHERE id = p_selection_id;

  UPDATE public.applications SET bpmn_state = 'BERTUGAS', updated_at = now() WHERE id = v_sel.application_id;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_sel.user_id;
  SELECT * INTO v_period FROM public.recruitment_periods WHERE id = v_sel.period_id;
  SELECT * INTO v_sched FROM public.course_schedules WHERE id = v_sel.schedule_id;
  SELECT * INTO v_course FROM public.courses WHERE id = v_sched.course_id;
  SELECT * INTO v_app FROM public.applications WHERE id = v_sel.application_id;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (v_sel.period_id, v_sel.application_id, 'Anggota Aktif', 'Task_Pembekalan', 'Mengikuti Pembekalan Asisten Praktikum', false, 12000,
    format('%s disahkan pembekalan asisten oleh Pengurus untuk %s (%s).', v_prof.full_name, v_course.name, v_sched.class_name));

  v_lab_id := COALESCE(v_app.assigned_homebase_lab_id, v_prof.homebase_lab_id);
  SELECT name INTO v_homebase_name FROM public.labs WHERE id = v_lab_id;
  v_homebase_name := COALESCE(v_homebase_name, 'Lab Teknik Informatika UTM');
  v_sched_text := v_sched.day_of_week || ', ' || v_sched.start_time || '–' || v_sched.end_time || ' WIB';

  SELECT * INTO v_hist FROM public.assignment_history
  WHERE period_id = v_sel.period_id AND user_id = v_sel.user_id AND course_code = v_course.code AND class_name = v_sched.class_name
  LIMIT 1;

  IF NOT FOUND THEN
    v_cnt := (SELECT private.count_history_in_period(v_sel.period_id));
    v_sk := 'SK-LABTI/' || split_part(v_period.academic_year, '/', 1) || '-' || upper(v_period.semester_label) || '/' || lpad((v_cnt + 1)::text, 3, '0');

    INSERT INTO public.assignment_history (
      sk_number, period_id, period_name, academic_year, semester_label,
      user_id, nim, assistant_name, homebase_lab_name, course_code,
      course_name, class_name, schedule_text, room, status, notes
    ) VALUES (
      v_sk, v_period.id, v_period.name, v_period.academic_year, v_period.semester_label,
      v_sel.user_id, COALESCE(v_prof.nim, v_app.nim), v_prof.full_name, v_homebase_name, v_course.code,
      v_course.name, v_sched.class_name, v_sched_text, v_sched.room, 'AKTIF_BERTUGAS',
      'Tercatat otomatis oleh Sistem Informasi Lab setelah disahkan Pengurus.'
    )
    RETURNING * INTO v_hist;
  END IF;

  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary)
  VALUES (v_sel.period_id, v_sel.application_id, 'Sistem Informasi Lab', 'Task_CatatRiwayat', 'Mencatat Riwayat Penugasan ke Database', true,
    GREATEST(11, extract(milliseconds FROM (clock_timestamp() - v_started))::int),
    format('Arsip permanen %s untuk %s (%s %s) tercatat.', v_hist.sk_number, v_prof.full_name, v_course.code, v_sched.class_name));

  INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category)
  VALUES (
    v_sel.user_id, v_sel.application_id, 'Task_CatatRiwayat',
    'SK Penugasan Tercatat: ' || v_hist.sk_number,
    format('Anda resmi bertugas sebagai Asisten %s (%s, %s). Riwayat tersimpan permanen di arsip lab.', v_course.name, v_sched.class_name, v_sched_text),
    'SUCCESS'
  );

  RETURN to_jsonb(v_hist);
END;
$$;
