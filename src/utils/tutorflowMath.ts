import type {
  CurrencyCode,
  SessionLog,
  Student,
} from '../types/tutorflow';

export const FIELD_LIMITS = {
  NAME_MAX: 100,
  GRADE_MAX: 40,
  SUBJECT_MAX: 80,
  BATCH_MAX: 80,
  PHONE_MAX: 32,
  EMAIL_MAX: 160,
  UPI_MAX: 120,
  TEST_SCORE_MAX: 100,
  NOTE_MAX: 600,
  RAW_REPORT_NOTES_MAX: 2000,
  GENERATED_REPORT_MAX: 4000,
  FEE_MAX: 1000000,
} as const;

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(safeAmount);
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function normalizeFeeStatus(status: string | undefined): 'Paid' | 'Due' {
  return status === 'Paid' ? 'Paid' : 'Due';
}

export function getDistinctBatches(students: Student[]): string[] {
  const set = new Set<string>();
  for (const s of students) {
    const label = (s.batch || `${s.grade} ${s.subject}`).trim();
    if (label) set.add(label);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function calculateQuickStats(
  students: Student[],
  sessions: SessionLog[],
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
) {
  const activeStudents = students.filter((s) => s.status === 'Active');
  const pendingFeeCount = activeStudents.filter(
    (s) => normalizeFeeStatus(s.feeStatus) === 'Due',
  ).length;
  const paidFeeCount = activeStudents.filter(
    (s) => normalizeFeeStatus(s.feeStatus) === 'Paid',
  ).length;
  const collectedAmount = activeStudents
    .filter((s) => normalizeFeeStatus(s.feeStatus) === 'Paid')
    .reduce((sum, s) => sum + s.monthlyFee, 0);
  const dueAmount = activeStudents
    .filter((s) => normalizeFeeStatus(s.feeStatus) === 'Due')
    .reduce((sum, s) => sum + s.monthlyFee, 0);

  // Filter sessions in the last 7 days ending on referenceDateIso
  const refMs = Date.parse(`${referenceDateIso}T23:59:59Z`);
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const weekSessions = sessions.filter((s) => {
    const t = Date.parse(`${s.date}T12:00:00Z`);
    return Number.isFinite(t) && Number.isFinite(refMs) && t >= refMs - sevenDaysMs && t <= refMs;
  });
  const pool = weekSessions.length > 0 ? weekSessions : sessions;
  const presentOrLate = pool.filter(
    (s) => s.attendance === 'Present' || s.attendance === 'Late',
  ).length;
  const weeklyAttendancePct =
    pool.length > 0 ? Math.round((presentOrLate / pool.length) * 100) : 0;

  return {
    totalActiveStudents: activeStudents.length,
    weeklyAttendancePct,
    weekSessionCount: pool.length,
    pendingFeeCount,
    paidFeeCount,
    collectedAmount,
    dueAmount,
  };
}

export function getStudentSummary(studentId: string, sessions: SessionLog[]) {
  const logs = sessions
    .filter((s) => s.studentId === studentId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = logs.length;
  const present = logs.filter((s) => s.attendance === 'Present').length;
  const late = logs.filter((s) => s.attendance === 'Late').length;
  const absent = logs.filter((s) => s.attendance === 'Absent').length;
  const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
  const testScores = logs
    .filter((s) => s.testScore && s.testScore.trim().length > 0)
    .map((s) => ({ date: s.date, score: s.testScore!.trim() }));
  const hwCompleted = logs.filter((s) => s.homeworkStatus === 'Completed').length;
  const hwPending = logs.filter((s) => s.homeworkStatus === 'Pending').length;

  return {
    logs,
    total,
    present,
    late,
    absent,
    rate,
    testScores,
    hwCompleted,
    hwPending,
  };
}

export function buildUpiFeeReminderMessage(params: {
  student: Student;
  monthLabel: string;
  tutorUpiId: string;
  tutorName: string;
  instituteName: string;
  currency: CurrencyCode;
}): string {
  const { student, monthLabel, tutorUpiId, tutorName, instituteName, currency } = params;
  const amountText = formatCurrency(student.monthlyFee, currency);
  const effectiveUpi = (student.upiId || tutorUpiId || 'yourname@upi').trim();

  return [
    `Hello ${student.parentName} 🙏`,
    '',
    `Hope you and ${student.name} are doing well! This is a gentle reminder for *${monthLabel}* tuition fees.`,
    '',
    `👤 *Student:* ${student.name} (${student.batch || student.grade})`,
    `💰 *Amount Due:* ${amountText}`,
    `🗓️ *Month:* ${monthLabel}`,
    `📲 *Direct UPI ID:* ${effectiveUpi}`,
    '',
    'You can pay directly via *Google Pay, PhonePe, Paytm, or BHIM* using the UPI ID above — zero extra transaction fees.',
    '',
    'Kindly share a screenshot or reply once completed. Thank you! 😊',
    '',
    `Warm regards,`,
    `${tutorName}`,
    `${instituteName}`,
  ].join('\n');
}

export function buildUpiDeepLink(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  note: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.payeeName.trim().slice(0, 50));
  const am = Math.max(1, Math.round(params.amount));
  const tn = encodeURIComponent(params.note.trim().slice(0, 60));
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function buildWhatsAppShareUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildAbsenceAlertMessage(params: {
  parentName: string;
  studentName: string;
  batchName: string;
  date: string;
  time: string;
}): string {
  const parent = params.parentName.trim() || 'Parent';
  const student = params.studentName.trim() || 'Student';
  const batch = params.batchName.trim() || 'class';
  const dateLabel = params.date.trim() || new Date().toISOString().slice(0, 10);
  const timeLabel = params.time.trim() || 'scheduled time';

  return `Hi ${parent}, ${student} was marked absent for today's ${batch} class on ${dateLabel} at ${timeLabel}. If this was unexpected, please feel free to reach out to us.`;
}

export function validateStudentInput(input: {
  name: string;
  grade: string;
  subject: string;
  parentName: string;
  parentPhone: string;
  monthlyFee: number;
  parentEmail?: string;
}): string | null {
  if (!input.name.trim()) return 'Student name is required.';
  if (input.name.trim().length > FIELD_LIMITS.NAME_MAX) return 'Student name is too long.';
  if (!input.grade.trim()) return 'Grade or subject level is required.';
  if (!input.subject.trim()) return 'Subject is required.';
  if (!input.parentName.trim()) return 'Parent name is required.';
  const phoneDigits = input.parentPhone.replace(/[^\d]/g, '');
  if (phoneDigits.length < 7) return 'Enter a valid WhatsApp phone number (at least 7 digits).';
  if (input.parentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.parentEmail.trim())) {
    return 'Enter a valid parent email address or leave it blank.';
  }
  if (!Number.isFinite(input.monthlyFee) || input.monthlyFee <= 0 || input.monthlyFee > FIELD_LIMITS.FEE_MAX) {
    return 'Monthly fee must be a positive amount.';
  }
  return null;
}

export function getBatchColorIndex(batch: string): number {
  let hash = 0;
  for (let i = 0; i < batch.length; i++) {
    hash = (hash * 31 + batch.charCodeAt(i)) % 1000;
  }
  return hash % 4;
}
