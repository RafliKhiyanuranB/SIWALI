import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import type {
  AcceptedPastApplicant,
  AssignmentHistoryRecord,
  Lab,
  PastApplicantRecord,
  RecruitmentPeriod,
} from '../types';
import {
  STATE_META,
  badgeClasses,
  fetchAcceptedPastApplicants,
  fetchAssignmentHistory,
  fetchPastApplicantsArchive,
  formatDateId,
} from '../api';
import { useAuth } from '../contexts/AuthContext';

interface HistoryArchiveProps {
  periods: RecruitmentPeriod[];
  labs: Lab[];
}

type ArchiveTab = 'past_accepted' | 'sk' | 'past_all';

export const HistoryArchive: React.FC<HistoryArchiveProps> = ({ periods, labs }) => {
  const { profile } = useAuth();
  const isStaff = profile?.role === 'panitia' || profile?.role === 'pengurus';

  const [tab, setTab] = useState<ArchiveTab>(isStaff ? 'sk' : 'past_accepted');

  // Student-safe view: accepted past applicants & scores
  const [acceptedRows, setAcceptedRows] = useState<AcceptedPastApplicant[]>([]);
  const [accPeriodId, setAccPeriodId] = useState('');
  const [accSearch, setAccSearch] = useState('');
  const [accLoading, setAccLoading] = useState(true);
  const [accError, setAccError] = useState('');

  // Staff Tab 1: Arsip SK Penugasan (PC-06)
  const [records, setRecords] = useState<AssignmentHistoryRecord[]>([]);
  const [periodId, setPeriodId] = useState('');
  const [labName, setLabName] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Staff Tab 2: Record Pendaftar Terdahulu (default LOLOS, filterable)
  const [pastRecords, setPastRecords] = useState<PastApplicantRecord[]>([]);
  const [pastPeriodFilter, setPastPeriodFilter] = useState<string>('CLOSED');
  const [pastDecision, setPastDecision] = useState<string>('LOLOS');
  const [pastSearch, setPastSearch] = useState<string>('');
  const [pastLoading, setPastLoading] = useState(false);
  const [pastError, setPastError] = useState('');

  useEffect(() => {
    setTab(isStaff ? 'sk' : 'past_accepted');
  }, [isStaff]);

  async function loadAcceptedPast() {
    setAccLoading(true);
    setAccError('');
    try {
      const rows = await fetchAcceptedPastApplicants({
        periodId: accPeriodId,
        search: accSearch,
      });
      setAcceptedRows(rows);
    } catch (err) {
      setAccError((err as Error).message);
    } finally {
      setAccLoading(false);
    }
  }

  async function loadHistory() {
    if (!isStaff) return;
    setLoading(true);
    setError('');
    try {
      const rows = await fetchAssignmentHistory({
        periodId,
        lab: labName,
        search,
      });
      setRecords(rows);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function loadPastApplicants() {
    if (!isStaff) return;
    setPastLoading(true);
    setPastError('');
    try {
      const rows = await fetchPastApplicantsArchive({
        periodFilter: pastPeriodFilter,
        decision: pastDecision,
        search: pastSearch,
      });
      setPastRecords(rows);
    } catch (err) {
      setPastError((err as Error).message);
    } finally {
      setPastLoading(false);
    }
  }

  useEffect(() => {
    if (!isStaff && tab === 'past_accepted') {
      loadAcceptedPast();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaff, tab, accPeriodId]);

  useEffect(() => {
    if (isStaff) {
      loadHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaff, periodId, labName]);

  useEffect(() => {
    if (isStaff && tab === 'past_all') {
      loadPastApplicants();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaff, tab, pastPeriodFilter, pastDecision]);

  const closedPeriods = periods.filter((p) => p.status === 'CLOSED');

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">
            {isStaff
              ? 'Arsip SK & Record Pendaftar Terdahulu'
              : 'Record Pendaftar Warga Lab Terdahulu (Diterima)'}
          </h2>
          <p className="text-[12.5px] text-[#6b7280]">
            {isStaff
              ? 'Riwayat penugasan asisten (PC-06) serta rekap historis pendaftar periode sebelumnya.'
              : 'Daftar pelamar Warga Lab periode terdahulu yang dinyatakan diterima (LOLOS) beserta rekap nilai seleksi.'}
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1 rounded border border-[#d1d5db] px-3 py-1.5 text-[12.5px] font-medium hover:bg-[#f9fafb]"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak
          </button>
        )}
      </div>

      {isStaff && (
        <div className="no-print flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('sk')}
            className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
              tab === 'sk'
                ? 'border-[#1A355B] bg-[#1A355B] text-white'
                : 'border-[#e5e7eb] bg-white text-[#374151]'
            }`}
          >
            Arsip SK Penugasan (PC-06)
          </button>
          <button
            type="button"
            onClick={() => setTab('past_all')}
            className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
              tab === 'past_all'
                ? 'border-[#1A355B] bg-[#1A355B] text-white'
                : 'border-[#e5e7eb] bg-white text-[#374151]'
            }`}
          >
            Record Pendaftar Terdahulu
          </button>
        </div>
      )}

      {!isStaff && (
        <div className="panel space-y-3 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadAcceptedPast();
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={accSearch}
              onChange={(e) => setAccSearch(e.target.value)}
              placeholder="Cari nama, NIM, angkatan, atau homebase lab..."
              className="min-w-48 flex-1 rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px]"
            />
            <select
              value={accPeriodId}
              onChange={(e) => setAccPeriodId(e.target.value)}
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
            >
              <option value="">Semua Periode Terdahulu</option>
              {closedPeriods.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.semester_label} {p.academic_year} (Kuota {p.quota_target})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-md bg-[#1A355B] px-3.5 py-1.5 text-[13px] font-semibold text-white"
            >
              Cari
            </button>
          </form>

          <div className="overflow-x-auto">
            {accError && (
              <div className="mb-3 rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] text-[#991b1b]">
                {accError}
              </div>
            )}
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                  <th className="py-2 pr-3">Periode & Kuota</th>
                  <th className="py-2 px-3">Warga Lab Diterima</th>
                  <th className="py-2 px-3">Peringkat</th>
                  <th className="py-2 px-3">Nilai Tes (H1 / H2 / H3 → Total)</th>
                  <th className="py-2 pl-3">Homebase Lab</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f4f6]">
                {accLoading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                      Memuat record pendaftar terdahulu...
                    </td>
                  </tr>
                ) : acceptedRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                      Belum ada record pendaftar Warga Lab terdahulu yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  acceptedRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#111827]">
                          {r.semester_label} {r.academic_year}
                        </div>
                        <div className="text-[11px] text-[#6b7280]">Kuota {r.period_quota} peserta</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <strong>{r.full_name}</strong>{' '}
                        <span className="font-mono text-[#6b7280]">({r.nim})</span>
                        <div className="text-[11.5px] text-[#6b7280]">Angkatan {r.angkatan}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#166534]">
                          LOLOS #{r.rank_position ?? '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[12px] text-[#374151]">
                        {r.day1_score ?? '-'} / {r.day2_score ?? '-'} / {r.day3_score ?? '-'} →{' '}
                        <strong className="text-[#1A355B]">{r.total_score ?? '-'}</strong>
                      </td>
                      <td className="py-2.5 pl-3 text-[12px] font-medium text-[#111827]">
                        {r.homebase_lab_name}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isStaff && tab === 'sk' && (
        <div className="panel space-y-3 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadHistory();
            }}
            className="no-print flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIM, MK, atau nomor SK..."
              className="min-w-48 flex-1 rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px]"
            />
            <select
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
            >
              <option value="">Semua Periode</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.semester_label} {p.academic_year}
                </option>
              ))}
            </select>
            <select
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
            >
              <option value="">Semua Lab</option>
              {labs.map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-md bg-[#1A355B] px-3.5 py-1.5 text-[13px] font-semibold text-white"
            >
              Cari
            </button>
          </form>

          <div className="overflow-x-auto">
            {error && (
              <div className="mb-3 rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] text-[#991b1b]">
                {error}
              </div>
            )}
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                  <th className="py-2 pr-3">Nomor SK</th>
                  <th className="py-2 px-3">Asisten & Homebase</th>
                  <th className="py-2 px-3">Mata Kuliah & Kelas</th>
                  <th className="py-2 px-3">Jadwal</th>
                  <th className="py-2 pl-3">Status & Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f4f6]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                      Memuat...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                      Tidak ada arsip SK atau riwayat penugasan yang cocok dengan kata kunci pencarian.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#1A355B]">
                        {r.sk_number}
                      </td>
                      <td className="py-2.5 px-3">
                        <strong>{r.assistant_name}</strong> ({r.nim})
                        <div className="text-[11.5px] text-[#6b7280]">{r.homebase_lab_name}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        {r.course_code} — {r.course_name} ({r.class_name})
                      </td>
                      <td className="py-2.5 px-3 text-[#4b5563]">
                        {r.schedule_text} • {r.room}
                      </td>
                      <td className="py-2.5 pl-3">
                        <span className="font-semibold text-[#166534]">{r.status}</span>
                        <div className="text-[11px] text-[#6b7280]">{formatDateId(r.recorded_at)}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isStaff && tab === 'past_all' && (
        <div className="panel space-y-3 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPastApplicants();
            }}
            className="no-print flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={pastSearch}
              onChange={(e) => setPastSearch(e.target.value)}
              placeholder="Cari nama, NIM, email, grup, atau lab..."
              className="min-w-48 flex-1 rounded-md border border-[#d1d5db] px-3 py-1.5 text-[13px]"
            />
            <select
              value={pastPeriodFilter}
              onChange={(e) => setPastPeriodFilter(e.target.value)}
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
            >
              <option value="CLOSED">Periode Terdahulu (CLOSED)</option>
              <option value="ALL">Semua Periode</option>
              {periods.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.semester_label} {p.academic_year} ({p.status} • Kuota {p.quota_target})
                </option>
              ))}
            </select>
            <select
              value={pastDecision}
              onChange={(e) => setPastDecision(e.target.value)}
              className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
            >
              <option value="LOLOS">Diterima (LOLOS)</option>
              <option value="">Semua Keputusan</option>
              <option value="TIDAK_LOLOS">TIDAK_LOLOS</option>
              <option value="PENDING">PENDING</option>
            </select>
            <button
              type="submit"
              className="rounded-md bg-[#1A355B] px-3.5 py-1.5 text-[13px] font-semibold text-white"
            >
              Cari
            </button>
          </form>

          <div className="overflow-x-auto">
            {pastError && (
              <div className="mb-3 rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] text-[#991b1b]">
                {pastError}
              </div>
            )}
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                  <th className="py-2 pr-3">Periode & Kuota</th>
                  <th className="py-2 px-3">Pendaftar</th>
                  <th className="py-2 px-3">Status BPMN & Keputusan</th>
                  <th className="py-2 px-3">Skor (H1/H2/H3 → Total)</th>
                  <th className="py-2 pl-3">Minat / Homebase Lab</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f4f6]">
                {pastLoading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                      Memuat record pendaftar...
                    </td>
                  </tr>
                ) : pastRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                      Tidak ada record pendaftar yang cocok dengan filter atau kata kunci pencarian.
                    </td>
                  </tr>
                ) : (
                  pastRecords.map((r) => {
                    const meta = STATE_META[r.bpmn_state] || STATE_META.DRAFT;
                    return (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-[#111827]">
                            {r.semester_label} {r.academic_year}
                          </div>
                          <div className="text-[11px] text-[#6b7280]">
                            {r.period_status} • Kuota {r.period_quota}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <strong>{r.full_name}</strong>{' '}
                          <span className="font-mono text-[#6b7280]">({r.nim})</span>
                          <div className="text-[11.5px] text-[#6b7280]">
                            Angkatan {r.angkatan} • Sem {r.semester} • IPK {r.ipk.toFixed(2)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClasses(
                              meta.tone
                            )}`}
                          >
                            {meta.label}
                          </span>
                          <div className="mt-1 text-[11.5px]">
                            Keputusan:{' '}
                            <strong
                              className={
                                r.final_decision === 'LOLOS'
                                  ? 'text-[#166534]'
                                  : r.final_decision === 'TIDAK_LOLOS'
                                  ? 'text-[#991b1b]'
                                  : 'text-[#6b7280]'
                              }
                            >
                              {r.final_decision}
                            </strong>
                            {r.rank_position ? ` • Rank #${r.rank_position}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11.5px] text-[#374151]">
                          {r.day1_attended === false ? 'Abs' : r.day1_score ?? '-'} /{' '}
                          {r.day2_attended === false ? 'Abs' : r.day2_score ?? '-'} /{' '}
                          {r.day3_attended === false ? 'Abs' : r.day3_score ?? '-'} →{' '}
                          <strong>{r.total_score ?? '-'}</strong>
                        </td>
                        <td className="py-2.5 pl-3 text-[12px]">
                          <div>{r.homebase_lab_name || r.preferred_lab_name || '-'}</div>
                          {r.homebase_lab_name && (
                            <div className="text-[11px] text-[#166534]">Homebase Ditetapkan</div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
