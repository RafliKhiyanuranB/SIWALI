import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { homeRouteForRole, useAuth } from '../contexts/AuthContext';
import type { UserRole } from '../types';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userId, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafaf8] text-[13.5px] text-[#6b7280]">
        Memverifikasi sesi Supabase...
      </div>
    );
  }

  if (!userId) {
    return <Navigate to="/masuk" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userId, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafaf8] text-[13.5px] text-[#6b7280]">
        Memuat SIWALI UTM...
      </div>
    );
  }

  if (userId) {
    return <Navigate to={homeRouteForRole(profile?.role)} replace />;
  }

  return <>{children}</>;
};

export const RoleRoute: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl p-6 text-[13.5px] text-[#6b7280]">
        Memeriksa hak akses peran...
      </div>
    );
  }

  if (!profile || !allowedRoles.includes(profile.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="panel space-y-3 p-6">
          <h2 className="text-[16px] font-bold text-[#991b1b]">Akses Terbatas</h2>
          <p className="text-[13.5px] text-[#4b5563]">
            Halaman ini hanya tersedia untuk peran: <strong>{allowedRoles.join(', ')}</strong>.
          </p>
          <Link
            to={homeRouteForRole(profile?.role)}
            className="inline-block rounded-md bg-[#1A355B] px-4 py-2 text-[13px] font-semibold text-white"
          >
            Kembali ke Halaman Utama Peran Anda
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
