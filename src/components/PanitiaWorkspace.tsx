import React, { useEffect, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import type { Application, RecruitmentPeriod } from '../types';
import {
  STATE_META,
  badgeClasses,
  createNewPeriod,
  fetchPanitiaApplications,
  openStoredDocument,
  parseDecimalInput,
  revalidateApplicationRpc,
  runAutoRekapRpc,
  submitDayGradeRpc,
  updatePeriodSettings,
  verifyAndPublishRpc,
} from '../api';
import { useAuth } from '../contexts/AuthContext';

interface PanitiaWorkspaceProps {
  periods: RecruitmentPeriod[];
  activePeriodId: number | null;
  onPeriodChange: (periodId: number) => void;
  onRefreshShell: () => Promise<void>;
}

type PanitiaTab = 'applicants' | 'grading' | 'rekap' | 'settings';

export const PanitiaWorkspace: React.FC<PanitiaWorkspaceProps> = ({
  periods,
  activePeriodId,
  onPeriodChange,
  onRefreshShell,
}) => {
  const { userId } = useAuth();
  const [tab, setTab] = useState<PanitiaTab>('applicants');
  const [period, setPeriod] = useState<RecruitmentPeriod | null>(null);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [gradeDay, setGradeDay] = useState<1 | 2 | 3>(1);
  const [gradingSearch, setGradingSearch] = useState('');
  const [attended, setAttended] = useState(true);
  const [criteriaScores, setCriteriaScores] = useState<Record<string, number>>({});
  const [gradeNotes, setGradeNotes] = useState('');

  const [passedIds, setPassedIds] = useState<number[]>([]);
  const [verifyNotes, setVerifyNotes] = useState('');

  const [periodForm, setPeriodForm] = useState({
    name: '',
    status: 'OPEN' as RecruitmentPeriod['status'],
    registration_end: '',
    min_ipk: '3.0',
    quota_target: '24',
    passing_score: '75',
    group_channel_url: '',
  });
  const [showNewPeriod, setShowNewPeriod] = useState(false);
  const [newPeriodForm, setNewPeriodForm] = useState({
    name: 'Rekrutmen Warga Lab & Asisten Gasal 2027/2028',
    academic_year: '2027/2028',
    semester_label: 'Gasal',
    quota_target: '24',
  });

  async function loadData(pId = activePeriodId) {
    if (!pId) return;
    if (!period || period.id !== pId) {
      setLoading(true);
    }
    try {
      const res = await fetchPanitiaApplications(pId);
      setPeriod(res.period);
      setApps(res.applications);
      setPeriodForm({
        name: res.period.name,
        status: res.period.status,
        registration_end: res.period.registration_end.slice(0, 10),
        min_ipk: String(res.period.min_ipk),
        quota_target: String(res.period.quota_target),
        passing_score: String(res.period.passing_score),
        group_channel_url: res.period.group_channel_url || '',
      });
      if (res.applications.length > 0 && !res.applications.some((a) => a.id === selectedAppId)) {
        setSelectedAppId(res.applications[0].id);
      }
      setPassedIds(
        res.applications
          .filter(
            (a) =>
              a.final_decision === 'LOLOS' ||
              (a.bpmn_state === 'TEREKAP' && (a.total_score ?? 0) >= res.period.passing_score)
          )
          .map((a) => a.id)
      );
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData(activePeriodId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePeriodId]);

  const gradableApps = apps.filter(
    (a) => !['DRAFT', 'MENUNGGU_VALIDASI', 'PERLU_REVISI', 'GUGUR_BERKAS'].includes(a.bpmn_state)
  );
  const normalizedGradingQuery = gradingSearch.trim().toLowerCase();
  const filteredGradableApps = normalizedGradingQuery
    ? gradableApps.filter(
        (a) =>
          a.full_name.toLowerCase().includes(normalizedGradingQuery) ||
          a.nim.toLowerCase().includes(normalizedGradingQuery) ||
          a.email.toLowerCase().includes(normalizedGradingQuery) ||
          (a.selection_group || '').toLowerCase().includes(normalizedGradingQuery) ||
          (STATE_META[a.bpmn_state]?.label || a.bpmn_state)
            .toLowerCase()
            .includes(normalizedGradingQuery)
      )
    : gradableApps;
  const selectedApp = apps.find((a) => a.id === selectedAppId) || null;
  const gradableSelectedApp =
    filteredGradableApps.find((a) => a.id === selectedAppId) || filteredGradableApps[0] || null;
  const gradingTarget = tab === 'grading' ? gradableSelectedApp : selectedApp;

  useEffect(() => {
    if (!gradingTarget || !period) return;
    const dayKey = `day${gradeDay}` as 'day1' | 'day2' | 'day3';
    setAttended(gradingTarget[`${dayKey}_attended`] === false ? false : true);
    setGradeNotes(gradingTarget[`${dayKey}_notes`] || '');
    const criteria = period.rubric_config[dayKey]?.criteria || [];
    const next: Record<string, number> = {};
    for (const c of criteria) {
      next[c.key] = gradingTarget[`${dayKey}_rubric`]?.[c.key] ?? 80;
    }
    setCriteriaScores(next);
  }, [selectedAppId, gradeDay, gradingTarget?.id, period, tab]);

  const rekapApps = apps
    .filter((a) => a.total_score != null || a.bpmn_state === 'TEREKAP')
    .sort((a, b) => (a.rank_position ?? 999) - (b.rank_position ?? 999));

  async function handleRevalidate(appId: number) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await revalidateApplicationRpc(appId);
      setMessage({
        tone: res.state === 'LOLOS_BERKAS' ? 'ok' : 'warn',
        text: `${res.state}: ${res.validation.summary}`,
      });
      await loadData();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenDoc(storagePath: string) {
    try {
      await openStoredDocument(storagePath);
    } catch (err) {
      setMessage({ tone: 'warn', text: (err as Error).message });
    }
  }

  async function handleSaveGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!gradableSelectedApp) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await submitDayGradeRpc({
        applicationId: gradableSelectedApp.id,
        day: gradeDay,
        attended,
        criteriaScores,
        notes: gradeNotes,
      });
      setMessage({
        tone: 'ok',
        text: res.autoRekap
          ? `Nilai Hari 3 disimpan & Rekap Otomatis selesai (${res.autoRekap.durationMs} ms).`
          : `Nilai Hari ${gradeDay} untuk ${gradableSelectedApp.full_name} disimpan.`,
      });
      await loadData();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRunRekap() {
    if (!period) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await runAutoRekapRpc(period.id);
      setMessage({
        tone: 'ok',
        text: `Rekap otomatis ${res.count} peserta selesai dalam ${res.durationMs} ms.`,
      });
      await loadData();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyPublish() {
    if (!period) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await verifyAndPublishRpc(period.id, passedIds, verifyNotes);
      setMessage({
        tone: res.outcome === 'ESKALASI_0_LOLOS' ? 'warn' : 'ok',
        text:
          res.outcome === 'ESKALASI_0_LOLOS'
            ? '0 peserta lolos: SOP Kondisi Khusus (PC-07) dieskalasikan ke Pengurus Lab.'
            : `Kelulusan diterbitkan (${res.passedCount} peserta lolos).`,
      });
      await loadData();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePeriod(e: React.FormEvent) {
    e.preventDefault();
    if (!period) return;
    if (!periodForm.registration_end) {
      setMessage({ tone: 'err', text: 'Tanggal batas akhir daftar wajib diisi.' });
      return;
    }
    const parsedMinIpk = parseDecimalInput(periodForm.min_ipk);
    const parsedQuota = Number(periodForm.quota_target);
    const parsedPassing = parseDecimalInput(periodForm.passing_score);
    if (Number.isNaN(parsedMinIpk) || parsedMinIpk < 0 || parsedMinIpk > 4) {
      setMessage({ tone: 'err', text: 'Minimal IPK harus di antara 0.00 sampai 4.00.' });
      return;
    }
    if (!Number.isInteger(parsedQuota) || parsedQuota < 1) {
      setMessage({ tone: 'err', text: 'Kuota pendaftaran periode minimal 1 peserta.' });
      return;
    }
    if (Number.isNaN(parsedPassing) || parsedPassing < 0 || parsedPassing > 100) {
      setMessage({ tone: 'err', text: 'Ambang nilai lulus harus di antara 0 sampai 100.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await updatePeriodSettings(period.id, {
        name: periodForm.name.trim(),
        status: periodForm.status,
        registration_end: new Date(`${periodForm.registration_end}T23:59:59`).toISOString(),
        min_ipk: parsedMinIpk,
        quota_target: parsedQuota,
        passing_score: parsedPassing,
        group_channel_url: periodForm.group_channel_url.trim(),
      });
      setMessage({ tone: 'ok', text: 'Pengaturan periode diperbarui.' });
      await loadData();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePeriod(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    const parsedQuota = Number(newPeriodForm.quota_target);
    if (!Number.isInteger(parsedQuota) || parsedQuota < 1) {
      setMessage({ tone: 'err', text: 'Kuota periode baru minimal 1 peserta.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const created = await createNewPeriod({
        name: newPeriodForm.name,
        academic_year: newPeriodForm.academic_year,
        semester_label: newPeriodForm.semester_label,
        quota_target: parsedQuota,
        createdBy: userId,
        templatePeriod: period,
      });
      setShowNewPeriod(false);
      await onRefreshShell();
      onPeriodChange(created.id);
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const dayKey = `day${gradeDay}` as 'day1' | 'day2' | 'day3';
  const currentRubric = period?.rubric_config?.[dayKey];

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">Lane Panitia Rekrutmen</h2>
          <p className="text-[12.5px] text-[#6b7280]">
            Periode, validasi berkas, rubrik tes 3 hari, rekap & verifikasi kelulusan.
          </p>
          {period && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
              <span className="rounded border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 font-semibold text-[#1e40af]">
                Kuota Periode: {period.quota_target} Peserta
              </span>
              <span className="rounded border border-[#e5e7eb] bg-[#f9fafb] px-2 py-0.5 text-[#374151]">
                Pendaftar: {apps.length} • Lolos Berkas: {gradableApps.length} • Lolos Akhir:{' '}
                {apps.filter((a) => a.final_decision === 'LOLOS').length}/{period.quota_target}
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePeriodId || ''}
            onChange={(e) => onPeriodChange(Number(e.target.value))}
            className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[12.5px]"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.status})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowNewPeriod((v) => !v)}
            className="rounded-md border border-[#1A355B] px-3 py-1.5 text-[12.5px] font-semibold text-[#1A355B] hover:bg-[#eff6ff]"
          >
            + Buka Periode
          </button>
        </div>
      </div>

      {showNewPeriod && (
        <form onSubmit={handleCreatePeriod} className="panel space-y-3 p-4 text-[13px]">
          <div className="font-bold text-[#1A355B]">Buka Periode Baru (Task_BukaPeriode)</div>
          <div className="grid gap-2.5 sm:grid-cols-5">
            <input
              type="text"
              required
              value={newPeriodForm.name}
              onChange={(e) => setNewPeriodForm({ ...newPeriodForm, name: e.target.value })}
              placeholder="Nama Periode"
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 sm:col-span-2"
            />
            <input
              type="text"
              required
              value={newPeriodForm.academic_year}
              onChange={(e) =>
                setNewPeriodForm({ ...newPeriodForm, academic_year: e.target.value })
              }
              placeholder="2027/2028"
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5"
            />
            <select
              value={newPeriodForm.semester_label}
              onChange={(e) =>
                setNewPeriodForm({ ...newPeriodForm, semester_label: e.target.value })
              }
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5"
            >
              <option value="Gasal">Gasal</option>
              <option value="Genap">Genap</option>
            </select>
            <input
              type="number"
              min={1}
              required
              value={newPeriodForm.quota_target}
              onChange={(e) =>
                setNewPeriodForm({ ...newPeriodForm, quota_target: e.target.value })
              }
              placeholder="Kuota"
              title="Kuota penerimaan periode"
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewPeriod(false)}
              className="rounded px-3 py-1.5 text-[#6b7280]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-[#1A355B] px-3.5 py-1.5 font-semibold text-white"
            >
              Simpan Periode
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'applicants' as PanitiaTab, label: `Pendaftar & Berkas (${apps.length})` },
          { id: 'grading' as PanitiaTab, label: 'Rubrik Penilaian 3 Hari' },
          { id: 'rekap' as PanitiaTab, label: 'Rekap Otomatis & Verifikasi' },
          { id: 'settings' as PanitiaTab, label: 'Periode & 5 Syarat' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setMessage(null);
            }}
            className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
              tab === t.id
                ? 'border-[#1A355B] bg-[#1A355B] text-white'
                : 'border-[#e5e7eb] bg-white text-[#374151]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {message && (
        <div
          className={`flex items-start justify-between gap-3 rounded-md border px-4 py-2.5 text-[13px] ${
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
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="panel p-6 text-[13px] text-[#6b7280]">Memuat data...</div>
      ) : (
        <>
          {tab === 'applicants' && (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="panel overflow-x-auto p-4 lg:col-span-7">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                      <th className="py-2 pr-2">NIM & Nama</th>
                      <th className="py-2 px-2">Berkas</th>
                      <th className="py-2 pl-2">Status BPMN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f4f6]">
                    {apps.map((a) => {
                      const meta = STATE_META[a.bpmn_state] || STATE_META.DRAFT;
                      return (
                        <tr
                          key={a.id}
                          onClick={() => setSelectedAppId(a.id)}
                          className={`cursor-pointer ${
                            selectedAppId === a.id ? 'bg-[#eff6ff]' : 'hover:bg-[#f9fafb]'
                          }`}
                        >
                          <td className="py-2.5 pr-2">
                            <div className="font-semibold text-[#111827]">{a.full_name}</div>
                            <div className="font-mono text-[11px] text-[#6b7280]">
                              {a.nim} • IPK {a.ipk.toFixed(2)}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 font-mono">{a.documents.length}/5</td>
                          <td className="py-2.5 pl-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClasses(
                                meta.tone
                              )}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="panel space-y-3 p-4 lg:col-span-5">
                {!selectedApp ? (
                  <p className="text-[13px] text-[#6b7280]">Pilih pendaftar.</p>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2 border-b border-[#e5e7eb] pb-2.5">
                      <div>
                        <div className="font-bold text-[#111827]">{selectedApp.full_name}</div>
                        <div className="font-mono text-[11.5px] text-[#6b7280]">
                          {selectedApp.nim} • {selectedApp.email}
                        </div>
                      </div>
                      {selectedApp.day1_attended === null &&
                        selectedApp.final_decision === 'PENDING' &&
                        ['DRAFT', 'MENUNGGU_VALIDASI', 'PERLU_REVISI', 'GUGUR_BERKAS', 'LOLOS_BERKAS'].includes(
                          selectedApp.bpmn_state
                        ) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRevalidate(selectedApp.id)}
                            className="rounded border border-[#d1d5db] px-2.5 py-1 text-[11.5px] font-semibold text-[#1A355B] hover:bg-[#f9fafb]"
                          >
                            Validasi Ulang
                          </button>
                        )}
                    </div>
                    <p className="text-[12.5px] text-[#4b5563]">{selectedApp.motivation}</p>
                    <div className="divide-y divide-[#f3f4f6] rounded border border-[#e5e7eb]">
                      {period?.document_requirements.map((req) => {
                        const doc = selectedApp.documents.find((d) => d.doc_key === req.key);
                        return (
                          <div
                            key={req.key}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
                          >
                            <span className="font-medium">{req.label}</span>
                            {doc ? (
                              <button
                                type="button"
                                onClick={() => handleOpenDoc(doc.storage_path)}
                                className="inline-flex items-center gap-1 font-semibold text-[#1A355B] hover:underline"
                              >
                                Buka <ExternalLink className="h-3 w-3" />
                              </button>
                            ) : (
                              <span className="font-semibold text-[#92400e]">Kurang</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === 'grading' && (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="panel flex flex-col p-3 lg:col-span-5">
                <div className="mb-2 space-y-1.5 border-b border-[#e5e7eb] pb-2.5">
                  <div className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#9ca3af]" />
                    <input
                      type="text"
                      value={gradingSearch}
                      onChange={(e) => setGradingSearch(e.target.value)}
                      placeholder="Cari nama, NIM, email, atau grup..."
                      className="w-full rounded-md border border-[#d1d5db] py-1.5 pl-8 pr-7 text-[12.5px] focus:border-[#1A355B] focus:outline-none"
                    />
                    {gradingSearch && (
                      <button
                        type="button"
                        onClick={() => setGradingSearch('')}
                        className="absolute right-2 text-[#9ca3af] hover:text-[#4b5563]"
                        aria-label="Hapus pencarian"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-[#6b7280]">
                    Menampilkan {filteredGradableApps.length} dari {gradableApps.length} peserta lolos berkas
                  </div>
                </div>
                <div className="divide-y divide-[#f3f4f6]">
                  {gradableApps.length === 0 ? (
                    <p className="p-3 text-[13px] text-[#6b7280]">
                      Belum ada peserta berstatus Lolos Berkas pada periode ini.
                    </p>
                  ) : filteredGradableApps.length === 0 ? (
                    <p className="p-3 text-[13px] text-[#6b7280]">
                      Tidak ada peserta yang cocok dengan "{gradingSearch.trim()}".
                    </p>
                  ) : (
                    filteredGradableApps.map((a) => (
                      <button
                        key={a.id}
                        onClick={() => setSelectedAppId(a.id)}
                        className={`block w-full px-3 py-2.5 text-left text-[12.5px] ${
                          gradableSelectedApp?.id === a.id ? 'rounded bg-[#eff6ff]' : 'hover:bg-[#f9fafb]'
                        }`}
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{a.full_name}</span>
                          <span className="font-mono text-[#6b7280]">{a.nim}</span>
                        </div>
                        <div className="mt-1 font-mono text-[11.5px] text-[#4b5563]">
                          H1: {a.day1_attended === false ? 'Absen' : a.day1_score ?? '-'} | H2:{' '}
                          {a.day2_attended === false ? 'Absen' : a.day2_score ?? '-'} | H3:{' '}
                          {a.day3_attended === false ? 'Absen' : a.day3_score ?? '-'}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="panel p-5 lg:col-span-7">
                {!gradableSelectedApp || !period ? (
                  <p className="text-[13px] text-[#6b7280]">Pilih peserta lolos berkas di sebelah kiri.</p>
                ) : (
                  <form onSubmit={handleSaveGrade} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
                      <div className="font-bold text-[#111827]">
                        {gradableSelectedApp.full_name} ({gradableSelectedApp.nim})
                      </div>
                      <div className="flex gap-1">
                        {([1, 2, 3] as const).map((d) => {
                          const dayLocked =
                            (d === 2 &&
                              (gradableSelectedApp.day1_attended !== true ||
                                gradableSelectedApp.day1_score == null)) ||
                            (d === 3 &&
                              (gradableSelectedApp.day2_attended !== true ||
                                gradableSelectedApp.day2_score == null));
                          return (
                            <button
                              key={d}
                              type="button"
                              disabled={dayLocked}
                              title={
                                dayLocked
                                  ? `Selesaikan Tes Hari ${d - 1} (Hadir) terlebih dahulu`
                                  : undefined
                              }
                              onClick={() => setGradeDay(d)}
                              className={`rounded px-2.5 py-1 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
                                gradeDay === d
                                  ? 'bg-[#1A355B] text-white'
                                  : 'border border-[#d1d5db] text-[#4b5563]'
                              }`}
                            >
                              Hari {d}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold">{currentRubric?.title}</span>
                      <div className="flex gap-2">
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="radio"
                            checked={attended}
                            onChange={() => setAttended(true)}
                          />
                          Hadir
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[#b91c1c]">
                          <input
                            type="radio"
                            checked={!attended}
                            onChange={() => setAttended(false)}
                          />
                          Tidak Hadir (Gugur)
                        </label>
                      </div>
                    </div>

                    {attended && (
                      <div className="space-y-2">
                        {currentRubric?.criteria.map((c) => (
                          <div
                            key={c.key}
                            className="flex items-center justify-between gap-3 rounded border border-[#e5e7eb] px-3 py-2 text-[13px]"
                          >
                            <span>
                              {c.label}{' '}
                              <span className="text-[11.5px] text-[#6b7280]">
                                ({Math.round(c.weight * 100)}%)
                              </span>
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={c.max}
                              value={criteriaScores[c.key] ?? 0}
                              onChange={(e) =>
                                setCriteriaScores({
                                  ...criteriaScores,
                                  [c.key]: Number(e.target.value),
                                })
                              }
                              className="w-20 rounded border border-[#d1d5db] px-2 py-1 text-right font-mono font-semibold"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={gradeNotes}
                      onChange={(e) => setGradeNotes(e.target.value)}
                      placeholder="Catatan penguji..."
                      className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px]"
                    />

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-md bg-[#1A355B] px-4 py-2 text-[13px] font-semibold text-white"
                      >
                        {gradeDay === 3 && attended
                          ? 'Simpan Hari 3 & Rekap Otomatis'
                          : `Simpan Nilai Hari ${gradeDay}`}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {tab === 'rekap' && (
            <div className="panel space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[#111827]">
                    Rekap Nilai Otomatis & Verifikasi (Task_RekapOtomatis → Task_Verifikasi)
                  </h3>
                  <p className="text-[12.5px] text-[#6b7280]">
                    Ambang lulus: {period?.passing_score ?? 75}. Jika 0 lolos, eskalasi SOP (PC-07)
                    otomatis dikirim ke Pengurus.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRunRekap}
                    className="rounded border border-[#d1d5db] px-3 py-1.5 text-[12.5px] font-semibold text-[#1A355B]"
                  >
                    Rekap Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => setPassedIds([])}
                    className="rounded border border-[#fecaca] px-3 py-1.5 text-[12.5px] font-semibold text-[#b91c1c]"
                  >
                    Kosongkan (Uji 0 Lolos)
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                      <th className="py-2 pr-2">Lolos</th>
                      <th className="py-2 px-2">Rank</th>
                      <th className="py-2 px-2">Peserta</th>
                      <th className="py-2 px-2 text-right">H1</th>
                      <th className="py-2 px-2 text-right">H2</th>
                      <th className="py-2 px-2 text-right">H3</th>
                      <th className="py-2 px-2 text-right">Total</th>
                      <th className="py-2 pl-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f4f6]">
                    {rekapApps.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 pr-2">
                          <input
                            type="checkbox"
                            checked={passedIds.includes(a.id)}
                            onChange={(e) =>
                              setPassedIds(
                                e.target.checked
                                  ? [...passedIds, a.id]
                                  : passedIds.filter((id) => id !== a.id)
                              )
                            }
                          />
                        </td>
                        <td className="py-2 px-2 font-mono font-bold">#{a.rank_position ?? '-'}</td>
                        <td className="py-2 px-2">
                          <strong>{a.full_name}</strong>{' '}
                          <span className="font-mono text-[#6b7280]">({a.nim})</span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono">{a.day1_score ?? '-'}</td>
                        <td className="py-2 px-2 text-right font-mono">{a.day2_score ?? '-'}</td>
                        <td className="py-2 px-2 text-right font-mono">{a.day3_score ?? '-'}</td>
                        <td className="py-2 px-2 text-right font-mono font-bold">
                          {a.total_score ?? '-'}
                        </td>
                        <td className="py-2 pl-2">{a.final_decision}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[#e5e7eb] pt-3">
                <input
                  type="text"
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Catatan berita acara verifikasi..."
                  className="min-w-56 flex-1 rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px]"
                />
                <button
                  type="button"
                  disabled={busy || rekapApps.length === 0}
                  onClick={handleVerifyPublish}
                  className="rounded-md bg-[#1A355B] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
                >
                  {passedIds.length === 0
                    ? 'Tetapkan 0 Lolos (Eskalasi SOP)'
                    : `Tetapkan & Publikasikan (${passedIds.length} Lolos)`}
                </button>
              </div>
            </div>
          )}

          {tab === 'settings' && period && (
            <form onSubmit={handleSavePeriod} className="panel space-y-4 p-5 text-[13px]">
              <h3 className="border-b border-[#e5e7eb] pb-2.5 text-[15px] font-bold">
                Pengaturan Periode & 5 Syarat Berkas
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-medium">Nama Periode</label>
                  <input
                    type="text"
                    value={periodForm.name}
                    onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Status</label>
                  <select
                    value={periodForm.status}
                    onChange={(e) =>
                      setPeriodForm({
                        ...periodForm,
                        status: e.target.value as RecruitmentPeriod['status'],
                      })
                    }
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="SELEKSI">SELEKSI</option>
                    <option value="VERIFIKASI">VERIFIKASI</option>
                    <option value="ESKALASI_0_LOLOS">ESKALASI_0_LOLOS</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Batas Akhir Daftar</label>
                  <input
                    type="date"
                    required
                    value={periodForm.registration_end}
                    onChange={(e) =>
                      setPeriodForm({ ...periodForm, registration_end: e.target.value })
                    }
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Min. IPK</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={periodForm.min_ipk}
                    onChange={(e) => setPeriodForm({ ...periodForm, min_ipk: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">
                    Kuota Pendaftaran Periode
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={periodForm.quota_target}
                    onChange={(e) =>
                      setPeriodForm({ ...periodForm, quota_target: e.target.value })
                    }
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Ambang Nilai</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={periodForm.passing_score}
                    onChange={(e) =>
                      setPeriodForm({ ...periodForm, passing_score: e.target.value })
                    }
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[12px] font-medium">
                    Tautan Grup Eksternal / WA (Opsional)
                  </label>
                  <input
                    type="url"
                    value={periodForm.group_channel_url}
                    onChange={(e) =>
                      setPeriodForm({ ...periodForm, group_channel_url: e.target.value })
                    }
                    placeholder="Kosongkan untuk pakai kanal info bawaan di portal, atau isi https://chat.whatsapp.com/..."
                    className="w-full rounded-md border border-[#d1d5db] px-3 py-1.5"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-[#1A355B] px-4 py-2 font-semibold text-white"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
};
