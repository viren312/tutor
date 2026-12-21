import React from 'react';
import {
  CalendarCheck,
  FileText,
  IndianRupee,
  UserPlus,
  Printer,
  ArrowRight,
  Database,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import type {
  CurrencyCode,
  NavPage,
  SessionLog,
  Student,
} from '../../types/tutorflow';
import {
  formatCurrency,
  getDistinctBatches,
  getStudentSummary,
} from '../../utils/tutorflowMath';

interface DashboardViewProps {
  students: Student[];
  sessions: SessionLog[];
  currency: CurrencyCode;
  onNavigate: (page: NavPage) => void;
  onOpenAddStudent: () => void;
  onOpenReminder: (student: Student) => void;
  onOpenReportCard: (student: Student) => void;
  onLoadSampleData: () => Promise<void>;
}

export function DashboardView({
  students,
  sessions,
  currency,
  onNavigate,
  onOpenAddStudent,
  onOpenReminder,
  onOpenReportCard,
  onLoadSampleData,
}: DashboardViewProps) {
  const [seeding, setSeeding] = React.useState(false);
  const batches = getDistinctBatches(students);
  const dueStudents = students.filter((s) => s.status === 'Active' && s.feeStatus !== 'Paid');
  const recentSessions = sessions.slice(0, 6);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (students.length === 0) {
    return (
      <Card className="mx-auto max-w-xl text-center py-8 px-4">
        <CardContent className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Welcome to guruLog AI
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add your first student to start tracking 1-tap attendance, test marks, WhatsApp parent reports, and direct UPI fee reminders.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center pt-2">
            <Button size="lg" onClick={onOpenAddStudent}>
              <UserPlus className="h-4 w-4" />
              Add First Student
            </Button>
            <Button size="lg" variant="outline" onClick={handleSeed} disabled={seeding}>
              <Database className="h-4 w-4" />
              {seeding ? 'Loading Sample Data...' : 'Load Sample Students'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Touch-friendly Quick Actions */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="flex flex-col items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-left transition-colors hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 cursor-pointer"
        >
          <CalendarCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              1-Tap Attendance
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Mark class &amp; quiz scores
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer"
        >
          <FileText className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              AI Parent Report
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              WhatsApp update in 1 click
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fees')}
          className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer"
        >
          <IndianRupee className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Fee Reminders
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Direct zero-fee UPI links
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenAddStudent}
          className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer"
        >
          <UserPlus className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Add Student
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              New profile &amp; batch
            </p>
          </div>
        </button>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Pending Fee Reminders */}
        <Card className="lg:col-span-6 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Pending Fee Reminders</CardTitle>
              <CardDescription>Send direct UPI WhatsApp requests</CardDescription>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap cursor-pointer"
            >
              See all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </CardHeader>
          <CardContent className="flex-1 pt-0">
            {dueStudents.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                All active students are marked Paid for this month!
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {dueStudents.slice(0, 5).map((stu) => (
                  <li key={stu.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {stu.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {stu.batch || stu.grade} · Parent: {stu.parentName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-sm font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatCurrency(stu.monthlyFee, currency)}
                      </span>
                      <Button size="sm" variant="outline" onClick={() => onOpenReminder(stu)}>
                        Remind
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Your Batches */}
        <Card className="lg:col-span-6 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Your Batches</CardTitle>
              <CardDescription>Quick jump to students &amp; report cards</CardDescription>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap cursor-pointer"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </CardHeader>
          <CardContent className="flex-1 pt-0">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {batches.map((b) => {
                const members = students.filter((s) => (s.batch || `${s.grade} ${s.subject}`) === b);
                const dueInBatch = members.filter((m) => m.feeStatus !== 'Paid').length;
                return (
                  <li key={b} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {b}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {members.length} student{members.length === 1 ? '' : 's'}
                        {dueInBatch > 0 ? ` · ${dueInBatch} fee due` : ' · All fees paid'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => onNavigate('attendance')}>
                        Attendance
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Test Scores */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Recent Attendance &amp; Test Marks</CardTitle>
            <CardDescription>Latest logged sessions across your batches</CardDescription>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap cursor-pointer"
          >
            Log today
          </button>
        </CardHeader>
        <CardContent className="p-0">
          {recentSessions.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No attendance logged yet. Tap &ldquo;1-Tap Attendance&rdquo; above to mark today&rsquo;s class.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-5 py-2.5">Student</th>
                    <th className="px-5 py-2.5">Status</th>
                    <th className="px-5 py-2.5">Test Score</th>
                    <th className="px-5 py-2.5">Homework</th>
                    <th className="px-5 py-2.5 text-right">Summary Card</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentSessions.map((ses) => {
                    const studentObj = students.find((s) => s.id === ses.studentId);
                    const sum = getStudentSummary(ses.studentId, sessions);
                    return (
                      <tr key={ses.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {ses.date}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <div className="font-medium text-slate-900 dark:text-white">{ses.studentName}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {ses.batch || ses.subject} · {sum.rate}% avg
                          </div>
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap text-xs font-semibold">
                          <span
                            className={
                              ses.attendance === 'Present'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : ses.attendance === 'Late'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-rose-700 dark:text-rose-400'
                            }
                          >
                            {ses.attendance}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {ses.testScore || '—'}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {ses.homeworkStatus || '—'}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          {studentObj && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onOpenReportCard(studentObj)}
                              aria-label={`Printable report card for ${studentObj.name}`}
                            >
                              <Printer className="h-3.5 w-3.5" />
                              PDF Card
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
