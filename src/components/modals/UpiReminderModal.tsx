import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, CheckCircle2, Smartphone } from 'lucide-react';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Textarea } from '../ui/input';
import {
  buildUpiDeepLink,
  buildUpiFeeReminderMessage,
  buildWhatsAppShareUrl,
  formatCurrency,
} from '../../utils/tutorflowMath';
import type { Student, TutorProfile } from '../../types/tutorflow';

interface UpiReminderModalProps {
  student: Student | null;
  monthLabel: string;
  profile: TutorProfile;
  onClose: () => void;
  onToggleFeeStatus: (student: Student, nextStatus: 'Paid' | 'Due') => void;
}

export function UpiReminderModal({
  student,
  monthLabel,
  profile,
  onClose,
  onToggleFeeStatus,
}: UpiReminderModalProps) {
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (student) {
      setMessage(
        buildUpiFeeReminderMessage({
          student,
          monthLabel,
          tutorUpiId: profile.upiId || 'yourname@upi',
          tutorName: profile.displayName,
          instituteName: profile.instituteName,
          currency: profile.currency,
        }),
      );
      setCopied(false);
    }
  }, [student, monthLabel, profile]);

  if (!student) return null;

  const effectiveUpi = (student.upiId || profile.upiId || '').trim();
  const upiLink = effectiveUpi
    ? buildUpiDeepLink({
        upiId: effectiveUpi,
        payeeName: profile.displayName,
        amount: student.monthlyFee,
        note: `${student.name} ${monthLabel} Fee`,
      })
    : '';
  const whatsappUrl = buildWhatsAppShareUrl(student.parentPhone, message);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      const el = document.createElement('textarea');
      el.value = message;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <Dialog
      open={Boolean(student)}
      onClose={onClose}
      title="Direct UPI Fee Reminder"
      description={`${student.name} · ${monthLabel} · ${formatCurrency(student.monthlyFee, profile.currency)}`}
      maxWidthClassName="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/60">
          <div className="space-y-0.5">
            <span className="text-slate-500 dark:text-slate-400">Direct UPI ID (0% fee)</span>
            <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
              {effectiveUpi || 'Add your UPI ID in profile settings'}
            </p>
          </div>
          {upiLink && (
            <a
              href={upiLink}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/50 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Open UPI App
            </a>
          )}
        </div>

        <Textarea
          aria-label="WhatsApp fee reminder message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="min-h-[240px] bg-slate-50 dark:bg-slate-950 text-sm leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Copy Fee Reminder'}
            </Button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" />
              Open WhatsApp
            </a>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              onToggleFeeStatus(student, student.feeStatus === 'Paid' ? 'Due' : 'Paid');
              onClose();
            }}
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {student.feeStatus === 'Paid' ? 'Mark as Due' : 'Mark as Paid'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
