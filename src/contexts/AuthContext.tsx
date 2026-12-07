import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { JwtPayload } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { User, UserRole } from '../types';

interface SignUpInput {
  nim: string;
  email: string;
  password: string;
  full_name: string;
  angkatan: number;
  semester: number;
  ipk: number;
  phone: string;
}

interface AuthContextValue {
  claims: JwtPayload | null;
  userId: string | null;
  profile: User | null;
  loading: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  signIn: (email: string, password: string) => Promise<User | null>;
  signUp: (input: SignUpInput) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function homeRouteForRole(role?: UserRole | string | null): string {
  if (role === 'panitia') return '/panitia';
  if (role === 'pengurus') return '/pengurus';
  return '/portal';
}

export function canRoleAccessPath(role?: UserRole | string | null, pathname?: string | null): boolean {
  if (!role || !pathname) return false;
  if (pathname.startsWith('/panitia')) return role === 'panitia';
  if (pathname.startsWith('/pengurus')) return role === 'pengurus';
  if (pathname.startsWith('/riwayat')) {
    return role === 'calon' || role === 'anggota' || role === 'panitia' || role === 'pengurus';
  }
  if (pathname.startsWith('/portal')) return role === 'calon' || role === 'anggota';
  if (pathname.startsWith('/to-be')) return true;
  return false;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [claims, setClaims] = useState<JwtPayload | null>(null);
  const [profile, setProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const queryParams = new URLSearchParams(window.location.search);
    const errDesc = hashParams.get('error_description') || queryParams.get('error_description');
    const errCode = hashParams.get('error_code') || queryParams.get('error_code');
    if (errCode === 'otp_expired') {
      return 'Tautan konfirmasi email sudah kedaluwarsa atau pernah digunakan. Silakan daftar ulang atau masuk bila akun sudah terkonfirmasi.';
    }
    return errDesc || null;
  });

  const loadClaimsAndProfile = useCallback(async (): Promise<User | null> => {
    try {
      const { data, error } = await supabase.auth.getClaims();
      if (error || !data?.claims?.sub) {
        setClaims(null);
        setProfile(null);
        return null;
      }

      const verifiedClaims = data.claims;
      setClaims(verifiedClaims);

      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', verifiedClaims.sub)
        .maybeSingle();

      if (profErr) {
        setProfile((prev) => (prev?.id === verifiedClaims.sub ? prev : null));
        return null;
      }
      const typedProf = (prof as User | null) ?? null;
      setProfile(typedProf);
      return typedProf;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClaimsAndProfile();

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setClaims(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        loadClaimsAndProfile();
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [loadClaimsAndProfile]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      return await loadClaimsAndProfile();
    },
    [loadClaimsAndProfile]
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        options: {
          emailRedirectTo: `${window.location.origin}/portal`,
          data: {
            nim: input.nim.trim(),
            full_name: input.full_name.trim(),
            angkatan: input.angkatan,
            semester: input.semester,
            ipk: input.ipk,
            phone: input.phone.trim(),
          },
        },
      });
      if (error) throw error;
      // Supabase returns an empty identities array when email is already registered (anti-enumeration mode)
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('Email sudah terdaftar. Silakan masuk melalui tab Masuk.');
      }
      await loadClaimsAndProfile();
      return { needsEmailConfirmation: !data.session };
    },
    [loadClaimsAndProfile]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setClaims(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadClaimsAndProfile();
  }, [loadClaimsAndProfile]);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      claims,
      userId: claims?.sub ?? null,
      profile,
      loading,
      authNotice,
      clearAuthNotice,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [claims, profile, loading, authNotice, clearAuthNotice, signIn, signUp, signOut, refreshProfile]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
