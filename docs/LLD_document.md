# Low-Level Design (LLD)

## Modules
- Admin: teacher-management, student-approval, dashboard
- Teacher: dashboard, appointment-management, message-handler
- Student: dashboard, appointment-booking, teacher-search

## Data Models (Firestore)
- users: { uid, name, email, role, approved, createdAt, lastLogin, profile }
- students: mirrors users for student role
- teachers: mirrors users for teacher role
- appointments: { studentId, teacherId, date, time, purpose, status, createdAt }
- messages: { studentId, teacherId, text, from, createdAt }
- logs: log entries from logger

## Key Flows
- Auth: email/password, role-based redirects, approval check for students
- Booking: student creates appointment (pending), teacher approves/cancels
- Messaging: two-way messages stored in messages collection

## Logging
- Client-side logger batches to Firestore `logs` with session context.


