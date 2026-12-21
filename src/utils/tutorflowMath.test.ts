import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAbsenceAlertMessage,
  buildUpiDeepLink,
  buildUpiFeeReminderMessage,
  buildWhatsAppShareUrl,
  calculateQuickStats,
  formatCurrency,
  getDistinctBatches,
  getStudentSummary,
  normalizeFeeStatus,
  validateStudentInput,
} from './tutorflowMath';
import type { SessionLog, Student } from '../types/tutorflow';

const sampleStudents: Student[] = [
  {
    id: 'stu_1',
    ownerId: 'tutor_1',
    name: 'Aarav Sharma',
    grade: 'Grade 10',
    subject: 'Mathematics',
    batch: 'Grade 10 Math',
    parentName: 'Meera Sharma',
    parentPhone: '+91 98765 43210',
    upiId: 'hannah.tutor@okhdfcbank',
    monthlyFee: 3500,
    feeStatus: 'Paid',
    status: 'Active',
    joinedDate: '2026-08-01',
  },
  {
    id: 'stu_2',
    ownerId: 'tutor_1',
    name: 'Diya Nair',
    grade: 'Grade 10',
    subject: 'Science',
    batch: 'Science Batch A',
    parentName: 'Rajesh Nair',
    parentPhone: '+91 98111 22334',
    monthlyFee: 4000,
    feeStatus: 'Due',
    status: 'Active',
    joinedDate: '2026-08-05',
  },
  {
    id: 'stu_3',
    ownerId: 'tutor_1',
    name: 'Kabir Mehta',
    grade: 'Grade 10',
    subject: 'Mathematics',
    batch: 'Grade 10 Math',
    parentName: 'Neha Mehta',
    parentPhone: '+91 98201 77432',
    monthlyFee: 3500,
    feeStatus: 'Due',
    status: 'Active',
    joinedDate: '2026-08-10',
  },
];

const sampleSessions: SessionLog[] = [
  {
    id: 'ses_1',
    ownerId: 'tutor_1',
    studentId: 'stu_1',
    studentName: 'Aarav Sharma',
    batch: 'Grade 10 Math',
    subject: 'Mathematics',
    date: '2026-12-20',
    attendance: 'Present',
    testScore: 'Math Quiz #2: 9/10',
    homeworkStatus: 'Completed',
    notes: 'Solved quadratic equations cleanly.',
  },
  {
    id: 'ses_2',
    ownerId: 'tutor_1',
    studentId: 'stu_1',
    studentName: 'Aarav Sharma',
    batch: 'Grade 10 Math',
    subject: 'Mathematics',
    date: '2026-12-18',
    attendance: 'Late',
    testScore: 'Algebra Drill: 18/20',
    homeworkStatus: 'Pending',
    notes: 'Needs extra geometry practice.',
  },
  {
    id: 'ses_3',
    ownerId: 'tutor_1',
    studentId: 'stu_2',
    studentName: 'Diya Nair',
    batch: 'Science Batch A',
    subject: 'Science',
    date: '2026-12-19',
    attendance: 'Absent',
    homeworkStatus: 'Pending',
    notes: 'Family function.',
  },
];

test('calculateQuickStats computes active students, weekly attendance, and pending reminders', () => {
  const stats = calculateQuickStats(sampleStudents, sampleSessions, '2026-12-20');
  assert.equal(stats.totalActiveStudents, 3);
  assert.equal(stats.weeklyAttendancePct, 67);
  assert.equal(stats.pendingFeeCount, 2);
  assert.equal(stats.paidFeeCount, 1);
  assert.equal(stats.collectedAmount, 3500);
  assert.equal(stats.dueAmount, 7500);
});

test('getDistinctBatches returns sorted unique batch labels', () => {
  assert.deepEqual(getDistinctBatches(sampleStudents), ['Grade 10 Math', 'Science Batch A']);
});

test('getStudentSummary aggregates attendance, test scores, and homework counts', () => {
  const summary = getStudentSummary('stu_1', sampleSessions);
  assert.equal(summary.total, 2);
  assert.equal(summary.present, 1);
  assert.equal(summary.late, 1);
  assert.equal(summary.absent, 0);
  assert.equal(summary.rate, 100);
  assert.equal(summary.testScores.length, 2);
  assert.equal(summary.testScores[0].score, 'Math Quiz #2: 9/10');
  assert.equal(summary.hwCompleted, 1);
  assert.equal(summary.hwPending, 1);
});

test('buildUpiFeeReminderMessage includes amount, month, UPI ID, and GPay/PhonePe/Paytm/BHIM', () => {
  const msg = buildUpiFeeReminderMessage({
    student: sampleStudents[1],
    monthLabel: 'December 2026',
    tutorUpiId: 'tutorflow@ybl',
    tutorName: 'Hannah Brooks',
    instituteName: 'Greenleaf Scholars',
    currency: 'INR',
  });
  assert.match(msg, /Rajesh Nair/);
  assert.match(msg, /Diya Nair/);
  assert.match(msg, /₹4,000/);
  assert.match(msg, /December 2026/);
  assert.match(msg, /tutorflow@ybl/);
  assert.match(msg, /Google Pay, PhonePe, Paytm, or BHIM/);
});

test('buildUpiDeepLink constructs valid upi://pay URL', () => {
  const link = buildUpiDeepLink({
    upiId: 'tutorflow@ybl',
    payeeName: 'Hannah Brooks',
    amount: 4000,
    note: 'Diya Nair December Fee',
  });
  assert.ok(link.startsWith('upi://pay?pa=tutorflow%40ybl'));
  assert.match(link, /am=4000/);
  assert.match(link, /cu=INR/);
});

test('normalizeFeeStatus maps legacy Pending/Overdue to Due', () => {
  assert.equal(normalizeFeeStatus('Paid'), 'Paid');
  assert.equal(normalizeFeeStatus('Pending'), 'Due');
  assert.equal(normalizeFeeStatus('Overdue'), 'Due');
  assert.equal(normalizeFeeStatus('Due'), 'Due');
});

test('validateStudentInput validates required fields and positive monthly fee', () => {
  assert.equal(
    validateStudentInput({
      name: 'Riya',
      grade: 'Grade 9',
      subject: 'Math',
      parentName: 'Priya',
      parentPhone: '+91 98765 43210',
      monthlyFee: 3000,
    }),
    null,
  );
  assert.match(
    validateStudentInput({
      name: 'Riya',
      grade: 'Grade 9',
      subject: 'Math',
      parentName: 'Priya',
      parentPhone: '123',
      monthlyFee: 3000,
    }) || '',
    /phone/i,
  );
});

test('buildWhatsAppShareUrl strips formatting and encodes message', () => {
  assert.equal(
    buildWhatsAppShareUrl('+91 98765 43210', 'Hi parent!'),
    'https://wa.me/919876543210?text=Hi%20parent!',
  );
});

test('formatCurrency formats INR and USD properly', () => {
  assert.equal(formatCurrency(4000, 'INR'), '₹4,000');
  assert.equal(formatCurrency(45, 'USD'), '$45');
});

test('buildAbsenceAlertMessage drafts polite absence message with parent, student, batch, date, and time', () => {
  const msg = buildAbsenceAlertMessage({
    parentName: 'Meera Sharma',
    studentName: 'Aarav Sharma',
    batchName: 'Grade 10 Math',
    date: '2026-12-20',
    time: '4:30 PM',
  });
  assert.equal(
    msg,
    "Hi Meera Sharma, Aarav Sharma was marked absent for today's Grade 10 Math class on 2026-12-20 at 4:30 PM. If this was unexpected, please feel free to reach out to us.",
  );
});
