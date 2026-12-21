import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircleWarning,
  Save,
  X,
} from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input, Label, Select, Textarea } from '../ui/input';
import type {
  AttendanceStatus,
  HomeworkStatus,
  SessionLog,
  Student,
} from '../../types/tutorflow';
import {
  buildAbsenceAlertMessage,
  buildWhatsAppShareUrl,
  getDistinctBatches,
} from '../../utils/tutorflowMath';

type AlertStatus = 'drafted' | 'sent';

interface DraftEntry {
  attendance: AttendanceStatus;
  testScore: string;
  homeworkStatus: HomeworkStatus;
  notes: string;
}

interface AbsenceAlertState {
  status: AlertStatus;
  time: string;
  message: string;
  isOpen: boolean;
  copied: boolean;
}

const ALERT_STORAGE_KEY = 'gurulog_absence_alerts';

function getCurrentFormattedTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function loadSavedAlertStatuses(): Record<string, AlertStatus> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ALERT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, AlertStatus> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'drafted' || v === 'sent') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function persistAlertStatuses(statuses: Record<string, AlertStatus>) {
  try {
    window.localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(statuses));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

async function copyTextToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }
}

interface OneTapAttendanceViewProps {
  students: Student[];
  sessions: SessionLog[];
  onSaveBatch: (entries: (Omit<SessionLog, 'id' | 'ownerId'> & { id?: string })[]) => Promise<void>;
}

export function OneTapAttendanceView({
  students,
  sessions,
  onSaveBatch,
}: OneTapAttendanceViewProps) {
  const batches = useMemo(() => getDistinctBatches(students), [students]);
  const [selectedBatch, setSelectedBatch] = useState(batches[0] || 'All');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({});
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  // Per student+date persisted alert tracking ("Alert Drafted" / "Sent")
  const [alertStatuses, setAlertStatuses] = useState<Record<string, AlertStatus>>(
    loadSavedAlertStatuses,
  );
  // Active in-memory drafted alert editor state per student+date key
  const [alertDrafts, setAlertDrafts] = useState<Record<string, AbsenceAlertState>>({});

  const batchStudents = useMemo(() => {
    if (selectedBatch === 'All') return students;
    return students.filter((s) => (s.batch || `${s.grade} ${s.subject}`) === selectedBatch);
  }, [students, selectedBatch]);

  useEffect(() => {
    if (selectedBatch !== 'All' && !batches.includes(selectedBatch) && batches.length > 0) {
      setSelectedBatch(batches[0]);
    }
  }, [batches, selectedBatch]);

  // Pre-populate draft rows from existing logs for that date
  useEffect(() => {
    const next: Record<string, DraftEntry> = {};
    for (const s of batchStudents) {
      const existing = sessions.find((ses) => ses.studentId === s.id && ses.date === date);
      next[s.id] = {
        attendance: existing?.attendance || 'Present',
        testScore: existing?.testScore || '',
        homeworkStatus: existing?.homeworkStatus || 'Completed',
        notes: existing?.notes || '',
      };
    }
    setDrafts(next);
    setSavedBanner(false);
  }, [batchStudents, date, sessions]);

  const setPersistedAlertStatus = (alertKey: string, status: AlertStatus | null) => {
    setAlertStatuses((prev) => {
      const next = { ...prev };
      if (status) {
        next[alertKey] = status;
      } else {
        delete next[alertKey];
      }
      persistAlertStatuses(next);
      return next;
    });
  };

  const updateDraft = (studentId: string, patch: Partial<DraftEntry>) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {
          attendance: 'Present',
          testScore: '',
          homeworkStatus: 'Completed',
          notes: '',
        }),
        ...patch,
      },
    }));
    setSavedBanner(false);

    // If student is switched away from Absent, collapse the open alert editor
    if (patch.attendance && patch.attendance !== 'Absent') {
      const alertKey = `${studentId}_${date}`;
      setAlertDrafts((prev) => {
        if (!prev[alertKey]) return prev;
        return {
          ...prev,
          [alertKey]: { ...prev[alertKey], isOpen: false },
        };
      });
    }
  };

  const handleOpenAbsenceAlert = (stu: Student) => {
    const alertKey = `${stu.id}_${date}`;
    const existing = alertDrafts[alertKey];
    const currentStatus = alertStatuses[alertKey] || 'drafted';
    const defaultTime = existing?.time || getCurrentFormattedTime();
    const defaultMsg =
      existing?.message ||
      buildAbsenceAlertMessage({
        parentName: stu.parentName,
        studentName: stu.name,
        batchName: stu.batch || `${stu.grade} ${stu.subject}`,
        date,
        time: defaultTime,
      });

    setAlertDrafts((prev) => ({
      ...prev,
      [alertKey]: {
        status: currentStatus,
        time: defaultTime,
        message: defaultMsg,
        isOpen: true,
        copied: false,
      },
    }));
    // Mark as "Alert Drafted" unless already marked "Sent"
    if (currentStatus !== 'sent') {
      setPersistedAlertStatus(alertKey, 'drafted');
    }
  };

  const handleTimeChange = (stu: Student, nextTime: string) => {
    const alertKey = `${stu.id}_${date}`;
    const updatedMessage = buildAbsenceAlertMessage({
      parentName: stu.parentName,
      studentName: stu.name,
      batchName: stu.batch || `${stu.grade} ${stu.subject}`,
      date,
      time: nextTime,
    });
    setAlertDrafts((prev) => ({
      ...prev,
      [alertKey]: {
        ...(prev[alertKey] || {
          status: alertStatuses[alertKey] || 'drafted',
          isOpen: true,
          copied: false,
        }),
        time: nextTime,
        message: updatedMessage,
        copied: false,
      },
    }));
  };

  const handleMessageChange = (alertKey: string, nextMessage: string) => {
    setAlertDrafts((prev) => {
      if (!prev[alertKey]) return prev;
      return {
        ...prev,
        [alertKey]: {
          ...prev[alertKey],
          message: nextMessage,
          copied: false,
        },
      };
    });
  };

  const handleCloseAlertDraft = (alertKey: string) => {
    setAlertDrafts((prev) => {
      if (!prev[alertKey]) return prev;
      return {
        ...prev,
        [alertKey]: { ...prev[alertKey], isOpen: false },
      };
    });
  };

  const handleCopyOnly = async (alertKey: string, message: string) => {
    await copyTextToClipboard(message);
    setAlertDrafts((prev) => {
      if (!prev[alertKey]) return prev;
      return {
        ...prev,
        [alertKey]: { ...prev[alertKey], copied: true },
      };
    });
    window.setTimeout(() => {
      setAlertDrafts((prev) => {
        if (!prev[alertKey]) return prev;
        return {
          ...prev,
          [alertKey]: { ...prev[alertKey], copied: false },
        };
      });
    }, 2200);
  };

  const handleCopyAndSend = (alertKey: string, message: string) => {
    void copyTextToClipboard(message);
    setPersistedAlertStatus(alertKey, 'sent');
    setAlertDrafts((prev) => {
      if (!prev[alertKey]) return prev;
      return {
        ...prev,
        [alertKey]: {
          ...prev[alertKey],
          status: 'sent',
          copied: true,
        },
      };
    });
    window.setTimeout(() => {
      setAlertDrafts((prev) => {
        if (!prev[alertKey]) return prev;
        return {
          ...prev,
          [alertKey]: { ...prev[alertKey], copied: false },
        };
      });
    }, 3000);
  };

  const handleSaveAll = async () => {
    if (batchStudents.length === 0) return;
    setSaving(true);
    try {
      const entries: (Omit<SessionLog, 'id' | 'ownerId'> & { id?: string })[] = batchStudents.map((s) => {
        const existing = sessions.find((ses) => ses.studentId === s.id && ses.date === date);
        const d = drafts[s.id] || {
          attendance: 'Present',
          testScore: '',
          homeworkStatus: 'Completed',
          notes: '',
        };
        return {
          id: existing?.id,
          studentId: s.id,
          studentName: s.name,
          batch: s.batch || `${s.grade} ${s.subject}`,
          subject: s.subject,
          date,
          attendance: d.attendance,
          testScore: d.testScore.trim(),
          homeworkStatus: d.homeworkStatus,
          notes: d.notes.trim(),
        };
      });
      await onSaveBatch(entries);
      setSavedBanner(true);
    } catch {
      setSavedBanner(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            1-Tap Attendance &amp; Test Logger
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select a batch and date to mark Present / Absent / Late, send instant WhatsApp absence alerts, and record quiz scores.
          </p>
        </div>
        <Button size="lg" onClick={handleSaveAll} disabled={saving || batchStudents.length === 0}>
          {savedBanner ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving...' : savedBanner ? 'Saved!' : `Save Attendance (${batchStudents.length})`}
        </Button>
      </div>

      {/* Batch & Date selector */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="att-batch">Batch</Label>
            <Select
              id="att-batch"
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
            >
              <option value="All">All Batches ({students.length})</option>
              {batches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="att-date">Session Date</Label>
            <Input
              id="att-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Checklist */}
      {batchStudents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No students found in this batch. Add students in &ldquo;Students &amp; Batches&rdquo; first.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {batchStudents.map((stu) => {
            const draft = drafts[stu.id] || {
              attendance: 'Present' as AttendanceStatus,
              testScore: '',
              homeworkStatus: 'Completed' as HomeworkStatus,
              notes: '',
            };
            const alertKey = `${stu.id}_${date}`;
            const alertStatus = draft.attendance === 'Absent' ? alertStatuses[alertKey] : undefined;
            const alertDraft = alertDrafts[alertKey];
            const isAbsent = draft.attendance === 'Absent';
            const whatsappUrl = alertDraft?.message
              ? buildWhatsAppShareUrl(stu.parentPhone, alertDraft.message)
              : '#';

            return (
              <Card key={stu.id} className="overflow-hidden">
                <CardContent className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {stu.name}
                        </h3>
                        {alertStatus === 'drafted' && (
                          <span
                            data-testid={`alert-badge-${stu.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
                          >
                            Alert Drafted
                          </span>
                        )}
                        {alertStatus === 'sent' && (
                          <span
                            data-testid={`alert-badge-${stu.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            <Check className="h-3 w-3" />
                            Sent
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {stu.batch || `${stu.grade} ${stu.subject}`} · {stu.grade} {stu.subject}
                      </p>
                    </div>

                    {/* Large 1-tap attendance toggles */}
                    <div className="grid grid-cols-3 gap-2 sm:w-auto">
                      {(['Present', 'Absent', 'Late'] as AttendanceStatus[]).map((status) => {
                        const selected = draft.attendance === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() => updateDraft(stu.id, { attendance: status })}
                            aria-pressed={selected}
                            className={`h-11 rounded-xl border px-4 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              selected
                                ? status === 'Present'
                                  ? 'border-emerald-600 bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                                  : status === 'Absent'
                                    ? 'border-rose-600 bg-rose-600 text-white'
                                    : 'border-amber-500 bg-amber-500 text-white dark:text-slate-950'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Instant Student Absent WhatsApp Alert Action Card */}
                  {isAbsent && (
                    <div
                      data-testid={`absence-alert-card-${stu.id}`}
                      className="rounded-xl border border-rose-200 bg-rose-50/75 p-4 space-y-3.5 dark:border-rose-900/60 dark:bg-rose-950/35"
                    >
                      {!alertDraft?.isOpen ? (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                              Instant Absence Alert
                            </p>
                            <p className="text-xs text-rose-700 dark:text-rose-300/90">
                              Notify {stu.parentName} ({stu.parentPhone}) about today&rsquo;s missed class.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenAbsenceAlert(stu)}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <MessageCircleWarning className="h-4 w-4 shrink-0" />
                            Send Absence Alert on WhatsApp
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                                WhatsApp Absence Alert Draft
                              </p>
                              <p className="text-xs text-rose-700 dark:text-rose-300/90">
                                To: {stu.parentName} · <span className="font-mono tabular-nums">{stu.parentPhone}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCloseAlertDraft(alertKey)}
                              aria-label={`Close alert draft for ${stu.name}`}
                              className="rounded-lg p-1.5 text-rose-700 transition-colors hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/50 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                            <div className="sm:col-span-4">
                              <Label htmlFor={`alert-time-${stu.id}`} className="text-rose-900 dark:text-rose-200">
                                Class Time
                              </Label>
                              <Input
                                id={`alert-time-${stu.id}`}
                                value={alertDraft.time}
                                onChange={(e) => handleTimeChange(stu, e.target.value)}
                                placeholder="4:30 PM"
                                className="bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800"
                              />
                            </div>
                            <div className="sm:col-span-8">
                              <Label htmlFor={`alert-msg-${stu.id}`} className="text-rose-900 dark:text-rose-200">
                                Message Preview (editable)
                              </Label>
                              <Textarea
                                id={`alert-msg-${stu.id}`}
                                value={alertDraft.message}
                                onChange={(e) => handleMessageChange(alertKey, e.target.value)}
                                className="min-h-[96px] bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800 text-sm leading-relaxed"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleCopyAndSend(alertKey, alertDraft.message)}
                              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-700 whitespace-nowrap"
                            >
                              <ExternalLink className="h-4 w-4 shrink-0" />
                              Copy &amp; Send on WhatsApp
                            </a>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-11 border-rose-200 bg-white text-rose-900 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-200 dark:hover:bg-rose-900/40"
                              onClick={() => handleCopyOnly(alertKey, alertDraft.message)}
                            >
                              {alertDraft.copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                              {alertDraft.copied ? 'Copied!' : 'Copy Only'}
                            </Button>
                            {alertDraft.copied && (
                              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                Text copied to clipboard
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional test score, homework toggle, quick note */}
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <Label htmlFor={`score-${stu.id}`}>Recent Test Score (optional)</Label>
                      <Input
                        id={`score-${stu.id}`}
                        value={draft.testScore}
                        onChange={(e) => updateDraft(stu.id, { testScore: e.target.value })}
                        placeholder="e.g., Math Quiz #2: 9/10"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label>Homework Status</Label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['Completed', 'Pending'] as HomeworkStatus[]).map((hw) => {
                          const active = draft.homeworkStatus === hw;
                          return (
                            <button
                              key={hw}
                              type="button"
                              onClick={() => updateDraft(stu.id, { homeworkStatus: hw })}
                              className={`h-11 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? hw === 'Completed'
                                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500'
                                    : 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500'
                                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                              }`}
                            >
                              {hw === 'Completed' ? 'Done' : 'Pending'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="sm:col-span-5">
                      <Label htmlFor={`note-${stu.id}`}>Quick Lesson Note (optional)</Label>
                      <Input
                        id={`note-${stu.id}`}
                        value={draft.notes}
                        onChange={(e) => updateDraft(stu.id, { notes: e.target.value })}
                        placeholder="Good focus in algebra; practice geometry"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
