# PharmaTrace – Intelligent ADR Investigation System

Clinical decision support for registered pharmacists investigating suspected adverse drug
reactions (ADRs) in patients on several medicines. **Decision support only – pharmacist review required.**

PharmaTrace organises the evidence (timeline, interactions, renal and hepatic function, alternative
explanations, Naranjo and WHO-UMC causality, a transparent suspect ranking) and produces a versioned PDF
report. It never states that a medicine *caused* a reaction, never recommends stopping or changing a medicine,
and a report is only finalised after the pharmacist writes their own assessment, attests and re-enters their password.

**Live demo:** https://pharmatrace-iota.vercel.app. Sign in with `DEMO-0001` / `demo@pharmatrace.test` /
`Demo@1234` (synthetic patients only – do not enter real patient data).

![Dashboard](docs/screenshots/dashboard.png)

## Features

- **Ten-step investigation workflow:** patient registration → medication history → ADR recording → timeline →
  interactions → renal/hepatic function → alternative causes → Naranjo + WHO-UMC → suspect ranking → PDF report.
- **Medication timeline** with the ADR onset, dose changes, lab results and the medicines taken before onset.
- **Drug–drug interactions** quoted verbatim from FDA labels, with severity, timing and relevance to the reaction.
- **Renal and hepatic function:** CKD-EPI 2021 eGFR, Cockcroft–Gault CrCl, KDIGO stage, R ratio and Hy's law.
- **Causality:** Naranjo and WHO-UMC answers pre-filled from the record, each with its basis; the pharmacist
  reviews every answer and confirms the WHO-UMC category.
- **Transparent suspect ranking** with a visible score breakdown, worded as "possible/probable contributor".
- **Versioned PDF reports:** draft → finalised (written assessment, attestation, password re-entry) → amendments.
- **Security and audit:** verified-pharmacist access, per-owner patient records, rate limiting, an append-only
  audit log, and an admin area for verifying pharmacists.
- **Responsive UI:** sidebar on desktop, drawer navigation and stacked cards on phones.

## Screenshots

| Sign in | Patient record |
|---|---|
| ![Sign in](docs/screenshots/login.png) | ![Patient](docs/screenshots/patient.png) |
| **Medication timeline** | **Drug–drug interactions** |
| ![Timeline](docs/screenshots/timeline.png) | ![Interactions](docs/screenshots/interactions.png) |
| **Suspect ranking** | **Finalised PDF report** |
| ![Ranking](docs/screenshots/ranking.png) | ![Report](docs/screenshots/report-page1.png) |

<p>
  <img src="docs/screenshots/mobile-dashboard.png" alt="Dashboard on a phone" width="240">
  <img src="docs/screenshots/mobile-investigation.png" alt="Investigation on a phone" width="240">
  <img src="docs/screenshots/report-final.png" alt="Pharmacist final assessment in the PDF" width="340">
</p>

## Tech stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4 + shadcn/ui ·
Prisma 7 + PostgreSQL (Neon) · Auth.js v5 with argon2 · @react-pdf/renderer · Zod · Vitest · Playwright ·
deployed on Vercel.

## Setup

Requires Node.js 20+ (developed on Node 26), npm 11+ and a PostgreSQL database. A free
[Neon](https://neon.tech) project works: use a separate **dev branch** for local work, never the production
branch (the e2e tests reseed the database).

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # then set DATABASE_URL, DATABASE_URL_UNPOOLED and AUTH_SECRET
npm run setup               # apply migrations + seed demo users and synthetic patients
npm run dev                 # http://localhost:3000
```

npm 11 blocks dependency install scripts until approved. If `npm install` warns about them, run
`npm install-scripts approve prisma @prisma/engines esbuild` and `npm rebuild`.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Pooled Postgres URL used by the app |
| `DATABASE_URL_UNPOOLED` | recommended | Direct Postgres URL used by Prisma migrations (falls back to `DATABASE_URL`) |
| `AUTH_SECRET` | yes | Auth.js signing secret – generate with `npx auth secret` |
| `APP_URL` | yes | Base URL for password-reset links |
| `RESEND_API_KEY`, `EMAIL_FROM` | production | Send password-reset emails through the [Resend](https://resend.com) HTTP API. `EMAIL_FROM` must use a domain verified in Resend. Without them, development logs the link to the server console and production sends nothing (and logs an error). |
| `SEED_ADMIN_PASSWORD` | deployed | Admin password set by the seed. Locally it defaults to `Admin@1234`; any shared or public database must use a strong value |
| `OPENFDA_API_KEY` | no | Optional openFDA key for higher rate limits on the live label check |

No secrets are committed; `.env` is git-ignored.

### Demo login (local)

**Demo account – synthetic data only.** All patients are fictional and identified only by a pseudonymous ID.

| Role | Registration no. | Email | Password |
|---|---|---|---|
| Pharmacist | `DEMO-0001` | `demo@pharmatrace.test` | `Demo@1234` |
| Admin | `ADMIN-0001` | `admin@pharmatrace.test` | `Admin@1234` (local only) |

On a deployed site the admin password is whatever `SEED_ADMIN_PASSWORD` is set to; the deploy refuses the
documented default and replaces it if a database still has it.

Each patient belongs to the pharmacist who registered them; admins see all patients. The seeded patients belong
to the demo pharmacist.

The worked case is **PT-1001**: a 74-year-old on simvastatin 40 mg who starts clarithromycin and develops
myalgia with CK 4850 U/L and a fall in eGFR. Open the patient, choose **Run investigation**, and step through
to the report. PT-1002 to PT-1005 cover warfarin/amiodarone bleeding, hyperkalaemia in CKD, NSAID-related AKI
and a patient with no ADR.

`npm run db:seed` recreates the five seeded patients; `npm run db:reset` rebuilds the whole database.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run typecheck` / `npm run lint` | TypeScript (strict) and ESLint |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`) |
| `npm run test:e2e` | Playwright tests (`e2e/`, reseeds first); run `npx playwright install chromium` once |
| `npm run db:migrate` / `db:seed` / `db:reset` | Prisma migrations and seed |

On Windows, run Vitest from PowerShell or cmd: under Git Bash it fails to load its config.

## Architecture

```
src/
  app/(auth)/             login, register, forgot/reset password
  app/(app)/              authenticated shell (sidebar → drawer on mobile, decision-support banner)
    dashboard/            KPIs and recent cases
    patients/             registration, labs (µmol/L ↔ mg/dL, live eGFR/CrCl), medications, ADRs
    investigations/[id]/  timeline → interactions → organ → alternatives → causality → ranking → report
    admin/                pharmacist verification, audit log (ADMIN only)
  app/api/reports/[reportId]/pdf   PDF download, rendered from the report's frozen snapshot
  components/             UI primitives (ui/), clinical widgets (clinical/), form fields, app shell
  lib/clinical/           pure, tested modules: renal (CKD-EPI 2021, Cockcroft–Gault, KDIGO), liver (R ratio,
                          Hy's law), temporal logic, interactions, alternatives, Naranjo, WHO-UMC, ranking, engine
  lib/knowledge/          KnowledgeProvider interface, DemoKnowledgeProvider (demo/), openFDA label check
  lib/report/             report snapshot builder and @react-pdf/renderer document
  lib/data/               server-only data access and per-user access scope
  lib/auth/, auth.ts, proxy.ts   Auth.js credentials + argon2, DB sessions, rate limiting, route protection
prisma/                   schema, migrations, seed
e2e/                      Playwright end-to-end tests
scripts/                  maintenance scripts (FDA label snapshot fetcher)
```

- **Live evaluation.** `evaluateCase` recomputes everything from the recorded data each time. Only the
  pharmacist's decisions (changed Naranjo answers, WHO-UMC criteria, confirmed category) are stored, and they are
  re-applied on top of the fresh pre-fill. Each change is written to the audit log with the pre-filled and new values.
- **Ranking.** Naranjo total + interaction role + matched risk factors, with fixed published weights (shown on
  the ranking page). Wording is "possible/probable contributor", never "cause". When every candidate has high
  uncertainty or a non-positive Naranjo score, the case is reported as *not ranked*.
- **Reports.** A draft stores a JSON snapshot; the PDF is always rendered from it. Finalising adds the
  attestation to exactly the draft the pharmacist reviewed (it is refused if the case data changed since the draft
  was generated), locks the investigation and removes the DRAFT watermark. An amendment unlocks the
  investigation, and the next draft is a new version; finalised versions never change.
- **Access.** `patientScope()` (src/lib/data/access.ts) limits every patient, investigation and report query to the
  owner's patients (all patients for admins); other records return "not found".
- **Security.** Server-side checks in every page, action and route (`requireVerified` / `apiRequireVerified`);
  generic login errors; DB-backed rate limiting (password re-entry at finalisation has its own counter);
  expired sessions and old attempt rows are purged at each sign-in; Auth.js CSRF protection plus Next.js same-origin checks on server
  actions; append-only audit log (logins, views, edits, overrides, finalisation, exports).

## Deploying (Vercel + Neon)

1. Import the GitHub repository in Vercel.
2. In the project's **Storage** tab add a Neon database; it sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. Add `AUTH_SECRET`, `SEED_ADMIN_PASSWORD`, `APP_URL` (the deployed URL), `RESEND_API_KEY` and `EMAIL_FROM`.
4. Deploy. `npm run vercel-build` applies migrations, seeds the demo users and patients only if the database
   has no users yet, then builds.

## Clinical data limitations

**Read this before using PharmaTrace for anything other than a demonstration.**

- All drug knowledge comes through `KnowledgeProvider`. The only implementation is `DemoKnowledgeProvider`:
  16 medicines, 13 interactions and a few condition-related risk mappings. Every entry quotes a US FDA label
  (DailyMed SPL snapshot in `src/lib/knowledge/demo/labels/`, with set ID and effective date), and
  `evidence.test.ts` checks that each quote appears verbatim in its label. Every entry is `verified: false`:
  none has been reviewed by a clinician or against a current validated reference.
- Anything not in the labels is left out on purpose. Characteristic latencies are mostly absent, so many
  medicines show temporal status *Unknown*. Medicines outside the knowledge base are labelled "Not in KB" and add
  to the uncertainty score. Absence of an interaction or ADR here does **not** mean none exists.
- Interaction severity is a qualitative reading of the label wording (contraindicated / avoid / dose-limit),
  not a validated severity scale.
- Results, the investigation header and every PDF page carry
  **"DEMONSTRATION DATA – verify against a current validated reference"**.
- eGFR uses CKD-EPI 2021 (race-free) from the latest creatinine; CrCl uses Cockcroft–Gault with actual body
  weight. Neither is adjusted for unstable renal function, and an override needs a documented reason.
- Naranjo and WHO-UMC pre-fills are suggestions from the recorded data, with their basis shown; the pharmacist
  must review every answer and confirm the WHO-UMC category.
- **openFDA label check.** For a candidate medicine that is not in the knowledge base, the causality step fetches
  the newest US label from openFDA (api.fda.gov) and quotes sentences in its boxed warning, warnings or adverse
  reactions sections that mention the reaction (synonyms of 5+ characters, whole words). This is display only:
  it is unverified, never used in a pre-fill or score, does not appear in the PDF, and supplies no interactions or
  latencies. "Not mentioned" does not rule a reaction out. Only the drug name is sent to openFDA.
- To use real data, implement `KnowledgeProvider` against a licensed, validated source. The retired RxNav
  interaction API must not be used.

## Known limitations

- Patients cannot be shared or handed over between pharmacists (owner + admins only; no teams).
- The openFDA label check is cached per server process for 24 hours.

## License

[MIT](LICENSE). The licence covers the code only. PharmaTrace is a demonstration, not a medical device: its
knowledge base is unverified, and it must not be used for real clinical decisions without validated drug data
and the appropriate regulatory approval.
