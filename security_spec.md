# TutorFlow AI Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document under `/tutors/{tutorId}` and its subcollections (`students`, `sessions`, `invoices`, `reports`) is accessible exclusively by the authenticated, email-verified user whose `request.auth.uid == tutorId`.
2. **PII Protection**: Parent emails, phone numbers, and tutor contact details are never exposed to any other signed-in user or anonymous caller.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Relational Integrity**: On create, every `sessions`, `invoices`, and `reports` document must reference a valid existing parent student document under `/tutors/{tutorId}/students/{studentId}` owned by the same tutor.
5. **Terminal Invoice State**: Once an invoice reaches `status: 'Paid'`, it cannot be reverted or modified by client updates.
6. **Strict Schema Enforcement**: Every write rejects unknown shadow fields (`keys().hasAll` + `keys().hasOnly` on create, `affectedKeys().hasOnly` on update) and bounds every string length and numeric range.

## 2. The Dirty Dozen Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get` on `/tutors/userA/students/stu_1` -> `PERMISSION_DENIED`.
2. **Cross-Tenant List**: User B attempts `list` on `/tutors/userA/invoices` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User A with `email_verified: false` creates a student -> `PERMISSION_DENIED`.
4. **Spoofed ownerId**: User A creates a student with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A creates a tutor profile with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: User A writes to `/tutors/userA/students/` with a 200-char or special-character document ID -> `PERMISSION_DENIED`.
7. **Orphaned Session Log**: User A logs a session referencing non-existent `studentId: "ghost_999"` -> `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: User A creates an invoice with client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: User A tries to change a `Paid` invoice back to `Pending` -> `PERMISSION_DENIED`.
10. **Negative Fee Injection**: User A creates a student with `monthlyFee: -500` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: User A updates student `feeStatus` to `"Free"` (invalid enum) -> `PERMISSION_DENIED`.
12. **Oversized Note DoS**: User A creates a progress report with a 50KB `rawNotes` string -> `PERMISSION_DENIED`.
