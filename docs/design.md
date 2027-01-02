# EduAI Tanzania: design

Source of truth: Question 8 of the group assignment and `docs/uml/EduAI_UML_Diagrams.drawio` (nine diagrams).

## Intent

A learning platform for Tanzanian secondary schools that makes up for scarce teachers and slow school-to-home
communication. Four roles use it: student, teacher, parent, school administrator. It works in English and Kiswahili.
It must be demonstrable end to end to a lecturer, and the code must be traceable to the submitted diagrams.

## Architecture

```
React SPA (client/)  ->  Express REST API (server/)  ->  services  ->  Prisma  ->  PostgreSQL
```

`client` and `server` are separate applications with their own `package.json`. Inside the server:

| Layer | Folder | Rule |
|---|---|---|
| Routes | `routes/` | URL, authentication, role, validation. No logic. |
| Controllers | `controllers/` | One per UML controller. Translate HTTP to service calls. |
| Services | `services/<uml package>/` | Business rules and state machines. No `req`/`res`. |
| Persistence | `persistence/` | Prisma client and the access-check and history queries named in the sequence diagram. |

The service folders are the packages of the overview diagram: `usermanagement`, `learning`, `course`, `monitoring`,
`subscription`, `aiengine`, `notification`. `tests/architecture.test.ts` reads the imports and fails if a package uses
another one that the diagram does not allow.

## Approaches considered

1. **Layered modular monolith following the UML packages** (chosen). One process to run in a demonstration, boundaries
   enforced by a test.
2. Microservices per package. More moving parts than a school pilot or a classroom demonstration can justify.
3. Feature folders mixing controller, service and queries. Compact, but the diagrams could not be read from the code.

## Decisions the diagrams or the brief leave open

| # | Question | Decision |
|---|---|---|
| 1 | The package diagram gives `learning` and `aiengine` no arrow to `notification`, but the state machine says "entry / notify teacher" and "entry / notify student". | Both publish a domain event (`utils/events.ts`); `notification` subscribes. The dependency arrows stay as drawn and the notification still happens. |
| 2 | The sequence diagram saves a recommendation as `PENDING`; the state machine calls it `PendingReview`. | Stored as `PENDING_REVIEW`. `GENERATED` and `APPROVED` are passed through in the same transaction and recorded in the audit log. |
| 3 | Q8 asks administrators to manage "schools participating in the platform", which conflicts with school-level isolation. | `User.platformOperator` marks EduAI staff. Only they can list or suspend schools, and they see counts, never student records. A school joins by registering itself. |
| 4 | `Assignment 1..* Question`, but the brief has both quizzes and assignments. | One `Assignment` table with a `type`. Objective questions are graded at once; written answers wait for the teacher. |
| 5 | What exactly is premium? | AI tutor, recommendations, risk alerts, quiz and lesson-plan generation, AI insights. Courses, materials, quizzes, grading, reports and messages always work. |
| 6 | A payment still waiting for the PIN has no arrow out of `PendingPayment` except `callbackReceived`. | An unanswered prompt times out after 15 minutes. That is treated as a callback with a failed result, so it ends in `PaymentFailed`, from which the admin can retry or cancel. If the money arrives after all, that counts as a retry that succeeds; if the school no longer needs it, it is recorded and the administrator is told. |
| 7 | Renewal is only drawn from `Expired`. | Kept. Administrators are warned seven days before expiry. |
| 8 | How does a parent prove the link to a child? | Registration number **and** the student's private link code, which the student and the school office can see. |
| 9 | Who may register as a teacher? | Anyone with the school's join code, but the account is `PENDING` until an administrator approves it. |
| 10 | Course has one `teacherId`. | Kept. An administrator can reassign a course; access moves with it immediately. |
| 11 | The overview gives presentation no arrow to `notification`, but people must be able to open their notification history. | One arrow is added: `NotificationController` reads the inbox. It cannot send anything. |
| 12 | Two arrows wait for a date (`after(30 days)`, `dateReached`). What fires them? | `src/jobs.ts` runs every ten minutes. Access is also checked against the date on every request, so premium ends on time even between two runs. |
| 13 | A quiz may allow several attempts. When does the student see the right answers? | After the last attempt or the due date. Until then the result shows which answers were right or wrong, without the key. Practice uses finished work only. |
| 14 | New results can change a study plan while the teacher reads it. | The approval names the version on the teacher's screen. If the plan has changed since, the answer is `PLAN_CHANGED` and the teacher reads the new version first. |

## Database

The database has 15 tables. It started with one table per class, 34 in all, and was then merged. Three rules decided
what went together:

1. **Same person.** `User` holds the details of all four roles. CHECK constraints keep them in order: a student always has a
   school, a registration number, a form and a link code, and only an administrator can be EduAI staff.
2. **A list that is never read without its owner** is a `jsonb` column of that owner: the questions of an assignment, the
   answers of an attempt, the steps of a study plan, the materials a student has opened, the sign-ins and the term reports of
   a person. `persistence/stored-lists.ts` is the only file that knows their types.
3. **Same shape, other purpose** shares a table with a column that says which one it is: a lesson plan is a `Material` with
   the type `LESSON_PLAN`, and `Message.kind` separates parent messages, teacher feedback and the AI tutor.

| Table | Also holds |
|---|---|
| School, ParentStudentLink, Course, Notification, AuditLog | |
| User | Student, Teacher, Parent, SchoolAdmin, sign-in sessions, term reports |
| Enrollment | PerformanceRecord, the materials the student has opened |
| Material | LessonPlan |
| Assignment | Question |
| QuizAttempt | the answers |
| Recommendation, Alert | the steps of the plan, the teacher's decision |
| Message | parent messages, feedback, tutor conversations |
| Subscription | the plan code; prices and names are in `services/subscription/plans.ts` |
| Payment | the PIN prompt of the sandbox |

What this costs, and what is done about it:

- PostgreSQL has no foreign key into a list. Two triggers take its place: an answer must belong to a question of its
  assignment, and questions cannot change once somebody has answered them.
- Forgetting a condition could show a lesson plan to a student or mix two kinds of message. The conditions have one home each
  (`forStudents`, `mine`, `ofConversation`), and `storage.test.ts` tries every route with the wrong kind.
- Private columns now sit in tables that are read everywhere. The Prisma client leaves them out unless a query asks for them
  (`persistence/prisma.ts`).
- Two requests could overwrite each other's change to one list. Each change is either one SQL statement or holds a row lock.
- Leaving a course removes the enrolment, and with it the record of which materials were opened. Results stay.

## State machines

`services/subscription/subscription.machine.ts` and `services/learning/recommendation.machine.ts` hold the transition tables.
Any transition not in the diagram throws `INVALID_TRANSITION` (HTTP 409).

## AI engine

- **Analysis** is a transparent local algorithm (`modelVersion eduai-insight-1.0`), not a language model. Risk is a 0-100
  score: average result 45%, recent trend 20%, missed work 20%, course progress 15%. The reasons are stored and shown to
  the teacher, because a teacher cannot responsibly approve something they cannot see the basis for.
- **Generation** (tutor, quiz drafts, lesson plans) goes through an `AIProvider` interface. With `ANTHROPIC_API_KEY` and
  `AI_MODEL` set it calls the Claude API. Without them it uses the local demonstration provider: a bilingual
  bank of syllabus topics plus a worked-solution solver for simple equations. Every reply carries its provider and the
  interface labels demonstration replies.

## Payments

`MobileMoneyGateway` is an interface. The sandbox implementation keeps the state of its prompt beside the payment (`sandboxState`, `sandboxPaid`), shows a
simulated PIN prompt and sends a signed callback through the same check a real operator would meet. The callback is never trusted: `verifyTransaction` asks the gateway and
premium is activated only if the result is paid **and** the amount equals the expected amount.

## Security

- bcrypt hashes; 15-minute access token held in memory; rotating refresh token in an `HttpOnly`, `SameSite=Strict` cookie, stored hashed. A token that is used a second time ends its whole session.
- Role check on the route, ownership check in the service (`checkAssignment`, `verifyLink`, school id on every query).
- Uploads: allow-list of extensions, content signature check, size limit, random names, served only through an authorised endpoint.
- Zod validation on every body, query and parameter; Helmet; CORS allow-list; rate limits on sign-in, linking and the tutor.
- Audit log for sign-ins, administrative actions and every state transition.

## Interface

The visual style follows https://mma.tanzaniaventureslab.co.tz, adapted to a school: deep blue bands, gold for the main
action, a floating header, soft white panels on light paper. Blue and gold are the colours of the kanga strip. All colours, radii and shadows are tokens in `client/src/index.css`, named by their role.

Palette: navy `#0A1C40` (bands, sidebar), brand blue `#2558C9` (links, focus), accent gold `#F5B82E` (main action on dark), chart blue `#2F6AE0`
(charts and progress), paper `#F8F9FC`, brick `#C2410C` for risk. Pale gold `#FDF3D8` is only for notices, such as demonstration mode or waiting for approval.

Password fields start hidden and have an eye button that shows or hides the password (`PasswordInput`).

Type: Fraunces for page titles and proverbs, Manrope for everything a person reads or works with.

What belongs to EduAI alone is the **kanga**: the East African cloth with a repeated border (*pindo*) and a printed saying
(*jina*). The pindo strip closes the sidebar, the footer and the tutor card. The centre motif, drawn as thin lines, sits on the dark
cards. Proverbs about learning appear with it, and the wave under the landing hero illustrates one of them: *Elimu ni bahari,
haina mwisho* (education is an ocean, it has no end).
