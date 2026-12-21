import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Label, Textarea } from '../ui/input';
import { getStudentSummary } from '../../utils/tutorflowMath';
import type { SessionLog, Student, TutorProfile } from '../../types/tutorflow';
import guruLogLogo from '../../assets/images/gurulog-logo.png';

interface PrintableReportCardModalProps {
  student: Student | null;
  sessions: SessionLog[];
  profile: TutorProfile;
  initialRemarks?: string;
  onClose: () => void;
}

export function PrintableReportCardModal({
  student,
  sessions,
  profile,
  initialRemarks = '',
  onClose,
}: PrintableReportCardModalProps) {
  const [remarks, setRemarks] = useState(initialRemarks);

  const summary = useMemo(
    () => (student ? getStudentSummary(student.id, sessions) : null),
    [student, sessions],
  );

  React.useEffect(() => {
    if (student) {
      setRemarks(
        initialRemarks ||
          summary?.logs[0]?.notes ||
          `${student.name} has been attentive in class and continues building steady confidence in ${student.subject}.`,
      );
    }
  }, [student, initialRemarks, summary]);

  if (!student || !summary) return null;

  const monthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Dialog
      open={Boolean(student)}
      onClose={onClose}
      title="Printable Progress Summary Card"
      description="Download or print as a clean PDF report card for parents."
      maxWidthClassName="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Editable remarks (hidden on print) */}
        <div className="no-print">
          <Label htmlFor="rc-remarks">Tutor Remarks (edit before printing)</Label>
          <Textarea
            id="rc-remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            className="min-h-[84px]"
          />
        </div>

        {/* Printable Report Card Surface */}
        <div
          id="printable-report-card"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-slate-200 overflow-hidden shrink-0">
                <img
                  src={guruLogLogo}
                  alt="guruLog AI logo"
                  className="h-full w-full object-cover object-center scale-[1.22]"
                />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {profile.instituteName || 'guruLog AI'}
                </h3>
                <p className="text-xs text-slate-500">
                  Monthly Student Progress Summary · {monthLabel}
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="font-medium text-slate-900">{profile.displayName}</p>
              {profile.phone && <p className="font-mono">{profile.phone}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
            <div>
              <span className="text-slate-500">Student</span>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{student.name}</p>
            </div>
            <div>
              <span className="text-slate-500">Batch</span>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {student.batch || student.grade}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Subject &amp; Grade</span>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {student.subject} · {student.grade}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Parent</span>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{student.parentName}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 border-y border-slate-200 py-4 text-center">
            <div>
              <p className="text-xs text-slate-500">Monthly Attendance</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
                {summary.rate}%
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {summary.present}P · {summary.late}L · {summary.absent}A
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Recorded Tests</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {summary.testScores.length}
              </p>
              <p className="text-xs text-slate-500">Recent assessments</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Homework Completed</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {summary.hwCompleted}/{summary.hwCompleted + summary.hwPending || 0}
              </p>
              <p className="text-xs text-slate-500">Logged checks</p>
            </div>
          </div>

          {summary.testScores.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">Recent Test Scores</h4>
              <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Assessment &amp; Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.testScores.slice(0, 6).map((ts, idx) => (
                    <tr key={`${ts.date}-${idx}`}>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-600">{ts.date}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{ts.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold text-slate-700 mb-1.5">Tutor Remarks</h4>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {remarks}
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 no-print">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
