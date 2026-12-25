# AVAC-AI

Lead Generation Automation Software

Shared project between two collaborators.

## What this is

An AI receptionist for small businesses. It answers calls, books appointments, captures lead details, and hands off to a person when it should. Business owners configure it in an onboarding wizard (`/onboarding`) and watch results in a dashboard (`/dashboard`).

**Stack:** Next.js (App Router) + TypeScript, Tailwind, shadcn/ui, Framer Motion, PostgreSQL + Prisma 7, ElevenLabs for voices. Deployed on Railway.

## Getting started

You need Node 22.18+ and a PostgreSQL 15+ database.

```
git clone https://github.com/nathanvierhus-cyber/AVAC-AI.git
cd AVAC-AI
npm install
cp .env.example .env        # then fill in DATABASE_URL (and the optional keys)
npm run db:deploy           # create the tables
npm run db:seed             # load 30 days of demo calls for "Summit Family Dental"
npm run dev
```

`npm run db:seed` is safe to re-run. It replaces only the demo workspace.

### Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app at http://localhost:3000 |
| `npm run typecheck` | Type check (generates Next route types first) |
| `npm run lint` | Lint |
| `npm run db:migrate` | Create and apply a new migration after you edit `prisma/schema.prisma` |
| `npm run db:deploy` | Apply existing migrations (what Railway runs) |
| `npm run db:studio` | Browse the database |

### Environment variables

See `.env.example` for the full list. Without `ELEVENLABS_API_KEY` the voice picker falls back to a built-in mock list.

## Deploying to Railway

Config lives in `railway.json`: Railway builds with Railpack, runs `prisma migrate deploy` before each release, and checks `/api/health`.

1. In Railway, create a project and add a **PostgreSQL** service.
2. Add a service from this GitHub repo.
3. On the app service, set the variables from `.env.example`. Set `DATABASE_URL` to the reference `${{Postgres.DATABASE_URL}}`.
4. Deploy. To load the demo data once, run `railway run npm run db:seed` from your machine.

## Project layout

```
prisma/            schema, migrations, seed script
src/app/           pages and API routes (onboarding, dashboard, api/*)
src/components/    ui (shadcn), motion wrappers, onboarding, dashboard
src/lib/           db client, utilities
```

## Pull request workflow

Nobody pushes directly to `main`. Every change goes through a pull request (PR). GitHub can't enforce this on a free private repo, so we follow it by agreement.

1. **Update `main`** before you start:
   ```
   git checkout main
   git pull
   ```
2. **Create a branch** for the change. Use a short, descriptive name:
   ```
   git checkout -b feature/short-description
   ```
3. **Make your changes and commit** in small, clear steps:
   ```
   git add <files>
   git commit -m "Describe what changed and why"
   ```
4. **Push the branch:**
   ```
   git push -u origin feature/short-description
   ```
5. **Open a pull request** on GitHub, or from the terminal:
   ```
   gh pr create --fill
   ```
6. **Get a review.** Tag the other person and wait for them to look it over and approve it. Don't merge your own PR unless the other person has said it's fine.
7. **Merge** with **Squash and merge** once it's approved, then delete the branch.
8. **Sync your local copy:**
   ```
   git checkout main
   git pull
   ```

### Branch names

- `feature/...` for new functionality
- `fix/...` for bug fixes
- `docs/...` for documentation only

### If your PR has merge conflicts

Pull the latest `main` into your branch, fix the conflicts, then push again:
```
git checkout main && git pull
git checkout your-branch
git merge main
```

## Secrets

Never commit secrets. API keys and credentials go in a local `.env` file, which is git-ignored. Share them privately, not through the repo. Anything pushed stays in the git history even if you delete it later.
