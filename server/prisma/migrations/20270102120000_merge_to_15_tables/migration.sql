-- Merges 34 tables into 15. What the old tables hold is moved to its new place before they are dropped.
-- Left behind on purpose: open sign-ins, and conversations in which nobody has written anything.
-- Everything happens in one transaction: if any step fails, nothing has changed.

BEGIN;

-- Dates inside JSON are written the way JavaScript writes them. The columns hold UTC.
CREATE FUNCTION pg_temp.iso(t timestamp) RETURNS text LANGUAGE sql AS $$ SELECT to_char(t, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;

CREATE TYPE "MessageKind" AS ENUM ('PARENT_TEACHER', 'FEEDBACK', 'TUTOR');
CREATE TYPE "PlanCode" AS ENUM ('MONTHLY', 'TERM', 'ANNUAL');

-- A value added to an existing type cannot be used in the same transaction, so the type is made again.
CREATE TYPE "MaterialType_new" AS ENUM ('NOTE', 'DOCUMENT', 'VIDEO', 'LINK', 'LESSON_PLAN');
ALTER TABLE "Material" ALTER COLUMN "type" TYPE "MaterialType_new" USING ("type"::text::"MaterialType_new");
DROP TYPE "MaterialType";
ALTER TYPE "MaterialType_new" RENAME TO "MaterialType";

-- ───────────── User: Student, Teacher, Parent, SchoolAdmin, RefreshToken, AcademicReport ─────────────

ALTER TABLE "User"
  ADD COLUMN "sessions" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "regNo" TEXT,
  ADD COLUMN "form" INTEGER,
  ADD COLUMN "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "linkCode" TEXT,
  ADD COLUMN "termReports" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "subjects" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "position" TEXT,
  ADD COLUMN "platformOperator" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User" u SET "regNo" = s."regNo", "form" = s."form", "interests" = s."interests", "linkCode" = s."linkCode"
  FROM "Student" s WHERE s."userId" = u."id";
UPDATE "User" u SET "subjects" = t."subjects" FROM "Teacher" t WHERE t."userId" = u."id";
-- Staff who went back to teaching kept their administrator record. They keep the title, not the operator's rights.
UPDATE "User" u SET "position" = a."position", "platformOperator" = a."platformOperator" AND u."role" = 'SCHOOL_ADMIN'
  FROM "SchoolAdmin" a WHERE a."userId" = u."id";
-- Sessions are not copied: a refresh token now also names its session, which the old ones do not. Everybody signs in once more.
UPDATE "User" u SET "termReports" = r."list" FROM (
  SELECT "studentId", jsonb_agg(jsonb_build_object('id', "id", 'term', "term", 'publishedAt', pg_temp.iso("publishedAt"), 'data', "data") ORDER BY "publishedAt") AS "list"
  FROM "AcademicReport" GROUP BY "studentId"
) r WHERE r."studentId" = u."id";

-- ───────────── Enrollment: PerformanceRecord, MaterialProgress ─────────────

ALTER TABLE "Enrollment"
  ADD COLUMN "average" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "gradedCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "riskLevel" "RiskLevel" NOT NULL DEFAULT 'NOT_ASSESSED',
  ADD COLUMN "riskScore" INTEGER,
  ADD COLUMN "riskFactors" JSONB,
  ADD COLUMN "modelVersion" TEXT,
  ADD COLUMN "assessedAt" TIMESTAMP(3),
  ADD COLUMN "materialProgress" JSONB NOT NULL DEFAULT '{}';

UPDATE "Enrollment" e SET "average" = p."average", "gradedCount" = p."gradedCount", "riskLevel" = p."riskLevel", "riskScore" = p."riskScore",
    "riskFactors" = p."riskFactors", "modelVersion" = p."modelVersion", "assessedAt" = p."assessedAt"
  FROM "PerformanceRecord" p WHERE p."studentId" = e."studentId" AND p."courseId" = e."courseId";
UPDATE "Enrollment" e SET "materialProgress" = m."opened" FROM (
  SELECT p."studentId", m."courseId", jsonb_object_agg(m."id", jsonb_build_object('openedAt', pg_temp.iso(p."openedAt"), 'completedAt', pg_temp.iso(p."completedAt"))) AS "opened"
  FROM "MaterialProgress" p JOIN "Material" m ON m."id" = p."materialId" GROUP BY p."studentId", m."courseId"
) m WHERE m."studentId" = e."studentId" AND m."courseId" = e."courseId";

-- ───────────── Material: LessonPlan ─────────────

ALTER TABLE "Material"
  ADD COLUMN "teacherId" UUID,
  ADD COLUMN "language" "Language",
  ADD COLUMN "content" JSONB,
  ADD COLUMN "source" "ContentSource",
  ADD COLUMN "aiProvider" TEXT,
  ADD COLUMN "approvedAt" TIMESTAMP(3);

INSERT INTO "Material" ("id", "courseId", "type", "title", "topic", "createdAt", "updatedAt", "teacherId", "language", "content", "source", "aiProvider", "approvedAt")
  SELECT "id", "courseId", 'LESSON_PLAN', "topic", "topic", "createdAt", "updatedAt", "teacherId", "language", "content", "source", "aiProvider",
    CASE WHEN "approved" THEN coalesce("approvedAt", "updatedAt") END
  FROM "LessonPlan";

-- ───────────── Assignment: Question ─────────────

ALTER TABLE "Assignment" ADD COLUMN "questions" JSONB NOT NULL DEFAULT '[]';
UPDATE "Assignment" a SET "questions" = q."list" FROM (
  SELECT "assignmentId", jsonb_agg(jsonb_build_object(
    'id', "id", 'position', "position", 'type', "type", 'text', "text", 'options', to_jsonb("options"),
    'answerKey', "answerKey", 'explanation', "explanation", 'topic', "topic", 'marks', "marks") ORDER BY "position") AS "list"
  FROM "Question" GROUP BY "assignmentId"
) q WHERE q."assignmentId" = a."id";

-- ───────────── QuizAttempt: AttemptAnswer ─────────────

ALTER TABLE "QuizAttempt" ADD COLUMN "answers" JSONB NOT NULL DEFAULT '[]';
UPDATE "QuizAttempt" t SET "answers" = a."list" FROM (
  SELECT a."attemptId", jsonb_agg(jsonb_build_object('questionId', a."questionId", 'response', a."response", 'correct', a."correct", 'marksAwarded', a."marksAwarded") ORDER BY q."position") AS "list"
  FROM "AttemptAnswer" a JOIN "Question" q ON q."id" = a."questionId" GROUP BY a."attemptId"
) a WHERE a."attemptId" = t."id";

-- ───────────── Recommendation: RecommendationActivity, TeacherReview. Alert: TeacherReview ─────────────

ALTER TABLE "Recommendation"
  ADD COLUMN "activities" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "decision" "ReviewDecision",
  ADD COLUMN "reviewedById" UUID,
  ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "Alert"
  ADD COLUMN "decision" "ReviewDecision",
  ADD COLUMN "reason" TEXT,
  ADD COLUMN "reviewedById" UUID,
  ADD COLUMN "reviewedAt" TIMESTAMP(3);

UPDATE "Recommendation" r SET "activities" = a."list" FROM (
  SELECT "recommendationId", jsonb_agg(jsonb_build_object(
    'id', "id", 'position', "position", 'kind', "kind", 'topic', "topic", 'materialId', "materialId", 'assignmentId', "assignmentId",
    'completedAt', pg_temp.iso("completedAt")) ORDER BY "position") AS "list"
  FROM "RecommendationActivity" GROUP BY "recommendationId"
) a WHERE a."recommendationId" = r."id";
UPDATE "Recommendation" r SET "decision" = t."decision", "reason" = coalesce(r."reason", t."reason"), "reviewedById" = t."teacherId", "reviewedAt" = t."createdAt"
  FROM (SELECT DISTINCT ON ("recommendationId") * FROM "TeacherReview" WHERE "recommendationId" IS NOT NULL ORDER BY "recommendationId", "createdAt" DESC) t
  WHERE t."recommendationId" = r."id";
UPDATE "Alert" a SET "decision" = t."decision", "reason" = t."reason", "reviewedById" = t."teacherId", "reviewedAt" = t."createdAt"
  FROM (SELECT DISTINCT ON ("alertId") * FROM "TeacherReview" WHERE "alertId" IS NOT NULL ORDER BY "alertId", "createdAt" DESC) t
  WHERE t."alertId" = a."id";

-- ───────────── Message: MessageThread, Feedback, ChatConversation, ChatMessage ─────────────

ALTER TABLE "Message" DROP CONSTRAINT "Message_threadId_fkey";
ALTER TABLE "Message"
  ALTER COLUMN "senderId" DROP NOT NULL,
  ADD COLUMN "kind" "MessageKind",
  ADD COLUMN "conversationId" UUID,
  ADD COLUMN "studentId" UUID,
  ADD COLUMN "parentId" UUID,
  ADD COLUMN "teacherId" UUID,
  ADD COLUMN "courseId" UUID,
  ADD COLUMN "language" "Language",
  ADD COLUMN "aiProvider" TEXT;

UPDATE "Message" m SET "kind" = 'PARENT_TEACHER', "conversationId" = t."id", "studentId" = t."studentId", "parentId" = t."parentId", "teacherId" = t."teacherId"
  FROM "MessageThread" t WHERE t."id" = m."threadId";
-- A conversation is known by its first message. That one takes the old id of the conversation, so links in old notifications still open.
UPDATE "Message" m SET "id" = m."conversationId"
  WHERE m."id" = (SELECT f."id" FROM "Message" f WHERE f."conversationId" = m."conversationId" ORDER BY f."createdAt", f."id" LIMIT 1);
ALTER TABLE "Message" DROP COLUMN "threadId";

INSERT INTO "Message" ("id", "kind", "conversationId", "studentId", "senderId", "body", "language", "aiProvider", "createdAt")
  SELECT CASE WHEN row_number() OVER (PARTITION BY m."conversationId" ORDER BY m."createdAt", m."id") = 1 THEN c."id" ELSE m."id" END,
    'TUTOR', c."id", c."studentId", CASE WHEN m."sender" = 'STUDENT' THEN c."studentId" END, m."content", c."language", m."provider", m."createdAt"
  FROM "ChatMessage" m JOIN "ChatConversation" c ON c."id" = m."conversationId";
INSERT INTO "Message" ("id", "kind", "conversationId", "studentId", "teacherId", "courseId", "senderId", "body", "createdAt")
  SELECT "id", 'FEEDBACK', "id", "studentId", "teacherId", "courseId", "teacherId", "body", "createdAt" FROM "Feedback";

ALTER TABLE "Message"
  ALTER COLUMN "kind" SET NOT NULL,
  ALTER COLUMN "conversationId" SET NOT NULL,
  ALTER COLUMN "studentId" SET NOT NULL;

-- ───────────── Subscription: SubscriptionPlan. Payment: SandboxTransaction ─────────────

ALTER TABLE "Subscription" ADD COLUMN "planCode" "PlanCode";
-- The three plans are now part of the code. A plan somebody added by hand becomes the one nearest in length. Payments keep their own amount and plan name.
UPDATE "Subscription" s SET "planCode" = (CASE
    WHEN p."code" IN ('MONTHLY', 'TERM', 'ANNUAL') THEN p."code"
    WHEN p."durationDays" <= 60 THEN 'MONTHLY' WHEN p."durationDays" <= 200 THEN 'TERM' ELSE 'ANNUAL' END)::"PlanCode"
  FROM "SubscriptionPlan" p WHERE p."id" = s."planId";
ALTER TABLE "Subscription" DROP COLUMN "planId", ALTER COLUMN "planCode" SET NOT NULL;

ALTER TABLE "Payment" ADD COLUMN "sandboxState" "SandboxState", ADD COLUMN "sandboxPaid" INTEGER;
UPDATE "Payment" p SET "sandboxState" = t."state", "sandboxPaid" = t."amountPaid" FROM "SandboxTransaction" t WHERE t."reference" = p."reference";

-- ───────────── The old tables ─────────────

ALTER TABLE "ParentStudentLink" DROP CONSTRAINT "ParentStudentLink_parentId_fkey", DROP CONSTRAINT "ParentStudentLink_studentId_fkey";
ALTER TABLE "Course" DROP CONSTRAINT "Course_teacherId_fkey";
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_studentId_fkey";
ALTER TABLE "QuizAttempt" DROP CONSTRAINT "QuizAttempt_studentId_fkey";
ALTER TABLE "Recommendation" DROP CONSTRAINT "Recommendation_studentId_fkey";
ALTER TABLE "Alert" DROP CONSTRAINT "Alert_studentId_fkey";

DROP TABLE "AttemptAnswer", "Question", "RecommendationActivity", "TeacherReview", "MaterialProgress", "PerformanceRecord", "LessonPlan", "Feedback",
  "ChatMessage", "ChatConversation", "MessageThread", "AcademicReport", "RefreshToken", "SandboxTransaction", "SubscriptionPlan",
  "Student", "Teacher", "Parent", "SchoolAdmin";
DROP TYPE "ActivityKind", "ChatSender", "QuestionType";
DROP FUNCTION enforce_student_user_school();

-- ───────────── Keys and indexes ─────────────

DROP INDEX "Enrollment_courseId_idx";
CREATE INDEX "Enrollment_courseId_riskLevel_idx" ON "Enrollment"("courseId", "riskLevel");
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");
CREATE INDEX "Message_studentId_kind_createdAt_idx" ON "Message"("studentId", "kind", "createdAt");
CREATE INDEX "Message_teacherId_kind_idx" ON "Message"("teacherId", "kind");
CREATE INDEX "Message_parentId_idx" ON "Message"("parentId");
CREATE UNIQUE INDEX "User_linkCode_key" ON "User"("linkCode");
CREATE UNIQUE INDEX "User_schoolId_regNo_key" ON "User"("schoolId", "regNo");
CREATE INDEX "User_sessions_idx" ON "User" USING GIN ("sessions" jsonb_path_ops);

ALTER TABLE "ParentStudentLink" ADD CONSTRAINT "ParentStudentLink_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentStudentLink" ADD CONSTRAINT "ParentStudentLink_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Course" ADD CONSTRAINT "Course_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Material" ADD CONSTRAINT "Material_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ───────────── Rules Prisma cannot express ─────────────
-- One table now holds several kinds of row, so the database checks that each kind has the columns it needs.

ALTER TABLE "User" ADD CONSTRAINT "User_student_details" CHECK ("role" <> 'STUDENT' OR num_nonnulls("regNo", "form", "linkCode") = 3);
ALTER TABLE "User" ADD CONSTRAINT "User_form_range" CHECK ("form" BETWEEN 1 AND 6);
ALTER TABLE "User" ADD CONSTRAINT "User_operator_is_admin" CHECK (NOT "platformOperator" OR "role" = 'SCHOOL_ADMIN');
ALTER TABLE "Material" ADD CONSTRAINT "Material_lesson_plan" CHECK (num_nonnulls("teacherId", "language", "content", "source") = CASE WHEN "type" = 'LESSON_PLAN' THEN 4 ELSE 0 END);
ALTER TABLE "Message" ADD CONSTRAINT "Message_people" CHECK (CASE "kind"
  WHEN 'PARENT_TEACHER' THEN num_nonnulls("parentId", "teacherId", "senderId") = 3 AND "courseId" IS NULL
  WHEN 'FEEDBACK' THEN num_nonnulls("teacherId", "courseId", "senderId") = 3 AND "parentId" IS NULL
  WHEN 'TUTOR' THEN num_nonnulls("parentId", "teacherId", "courseId") = 0 END);
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_review" CHECK (num_nonnulls("decision", "reviewedById", "reviewedAt") IN (0, 3));
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_review" CHECK (num_nonnulls("decision", "reviewedById", "reviewedAt") IN (0, 3));

ALTER TABLE "User" ADD CONSTRAINT "User_lists" CHECK (jsonb_typeof("sessions") = 'array' AND jsonb_typeof("termReports") = 'array');
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_progress" CHECK (jsonb_typeof("materialProgress") = 'object');
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_answers" CHECK (jsonb_typeof("answers") = 'array');
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_activities" CHECK (jsonb_typeof("activities") = 'array');
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_questions" CHECK (jsonb_typeof("questions") = 'array');
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_marks_positive" CHECK (NOT jsonb_path_exists("questions", '$[*] ? (!(@.marks > 0))'));

-- One conversation per parent, teacher and student.
CREATE UNIQUE INDEX "Message_one_conversation" ON "Message" ("parentId", "teacherId", "studentId") WHERE "kind" = 'PARENT_TEACHER' AND "id" = "conversationId";

-- Separate tables used to guarantee the role. Now the triggers look at it, together with the school.
CREATE OR REPLACE FUNCTION enforce_enrollment_school() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE student record;
BEGIN
  SELECT "role", "schoolId" INTO student FROM "User" WHERE "id" = NEW."studentId";
  IF student."role" <> 'STUDENT' THEN
    RAISE EXCEPTION 'only a student can be enrolled' USING ERRCODE = 'check_violation';
  END IF;
  IF student."schoolId" IS DISTINCT FROM (SELECT "schoolId" FROM "Course" WHERE "id" = NEW."courseId") THEN
    RAISE EXCEPTION 'student and course belong to different schools' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER "Enrollment_same_school" ON "Enrollment";
CREATE TRIGGER "Enrollment_same_school" BEFORE INSERT OR UPDATE OF "studentId", "courseId" ON "Enrollment"
  FOR EACH ROW EXECUTE FUNCTION enforce_enrollment_school();

CREATE OR REPLACE FUNCTION enforce_course_teacher_school() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE teacher record;
BEGIN
  SELECT "role", "schoolId" INTO teacher FROM "User" WHERE "id" = NEW."teacherId";
  IF teacher."role" <> 'TEACHER' THEN
    RAISE EXCEPTION 'only a teacher can be given a course' USING ERRCODE = 'check_violation';
  END IF;
  IF teacher."schoolId" IS DISTINCT FROM NEW."schoolId" THEN
    RAISE EXCEPTION 'teacher and course belong to different schools' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER "Course_teacher_same_school" ON "Course";
CREATE TRIGGER "Course_teacher_same_school" BEFORE INSERT OR UPDATE OF "teacherId", "schoolId" ON "Course"
  FOR EACH ROW EXECUTE FUNCTION enforce_course_teacher_school();

CREATE FUNCTION enforce_link_roles() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT "role" FROM "User" WHERE "id" = NEW."parentId") <> 'PARENT' OR (SELECT "role" FROM "User" WHERE "id" = NEW."studentId") <> 'STUDENT' THEN
    RAISE EXCEPTION 'a link joins a parent and a student' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ParentStudentLink_roles" BEFORE INSERT OR UPDATE ON "ParentStudentLink"
  FOR EACH ROW EXECUTE FUNCTION enforce_link_roles();

-- An answer belongs to a question of its own assignment, and questions that have been answered stay as they were.
-- FOR SHARE makes a student who hands in and a teacher who saves new questions wait for each other.
CREATE FUNCTION enforce_known_questions() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE asked jsonb;
BEGIN
  SELECT "questions" INTO asked FROM "Assignment" WHERE "id" = NEW."assignmentId" FOR SHARE;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW."answers") AS a WHERE NOT coalesce(asked @> jsonb_build_array(jsonb_build_object('id', a -> 'questionId')), false)) THEN
    RAISE EXCEPTION 'this answer belongs to no question of the assignment' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "QuizAttempt_known_questions" BEFORE INSERT OR UPDATE OF "answers" ON "QuizAttempt"
  FOR EACH ROW EXECUTE FUNCTION enforce_known_questions();

CREATE FUNCTION keep_answered_questions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."questions" IS DISTINCT FROM OLD."questions" AND EXISTS (SELECT 1 FROM "QuizAttempt" WHERE "assignmentId" = OLD."id") THEN
    RAISE EXCEPTION 'students have already answered these questions' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "Assignment_keep_answered_questions" BEFORE UPDATE OF "questions" ON "Assignment"
  FOR EACH ROW EXECUTE FUNCTION keep_answered_questions();

COMMIT;
