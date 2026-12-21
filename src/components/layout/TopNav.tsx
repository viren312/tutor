import React, { useState } from 'react';
import {
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  Wallet,
} from 'lucide-react';
import type { NavPage } from '../../types/tutorflow';
import { cn } from '../../lib/utils';
import guruLogLogo from '../../assets/images/gurulog-logo.png';

interface TopNavProps {
  brandName: string;
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenUpiSettings: () => void;
  onSignOut: () => void;
  pendingFeeCount: number;
}

const NAV_TABS: { id: NavPage; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'students', label: 'Students & Batches' },
  { id: 'attendance', label: '1-Tap Attendance' },
  { id: 'reports', label: 'AI Parent Reports' },
  { id: 'fees', label: 'Fee Reminders' },
];

export function TopNav({
  brandName,
  activePage,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  onOpenUpiSettings,
  onSignOut,
  pendingFeeCount,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95 no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Fixed guruLog AI thumbnail + customizable UI display name */}
        <button
          type="button"
          onClick={() => go('dashboard')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg max-w-[200px] sm:max-w-[260px]"
          title={brandName || 'guruLog AI'}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-slate-200 dark:ring-slate-700 overflow-hidden shrink-0">
            <img
              src={guruLogLogo}
              alt="guruLog AI logo"
              className="h-full w-full object-cover object-center scale-[1.22]"
            />
          </span>
          <span className="truncate font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {brandName || 'guruLog AI'}
          </span>
        </button>

        {/* Zone 2: Primary navigation tabs (desktop) */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
          {NAV_TABS.map((tab) => {
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => go(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                )}
              >
                {tab.label}
                {tab.id === 'fees' && pendingFeeCount > 0 && (
                  <span className="ml-1.5 font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400">
                    ({pendingFeeCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick utility controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenUpiSettings}
            aria-label="Tutor and UPI profile settings"
            title="UPI & Studio Profile"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Wallet className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Light mode' : 'Dark mode'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down menu */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 space-y-1 lg:hidden dark:border-slate-800 dark:bg-slate-900"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => go(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
                )}
              >
                <span>{tab.label}</span>
                {tab.id === 'fees' && pendingFeeCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400">
                    {pendingFeeCount} due
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onSignOut();
            }}
            className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </nav>
      )}
    </header>
  );
}
