# FinPilot Fixed-9 • integration candidate

Based on the supplied **finpilot-fixed-8-latest(1).zip**. This is complete source code, with additive database schema, patched lockfiles, and local original mission art. It is not a certified production release. No personal data, passwords, dumps, .env, API keys, node_modules or compiled bundles are shipped.

## What's new
- Time Machine mission board: 12 scenarios (pandemic, cash crisis, election, inflation, IPO, outage, AI chip selloff, AI boom, oil shock, hypothetical US–Iran tensions, credit crisis, mystery portal), narrative chapters, distinct illustrated backdrops, subtle motion with reduced-motion support, virtual ₹10,000 allocation, hold/rebalance, benchmark, round outcomes, journal, axis-labelled chart, mastery, XP and quiz. The server randomizes synthetic moves, hides future moves and answers, and resumes current saved sessions. No actual historical price replay or actual trades. Authored scenarios work without Gemini; AI-generated quizzes are attempted if configured and fall back to labelled curated questions. Coach is Gemini-dependent; generated content can be wrong.
- Compact themed hero, compact calendar, expandable stock price charts, Explore discovery/watchlist/alert views, cleaner Intelligence overviews and evidence drawers, source-specific extractive filing titles and short descriptions when source text is available (no invented summary), strictly curated or matching-industry peers rather than broad ticker associations, comparison common trading dates and chart ticks, multi-stock simulator shocks, contextual AI follow-ups and simulator role.
- Register with phone and matching password; login password visibility; Account settings to save mobile and verify email; email OTP reset with 5-minute expiry, 60-second resend delay, per-account and per-IP throttling, 5 attempts, HMAC storage, single-use codes and session-version revocation. Existing users' email is NOT assumed verified. Email recovery only; SMS provider not implemented. Provider delivery is intentionally not simulated. See setup.
- New tests for all missions, game math, no future leakage, adaptive selection, OTP checking, price/peer handling, filing headings, and shared LangGraph with a stubbed model.

## First run safely: four terminals
Keep the Fixed-7/8 folders and databases. Do not delete containers or run docker compose down -v. The previous macOS XProtect warning was never attributed; keep protections enabled. Dependency audits do not scan malware. Use a clean isolated environment if concerned.

Extract as ~/Desktop/finpilot-fixed-9. Stop old *frontend/backend* dev servers to free 5001 and 5173, not databases.

**T3 — Docker:**
```sh
cd ~/Desktop/finpilot-fixed-9
cp -n backend/.env.example backend/.env
chmod 600 backend/.env
```
Edit backend/.env locally: fill JWT_SECRET with a unique random secret (generate with `openssl rand -hex 32`), leave other defaults for a fresh local database. Never publish the file. Use a different strong PostgreSQL password if exposing anything beyond local demo. Optional Gemini and email keys can stay blank.
```sh
docker compose --env-file backend/.env up -d
docker exec finpilot-fixed-9-postgres pg_isready -U finpilot -d finpilot
```
The new container listens only at 127.0.0.1:5440. It starts empty. If you want the OLD data, first identify whether your actual latest holdings are in finpilot or finpilot_test in the old container. Back up that confirmed database locally with pg_dump -Fc; restore into the **empty** new database ONLY, before migration and backend startup. Do not import the old database over existing rows. Keep the backup private. Test synthetic user data first.

**T1 — backend:**
```sh
cd ~/Desktop/finpilot-fixed-9/backend
npm ci --ignore-scripts
npm audit --ignore-scripts
npm run migrate
npm test
npm start
```
The schema migration adds users.mobile, email_verified_at, session_version and account_codes without deleting old data. A stable JWT secret is important for OTP and sessions. The app will stop if the schema migration at startup fails. If migration fails, stop and inspect the error rather than reinstalling/deleting the database.

**T2 — frontend:**
```sh
cd ~/Desktop/finpilot-fixed-9/frontend
npm ci --ignore-scripts
npm audit --ignore-scripts
npm run build
npm run dev -- --host 127.0.0.1
```
Open http://localhost:5173. Sign in with a migrated account or create a dummy account. Account settings allows mobile and email verification.

**T4 — verification:**
```sh
curl -i http://localhost:5001/api/health
docker exec finpilot-fixed-9-postgres psql -U finpilot -d finpilot -c '\dt'
```
Test create/login/logout, add/edit/remove stock, refresh stock prices, watchlist, alerts, reports, calendar, compare, intelligence, multi-stock scenario, game start/hold/rebalance/final quiz, refresh saved state, teacher and vocabulary. Use dummy data before personal data. Check every changed screen on mobile and desktop.

## Optional real email recovery
Use a legitimate transactional email provider account with sending rights; code uses the Resend HTTPS /emails endpoint (https://resend.com/docs/api-reference/emails/send-email). Set RESEND_API_KEY and RECOVERY_FROM_EMAIL to an approved sender. Confirm service eligibility, domain ownership and quotas independently; do not enable a paid plan without approval. Delivery and sender reputation are external. First log in and use Account settings > Send verification email > verify code. Then log out, choose Forgot password, enter email, code and matching new password. A reset invalidates previous sessions. Existing unverified accounts need to verify while authenticated; there is no insecure bypass. If already locked out of an unverified account, contact the application's trusted administrator. Recovery never exposes the code in logs or API responses; response is generic and does not guarantee email arrived. Test with your own verified mailbox. SMS is not enabled; mobile is profile information only. See OWASP Forgot Password Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html.

## Optional Gemini
Set your own GEMINI_API_KEY and accessible GEMINI_MODEL locally; use an unbilled project if available. No Ollama. Do not paste secrets into chat or commit them. Portfolio/chat context may be sent to Gemini when invoked; review the provider's data policies and use dummy data. Use `node scripts/check-gemini.js` from backend to validate the configured model. No API key required for market game and curated quiz. Dynamic chat/explanations/AI coaching require Gemini; a missing key produces a clear error rather than fake replies. No claim of a free quota guarantee.

## Remaining and limitations
- Market paths are synthetic, and event names are inspirations, not historical simulations. Historical claims and market-data redistribution/simulation licenses require independent verification before public deployment. 
- Authored question bank is deliberately small; generated quizzes require factual review. Current game session saved per user, not a full historical replay archive, and generated narrative branches and audio are not implemented.
- Opt-in email integration not live-tested; no SMS, delivery monitoring, persistent distributed IP limiter, or production auth review. PostgreSQL, live market prices, Gemini, and browser end-to-end testing must be completed locally. The original XProtect event remains unresolved.
- Sector-specific portfolio analysis and reallocation beyond individual multi-stock shocks, complete UI redesign of every legacy component, and historical scenario citations remain follow-up work. Filings use source extraction rather than guaranteeing perfect summaries of unavailable or scanned PDFs.
- This zip is an integration candidate; see TEST-REPORT.md for actual verification.

## Asset note
Original illustrative game atlas produced with built-in image generation. Twelve WebP tiles at frontend/public/missions/scene-0.webp through scene-11.webp. Prompt: cinematic, distinct 12-tile backgrounds of the listed fictional financial scenarios, no UI or logos, neutral market consequences, no combat; crop from a 4×3 atlas. These images are illustrative, not evidence of real events.
