import React, { useMemo, useState } from 'react';
import {
  Pencil,
  Printer,
  Search,
  Trash2,
  UserPlus,
  Database,
} from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import type { CurrencyCode, SessionLog, Student } from '../../types/tutorflow';
import {
  formatCurrency,
  getDistinctBatches,
  getStudentSummary,
} from '../../utils/tutorflowMath';

interface StudentsBatchesViewProps {
  students: Student[];
  sessions: SessionLog[];
  currency: CurrencyCode;
  defaultUpiId: string;
  onOpenAdd: () => void;
  onOpenEdit: (student: Student) => void;
  onOpenReportCard: (student: Student) => void;
  onDelete: (studentId: string) => void;
  onLoadSampleData: () => Promise<void>;
}

export function StudentsBatchesView({
  students,
  sessions,
  currency,
  defaultUpiId,
  onOpenAdd,
  onOpenEdit,
  onOpenReportCard,
  onDelete,
  onLoadSampleData,
}: StudentsBatchesViewProps) {
  const [batchFilter, setBatchFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [seeding, setSeeding] = useState(false);

  const batches = useMemo(() => getDistinctBatches(students), [students]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const stuBatch = s.batch || `${s.grade} ${s.subject}`;
      const matchBatch = batchFilter === 'All' || stuBatch === batchFilter;
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.subject.toLowerCase().includes(q) ||
        stuBatch.toLowerCase().includes(q);
      return matchBatch && matchSearch;
    });
  }, [students, batchFilter, searchQuery]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Students &amp; Batches
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organize learners by batch, parent WhatsApp contact, fee amount, and direct UPI info.
          </p>
        </div>
        <Button size="default" onClick={onOpenAdd}>
          <UserPlus className="h-4 w-4" />
          Add Student
        </Button>
      </div>

      {/* Batch Filter Tabs + Search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setBatchFilter('All')}
            className={`h-9 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              batchFilter === 'All'
                ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            All Batches ({students.length})
          </button>
          {batches.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBatchFilter(b)}
              className={`h-9 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                batchFilter === b
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            aria-label="Search students"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student or parent..."
            className="pl-10"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {students.length === 0 ? 'No students added yet' : 'No matching students'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {students.length === 0
                  ? 'Add a student manually or load sample batches to get started.'
                  : 'Try switching batch filters or clearing your search.'}
              </p>
              {students.length === 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <Button size="sm" onClick={onOpenAdd}>
                    Add Student
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleSeed} disabled={seeding}>
                    <Database className="h-3.5 w-3.5" />
                    {seeding ? 'Loading...' : 'Load Sample Students'}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Student &amp; Batch</th>
                    <th className="px-5 py-3">Parent WhatsApp</th>
                    <th className="px-5 py-3">Attendance</th>
                    <th className="px-5 py-3">Direct UPI</th>
                    <th className="px-5 py-3 text-right">Monthly Fee</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((stu) => {
                    const summary = getStudentSummary(stu.id, sessions);
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-white">{stu.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {stu.batch || `${stu.grade} ${stu.subject}`} · {stu.grade} {stu.subject}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="text-slate-800 dark:text-slate-200">{stu.parentName}</div>
                          <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {stu.parentPhone}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                            {summary.rate}%
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {summary.total} sessions · {summary.testScores.length} tests
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {stu.upiId || defaultUpiId || 'Not set'}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                            {formatCurrency(stu.monthlyFee, currency)}
                          </div>
                          <div
                            className={`text-xs font-medium ${
                              stu.feeStatus === 'Paid'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {stu.feeStatus}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onOpenReportCard(stu)}
                              aria-label={`Print progress card for ${stu.name}`}
                              title="Printable Progress Card"
                            >
                              <Printer className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onOpenEdit(stu)}
                              aria-label={`Edit ${stu.name}`}
                              title="Edit student"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <button
                              type="button"
                              onClick={() => onDelete(stu.id)}
                              aria-label={`Delete ${stu.name}`}
                              title="Delete student"
                              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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
