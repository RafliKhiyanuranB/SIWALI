import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import type { AssignmentHistoryRecord, Lab, RecruitmentPeriod } from '../types';
import { fetchAssignmentHistory, formatDateId } from '../api';

interface HistoryArchiveProps {
  periods: RecruitmentPeriod[];
  labs: Lab[];
}

export const HistoryArchive: React.FC<HistoryArchiveProps> = ({ periods, labs }) => {
  const [records, setRecords] = useState<AssignmentHistoryRecord[]>([]);
  const [periodId, setPeriodId] = useState('');
  const [labName, setLabName] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadHistory() {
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

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodId, labName]);

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">
            Arsip Riwayat Penugasan Asisten (PC-06)
          </h2>
          <p className="text-[12.5px] text-[#6b7280]">
            Tercatat permanen per periode melalui Task_CatatRiwayat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1 rounded border border-[#d1d5db] px-3 py-1.5 text-[12.5px] font-medium hover:bg-[#f9fafb]"
        >
          <Printer className="h-3.5 w-3.5" />
          Cetak
        </button>
      </div>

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
    </div>
  );
};
