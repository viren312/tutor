import React, { useEffect, useState } from 'react';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Label, Select } from '../ui/input';
import { validateStudentInput } from '../../utils/tutorflowMath';
import type { CurrencyCode, FeeStatus, Student } from '../../types/tutorflow';

interface StudentFormModalProps {
  open: boolean;
  onClose: () => void;
  studentToEdit: Student | null;
  defaultUpiId: string;
  currency: CurrencyCode;
  existingBatches: string[];
  onSave: (data: {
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
  }) => Promise<void> | void;
}

export function StudentFormModal({
  open,
  onClose,
  studentToEdit,
  defaultUpiId,
  currency,
  existingBatches,
  onSave,
}: StudentFormModalProps) {
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('Grade 10');
  const [subject, setSubject] = useState('Mathematics');
  const [batch, setBatch] = useState('Grade 10 Math');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [upiId, setUpiId] = useState(defaultUpiId);
  const [monthlyFee, setMonthlyFee] = useState(currency === 'USD' ? '50' : '3500');
  const [feeStatus, setFeeStatus] = useState<FeeStatus>('Due');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (studentToEdit) {
      setName(studentToEdit.name);
      setGrade(studentToEdit.grade);
      setSubject(studentToEdit.subject);
      setBatch(studentToEdit.batch || `${studentToEdit.grade} ${studentToEdit.subject}`);
      setParentName(studentToEdit.parentName);
      setParentPhone(studentToEdit.parentPhone);
      setParentEmail(studentToEdit.parentEmail || '');
      setUpiId(studentToEdit.upiId || defaultUpiId);
      setMonthlyFee(String(studentToEdit.monthlyFee));
      setFeeStatus(studentToEdit.feeStatus === 'Paid' ? 'Paid' : 'Due');
    } else {
      setName('');
      setGrade('Grade 10');
      setSubject('Mathematics');
      setBatch(existingBatches[0] || 'Grade 10 Math');
      setParentName('');
      setParentPhone('');
      setParentEmail('');
      setUpiId(defaultUpiId);
      setMonthlyFee(currency === 'USD' ? '50' : '3500');
      setFeeStatus('Due');
    }
    setError('');
  }, [open, studentToEdit, defaultUpiId, currency, existingBatches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFee = Number(monthlyFee);
    const err = validateStudentInput({
      name,
      grade,
      subject,
      parentName,
      parentPhone,
      parentEmail: parentEmail.trim() || undefined,
      monthlyFee: numericFee,
    });
    if (err) {
      setError(err);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        grade: grade.trim(),
        subject: subject.trim(),
        batch: (batch.trim() || `${grade.trim()} ${subject.trim()}`),
        parentName: parentName.trim(),
        parentPhone: parentPhone.trim(),
        parentEmail: parentEmail.trim(),
        upiId: upiId.trim(),
        monthlyFee: numericFee,
        feeStatus,
      });
      onClose();
    } catch (saveErr) {
      setError(saveErr instanceof Error ? saveErr.message : 'Unable to save student.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={studentToEdit ? 'Edit Student' : 'Add Student'}
      description="Store student batch details, parent WhatsApp contact, fee amount, and direct UPI info."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sf-name">Student Name</Label>
            <Input
              id="sf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              required
            />
          </div>
          <div>
            <Label htmlFor="sf-batch">Batch Name</Label>
            <Input
              id="sf-batch"
              list="existing-batch-options"
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              placeholder="Grade 10 Math"
              required
            />
            <datalist id="existing-batch-options">
              {existingBatches.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
          <div>
            <Label htmlFor="sf-grade">Grade / Class</Label>
            <Input
              id="sf-grade"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="Grade 10"
              required
            />
          </div>
          <div>
            <Label htmlFor="sf-subject">Subject</Label>
            <Input
              id="sf-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Mathematics"
              required
            />
          </div>
          <div>
            <Label htmlFor="sf-parent">Parent Name</Label>
            <Input
              id="sf-parent"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="Meera Sharma"
              required
            />
          </div>
          <div>
            <Label htmlFor="sf-phone">Parent WhatsApp Number</Label>
            <Input
              id="sf-phone"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              placeholder="+91 98765 43210"
              required
            />
          </div>
          <div>
            <Label htmlFor="sf-fee">Monthly Fee ({currency})</Label>
            <Input
              id="sf-fee"
              type="number"
              min="1"
              step="1"
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              required
            />
          </div>
          {!studentToEdit && (
            <div>
              <Label htmlFor="sf-fee-status">This Month Fee Status</Label>
              <Select
                id="sf-fee-status"
                value={feeStatus}
                onChange={(e) => setFeeStatus(e.target.value as FeeStatus)}
              >
                <option value="Due">Due</option>
                <option value="Paid">Paid</option>
              </Select>
            </div>
          )}
          <div className={studentToEdit ? '' : 'sm:col-span-2'}>
            <Label htmlFor="sf-upi">Tutor Direct UPI ID (GPay / PhonePe / Paytm)</Label>
            <Input
              id="sf-upi"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="yourname@okhdfcbank"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="sf-email">Parent Email (optional)</Label>
            <Input
              id="sf-email"
              type="email"
              value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              placeholder="parent@example.com"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : studentToEdit ? 'Save Changes' : 'Add Student'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
