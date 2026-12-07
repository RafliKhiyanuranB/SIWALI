import React, { useEffect, useState } from 'react';
import type { KpiRow, RecruitmentPeriod } from '../types';
import { fetchKpiDashboard } from '../api';

interface KpiResponse {
  stateCounts: Record<string, number>;
  devilsQuadrangle: KpiRow[];
}

interface BpmnKpiViewProps {
  periods: RecruitmentPeriod[];
  activePeriodId: number | null;
  onPeriodChange: (periodId: number) => void;
}

const BPMN_LANES = [
  {
    lane: 'Panitia Rekrutmen',
    nodes: [
      { id: 'Start_Rekrutmen', name: 'Periode Rekrutmen Dimulai' },
      { id: 'Task_BukaPeriode', name: 'Membuka Periode & Mengatur Syarat di Sistem' },
      { id: 'Task_Nilai1', name: 'Menilai Tes Hari 1 via Rubrik Digital' },
      { id: 'Task_Nilai2', name: 'Menilai Tes Hari 2 via Rubrik Digital' },
      { id: 'Task_Nilai3', name: 'Menilai Tes Hari 3 via Rubrik Digital' },
      { id: 'Task_Verifikasi', name: 'Memverifikasi Hasil & Menetapkan Kelulusan' },
      { id: 'Gw_AdaLolos', name: 'Gateway: Peserta Lolos? (SOP 0 Lolos PC-07)' },
    ],
  },
  {
    lane: 'Calon Pendaftar',
    nodes: [
      { id: 'Task_IsiForm', name: 'Mengisi Form Digital & Mengunggah 5 Berkas', states: ['DRAFT', 'PERLU_REVISI'] },
      { id: 'Gw_MasihBuka', name: 'Gateway: Masa Daftar Aktif? (Revisi / Gugur)', states: ['GUGUR_BERKAS'] },
      { id: 'Task_Tes1', name: 'Mengikuti Tes Hari 1: Debugging & Live Code', states: ['LOLOS_BERKAS', 'TES_HARI_1_SELESAI', 'GUGUR_HARI_1'] },
      { id: 'Task_Tes2', name: 'Mengikuti Tes Hari 2: Simulasi Mengajar', states: ['TES_HARI_2_SELESAI', 'GUGUR_HARI_2'] },
      { id: 'Task_Tes3', name: 'Mengikuti Tes Hari 3: Wawancara', states: ['TES_HARI_3_SELESAI', 'GUGUR_HARI_3'] },
    ],
  },
  {
    lane: 'Sistem Informasi Lab (Otomatis)',
    nodes: [
      { id: 'Task_ValidasiBerkas', name: 'Memvalidasi Kelengkapan Berkas Otomatis', states: ['MENUNGGU_VALIDASI'] },
      { id: 'Task_NotifKurang', name: 'Mengirim Notifikasi Kekurangan Berkas', states: ['PERLU_REVISI'] },
      { id: 'Task_NotifJadwal', name: 'Memasukkan ke Grup & Mengirim Jadwal Tes', states: ['LOLOS_BERKAS'] },
      { id: 'Task_RekapOtomatis', name: 'Merekap Nilai & Pemeringkatan Otomatis', states: ['TEREKAP'] },
      { id: 'Task_NotifAkhir', name: 'Mengirim Notifikasi Status Akhir di Portal', states: ['LOLOS_WARGALAB', 'GUGUR_AKHIR'] },
      { id: 'Task_ValidasiMK', name: 'Memvalidasi Kelulusan MK, Kuota & Jadwal' },
      { id: 'Task_CatatRiwayat', name: 'Mencatat Riwayat Penugasan ke Database', states: ['BERTUGAS'] },
    ],
  },
  {
    lane: 'Pengurus',
    nodes: [
      { id: 'Task_Homebase', name: 'Menentukan Homebase di Sistem', states: ['HOMEBASE_DITETAPKAN'] },
      { id: 'Task_Kuota', name: 'Menentukan Kuota Asisten per Mata Kuliah' },
      { id: 'Task_Eskalasi0Lolos', name: 'Menindaklanjuti SOP Kondisi Khusus 0 Peserta Lolos (PC-07)' },
    ],
  },
  {
    lane: 'Anggota Aktif',
    nodes: [
      { id: 'Task_MeetUp', name: 'Mengikuti Meet Up & Menerima Homebase', states: ['HOMEBASE_DITETAPKAN'] },
      { id: 'Timer_Minggu34', name: 'Timer: Menunggu Minggu ke-3–4 Semester Baru', states: ['MENUNGGU_MINGGU_34'] },
      { id: 'Task_PilihMK', name: 'Memilih Mata Kuliah & Jadwal Praktikum', states: ['PILIH_MK'] },
      { id: 'Task_Pembekalan', name: 'Mengikuti Pembekalan Asisten Praktikum', states: ['VALID_PEMBEKALAN'] },
      { id: 'Task_Bertugas', name: 'Menjalankan Tugas Asisten Praktikum', states: ['BERTUGAS'] },
    ],
  },
];

const ESIA_ROWS = [
  { id: 'PC-01', issue: 'Nilai cetak disalin ke spreadsheet; lambat & rawan salah', sol: 'Rubrik digital 3 hari & rekap peringkat otomatis', esia: 'Eliminate, Automate' },
  { id: 'PC-02', issue: 'Seleksi berkas manual 1 hari; kurang langsung gugur', sol: 'Validasi 5 berkas otomatis + revisi selama periode aktif', esia: 'Simplify, Automate' },
  { id: 'PC-03', issue: 'Koordinasi seleksi 3 hari rumit & manual', sol: 'Rubrik digital terpusat & kirim jadwal tes otomatis', esia: 'Simplify, Integrate' },
  { id: 'PC-04', issue: 'Tidak bisa pantau status; harus chat Contact Person', sol: 'Portal status real-time & notifikasi otomatis', esia: 'Integrate, Automate' },
  { id: 'PC-05', issue: 'Pilih MK manual tanpa validasi syarat & bentrok', sol: 'Validasi otomatis kelulusan MK, kuota & jadwal bentrok', esia: 'Simplify, Automate' },
  { id: 'PC-06', issue: 'Tidak ada riwayat penugasan asisten lintas pengurus', sol: 'Pencatatan otomatis arsip SK per periode ke database', esia: 'Integrate, Automate' },
  { id: 'PC-07', issue: 'Belum ada prosedur baku bila 0 peserta lolos', sol: 'SOP baku eskalasi Pengurus (perpanjangan / susulan)', esia: 'Simplify' },
  { id: 'PC-08', issue: 'Masuk grup WA 2x via CP & tunggu 3 hari', sol: 'Hapus CP & tunggu 3 hari; masuk grup & jadwal otomatis', esia: 'Eliminate, Integrate' },
];

export const BpmnKpiView: React.FC<BpmnKpiViewProps> = ({
  periods,
  activePeriodId,
  onPeriodChange,
}) => {
  const [data, setData] = useState<KpiResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    fetchKpiDashboard(activePeriodId)
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, [activePeriodId]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      {error && (
        <div className="rounded-md border border-[#fecaca] bg-[#fef2f2] px-4 py-2.5 text-[13px] text-[#991b1b]">
          {error}
        </div>
      )}
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">
            Referensi Model BPMN 2.0 To-Be & KPI Laporan
          </h2>
          <p className="text-[12.5px] text-[#6b7280]">
            5 Lane (15 Aktivitas Aktor + 7 Otomatis Sistem), Tabel 3.1 ESIA & Tabel 3.2 Devil's Quadrangle.
          </p>
        </div>
        {periods.length > 0 && (
          <select
            value={activePeriodId || ''}
            onChange={(e) => onPeriodChange(Number(e.target.value))}
            className="rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[12.5px]"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="panel space-y-3 p-5">
        <h3 className="text-[14.5px] font-bold">Struktur 5 Lane BPMN To-Be</h3>
        <div className="divide-y divide-[#e5e7eb] rounded-md border border-[#e5e7eb]">
          {BPMN_LANES.map((lane) => (
            <div key={lane.lane} className="p-3">
              <div className="mb-2 text-[13px] font-bold text-[#1A355B]">{lane.lane}</div>
              <div className="flex flex-wrap gap-1.5">
                {lane.nodes.map((node) => {
                  const cnt = (node.states || []).reduce(
                    (s, st) => s + (data?.stateCounts?.[st] || 0),
                    0
                  );
                  return (
                    <span
                      key={node.id}
                      className="rounded border border-[#d1d5db] bg-[#f9fafb] px-2.5 py-1 text-[12px]"
                    >
                      {node.name}
                      {cnt > 0 ? ` (${cnt})` : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel overflow-x-auto p-5">
        <h3 className="mb-3 text-[14.5px] font-bold">
          Tabel 3.1 Pemetaan Masalah As-Is ke Solusi Redesain (ESIA)
        </h3>
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 px-3">Masalah As-Is</th>
              <th className="py-2 px-3">Solusi Sistem To-Be</th>
              <th className="py-2 pl-3">Prinsip ESIA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f4f6]">
            {ESIA_ROWS.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-3 font-mono font-bold text-[#1A355B]">{r.id}</td>
                <td className="py-2 px-3 text-[#4b5563]">{r.issue}</td>
                <td className="py-2 px-3 font-medium text-[#111827]">{r.sol}</td>
                <td className="py-2 pl-3 font-mono text-[11.5px]">{r.esia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && (
        <div className="panel overflow-x-auto p-5">
          <h3 className="mb-3 text-[14.5px] font-bold">
            Tabel 3.2 Baseline KPI Empat Dimensi (Devil's Quadrangle)
          </h3>
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                <th className="py-2 pr-3">Dimensi</th>
                <th className="py-2 px-3">Indikator (KPI)</th>
                <th className="py-2 px-3">Baseline As-Is</th>
                <th className="py-2 px-3">Target To-Be</th>
                <th className="py-2 pl-3">Realisasi Sistem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3f4f6]">
              {data.devilsQuadrangle.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-3 font-semibold text-[#1A355B]">{row.dimension}</td>
                  <td className="py-2 px-3">{row.kpi}</td>
                  <td className="py-2 px-3 text-[#6b7280]">{row.baselineAsIs}</td>
                  <td className="py-2 px-3 font-medium">{row.targetToBe}</td>
                  <td className="py-2 pl-3 font-mono text-[12px] text-[#166534]">
                    {row.actualToBe}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
