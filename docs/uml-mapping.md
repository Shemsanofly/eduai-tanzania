# From the UML diagrams to the code

Source: [`docs/uml/EduAI_UML_Diagrams.drawio`](uml/EduAI_UML_Diagrams.drawio), nine diagrams. Paths are inside `server/src`
unless they start with `client/` or `prisma/`. Class names became modules of functions with the same operations, which is the
usual style in Node.js. Stored classes keep their names where they have a table of their own. The others share
one of the 15 tables; the class table below says which, and `docs/design.md` says why.

## 1 and 2. Sequence and communication diagram

Both diagrams hold the same 60 messages. The first number is the sequence diagram, the second the communication diagram.

**Lifelines.** WebMobileApp is `client/`. AuthService, LearningController, CourseController, MonitoringController and
SubscriptionController are in `controllers/`, each with its service. AIEngine is `services/aiengine`, NotificationService is
`services/notification`, MobileMoneyGateway is `services/subscription/gateways`, Database is Prisma with PostgreSQL.

### Process 1: learning and recommendation

| Message | Name | Code |
|---|---|---|
| 1 / 1.1 | login | `client/src/pages/auth.tsx`, `POST /api/auth/login` |
| 2, 3 / 1.2, 1.3 | authenticate, findUser | `usermanagement/auth.service.ts` `authenticate` |
| guard | valid and belongs to a school | `authenticate`; a student cannot exist without a school (CHECK `User_school_required`) |
| 4, 5 / 1.4, 1.5 | submitQuiz, submitAttempt | `client/src/pages/AssignmentPage.tsx`, `learning/attempt.service.ts` `submitAttempt` |
| 6 / 1.6 | autoGrade | `learning/grading.ts` `checkAnswer` |
| 7 / 1.7 | saveResult | `submitAttempt`, model `QuizAttempt`, answers in its column `answers` |
| 8 / 1.8 | analysePerformance | `aiengine/analysis.service.ts` `analysePerformance` |
| 9 / 1.9 | getLearningHistory | `persistence/performance.repository.ts` `getLearningHistory` |
| 10 / 1.10 | predictRisk, buildPathway | `aiengine/risk.ts` `predictRisk`, `aiengine/pathway.ts` `buildPathway` |
| 11 / 1.11 | saveRecommendation(PENDING) | `aiengine/recommendation.repository.ts` `saveRecommendation` |
| 12 / 1.12 | requestReview | event `recommendation.reviewRequested`, `notification/subscribers.ts` |
| 13 / 1.13 | reviewRecommendation(decision) | `learning/recommendation.service.ts` `reviewRecommendation` |
| 14 / 1.14 | updateStatus(PUBLISHED) | the same, transitions `approve` and `publish` |
| 15 / 1.15 | notifyStudent | event `recommendation.published` |
| 16 / 1.16 | updateStatus(REJECTED, reason) | the same, transition `reject`; a reason is required |
| accessDenied | | `middleware/auth.ts` |

### Process 2: course management

| Message | Name | Code |
|---|---|---|
| 17, 18 / 2.1, 2.2 | login, authenticate | as in process 1 |
| 19, 20 / 2.3, 2.4 | openCourse, manageCourse | `course/course.service.ts` `courseDetail`, `manageCourse`, `teachCourse` |
| 21 / 2.5 | checkAssignment(teacherId, courseId) | `persistence/access.repository.ts` `checkAssignment` |
| 22, 23 / 2.6, 2.7 | uploadMaterial, saveMaterial | `middleware/upload.ts`, `course/material.service.ts` `uploadMaterial` |
| 24, 25 / 2.8, 2.9 | requestQuizDraft, generateQuiz | `course/assignment.service.ts` `requestQuizDraft`, `aiengine/generation.service.ts` `generateQuiz` |
| 26 / 2.10 | editAndApprove | `updateAssignment`, `approveAssignment` |
| 27 / 2.11 | publishAssignment(dueDate) | `publishAssignment`; called again later, it moves the due date and tells the students |
| 28, 29 / 2.12, 2.13 | notifyEnrolled, newAssignmentAlert | `publishAssignment` calls `notification.service.ts` `sendPush` |
| accessDenied | | error `COURSE_NOT_ASSIGNED`, HTTP 403 |

### Process 3: parent monitoring

| Message | Name | Code |
|---|---|---|
| 30, 31 / 3.1, 3.2 | readPerformance, detectRisk | `aiengine/analysis.service.ts` `detectRisk`, also every ten minutes from `jobs.ts` |
| 32, 33 / 3.3, 3.4 | saveAlert(PENDING), requestAlertReview | `saveAlert` in the same file, event `alert.reviewRequested` |
| 34 / 3.5 | approveAlert | `monitoring/alert.service.ts` `reviewAlert` |
| 35, 36 / 3.6, 3.7 | sendAlert, SMS/push alert | `notification.service.ts` `sendPush`, `sendSMS` |
| 37, 38 / 3.8, 3.9 | login and selectStudent, viewReport | `client/src/pages/parent.tsx`, `monitoring/report.service.ts` `viewReport` |
| 39 / 3.10 | verifyLink(parentId, studentId) | `persistence/access.repository.ts` `verifyLink` |
| 40 / 3.11 | getReport | `monitoring/report.service.ts` `getReport` |
| 41, 42 / 3.12, 3.13 | writeMessage, sendMessage | `client/src/pages/MessagesPage.tsx`, `POST /api/messages` |
| 43 / 3.14 | saveMessage | `monitoring/message.service.ts` `startThread`, `reply` |
| 44, 45 / 3.15, 3.16 | notifyTeacher, newMessageAlert | `sendPush` |
| accessDenied | | error `NOT_LINKED`, HTTP 403 |

### Process 4: subscription

| Message | Name | Code |
|---|---|---|
| 46 / 4.1 | login and choosePlan | `client/src/pages/SubscriptionPage.tsx` |
| 47, 48 / 4.2, 4.3 | createSubscription, save(PENDING_PAYMENT) | `subscription/subscription.service.ts` `createSubscription` |
| 49 / 4.4 | requestPayment(amount, phone) | `gateways/gateway.ts` `requestPayment` |
| 50, 51 / 4.5, 4.6 | PIN prompt, confirmPIN | the phone panel in `SubscriptionPage.tsx`, `gateways/sandbox.gateway.ts` |
| 52 / 4.7 | paymentCallback(reference, status) | `POST /api/payments/callback`, signature checked, `handleCallback` |
| 53 / 4.8 | verifyTransaction(reference) | `gateway.ts` `verifyTransaction` |
| guard | verified AND amount matches | `subscription.service.ts` |
| 54, 55 / 4.9, 4.10 | savePayment(VERIFIED), activatePremium(expiryDate) | the same, in one transaction |
| 56, 57 / 4.11, 4.12 | sendReceipt, receipt and activation notice | `receipt`, `controllers/documents.ts` `receiptPdf`, `sendPush` |
| 58 to 60 / 4.13 to 4.15 | savePayment(FAILED), sendFailureNotice, retry payment notice | the same service, `retrySubscription` |

## 3. State machine: subscription

`subscription/subscription.machine.ts` has the states and arrows of the diagram. Any other transition is refused with HTTP 409.

| Diagram | Code |
|---|---|
| PendingPayment, entry / request payment | `PENDING_PAYMENT`, `requestPayment` |
| Verifying, do / check reference | `VERIFYING`, `verifyTransaction` |
| Active, entry / enable premium AI | `ACTIVE`; premium is on only while `isPremiumActive` finds an active subscription that has not passed its date |
| PaymentFailed, entry / notify admin | `PAYMENT_FAILED`, `sendPush` and `sendSMS` |
| Expired, entry / disable premium AI | `EXPIRED`, `expireSubscriptions` in `jobs.ts` |
| Cancelled | `CANCELLED` |

## 4. State machine: AI recommendation

`learning/recommendation.machine.ts` has the states and arrows of the diagram.

| Diagram | Code |
|---|---|
| Generated, PendingReview (entry / notify teacher; edit / save changes) | `saveRecommendation`, `editRecommendation` |
| Approved [teacher assigned to course], Published (entry / notify student) | `reviewRecommendation` |
| Completed [all activities done], entry / update profile | `completeActivity` |
| Expired, after(30 days) | `expireRecommendations` in `jobs.ts` |
| Rejected, entry / record reason | `reviewRecommendation`, columns `decision`, `reason`, `reviewedById` and `reviewedAt` |

## 5. Package overview

Each package is a folder in `services/`. `presentation` is `client/`, `routes/` and `controllers/`. `persistence` is
`persistence/` and Prisma. `server/tests/architecture.test.ts` fails when code uses a package that has no arrow in the diagram.

## 6 to 9. Class diagrams

| Class | Attributes in the diagram | Where |
|---|---|---|
| User | userId, fullName, email, passwordHash, language | model `User` (`id` is userId) |
| login(), updateProfile() | | `auth.service.ts` `authenticate`, `profile.service.ts` `updateProfile` |
| Student | regNo, form | model `User`, role `STUDENT`; submitAttempt() is `attempt.service.ts` |
| Teacher | subjects | model `User`, role `TEACHER`; approve(r) is `reviewRecommendation` |
| Parent | phone | model `User`, role `PARENT`; linkStudent(s) is `link.service.ts` `linkStudent`, viewReport(s) is `report.service.ts` |
| SchoolAdmin | position | model `User`, role `SCHOOL_ADMIN`; manageUsers() is `admin.service.ts` |
| School | schoolId, name, region | model `School`; enrol(s) is `registerStudent` or `createUser` |
| Parent *..* Student | | model `ParentStudentLink` |
| School 1..* Student | | `User.schoolId`, required for a student |
| QuizAttempt | attemptId, score, submittedAt | model `QuizAttempt`; autoGrade() is in `submitAttempt` |
| PerformanceRecord | average, riskLevel | model `Enrollment`, columns `average` and `riskLevel`; update(score) is `updatePerformanceRecord` |
| AIEngine | modelVersion | `risk.ts` `MODEL_VERSION`, stored on every record |
| Recommendation | status, content, reason | model `Recommendation`, the pathway in its column `activities` |
| ChatTutor | language | `tutor.service.ts` `ask`, model `Message` with kind `TUTOR` |
| Course | courseId, title, teacherId | model `Course`; isAssignedTo(t) is `checkAssignment` |
| Material | type, fileUrl | model `Material`; download() is `downloadMaterial` |
| Assignment | title, dueDate, published | model `Assignment`; publish() is `publishAssignment` |
| Question | text, answerKey, marks | `Assignment.questions`, a list; check(answer) is `grading.ts` `checkAnswer` |
| LessonPlan | topic, approved | model `Material` with type `LESSON_PLAN`, `approvedAt` is the approval; approve() is `approveLessonPlan` |
| Alert | status, message | model `Alert`; approve() is `reviewAlert` |
| NotificationService | | `sendSMS`, `sendPush`, model `Notification` |
| Subscription | plan, status, expiry | model `Subscription`, plans in `plans.ts`; activate() and expire() are in `subscription.service.ts` |
| Payment | reference, amount, status | model `Payment`; verify() is the verification step in `subscription.service.ts` |

## Adjustments

| Issue in the diagrams | Smallest adjustment | Logic kept |
|---|---|---|
| `learning` and `aiengine` must notify people but have no arrow to `notification`. | They publish events and `notification` listens. | The arrows stay as drawn, and the notifications of the state machine happen. |
| The sequence diagram writes `PENDING`, the state machine `PendingReview`. | One stored value, `PENDING_REVIEW`. | Nothing reaches a student before the review. |
| `PendingPayment` has no way out when the customer never answers. | After 15 minutes it counts as a callback that failed. | The administrator can retry or cancel, as drawn. |
| `presentation` has no arrow to `notification`, but people need their notification history. | One arrow for reading the inbox. | Only services send notifications. |
| `phone` belongs only to Parent, but administrators receive payment messages too. | `phone` is on `User`. | A parent still has a phone number. |
| Question 8 lets administrators manage participating schools, which conflicts with school isolation. | A marker `platformOperator` on the administrator's `User` row. | A school administrator still sees one school only. |
| The diagrams do not show plans, enrolments, feedback, term reports or an audit log. | Extra models `Enrollment`, `Message` and `AuditLog`. Plans are in `plans.ts`, term reports on `User`. | No class or relation of the diagrams was removed. |
| One table for every class would give 34 tables. | Classes that describe the same person, or that are never read without their owner, share a table. There are 15. | Every class keeps its attributes and operations, and the database still checks the relations. |
