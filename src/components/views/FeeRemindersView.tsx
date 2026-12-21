import React, { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquare, Pencil } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import type { Student, TutorProfile } from '../../types/tutorflow';
import { formatCurrency } from '../../utils/tutorflowMath';

interface FeeRemindersViewProps {
  students: Student[];
  profile: TutorProfile;
  onOpenReminder: (student: Student) => void;
  onToggleFeeStatus: (student: Student, nextStatus: 'Paid' | 'Due') => void;
  onOpenUpiSettings: () => void;
}

export function FeeRemindersView({
  students,
  profile,
  onOpenReminder,
  onToggleFeeStatus,
  onOpenUpiSettings,
}: FeeRemindersViewProps) {
  const [filter, setFilter] = useState<'All' | 'Due' | 'Paid'>('All');

  const monthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const rows = useMemo(() => {
    return students
      .filter((s) => filter === 'All' || s.feeStatus === filter)
      .sort((a, b) => (a.feeStatus === b.feeStatus ? a.name.localeCompare(b.name) : a.feeStatus === 'Due' ? -1 : 1));
  }, [students, filter]);

  const paidTotal = students
    .filter((s) => s.feeStatus === 'Paid')
    .reduce((sum, s) => sum + s.monthlyFee, 0);
  const dueTotal = students
    .filter((s) => s.feeStatus !== 'Paid')
    .reduce((sum, s) => sum + s.monthlyFee, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Fee Reminders (Direct UPI)
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Zero-fee monthly reminders for {monthLabel} — parents pay directly to your UPI ID.
          </p>
        </div>
        <Button variant="outline" onClick={onOpenUpiSettings}>
          <Pencil className="h-4 w-4" />
          UPI ID: {profile.upiId || 'Set UPI ID'}
        </Button>
      </div>

      {/* Compact totals + filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800 self-start">
          {(['All', 'Due', 'Paid'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === status
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        <div className="text-sm tabular-nums text-slate-600 dark:text-slate-300">
          Collected:{' '}
          <strong className="font-mono text-emerald-700 dark:text-emerald-400">
            {formatCurrency(paidTotal, profile.currency)}
          </strong>
          {' · '}Due:{' '}
          <strong className="font-mono text-amber-700 dark:text-amber-400">
            {formatCurrency(dueTotal, profile.currency)}
          </strong>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No students match the selected fee filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Student &amp; Parent</th>
                    <th className="px-5 py-3">UPI ID</th>
                    <th className="px-5 py-3 text-right">Monthly Fee</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((stu) => {
                    const isPaid = stu.feeStatus === 'Paid';
                    return (
                      <tr
                        key={stu.id}
                        className={`transition-colors ${
                          !isPaid
                            ? 'bg-amber-50/35 hover:bg-amber-50/60 dark:bg-amber-950/15 dark:hover:bg-amber-950/25'
                            : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-white">{stu.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {stu.parentName} · {stu.parentPhone}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {stu.upiId || profile.upiId || 'Not set'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                          {formatCurrency(stu.monthlyFee, profile.currency)}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap text-xs font-semibold">
                          <span
                            className={
                              isPaid
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {isPaid ? 'Paid' : 'Due'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              variant={isPaid ? 'outline' : 'default'}
                              size="sm"
                              onClick={() => onOpenReminder(stu)}
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              {isPaid ? 'View Receipt Text' : 'Generate Fee Reminder Message'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onToggleFeeStatus(stu, isPaid ? 'Due' : 'Paid')}
                            >
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                              {isPaid ? 'Mark Due' : 'Mark Paid'}
                            </Button>
                          </div>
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
