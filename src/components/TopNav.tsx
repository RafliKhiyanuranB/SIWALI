import React, { useState, useRef, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { Bell, LogOut, ChevronDown } from 'lucide-react';
import type { NotificationItem, User } from '../types';
import { formatDateTimeId } from '../api';

interface TopNavProps {
  user: User;
  notifications: NotificationItem[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onMarkRead: (id: number) => void;
  onLogout: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  calon: 'Calon Pendaftar',
  anggota: 'Anggota Aktif',
  panitia: 'Panitia Rekrutmen',
  pengurus: 'Pengurus Lab',
};

export const TopNav: React.FC<TopNavProps> = ({
  user,
  notifications,
  unreadCount,
  onMarkAllRead,
  onMarkRead,
  onLogout,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const links: Array<{ to: string; label: string }> =
    user.role === 'panitia'
      ? [
          { to: '/panitia', label: 'Panitia Rekrutmen' },
          { to: '/riwayat', label: 'Riwayat Asisten' },
          { to: '/to-be', label: 'Model To-Be & KPI' },
        ]
      : user.role === 'pengurus'
      ? [
          { to: '/pengurus', label: 'Pengurus Lab' },
          { to: '/riwayat', label: 'Riwayat Asisten' },
          { to: '/to-be', label: 'Model To-Be & KPI' },
        ]
      : [
          { to: '/portal', label: 'Portal Peserta' },
          { to: '/riwayat', label: 'Pendaftar Terdahulu' },
          { to: '/to-be', label: 'Alur To-Be' },
        ];

  return (
    <header className="no-print border-b border-[#e5e7eb] bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <img src="/utm-logo.png" alt="UTM" className="h-8 w-8 object-contain" />
          <div className="leading-tight">
            <span className="text-[14px] font-bold text-[#1A355B]">SIWALI UTM</span>
            <span className="block text-[11px] text-[#6b7280]">Warga Lab & Asisten TI</span>
          </div>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-[13px] font-medium ${
                  isActive ? 'bg-[#1A355B] text-white' : 'text-[#4b5563] hover:bg-[#f3f4f6]'
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifikasi"
              className="relative flex h-8 w-8 items-center justify-center rounded-md border border-[#e5e7eb] text-[#4b5563] hover:bg-[#f9fafb]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b91c1c] px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="panel absolute right-0 z-50 mt-2 w-80 overflow-hidden shadow-md">
                <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-[12px] font-semibold">
                  <span>Notifikasi ({unreadCount} baru)</span>
                  {unreadCount > 0 && (
                    <button onClick={onMarkAllRead} className="text-[#1A355B] hover:underline">
                      Tandai dibaca
                    </button>
                  )}
                </div>
                <div className="max-h-72 divide-y divide-[#f3f4f6] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-3 py-5 text-center text-[12.5px] text-[#6b7280]">
                      Tidak ada notifikasi.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => !n.is_read && onMarkRead(n.id)}
                        className={`block w-full px-3 py-2.5 text-left text-[12.5px] hover:bg-[#f9fafb] ${
                          n.is_read ? 'opacity-70' : 'bg-[#fefce8]/50'
                        }`}
                      >
                        <div className="font-semibold text-[#111827]">{n.title}</div>
                        <p className="mt-0.5 text-[#4b5563]">{n.message}</p>
                        <span className="mt-1 block text-[11px] text-[#9ca3af]">
                          {formatDateTimeId(n.created_at)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-[#e5e7eb] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-[#f9fafb]"
            >
              <span className="font-semibold text-[#111827]">{user.full_name}</span>
              <span className="hidden text-[#6b7280] sm:inline">
                ({ROLE_LABELS[user.role] || user.role})
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#6b7280]" />
            </button>

            {menuOpen && (
              <div className="panel absolute right-0 z-50 mt-2 w-56 overflow-hidden shadow-md">
                <div className="border-b border-[#e5e7eb] px-3 py-2 text-[11.5px] text-[#6b7280]">
                  <div className="font-semibold text-[#111827]">{user.full_name}</div>
                  <div>{user.email}</div>
                </div>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] font-medium text-[#b91c1c] hover:bg-[#fef2f2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-t border-[#f3f4f6] px-4 py-1.5 md:hidden">
        {links.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `shrink-0 rounded px-2.5 py-1 text-[12px] font-medium ${
                isActive ? 'bg-[#1A355B] text-white' : 'text-[#4b5563]'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>
    </header>
  );
};
