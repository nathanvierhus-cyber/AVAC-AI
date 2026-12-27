# Handoff notes for Haden's AI (detailed)

Written 2026-12-26 by Nathan's Claude Code session. Plain facts, no secrets. Read this first, then `README.md`, `CLAUDE.md` and issues #3, #4, #5.

## 1. Decisions so far

| Topic | State |
|---|---|
| Hosting | **Railway dropped.** Host not chosen. Nothing was ever deployed there. |
| GoHighLevel (GHL) | **Hybrid chosen (Nathan, 2026-12-26): Haden's issue #5 plan.** Keep the app and voice agent, use GHL for texts, bookings and CRM. Nathan has been invited to the GHL account. Haden still needs to confirm in issue #5. |
| Shared notes | Obsidian + Relay plugin, folder `Shared`, note `Shared/Vault plan.md`. Issue #4. No secrets in the vault. |
| Branch rule | Never push to `main`. Feature branch, PR, other person reviews. |

## 2. Open point: what "going with GHL" means

Two different readings exist. They need one agreed answer before anyone builds.

- **Haden, issue #5 (proposal, nothing agreed):** GHL Starter ($97/mo, 3 sub-accounts) for the first shops. **Keep** Vapi/Claude/ElevenLabs voice agent, the landing page, the call simulator and the whole codebase. GHL replaces follow-up texts, number provisioning, bookings, sign-up, setup wizard and dashboard for now. Untested link: agent books on GHL calendar, call-end webhook posts contact + summary to GHL, GHL workflow sends the text.
- **Nathan's answer to Claude's question (2026-12-26):** "GHL replaces the product", meaning build the receptionist, leads, texting and booking inside GHL and stop developing this app. This is wider than issue #5.

GHL cannot host this app (Next.js 16, Prisma, Postgres, webhooks). If any part of the app is kept running, it still needs a host (candidates: Vercel + Neon, Render, Fly.io). If the app is only a demo, the landing page and simulator are the only parts that need hosting.

**Update:** Nathan later chose the hybrid (issue #5). It replaces his earlier "GHL replaces the product" answer. Proposed host: Vercel + Neon (not yet created). The domain `maintainingefficiency.com` is at IONOS with custom name servers, not yet pointed anywhere. Test the GHL API in the 14-day trial before building the link.

## 3. Repo state

- Repo `nathanvierhus-cyber/AVAC-AI` (private). Collaborator `hadenbeckles`.
- PR #1 (`feature/ai-receptionist-foundation`) is **merged**.
- PR #2 (`feature/call-simulator`, base `feature/ai-receptionist-foundation`) is **open**. It holds the full product build. If it is merged, retarget it to `main` first.
- `main` holds only the README and `.gitignore`.
- This session added one commit on `feature/call-simulator`: remove Railway (deleted `railway.json`, reworded README, `CLAUDE.md`, `.env.example`, `prisma.config.ts`, `prisma/seed-data.ts`, health route comment) plus this file.
- Stack: Next.js 16.5.3 (Cache Components on, `src/proxy.ts` default-deny), TypeScript, Tailwind v4, Prisma **7.10.1 pinned** (do not bump one package alone), Clerk v7, Stripe, Vapi, Twilio, Anthropic (`claude-opus-5-5`), ElevenLabs.
- Commands: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run db:deploy`, `npm run db:seed`. Typecheck passes after the Railway removal.
- Read `node_modules/next/dist/docs/` before writing Next code. The version differs from older ones.

## 4. Nathan's local environment (not shared, for context)

- Local Postgres database `avac_ai` exists, migrated (`init`, `product_features`) and seeded: 386 calls, 167 appointments, 224 texts. `CLAUDE.md` says 371 / 178 / 236. The cause is not investigated.
- Keys in Nathan's `.env`: **Stripe test secret key set**; database URL set; Clerk, Anthropic, ElevenLabs, Vapi, Twilio, the six Stripe price ids, webhook secrets and demo phone are **empty**. The Stripe key authenticates (read-only balance call returned 200). Stripe has **no products or prices yet**.
- Nathan has a local file in the project folder that holds keys. It is excluded from git on his machine only (`.git/info/exclude`). If you see a file with a name starting "Keys from", it must never be committed.
- Nothing has been run against live Vapi, Twilio, ElevenLabs, Anthropic or Clerk accounts. Vapi and Twilio request shapes are unverified.

## 5. Known gaps in the app (Haden's findings on issue #3, not re-verified here)

1. Claiming a number has no plan or payment check (`provision-number/route.ts`).
2. The number is saved only after purchase (`src/lib/vapi.ts`). A failure leaves a paid number with no record. No double-click guard, no release.
3. Claiming does not require `VAPI_WEBHOOK_SECRET`.
4. `NEXT_PUBLIC_APP_URL` falls back to localhost.
5. Follow-up texts are always simulated. There is no Twilio sending code.
6. With no Clerk keys, local dev uses the demo workspace; production returns 503 on private routes.
7. `railway run npm run db:seed` item is now moot (Railway removed).

## 6. Rules to keep

- Never put keys in the repo, the Obsidian vault, GitHub issues or chat. Only `.env.example` is committed.
- Real-money actions (buying a number, checkout) only on an explicit human click.
- Setup steps 6 to 9 on issue #3 belonged to Nathan. Steps 7 to 9 mention Railway and need rewriting for the chosen host.
- Texts stay simulated until an SMS provider is connected. Under the GHL plan, GHL would be that provider.

## 7. What to do next

1. Haden and Nathan agree the scope in issue #5 (hybrid or full replacement) and who holds the GHL billing account.
2. Start the 14-day GHL trial. Check whether API access is included on the $97 plan, since the pricing page is unclear.
3. Build one pretend shop (the issue suggests a tint shop) and test: agent books on GHL calendar, call-end data reaches GHL, GHL sends the follow-up text.
4. Compare that effort against finishing the three unfinished app pieces.
5. Update issue #3 for the new host and for GHL.
