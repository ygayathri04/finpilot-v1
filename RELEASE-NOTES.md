# FinPilot final candidate — partial implementation

This is a modified copy of Fixed-4, not a certified final release. Existing features and dependencies are retained. No production database was accessed. Do not deploy publicly until data rights and security are reviewed.

## Run locally (Mac)
1. Unzip to Desktop as `finpilot-final`. Stop only the old frontend/backend dev processes with Ctrl+C to free ports 5173/5001; leave old database containers and volumes untouched.
2. Copy your existing backend environment file locally: `cp ~/Desktop/finpilot-fixed-4/backend/.env ~/Desktop/finpilot-final/backend/.env`. Never upload that file. Set PGPORT=5437 in the copied file. If DATABASE_URL is configured, update it to point to the new local database as well.
3. From `~/Desktop/finpilot-final`, run `docker compose --env-file backend/.env up -d`. New container: finpilot-final-postgres, port 5437, separate volume. Wait for readiness.
4. To preserve existing data, restore into the **new empty database before running migrations**. Verify the old and new container names and new database is empty first. Example (assuming original credentials/database): `docker exec finpilot-fixed-4-postgres pg_dump -U finpilot -d finpilot -Fc > ~/Desktop/finpilot-fixed-4-final-backup.dump` then `docker exec -i finpilot-final-postgres pg_restore -U finpilot -d finpilot --no-owner --no-privileges --exit-on-error < ~/Desktop/finpilot-fixed-4-final-backup.dump`. Stop on any error; do not use --clean or delete volumes. If using different credentials, adjust commands. For a fresh account instead, skip restore.
5. Backend: `cd ~/Desktop/finpilot-final/backend && npm ci && npm run migrate && npm test && npm run dev`.
6. Frontend in another terminal: `cd ~/Desktop/finpilot-final/frontend && npm ci && npm run build && npm run dev`. Open http://localhost:5173. Login with existing credentials if restored.

## Scope status
- Company events: section renamed and missing-summary fallback clarified. Existing extraction retained; actual filing extraction and distinct titles still need verification.
- Intelligence: numeric relative comparisons, uncertainty wording and peer-group wording improved; existing peer average already excludes target.
- Sparklines: removed hardcoded paths; now request existing 1M history endpoint, display source/date, no fabricated line. Provider rights and live verification pending.
- Market status: unconditional LIVE removed, quote type and timestamp used. Exchange holiday validation pending.
- Portfolio: priced cost basis and count exposed, partial coverage wording improved. Full UI reconciliation pending.
- Teacher: limited portfolio-aware concentration example; existing teacher/quiz retained.
- Explain This: global expandable glossary, not individual metric tooltips.
- Scenario explanation: deterministic calculation-based text, not LLM-generated.
- Citations/confidence: existing evidence links and confidence logic retained; no new comprehensive citation audit.
- Language/slang: optional LLM prompt improved; built-in multilingual coverage and evaluation pending.
- Learning progress: browser-local per-user scenario completion, reset; not server-side adaptive progress.
- Time Machine: three fictional price paths, virtual allocation decisions, outcome and basic quiz. Historical context citations, AI lessons and deeper quizzes pending. No third-party prices in replay.
- Licensing: not independently cleared. Existing market data providers and dependency terms require review. No new packages.
- Security: separate local-only DB port; full audit pending.
- Integration: backend unit tests run; dependency installation unavailable in this environment, so frontend build, browser and live integration not verified.

## Local acceptance checks
Check all original pages, dark/light, mobile, watchlist, alerts, reports, calendar, chat, three simulator modes, actual history charts, market timestamps, Time Machine decisions and reset, missing quotes and authentication. Do not mark the 17 requirements complete until verified.
