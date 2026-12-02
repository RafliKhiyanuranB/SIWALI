import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
  signIn: (email: string, password: string) => Promise<void>;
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [claims, setClaims] = useState<JwtPayload | null>(null);
  const [profile, setProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadClaimsAndProfile = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getClaims();
      if (error || !data?.claims?.sub) {
        setClaims(null);
        setProfile(null);
        return;
      }

      const verifiedClaims = data.claims;
      setClaims(verifiedClaims);

      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', verifiedClaims.sub)
        .maybeSingle();

      if (profErr) {
        setProfile(null);
        return;
      }
      setProfile(prof as User | null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClaimsAndProfile();

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      loadClaimsAndProfile();
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [loadClaimsAndProfile]);

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    await loadClaimsAndProfile();
  }

  async function signUp(input: SignUpInput) {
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
    await loadClaimsAndProfile();
    return { needsEmailConfirmation: !data.session };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setClaims(null);
    setProfile(null);
  }

  return (
    <AuthContext.Provider
      value={{
        claims,
        userId: claims?.sub ?? null,
        profile,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile: loadClaimsAndProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
