import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Printer,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Label, Select, Textarea } from '../ui/input';
import type {
  ProgressReport,
  ReportPeriod,
  SessionLog,
  Student,
  TutorProfile,
} from '../../types/tutorflow';
import {
  buildWhatsAppShareUrl,
  getStudentSummary,
} from '../../utils/tutorflowMath';

interface ProgressReportsViewProps {
  students: Student[];
  sessions: SessionLog[];
  reports: ProgressReport[];
  profile: TutorProfile;
  onSaveReport: (report: Omit<ProgressReport, 'id' | 'ownerId' | 'createdDate'>) => Promise<void> | void;
  onOpenReportCard: (student: Student, remarks?: string) => void;
}

export function ProgressReportsView({
  students,
  sessions,
  reports,
  profile,
  onSaveReport,
  onOpenReportCard,
}: ProgressReportsViewProps) {
  const [studentId, setStudentId] = useState(students[0]?.id || '');
  const [period, setPeriod] = useState<ReportPeriod>('Weekly');
  const [rawNotes, setRawNotes] = useState('');
  const [generatedMessage, setGeneratedMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId) || students[0],
    [students, studentId],
  );

  const summary = useMemo(
    () => (selectedStudent ? getStudentSummary(selectedStudent.id, sessions) : null),
    [selectedStudent, sessions],
  );

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      setError('Add a student first before generating a WhatsApp report.');
      return;
    }
    if (!rawNotes.trim()) {
      setError('Add brief bullet notes (e.g., strengths, areas to practice, behavior).');
      return;
    }

    setLoading(true);
    setError('');
    setCopied(false);
    setGeneratedMessage('');

    try {
      const attendanceSummary = summary && summary.total > 0
        ? `${summary.present} present, ${summary.late} late, ${summary.absent} absent (${summary.rate}% attendance across ${summary.total} sessions)`
        : 'No attendance sessions recorded yet';

      const testScoresSummary = summary
        ? [
            summary.testScores.length > 0
              ? `Tests: ${summary.testScores.slice(0, 5).map((t) => `${t.score} (${t.date})`).join(', ')}`
              : '',
            summary.hwCompleted + summary.hwPending > 0
              ? `Homework: ${summary.hwCompleted} completed, ${summary.hwPending} pending`
              : '',
          ]
            .filter(Boolean)
            .join(' | ')
        : '';

      const res = await fetch('/api/ai/progress-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: selectedStudent.name,
          parentName: selectedStudent.parentName,
          subject: selectedStudent.subject,
          grade: selectedStudent.grade,
          period,
          channel: 'WhatsApp',
          tone: 'Warm, Encouraging & Professional',
          rawNotes: rawNotes.trim(),
          attendanceSummary,
          testScoresSummary,
          tutorName: profile.displayName,
          instituteName: profile.instituteName,
        }),
      });

      const rawText = await res.text();
      let data: { message?: string; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { message?: string; error?: string };
      } catch {
        data = {};
      }
      if (!res.ok || !data.message) {
        throw new Error(data.error || 'Failed to generate WhatsApp report. Please try again.');
      }

      setGeneratedMessage(data.message);
      await onSaveReport({
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        period,
        channel: 'WhatsApp',
        rawNotes: rawNotes.trim(),
        generatedMessage: data.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI report generator.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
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
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const whatsappUrl =
    selectedStudent && generatedMessage
      ? buildWhatsAppShareUrl(selectedStudent.parentPhone, generatedMessage)
      : '#';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Parent Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Auto-pulls attendance &amp; test scores to craft warm WhatsApp updates with emojis.
          </p>
        </div>
        {selectedStudent && (
          <Button
            variant="outline"
            onClick={() => onOpenReportCard(selectedStudent, generatedMessage || rawNotes)}
          >
            <Printer className="h-4 w-4" />
            Printable Progress Card
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Generate WhatsApp Update</CardTitle>
            <CardDescription>
              Pick a student, review auto-pulled stats, and add quick bullet notes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="rep-student">Student</Label>
                  <Select
                    id="rep-student"
                    value={selectedStudent?.id || ''}
                    onChange={(e) => setStudentId(e.target.value)}
                    disabled={students.length === 0}
                  >
                    {students.length === 0 ? (
                      <option value="">No students yet</option>
                    ) : (
                      students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.batch || s.grade})
                        </option>
                      ))
                    )}
                  </Select>
                </div>
                <div>
                  <Label>Report Period</Label>
                  <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                    {(['Weekly', 'Monthly'] as ReportPeriod[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPeriod(p)}
                        className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
                          period === p
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Auto-pulled student record summary */}
              {selectedStudent && summary && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs space-y-1.5 dark:border-emerald-800/60 dark:bg-emerald-950/40">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-300">
                    Auto-pulled record for {selectedStudent.name}
                  </p>
                  <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                    Attendance: <strong className="font-mono">{summary.rate}%</strong> ({summary.present}P · {summary.late}L · {summary.absent}A) · Homework: {summary.hwCompleted} done, {summary.hwPending} pending
                  </p>
                  {summary.testScores.length > 0 ? (
                    <p className="text-slate-700 dark:text-slate-300">
                      Recent Scores: {summary.testScores.slice(0, 3).map((t) => t.score).join(', ')}
                    </p>
                  ) : (
                    <p className="text-slate-500 dark:text-slate-400">
                      No test scores logged yet (add them in 1-Tap Attendance).
                    </p>
                  )}
                </div>
              )}

              <div>
                <Label htmlFor="rep-notes">Quick Tutor Notes</Label>
                <Textarea
                  id="rep-notes"
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  placeholder="Understands algebra well, needs practice in geometry, polite in class."
                  className="min-h-[128px]"
                  maxLength={2000}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading || !selectedStudent}>
                <Sparkles className="h-4 w-4" />
                {loading ? 'Generating WhatsApp Report...' : 'Generate WhatsApp Report'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>WhatsApp Message Output</CardTitle>
            <CardDescription>
              Ready to copy and send straight to {selectedStudent?.parentName || 'parents'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <div className="space-y-3 py-2" aria-label="Generating report" data-testid="report-skeleton">
                <div className="h-4 w-1/3 rounded skeleton-shimmer" />
                <div className="h-4 w-full rounded skeleton-shimmer" />
                <div className="h-4 w-11/12 rounded skeleton-shimmer" />
                <div className="h-4 w-4/5 rounded skeleton-shimmer" />
                <div className="h-4 w-2/3 rounded skeleton-shimmer pt-2" />
                <div className="h-4 w-full rounded skeleton-shimmer" />
                <div className="h-4 w-5/6 rounded skeleton-shimmer" />
              </div>
            ) : generatedMessage ? (
              <>
                <Textarea
                  aria-label="Generated WhatsApp parent report"
                  value={generatedMessage}
                  onChange={(e) => setGeneratedMessage(e.target.value)}
                  className="min-h-[240px] bg-slate-50 dark:bg-slate-950 text-sm leading-relaxed"
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button size="lg" onClick={() => handleCopy(generatedMessage)}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Copied for WhatsApp!' : 'Copy for WhatsApp'}
                  </Button>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Send on WhatsApp
                  </a>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Your AI parent update will appear here
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Attendance and recent test marks are automatically included when you click &ldquo;Generate WhatsApp Report&rdquo;.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Saved Reports History */}
      {reports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Saved Reports</CardTitle>
            <CardDescription>Re-copy previous updates anytime</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {reports.slice(0, 6).map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {rep.studentName}{' '}
                      <span className="font-normal text-xs text-slate-500 dark:text-slate-400">
                        · {rep.period} · {rep.createdDate}
                      </span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {rep.generatedMessage}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(rep.generatedMessage)}>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
