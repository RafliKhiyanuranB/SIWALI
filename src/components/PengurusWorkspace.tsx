import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type {
  Application,
  CourseSchedule,
  Lab,
  RecruitmentPeriod,
  SpecialEscalation,
} from '../types';
import {
  STATE_META,
  addCourseSchedule,
  adjustScheduleQuota,
  assignHomebaseRpc,
  badgeClasses,
  completePembekalanRpc,
  deleteCourseSchedule,
  fetchPengurusData,
  formatDateId,
  parseDecimalInput,
  resolveEscalationRpc,
  toggleMkWindowRpc,
} from '../api';

interface Course {
  id: number;
  code: string;
  name: string;
  min_grade: string;
}

interface ActiveSelectionRow {
  id: number;
  nim: string;
  full_name: string;
  course_code: string;
  course_name: string;
  class_name: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  pembekalan_completed: boolean;
}

interface PengurusWorkspaceProps {
  periods: RecruitmentPeriod[];
  activePeriodId: number | null;
  onPeriodChange: (periodId: number) => void;
  onRefreshShell: () => Promise<void>;
}

type PengurusTab = 'homebase' | 'schedules' | 'escalations';

export const PengurusWorkspace: React.FC<PengurusWorkspaceProps> = ({
  periods,
  activePeriodId,
  onPeriodChange,
  onRefreshShell,
}) => {
  const [tab, setTab] = useState<PengurusTab>('homebase');
  const [period, setPeriod] = useState<RecruitmentPeriod | null>(null);
  const [labs, setLabs] = useState<Lab[]>([]);
  const [members, setMembers] = useState<Application[]>([]);
  const [selections, setSelections] = useState<ActiveSelectionRow[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [schedules, setSchedules] = useState<CourseSchedule[]>([]);
  const [escalations, setEscalations] = useState<SpecialEscalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [newSched, setNewSched] = useState({
    course_id: '',
    class_name: 'IF-3C',
    day_of_week: 'Rabu',
    start_time: '15:00',
    end_time: '16:40',
    room: 'Lab RPL R.201',
    quota: '2',
  });
  const [escAction, setEscAction] = useState<
    Record<number, { action: string; endDate: string; passing: string; notes: string }>
  >({});

  async function loadAll(pId = activePeriodId) {
    if (!pId) return;
    if (!period || period.id !== pId) {
      setLoading(true);
    }
    try {
      const res = await fetchPengurusData(pId);
      setPeriod(res.period);
      setLabs(res.labs);
      setMembers(res.passedMembers);
      setSelections(res.activeSelections);
      setCourses(res.courses);
      setSchedules(res.schedules);
      setEscalations(res.escalations);
      if (res.courses.length > 0 && !newSched.course_id) {
        setNewSched((prev) => ({ ...prev, course_id: String(res.courses[0].id) }));
      }
      const defaultEnd = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
      const nextEsc: Record<
        number,
        { action: string; endDate: string; passing: string; notes: string }
      > = {};
      for (const e of res.escalations) {
        nextEsc[e.id] = {
          action: 'PERPANJANG_PERIODE',
          endDate: defaultEnd,
          passing: '68',
          notes: 'Sesuai SOP Kondisi Khusus (PC-07).',
        };
      }
      setEscAction(nextEsc);
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(activePeriodId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePeriodId]);

  async function handleAssignHomebase(appId: number, labId: number) {
    setBusy(true);
    setMessage(null);
    try {
      await assignHomebaseRpc(appId, labId);
      setMessage({ tone: 'ok', text: 'Homebase Lab ditetapkan.' });
      await loadAll();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleMkWindow() {
    if (!period) return;
    setBusy(true);
    setMessage(null);
    try {
      const nextOpen = !period.mk_selection_open;
      await toggleMkWindowRpc(period.id, nextOpen);
      setMessage({
        tone: 'ok',
        text: nextOpen
          ? 'Timer Minggu 3–4 dibuka: Anggota Aktif dapat memilih MK.'
          : 'Pemilihan MK ditutup sementara.',
      });
      await loadAll();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleCompletePembekalan(selectionId: number) {
    setBusy(true);
    setMessage(null);
    try {
      const hist = await completePembekalanRpc(selectionId);
      setMessage({
        tone: 'ok',
        text: `Pembekalan selesai & arsip SK tercatat (${hist.sk_number}).`,
      });
      await loadAll();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!period) return;
    if (!newSched.course_id) {
      setMessage({ tone: 'err', text: 'Pilih mata kuliah terlebih dahulu.' });
      return;
    }
    if (newSched.end_time <= newSched.start_time) {
      setMessage({ tone: 'err', text: 'Jam selesai harus lebih besar dari jam mulai.' });
      return;
    }
    const parsedQuota = Number(newSched.quota);
    if (Number.isNaN(parsedQuota) || parsedQuota < 1) {
      setMessage({ tone: 'err', text: 'Kuota minimal adalah 1 asisten.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await addCourseSchedule({
        period_id: period.id,
        course_id: Number(newSched.course_id),
        class_name: newSched.class_name.trim(),
        day_of_week: newSched.day_of_week,
        start_time: newSched.start_time,
        end_time: newSched.end_time,
        room: newSched.room.trim(),
        quota: parsedQuota,
      });
      setMessage({ tone: 'ok', text: 'Jadwal & kuota MK ditambahkan.' });
      await loadAll();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleAdjustQuota(schedule: CourseSchedule, delta: number) {
    const nextQuota = Math.max(schedule.filled || 1, schedule.quota + delta);
    if (nextQuota === schedule.quota) return;
    setBusy(true);
    setMessage(null);
    try {
      await adjustScheduleQuota(schedule.id, nextQuota);
      await loadAll();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSchedule(schedule: CourseSchedule) {
    const ok = window.confirm(
      `Hapus kuota mata kuliah ${schedule.course_code} — ${schedule.course_name} (${schedule.class_name})?`
    );
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteCourseSchedule(schedule.id);
      setMessage({
        tone: 'ok',
        text: `Jadwal ${schedule.course_code} (${schedule.class_name}) berhasil dihapus.`,
      });
      await loadAll();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveEscalation(escId: number) {
    const cfg = escAction[escId];
    if (!cfg) return;
    if (!cfg.endDate) {
      setMessage({ tone: 'err', text: 'Tanggal perpanjangan wajib diisi.' });
      return;
    }
    const parsedPassing = parseDecimalInput(cfg.passing);
    if (Number.isNaN(parsedPassing) || parsedPassing < 0 || parsedPassing > 100) {
      setMessage({ tone: 'err', text: 'Ambang nilai harus berada di antara 0 sampai 100.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await resolveEscalationRpc({
        escalationId: escId,
        action: cfg.action,
        newEndIso: new Date(`${cfg.endDate}T23:59:59`).toISOString(),
        newPassing: parsedPassing,
        notes: cfg.notes,
      });
      setMessage({ tone: 'ok', text: `SOP diselesaikan: ${cfg.action}.` });
      await loadAll();
      await onRefreshShell();
    } catch (err) {
      setMessage({ tone: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const openEscCount = escalations.filter((e) => e.status === 'OPEN').length;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">Lane Pengurus Laboratorium</h2>
          <p className="text-[12.5px] text-[#6b7280]">
            Penetapan Homebase, Kuota MK Praktikum, Pembekalan & Eskalasi Kondisi Khusus.
            {period && (
              <span className="ml-1 font-medium text-[#1A355B]">
                • Kuota Periode: {members.length}/{period.quota_target} Warga Lab
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          {period && (
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleMkWindow}
              className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
                period.mk_selection_open
                  ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
                  : 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
              }`}
            >
              {period.mk_selection_open ? 'Minggu 3–4: Dibuka' : 'Minggu 3–4: Tutup (Klik Buka)'}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => {
            setTab('homebase');
            setMessage(null);
          }}
          className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
            tab === 'homebase'
              ? 'border-[#1A355B] bg-[#1A355B] text-white'
              : 'border-[#e5e7eb] bg-white text-[#374151]'
          }`}
        >
          Homebase & Pembekalan ({members.length})
        </button>
        <button
          onClick={() => {
            setTab('schedules');
            setMessage(null);
          }}
          className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
            tab === 'schedules'
              ? 'border-[#1A355B] bg-[#1A355B] text-white'
              : 'border-[#e5e7eb] bg-white text-[#374151]'
          }`}
        >
          Kuota & Jadwal MK ({schedules.length})
        </button>
        <button
          onClick={() => {
            setTab('escalations');
            setMessage(null);
          }}
          className={`rounded-md border px-3 py-1.5 text-[12.5px] font-semibold ${
            tab === 'escalations'
              ? 'border-[#1A355B] bg-[#1A355B] text-white'
              : 'border-[#e5e7eb] bg-white text-[#374151]'
          }`}
        >
          SOP 0 Lolos {openEscCount > 0 ? `(${openEscCount})` : ''}
        </button>
      </div>

      {message && (
        <div
          className={`flex items-start justify-between gap-3 rounded-md border px-4 py-2.5 text-[13px] ${
            message.tone === 'ok'
              ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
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
          {tab === 'homebase' && (
            <div className="space-y-4">
              <div className="panel p-5">
                <h3 className="mb-3 text-[14.5px] font-bold">
                  Menentukan Homebase di Sistem (Task_Homebase)
                </h3>
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                      <th className="py-2 pr-3">Nama & NIM</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 pl-3">Homebase Lab</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f4f6]">
                    {members.map((m) => {
                      const meta = STATE_META[m.bpmn_state] || STATE_META.LOLOS_WARGALAB;
                      return (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-3">
                            <strong>{m.full_name}</strong>{' '}
                            <span className="font-mono text-[#6b7280]">({m.nim})</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClasses(
                                meta.tone
                              )}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3">
                            <select
                              value={m.assigned_homebase_lab_id || ''}
                              disabled={busy}
                              onChange={(e) =>
                                e.target.value && handleAssignHomebase(m.id, Number(e.target.value))
                              }
                              className="rounded border border-[#d1d5db] px-2.5 py-1 text-[12.5px]"
                            >
                              <option value="">-- Pilih Homebase --</option>
                              {labs.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="panel p-5">
                <h3 className="mb-3 text-[14.5px] font-bold">
                  Pembekalan & Pencatatan SK (Task_Pembekalan → Task_CatatRiwayat)
                </h3>
                <div className="divide-y divide-[#f3f4f6] text-[13px]">
                  {selections.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <strong>{s.full_name}</strong> ({s.nim}) — {s.course_code} {s.course_name} (
                        {s.class_name}) • {s.day_of_week} {s.start_time}–{s.end_time}
                      </div>
                      {s.pembekalan_completed ? (
                        <span className="font-semibold text-[#166534]">Aktif Bertugas</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCompletePembekalan(s.id)}
                          className="rounded bg-[#1A355B] px-3 py-1 text-[12px] font-semibold text-white"
                        >
                          Sahkan Pembekalan
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'schedules' && (
            <div className="space-y-4">
              <form onSubmit={handleAddSchedule} className="panel space-y-3 p-4 text-[12.5px]">
                <div className="font-bold">Tambah Kuota Asisten per Mata Kuliah (Task_Kuota)</div>
                <div className="grid gap-2.5 sm:grid-cols-6">
                  <select
                    required
                    value={newSched.course_id}
                    onChange={(e) => setNewSched({ ...newSched, course_id: e.target.value })}
                    className="rounded border border-[#d1d5db] px-2.5 py-1.5 sm:col-span-2"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={newSched.class_name}
                    onChange={(e) => setNewSched({ ...newSched, class_name: e.target.value })}
                    placeholder="Kelas"
                    className="rounded border border-[#d1d5db] px-2.5 py-1.5"
                  />
                  <select
                    value={newSched.day_of_week}
                    onChange={(e) => setNewSched({ ...newSched, day_of_week: e.target.value })}
                    className="rounded border border-[#d1d5db] px-2.5 py-1.5"
                  >
                    {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={newSched.start_time}
                    onChange={(e) => setNewSched({ ...newSched, start_time: e.target.value })}
                    className="rounded border border-[#d1d5db] px-2 py-1.5"
                  />
                  <input
                    type="time"
                    value={newSched.end_time}
                    onChange={(e) => setNewSched({ ...newSched, end_time: e.target.value })}
                    className="rounded border border-[#d1d5db] px-2 py-1.5"
                  />
                  <input
                    type="text"
                    required
                    value={newSched.room}
                    onChange={(e) => setNewSched({ ...newSched, room: e.target.value })}
                    placeholder="Ruang"
                    className="rounded border border-[#d1d5db] px-2.5 py-1.5 sm:col-span-2"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newSched.quota}
                    onChange={(e) => setNewSched({ ...newSched, quota: e.target.value })}
                    placeholder="Kuota"
                    className="rounded border border-[#d1d5db] px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded bg-[#1A355B] px-3 py-1.5 font-semibold text-white sm:col-span-3"
                  >
                    Simpan Kuota MK
                  </button>
                </div>
              </form>

              <div className="panel overflow-x-auto p-4">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5e7eb] text-[#6b7280]">
                      <th className="py-2 pr-3">Mata Kuliah</th>
                      <th className="py-2 px-3">Kelas & Jadwal</th>
                      <th className="py-2 px-3">Kuota</th>
                      <th className="py-2 pl-3 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f4f6]">
                    {schedules.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 pr-3">
                          <span className="font-mono text-[#1A355B]">{s.course_code}</span>{' '}
                          <strong>{s.course_name}</strong>
                        </td>
                        <td className="py-2 px-3 text-[#4b5563]">
                          {s.class_name} • {s.day_of_week} {s.start_time}–{s.end_time} • {s.room}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2 font-mono">
                            <button
                              type="button"
                              onClick={() => handleAdjustQuota(s, -1)}
                              className="h-6 w-6 rounded border border-[#d1d5db]"
                            >
                              -
                            </button>
                            <span>
                              {s.filled}/{s.quota}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustQuota(s, 1)}
                              className="h-6 w-6 rounded border border-[#d1d5db]"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-2 pl-3 text-right">
                          {s.filled === 0 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSchedule(s)}
                              className="p-1 text-[#6b7280] hover:text-[#b91c1c]"
                              title="Hapus jadwal mata kuliah"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'escalations' && (
            <div className="panel space-y-3 p-5 text-[13px]">
              <h3 className="font-bold">SOP Kondisi Khusus 0 Peserta Lolos (PC-07)</h3>
              {escalations.length === 0 ? (
                <p className="text-[#6b7280]">
                  Belum ada eskalasi. Uji melalui menu Panitia Rekrutmen → Rekap → Tetapkan 0 Lolos.
                </p>
              ) : (
                escalations.map((esc) => {
                  const form = escAction[esc.id] || {
                    action: 'PERPANJANG_PERIODE',
                    endDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
                    passing: '68',
                    notes: '',
                  };
                  return (
                    <div key={esc.id} className="space-y-2 rounded border border-[#e5e7eb] p-4">
                      <div className="flex justify-between font-bold">
                        <span>{esc.period_name}</span>
                        <span>{esc.status}</span>
                      </div>
                      <p className="text-[#4b5563]">{esc.reason}</p>
                      {esc.status === 'OPEN' ? (
                        <div className="grid gap-2 pt-2 sm:grid-cols-4">
                          <select
                            value={form.action}
                            onChange={(e) =>
                              setEscAction({
                                ...escAction,
                                [esc.id]: { ...form, action: e.target.value },
                              })
                            }
                            className="rounded border border-[#d1d5db] px-2 py-1.5"
                          >
                            <option value="PERPANJANG_PERIODE">Perpanjang Periode</option>
                            <option value="REKRUTMEN_SUSULAN">Rekrutmen Susulan</option>
                            <option value="PENURUNAN_AMBANG_BATAS">Evaluasi Ambang Nilai</option>
                          </select>
                          <input
                            type="date"
                            value={form.endDate}
                            onChange={(e) =>
                              setEscAction({
                                ...escAction,
                                [esc.id]: { ...form, endDate: e.target.value },
                              })
                            }
                            className="rounded border border-[#d1d5db] px-2 py-1.5"
                          />
                          <input
                            type="text"
                            value={form.notes}
                            onChange={(e) =>
                              setEscAction({
                                ...escAction,
                                [esc.id]: { ...form, notes: e.target.value },
                              })
                            }
                            className="rounded border border-[#d1d5db] px-2 py-1.5"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleResolveEscalation(esc.id)}
                            className="rounded bg-[#1A355B] px-3 py-1.5 font-semibold text-white"
                          >
                            Jalankan SOP
                          </button>
                        </div>
                      ) : (
                        <div className="text-[12px] text-[#166534]">
                          Selesai ({esc.resolution_action}) pada {formatDateId(esc.resolved_at)}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
