import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type {
  ProgressReport,
  SessionLog,
  Student,
  TutorProfile,
} from '../types/tutorflow';
import { FIELD_LIMITS, normalizeFeeStatus } from '../utils/tutorflowMath';
import {
  SEED_REPORTS,
  SEED_SESSIONS,
  SEED_STUDENTS,
} from '../data/seedData';

function clamp(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureTutorProfile(
  uid: string,
  defaults: { displayName: string; email: string; avatarUrl?: string },
): Promise<TutorProfile> {
  const ref = doc(db, 'tutors', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as TutorProfile;
      return {
        ownerId: data.ownerId || uid,
        displayName: data.displayName || defaults.displayName || 'Tutor',
        instituteName: data.instituteName || 'guruLog AI',
        email: data.email || defaults.email,
        phone: data.phone || '',
        upiId: data.upiId || '',
        currency: data.currency === 'USD' ? 'USD' : 'INR',
        avatarUrl: defaults.avatarUrl,
      };
    }
    const profilePayload = {
      ownerId: uid,
      displayName: clamp(defaults.displayName || 'Tutor', FIELD_LIMITS.NAME_MAX) || 'Tutor',
      instituteName: 'guruLog AI',
      email: clamp(defaults.email, FIELD_LIMITS.EMAIL_MAX),
      phone: '',
      upiId: '',
      currency: 'INR' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      ...profilePayload,
      avatarUrl: defaults.avatarUrl,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tutors/${uid}`);
  }
}

export async function updateTutorProfileRecord(
  uid: string,
  updates: Partial<Pick<TutorProfile, 'displayName' | 'instituteName' | 'phone' | 'upiId' | 'currency'>>,
): Promise<void> {
  const path = `tutors/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) payload.displayName = clamp(updates.displayName, FIELD_LIMITS.NAME_MAX);
    if (updates.instituteName !== undefined) payload.instituteName = clamp(updates.instituteName, 120);
    if (updates.phone !== undefined) payload.phone = clamp(updates.phone, FIELD_LIMITS.PHONE_MAX);
    if (updates.upiId !== undefined) payload.upiId = clamp(updates.upiId, FIELD_LIMITS.UPI_MAX);
    if (updates.currency !== undefined) payload.currency = updates.currency;
    await updateDoc(doc(db, 'tutors', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchTutorWorkspaceData(uid: string) {
  const studentsPath = `tutors/${uid}/students`;
  const sessionsPath = `tutors/${uid}/sessions`;
  const reportsPath = `tutors/${uid}/reports`;

  try {
    const [studentsSnap, sessionsSnap, reportsSnap] = await Promise.all([
      getDocs(query(collection(db, studentsPath), where('ownerId', '==', uid), limit(150))),
      getDocs(query(collection(db, sessionsPath), where('ownerId', '==', uid), limit(250))),
      getDocs(query(collection(db, reportsPath), where('ownerId', '==', uid), limit(60))),
    ]);

    const students: Student[] = studentsSnap.docs.map((d) => {
      const data = d.data() as Omit<Student, 'id'>;
      return {
        id: d.id,
        ...data,
        batch: data.batch || `${data.grade} ${data.subject}`.trim(),
        feeStatus: normalizeFeeStatus(data.feeStatus),
      };
    });

    const sessions: SessionLog[] = sessionsSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SessionLog, 'id'>),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const reports: ProgressReport[] = reportsSnap.docs
      .map((d) => {
        const data = d.data() as Omit<ProgressReport, 'id' | 'createdDate'> & {
          createdAt?: { toDate?: () => Date };
        };
        const dateObj = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
        return {
          id: d.id,
          ...data,
          createdDate: dateObj.toISOString().slice(0, 10),
        };
      })
      .sort((a, b) => b.createdDate.localeCompare(a.createdDate));

    return { students, sessions, reports };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `tutors/${uid}`);
  }
}

export async function createStudentRecord(
  uid: string,
  student: Omit<Student, 'id' | 'ownerId'>,
): Promise<Student> {
  const id = makeDocId('stu');
  const path = `tutors/${uid}/students/${id}`;
  const docData = {
    ownerId: uid,
    name: clamp(student.name, FIELD_LIMITS.NAME_MAX),
    grade: clamp(student.grade, FIELD_LIMITS.GRADE_MAX),
    subject: clamp(student.subject, FIELD_LIMITS.SUBJECT_MAX),
    batch: clamp(student.batch || `${student.grade} ${student.subject}`, FIELD_LIMITS.BATCH_MAX),
    parentName: clamp(student.parentName, FIELD_LIMITS.NAME_MAX),
    parentPhone: clamp(student.parentPhone, FIELD_LIMITS.PHONE_MAX),
    parentEmail: clamp(student.parentEmail, FIELD_LIMITS.EMAIL_MAX),
    upiId: clamp(student.upiId, FIELD_LIMITS.UPI_MAX),
    monthlyFee: Math.min(FIELD_LIMITS.FEE_MAX, Math.max(0, Number(student.monthlyFee))),
    feeStatus: normalizeFeeStatus(student.feeStatus),
    feePaidDate: student.feeStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : '',
    status: student.status,
    joinedDate: clamp(student.joinedDate, 20),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'tutors', uid, 'students', id), docData);
    return { id, ...docData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentRecord(
  uid: string,
  studentId: string,
  updates: Pick<
    Student,
    'name' | 'grade' | 'subject' | 'batch' | 'parentName' | 'parentPhone' | 'parentEmail' | 'upiId' | 'monthlyFee' | 'status'
  >,
): Promise<void> {
  const path = `tutors/${uid}/students/${studentId}`;
  try {
    await updateDoc(doc(db, 'tutors', uid, 'students', studentId), {
      name: clamp(updates.name, FIELD_LIMITS.NAME_MAX),
      grade: clamp(updates.grade, FIELD_LIMITS.GRADE_MAX),
      subject: clamp(updates.subject, FIELD_LIMITS.SUBJECT_MAX),
      batch: clamp(updates.batch || `${updates.grade} ${updates.subject}`, FIELD_LIMITS.BATCH_MAX),
      parentName: clamp(updates.parentName, FIELD_LIMITS.NAME_MAX),
      parentPhone: clamp(updates.parentPhone, FIELD_LIMITS.PHONE_MAX),
      parentEmail: clamp(updates.parentEmail, FIELD_LIMITS.EMAIL_MAX),
      upiId: clamp(updates.upiId, FIELD_LIMITS.UPI_MAX),
      monthlyFee: Math.min(FIELD_LIMITS.FEE_MAX, Math.max(0, Number(updates.monthlyFee))),
      status: updates.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStudentFeeStatusRecord(
  uid: string,
  studentId: string,
  feeStatus: 'Paid' | 'Due',
): Promise<string> {
  const path = `tutors/${uid}/students/${studentId}`;
  const feePaidDate = feeStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : '';
  try {
    await updateDoc(doc(db, 'tutors', uid, 'students', studentId), {
      feeStatus,
      feePaidDate,
      updatedAt: serverTimestamp(),
    });
    return feePaidDate;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentRecord(uid: string, studentId: string): Promise<void> {
  const path = `tutors/${uid}/students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'tutors', uid, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBatchSessionsRecord(
  uid: string,
  entries: (Omit<SessionLog, 'id' | 'ownerId'> & { id?: string })[],
): Promise<SessionLog[]> {
  if (entries.length === 0) return [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const prepared = entries.map((entry) => {
    const safeDate = clamp(entry.date, 20) || todayIso;
    const id = entry.id && /^[a-zA-Z0-9_-]{1,128}$/.test(entry.id)
      ? entry.id
      : `ses_${entry.studentId}_${safeDate}`;
    return {
      id,
      ref: doc(db, 'tutors', uid, 'sessions', id),
      studentId: entry.studentId,
      studentName: clamp(entry.studentName, FIELD_LIMITS.NAME_MAX) || 'Student',
      batch: clamp(entry.batch, FIELD_LIMITS.BATCH_MAX),
      subject: clamp(entry.subject, FIELD_LIMITS.SUBJECT_MAX) || 'General',
      date: safeDate,
      attendance: entry.attendance,
      testScore: clamp(entry.testScore, FIELD_LIMITS.TEST_SCORE_MAX),
      homeworkStatus: entry.homeworkStatus === 'Pending' ? 'Pending' as const : 'Completed' as const,
      notes: clamp(entry.notes, FIELD_LIMITS.NOTE_MAX),
    };
  });

  try {
    // Check which session documents already exist so updates never overwrite createdAt
    // or immutable identity fields enforced by Firestore security rules.
    const snaps = await Promise.all(prepared.map((item) => getDoc(item.ref)));
    const batch = writeBatch(db);
    const saved: SessionLog[] = [];

    prepared.forEach((item, index) => {
      const snap = snaps[index];
      if (snap.exists()) {
        batch.update(item.ref, {
          attendance: item.attendance,
          testScore: item.testScore,
          homeworkStatus: item.homeworkStatus,
          notes: item.notes,
        });
      } else {
        batch.set(item.ref, {
          ownerId: uid,
          studentId: item.studentId,
          studentName: item.studentName,
          batch: item.batch,
          subject: item.subject,
          date: item.date,
          attendance: item.attendance,
          testScore: item.testScore,
          homeworkStatus: item.homeworkStatus,
          notes: item.notes,
          createdAt: serverTimestamp(),
        });
      }

      saved.push({
        id: item.id,
        ownerId: uid,
        studentId: item.studentId,
        studentName: item.studentName,
        batch: item.batch,
        subject: item.subject,
        date: item.date,
        attendance: item.attendance,
        testScore: item.testScore,
        homeworkStatus: item.homeworkStatus,
        notes: item.notes,
      });
    });

    await batch.commit();
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tutors/${uid}/sessions`);
  }
}

export async function createReportRecord(
  uid: string,
  report: Omit<ProgressReport, 'id' | 'ownerId' | 'createdDate'>,
): Promise<ProgressReport> {
  const id = makeDocId('rep');
  const path = `tutors/${uid}/reports/${id}`;
  const docData = {
    ownerId: uid,
    studentId: report.studentId,
    studentName: clamp(report.studentName, FIELD_LIMITS.NAME_MAX),
    period: report.period,
    channel: report.channel,
    rawNotes: clamp(report.rawNotes, FIELD_LIMITS.RAW_REPORT_NOTES_MAX),
    generatedMessage: clamp(report.generatedMessage, FIELD_LIMITS.GENERATED_REPORT_MAX),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'tutors', uid, 'reports', id), docData);
    return {
      id,
      ...docData,
      createdDate: new Date().toISOString().slice(0, 10),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Explicit user-triggered sample seeding (<= 10 docs total)
// Commit students first so Firestore exists() rules for sessions & reports pass.
export async function seedSampleWorkspaceInFirestore(uid: string): Promise<void> {
  const studentsBatch = writeBatch(db);
  for (const s of SEED_STUDENTS) {
    studentsBatch.set(doc(db, 'tutors', uid, 'students', s.id), {
      ownerId: uid,
      name: s.name,
      grade: s.grade,
      subject: s.subject,
      batch: s.batch,
      parentName: s.parentName,
      parentPhone: s.parentPhone,
      parentEmail: s.parentEmail || '',
      upiId: s.upiId || '',
      monthlyFee: s.monthlyFee,
      feeStatus: s.feeStatus,
      feePaidDate: s.feePaidDate || '',
      status: s.status,
      joinedDate: s.joinedDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await studentsBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tutors/${uid}/students`);
  }

  const childBatch = writeBatch(db);
  for (const ses of SEED_SESSIONS) {
    childBatch.set(doc(db, 'tutors', uid, 'sessions', ses.id), {
      ownerId: uid,
      studentId: ses.studentId,
      studentName: ses.studentName,
      batch: ses.batch || '',
      subject: ses.subject,
      date: ses.date,
      attendance: ses.attendance,
      testScore: ses.testScore || '',
      homeworkStatus: ses.homeworkStatus || 'Completed',
      notes: ses.notes,
      createdAt: serverTimestamp(),
    });
  }
  if (SEED_REPORTS[0]) {
    const r = SEED_REPORTS[0];
    childBatch.set(doc(db, 'tutors', uid, 'reports', r.id), {
      ownerId: uid,
      studentId: r.studentId,
      studentName: r.studentName,
      period: r.period,
      channel: r.channel,
      rawNotes: r.rawNotes,
      generatedMessage: r.generatedMessage,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await childBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tutors/${uid}/seed`);
  }
}
