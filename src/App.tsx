import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { Lab, NotificationItem, RecruitmentPeriod } from './types';
import {
  fetchActivePeriod,
  fetchAllLabs,
  fetchAllPeriods,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './api';
import { AuthProvider, homeRouteForRole, useAuth } from './contexts/AuthContext';
import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from './components/ProtectedRoute';
import { TopNav } from './components/TopNav';
import { LandingAuth } from './components/LandingAuth';
import { ApplicantPortal } from './components/ApplicantPortal';
import { PanitiaWorkspace } from './components/PanitiaWorkspace';
import { PengurusWorkspace } from './components/PengurusWorkspace';
import { HistoryArchive } from './components/HistoryArchive';
import { BpmnKpiView } from './components/BpmnKpiView';

const AuthenticatedShell: React.FC<{ children: (ctx: ShellContext) => React.ReactNode }> = ({
  children,
}) => {
  const { profile, userId, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [labs, setLabs] = useState<Lab[]>([]);
  const [periods, setPeriods] = useState<RecruitmentPeriod[]>([]);
  const [activePeriodId, setActivePeriodId] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const refreshShell = useCallback(async () => {
    if (!userId) return;
    try {
      const [allLabs, allPeriods, activeP, notifs] = await Promise.all([
        fetchAllLabs(),
        fetchAllPeriods(),
        fetchActivePeriod(),
        fetchNotifications(userId),
      ]);
      setLabs(allLabs);
      setPeriods(allPeriods);
      setNotifications(notifs);
      setActivePeriodId((prev) => prev || activeP?.id || allPeriods[0]?.id || null);
      await refreshProfile();
    } catch {
      // Preserve existing shell state on transient refresh failure
    }
  }, [userId, refreshProfile]);

  useEffect(() => {
    refreshShell();
  }, [refreshShell]);

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafaf8] text-[13.5px] text-[#6b7280]">
        Memuat profil pengguna...
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-[#fafaf8]">
      <TopNav
        user={profile}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAllRead={async () => {
          if (userId) await markAllNotificationsRead(userId);
          await refreshShell();
        }}
        onMarkRead={async (id) => {
          if (userId) await markNotificationRead(id, userId);
          await refreshShell();
        }}
        onLogout={async () => {
          await signOut();
          navigate('/masuk', { replace: true, state: null });
        }}
      />
      <main className="pb-10">
        {children({
          labs,
          periods,
          activePeriodId,
          setActivePeriodId,
          refreshShell,
        })}
      </main>
    </div>
  );
};

interface ShellContext {
  labs: Lab[];
  periods: RecruitmentPeriod[];
  activePeriodId: number | null;
  setActivePeriodId: (id: number) => void;
  refreshShell: () => Promise<void>;
}

const HomeRedirect: React.FC = () => {
  const { userId, profile, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafaf8] text-[13.5px] text-[#6b7280]">
        Memuat SIWALI UTM...
      </div>
    );
  }
  if (!userId) return <Navigate to="/masuk" replace />;
  return <Navigate to={homeRouteForRole(profile?.role)} replace />;
};

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route
            path="/masuk"
            element={
              <PublicOnlyRoute>
                <LandingAuth initialMode="login" />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/daftar"
            element={
              <PublicOnlyRoute>
                <LandingAuth initialMode="register" />
              </PublicOnlyRoute>
            }
          />

          <Route
            path="/portal"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['calon', 'anggota']}>
                  <AuthenticatedShell>
                    {(ctx) => <PortalRouteContent refreshShell={ctx.refreshShell} />}
                  </AuthenticatedShell>
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/panitia"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['panitia']}>
                  <AuthenticatedShell>
                    {(ctx) => (
                      <PanitiaWorkspace
                        periods={ctx.periods}
                        activePeriodId={ctx.activePeriodId}
                        onPeriodChange={ctx.setActivePeriodId}
                        onRefreshShell={ctx.refreshShell}
                      />
                    )}
                  </AuthenticatedShell>
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/pengurus"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['pengurus']}>
                  <AuthenticatedShell>
                    {(ctx) => (
                      <PengurusWorkspace
                        periods={ctx.periods}
                        activePeriodId={ctx.activePeriodId}
                        onPeriodChange={ctx.setActivePeriodId}
                        onRefreshShell={ctx.refreshShell}
                      />
                    )}
                  </AuthenticatedShell>
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/riwayat"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['calon', 'anggota', 'panitia', 'pengurus']}>
                  <AuthenticatedShell>
                    {(ctx) => <HistoryArchive periods={ctx.periods} labs={ctx.labs} />}
                  </AuthenticatedShell>
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/to-be"
            element={
              <ProtectedRoute>
                <AuthenticatedShell>
                  {(ctx) => (
                    <BpmnKpiView
                      periods={ctx.periods}
                      activePeriodId={ctx.activePeriodId}
                      onPeriodChange={ctx.setActivePeriodId}
                    />
                  )}
                </AuthenticatedShell>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

const PortalRouteContent: React.FC<{ refreshShell: () => Promise<void> }> = ({ refreshShell }) => {
  const { profile } = useAuth();
  if (!profile) return null;
  return <ApplicantPortal user={profile} onRefreshShell={refreshShell} />;
};

export default App;
