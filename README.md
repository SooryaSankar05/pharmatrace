# PharmaTrace – Intelligent ADR Investigation System

Clinical decision support for registered pharmacists investigating suspected adverse drug
reactions (ADRs) in polypharmacy. **Decision support only – pharmacist review required.**

> Work in progress. Full README (architecture, demo login, clinical data limitations) lands in Phase 7.

## Setup

Requires Node.js 20+ (developed on Node 26) and npm 11+.

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # then set AUTH_SECRET
npm run setup               # apply migrations + seed
npm run dev                 # http://localhost:3000
```

npm 11 blocks dependency install scripts until approved. If `npm install` warns about them, run
`npm install-scripts approve prisma @prisma/engines esbuild` and `npm rebuild`.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm test` | Vitest unit tests (`lib/**/*.test.ts`) |
| `npm run test:e2e` | Playwright tests (`e2e/`); run `npx playwright install chromium` once |
| `npm run db:migrate` / `db:seed` / `db:reset` | Prisma migrations and seed |

## Stack

Next.js 16 (App Router) · TypeScript strict · Tailwind 4 + shadcn/ui (Radix) · Prisma 7
(SQLite via `@prisma/adapter-better-sqlite3`) · Auth.js v5 · Zod · react-hook-form · Recharts ·
@react-pdf/renderer · Vitest · Playwright.

## Switching to PostgreSQL

1. In `prisma/schema.prisma` set `provider = "postgresql"`.
2. `npm install @prisma/adapter-pg` and use `PrismaPg` in place of `PrismaBetterSqlite3` in `lib/db.ts`.
3. Point `DATABASE_URL` at Postgres, delete `prisma/migrations`, run `npx prisma migrate dev --name init`.
