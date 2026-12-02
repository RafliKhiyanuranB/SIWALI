-- Migration 005: Use transaction-scoped advisory lock in validate_and_select_course instead of FOR UPDATE (avoids RLS UPDATE block for students)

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
    format('Sistem memvalidasi nilai (%s), sisa kuota, dan bebas bentrok (%s %s–%s). Lanjutkan ke Pembekalan Asisten.', v_student_grade, v_sched.day_of_week, v_sched.start_time, v_sched.end_time),
    'SUCCESS'
  );

  RETURN jsonb_build_object('valid', true, 'selection_id', v_sel_id, 'checks', v_checks);
END;
$$;
