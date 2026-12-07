-- CreateEnum
CREATE TYPE "SubjectType" AS ENUM ('theory', 'lab', 'project', 'seminar');

-- CreateEnum
CREATE TYPE "SectionType" AS ENUM ('class', 'labBatch');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('Scheduled', 'Held', 'Cancelled', 'Extra', 'Rescheduled');

-- CreateEnum
CREATE TYPE "AttendanceMark" AS ENUM ('Present', 'Absent');

-- CreateEnum
CREATE TYPE "MarksState" AS ENUM ('Draft', 'Submitted', 'Released');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ClassCancelled', 'ClassRescheduled', 'ExtraClass', 'RoomChange', 'LowAttendance', 'GradeReleased');

-- CreateEnum
CREATE TYPE "ActorKind" AS ENUM ('Teacher', 'Admin', 'Seed', 'System');

-- CreateTable
CREATE TABLE "Contact" (
    "id" UUID NOT NULL,
    "regNo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Student" (
    "id" UUID NOT NULL,
    "regNo" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "semester" INTEGER NOT NULL,
    "photoPath" TEXT,
    "authUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teacher" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "authUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Teacher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subject" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SubjectType" NOT NULL,
    "credits" DECIMAL(3,1) NOT NULL,

    CONSTRAINT "Subject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Section" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SectionType" NOT NULL,
    "strength" INTEGER NOT NULL,
    "parentSectionId" UUID,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Enrollment" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "semester" INTEGER NOT NULL,

    CONSTRAINT "Enrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimetableSlot" (
    "id" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "period" INTEGER NOT NULL,
    "periods" INTEGER NOT NULL DEFAULT 1,
    "room" TEXT NOT NULL,
    "teacherId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,

    CONSTRAINT "TimetableSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassSession" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "period" INTEGER NOT NULL,
    "periods" INTEGER NOT NULL DEFAULT 1,
    "room" TEXT NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'Scheduled',
    "slotId" UUID,
    "subjectId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "movedFromSessionId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ClassSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceRecord" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "AttendanceMark" NOT NULL,
    "updatedById" UUID,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabRecord" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "submitted" BOOLEAN NOT NULL,
    "updatedById" UUID,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Marks" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "components" JSONB NOT NULL,
    "total" DECIMAL(5,2),
    "grade" TEXT,
    "state" "MarksState" NOT NULL DEFAULT 'Draft',
    "submittedAt" TIMESTAMPTZ(3),
    "releasedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Marks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SemesterResult" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "credits" DECIMAL(5,1) NOT NULL,
    "creditPoints" DECIMAL(7,2) NOT NULL,
    "sgpa" DECIMAL(4,2) NOT NULL,

    CONSTRAINT "SemesterResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyllabusItem" (
    "id" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "module" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "isExperiment" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL,

    CONSTRAINT "SyllabusItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "studentId" UUID,
    "teacherId" UUID,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3),

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" UUID NOT NULL,
    "studentId" UUID,
    "teacherId" UUID,
    "expoPushToken" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorKind" "ActorKind" NOT NULL,
    "actorTeacherId" UUID,
    "entity" TEXT NOT NULL,
    "entityId" UUID NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyKey" (
    "key" TEXT NOT NULL,
    "teacherId" UUID,
    "requestHash" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Contact_regNo_key" ON "Contact"("regNo");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_email_key" ON "Contact"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Student_regNo_key" ON "Student"("regNo");

-- CreateIndex
CREATE UNIQUE INDEX "Student_authUserId_key" ON "Student"("authUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_email_key" ON "Teacher"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_authUserId_key" ON "Teacher"("authUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Subject_code_key" ON "Subject"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Section_name_key" ON "Section"("name");

-- CreateIndex
CREATE INDEX "Enrollment_sectionId_subjectId_idx" ON "Enrollment"("sectionId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "Enrollment_studentId_subjectId_semester_key" ON "Enrollment"("studentId", "subjectId", "semester");

-- CreateIndex
CREATE INDEX "TimetableSlot_teacherId_idx" ON "TimetableSlot"("teacherId");

-- CreateIndex
CREATE INDEX "TimetableSlot_sectionId_idx" ON "TimetableSlot"("sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassSession_movedFromSessionId_key" ON "ClassSession"("movedFromSessionId");

-- CreateIndex
CREATE INDEX "ClassSession_sectionId_date_idx" ON "ClassSession"("sectionId", "date");

-- CreateIndex
CREATE INDEX "ClassSession_teacherId_date_idx" ON "ClassSession"("teacherId", "date");

-- CreateIndex
CREATE INDEX "ClassSession_subjectId_sectionId_idx" ON "ClassSession"("subjectId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassSession_slotId_date_key" ON "ClassSession"("slotId", "date");

-- CreateIndex
CREATE INDEX "AttendanceRecord_studentId_idx" ON "AttendanceRecord"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceRecord_sessionId_studentId_key" ON "AttendanceRecord"("sessionId", "studentId");

-- CreateIndex
CREATE INDEX "LabRecord_studentId_idx" ON "LabRecord"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "LabRecord_sessionId_studentId_key" ON "LabRecord"("sessionId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Marks_enrollmentId_key" ON "Marks"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "SemesterResult_studentId_semester_key" ON "SemesterResult"("studentId", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "SyllabusItem_subjectId_order_key" ON "SyllabusItem"("subjectId", "order");

-- CreateIndex
CREATE INDEX "Notification_studentId_createdAt_idx" ON "Notification"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_teacherId_createdAt_idx" ON "Notification"("teacherId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Device_expoPushToken_key" ON "Device"("expoPushToken");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_actorTeacherId_createdAt_idx" ON "AuditLog"("actorTeacherId", "createdAt");

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_regNo_fkey" FOREIGN KEY ("regNo") REFERENCES "Contact"("regNo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Section" ADD CONSTRAINT "Section_parentSectionId_fkey" FOREIGN KEY ("parentSectionId") REFERENCES "Section"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSession" ADD CONSTRAINT "ClassSession_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "TimetableSlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSession" ADD CONSTRAINT "ClassSession_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSession" ADD CONSTRAINT "ClassSession_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSession" ADD CONSTRAINT "ClassSession_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSession" ADD CONSTRAINT "ClassSession_movedFromSessionId_fkey" FOREIGN KEY ("movedFromSessionId") REFERENCES "ClassSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Teacher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabRecord" ADD CONSTRAINT "LabRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabRecord" ADD CONSTRAINT "LabRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabRecord" ADD CONSTRAINT "LabRecord_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Teacher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Marks" ADD CONSTRAINT "Marks_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SemesterResult" ADD CONSTRAINT "SemesterResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyllabusItem" ADD CONSTRAINT "SyllabusItem_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorTeacherId_fkey" FOREIGN KEY ("actorTeacherId") REFERENCES "Teacher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdempotencyKey" ADD CONSTRAINT "IdempotencyKey_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ===================================================================
-- Hand-written below this line (Prisma cannot express these).
-- ===================================================================

-- Check constraints
ALTER TABLE "Contact"  ADD CONSTRAINT "Contact_email_lower"  CHECK (email = lower(email));
ALTER TABLE "Teacher"  ADD CONSTRAINT "Teacher_email_lower"  CHECK (email = lower(email));
ALTER TABLE "Student"  ADD CONSTRAINT "Student_semester_range" CHECK (semester BETWEEN 1 AND 8);
ALTER TABLE "Subject"  ADD CONSTRAINT "Subject_credits_positive" CHECK (credits > 0);
ALTER TABLE "Section"  ADD CONSTRAINT "Section_strength_positive" CHECK (strength > 0);
ALTER TABLE "Section"  ADD CONSTRAINT "Section_batch_has_parent"
  CHECK ((type = 'labBatch') = ("parentSectionId" IS NOT NULL));
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_semester_range" CHECK (semester BETWEEN 1 AND 8);
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_weekday_range" CHECK (weekday BETWEEN 1 AND 7);
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_period_range"  CHECK (period >= 1 AND periods >= 1);
ALTER TABLE "ClassSession"  ADD CONSTRAINT "ClassSession_period_range"   CHECK (period >= 1 AND periods >= 1);
ALTER TABLE "ClassSession"  ADD CONSTRAINT "ClassSession_not_moved_from_itself"
  CHECK ("movedFromSessionId" IS NULL OR "movedFromSessionId" <> id);
ALTER TABLE "Marks" ADD CONSTRAINT "Marks_grade_valid"
  CHECK (grade IS NULL OR grade IN ('O', 'A+', 'A', 'B+', 'B', 'C', 'F', 'Ab'));
ALTER TABLE "Marks" ADD CONSTRAINT "Marks_total_range" CHECK (total IS NULL OR total BETWEEN 0 AND 100);
ALTER TABLE "SemesterResult" ADD CONSTRAINT "SemesterResult_semester_range" CHECK (semester BETWEEN 1 AND 8);
ALTER TABLE "SemesterResult" ADD CONSTRAINT "SemesterResult_values"
  CHECK (credits > 0 AND "creditPoints" >= 0 AND sgpa BETWEEN 0 AND 10);
ALTER TABLE "SyllabusItem" ADD CONSTRAINT "SyllabusItem_module_positive" CHECK (module >= 1);
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_one_recipient"
  CHECK (num_nonnulls("studentId", "teacherId") = 1);
ALTER TABLE "Device" ADD CONSTRAINT "Device_one_owner"
  CHECK (num_nonnulls("studentId", "teacherId") = 1);

-- Row level security on every table, with no policies: the Supabase Data API
-- (anon / authenticated roles) can read or write nothing. The API connects as the
-- owner, which RLS does not restrict. Rules 4 and 9 in CLAUDE.md.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'Contact', 'Student', 'Teacher', 'Subject', 'Section', 'Enrollment', 'TimetableSlot',
    'ClassSession', 'AttendanceRecord', 'LabRecord', 'Marks', 'SemesterResult',
    'SyllabusItem', 'Notification', 'Device', 'AuditLog', 'IdempotencyKey',
    '_prisma_migrations'
  ] LOOP
    -- _prisma_migrations is missing in Prisma's temporary shadow database.
    CONTINUE WHEN to_regclass(format('public.%I', t)) IS NULL;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;
