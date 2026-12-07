import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, ChevronDown, ExternalLink, Printer, Trash2, Upload, Users, X } from 'lucide-react';
import type {
  Application,
  AssistantSelection,
  AssignmentHistoryRecord,
  CourseSchedule,
  Lab,
  RecruitmentPeriod,
  StudentGrade,
  User,
} from '../types';
import {
  STATE_META,
  badgeClasses,
  confirmMeetupRpc,
  dropCourseSelection,
  fetchPortalData,
  formatDateId,
  openStoredDocument,
  parseDecimalInput,
  selectCourseRpc,
  submitApplicationWithStorage,
} from '../api';

interface PortalData {
  period: RecruitmentPeriod | null;
  labs: Lab[];
  application: Application | null;
  grades: StudentGrade[];
  schedules: CourseSchedule[];
  mySelections: AssistantSelection[];
  myHistory: AssignmentHistoryRecord[];
}

interface ApplicantPortalProps {
  user: User;
  onRefreshShell: () => Promise<void>;
}

function getDefaultStage(state?: string): number {
  if (!state || ['DRAFT', 'MENUNGGU_VALIDASI', 'PERLU_REVISI', 'GUGUR_BERKAS'].includes(state)) return 1;
  if (
    [
      'LOLOS_BERKAS',
      'GUGUR_HARI_1',
      'TES_HARI_1_SELESAI',
      'GUGUR_HARI_2',
      'TES_HARI_2_SELESAI',
      'GUGUR_HARI_3',
      'TES_HARI_3_SELESAI',
      'TEREKAP',
      'GUGUR_AKHIR',
    ].includes(state)
  ) {
    return 2;
  }
  if (['LOLOS_WARGALAB', 'HOMEBASE_DITETAPKAN', 'MENUNGGU_MINGGU_34'].includes(state)) return 3;
  return 4;
}

export const ApplicantPortal: React.FC<ApplicantPortalProps> = ({ user, onRefreshShell }) => {
  const [data, setData] = useState<PortalData | null>(null);
  const [stage, setStage] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showGroupPanel, setShowGroupPanel] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const messageRef = useRef<HTMLDivElement>(null);

  const [formState, setFormState] = useState({
    nim: user.nim || '',
    full_name: user.full_name || '',
    email: user.email || '',
    phone: user.phone || '',
    angkatan: String(user.angkatan || 2025),
    semester: String(user.semester || 3),
    ipk: String(user.ipk || 3.5),
    preferred_lab_id: '',
    motivation: '',
  });
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File | null>>({});

  async function loadPortal(keepStage = false) {
    if (!data) {
      setLoading(true);
    }
    try {
      const res = await fetchPortalData(user.id);
      setData(res);
      if (!keepStage) {
        setStage(getDefaultStage(res.application?.bpmn_state));
      }
      if (res.application) {
        const a = res.application;
        setFormState({
          nim: a.nim,
          full_name: a.full_name,
          email: a.email,
          phone: a.phone,
          angkatan: String(a.angkatan),
          semester: String(a.semester),
          ipk: String(a.ipk),
          preferred_lab_id: a.preferred_lab_id ? String(a.preferred_lab_id) : '',
          motivation: a.motivation,
        });
      } else if (res.labs.length > 0) {
        setFormState((prev) => ({
          ...prev,
          preferred_lab_id: prev.preferred_lab_id || String(res.labs[0].id),
        }));
      }
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPortal(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.period) return;
    const parsedIpk = parseDecimalInput(formState.ipk);
    const parsedSem = Number(formState.semester);
    if (Number.isNaN(parsedIpk) || parsedIpk < 0 || parsedIpk > 4) {
      setMessage({ tone: 'err', text: 'IPK harus berada di antara 0.00 sampai 4.00.' });
      return;
    }
    if (parsedIpk < data.period.min_ipk) {
      setMessage({
        tone: 'err',
        text: `IPK (${parsedIpk.toFixed(2)}) belum memenuhi syarat minimal periode (${data.period.min_ipk.toFixed(2)}).`,
      });
      return;
    }
    if (Number.isNaN(parsedSem) || parsedSem < 1 || parsedSem > 14) {
      setMessage({ tone: 'err', text: 'Semester harus berada di antara 1 sampai 14.' });
      return;
    }
    if (parsedSem < data.period.min_semester) {
      setMessage({
        tone: 'err',
        text: `Semester (${parsedSem}) belum memenuhi syarat minimal periode (Semester ${data.period.min_semester}).`,
      });
      return;
    }
    setSubmitting(true);
    setMessage(null);
    try {
      const outcome = await submitApplicationWithStorage({
        userId: user.id,
        period: data.period,
        existingApp: data.application,
        form: {
          nim: formState.nim.trim(),
          full_name: formState.full_name.trim(),
          email: formState.email.trim(),
          phone: formState.phone.trim(),
          angkatan: Number(formState.angkatan),
          semester: parsedSem,
          ipk: parsedIpk,
          preferred_lab_id: formState.preferred_lab_id ? Number(formState.preferred_lab_id) : null,
          motivation: formState.motivation.trim(),
        },
        files: selectedFiles,
      });

      setSelectedFiles({});
      setMessage({
        tone: outcome.state === 'LOLOS_BERKAS' ? 'ok' : 'warn',
        text:
          outcome.state === 'LOLOS_BERKAS'
            ? '5 berkas tervalidasi lengkap. Grup seleksi & jadwal Tes Hari 1–3 otomatis dibuat.'
            : outcome.validation.summary,
      });
      await loadPortal(false);
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOpenDoc(storagePath: string) {
    try {
      await openStoredDocument(storagePath);
    } catch (err) {
      setMessage({ tone: 'warn', text: (err as Error).message });
    }
  }

  async function handleConfirmMeetup() {
    if (!data?.period) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await confirmMeetupRpc(data.period.id);
      setMessage({ tone: 'ok', text: 'Kehadiran Meet Up & Homebase dikonfirmasi.' });
      await loadPortal(false);
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSelectMk(scheduleId: number) {
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await selectCourseRpc(scheduleId);
      if (!res.valid) {
        setMessage({ tone: 'err', text: res.reason || 'Pilihan MK ditolak oleh validasi sistem.' });
      } else {
        setMessage({
          tone: 'ok',
          text: 'Pilihan MK lolos validasi sistem (Nilai MK, Kuota, Bebas Bentrok).',
        });
      }
      await loadPortal(true);
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDropMk(selection: AssistantSelection) {
    if (
      !window.confirm(
        `Batalkan pilihan MK ${selection.course_code} — ${selection.course_name} (${selection.class_name})?`
      )
    ) {
      return;
    }
    setSubmitting(true);
    setMessage(null);
    try {
      await dropCourseSelection(selection.id);
      setMessage({ tone: 'ok', text: `Pilihan ${selection.course_code} (${selection.class_name}) dibatalkan.` });
      await loadPortal(true);
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl p-6 text-[13.5px] text-[#6b7280]">Memuat data...</div>;
  }

  const period = data?.period || null;
  const app = data?.application || null;
  const meta = STATE_META[app?.bpmn_state || 'DRAFT'] || STATE_META.DRAFT;
  const canEditDocs = !app || ['DRAFT', 'PERLU_REVISI', 'MENUNGGU_VALIDASI'].includes(app.bpmn_state);

  const stages = [
    { id: 1, title: '1. Pendaftaran & 5 Berkas' },
    { id: 2, title: '2. Seleksi 3 Hari & Rekap' },
    { id: 3, title: '3. Hasil & Homebase' },
    { id: 4, title: '4. Pilih MK & Penugasan' },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="text-[12px] text-[#6b7280]">
            {period?.name} • {user.nim || user.email}
            {period && ` • Kuota Periode: ${period.quota_target} peserta`}
          </div>
          <h2 className="text-[17px] font-bold text-[#111827]">{user.full_name}</h2>
          <p className="text-[13px] text-[#4b5563]">
            {app ? meta.desc : 'Lengkapi form dan 5 berkas wajib di bawah.'}
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${badgeClasses(
            app ? meta.tone : 'neutral'
          )}`}
        >
          {app ? meta.label : 'Belum Mengajukan'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stages.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => {
              setStage(st.id);
              setMessage(null);
            }}
            className={`rounded-lg border px-3 py-2 text-left text-[12.5px] font-semibold transition-colors ${
              stage === st.id
                ? 'border-[#1A355B] bg-[#1A355B] text-white'
                : 'border-[#e5e7eb] bg-white text-[#374151] hover:bg-[#f9fafb]'
            }`}
          >
            {st.title}
          </button>
        ))}
      </div>

      {message && (
        <div
          ref={messageRef}
          className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-[13px] ${
            message.tone === 'ok'
              ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
              : message.tone === 'warn'
              ? 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
              : 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
          }`}
        >
          <span>{message.text}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="shrink-0 opacity-70 hover:opacity-100"
            aria-label="Tutup pesan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {stage === 1 && (
        <form onSubmit={handleSubmitApplication} className="panel space-y-4 p-5">
          <div className="border-b border-[#e5e7eb] pb-3">
            <h3 className="text-[15px] font-bold text-[#111827]">
              Tahap 1 — Form Digital & Unggah 5 Berkas Wajib
            </h3>
            <p className="text-[12.5px] text-[#6b7280]">
              Berkas disimpan di Supabase Storage dan divalidasi otomatis (batas daftar s.d.{' '}
              {formatDateId(period?.registration_end)}
              {period ? ` • Kuota penerimaan: ${period.quota_target} peserta` : ''}).
            </p>
          </div>

          {app?.validation_result && !app.validation_result.passed && (
            <div className="rounded-md border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[12.5px] text-[#92400e]">
              <strong>Catatan Validasi Sistem:</strong> {app.validation_result.summary}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium">NIM</label>
              <input
                type="text"
                disabled={!canEditDocs || Boolean(user.nim)}
                required
                value={formState.nim}
                onChange={(e) => setFormState({ ...formState, nim: e.target.value })}
                className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 font-mono text-[13px] disabled:bg-[#f9fafb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium">Nama Lengkap</label>
              <input
                type="text"
                disabled={!canEditDocs}
                required
                value={formState.full_name}
                onChange={(e) => setFormState({ ...formState, full_name: e.target.value })}
                className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px] disabled:bg-[#f9fafb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium">No. HP / WhatsApp</label>
              <input
                type="text"
                disabled={!canEditDocs}
                required
                value={formState.phone}
                onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px] disabled:bg-[#f9fafb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium">Semester</label>
              <input
                type="number"
                min={1}
                max={14}
                disabled={!canEditDocs}
                required
                value={formState.semester}
                onChange={(e) => setFormState({ ...formState, semester: e.target.value })}
                className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px] disabled:bg-[#f9fafb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium">IPK</label>
              <input
                type="text"
                inputMode="decimal"
                disabled={!canEditDocs}
                required
                value={formState.ipk}
                onChange={(e) => setFormState({ ...formState, ipk: e.target.value })}
                className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 font-mono text-[13px] disabled:bg-[#f9fafb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium">Minat Lab</label>
              <select
                disabled={!canEditDocs}
                value={formState.preferred_lab_id}
                onChange={(e) => setFormState({ ...formState, preferred_lab_id: e.target.value })}
                className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px] disabled:bg-[#f9fafb]"
              >
                {data?.labs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium">Motivasi Singkat</label>
            <textarea
              rows={2}
              disabled={!canEditDocs}
              required
              value={formState.motivation}
              onChange={(e) => setFormState({ ...formState, motivation: e.target.value })}
              className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px] disabled:bg-[#f9fafb]"
            />
          </div>

          <div>
            <h4 className="mb-2 text-[13px] font-bold text-[#111827]">5 Berkas Wajib</h4>
            <div className="divide-y divide-[#e5e7eb] rounded-md border border-[#e5e7eb]">
              {period?.document_requirements.map((req, idx) => {
                const uploaded = app?.documents.find((d) => d.doc_key === req.key);
                const pending = selectedFiles[req.key];
                return (
                  <div
                    key={req.key}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
                  >
                    <div>
                      <div className="font-semibold text-[#111827]">
                        {idx + 1}. {req.label}{' '}
                        <span className="font-mono text-[11px] font-normal text-[#6b7280]">
                          ({req.allowed_ext.join('/')}, maks {req.max_mb} MB)
                        </span>
                      </div>
                      <div className="text-[12px] text-[#6b7280]">
                        {pending ? (
                          <span className="font-medium text-[#1A355B]">
                            Dipilih: {pending.name}
                          </span>
                        ) : uploaded ? (
                          <button
                            type="button"
                            onClick={() => handleOpenDoc(uploaded.storage_path)}
                            className="text-[#166534] hover:underline"
                          >
                            Terunggah: {uploaded.original_filename} ↗
                          </button>
                        ) : (
                          <span className="text-[#92400e]">Belum diunggah</span>
                        )}
                      </div>
                    </div>

                    {canEditDocs && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-[12px] font-medium hover:bg-[#f3f4f6]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploaded || pending ? 'Ganti' : 'Unggah'}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept={req.allowed_ext.map((ext) => `.${ext}`).join(',')}
                          onChange={(e) =>
                            setSelectedFiles((prev) => ({
                              ...prev,
                              [req.key]: e.target.files?.[0] || null,
                            }))
                          }
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {canEditDocs && (
            <div className="space-y-3">
              {message && (
                <div
                  className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-[13px] ${
                    message.tone === 'ok'
                      ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
                      : message.tone === 'warn'
                      ? 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
                      : 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
                  }`}
                >
                  <span>{message.text}</span>
                  <button
                    type="button"
                    onClick={() => setMessage(null)}
                    className="shrink-0 opacity-70 hover:opacity-100"
                    aria-label="Tutup pesan"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-[#1A355B] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#142a48] disabled:opacity-60"
                >
                  {submitting
                    ? 'Mengunggah & Memvalidasi...'
                    : app
                    ? 'Kirim Revisi & Validasi Ulang'
                    : 'Kirim & Validasi Otomatis'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {stage === 2 && (
        <div className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
            <div>
              <h3 className="text-[15px] font-bold text-[#111827]">
                Tahap 2 — Grup Seleksi & Jadwal Tes 3 Hari
              </h3>
              <p className="text-[12.5px] text-[#6b7280]">
                Otomatis diterbitkan setelah berkas lengkap (tanpa Contact Person & tanpa tunggu 3 hari).
              </p>
            </div>
            {app?.test_schedule && (
              <button
                type="button"
                onClick={() => setShowGroupPanel((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#bfdbfe] bg-[#eff6ff] px-3 py-1.5 text-[12.5px] font-semibold text-[#1A355B] hover:bg-[#dbeafe]"
              >
                <Users className="h-3.5 w-3.5" />
                {app.test_schedule.group}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showGroupPanel ? 'rotate-180' : ''}`}
                />
              </button>
            )}
          </div>

          {app?.test_schedule && showGroupPanel && (
            <div className="space-y-2 rounded-md border border-[#bfdbfe] bg-[#f8fafc] p-4 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-[#1A355B]">
                  Kanal Grup Otomatis: {app.test_schedule.group}
                </div>
                <span className="rounded-full bg-[#EAF7F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#196F4B]">
                  Terdaftar Otomatis (Task_NotifJadwal)
                </span>
              </div>
              <p className="text-[#4b5563]">
                Anda otomatis tergabung dalam <strong>{app.test_schedule.group}</strong> tanpa perlu menghubungi Contact Person. Seluruh pengumuman dan jadwal tes grup ini langsung terhubung di portal:
              </p>
              <ul className="list-disc space-y-1 pl-5 text-[#374151]">
                <li>
                  <strong>Hari 1 (Debugging & Live Code):</strong> {formatDateId(app.test_schedule.day1.date)} • {app.test_schedule.day1.time} ({app.test_schedule.day1.location}) — bawa laptop dan charger.
                </li>
                <li>
                  <strong>Hari 2 (Simulasi Mengajar):</strong> {formatDateId(app.test_schedule.day2.date)} • {app.test_schedule.day2.time} ({app.test_schedule.day2.location}) — siapkan materi modul singkat.
                </li>
                <li>
                  <strong>Hari 3 (Wawancara):</strong> {formatDateId(app.test_schedule.day3.date)} • {app.test_schedule.day3.time} ({app.test_schedule.day3.location}) — pantau notifikasi lonceng secara berkala.
                </li>
              </ul>
              {app.test_schedule.channel &&
                /^https?:\/\//i.test(app.test_schedule.channel) &&
                !app.test_schedule.channel.includes('siwali.if.trunojoyo.ac.id') && (
                  <div className="pt-1">
                    <a
                      href={app.test_schedule.channel}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-[#1A355B] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#142a48]"
                    >
                      Buka Tautan Grup Eksternal
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
            </div>
          )}

          {!app?.test_schedule ? (
            <p className="py-4 text-[13px] text-[#6b7280]">
              Jadwal seleksi akan otomatis muncul setelah 5 berkas pada Tahap 1 lengkap dan lolos validasi.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#e5e7eb] text-[12px] text-[#6b7280]">
                    <th className="py-2 pr-3">Tahap Tes</th>
                    <th className="py-2 px-3">Tanggal & Jam</th>
                    <th className="py-2 px-3">Lokasi</th>
                    <th className="py-2 px-3">Kehadiran & Nilai</th>
                    <th className="py-2 pl-3">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f3f4f6]">
                  {[
                    {
                      name: 'Hari 1: Debugging & Live Code',
                      slot: app.test_schedule.day1,
                      att: app.day1_attended,
                      score: app.day1_score,
                      notes: app.day1_notes,
                      stopped: false,
                    },
                    {
                      name: 'Hari 2: Simulasi Mengajar',
                      slot: app.test_schedule.day2,
                      att: app.day2_attended,
                      score: app.day2_score,
                      notes: app.day2_notes,
                      stopped: app.day1_attended === false || app.final_decision === 'TIDAK_LOLOS',
                    },
                    {
                      name: 'Hari 3: Wawancara',
                      slot: app.test_schedule.day3,
                      att: app.day3_attended,
                      score: app.day3_score,
                      notes: app.day3_notes,
                      stopped:
                        app.day1_attended === false ||
                        app.day2_attended === false ||
                        app.final_decision === 'TIDAK_LOLOS',
                    },
                  ].map((r, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-3 font-semibold">{r.name}</td>
                      <td className="py-2.5 px-3 text-[#4b5563]">
                        {formatDateId(r.slot.date)} • {r.slot.time}
                      </td>
                      <td className="py-2.5 px-3 text-[#4b5563]">{r.slot.location}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold">
                        {r.att === true
                          ? `Hadir (${r.score})`
                          : r.att === false
                          ? 'Tidak Hadir (Gugur)'
                          : r.stopped
                          ? 'Tidak Lanjut (Gugur)'
                          : 'Menunggu'}
                      </td>
                      <td className="py-2.5 pl-3 text-[12px] text-[#6b7280]">{r.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {app?.total_score != null && (
            <div className="rounded-md bg-[#f9fafb] px-4 py-2.5 text-[13px]">
              <strong>Rekap Nilai Otomatis:</strong>{' '}
              <span className="font-mono font-bold">{app.total_score}</span> (Peringkat #
              {app.rank_position ?? '-'}) • Keputusan: <strong>{app.final_decision}</strong>
            </div>
          )}
        </div>
      )}

      {stage === 3 && (
        <div className="panel space-y-4 p-5">
          <h3 className="border-b border-[#e5e7eb] pb-3 text-[15px] font-bold text-[#111827]">
            Tahap 3 — Pengumuman Akhir, Homebase & Meet Up
          </h3>

          {!app || app.final_decision === 'PENDING' ? (
            <p className="text-[13px] text-[#6b7280]">
              Menunggu selesainya seleksi 3 hari dan verifikasi kelulusan Panitia.
            </p>
          ) : app.final_decision === 'TIDAK_LOLOS' ? (
            <div className="rounded-md border border-[#fecaca] bg-[#fef2f2] p-4 text-[13px] text-[#991b1b]">
              Status akhir: <strong>Belum Lolos</strong>. {app.final_notes}
            </div>
          ) : (
            <div className="space-y-4 text-[13.5px]">
              <div className="rounded-md border border-[#bbf7d0] bg-[#f0fdf4] p-4 text-[#166534]">
                <strong>Selamat! Anda dinyatakan LOLOS sebagai Warga Lab TI UTM.</strong>
                <div className="mt-1 text-[12.5px]">
                  Skor Akhir: <span className="font-mono font-bold">{app.total_score ?? '-'}</span>{' '}
                  • Peringkat #{app.rank_position ?? '-'}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-[#e5e7eb] p-3.5">
                  <div className="text-[11.5px] font-semibold uppercase text-[#6b7280]">
                    Penempatan Homebase Lab
                  </div>
                  <div className="mt-1 font-bold text-[#111827]">
                    {app.assigned_homebase_lab?.name || 'Menunggu penetapan Pengurus'}
                  </div>
                  {app.assigned_homebase_lab && (
                    <div className="text-[12px] text-[#6b7280]">
                      {app.assigned_homebase_lab.room}
                    </div>
                  )}
                </div>

                <div className="rounded-md border border-[#e5e7eb] p-3.5">
                  <div className="text-[11.5px] font-semibold uppercase text-[#6b7280]">
                    Meet Up Warga Lab
                  </div>
                  <div className="mt-1 font-semibold text-[#111827]">
                    {period?.meetup_schedule || '-'}
                  </div>
                  <div className="text-[12px] text-[#6b7280]">{period?.meetup_location}</div>
                  {app.assigned_homebase_lab && (
                    <div className="mt-2.5">
                      {app.meetup_confirmed ? (
                        <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#166534]">
                          <CheckCircle2 className="h-4 w-4" />
                          Sudah konfirmasi Meet Up
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleConfirmMeetup}
                          className="rounded-md bg-[#1A355B] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#142a48]"
                        >
                          Konfirmasi Hadir Meet Up
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {stage === 4 && (
        <div className="space-y-4">
          <div className="panel space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
              <div>
                <h3 className="text-[15px] font-bold text-[#111827]">
                  Tahap 4 — Pilih Mata Kuliah & Jadwal Praktikum (Minggu ke-3–4)
                </h3>
                <p className="text-[12.5px] text-[#6b7280]">
                  Sistem otomatis memvalidasi kelulusan MK, sisa kuota, dan bentrok jadwal.
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  period?.mk_selection_open ? badgeClasses('green') : badgeClasses('amber')
                }`}
              >
                {period?.mk_selection_open ? 'Pemilihan MK Dibuka' : 'Menunggu Minggu 3–4'}
              </span>
            </div>

            {!app || app.final_decision !== 'LOLOS' ? (
              <p className="text-[13px] text-[#6b7280]">
                Tahap ini hanya tersedia bagi Anggota Aktif yang telah lolos seleksi Warga Lab.
              </p>
            ) : !app.assigned_homebase_lab_id ? (
              <p className="text-[13px] text-[#92400e]">
                Menunggu penetapan Homebase Lab oleh Pengurus Lab sebelum dapat memilih MK.
              </p>
            ) : !app.meetup_confirmed ? (
              <p className="text-[13px] text-[#92400e]">
                Konfirmasi kehadiran Meet Up pada Tahap 3 terlebih dahulu sebelum memilih MK.
              </p>
            ) : !period?.mk_selection_open ? (
              <p className="text-[13px] text-[#92400e]">
                Menunggu Timer Minggu ke-3–4 Semester Baru dibuka oleh Pengurus Lab.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                      <th className="py-2 pr-3">Mata Kuliah & Kelas</th>
                      <th className="py-2 px-3">Jadwal</th>
                      <th className="py-2 px-3">Nilai / Syarat</th>
                      <th className="py-2 px-3">Kuota</th>
                      <th className="py-2 px-3">Bentrok</th>
                      <th className="py-2 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f4f6]">
                    {data?.schedules.map((s) => {
                      const canSelect =
                        !s.already_selected &&
                        (s.remaining ?? 0) > 0 &&
                        s.grade_ok &&
                        !s.conflict_with;
                      return (
                        <tr key={s.id}>
                          <td className="py-2.5 pr-3">
                            <span className="font-mono text-[#1A355B]">{s.course_code}</span>{' '}
                            <strong>{s.course_name}</strong> ({s.class_name})
                          </td>
                          <td className="py-2.5 px-3 text-[#4b5563]">
                            {s.day_of_week}, {s.start_time}–{s.end_time} • {s.room}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            <span className={s.grade_ok ? 'text-[#166534]' : 'text-[#b91c1c]'}>
                              {s.student_grade} (Min {s.required_grade})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {s.filled}/{s.quota}
                          </td>
                          <td className="py-2.5 px-3">
                            {s.conflict_with && !s.already_selected ? (
                              <span className="text-[#b91c1c]">{s.conflict_with}</span>
                            ) : (
                              <span className="text-[#6b7280]">Aman</span>
                            )}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            {s.already_selected ? (
                              <span className="font-semibold text-[#166534]">Terpilih</span>
                            ) : (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSelectMk(s.id)}
                                className={`rounded px-2.5 py-1 text-[12px] font-semibold ${
                                  canSelect
                                    ? 'bg-[#1A355B] text-white hover:bg-[#142a48]'
                                    : 'border border-[#d1d5db] text-[#4b5563] hover:border-[#b91c1c] hover:text-[#b91c1c]'
                                }`}
                              >
                                {canSelect ? 'Pilih' : 'Cek Validasi'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {data && (data.mySelections.length > 0 || data.myHistory.length > 0) && (
            <div className="panel space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-[#e5e7eb] pb-2.5">
                <h4 className="text-[14.5px] font-bold text-[#111827]">
                  Pembekalan Asisten & Riwayat SK Tugas
                </h4>
                {data.myHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print inline-flex items-center gap-1 rounded border border-[#d1d5db] px-2.5 py-1 text-[12px] font-medium hover:bg-[#f9fafb]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak SK
                  </button>
                )}
              </div>

              {data.mySelections.length > 0 && (
                <div className="divide-y divide-[#f3f4f6]">
                  {data.mySelections.map((sel) => (
                    <div
                      key={sel.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]"
                    >
                      <div>
                        <strong>
                          {sel.course_code} — {sel.course_name} ({sel.class_name})
                        </strong>
                        <div className="text-[12px] text-[#6b7280]">
                          {sel.day_of_week}, {sel.start_time}–{sel.end_time} • {sel.room}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {sel.pembekalan_completed ? (
                          <span className="font-semibold text-[#166534]">Aktif Bertugas</span>
                        ) : (
                          <>
                            <span className="rounded border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11.5px] font-semibold text-[#92400e]">
                              Menunggu Pengesahan Pengurus
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDropMk(sel)}
                              className="p-1 text-[#6b7280] hover:text-[#b91c1c]"
                              title="Batalkan"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {data.myHistory.length > 0 && (
                <div className="overflow-x-auto border-t border-[#e5e7eb] pt-3">
                  <table className="w-full border-collapse text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                        <th className="py-1.5 pr-3">Nomor SK</th>
                        <th className="py-1.5 px-3">Mata Kuliah</th>
                        <th className="py-1.5 px-3">Homebase & Jadwal</th>
                        <th className="py-1.5 pl-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f3f4f6]">
                      {data.myHistory.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2 pr-3 font-mono font-semibold text-[#1A355B]">
                            {h.sk_number}
                          </td>
                          <td className="py-2 px-3">
                            {h.course_code} — {h.course_name} ({h.class_name})
                          </td>
                          <td className="py-2 px-3 text-[#4b5563]">
                            {h.homebase_lab_name} • {h.schedule_text}
                          </td>
                          <td className="py-2 pl-3 font-semibold text-[#166534]">{h.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
