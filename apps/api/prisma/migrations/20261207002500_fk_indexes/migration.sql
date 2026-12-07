-- CreateIndex
CREATE INDEX "AttendanceRecord_updatedById_idx" ON "AttendanceRecord"("updatedById");

-- CreateIndex
CREATE INDEX "Device_studentId_idx" ON "Device"("studentId");

-- CreateIndex
CREATE INDEX "Device_teacherId_idx" ON "Device"("teacherId");

-- CreateIndex
CREATE INDEX "Enrollment_subjectId_idx" ON "Enrollment"("subjectId");

-- CreateIndex
CREATE INDEX "IdempotencyKey_teacherId_idx" ON "IdempotencyKey"("teacherId");

-- CreateIndex
CREATE INDEX "LabRecord_updatedById_idx" ON "LabRecord"("updatedById");

-- CreateIndex
CREATE INDEX "Section_parentSectionId_idx" ON "Section"("parentSectionId");

-- CreateIndex
CREATE INDEX "TimetableSlot_subjectId_idx" ON "TimetableSlot"("subjectId");
