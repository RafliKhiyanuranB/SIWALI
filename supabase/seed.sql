-- SIWALI Laboratorium Teknik Informatika UTM
-- Idempotent Seed Data: Labs, Courses, Auth Demo Users, Periods, Schedules, Applications & History

DO $$
DECLARE
  v_lab_rpl bigint;
  v_lab_jarkom bigint;
  v_lab_sc bigint;
  v_lab_daspro bigint;

  v_c_algo bigint;
  v_c_strukdat bigint;
  v_c_basdat bigint;
  v_c_web bigint;
  v_c_jarkom bigint;
  v_c_ai bigint;

  v_panitia uuid := '11111111-1111-4111-8111-111111111101';
  v_pengurus uuid := '11111111-1111-4111-8111-111111111102';
  v_anggota uuid := '11111111-1111-4111-8111-111111111103';
  v_fajar uuid := '11111111-1111-4111-8111-111111111104';
  v_calon uuid := '11111111-1111-4111-8111-111111111105';
  v_yohanes uuid := '11111111-1111-4111-8111-111111111106';
  v_fathan uuid := '11111111-1111-4111-8111-111111111107';
  v_qomar uuid := '11111111-1111-4111-8111-111111111108';
  v_dimas uuid := '11111111-1111-4111-8111-111111111109';
  v_alumni1 uuid := '11111111-1111-4111-8111-111111111110';
  v_alumni2 uuid := '11111111-1111-4111-8111-111111111111';

  v_past_period bigint;
  v_active_period bigint;

  v_s_algo_a bigint;
  v_s_ai_full bigint;

  v_app_siti bigint;
  v_app_yohanes bigint;
  v_app_fathan bigint;
  v_app_qomar bigint;
  v_app_dimas bigint;
  v_app_rafli bigint;
  v_app_fajar bigint;

  v_doc_reqs jsonb := '[
    {"key":"ktm","label":"Scan KTM / Bukti Mahasiswa Aktif","description":"Kartu Tanda Mahasiswa Teknik Informatika UTM yang masih berlaku.","allowed_ext":["pdf","jpg","jpeg","png"],"max_mb":5,"required":true},
    {"key":"khs","label":"Transkrip Nilai / KHS Terakhir","description":"Rekap nilai mata kuliah semester berjalan dari SIAKAD UTM.","allowed_ext":["pdf"],"max_mb":5,"required":true},
    {"key":"cv","label":"Curriculum Vitae (CV)","description":"Daftar riwayat hidup, pengalaman proyek, dan keahlian teknis.","allowed_ext":["pdf"],"max_mb":5,"required":true},
    {"key":"surat_komitmen","label":"Surat Pernyataan Komitmen & Motivasi","description":"Surat kesediaan menjadi Warga Lab & Asisten Praktikum minimal 2 semester.","allowed_ext":["pdf"],"max_mb":5,"required":true},
    {"key":"portofolio","label":"Pas Foto & Portofolio Proyek","description":"Foto formal berjas almamater UTM atau dokumen portofolio karya/GitHub.","allowed_ext":["pdf","jpg","jpeg","png"],"max_mb":8,"required":true}
  ]'::jsonb;

  v_rubric jsonb := '{
    "day1":{"title":"Tes Hari 1: Debugging & Live Code","weight":0.4,"criteria":[{"key":"logika","label":"Logika & Algoritma","max":100,"weight":0.35},{"key":"debugging","label":"Ketepatan Debugging","max":100,"weight":0.35},{"key":"kerapihan","label":"Struktur & Efisiensi Kode","max":100,"weight":0.3}]},
    "day2":{"title":"Tes Hari 2: Simulasi Mengajar","weight":0.35,"criteria":[{"key":"materi","label":"Penguasaan Materi Praktikum","max":100,"weight":0.35},{"key":"komunikasi","label":"Komunikasi & Penyampaian","max":100,"weight":0.35},{"key":"manajemen","label":"Manajemen Kelas & Tanya Jawab","max":100,"weight":0.3}]},
    "day3":{"title":"Tes Hari 3: Wawancara","weight":0.25,"criteria":[{"key":"komitmen","label":"Komitmen & Integritas Lab","max":100,"weight":0.4},{"key":"kolaborasi","label":"Kerja Sama & Etika Tim","max":100,"weight":0.3},{"key":"problem_solving","label":"Kesiapan Mengabdi & Problem Solving","max":100,"weight":0.3}]}
  }'::jsonb;

  v_yohanes_sched jsonb;
  v_user_rec record;
  v_users_seed jsonb;
  v_doc jsonb;
  v_pw_hash text := extensions.crypt('utm12345', extensions.gen_salt('bf'));
BEGIN
  IF EXISTS (SELECT 1 FROM public.labs) THEN
    RAISE NOTICE 'Seed already present, skipping.';
    RETURN;
  END IF;

  -- 1. Labs
  INSERT INTO public.labs (code, name, room, coordinator_name) VALUES
    ('LAB-RPL', 'Lab Rekayasa Perangkat Lunak', 'Gedung Lab Teknik Lt. 2 R. 201', 'Dr. Rika Yunitarini, S.T., M.T.')
    RETURNING id INTO v_lab_rpl;
  INSERT INTO public.labs (code, name, room, coordinator_name) VALUES
    ('LAB-JARKOM', 'Lab Jaringan & Keamanan Siber', 'Gedung Lab Teknik Lt. 2 R. 202', 'Koordinator Jarkom TI UTM')
    RETURNING id INTO v_lab_jarkom;
  INSERT INTO public.labs (code, name, room, coordinator_name) VALUES
    ('LAB-SC', 'Lab Komputasi Cerdas & Data', 'Gedung Lab Teknik Lt. 3 R. 301', 'Koordinator Komputasi Cerdas UTM')
    RETURNING id INTO v_lab_sc;
  INSERT INTO public.labs (code, name, room, coordinator_name) VALUES
    ('LAB-DASPRO', 'Lab Pemrograman Dasar & Multimedia', 'Gedung Lab Teknik Lt. 1 R. 103', 'Koordinator Daspro TI UTM')
    RETURNING id INTO v_lab_daspro;

  -- 2. Courses
  INSERT INTO public.courses (code, name, semester_paket, min_grade, lab_id) VALUES
    ('IF23101', 'Algoritma & Pemrograman', 1, 'B', v_lab_daspro) RETURNING id INTO v_c_algo;
  INSERT INTO public.courses (code, name, semester_paket, min_grade, lab_id) VALUES
    ('IF23204', 'Struktur Data', 2, 'B', v_lab_daspro) RETURNING id INTO v_c_strukdat;
  INSERT INTO public.courses (code, name, semester_paket, min_grade, lab_id) VALUES
    ('IF23302', 'Basis Data', 3, 'B', v_lab_rpl) RETURNING id INTO v_c_basdat;
  INSERT INTO public.courses (code, name, semester_paket, min_grade, lab_id) VALUES
    ('IF23405', 'Pemrograman Web', 4, 'B+', v_lab_rpl) RETURNING id INTO v_c_web;
  INSERT INTO public.courses (code, name, semester_paket, min_grade, lab_id) VALUES
    ('IF23501', 'Jaringan Komputer', 5, 'B', v_lab_jarkom) RETURNING id INTO v_c_jarkom;
  INSERT INTO public.courses (code, name, semester_paket, min_grade, lab_id) VALUES
    ('IF23603', 'Kecerdasan Buatan', 6, 'B+', v_lab_sc) RETURNING id INTO v_c_ai;

  -- 3. Auth Users + Profiles
  v_users_seed := jsonb_build_array(
    jsonb_build_object('id', v_panitia,  'email', 'panitia@labti.utm.ac.id',  'nim', '230411100010', 'name', 'Nadia Kusuma Wardhani',    'role', 'panitia',  'ang', 2023, 'sem', 7, 'ipk', 3.84, 'phone', '081234560010', 'lab', v_lab_rpl),
    jsonb_build_object('id', v_pengurus, 'email', 'pengurus@labti.utm.ac.id', 'nim', '230411100004', 'name', 'Bagas Pratama Putra',      'role', 'pengurus', 'ang', 2023, 'sem', 7, 'ipk', 3.79, 'phone', '081234560004', 'lab', v_lab_jarkom),
    jsonb_build_object('id', v_anggota,  'email', 'anggota@labti.utm.ac.id',  'nim', '240411100001', 'name', 'Rafli Khiyanuran Bazhari', 'role', 'anggota',  'ang', 2024, 'sem', 5, 'ipk', 3.82, 'phone', '085231000001', 'lab', v_lab_rpl),
    jsonb_build_object('id', v_fajar,    'email', 'fajar@labti.utm.ac.id',    'nim', '240411100103', 'name', 'Muhammad Fajar Nugroho',   'role', 'anggota',  'ang', 2024, 'sem', 5, 'ipk', 3.74, 'phone', '085231000103', 'lab', v_lab_sc),
    jsonb_build_object('id', v_calon,    'email', 'calon@labti.utm.ac.id',    'nim', '250411100021', 'name', 'Siti Aisyah Rahmawati',    'role', 'calon',    'ang', 2025, 'sem', 3, 'ipk', 3.68, 'phone', '085231000021', 'lab', NULL),
    jsonb_build_object('id', v_yohanes,  'email', 'yohanes@labti.utm.ac.id',  'nim', '240411100097', 'name', 'Yohanes Oktanio',          'role', 'calon',    'ang', 2024, 'sem', 5, 'ipk', 3.71, 'phone', '085231000097', 'lab', NULL),
    jsonb_build_object('id', v_fathan,   'email', 'fathan@labti.utm.ac.id',   'nim', '240411100190', 'name', 'Fathan Ruhul Alam',        'role', 'calon',    'ang', 2024, 'sem', 5, 'ipk', 3.77, 'phone', '085231000190', 'lab', NULL),
    jsonb_build_object('id', v_qomar,    'email', 'qomar@labti.utm.ac.id',    'nim', '240411100128', 'name', 'Qomaruddin',               'role', 'calon',    'ang', 2024, 'sem', 5, 'ipk', 3.65, 'phone', '085231000128', 'lab', NULL),
    jsonb_build_object('id', v_dimas,    'email', 'dimas@labti.utm.ac.id',    'nim', '250411100044', 'name', 'Dimas Arya Saputra',       'role', 'calon',    'ang', 2025, 'sem', 3, 'ipk', 3.42, 'phone', '085231000044', 'lab', NULL),
    jsonb_build_object('id', v_alumni1,  'email', 'alumni1@labti.utm.ac.id',  'nim', '230411100033', 'name', 'Rizky Maulana',            'role', 'calon',    'ang', 2023, 'sem', 7, 'ipk', 3.45, 'phone', '085231000033', 'lab', NULL),
    jsonb_build_object('id', v_alumni2,  'email', 'alumni2@labti.utm.ac.id',  'nim', '230411100041', 'name', 'Aulia Putri Pertiwi',      'role', 'calon',    'ang', 2023, 'sem', 7, 'ipk', 3.38, 'phone', '085231000041', 'lab', NULL)
  );

  FOR v_user_rec IN SELECT elem AS u FROM jsonb_array_elements(v_users_seed) AS elem LOOP
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      (v_user_rec.u->>'id')::uuid,
      'authenticated',
      'authenticated',
      v_user_rec.u->>'email',
      v_pw_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'nim', v_user_rec.u->>'nim',
        'full_name', v_user_rec.u->>'name',
        'angkatan', (v_user_rec.u->>'ang')::int,
        'semester', (v_user_rec.u->>'sem')::int,
        'ipk', (v_user_rec.u->>'ipk')::numeric,
        'phone', v_user_rec.u->>'phone'
      ),
      now(), now(), '', '', '', ''
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) VALUES (
      v_user_rec.u->>'id',
      (v_user_rec.u->>'id')::uuid,
      jsonb_build_object('sub', v_user_rec.u->>'id', 'email', v_user_rec.u->>'email', 'email_verified', true, 'phone_verified', false),
      'email',
      now(), now(), now()
    ) ON CONFLICT DO NOTHING;

    UPDATE public.profiles
    SET role = v_user_rec.u->>'role',
        homebase_lab_id = NULLIF(v_user_rec.u->>'lab', '')::bigint
    WHERE id = (v_user_rec.u->>'id')::uuid;
  END LOOP;

  -- Specific transcript grades for Rafli (C+ in Jarkom -> fails B requirement, no AI -> fails) and Fajar (all A/B+)
  INSERT INTO public.student_course_grades (user_id, course_id, grade) VALUES
    (v_anggota, v_c_algo, 'A'),
    (v_anggota, v_c_strukdat, 'A-'),
    (v_anggota, v_c_basdat, 'A'),
    (v_anggota, v_c_web, 'B+'),
    (v_anggota, v_c_jarkom, 'C+')
  ON CONFLICT (user_id, course_id) DO UPDATE SET grade = EXCLUDED.grade;

  INSERT INTO public.student_course_grades (user_id, course_id, grade) VALUES
    (v_fajar, v_c_algo, 'A'),
    (v_fajar, v_c_strukdat, 'B+'),
    (v_fajar, v_c_basdat, 'A-'),
    (v_fajar, v_c_web, 'A'),
    (v_fajar, v_c_jarkom, 'B+'),
    (v_fajar, v_c_ai, 'A')
  ON CONFLICT (user_id, course_id) DO UPDATE SET grade = EXCLUDED.grade;

  -- 4. Recruitment Periods
  INSERT INTO public.recruitment_periods (
    name, academic_year, semester_label, status,
    registration_start, registration_end, min_ipk, min_semester, quota_target, passing_score,
    selection_group_prefix, group_channel_url, day1_date, day2_date, day3_date,
    day1_location, day2_location, day3_location, document_requirements, rubric_config,
    mk_selection_open, meetup_schedule, meetup_location, pembekalan_schedule, pembekalan_location, created_by
  ) VALUES (
    'Rekrutmen Warga Lab & Asisten Gasal 2025/2026', '2025/2026', 'Gasal', 'CLOSED',
    now() - interval '160 days', now() - interval '140 days', 3.00, 3, 20, 75.00,
    'Gelombang Gasal', '',
    (current_date - 135), (current_date - 134), (current_date - 133),
    'Lab Pemrograman Dasar R.103', 'Ruang Seminar TI Lt. 2', 'Lab RPL R.201',
    v_doc_reqs, v_rubric, true,
    'Sabtu, 20 September 2025 • 09:00 WIB', 'Aula Lab TI Lt. 3',
    'Sabtu, 27 September 2025 • 09:00 WIB', 'Lab RPL R.201', v_panitia
  ) RETURNING id INTO v_past_period;

  INSERT INTO public.recruitment_periods (
    name, academic_year, semester_label, status,
    registration_start, registration_end, min_ipk, min_semester, quota_target, passing_score,
    selection_group_prefix, group_channel_url, day1_date, day2_date, day3_date,
    day1_location, day2_location, day3_location, document_requirements, rubric_config,
    mk_selection_open, meetup_schedule, meetup_location, pembekalan_schedule, pembekalan_location, created_by
  ) VALUES (
    'Rekrutmen Warga Lab & Asisten Genap 2026/2027', '2026/2027', 'Genap', 'OPEN',
    now() - interval '5 days', now() + interval '14 days', 3.00, 3, 24, 75.00,
    'Kelompok Seleksi Genap', '',
    (current_date + 16), (current_date + 17), (current_date + 18),
    'Lab Pemrograman Dasar R.103 & Lab RPL R.201', 'Ruang Microteaching TI Lt. 2', 'Lab Komputasi Cerdas R.301',
    v_doc_reqs, v_rubric, true,
    'Sabtu, ' || to_char((date_trunc('week', current_date + 21)::date + 5), 'DD') || ' ' || (ARRAY['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month FROM (date_trunc('week', current_date + 21)::date + 5))::int] || ' ' || to_char((date_trunc('week', current_date + 21)::date + 5), 'YYYY') || ' • 09:00 WIB', 'Aula Gedung Lab TI UTM',
    'Sabtu, ' || to_char((date_trunc('week', current_date + 28)::date + 5), 'DD') || ' ' || (ARRAY['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month FROM (date_trunc('week', current_date + 28)::date + 5))::int] || ' ' || to_char((date_trunc('week', current_date + 28)::date + 5), 'YYYY') || ' • 09:30 WIB', 'Lab Rekayasa Perangkat Lunak R.201', v_panitia
  ) RETURNING id INTO v_active_period;

  -- 5. Course Schedules (Minggu 3-4)
  INSERT INTO public.course_schedules (period_id, course_id, class_name, day_of_week, start_time, end_time, room, quota, min_grade_override) VALUES
    (v_active_period, v_c_algo, 'IF-1A', 'Senin', '08:00', '09:40', 'Lab Daspro R.103', 3, NULL) RETURNING id INTO v_s_algo_a;
  INSERT INTO public.course_schedules (period_id, course_id, class_name, day_of_week, start_time, end_time, room, quota, min_grade_override) VALUES
    (v_active_period, v_c_algo, 'IF-1B', 'Selasa', '10:00', '11:40', 'Lab Daspro R.103', 2, NULL),
    (v_active_period, v_c_strukdat, 'IF-2A', 'Senin', '08:30', '10:10', 'Lab RPL R.201', 2, NULL),
    (v_active_period, v_c_basdat, 'IF-3A', 'Rabu', '13:00', '14:40', 'Lab RPL R.201', 2, NULL),
    (v_active_period, v_c_web, 'IF-4A', 'Kamis', '10:00', '11:40', 'Lab RPL R.201', 1, 'B+'),
    (v_active_period, v_c_web, 'IF-4B', 'Jumat', '13:30', '15:10', 'Lab Daspro R.103', 2, 'B+'),
    (v_active_period, v_c_jarkom, 'IF-5A', 'Kamis', '13:00', '14:40', 'Lab Jarkom R.202', 2, 'B');
  INSERT INTO public.course_schedules (period_id, course_id, class_name, day_of_week, start_time, end_time, room, quota, min_grade_override) VALUES
    (v_active_period, v_c_ai, 'IF-6A', 'Jumat', '08:00', '09:40', 'Lab SC R.301', 1, 'B+') RETURNING id INTO v_s_ai_full;

  v_yohanes_sched := jsonb_build_object(
    'group', 'Kelompok Seleksi Genap — Grup A',
    'channel', '',
    'day1', jsonb_build_object('date', (current_date + 16)::text, 'time', '08:30 - 10:30 WIB', 'location', 'Lab Pemrograman Dasar R.103'),
    'day2', jsonb_build_object('date', (current_date + 17)::text, 'time', '09:00 - 11:00 WIB', 'location', 'Ruang Microteaching TI Lt. 2'),
    'day3', jsonb_build_object('date', (current_date + 18)::text, 'time', '10:00 - 11:30 WIB', 'location', 'Lab Komputasi Cerdas R.301')
  );

  -- 6. Seed Applications across past period & active period BPMN stages
  -- Past Period (Gasal 2025/2026 - CLOSED) historical applicant records
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, selection_group, test_schedule,
    day1_attended, day1_score, day2_attended, day2_score, day3_attended, day3_score,
    total_score, rank_position, final_decision, final_notes, verified_at,
    assigned_homebase_lab_id, meetup_confirmed, meetup_confirmed_at, submitted_at
  ) VALUES
    (
      v_past_period, v_pengurus, '230411100004', 'Bagas Pratama Putra', 'pengurus@labti.utm.ac.id', '081234560004', 2023, 7, 3.79, v_lab_jarkom,
      'Berkontribusi pada praktikum Jaringan Komputer & Keamanan Siber.',
      'BERTUGAS', '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"5 berkas tervalidasi."}'::jsonb,
      'Gelombang Gasal — Grup A', v_yohanes_sched,
      true, 92.00, true, 90.50, true, 91.50,
      91.35, 1, 'LOLOS', 'Lolos peringkat #1 periode Gasal 2025/2026.', now() - interval '125 days',
      v_lab_jarkom, true, now() - interval '120 days', now() - interval '145 days'
    ),
    (
      v_past_period, v_panitia, '230411100010', 'Nadia Kusuma Wardhani', 'panitia@labti.utm.ac.id', '081234560010', 2023, 7, 3.84, v_lab_rpl,
      'Siap membimbing praktikum Basis Data & Rekayasa Perangkat Lunak.',
      'BERTUGAS', '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"5 berkas tervalidasi."}'::jsonb,
      'Gelombang Gasal — Grup A', v_yohanes_sched,
      true, 89.50, true, 88.80, true, 90.00,
      89.38, 2, 'LOLOS', 'Lolos peringkat #2 periode Gasal 2025/2026.', now() - interval '125 days',
      v_lab_rpl, true, now() - interval '120 days', now() - interval '145 days'
    ),
    (
      v_past_period, v_alumni1, '230411100033', 'Rizky Maulana', 'alumni1@labti.utm.ac.id', '085231000033', 2023, 7, 3.45, v_lab_sc,
      'Ingin bergabung pada praktikum Komputasi Cerdas.',
      'GUGUR_AKHIR', '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"5 berkas tervalidasi."}'::jsonb,
      'Gelombang Gasal — Grup B', v_yohanes_sched,
      true, 72.00, true, 70.50, true, 74.00,
      71.98, 3, 'TIDAK_LOLOS', 'Belum memenuhi ambang nilai kelulusan (75.00).', now() - interval '125 days',
      NULL, false, NULL, now() - interval '144 days'
    ),
    (
      v_past_period, v_alumni2, '230411100041', 'Aulia Putri Pertiwi', 'alumni2@labti.utm.ac.id', '085231000041', 2023, 7, 3.38, v_lab_daspro,
      'Tertarik menjadi asisten praktikum Algoritma.',
      'GUGUR_HARI_2', '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"5 berkas tervalidasi."}'::jsonb,
      'Gelombang Gasal — Grup B', v_yohanes_sched,
      true, 76.00, false, NULL, NULL, NULL,
      NULL, NULL, 'TIDAK_LOLOS', 'Gugur karena tidak hadir pada Tes Hari 2.', now() - interval '130 days',
      NULL, false, NULL, now() - interval '143 days'
    );

  -- Siti (PERLU_REVISI, 4/5 docs)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, submitted_at
  ) VALUES (
    v_active_period, v_calon, '250411100021', 'Siti Aisyah Rahmawati', 'calon@labti.utm.ac.id', '085231000021', 2025, 3, 3.68, v_lab_daspro,
    'Ingin mengasah algoritma sekaligus membimbing mahasiswa baru pada praktikum dasar pemrograman.',
    'PERLU_REVISI',
    '{"passed":false,"ipk_ok":true,"semester_ok":true,"missing_docs":["portofolio"],"invalid_docs":[],"summary":"4 dari 5 berkas wajib terunggah. Lengkapi Pas Foto & Portofolio Proyek sebelum penutupan periode."}'::jsonb,
    now() - interval '2 days'
  ) RETURNING id INTO v_app_siti;

  -- Yohanes (TES_HARI_2_SELESAI)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, selection_group, test_schedule,
    day1_attended, day1_score, day1_rubric, day1_notes, day1_graded_by,
    day2_attended, day2_score, day2_rubric, day2_notes, day2_graded_by, submitted_at
  ) VALUES (
    v_active_period, v_yohanes, '240411100097', 'Yohanes Oktanio', 'yohanes@labti.utm.ac.id', '085231000097', 2024, 5, 3.71, v_lab_jarkom,
    'Tertarik mendalami administrasi jaringan Linux dan praktikum Struktur Data.',
    'TES_HARI_2_SELESAI',
    '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"Semua 5 berkas wajib lengkap & valid."}'::jsonb,
    'Kelompok Seleksi Genap — Grup A', v_yohanes_sched,
    true, 86.50, '{"logika":88,"debugging":85,"kerapihan":86}'::jsonb, 'Penyelesaian bug pointer cepat.', v_panitia,
    true, 84.25, '{"materi":85,"komunikasi":84,"manajemen":84}'::jsonb, 'Artikulasi simulasi kelas jelas.', v_panitia,
    now() - interval '4 days'
  ) RETURNING id INTO v_app_yohanes;

  -- Fathan (TEREKAP Rank 1)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, revision_count, selection_group, test_schedule,
    day1_attended, day1_score, day1_rubric, day1_notes, day1_graded_by,
    day2_attended, day2_score, day2_rubric, day2_notes, day2_graded_by,
    day3_attended, day3_score, day3_rubric, day3_notes, day3_graded_by,
    total_score, rank_position, submitted_at
  ) VALUES (
    v_active_period, v_fathan, '240411100190', 'Fathan Ruhul Alam', 'fathan@labti.utm.ac.id', '085231000190', 2024, 5, 3.77, v_lab_rpl,
    'Aktif membangun aplikasi web dan siap membimbing praktikum di Lab RPL.',
    'TEREKAP',
    '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"Semua 5 berkas wajib lengkap & valid."}'::jsonb,
    1, 'Kelompok Seleksi Genap — Grup A', v_yohanes_sched,
    true, 90.20, '{"logika":92,"debugging":90,"kerapihan":88}'::jsonb, 'Kode bersih.', v_panitia,
    true, 87.10, '{"materi":88,"komunikasi":86,"manajemen":87}'::jsonb, 'Komunikatif.', v_panitia,
    true, 89.50, '{"komitmen":90,"kolaborasi":90,"problem_solving":88}'::jsonb, 'Komitmen penuh.', v_panitia,
    88.94, 1, now() - interval '4 days'
  ) RETURNING id INTO v_app_fathan;

  -- Qomaruddin (TEREKAP Rank 2)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, selection_group, test_schedule,
    day1_attended, day1_score, day1_rubric, day1_notes, day1_graded_by,
    day2_attended, day2_score, day2_rubric, day2_notes, day2_graded_by,
    day3_attended, day3_score, day3_rubric, day3_notes, day3_graded_by,
    total_score, rank_position, submitted_at
  ) VALUES (
    v_active_period, v_qomar, '240411100128', 'Qomaruddin', 'qomar@labti.utm.ac.id', '085231000128', 2024, 5, 3.65, v_lab_sc,
    'Tertarik pada pengolahan data dan pembelajaran mesin di Lab Komputasi Cerdas.',
    'TEREKAP',
    '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"Semua 5 berkas wajib lengkap & valid."}'::jsonb,
    'Kelompok Seleksi Genap — Grup B', v_yohanes_sched,
    true, 82.00, '{"logika":82,"debugging":80,"kerapihan":84}'::jsonb, 'Baik.', v_panitia,
    true, 80.50, '{"materi":81,"komunikasi":80,"manajemen":80}'::jsonb, 'Runtut.', v_panitia,
    true, 84.00, '{"komitmen":85,"kolaborasi":84,"problem_solving":83}'::jsonb, 'Motivasi kuat.', v_panitia,
    81.98, 2, now() - interval '4 days'
  ) RETURNING id INTO v_app_qomar;

  -- Dimas (GUGUR_HARI_2)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, selection_group, test_schedule,
    day1_attended, day1_score, day1_rubric, day1_notes, day1_graded_by,
    day2_attended, day2_notes, day2_graded_by, final_decision, final_notes, verified_at, submitted_at
  ) VALUES (
    v_active_period, v_dimas, '250411100044', 'Dimas Arya Saputra', 'dimas@labti.utm.ac.id', '085231000044', 2025, 3, 3.42, v_lab_daspro,
    'Ingin belajar lebih dalam tentang pengembangan perangkat lunak.',
    'GUGUR_HARI_2',
    '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"Semua 5 berkas wajib lengkap & valid."}'::jsonb,
    'Kelompok Seleksi Genap — Grup B', v_yohanes_sched,
    true, 74.00, '{"logika":74,"debugging":74,"kerapihan":74}'::jsonb, 'Hadir Hari 1.', v_panitia,
    false, 'Tidak hadir pada jadwal Tes Hari 2.', v_panitia,
    'TIDAK_LOLOS', 'Gugur karena tidak hadir pada Tes Hari 2.', now() - interval '1 day', now() - interval '4 days'
  ) RETURNING id INTO v_app_dimas;

  -- Rafli (Anggota Aktif -> PILIH_MK)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, selection_group, test_schedule,
    day1_attended, day1_score, day2_attended, day2_score, day3_attended, day3_score,
    total_score, rank_position, final_decision, final_notes, verified_at,
    assigned_homebase_lab_id, meetup_confirmed, meetup_confirmed_at, submitted_at
  ) VALUES (
    v_active_period, v_anggota, '240411100001', 'Rafli Khiyanuran Bazhari', 'anggota@labti.utm.ac.id', '085231000001', 2024, 5, 3.82, v_lab_rpl,
    'Mengembangkan kompetensi rekayasa perangkat lunak dan membantu praktikum Lab TI UTM.',
    'PILIH_MK',
    '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"Semua 5 berkas wajib lengkap & valid."}'::jsonb,
    'Kelompok Seleksi Genap — Grup A', v_yohanes_sched,
    true, 93.50, true, 91.00, true, 92.00,
    92.25, 1, 'LOLOS', 'Ditetapkan lolos menjadi Warga Lab TI UTM.', now() - interval '2 days',
    v_lab_rpl, true, now() - interval '1 day', now() - interval '5 days'
  ) RETURNING id INTO v_app_rafli;

  -- Fajar (Anggota Aktif -> BERTUGAS)
  INSERT INTO public.applications (
    period_id, user_id, nim, full_name, email, phone, angkatan, semester, ipk, preferred_lab_id,
    motivation, bpmn_state, validation_result, selection_group, test_schedule,
    day1_attended, day1_score, day2_attended, day2_score, day3_attended, day3_score,
    total_score, rank_position, final_decision, final_notes, verified_at,
    assigned_homebase_lab_id, meetup_confirmed, meetup_confirmed_at, submitted_at
  ) VALUES (
    v_active_period, v_fajar, '240411100103', 'Muhammad Fajar Nugroho', 'fajar@labti.utm.ac.id', '085231000103', 2024, 5, 3.74, v_lab_sc,
    'Mengajar praktikum Kecerdasan Buatan & Basis Data.',
    'BERTUGAS',
    '{"passed":true,"ipk_ok":true,"semester_ok":true,"missing_docs":[],"invalid_docs":[],"summary":"Semua 5 berkas wajib lengkap & valid."}'::jsonb,
    'Kelompok Seleksi Genap — Grup A', v_yohanes_sched,
    true, 88.00, true, 89.00, true, 90.00,
    88.85, 2, 'LOLOS', 'Ditetapkan lolos menjadi Warga Lab TI UTM.', now() - interval '2 days',
    v_lab_sc, true, now() - interval '1 day', now() - interval '5 days'
  ) RETURNING id INTO v_app_fajar;

  -- Seed application_documents metadata (Siti 4/5; others 5/5)
  FOR v_doc IN SELECT * FROM jsonb_array_elements(v_doc_reqs) LOOP
    IF (v_doc->>'key') <> 'portofolio' THEN
      INSERT INTO public.application_documents (application_id, user_id, doc_key, doc_label, original_filename, storage_path, mime_type, size_bytes, validation_message)
      VALUES (v_app_siti, v_calon, v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_250411100021.pdf', 'seed/' || (v_doc->>'key') || '_250411100021.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem');
    END IF;

    INSERT INTO public.application_documents (application_id, user_id, doc_key, doc_label, original_filename, storage_path, mime_type, size_bytes, validation_message)
    VALUES
      (v_app_yohanes, v_yohanes, v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_240411100097.pdf', 'seed/' || (v_doc->>'key') || '_240411100097.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem'),
      (v_app_fathan,  v_fathan,  v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_240411100190.pdf', 'seed/' || (v_doc->>'key') || '_240411100190.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem'),
      (v_app_qomar,   v_qomar,   v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_240411100128.pdf', 'seed/' || (v_doc->>'key') || '_240411100128.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem'),
      (v_app_dimas,   v_dimas,   v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_250411100044.pdf', 'seed/' || (v_doc->>'key') || '_250411100044.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem'),
      (v_app_rafli,   v_anggota, v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_240411100001.pdf', 'seed/' || (v_doc->>'key') || '_240411100001.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem'),
      (v_app_fajar,   v_fajar,   v_doc->>'key', v_doc->>'label', (v_doc->>'key') || '_240411100103.pdf', 'seed/' || (v_doc->>'key') || '_240411100103.pdf', 'application/pdf', 1024, 'Berkas terverifikasi otomatis oleh sistem');
  END LOOP;

  -- Assistant selections (Fajar fills AI 1/1 quota; Rafli holds Algo IF-1A Senin 08:00-09:40 -> conflicts Strukdat IF-2A!)
  INSERT INTO public.assistant_selections (period_id, application_id, user_id, schedule_id, status, pembekalan_completed, pembekalan_completed_at, validation_summary) VALUES
    (v_active_period, v_app_fajar, v_fajar, v_s_ai_full, 'AKTIF_BERTUGAS', true, now() - interval '1 day', '{"grade_ok":true,"student_grade":"A","required_grade":"B+","quota_ok":true,"conflict_ok":true}'::jsonb),
    (v_active_period, v_app_rafli, v_anggota, v_s_algo_a, 'VALID_MENUNGGU_PEMBEKALAN', false, NULL, '{"grade_ok":true,"student_grade":"A","required_grade":"B","quota_ok":true,"conflict_ok":true}'::jsonb);

  -- Assignment History (PC-06 cross-period permanent archive)
  INSERT INTO public.assignment_history (
    sk_number, period_id, period_name, academic_year, semester_label, user_id, nim, assistant_name,
    homebase_lab_name, course_code, course_name, class_name, schedule_text, room, status, recorded_at, notes
  ) VALUES
    ('SK-LABTI/2025-GASAL/001', v_past_period, 'Rekrutmen Warga Lab & Asisten Gasal 2025/2026', '2025/2026', 'Gasal', v_pengurus, '230411100004', 'Bagas Pratama Putra', 'Lab Jaringan & Keamanan Siber', 'IF23501', 'Jaringan Komputer', 'IF-5A', 'Kamis, 13:00–14:40 WIB', 'Lab Jarkom R.202', 'SELESAI', now() - interval '110 days', 'Tercatat otomatis pada arsip asisten semester Gasal 2025/2026.'),
    ('SK-LABTI/2025-GASAL/002', v_past_period, 'Rekrutmen Warga Lab & Asisten Gasal 2025/2026', '2025/2026', 'Gasal', v_panitia, '230411100010', 'Nadia Kusuma Wardhani', 'Lab Rekayasa Perangkat Lunak', 'IF23302', 'Basis Data', 'IF-3B', 'Selasa, 13:00–14:40 WIB', 'Lab RPL R.201', 'SELESAI', now() - interval '110 days', 'Penugasan asisten periode Gasal selesai 100%.'),
    ('SK-LABTI/2026-GENAP/001', v_active_period, 'Rekrutmen Warga Lab & Asisten Genap 2026/2027', '2026/2027', 'Genap', v_fajar, '240411100103', 'Muhammad Fajar Nugroho', 'Lab Komputasi Cerdas & Data', 'IF23603', 'Kecerdasan Buatan', 'IF-6A', 'Jumat, 08:00–09:40 WIB', 'Lab SC R.301', 'AKTIF_BERTUGAS', now() - interval '1 day', 'Lulus pembekalan asisten & resmi bertugas Semester Genap 2026/2027.');

  -- Notifications
  INSERT INTO public.notifications (user_id, application_id, bpmn_task_id, title, message, category, is_read, created_at) VALUES
    (v_calon, v_app_siti, 'Task_NotifKurang', 'Revisi Berkas Diperlukan (1 Berkas Kurang)', 'Sistem validasi otomatis mendeteksi berkas "Pas Foto & Portofolio Proyek" belum diunggah. Silakan lengkapi sebelum masa pendaftaran ditutup.', 'WARNING', false, now() - interval '2 days'),
    (v_yohanes, v_app_yohanes, 'Task_NotifJadwal', 'Berkas Lengkap — Masuk Grup & Jadwal Seleksi Otomatis', 'Selamat! 5 berkas Anda valid. Anda otomatis masuk Kelompok Seleksi Genap — Grup A.', 'SUCCESS', true, now() - interval '3 days'),
    (v_anggota, v_app_rafli, 'Task_NotifAkhir', 'Selamat! Anda Ditetapkan Sebagai Warga Lab TI UTM', 'Anda LOLOS menjadi Warga Lab dengan Homebase Lab Rekayasa Perangkat Lunak. Pemilihan MK Minggu ke-3–4 telah dibuka.', 'SUCCESS', false, now() - interval '2 days'),
    (v_fajar, v_app_fajar, 'Task_CatatRiwayat', 'SK Penugasan Asisten Praktikum Tercatat', 'Riwayat penugasan Anda untuk MK Kecerdasan Buatan (IF-6A) tercatat permanen pada SK-LABTI/2026-GENAP/001.', 'SUCCESS', false, now() - interval '1 day');

  -- Telemetry events
  INSERT INTO public.process_events (period_id, application_id, actor_lane, bpmn_node_id, bpmn_node_name, is_automated, duration_ms, summary, created_at) VALUES
    (v_active_period, NULL, 'Panitia Rekrutmen', 'Task_BukaPeriode', 'Membuka Periode & Mengatur Syarat di Sistem', false, 180000, 'Periode Genap 2026/2027 dibuka dengan 5 syarat berkas & rubrik digital.', now() - interval '5 days'),
    (v_active_period, v_app_siti, 'Sistem Informasi Lab', 'Task_ValidasiBerkas', 'Memvalidasi Kelengkapan Berkas Otomatis', true, 42, 'Terdeteksi 1 berkas kurang (portofolio); dikirim notifikasi revisi.', now() - interval '2 days'),
    (v_active_period, v_app_yohanes, 'Sistem Informasi Lab', 'Task_NotifJadwal', 'Memasukkan ke Grup & Mengirim Jadwal Tes', true, 35, 'Yohanes Oktanio masuk Grup A & menerima jadwal tes 3 hari otomatis.', now() - interval '3 days'),
    (v_active_period, v_app_fathan, 'Sistem Informasi Lab', 'Task_RekapOtomatis', 'Merekap Nilai & Pemeringkatan Otomatis', true, 24, 'Rekap nilai Hari 1–3 selesai otomatis: Fathan (88.94), Qomaruddin (81.98).', now() - interval '1 day'),
    (v_active_period, v_app_rafli, 'Pengurus', 'Task_Homebase', 'Menentukan Homebase di Sistem', false, 45000, 'Rafli ditempatkan di Lab Rekayasa Perangkat Lunak.', now() - interval '2 days'),
    (v_active_period, v_app_fajar, 'Sistem Informasi Lab', 'Task_CatatRiwayat', 'Mencatat Riwayat Penugasan ke Database', true, 22, 'Arsip SK-LABTI/2026-GENAP/001 tersimpan permanen.', now() - interval '1 day');
END $$;
