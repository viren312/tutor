/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertCircle, AlertTriangle, CheckCircle2, LogOut, MailCheck, Pencil, RefreshCw, X } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  createReportRecord,
  createStudentRecord,
  deleteStudentRecord,
  ensureTutorProfile,
  fetchTutorWorkspaceData,
  saveBatchSessionsRecord,
  seedSampleWorkspaceInFirestore,
  updateStudentFeeStatusRecord,
  updateStudentRecord,
  updateTutorProfileRecord,
} from './lib/firestoreService';
import type {
  CurrencyCode,
  FeeStatus,
  NavPage,
  ProgressReport,
  SessionLog,
  Student,
  TutorProfile,
} from './types/tutorflow';
import {
  calculateQuickStats,
  getDistinctBatches,
} from './utils/tutorflowMath';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginGate } from './components/auth/LoginGate';
import { TopNav } from './components/layout/TopNav';
import { DashboardView } from './components/views/DashboardView';
import { StudentsBatchesView } from './components/views/StudentsBatchesView';
import { OneTapAttendanceView } from './components/views/OneTapAttendanceView';
import { ProgressReportsView } from './components/views/ProgressReportsView';
import { FeeRemindersView } from './components/views/FeeRemindersView';
import { StudentFormModal } from './components/modals/StudentFormModal';
import { UpiSettingsModal } from './components/modals/UpiSettingsModal';
import { UpiReminderModal } from './components/modals/UpiReminderModal';
import { PrintableReportCardModal } from './components/modals/PrintableReportCardModal';
import { Dialog } from './components/ui/dialog';
import { Button } from './components/ui/button';
import guruLogLogo from './assets/images/gurulog-logo.png';

const THEME_STORAGE_KEY = 'tutorflow_theme';

function getInitialDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage read errors
  }
  return false;
}

function GuruLogWorkspace() {
  const [darkMode, setDarkMode] = useState<boolean>(getInitialDarkMode);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerifiedState, setEmailVerifiedState] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [profile, setProfile] = useState<TutorProfile | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [reports, setReports] = useState<ProgressReport[]>([]);

  // Modal states
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [upiSettingsOpen, setUpiSettingsOpen] = useState(false);
  const [reminderStudent, setReminderStudent] = useState<Student | null>(null);
  const [reportCardState, setReportCardState] = useState<{
    student: Student | null;
    remarks: string;
  }>({ student: null, remarks: '' });
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Inline notification banner
  const [banner, setBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const showBanner = useCallback((kind: 'success' | 'error', text: string) => {
    setBanner({ kind, text });
  }, []);

  useEffect(() => {
    if (!banner || banner.kind !== 'success') return;
    const t = window.setTimeout(() => setBanner(null), 3500);
    return () => window.clearTimeout(t);
  }, [banner]);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage write errors
    }
  }, [darkMode]);

  const formatWorkspaceError = useCallback((err: unknown): string => {
    const raw = err instanceof Error ? err.message : 'Unable to load workspace from Firestore.';
    try {
      const parsed = JSON.parse(raw) as { error?: string; authInfo?: { emailVerified?: boolean } };
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('Missing or insufficient permissions') && parsed.authInfo?.emailVerified === false) {
          return 'Please verify your email address first before accessing your workspace.';
        }
        return parsed.error;
      }
    } catch {
      // Not JSON, fall back to raw message
    }
    return raw;
  }, []);

  const loadWorkspace = useCallback(async (fbUser: User) => {
    setDataLoading(true);
    try {
      const [tutorProfile, workspace] = await Promise.all([
        ensureTutorProfile(fbUser.uid, {
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Tutor',
          email: fbUser.email || '',
          avatarUrl: fbUser.photoURL || undefined,
        }),
        fetchTutorWorkspaceData(fbUser.uid),
      ]);
      setProfile(tutorProfile);
      setStudents(workspace.students);
      setSessions(workspace.sessions);
      setReports(workspace.reports);
    } catch (err) {
      if (!fbUser.emailVerified) {
        setEmailVerifiedState(false);
        return;
      }
      showBanner('error', formatWorkspaceError(err));
    } finally {
      setDataLoading(false);
    }
  }, [formatWorkspaceError, showBanner]);

  // Mandatory Auth listener
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setUser(fbUser);
      setVerifyMessage(null);
      if (!fbUser) {
        setEmailVerifiedState(false);
        setProfile(null);
        setStudents([]);
        setSessions([]);
        setReports([]);
        setAuthReady(true);
        return;
      }

      if (fbUser.emailVerified) {
        setEmailVerifiedState(true);
        setAuthReady(true);
        void loadWorkspace(fbUser);
        return;
      }

      // Refresh once in case the user verified their email in another tab and reloaded
      try {
        await fbUser.reload();
        if (!active) return;
        if (fbUser.emailVerified) {
          await fbUser.getIdToken(true);
          if (!active) return;
          setEmailVerifiedState(true);
          setAuthReady(true);
          void loadWorkspace(fbUser);
          return;
        }
      } catch {
        // Stay on the verification gate where the user can retry or resend
      }

      if (!active) return;
      setEmailVerifiedState(false);
      setProfile(null);
      setStudents([]);
      setSessions([]);
      setReports([]);
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadWorkspace]);

  const stats = useMemo(
    () => calculateQuickStats(students, sessions),
    [students, sessions],
  );

  const existingBatches = useMemo(
    () => getDistinctBatches(students),
    [students],
  );

  const currentMonthLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [],
  );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut(auth);
      setSignOutConfirmOpen(false);
      setActivePage('dashboard');
      setBanner(null);
    } finally {
      setSigningOut(false);
    }
  };

  const handleOpenAddStudent = () => {
    setEditingStudent(null);
    setStudentModalOpen(true);
  };

  const handleOpenEditStudent = (student: Student) => {
    setEditingStudent(student);
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (data: {
    name: string;
    grade: string;
    subject: string;
    batch: string;
    parentName: string;
    parentPhone: string;
    parentEmail: string;
    upiId: string;
    monthlyFee: number;
    feeStatus: FeeStatus;
  }) => {
    if (!user) return;
    if (editingStudent) {
      await updateStudentRecord(user.uid, editingStudent.id, {
        name: data.name,
        grade: data.grade,
        subject: data.subject,
        batch: data.batch,
        parentName: data.parentName,
        parentPhone: data.parentPhone,
        parentEmail: data.parentEmail,
        upiId: data.upiId,
        monthlyFee: data.monthlyFee,
        status: editingStudent.status,
      });
      setStudents((prev) =>
        prev.map((s) =>
          s.id === editingStudent.id
            ? {
                ...s,
                name: data.name,
                grade: data.grade,
                subject: data.subject,
                batch: data.batch,
                parentName: data.parentName,
                parentPhone: data.parentPhone,
                parentEmail: data.parentEmail,
                upiId: data.upiId,
                monthlyFee: data.monthlyFee,
              }
            : s,
        ),
      );
      showBanner('success', `Updated ${data.name}.`);
    } else {
      const created = await createStudentRecord(user.uid, {
        name: data.name,
        grade: data.grade,
        subject: data.subject,
        batch: data.batch,
        parentName: data.parentName,
        parentPhone: data.parentPhone,
        parentEmail: data.parentEmail,
        upiId: data.upiId,
        monthlyFee: data.monthlyFee,
        feeStatus: data.feeStatus,
        status: 'Active',
        joinedDate: new Date().toISOString().slice(0, 10),
      });
      setStudents((prev) => [created, ...prev]);
      showBanner('success', `Added ${created.name} to ${created.batch}.`);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!user) return;
    const target = students.find((s) => s.id === studentId);
    try {
      await deleteStudentRecord(user.uid, studentId);
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      showBanner('success', `Removed ${target?.name || 'student'}.`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to delete student.');
    }
  };

  const handleToggleFeeStatus = async (student: Student, nextStatus: 'Paid' | 'Due') => {
    if (!user) return;
    try {
      const feePaidDate = await updateStudentFeeStatusRecord(user.uid, student.id, nextStatus);
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, feeStatus: nextStatus, feePaidDate } : s,
        ),
      );
      showBanner('success', `Marked ${student.name} as ${nextStatus}.`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to update fee status.');
    }
  };

  const handleSaveBatchSessions = async (
    entries: (Omit<SessionLog, 'id' | 'ownerId'> & { id?: string })[],
  ) => {
    if (!user) return;
    try {
      const saved = await saveBatchSessionsRecord(user.uid, entries);
      setSessions((prev) => {
        const savedIds = new Set(saved.map((s) => s.id));
        return [...saved, ...prev.filter((s) => !savedIds.has(s.id))].sort((a, b) =>
          b.date.localeCompare(a.date),
        );
      });
      showBanner('success', `Saved attendance for ${saved.length} student${saved.length === 1 ? '' : 's'}.`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to save attendance.');
      throw err;
    }
  };

  const handleSaveReport = async (
    report: Omit<ProgressReport, 'id' | 'ownerId' | 'createdDate'>,
  ) => {
    if (!user) return;
    const saved = await createReportRecord(user.uid, report);
    setReports((prev) => [saved, ...prev]);
    showBanner('success', `Saved WhatsApp report for ${saved.studentName}.`);
  };

  const handleSaveProfile = async (
    updates: Partial<
      Pick<TutorProfile, 'displayName' | 'instituteName' | 'phone' | 'upiId' | 'currency'>
    >,
  ) => {
    if (!user || !profile) return;
    try {
      await updateTutorProfileRecord(user.uid, updates);
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      showBanner('success', 'Updated tutor & UPI profile.');
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to save profile.');
      throw err;
    }
  };

  const handleLoadSampleData = async () => {
    if (!user) return;
    try {
      await seedSampleWorkspaceInFirestore(user.uid);
      const workspace = await fetchTutorWorkspaceData(user.uid);
      setStudents(workspace.students);
      setSessions(workspace.sessions);
      setReports(workspace.reports);
      showBanner('success', 'Loaded sample students, attendance logs, and report.');
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to load sample data.');
    }
  };

  // Auth loading state
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white ring-1 ring-slate-200 dark:ring-slate-700 overflow-hidden shrink-0">
            <img
              src={guruLogLogo}
              alt="guruLog AI logo"
              className="h-full w-full object-cover object-center scale-[1.22]"
            />
          </span>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Loading guruLog AI...
          </p>
        </div>
      </div>
    );
  }

  // Mandatory login gate at startup
  if (!user) {
    return (
      <LoginGate
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
      />
    );
  }

  // Require email verification for Email/Password accounts before reading/writing Firestore
  if (!emailVerifiedState) {
    const handleResendVerification = async () => {
      setVerifyBusy(true);
      setVerifyMessage(null);
      try {
        await sendEmailVerification(user);
        setVerifyMessage({
          kind: 'success',
          text: `Verification link sent to ${user.email || 'your email'}. Please check your inbox and spam folder.`,
        });
      } catch (err) {
        setVerifyMessage({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to send verification email right now.',
        });
      } finally {
        setVerifyBusy(false);
      }
    };

    const handleCheckVerified = async () => {
      setVerifyBusy(true);
      setVerifyMessage(null);
      try {
        await user.reload();
        if (user.emailVerified) {
          await user.getIdToken(true);
          setEmailVerifiedState(true);
          await loadWorkspace(user);
        } else {
          setVerifyMessage({
            kind: 'error',
            text: 'Your email is not verified yet. Open the link we sent to your inbox, then click this button again.',
          });
        }
      } catch (err) {
        setVerifyMessage({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to refresh verification status.',
        });
      } finally {
        setVerifyBusy(false);
      }
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-slate-200 dark:ring-slate-700 overflow-hidden shrink-0">
              <img
                src={guruLogLogo}
                alt="guruLog AI logo"
                className="h-full w-full object-cover object-center scale-[1.22]"
              />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Verify your email
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                guruLog AI security check
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            To protect your students&rsquo; and parents&rsquo; records, please verify{' '}
            <strong className="text-slate-900 dark:text-white">{user.email}</strong> before accessing your workspace. Click the verification link in your inbox (or spam folder), or tap below to send a fresh link.
          </p>

          {verifyMessage && (
            <div
              role={verifyMessage.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                verifyMessage.kind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {verifyMessage.text}
            </div>
          )}

          <div className="space-y-2.5">
            <Button size="lg" className="w-full" onClick={handleCheckVerified} disabled={verifyBusy}>
              <MailCheck className="h-4 w-4" />
              {verifyBusy ? 'Checking...' : "I've Verified — Continue"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="default"
              className="w-full"
              onClick={handleResendVerification}
              disabled={verifyBusy}
            >
              <RefreshCw className="h-4 w-4" />
              Send / Resend Verification Email
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-slate-600 dark:text-slate-400"
              onClick={handleSignOut}
              disabled={verifyBusy}
            >
              <LogOut className="h-4 w-4" />
              Sign Out &amp; Use Google Instead
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const effectiveProfile: TutorProfile = profile || {
    ownerId: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Tutor',
    instituteName: 'guruLog AI',
    email: user.email || '',
    phone: '',
    upiId: '',
    currency: 'INR' as CurrencyCode,
    avatarUrl: user.photoURL || undefined,
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <TopNav
        brandName={effectiveProfile.instituteName || 'guruLog AI'}
        activePage={activePage}
        onNavigate={setActivePage}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onOpenUpiSettings={() => setUpiSettingsOpen(true)}
        onSignOut={() => setSignOutConfirmOpen(true)}
        pendingFeeCount={stats.pendingFeeCount}
      />

      {/* Tagline & Quick Stat Strip */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60 no-print">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                {effectiveProfile.instituteName || 'guruLog AI'}
              </p>
              <button
                type="button"
                onClick={() => setUpiSettingsOpen(true)}
                aria-label="Change displayed name"
                title="Change displayed name"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15 shrink-0 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                Change name
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simple Teaching &amp; Student Management
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:gap-6 shrink-0">
            <div className="sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Active Students
              </p>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
                {stats.totalActiveStudents}
              </p>
            </div>
            <div className="border-l border-slate-200 pl-4 dark:border-slate-800 sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Weekly Attendance
              </p>
              <p className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums leading-tight">
                {stats.weeklyAttendancePct}%
              </p>
            </div>
            <div className="border-l border-slate-200 pl-4 dark:border-slate-800 sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Pending Fees
              </p>
              <p className="font-display text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums leading-tight">
                {stats.pendingFeeCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 no-print">
        {banner && (
          <div
            role={banner.kind === 'error' ? 'alert' : 'status'}
            className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              banner.kind === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/50 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {banner.kind === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss message"
              className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {dataLoading ? (
          <div className="space-y-4" aria-label="Loading workspace">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="h-24 rounded-2xl skeleton-shimmer" />
              <div className="h-24 rounded-2xl skeleton-shimmer" />
              <div className="h-24 rounded-2xl skeleton-shimmer" />
              <div className="h-24 rounded-2xl skeleton-shimmer" />
            </div>
            <div className="h-72 rounded-2xl skeleton-shimmer" />
          </div>
        ) : (
          <div key={activePage} className="view-transition">
            {activePage === 'dashboard' && (
              <DashboardView
                students={students}
                sessions={sessions}
                currency={effectiveProfile.currency}
                onNavigate={setActivePage}
                onOpenAddStudent={handleOpenAddStudent}
                onOpenReminder={(stu) => setReminderStudent(stu)}
                onOpenReportCard={(stu) => setReportCardState({ student: stu, remarks: '' })}
                onLoadSampleData={handleLoadSampleData}
              />
            )}

            {activePage === 'students' && (
              <StudentsBatchesView
                students={students}
                sessions={sessions}
                currency={effectiveProfile.currency}
                defaultUpiId={effectiveProfile.upiId || ''}
                onOpenAdd={handleOpenAddStudent}
                onOpenEdit={handleOpenEditStudent}
                onOpenReportCard={(stu) => setReportCardState({ student: stu, remarks: '' })}
                onDelete={handleDeleteStudent}
                onLoadSampleData={handleLoadSampleData}
              />
            )}

            {activePage === 'attendance' && (
              <OneTapAttendanceView
                students={students}
                sessions={sessions}
                onSaveBatch={handleSaveBatchSessions}
              />
            )}

            {activePage === 'reports' && (
              <ProgressReportsView
                students={students}
                sessions={sessions}
                reports={reports}
                profile={effectiveProfile}
                onSaveReport={handleSaveReport}
                onOpenReportCard={(stu, remarks = '') =>
                  setReportCardState({ student: stu, remarks })
                }
              />
            )}

            {activePage === 'fees' && (
              <FeeRemindersView
                students={students}
                profile={effectiveProfile}
                onOpenReminder={(stu) => setReminderStudent(stu)}
                onToggleFeeStatus={handleToggleFeeStatus}
                onOpenUpiSettings={() => setUpiSettingsOpen(true)}
              />
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <StudentFormModal
        open={studentModalOpen}
        onClose={() => {
          setStudentModalOpen(false);
          setEditingStudent(null);
        }}
        studentToEdit={editingStudent}
        defaultUpiId={effectiveProfile.upiId || ''}
        currency={effectiveProfile.currency}
        existingBatches={existingBatches}
        onSave={handleSaveStudent}
      />

      <UpiSettingsModal
        open={upiSettingsOpen}
        onClose={() => setUpiSettingsOpen(false)}
        profile={effectiveProfile}
        onSave={handleSaveProfile}
      />

      <UpiReminderModal
        student={reminderStudent}
        monthLabel={currentMonthLabel}
        profile={effectiveProfile}
        onClose={() => setReminderStudent(null)}
        onToggleFeeStatus={handleToggleFeeStatus}
      />

      <PrintableReportCardModal
        student={reportCardState.student}
        sessions={sessions}
        profile={effectiveProfile}
        initialRemarks={reportCardState.remarks}
        onClose={() => setReportCardState({ student: null, remarks: '' })}
      />

      <Dialog
        open={signOutConfirmOpen}
        onClose={() => {
          if (!signingOut) setSignOutConfirmOpen(false);
        }}
        title="Sign out of guruLog AI?"
        description="Are you sure you want to sign out? You will need to sign in again to access your students, attendance logs, and fee reminders."
        maxWidthClassName="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p>Make sure you have saved any attendance changes before signing out.</p>
              {user.email && (
                <p className="mt-1 font-medium text-amber-950 dark:text-amber-100">
                  Account: {user.email}
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSignOutConfirmOpen(false)}
              disabled={signingOut}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:text-white dark:hover:bg-rose-700"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? 'Signing out...' : 'Yes, Sign Out'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GuruLogWorkspace />
    </ErrorBoundary>
  );
}
