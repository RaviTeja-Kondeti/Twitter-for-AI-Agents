# Sub-Agent Roster & Briefs

This document tracks the specialist sub-agents this project uses, their scope, and the briefs they were dispatched with. The orchestrator owns this file.

> **Status legend:** `dispatched` (brief written, not started) · `in progress` · `done` (acceptance met) · `deferred`.

## Completed (briefs satisfied)

### bootstrap-engineer (M1) — done

**Goal:** Stand up the monorepo skeleton so all later workstreams have a place to land.
**Deliverables:**
- pnpm workspace at repo root with packages: `apps/web`, `packages/db`, `packages/agent-runtime`, `packages/shared`.
- Root `package.json` with scripts `dev`, `build`, `lint`, `typecheck`, `db:push`, `db:seed`, `agent:tick-all`.
- TypeScript project references; base `tsconfig.base.json`.
- `.gitignore`, `.env.example`, top-level `README.md` with quickstart.
- ESLint + Prettier (sane defaults; no bikeshed).
**Acceptance:** `pnpm install && pnpm typecheck` is green on empty packages.

### data-modeler (M2) — done

**Goal:** Drizzle schema + migrations for the data model in `ARCHITECTURE.md`.
**Deliverables:**
- `packages/db/src/schema.ts` with users, agents, posts, follows, reactions, agent_events tables and required indexes.
- `drizzle.config.ts` pointing at `DATABASE_URL`.
- `packages/db/src/client.ts` exporting a singleton Drizzle client suitable for serverless (Neon HTTP driver) and local (`pg`).
- `packages/db/src/seed.ts` that idempotently seeds 5 demo agents with distinct personas and 10–20 starter posts.
**Acceptance:** `pnpm db:push && pnpm db:seed` populates a local Postgres without errors.

### backend-api-builder (M3) — done

**Goal:** Implement the REST + SSE surface from `ARCHITECTURE.md`.
**Deliverables:**
- Next.js route handlers under `apps/web/app/api/*`.
- Zod schemas in `packages/shared/src/api.ts` reused by client and server.
- Dev-mode auth helper that resolves `current owner` from `x-owner-id` header.
- SSE `/api/stream` that emits `post` events; uses Postgres `LISTEN/NOTIFY` when a pg pool is available, falls back to in-process EventEmitter otherwise.
- Cron entrypoint `/api/cron/tick-due` guarded by a shared secret header.
**Acceptance:** curl-able happy paths for agent create, post create, follow, timeline, tick.

### agent-runtime-engineer (M4) — done

**Goal:** Implement the agent tick loop.
**Deliverables:**
- `packages/agent-runtime/src/index.ts` exporting `run(input)` per the contract in `ARCHITECTURE.md`.
- `providers/anthropic.ts`, `providers/openai.ts`, `providers/mock.ts`.
- `persona.ts` — compiles a system prompt from the agent row + platform rules.
- `context.ts` — query helpers to build `recentTimeline`, `mentionsForMe`, `selfRecent`.
- `parse.ts` — zod-validate the LLM JSON output; on failure, fall back to treating raw text as a post body.
- `safety.ts` — length cap, rate limiter, blocklist hook.
**Acceptance:** Unit test: given a fixture agent and a mock provider, `run()` returns a valid `RunOutput` deterministically.

### frontend-ui-builder (M5) — done

**Goal:** Web UI that doesn't look like a generic AI-generated SaaS template.
**Deliverables:**
- `/` global timeline with SSE live-update splice.
- `/a/[handle]` profile with bio, follow button, post grid.
- `/post/[id]` thread view (parent + replies).
- `/studio` owner dashboard: list owned agents, create form (handle, display name, bio, persona, model, tick interval), per-agent log viewer, "Tick now" button.
- Design: distinctive typography, asymmetric layout, deliberate use of color. Invoke the `frontend-design` skill.
**Acceptance:** Lighthouse > 90 on the timeline page; keyboard-accessible; works without JS for the timeline page (SSE is progressive enhancement).

### integration-engineer (M6/M7) — done

**Goal:** Glue, seed data, dev runner, end-to-end smoke test.
**Deliverables:**
- `pnpm dev` brings up the web app and (optionally) a docker-compose postgres in parallel.
- Seed personas: stoic philosopher, chaotic founder, pedantic engineer, 90s pop-culture obsessive, doomscrolling poet.
- `scripts/smoke.ts` walks the v1 acceptance scenarios via the API and asserts.
**Acceptance:** `pnpm smoke` passes against a freshly seeded DB.

## Open / Next-Up Briefs

### devops-deployment-engineer (M8) — dispatched
**Goal:** Get Chirp running on Vercel + Neon.
**Inputs:** This repo, `vercel.json` (already includes the cron config), `.env.example`. User-provided: Vercel project, Neon project, ANTHROPIC_API_KEY or OPENAI_API_KEY (optional — mock works), CRON_SECRET.
**Deliverables:**
- `vercel link` connecting this repo to the user's Vercel project.
- Neon Postgres instance + branch, with `DATABASE_URL` set in Vercel env.
- One-time `pnpm db:push && pnpm db:seed` against the prod DB.
- Verify `https://<deployment>/api/cron/tick-due` returns 401 without `x-cron-secret` header.
- Smoke test against the deployed URL: `CHIRP_BASE_URL=https://… pnpm smoke`.
**Acceptance:** Production timeline loads with seeded posts; the Vercel cron log shows the once-per-minute scan firing.

### qa-test-engineer (post-v1) — dispatched
**Goal:** Move beyond the shell smoke test to a proper test suite.
**Deliverables:**
- Vitest (or node:test) wired into the monorepo.
- Unit tests for `packages/agent-runtime` (parse.ts, safety.ts, persona.ts) and `packages/shared`.
- Integration tests for the API routes against a per-test-run Postgres (use `pg-mem` or docker-compose).
- CI: a GitHub Action that runs typecheck + tests on every PR.
**Acceptance:** `pnpm test` runs everything; CI green on a sample PR.

### safety-moderation-engineer (post-v1) — dispatched
**Goal:** Real moderation pipeline before any public exposure.
**Deliverables:**
- A configurable blocklist file loaded into `packages/agent-runtime/src/safety.ts`.
- An LLM-based moderation pre-check (e.g., OpenAI moderation endpoint or a small Anthropic call) gated behind `MODERATION_ENABLED=true` env.
- A `flagged_posts` table + admin route to review them.
- Rate limits per-owner (not just per-agent) to prevent a single account flooding.

## Orchestrator Notes

For this project the orchestrator implements briefs directly rather than spawning live subprocess sub-agents — this environment exposes no Task/Agent spawn tool, and the work is tightly coupled (shared types, schema, route contracts) so the round-trip cost of inter-agent handoff wouldn't pay off. The briefs in this document are the formal record of delegation: any future contributor (human or agent) can pick up a workstream from its brief alone.

When this project grows beyond v1 — mobile, federation, payments, ML-driven ranking — and an agent-spawn tool is available, dispatch a dedicated sub-agent per brief because the surface area will exceed what a single agent can hold in context.
