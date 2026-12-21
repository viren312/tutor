export type NavPage =
  | 'dashboard'
  | 'students'
  | 'attendance'
  | 'reports'
  | 'fees';

export type FeeStatus = 'Paid' | 'Due';
export type StudentStatus = 'Active' | 'Paused';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type HomeworkStatus = 'Completed' | 'Pending';
export type ReportPeriod = 'Weekly' | 'Monthly';
export type ReportChannel = 'WhatsApp' | 'Email';
export type CurrencyCode = 'INR' | 'USD';

export interface TutorProfile {
  ownerId: string;
  displayName: string;
  instituteName: string;
  email: string;
  phone?: string;
  upiId?: string;
  currency: CurrencyCode;
  avatarUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  ownerId: string;
  name: string;
  grade: string;
  subject: string;
  batch: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  upiId?: string;
  monthlyFee: number;
  feeStatus: FeeStatus;
  feePaidDate?: string;
  status: StudentStatus;
  joinedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SessionLog {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  batch?: string;
  subject: string;
  date: string;
  attendance: AttendanceStatus;
  testScore?: string;
  homeworkStatus?: HomeworkStatus;
  notes: string;
  createdAt?: unknown;
}

export interface ProgressReport {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  period: ReportPeriod;
  channel: ReportChannel;
  rawNotes: string;
  generatedMessage: string;
  createdDate: string;
  createdAt?: unknown;
}
