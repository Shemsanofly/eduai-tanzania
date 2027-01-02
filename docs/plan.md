# Implementation plan

Spec: `docs/design.md`. Each stage ends with its tests passing and a commit.

## Global constraints

React + TypeScript + Vite + Tailwind; Express + TypeScript + Zod + JWT + bcrypt; PostgreSQL only, through Prisma and Prisma Migrate.
No feature without a backend check. No hardcoded statistics. Simulations are labelled.

| Stage | Deliverable | Proof |
|---|---|---|
| 1 | Schema, migration, database constraints | `relationships.test.ts`, `storage.test.ts` |
| 2 | Users: register, login, refresh, profile, linking, admin management | `auth.test.ts`, `admin.test.ts` |
| 3 | Courses: courses, materials, uploads, assignments, AI drafts, lesson plans | `course.test.ts`, `uploads.test.ts` |
| 4 | Learning: enrolment, attempts, grading, recommendations, tutor | `learning.test.ts`, `recommendation.test.ts`, `tutor.test.ts` |
| 5 | Monitoring: reports, alerts, messages, notifications | `monitoring.test.ts` |
| 6 | Subscription: gateway, verification, activation, expiry | `subscription.test.ts` |
| 7 | Seed data for four demonstrations | seed runs twice without error |
| 8 | Client: design system, landing, four workspaces | type check, unit tests |
| 9 | End-to-end: the four scenarios, language switch, responsive layouts | `e2e/` |
| 10 | Independent review, fixes, README, UML mapping | clean run from an empty database |

## Failure modes to pin with tests

1. The same payment callback arrives twice, or two arrive together: one activation, one receipt.
2. A student opens a quiz: the answer key must not be in the response.
3. A course is reassigned while the old teacher still has a valid token: access stops at once.
4. A subscription passes its expiry date before the scheduled job runs: premium is already off.
5. A file renamed to `.pdf` that is not a PDF is refused.
