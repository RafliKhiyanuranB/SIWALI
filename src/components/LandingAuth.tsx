import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { RecruitmentPeriod } from '../types';
import { checkNimRegistered, fetchActivePeriod, formatDateId, parseDecimalInput } from '../api';
import { canRoleAccessPath, homeRouteForRole, useAuth } from '../contexts/AuthContext';

export const LandingAuth: React.FC<{ initialMode?: 'login' | 'register' }> = ({
  initialMode = 'login',
}) => {
  const { signIn, signUp, authNotice, clearAuthNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [activePeriod, setActivePeriod] = useState<RecruitmentPeriod | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regForm, setRegForm] = useState({
    nim: '',
    full_name: '',
    email: '',
    password: '',
    angkatan: '2025',
    semester: '3',
    ipk: '3.60',
    phone: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    fetchActivePeriod()
      .then(setActivePeriod)
      .catch(() => {});
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    clearAuthNotice();
    setLoading(true);
    try {
      const loggedInProfile = await signIn(email, password);
      const rawFrom = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      const target =
        rawFrom && canRoleAccessPath(loggedInProfile?.role, rawFrom)
          ? rawFrom
          : homeRouteForRole(loggedInProfile?.role);
      navigate(target, { replace: true });
    } catch (err) {
      const raw = (err as Error).message || '';
      const lower = raw.toLowerCase();
      if (lower.includes('invalid login credentials')) {
        setError('Email atau kata sandi salah.');
      } else if (lower.includes('email not confirmed')) {
        setError(
          'Email Anda belum dikonfirmasi. Silakan cek kotak masuk atau folder spam email Anda dan klik tautan verifikasi.'
        );
      } else {
        setError(raw);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    clearAuthNotice();

    const cleanNim = regForm.nim.trim();
    const parsedIpk = parseDecimalInput(regForm.ipk);
    const parsedSemester = Number(regForm.semester);
    const minIpk = activePeriod?.min_ipk ?? 3.0;
    const minSem = activePeriod?.min_semester ?? 3;
    if (!cleanNim) {
      setError('NIM wajib diisi.');
      return;
    }
    if (Number.isNaN(parsedIpk) || parsedIpk < 0 || parsedIpk > 4) {
      setError('IPK harus berupa angka di antara 0.00 sampai 4.00.');
      return;
    }
    if (parsedIpk < minIpk) {
      setError(`IPK (${parsedIpk.toFixed(2)}) belum memenuhi syarat minimal periode (${minIpk.toFixed(2)}).`);
      return;
    }
    if (Number.isNaN(parsedSemester) || parsedSemester < 1 || parsedSemester > 14) {
      setError('Semester harus berada di antara 1 sampai 14.');
      return;
    }
    if (parsedSemester < minSem) {
      setError(`Semester (${parsedSemester}) belum memenuhi syarat minimal periode (Semester ${minSem}).`);
      return;
    }

    setLoading(true);
    try {
      const nimExists = await checkNimRegistered(cleanNim);
      if (nimExists) {
        const msg = `NIM ${cleanNim} sudah terdaftar. Silakan gunakan NIM lain atau masuk dengan akun yang sudah ada.`;
        setError(msg);
        window.alert(msg);
        return;
      }

      const res = await signUp({
        nim: cleanNim,
        email: regForm.email,
        password: regForm.password,
        full_name: regForm.full_name,
        angkatan: Number(regForm.angkatan),
        semester: parsedSemester,
        ipk: parsedIpk,
        phone: regForm.phone,
      });
      if (res.needsEmailConfirmation) {
        setInfo(
          'Akun berhasil dibuat. Silakan cek kotak masuk atau spam email Anda untuk konfirmasi sebelum masuk.'
        );
        setMode('login');
        setEmail(regForm.email);
      } else {
        navigate('/portal', { replace: true });
      }
    } catch (err) {
      const rawMsg = (err as Error).message || '';
      const lower = rawMsg.toLowerCase();
      if (lower.includes('database error saving new user')) {
        const msg = `Pendaftaran ditolak: NIM ${cleanNim} sudah terdaftar atau data tidak memenuhi syarat minimal periode (Min. IPK ${minIpk.toFixed(2)}, Min. Sem ${minSem}).`;
        setError(msg);
        window.alert(msg);
      } else if (lower.includes('already registered') || lower.includes('email sudah terdaftar')) {
        setError('Email sudah terdaftar. Silakan masuk melalui tab Masuk.');
      } else if (lower.includes('password should be at least')) {
        setError('Kata sandi minimal terdiri dari 6 karakter.');
      } else {
        setError(rawMsg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#fafaf8] px-4 py-10">
      <div className="mx-auto max-w-md space-y-5">
        <div className="flex items-center gap-3">
          <img src="/utm-logo.png" alt="Logo UTM" className="h-10 w-10 object-contain" />
          <div>
            <h1 className="text-[17px] font-bold text-[#1A355B]">
              SIWALI — Lab Teknik Informatika UTM
            </h1>
            <p className="text-[12.5px] text-[#6b7280]">
              Sistem Pendaftaran, Seleksi & Penugasan Warga Lab dan Asisten
            </p>
          </div>
        </div>

        {activePeriod && (
          <div className="panel px-4 py-3 text-[12.5px] text-[#374151]">
            <div className="font-semibold text-[#111827]">{activePeriod.name}</div>
            <div className="mt-0.5 text-[#6b7280]">
              Batas daftar: {formatDateId(activePeriod.registration_end)} • Kuota:{' '}
              {activePeriod.quota_target} • Min. IPK {activePeriod.min_ipk.toFixed(2)} • Min. Sem{' '}
              {activePeriod.min_semester}
            </div>
          </div>
        )}

        <div className="panel p-5">
          <div className="mb-4 flex gap-2 border-b border-[#e5e7eb] pb-3 text-[13.5px] font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                navigate('/masuk', { replace: true });
              }}
              className={`rounded-md px-3 py-1.5 ${
                mode === 'login' ? 'bg-[#1A355B] text-white' : 'text-[#6b7280]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                navigate('/daftar', { replace: true });
              }}
              className={`rounded-md px-3 py-1.5 ${
                mode === 'register' ? 'bg-[#1A355B] text-white' : 'text-[#6b7280]'
              }`}
            >
              Daftar Calon Pendaftar
            </button>
          </div>

          {(error || authNotice) && (
            <div className="mb-3 rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] text-[#b91c1c]">
              {error || authNotice}
            </div>
          )}

          {info && (
            <div className="mb-3 rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-[12.5px] text-[#166534]">
              {info}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="mb-1 block text-[12.5px] font-medium">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@labti.utm.ac.id"
                  className="w-full rounded-md border border-[#d1d5db] px-3 py-2 text-[13.5px] outline-none focus:border-[#1A355B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-medium">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-md border border-[#d1d5db] px-3 py-2 text-[13.5px] outline-none focus:border-[#1A355B]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-[#1A355B] py-2 text-[13.5px] font-semibold text-white hover:bg-[#142a48] disabled:opacity-60"
              >
                {loading ? 'Memproses...' : 'Masuk'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">NIM</label>
                  <input
                    type="text"
                    required
                    value={regForm.nim}
                    onChange={(e) => setRegForm({ ...regForm, nim: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Angkatan</label>
                  <input
                    type="number"
                    min={2018}
                    max={2030}
                    required
                    value={regForm.angkatan}
                    onChange={(e) => setRegForm({ ...regForm, angkatan: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={regForm.full_name}
                  onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                  className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Semester</label>
                  <input
                    type="number"
                    min={activePeriod?.min_semester ?? 3}
                    max={14}
                    required
                    value={regForm.semester}
                    onChange={(e) => setRegForm({ ...regForm, semester: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">IPK</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="3.50"
                    value={regForm.ipk}
                    onChange={(e) => setRegForm({ ...regForm, ipk: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium">Email</label>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">No. HP / WA</label>
                  <input
                    type="text"
                    required
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Kata Sandi</label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full rounded-md border border-[#d1d5db] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-[#1A355B] py-2 text-[13.5px] font-semibold text-white hover:bg-[#142a48]"
              >
                {loading ? 'Mendaftar...' : 'Daftar & Masuk'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
