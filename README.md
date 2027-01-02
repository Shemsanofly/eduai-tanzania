# EduAI Tanzania

An intelligent learning management platform for Tanzanian secondary schools, built for **Question 8** of the Software
Engineering group assignment. Students learn and get study plans, teachers prepare lessons and check everything the AI
suggests, parents follow their children, and school administrators run the school. It works in English and Kiswahili, on a
computer and on a phone.

| Document | What it holds |
|---|---|
| [Group 8.docx](<Group 8.docx>) | The project report |
| [docs/demonstration.md](docs/demonstration.md) | Four scenarios to show, step by step |
| [docs/uml-mapping.md](docs/uml-mapping.md) | Where every element of the nine diagrams is in the code |
| [docs/design.md](docs/design.md) | Architecture, assumptions and decisions |

## What is real and what is simulated

| Part | State |
|---|---|
| Courses, quizzes, grading, progress, risk analysis, study plans, reports, messages, notifications in the app | Real. Everything is stored in PostgreSQL. |
| AI tutor, quiz drafts and lesson plans | **Demonstration mode** by default: a small built-in library of syllabus topics and an equation solver. Every answer is labelled. A connection to the Claude API is written, but it has **not been tested against the live service**, because no key was available. |
| M-Pesa, Airtel Money, Tigo Pesa | **Sandbox.** Payments are simulated and no money moves. A real operator needs its own adapter. |
| SMS | **Sandbox.** The text is stored and marked as not sent. A real operator needs its own adapter. |

## Install

You need **Node.js 22** and **PostgreSQL 16** (or Docker).

**1. Create the settings file.**

```bash
cp .env.example .env
```

The example values work on your own computer. For any other use, replace `JWT_SECRET` and `PAYMENT_CALLBACK_SECRET`; the
command to generate them is in the file.

**2. Start PostgreSQL.** With Docker, this creates both databases:

```bash
docker compose up -d --wait
```

Without Docker, create the user and the databases in your own PostgreSQL. On Linux:

```bash
sudo -u postgres psql -c "CREATE ROLE eduai LOGIN CREATEDB PASSWORD 'eduai_dev'" -c "CREATE DATABASE eduai OWNER eduai" -c "CREATE DATABASE eduai_test OWNER eduai"
```

On Windows or macOS, run the same three statements in pgAdmin or `psql`.

**3. Install the packages, create the tables and load the demonstration data.**

```bash
npm run setup
```

**4. Start the API and the web application**, each in its own terminal.

```bash
npm run dev:api
```

```bash
npm run dev:web
```

Open <http://localhost:5173>.

## Demonstration accounts

The password of every account is `Elimu2026!`.

| Role | Email | Person |
|---|---|---|
| Student | `student@eduai.example` | Asha Juma, Form 2, Mlimani Secondary School |
| Teacher | `teacher@eduai.example` | Grace Mollel, Mathematics and Physics |
| Parent | `parent@eduai.example` | Mariam Juma, linked to Asha and Juma (Kiswahili) |
| School administrator | `admin@eduai.example` | Elias Mwakyusa, school with an active subscription |
| School administrator | `admin2@eduai.example` | Zuhura Hamisi, Bahari Secondary School, **no subscription** |
| Platform operator | `platform@eduai.example` | Manages the participating schools |

Also: `student2` to `student12`, `teacher2`, `teacher3`, `teacher.pending` (waits for approval), `parent2`, `teacher.bahari`
and `student.bahari`. The school join codes are `MLIMANI26` and `BAHARI26`.

## Architecture

```
client/   React, TypeScript, Vite, Tailwind CSS, React Router, Framer Motion, Lucide, Axios, Recharts
   |      REST over HTTP (JSON, JWT)
server/   Node.js, Express, TypeScript, Zod, bcrypt
   |      routes -> controllers -> services -> persistence
   |      Prisma ORM
PostgreSQL
```

The client and the server are separate applications with their own `package.json`. The folders in `server/src/services` are
the packages of the UML overview diagram, and a test fails if one of them uses a package that the diagram does not allow.
Details are in [docs/design.md](docs/design.md).

```
client/src    components, pages, layouts, dashboards, services, hooks, contexts, routes, i18n, assets, tests
server/src    config, controllers, middleware, routes, services, persistence, validators, utils, app.ts, server.ts, jobs.ts
server/prisma schema.prisma (15 tables), migrations, seed.ts
server/tests  tests of the API against a real PostgreSQL database
e2e/          browser tests
docs/         design, UML diagrams, UML mapping, demonstration
```

## Modules

| Module | What it does |
|---|---|
| Accounts | Registration for all roles, approval of teachers, sign-in, profile, password, language |
| Learning | Joining courses, materials, quizzes with automatic marking, written work, practice, history, progress |
| AI engine | Analysis of results, risk level with its reasons, study plans, quiz and lesson-plan drafts, tutor, insights for teachers and administrators |
| Review | A teacher edits, approves or rejects every study plan and every alert before anyone else sees it |
| Courses | Create, edit, close and delete, assignment to teachers, files with checks, quiz editor, publication, marking |
| Monitoring | Parent links, live reports, term reports, PDF and CSV, alerts, feedback, messages |
| Subscription | Plans, payment request, verification, receipt, retry, expiry, renewal, history |
| Administration | People, school profile and codes, activity log, usage statistics, school performance, participating schools |
| Notification | In the app for everyone, simulated SMS for parents and administrators |

## Tests

The API tests use the database in `TEST_DATABASE_URL`, which they empty on every run. They never touch your own data.

```bash
npm test
```

The browser tests start their own API and web application with their own database (`eduai_e2e`, created automatically). They
play all four processes and open every page on a phone-sized screen.

```bash
npm ci --prefix e2e && npx --prefix e2e playwright install chromium
```

```bash
npm run test:e2e
```

## Database commands

| Command (inside `server/`) | Effect |
|---|---|
| `npm run db:migrate` | Applies the migrations. Keeps the data. |
| `npm run db:seed` | Loads the demonstration data. Safe to repeat. |
| `npm run db:migrate:dev` | Creates a new migration after a change to `schema.prisma` |
| `npm run db:reset` | **Deletes all data**, then migrates and seeds again |

## Features that need an outside account

| Feature | What to do |
|---|---|
| Live AI | Set `ANTHROPIC_API_KEY` **and** `AI_MODEL` in `.env`, then restart the API. Model names are listed at <https://platform.claude.com/docs/en/about-claude/models/overview>. Test it before you rely on it. |
| Real mobile money | Get merchant credentials from the operator, implement `MobileMoneyGateway` (`server/src/services/subscription/gateways/gateway.ts`), add it to `gateways/index.ts` and set `PAYMENT_GATEWAY`. |
| Real SMS | Implement `SmsProvider` in `server/src/services/notification/sms.ts` and set `SMS_PROVIDER`. |

## Running it for real

```bash
npm run build
```

Start the API with `NODE_ENV=production npm start --prefix server`. Serve `client/dist` from a web server that forwards `/api`
to the API on the **same address**, over HTTPS: the sign-in cookie is only sent that way. Two settings in `.env` matter here:

- `TRUST_PROXY=1` when that web server sets `X-Forwarded-For`. Without it, everybody shares one rate limit.
- `ALLOW_SANDBOX_PAYMENTS=true` only for a demonstration server. Without a real payment gateway the API refuses to start in
  production, because simulated payments would give paid services away.

## Known limits

- Uploaded files are stored on the disk of the API server, and rate limits are counted in its memory. More than one API
  server would need shared storage for both.
- The time-based jobs run inside the API process.
- There is no password reset by email. A school administrator resets the password of staff, students and parents whose
  children are all in that school. EduAI staff do it for a school's only administrator and for other parents.
