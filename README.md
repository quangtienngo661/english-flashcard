# Wordmet

An English vocabulary app for Vietnamese learners, organised by CEFR level (A1–C2) and topic. Learners save words into groups,
learn new words with flashcards, review them with short quizzes on an automatic schedule (Leitner boxes), hear UK and US
pronunciations, and practise with non-AI questions and AI-written questions (graded by rules, never by the AI). The content team (`admin`, `editor`) writes, reviews and publishes words and grants plans in
the admin app.

**Live at [wordmet.com](https://wordmet.com)** (Vietnamese UI; English at [wordmet.com/en](https://wordmet.com/en)).

> **Status:** in production since November 2026 (API and worker on a VPS, web and admin on Cloudflare Workers); the web build from
> `main` includes the learner app (`/vi/app`, `/en/app`). What is left before the public pilot: [deploy-checklist.md](docs/deliveries/deploy-checklist.md).
> Sign-in is email and password or Google; payments go through payOS (VietQR), with a fake payOS for local work and tests.
> Per-step status: [CLAUDE.md](CLAUDE.md) and [docs/deliveries/](docs/deliveries/).

## Screenshots

![Wordmet landing page](docs/readme/landing-light-desktop.webp)

| Today (desktop) | Review card, dark mode |
|---|---|
| ![The Today page: the next group to review and the learner's groups](docs/readme/today-light-desktop.webp) | ![A flipped review card in dark mode with UK and US pronunciation, meaning and an example](docs/readme/review-back-dark-desktop.webp) |

| Review on a phone | Today on a phone, dark | Card back | Fill-in-the-blank practice |
|---|---|---|---|
| <img src="docs/readme/review-mobile.gif" width="200" alt="Flipping and rating review cards on a phone"> | <img src="docs/readme/today-dark-mobile.webp" width="200" alt="The Today page on a phone in dark mode"> | <img src="docs/readme/review-back-light-mobile.webp" width="200" alt="The back of a review card on a phone"> | <img src="docs/readme/practice-light-mobile.webp" width="200" alt="A fill-in-the-blank practice question on a phone"> |

The app screens were taken from a local build with the API mocked by the e2e fixtures (`apps/web/e2e/support/mock-api.ts`), so the words
and numbers in them are sample data.

## Frontend quality

| Check | Result | How |
|---|---|---|
| Lighthouse on production, mobile | Performance 98, Accessibility 100, Best Practices 100, SEO 100; LCP 1.1 s, TBT 10 ms, CLS 0 | [PageSpeed Insights report](https://pagespeed.web.dev/analysis/https-wordmet-com-vi/fqomqdhncvq59tc4lcv1kv?form_factor=mobile), `https://wordmet.com/vi`, 4 Dec 2026, Lighthouse 13.6.0 |
| Lighthouse on production, desktop | Performance 100, Accessibility 100, Best Practices 100, SEO 100; LCP 0.3 s, CLS 0 | [Same report, desktop](https://pagespeed.web.dev/analysis/https-wordmet-com-vi/fqomqdhncvq59tc4lcv1kv?form_factor=desktop) |
| Accessibility | No serious or critical axe violations on the public pages (light and dark) and on the screens of each learner journey | `@axe-core/playwright` in the Playwright e2e suite, run on every pull request ([e2e/support/axe.ts](apps/web/e2e/support/axe.ts)) |
| Responsive layout | No horizontal scroll on the learner pages at six sizes, from a 667 × 375 phone on its side to a 1280 × 800 laptop; the top bar's tabs, Thêm từ and search fit from 768 to 1280 px | [e2e/app/viewports.spec.ts](apps/web/e2e/app/viewports.spec.ts); every other e2e test also runs at 390 × 844 |
| JavaScript size | First-load JS of every learner route compared with a baseline; CI fails above the limit | [scripts/compare-bundle-stats.mjs](apps/web/scripts/compare-bundle-stats.mjs), [bundle-baseline.json](apps/web/bundle-baseline.json) |

Run Lighthouse yourself with `pnpm --filter web lighthouse https://wordmet.com` (pages `/vi` and `/vi/privacy`, mobile and desktop).
Lab scores move a few points between runs. There is no field (CrUX) data yet: the site does not have enough visitors.

## What's inside

| Folder | What it is | Stack |
|---|---|---|
| [apps/api](apps/api) | The `/v1` API and the background worker | NestJS, Prisma, PostgreSQL, BullMQ + Redis |
| [apps/web](apps/web) | Landing page and learner app (`/vi/app`, `/en/app`) | Next.js (App Router), next-intl, Cloudflare Workers |
| [apps/admin](apps/admin) | Admin app for `admin` / `editor` | Vite, React |
| [packages/design-tokens](packages/design-tokens) | Shared colours and font (design direction B) | Tailwind v4 `@theme` |

A mobile app (Flutter) will share the same API; it has not been started.

## Architecture at a glance

Full document, with diagrams of each flow and the decisions behind them: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
 Cloudflare Workers                    One VPS (Docker Compose)
 +-------------------------------+     +-----------------------------------------------+
 | apps/web    wordmet.com       |---->| Caddy (TLS)  api.wordmet.com                  |
 | apps/admin  admin.wordmet.com |---->|              admin-api.wordmet.com            |
 +-------------------------------+     |   |                                           |
                                       |   v                                           |
                                       | api (NestJS /v1) ----> PostgreSQL 17          |
                                       |   | enqueue                ^                  |
                                       |   v                        |                  |
                                       | Redis 7.4 <---- worker (same image as api)    |
                                       +----------------------|------------------------+
                                                              v
                     Cloudflare R2: pronunciation files (audio.wordmet.com), database backups

 Outside services: Resend (email), payOS (payments + webhook), OpenAI / Anthropic (AI questions),
 Google (sign-in, text-to-speech), Cloudflare Turnstile (bot check). Each has a fake for local work and tests.
```

- **One API for every client.** The browser calls the API directly: learners at `api.wordmet.com`, staff at `admin-api.wordmet.com` (same
  API; two host names keep the two sign-in cookies apart).
- **Modular monolith.** Twelve modules under `apps/api/src` (identity, content, content-pipeline, learning, practice, entitlements, ai,
  settings, notifications, legal, faq, common), each owning its own tables in `apps/api/prisma/models/<module>.prisma`.
- **In the request vs. in the background.** AI questions, grading and payment webhooks run in the request. CSV import, bulk publish,
  pronunciation files (Google TTS → R2), reminder emails and AI evals go through BullMQ queues handled by the worker.
- **AI is never the grader.** AI writes questions; answers are checked by rules. Learner AI use is counted in units per plan, with a daily
  cap on provider calls.
- **Deploy.** GitHub Actions deploys a commit from `main` to the VPS over SSH. Once the API is ready, the workflow deploys web and admin
  to Cloudflare Workers at the same commit. See the [operations guide](deploy/README.md).

## Prerequisites

- Node `24.11.0` (see [.node-version](.node-version)) and pnpm 11
- Docker Desktop running (Postgres, Redis and Mailpit run in containers)

## Quick start: the whole app in Docker

From the repo root:

```powershell
pnpm install
pnpm bootstrap         # creates .env if missing, builds the images, starts everything, waits until healthy
pnpm bootstrap seed    # sample content + one admin account + one learner on the Pro plan
```

The first `pnpm bootstrap` takes a few minutes (image build, then the API migrates and builds itself when its container starts).
Then open:

| URL | What it is |
|---|---|
| http://localhost:5173 | Admin app |
| http://localhost:3001/vi/app | Learner app |
| http://localhost:3000/v1/health | API `healthcheck` |
| http://localhost:8025 | Mailpit: every email the app sends (e.g. the 6-digit sign-up code) |

The `seed` test accounts are `admin.local@example.com` and `lan.local@example.com`; their fixed password is in
[apps/api/scripts/learner-test-setup.mjs](apps/api/scripts/learner-test-setup.mjs) (local use only). Other commands:
`pnpm bootstrap status`, `pnpm bootstrap logs api`, `pnpm bootstrap down`. Environment variables, port changes and how the script
picks its `.env` file: [docs/deliveries/docker-bootstrap.md](docs/deliveries/docker-bootstrap.md) (in Vietnamese).

AI: with `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` left empty, only fake models are available. To call a real provider, put the keys in
`.env`, then choose a model for each AI operation in the admin app (no operation has a model by default).

## Running each app on the host (for development)

Start only Postgres (port **5434**), Redis (**6380**) and Mailpit in Docker:

```powershell
pnpm install
docker compose up -d
```

**API + worker** (`apps/api`):

```powershell
Set-Location apps/api
Copy-Item .env.example .env
node scripts/gen-secret.mjs     # run once per secret and replace each placeholder in .env
pnpm db:setup                   # migrate + generate the Prisma client
pnpm build
pnpm run:dev                    # API on :3000 and the worker together
```

Keep the `k1:` prefix in front of the JWT secret. `pnpm start` on its own only queues background jobs (CSV import, publish) and
nothing processes them: you need the worker too (`pnpm start:worker`, or `pnpm run:dev` as above). First admin: register through the
API, take the OTP from Mailpit, then run `pnpm admin:grant <email>`.

**Admin** (`apps/admin`): `pnpm dev`, served on http://localhost:5173 with `VITE_API_BASE_URL=http://localhost:3000`.

**Web** (`apps/web`): `pnpm dev` for the landing page. The learner app needs `NEXT_PUBLIC_LEARNER_APP=on`; on Windows use
`pnpm dev:app` (runs in a Linux container on port 3001). Details: [apps/web/README.md](apps/web/README.md).

## Tests

The default commands need no Docker and no running services. Run them inside each app:

| App | Commands | Notes |
|---|---|---|
| api | `pnpm lint`, `pnpm test` | Unit tests (Vitest). The API has no e2e suite. |
| web | `pnpm lint`, `pnpm typecheck`, `pnpm test` | `pnpm test:e2e` (Playwright) builds the Worker; on Windows use `pnpm cf:docker` |
| admin | `pnpm lint`, `pnpm typecheck`, `pnpm test` | `pnpm test:e2e` (mocked API), `pnpm test:e2e:real` (real API, Postgres, Redis, Mailpit) |

End-to-end checks on a fresh database: the `pnpm smoke:*` scripts in `apps/api` (they need the API and worker running; each script's
requirements are at the top of its file in `apps/api/scripts/` and in the matching file under `docs/deliveries/`).

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every pull request: `api` (lint, typecheck, build, unit, schema
drift check), `web`, `admin` and `admin-e2e-real`.

## Documentation

Most project documents are written in Vietnamese.

| To learn | Read |
|---|---|
| Who the product is for and what it does | [PRODUCT.md](PRODUCT.md) |
| How the system is built and deployed (in English) | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Current status and how work is done in this repo | [CLAUDE.md](CLAUDE.md) |
| Design and decisions of each step | [docs/superpowers/specs/](docs/superpowers/specs/), [docs/superpowers/decisions/](docs/superpowers/decisions/) |
| What was built and how to test it by hand | [docs/deliveries/](docs/deliveries/) |
| What must be done before launch | [docs/deliveries/deploy-checklist.md](docs/deliveries/deploy-checklist.md) |
| The original V1 specs (starting skeleton, no longer kept in sync) | [docs/specs/](docs/specs/) |

## Contributing

- Branches: `feat/*`, `fix/*`, `docs/*` from `dev`, with a PR into `dev`. Never open a PR straight into `main`; `dev` → `main` is the QA gate.
- Commits follow Conventional Commits: `type(scope): subject` (e.g. `feat(api): add the lookup endpoint`).
- New code starts only after the design doc and plan for that piece of work are approved.

## Third-party data

Catalog level lists, pronunciations and inflections use third-party datasets documented in this repository (CEFR-J, Octanove C1/C2, English Wiktionary for IPA, and AGID); copyright terms and notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
