# AVAC-AI

Lead Generation Automation Software

Shared project between two collaborators.

## What this is

An AI receptionist for small businesses. It answers calls, books appointments, captures lead details, and hands off to a person when it should. Business owners configure it in an onboarding wizard (`/onboarding`) and watch results in a dashboard (`/dashboard`).

The product is branded **Maintaining Efficiency (M.E.)**. Sign-in is Clerk, billing is Stripe (7-day trial), live phone calls run on Vapi + Twilio.

**Stack:** Next.js 16 (App Router) + TypeScript, Tailwind v4, Framer Motion, PostgreSQL + Prisma 7, Clerk, Stripe, Vapi + Twilio, Anthropic, ElevenLabs. Deployed on Railway.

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

See `.env.example` for the full list. Every integration is optional locally: with no keys, the app runs on a demo workspace (no sign-in), mock voices and mock AI replies, and texts are only simulated. In production, **no Clerk keys means every private page and API returns 503** on purpose.

## Setup checklist

Things only an account owner can do. Tick them off in order. Put each value in `.env` locally and in Railway's Variables tab for production.

- [ ] **Clerk**: create an application at dashboard.clerk.com. Copy `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`.
- [ ] **Stripe**: use test mode first.
  - [ ] Create three Products (Starter $99, Growth $249, Agency $499 per month), each with a monthly and an annual recurring Price (annual = 20% off). Copy the six `price_...` ids into `STRIPE_PRICE_*`.
  - [ ] Copy the secret key into `STRIPE_SECRET_KEY`.
  - [ ] Add a webhook endpoint at `<APP_URL>/api/webhooks/stripe` for `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
  - [ ] Turn on the Customer portal in Stripe settings (needed for "Manage billing").
- [ ] **Anthropic**: create `ANTHROPIC_API_KEY` at console.anthropic.com.
- [ ] **ElevenLabs**: create `ELEVENLABS_API_KEY`.
- [ ] **Twilio**: copy `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`. US numbers need a verified account, and texting needs A2P registration before any real SMS (follow-up texts are simulated until then).
- [ ] **Vapi**: create `VAPI_API_KEY`. Generate `VAPI_WEBHOOK_SECRET` with `openssl rand -hex 32`, then set the same value as the secret on the Vapi server URL pointing at `<APP_URL>/api/webhooks/vapi`.
- [ ] **Secrets**: generate `CALL_WEBHOOK_SECRET` with `openssl rand -hex 32`.
- [ ] **Domain**: point `maintainingefficiency.com` at Railway, then set `NEXT_PUBLIC_APP_URL=https://maintainingefficiency.com`.
- [ ] **Optional**: `NEXT_PUBLIC_DEMO_PHONE` shows a "Call M.E. Live" number on the landing page.

> The Vapi and Twilio calls were written from their documented shapes but have **not been run against live accounts**. Test one real call on a test number before taking customers. Claiming a number buys a real Twilio number, so it only happens when an owner clicks the button.

## Deploying to Railway

Config lives in `railway.json`: Railway builds with Railpack, runs `prisma migrate deploy` before each release, and checks `/api/health`.

1. In Railway, create a project and add a **PostgreSQL** service.
2. Add a service from this GitHub repo.
3. On the app service, set the variables from `.env.example`. Set `DATABASE_URL` to the reference `${{Postgres.DATABASE_URL}}`.
4. Deploy. To load the demo data once, run `railway run npm run db:seed` from your machine.

## Project layout

```
prisma/            schema, migrations, seed script
src/app/           pages and API routes (landing, onboarding, dashboard, sign-in/up, api/*)
src/components/    ui, motion, landing, onboarding, dashboard
src/lib/           db client, auth, billing, voice, knowledge, SMS, ROI
src/proxy.ts       route protection (Next 16's name for middleware)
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
