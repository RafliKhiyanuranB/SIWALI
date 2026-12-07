import { STORAGE_BUCKET, supabase } from './lib/supabase';
import type { Json } from './lib/database.types';
import type {
  AcceptedPastApplicant,
  Application,
  ApplicationDocument,
  AssistantSelection,
  AssignmentHistoryRecord,
  CourseSchedule,
  DocumentRequirement,
  KpiRow,
  Lab,
  NotificationItem,
  PastApplicantRecord,
  RecruitmentPeriod,
  RubricConfig,
  SpecialEscalation,
  StudentGrade,
  TestSchedule,
  ValidationResult,
} from './types';

export const STATE_META: Record<
  string,
  { label: string; tone: 'navy' | 'amber' | 'green' | 'red' | 'neutral'; desc: string }
> = {
  DRAFT: { label: 'Draf', tone: 'neutral', desc: 'Formulir belum dikirim.' },
  MENUNGGU_VALIDASI: { label: 'Validasi Sistem', tone: 'navy', desc: 'Berkas sedang dicek sistem.' },
  PERLU_REVISI: { label: 'Perlu Revisi Berkas', tone: 'amber', desc: 'Ada syarat berkas yang belum lengkap.' },
  GUGUR_BERKAS: { label: 'Gugur Seleksi Berkas', tone: 'red', desc: 'Masa daftar berakhir sebelum berkas lengkap.' },
  LOLOS_BERKAS: { label: 'Lolos Berkas • Terjadwal Tes', tone: 'green', desc: 'Sudah masuk grup & siap Tes Hari 1.' },
  GUGUR_HARI_1: { label: 'Gugur Tes Hari 1', tone: 'red', desc: 'Tidak hadir pada Tes Hari 1.' },
  TES_HARI_1_SELESAI: { label: 'Selesai Tes Hari 1', tone: 'navy', desc: 'Lanjut Tes Hari 2: Simulasi Mengajar.' },
  GUGUR_HARI_2: { label: 'Gugur Tes Hari 2', tone: 'red', desc: 'Tidak hadir pada Tes Hari 2.' },
  TES_HARI_2_SELESAI: { label: 'Selesai Tes Hari 2', tone: 'navy', desc: 'Lanjut Tes Hari 3: Wawancara.' },
  GUGUR_HARI_3: { label: 'Gugur Tes Hari 3', tone: 'red', desc: 'Tidak hadir pada Tes Hari 3.' },
  TES_HARI_3_SELESAI: { label: 'Selesai Tes Hari 3', tone: 'navy', desc: 'Menunggu rekap nilai otomatis.' },
  TEREKAP: { label: 'Nilai Terevaluasi', tone: 'navy', desc: 'Peringkat otomatis tersedia; menunggu verifikasi.' },
  GUGUR_AKHIR: { label: 'Belum Lolos Seleksi', tone: 'red', desc: 'Belum memenuhi kriteria kelulusan akhir.' },
  LOLOS_WARGALAB: { label: 'Lolos Warga Lab', tone: 'green', desc: 'Menunggu penetapan Homebase Lab oleh Pengurus.' },
  HOMEBASE_DITETAPKAN: { label: 'Homebase Ditetapkan', tone: 'green', desc: 'Silakan ikuti Meet Up & konfirmasi kehadiran.' },
  MENUNGGU_MINGGU_34: { label: 'Menunggu Minggu 3–4', tone: 'amber', desc: 'Menunggu pembukaan pemilihan MK semester baru.' },
  PILIH_MK: { label: 'Pemilihan MK & Pembekalan', tone: 'navy', desc: 'Silakan pilih MK praktikum & ikuti pembekalan.' },
  VALID_PEMBEKALAN: { label: 'Siap Pembekalan', tone: 'navy', desc: 'Jadwal MK valid; lanjut pembekalan asisten.' },
  BERTUGAS: { label: 'Asisten Praktikum Aktif', tone: 'green', desc: 'Resmi bertugas & tercatat di arsip SK Lab.' },
};

export function parseDecimalInput(value: string | number): number {
  return Number(String(value).trim().replace(',', '.'));
}

export function formatDateId(iso?: string | null) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTimeId(iso?: string | null) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function badgeClasses(tone: 'navy' | 'amber' | 'green' | 'red' | 'neutral') {
  switch (tone) {
    case 'green':
      return 'bg-[#EAF7F1] text-[#196F4B] border-[#BFE6D4]';
    case 'amber':
      return 'bg-[#FEF5E6] text-[#9E5608] border-[#F6D7A1]';
    case 'red':
      return 'bg-[#FCECEB] text-[#B0322E] border-[#F3C5C3]';
    case 'navy':
      return 'bg-[#EAF0F7] text-[#1A355B] border-[#C7D6EA]';
    default:
      return 'bg-[#EFECE4] text-[#5A606C] border-[#DDD7C9]';
  }
}

function hydratePeriodRow(row: Record<string, unknown>): RecruitmentPeriod {
  return {
    ...(row as unknown as RecruitmentPeriod),
    min_ipk: Number(row.min_ipk),
    passing_score: Number(row.passing_score),
    document_requirements: (row.document_requirements || []) as DocumentRequirement[],
    rubric_config: row.rubric_config as RubricConfig,
  };
}

function hydrateAppRow(
  row: Record<string, unknown>,
  labsMap: Map<number, Lab>,
  docsByApp: Map<number, ApplicationDocument[]>
): Application {
  const prefId = row.preferred_lab_id ? Number(row.preferred_lab_id) : null;
  const hbId = row.assigned_homebase_lab_id ? Number(row.assigned_homebase_lab_id) : null;
  const id = Number(row.id);

  return {
    ...(row as unknown as Application),
    ipk: Number(row.ipk),
    day1_score: row.day1_score != null ? Number(row.day1_score) : null,
    day2_score: row.day2_score != null ? Number(row.day2_score) : null,
    day3_score: row.day3_score != null ? Number(row.day3_score) : null,
    total_score: row.total_score != null ? Number(row.total_score) : null,
    skills: (row.skills || []) as string[],
    validation_result: (row.validation_result || null) as ValidationResult | null,
    test_schedule: (row.test_schedule || null) as TestSchedule | null,
    day1_rubric: (row.day1_rubric || null) as Record<string, number> | null,
    day2_rubric: (row.day2_rubric || null) as Record<string, number> | null,
    day3_rubric: (row.day3_rubric || null) as Record<string, number> | null,
    preferred_lab: prefId ? labsMap.get(prefId) || null : null,
    assigned_homebase_lab: hbId ? labsMap.get(hbId) || null : null,
    documents: docsByApp.get(id) || [],
  };
}

export async function fetchActivePeriod(): Promise<RecruitmentPeriod | null> {
  const { data: openRow, error } = await supabase
    .from('recruitment_periods')
    .select('*')
    .neq('status', 'CLOSED')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (openRow) return hydratePeriodRow(openRow);

  const { data: latestRow, error: err2 } = await supabase
    .from('recruitment_periods')
    .select('*')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (err2) throw err2;
  return latestRow ? hydratePeriodRow(latestRow) : null;
}

export async function fetchAllPeriods(): Promise<RecruitmentPeriod[]> {
  const { data, error } = await supabase
    .from('recruitment_periods')
    .select('*')
    .order('id', { ascending: false });
  if (error) throw error;
  return (data || []).map((r) => hydratePeriodRow(r));
}

export async function fetchAllLabs(): Promise<Lab[]> {
  const { data, error } = await supabase.from('labs').select('*').order('id', { ascending: true });
  if (error) throw error;
  return (data || []) as Lab[];
}

export async function fetchNotifications(userId: string): Promise<NotificationItem[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('id', { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data || []) as NotificationItem[];
}

export async function markAllNotificationsRead(userId: string) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw error;
}

export async function markNotificationRead(id: number, userId: string) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function openStoredDocument(storagePath: string) {
  if (storagePath.startsWith('seed/')) {
    throw new Error(
      'Berkas contoh bawaan tidak memiliki file fisik di Storage. Unggah berkas baru untuk menguji unduh dari Supabase Storage.'
    );
  }
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 120);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Gagal membuat tautan berkas dari Supabase Storage.');
  }
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
}

export async function fetchPortalData(userId: string) {
  const [period, labs] = await Promise.all([fetchActivePeriod(), fetchAllLabs()]);
  const labsMap = new Map(labs.map((l) => [l.id, l]));

  if (!period) {
    return {
      period: null,
      labs,
      application: null,
      grades: [] as StudentGrade[],
      schedules: [] as CourseSchedule[],
      mySelections: [] as AssistantSelection[],
      myHistory: [] as AssignmentHistoryRecord[],
    };
  }

  const [{ data: appRow, error: appErr }, { data: gradeRows, error: gradeErr }, { data: histRows, error: histErr }] =
    await Promise.all([
      supabase
        .from('applications')
        .select('*')
        .eq('period_id', period.id)
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('student_course_grades')
        .select('course_id, grade, courses(code, name, min_grade)')
        .eq('user_id', userId),
      supabase
        .from('assignment_history')
        .select('*')
        .eq('user_id', userId)
        .order('id', { ascending: false }),
    ]);

  if (appErr) throw appErr;
  if (gradeErr) throw gradeErr;
  if (histErr) throw histErr;

  let application: Application | null = null;
  if (appRow) {
    const { data: docRows, error: docErr } = await supabase
      .from('application_documents')
      .select('*')
      .eq('application_id', appRow.id)
      .order('id', { ascending: true });
    if (docErr) throw docErr;
    const docsMap = new Map<number, ApplicationDocument[]>([
      [appRow.id, (docRows || []) as ApplicationDocument[]],
    ]);
    application = hydrateAppRow(appRow as unknown as Record<string, unknown>, labsMap, docsMap);
  }

  const grades: StudentGrade[] = (gradeRows || []).map((g) => {
    const c = g.courses as unknown as { code: string; name: string; min_grade: string } | null;
    return {
      course_id: g.course_id,
      grade: g.grade,
      code: c?.code || '',
      name: c?.name || '',
      min_grade: c?.min_grade || 'B',
    };
  });

  const { data: schedRpc, error: schedErr } = await supabase.rpc(
    'get_course_schedules_with_eligibility',
    { p_period_id: period.id }
  );
  if (schedErr) throw schedErr;
  const schedules = (schedRpc || []) as unknown as CourseSchedule[];

  const { data: selRows, error: selErr } = await supabase
    .from('assistant_selections')
    .select(
      '*, course_schedules(class_name, day_of_week, start_time, end_time, room, courses(code, name))'
    )
    .eq('user_id', userId)
    .eq('period_id', period.id)
    .neq('status', 'DIBATALKAN')
    .order('id', { ascending: false });
  if (selErr) throw selErr;

  const mySelections: AssistantSelection[] = (selRows || []).map((s) => {
    const cs = s.course_schedules as unknown as {
      class_name: string;
      day_of_week: string;
      start_time: string;
      end_time: string;
      room: string;
      courses: { code: string; name: string } | null;
    } | null;
    return {
      id: s.id,
      period_id: s.period_id,
      application_id: s.application_id,
      user_id: s.user_id,
      schedule_id: s.schedule_id,
      status: s.status as AssistantSelection['status'],
      pembekalan_completed: s.pembekalan_completed,
      pembekalan_completed_at: s.pembekalan_completed_at,
      validation_summary: (s.validation_summary || {}) as Record<string, unknown>,
      created_at: s.created_at,
      class_name: cs?.class_name || '',
      day_of_week: cs?.day_of_week || '',
      start_time: cs?.start_time || '',
      end_time: cs?.end_time || '',
      room: cs?.room || '',
      course_code: cs?.courses?.code || '',
      course_name: cs?.courses?.name || '',
    };
  });

  return {
    period,
    labs,
    application,
    grades,
    schedules,
    mySelections,
    myHistory: (histRows || []) as AssignmentHistoryRecord[],
  };
}

export async function submitApplicationWithStorage(params: {
  userId: string;
  period: RecruitmentPeriod;
  existingApp: Application | null;
  form: {
    nim: string;
    full_name: string;
    email: string;
    phone: string;
    angkatan: number;
    semester: number;
    ipk: number;
    preferred_lab_id: number | null;
    motivation: string;
  };
  files: Record<string, File | null>;
}) {
  const { userId, period, existingApp, form, files } = params;

  if (form.ipk < period.min_ipk) {
    throw new Error(`IPK (${form.ipk.toFixed(2)}) di bawah syarat minimal periode (${period.min_ipk.toFixed(2)}).`);
  }
  if (form.semester < period.min_semester) {
    throw new Error(`Semester (${form.semester}) di bawah syarat minimal periode (Semester ${period.min_semester}).`);
  }

  // Pre-validate selected file formats and sizes before uploading or mutating database state
  for (const reqDoc of period.document_requirements) {
    const file = files[reqDoc.key];
    if (!file) continue;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (reqDoc.allowed_ext.length > 0 && !reqDoc.allowed_ext.map((e) => e.toLowerCase()).includes(ext)) {
      throw new Error(
        `Format berkas "${reqDoc.label}" (.${ext || '?'}) tidak didukung. Gunakan: ${reqDoc.allowed_ext.join(', ')}.`
      );
    }
    const maxBytes = (reqDoc.max_mb || 5) * 1048576;
    if (file.size <= 0 || file.size > maxBytes) {
      throw new Error(
        `Ukuran berkas "${reqDoc.label}" harus antara 1 byte hingga maksimal ${reqDoc.max_mb || 5} MB.`
      );
    }
  }

  // Upload any newly selected files to private Supabase Storage first
  const uploadedDocs: Array<{
    doc_key: string;
    doc_label: string;
    original_filename: string;
    storage_path: string;
    mime_type: string;
    size_bytes: number;
  }> = [];

  const folderSegment = existingApp ? String(existingApp.id) : `period_${period.id}`;
  for (const reqDoc of period.document_requirements) {
    const file = files[reqDoc.key];
    if (!file) continue;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
    const storagePath = `${userId}/${folderSegment}/${reqDoc.key}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, file, { upsert: true, contentType: file.type || 'application/pdf' });
    if (upErr) throw upErr;

    uploadedDocs.push({
      doc_key: reqDoc.key,
      doc_label: reqDoc.label,
      original_filename: file.name,
      storage_path: storagePath,
      mime_type: file.type || 'application/pdf',
      size_bytes: file.size,
    });
  }

  // Single atomic Postgres RPC: saves form + doc metadata + evaluates BPMN rules in one transaction
  const { data: outcome, error: rpcErr } = await supabase.rpc('submit_application_and_evaluate', {
    p_period_id: period.id,
    p_nim: form.nim,
    p_full_name: form.full_name,
    p_email: form.email,
    p_phone: form.phone,
    p_angkatan: form.angkatan,
    p_semester: form.semester,
    p_ipk: form.ipk,
    p_preferred_lab_id: form.preferred_lab_id,
    p_motivation: form.motivation,
    p_docs: uploadedDocs as unknown as Json,
  });
  if (rpcErr) throw rpcErr;

  return outcome as unknown as { state: string; validation: ValidationResult };
}

export async function confirmMeetupRpc(periodId: number) {
  const { error } = await supabase.rpc('confirm_meetup', { p_period_id: periodId });
  if (error) throw error;
}

export async function selectCourseRpc(scheduleId: number) {
  const { data, error } = await supabase.rpc('validate_and_select_course', {
    p_schedule_id: scheduleId,
  });
  if (error) throw error;
  return data as { valid: boolean; reason?: string; checks?: Record<string, unknown>; selection_id?: number };
}

export async function dropCourseSelection(selectionId: number) {
  const { error } = await supabase
    .from('assistant_selections')
    .update({ status: 'DIBATALKAN' })
    .eq('id', selectionId);
  if (error) throw error;
}

export async function completePembekalanRpc(selectionId: number) {
  const { data, error } = await supabase.rpc('complete_pembekalan_and_record', {
    p_selection_id: selectionId,
  });
  if (error) throw error;
  return data as unknown as AssignmentHistoryRecord;
}

// ==================== PANITIA & PENGURUS DATA LAYER ====================

export async function fetchPanitiaApplications(periodId: number) {
  const [labs, { data: pRow, error: pErr }, { data: appRows, error: aErr }] = await Promise.all([
    fetchAllLabs(),
    supabase.from('recruitment_periods').select('*').eq('id', periodId).single(),
    supabase
      .from('applications')
      .select('*')
      .eq('period_id', periodId)
      .order('rank_position', { ascending: true, nullsFirst: false })
      .order('id', { ascending: false }),
  ]);

  if (pErr) throw pErr;
  if (aErr) throw aErr;

  const appIds = (appRows || []).map((a) => a.id);
  const docsMap = new Map<number, ApplicationDocument[]>();
  if (appIds.length > 0) {
    const { data: docRows, error: dErr } = await supabase
      .from('application_documents')
      .select('*')
      .in('application_id', appIds);
    if (dErr) throw dErr;
    for (const d of (docRows || []) as ApplicationDocument[]) {
      const list = docsMap.get(d.application_id) || [];
      list.push(d);
      docsMap.set(d.application_id, list);
    }
  }

  const labsMap = new Map(labs.map((l) => [l.id, l]));
  return {
    period: hydratePeriodRow(pRow as unknown as Record<string, unknown>),
    applications: (appRows || []).map((r) =>
      hydrateAppRow(r as unknown as Record<string, unknown>, labsMap, docsMap)
    ),
  };
}

export async function revalidateApplicationRpc(applicationId: number) {
  const { data, error } = await supabase.rpc('evaluate_application_documents', {
    p_application_id: applicationId,
  });
  if (error) throw error;
  return data as unknown as { state: string; validation: ValidationResult };
}

export async function submitDayGradeRpc(params: {
  applicationId: number;
  day: number;
  attended: boolean;
  criteriaScores: Record<string, number>;
  notes: string;
}) {
  const { data, error } = await supabase.rpc('submit_day_assessment', {
    p_application_id: params.applicationId,
    p_day: params.day,
    p_attended: params.attended,
    p_criteria_scores: params.criteriaScores as unknown as Json,
    p_notes: params.notes,
  });
  if (error) throw error;
  return data as { bpmn_state: string; score?: number; autoRekap?: { count: number; durationMs: number } | null };
}

export async function runAutoRekapRpc(periodId: number) {
  const { data, error } = await supabase.rpc('run_auto_rekap', { p_period_id: periodId });
  if (error) throw error;
  return data as { count: number; durationMs: number };
}

export async function verifyAndPublishRpc(periodId: number, passedIds: number[], notes: string) {
  const { data, error } = await supabase.rpc('verify_and_publish_results', {
    p_period_id: periodId,
    p_passed_ids: passedIds,
    p_notes: notes,
  });
  if (error) throw error;
  return data as { outcome: string; passedCount: number; failedCount: number };
}

export async function updatePeriodSettings(
  periodId: number,
  updates: {
    name: string;
    status: RecruitmentPeriod['status'];
    registration_end: string;
    min_ipk: number;
    quota_target: number;
    passing_score: number;
    group_channel_url?: string;
  }
) {
  const { error } = await supabase.from('recruitment_periods').update(updates).eq('id', periodId);
  if (error) throw error;
}

export async function createNewPeriod(params: {
  name: string;
  academic_year: string;
  semester_label: string;
  quota_target?: number;
  createdBy: string;
  templatePeriod: RecruitmentPeriod | null;
}) {
  const now = new Date();
  const regEnd = new Date(now.getTime() + 14 * 86400_000).toISOString();
  const d1 = new Date(now.getTime() + 16 * 86400_000).toISOString().slice(0, 10);
  const d2 = new Date(now.getTime() + 17 * 86400_000).toISOString().slice(0, 10);
  const d3 = new Date(now.getTime() + 18 * 86400_000).toISOString().slice(0, 10);

  const defaultDocs = params.templatePeriod?.document_requirements || [];
  const defaultRubric = params.templatePeriod?.rubric_config || {};

  const { data, error } = await supabase
    .from('recruitment_periods')
    .insert({
      name: params.name,
      academic_year: params.academic_year,
      semester_label: params.semester_label,
      status: 'OPEN',
      registration_start: now.toISOString(),
      registration_end: regEnd,
      min_ipk: 3.0,
      min_semester: 3,
      quota_target: Math.max(1, params.quota_target ?? 24),
      passing_score: 75,
      selection_group_prefix: 'Kelompok Seleksi',
      group_channel_url: '',
      day1_date: d1,
      day2_date: d2,
      day3_date: d3,
      day1_location: 'Lab Pemrograman Dasar R.103',
      day2_location: 'Ruang Microteaching TI Lt. 2',
      day3_location: 'Lab Komputasi Cerdas R.301',
      document_requirements: defaultDocs as unknown as NonNullable<Json>,
      rubric_config: defaultRubric as unknown as NonNullable<Json>,
      mk_selection_open: false,
      meetup_schedule: 'Sabtu Awal Perkuliahan • 09:00 WIB',
      meetup_location: 'Aula Gedung Lab TI UTM',
      pembekalan_schedule: 'Sabtu Minggu ke-3 • 09:30 WIB',
      pembekalan_location: 'Lab RPL R.201',
      created_by: params.createdBy,
    })
    .select('*')
    .single();
  if (error) throw error;
  return hydratePeriodRow(data as unknown as Record<string, unknown>);
}

export async function fetchPengurusData(periodId: number) {
  const [
    labs,
    { data: pRow, error: pErr },
    { data: memberRows, error: mErr },
    { data: selRows, error: sErr },
    { data: courseRows, error: cErr },
    { data: schedRows, error: scErr },
    { data: escRows, error: eErr },
  ] = await Promise.all([
    fetchAllLabs(),
    supabase.from('recruitment_periods').select('*').eq('id', periodId).single(),
    supabase
      .from('applications')
      .select('*')
      .eq('period_id', periodId)
      .eq('final_decision', 'LOLOS')
      .order('rank_position', { ascending: true, nullsFirst: false }),
    supabase
      .from('assistant_selections')
      .select(
        '*, profiles(nim, full_name), course_schedules(class_name, day_of_week, start_time, end_time, courses(code, name))'
      )
      .eq('period_id', periodId)
      .neq('status', 'DIBATALKAN')
      .order('id', { ascending: false }),
    supabase.from('courses').select('*').order('semester_paket', { ascending: true }),
    supabase
      .from('course_schedules')
      .select('*, courses(code, name, min_grade, semester_paket)')
      .eq('period_id', periodId)
      .order('id', { ascending: true }),
    supabase
      .from('special_escalations')
      .select('*, recruitment_periods(name, registration_end, passing_score)')
      .order('id', { ascending: false }),
  ]);

  if (pErr) throw pErr;
  if (mErr) throw mErr;
  if (sErr) throw sErr;
  if (cErr) throw cErr;
  if (scErr) throw scErr;
  if (eErr) throw eErr;

  const labsMap = new Map(labs.map((l) => [l.id, l]));
  const filledMap = new Map<number, number>();
  for (const s of selRows || []) {
    filledMap.set(s.schedule_id, (filledMap.get(s.schedule_id) || 0) + 1);
  }

  return {
    period: hydratePeriodRow(pRow as unknown as Record<string, unknown>),
    labs,
    passedMembers: (memberRows || []).map((r) =>
      hydrateAppRow(r as unknown as Record<string, unknown>, labsMap, new Map())
    ),
    activeSelections: (selRows || []).map((s) => {
      const prof = s.profiles as unknown as { nim: string; full_name: string } | null;
      const cs = s.course_schedules as unknown as {
        class_name: string;
        day_of_week: string;
        start_time: string;
        end_time: string;
        courses: { code: string; name: string } | null;
      } | null;
      return {
        id: s.id,
        nim: prof?.nim || '',
        full_name: prof?.full_name || '',
        course_code: cs?.courses?.code || '',
        course_name: cs?.courses?.name || '',
        class_name: cs?.class_name || '',
        day_of_week: cs?.day_of_week || '',
        start_time: cs?.start_time || '',
        end_time: cs?.end_time || '',
        pembekalan_completed: s.pembekalan_completed,
      };
    }),
    courses: (courseRows || []).map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      min_grade: c.min_grade,
    })),
    schedules: (schedRows || []).map((sc) => {
      const c = sc.courses as unknown as { code: string; name: string; min_grade: string } | null;
      return {
        id: sc.id,
        period_id: sc.period_id,
        course_id: sc.course_id,
        course_code: c?.code || '',
        course_name: c?.name || '',
        course_min_grade: c?.min_grade || 'B',
        class_name: sc.class_name,
        day_of_week: sc.day_of_week,
        start_time: sc.start_time,
        end_time: sc.end_time,
        room: sc.room,
        quota: sc.quota,
        filled: filledMap.get(sc.id) || 0,
      } as CourseSchedule;
    }),
    escalations: (escRows || []).map((e) => {
      const p = e.recruitment_periods as unknown as {
        name: string;
        registration_end: string;
        passing_score: number;
      } | null;
      return {
        id: e.id,
        period_id: e.period_id,
        period_name: p?.name || '-',
        registration_end: p?.registration_end || '',
        passing_score: p?.passing_score || 75,
        triggered_by_name: null,
        resolved_by_name: null,
        reason: e.reason,
        status: e.status as 'OPEN' | 'RESOLVED',
        resolution_action: e.resolution_action,
        new_registration_end: e.new_registration_end,
        resolution_notes: e.resolution_notes,
        created_at: e.created_at,
        resolved_at: e.resolved_at,
      } as SpecialEscalation;
    }),
  };
}

export async function assignHomebaseRpc(applicationId: number, labId: number) {
  const { error } = await supabase.rpc('assign_homebase', {
    p_application_id: applicationId,
    p_lab_id: labId,
  });
  if (error) throw error;
}

export async function toggleMkWindowRpc(periodId: number, open: boolean) {
  const { error } = await supabase.rpc('toggle_mk_window', {
    p_period_id: periodId,
    p_open: open,
  });
  if (error) throw error;
}

export async function addCourseSchedule(params: {
  period_id: number;
  course_id: number;
  class_name: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  quota: number;
}) {
  const { error } = await supabase.from('course_schedules').insert(params);
  if (error) throw error;
}

export async function adjustScheduleQuota(scheduleId: number, quota: number) {
  const { error } = await supabase.from('course_schedules').update({ quota }).eq('id', scheduleId);
  if (error) throw error;
}

export async function deleteCourseSchedule(scheduleId: number) {
  const { error } = await supabase.from('course_schedules').delete().eq('id', scheduleId);
  if (error) throw error;
}

export async function resolveEscalationRpc(params: {
  escalationId: number;
  action: string;
  newEndIso: string;
  newPassing: number;
  notes: string;
}) {
  const { error } = await supabase.rpc('resolve_special_escalation', {
    p_escalation_id: params.escalationId,
    p_action: params.action,
    p_new_end: params.newEndIso,
    p_new_passing: params.newPassing,
    p_notes: params.notes,
  });
  if (error) throw error;
}

export async function fetchAssignmentHistory(filters: {
  periodId?: string;
  lab?: string;
  search?: string;
}) {
  let query = supabase.from('assignment_history').select('*').order('id', { ascending: false });
  if (filters.periodId) query = query.eq('period_id', Number(filters.periodId));
  if (filters.lab) query = query.eq('homebase_lab_name', filters.lab);

  const { data, error } = await query;
  if (error) throw error;

  let rows = (data || []) as AssignmentHistoryRecord[];
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.assistant_name.toLowerCase().includes(q) ||
        r.nim.toLowerCase().includes(q) ||
        r.course_name.toLowerCase().includes(q) ||
        r.sk_number.toLowerCase().includes(q)
    );
  }
  return rows;
}

export async function fetchPastApplicantsArchive(filters: {
  periodFilter?: string;
  decision?: string;
  search?: string;
}): Promise<PastApplicantRecord[]> {
  const [labs, periods, appsRes] = await Promise.all([
    fetchAllLabs(),
    fetchAllPeriods(),
    supabase
      .from('applications')
      .select('*')
      .order('period_id', { ascending: true })
      .order('rank_position', { ascending: true, nullsFirst: false })
      .order('id', { ascending: true }),
  ]);

  if (appsRes.error) throw appsRes.error;

  const labsMap = new Map(labs.map((l) => [l.id, l]));
  const periodsMap = new Map(periods.map((p) => [p.id, p]));

  let rows: PastApplicantRecord[] = (appsRes.data || []).map((r) => {
    const p = periodsMap.get(r.period_id);
    const prefLab = r.preferred_lab_id ? labsMap.get(r.preferred_lab_id) : undefined;
    const homeLab = r.assigned_homebase_lab_id ? labsMap.get(r.assigned_homebase_lab_id) : undefined;
    return {
      id: r.id,
      period_id: r.period_id,
      period_name: p?.name || `Periode #${r.period_id}`,
      academic_year: p?.academic_year || '-',
      semester_label: p?.semester_label || '-',
      period_status: p?.status || 'CLOSED',
      period_quota: p?.quota_target ?? 24,
      nim: r.nim,
      full_name: r.full_name,
      email: r.email,
      angkatan: r.angkatan,
      semester: r.semester,
      ipk: Number(r.ipk),
      bpmn_state: r.bpmn_state,
      selection_group: r.selection_group,
      day1_attended: r.day1_attended,
      day1_score: r.day1_score != null ? Number(r.day1_score) : null,
      day2_attended: r.day2_attended,
      day2_score: r.day2_score != null ? Number(r.day2_score) : null,
      day3_attended: r.day3_attended,
      day3_score: r.day3_score != null ? Number(r.day3_score) : null,
      total_score: r.total_score != null ? Number(r.total_score) : null,
      rank_position: r.rank_position,
      final_decision: r.final_decision as PastApplicantRecord['final_decision'],
      final_notes: r.final_notes,
      preferred_lab_name: prefLab?.name || null,
      homebase_lab_name: homeLab?.name || null,
      submitted_at: r.submitted_at,
    };
  });

  if (filters.periodFilter === 'CLOSED') {
    rows = rows.filter((r) => r.period_status === 'CLOSED');
  } else if (filters.periodFilter && filters.periodFilter !== 'ALL') {
    rows = rows.filter((r) => r.period_id === Number(filters.periodFilter));
  }

  if (filters.decision) {
    rows = rows.filter((r) => r.final_decision === filters.decision);
  }

  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.nim.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.selection_group || '').toLowerCase().includes(q) ||
        (r.homebase_lab_name || '').toLowerCase().includes(q) ||
        (r.preferred_lab_name || '').toLowerCase().includes(q) ||
        r.period_name.toLowerCase().includes(q)
    );
  }

  return rows;
}

export async function fetchAcceptedPastApplicants(filters?: {
  periodId?: string;
  search?: string;
}): Promise<AcceptedPastApplicant[]> {
  const { data, error } = await supabase.rpc('get_accepted_past_applicants', {
    p_period_id: filters?.periodId ? Number(filters.periodId) : undefined,
  });
  if (error) {
    if (error.message?.includes('get_accepted_past_applicants')) {
      throw new Error(
        'Fungsi database arsip pendaftar terdahulu belum diterapkan (jalankan migrasi 202612070001_accepted_past_applicants_rpc.sql di SQL Editor Supabase).'
      );
    }
    throw error;
  }

  let rows = ((data as unknown as AcceptedPastApplicant[]) || []).map((r) => ({
    ...r,
    day1_score: r.day1_score != null ? Number(r.day1_score) : null,
    day2_score: r.day2_score != null ? Number(r.day2_score) : null,
    day3_score: r.day3_score != null ? Number(r.day3_score) : null,
    total_score: r.total_score != null ? Number(r.total_score) : null,
  }));

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.nim.toLowerCase().includes(q) ||
        String(r.angkatan).includes(q) ||
        r.homebase_lab_name.toLowerCase().includes(q) ||
        r.period_name.toLowerCase().includes(q)
    );
  }

  return rows;
}

export async function fetchKpiDashboard(periodId: number | null) {
  const { data, error } = await supabase.rpc('get_kpi_dashboard', {
    p_period_id: periodId ?? undefined,
  });
  if (error) throw error;
  return data as unknown as {
    stateCounts: Record<string, number>;
    devilsQuadrangle: KpiRow[];
  };
}

export async function checkNimRegistered(nim: string): Promise<boolean> {
  const cleanNim = nim.trim();
  if (!cleanNim) return false;
  const { data, error } = await supabase.rpc('is_nim_registered', {
    p_nim: cleanNim,
  });
  if (error) throw error;
  return Boolean(data);
}
