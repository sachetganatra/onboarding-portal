# Interact AI Launch Portal

A working prototype for preparing a client launch, sharing that client's intake link, and reviewing the same record from a read-only admin preview.

This is a new standalone app. It does not connect to any existing Interact AI onboarding deployment or database.

## Demo, in short

1. Sign in to Admin and click **New client**.
2. Enter the company, website, main contact, Interact AI owner, intake start, and provisional go-live. Technical contact and approver are optional.
3. **Create client** saves the launch, proposes task dates, and opens that client's page.
4. Copy **Copy client link** and **Share admin preview**.
5. The client link opens that company's intake in a fresh browser, with no admin sign-in. Answers autosave.
6. The preview link shows the same company's answers, tasks, and progress. It cannot open the dashboard or any other client.
7. From Admin, request a correction or assign a task. The client view shows the task, owner, and due date.
8. The technical setup link, reviewer checks, and scope approval all write to the same record.

A second client gets its own record and its own three links.

## Local setup

Requirements: Node 20+, PostgreSQL.

```bash
# Example local database
sudo service postgresql start
psql -c "CREATE USER launch WITH PASSWORD 'launch' SUPERUSER;"
psql -c "CREATE DATABASE launch_portal OWNER launch;"

cp .env.example .env
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000 and sign in at http://localhost:3000/admin/login.

Docker works too:

```bash
docker run -d --name launch-portal-db \
  -e POSTGRES_PASSWORD=launch \
  -e POSTGRES_USER=launch \
  -e POSTGRES_DB=launch_portal \
  -p 5432:5432 postgres:16
```

Use the `DATABASE_URL` from `.env.example` with that container.

`npm run db:seed` creates one fictional client, Marlow & Pine. If the database is empty, Admin also shows **Load sample client**.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection. On Neon or Vercel Postgres, use the **direct** connection string so `prisma migrate deploy` can run during the build. |
| `ADMIN_PASSWORD` | Yes | Shared admin password. There is no password built into the app. If this is unset, sign-in explains that it is not configured. |
| `ADMIN_SESSION_SECRET` | Recommended | HMAC secret for the admin cookie. If unset, the app uses `ADMIN_PASSWORD`. Set a long random value in any shared deployment. |
| `PUBLIC_BASE_URL` | No | Absolute origin used in copied links, such as `https://your-app.vercel.app`. If unset, links use the request host. |

### Default admin password

The local demo password in `.env.example` is:

```text
launch-demo
```

Copy that file to `.env` for local development. Change `ADMIN_PASSWORD` before any shared or production deployment.

## Create a client and copy both links

1. Go to **Admin** and click **New client**.
2. Fill in the company and click **Create client**.
3. On the client page, use **Copy client link** for the intake and **Share admin preview** for the read-only view.
4. **Open client view** checks the intake. **Copy technical setup link** is the handoff for the technical contact.

Each link is an unguessable token for that one client. Client, technical, and preview links work without the admin cookie. The full dashboard stays behind the password.

## Checks

```bash
npm test
npm run typecheck
```

`npm test` covers the shared schedule and validation rules.

With the dev server running and the database seeded:

```bash
npx playwright install chromium
npm run acceptance
```

That script signs in, creates two clients, fills the intake with autosave, opens the client and preview links with no admin cookie, blocks a password-shaped value, requests a correction, completes the technical handoff, and approves scope only after the release checks pass.

## Deploy to Vercel

The repo is set up for Vercel. `vercel.json` builds with:

```bash
prisma generate && prisma migrate deploy && next build
```

1. Create a Postgres database (Neon or Vercel Postgres).
2. In the Vercel project, set `DATABASE_URL` to the direct (non-pooled) connection string so migrations can run at build time.
3. Set `ADMIN_PASSWORD` to a password that is not `launch-demo`.
4. Set `ADMIN_SESSION_SECRET` to a long random string.
5. Set `PUBLIC_BASE_URL` to the deployment origin once you know it, so copied links use that host.
6. Import this repository in Vercel, or run the Vercel CLI from this directory. Do not attach it to an existing onboarding project.
7. After the first successful deploy, load the sample from Admin or run `npm run db:seed` against that `DATABASE_URL`.

This environment did not have a Vercel login, so no preview deployment was created.

## Shared schema

Intake shape, secret blocking, validation, and the business-day schedule live in `src/lib/domain`. A future chat agent can import that module without the UI or the database:

- `src/lib/domain/schema.ts` — Zod schemas and types
- `src/lib/domain/validation.ts` — gating, CTA, booking, Q&A, pending, and release rules
- `src/lib/domain/timeline.ts` — proposed dates, downstream date changes, milestones
- `src/lib/domain/secrets.ts` — blocks passwords, API keys, and recovery codes

## What is real, and what is limited

Real and persisted:

- Client creation, separate tokens, autosave, tasks, corrections, technical handoff, manual checks, and scope / build / ready / live states
- Business-day dates from the intake start and provisional go-live. Weekends are skipped. Public holidays are not.
- A date change keeps the original date and the reason. Downstream milestones move only when that option is left on. The first review stays 30 calendar days after go-live.
- Scope approval stores the approver, the timestamp, and a snapshot. It is blocked while required answers, open corrections, or applicable reviewer checks are unresolved, unless that feature's task is explicitly deferred.
- Ready to launch is separate, and it requires the applicable installation, demo, booking, and lead-delivery checks.
- Saves that look like passwords, API keys, or recovery codes are rejected and not stored.

Limited on purpose:

- No AI chat. The shared schema is the hook for a later agent.
- Avatar and voice choices are labeled samples. Voices play with the browser speech engine when it is available. They are not production voices.
- A recording or source file under 4 MB is stored in Postgres and can be played back. Larger files should be a playable link.
- Reviewer and release checks are manual. A sandbox link being present is not treated as access verified.
- Admin access is one shared password, not individual accounts.
- The admin preview is read-only. It has no path to the dashboard or to another client.
