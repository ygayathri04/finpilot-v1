# FinPilot — Final local-demo release

This release builds on Fixed-11. Keep the original project and your existing PostgreSQL data. It is intended for a local educational/demo workflow, not an audited production trading service.

## What is included
- Dashboard, holdings, watchlist, alerts, reports, historical returns and risk metrics.
- Stock movement intelligence using market, peer and announcement evidence; unknown evidence stays unknown.
- Stock comparison and mathematical portfolio what-if scenarios.
- No-key portfolio assistant, finance glossary, contextual explanations and interactive quizzes. Optional hosted LLM support remains separate.
- Time Machine: 12 illustrated missions, each with an intro, six chapters, twelve MCQ-style decisions with calculated consequences, progress/XP, three final adaptive questions, and saved progress. The game uses fictional price paths and never trades real money.
- All external reading links in Time Machine have been removed. Historical background remains inside the game.
- NSE PDF download and native PDF parsing are disabled by default. Announcement metadata still appears; when it does not contain a useful summary, FinPilot says that the summary is unavailable. Explicit original-filing links and chat source links outside the game remain available; they open external sites only when clicked.
- Optional PDF extraction is limited to exact exchange HTTPS hosts, two concurrent attachments, two per request, 5 MiB per attachment, a network deadline, and the first five pages. The optional parser is not claimed to be security-audited.
- Local API binding, bearer-token destination restriction, predictable malformed-body errors, request size limits, and bounded database connection/query waits.

## Before running on your Mac
A prior macOS malware-blocked alert coincided with a browser visit and the backend stopping. The logs supplied do not identify the blocked file or establish the cause. This source release removes unnecessary external navigation and disables automatic PDF parsing, but **cannot certify your Mac or establish that the prior alert is resolved**. Leave the application stopped until you have investigated the alert with your trusted device/security support. Do not disable or bypass XProtect/Gatekeeper or restore a quarantined file just to run FinPilot.

After your device is cleared, extract the release to ~/Desktop/finpilot-final-release. Stop old FinPilot backend/frontend processes cleanly. Keep existing database containers, volumes, backups and source folders. No database reset is required.

### T3 — existing PostgreSQL and backup
These commands use the previously confirmed container finpilot-fixed-7-postgres on 5439 and database finpilot. If you actually used another database for Fixed-11, use its container and database instead.
```bash
docker start finpilot-fixed-7-postgres
docker exec finpilot-fixed-7-postgres pg_isready -U finpilot -d finpilot
backup="$HOME/Desktop/finpilot-before-final-$(date +%Y%m%d-%H%M%S).dump"
docker exec finpilot-fixed-7-postgres pg_dump -U finpilot -d finpilot -Fc > "$backup" &&
docker exec -i finpilot-fixed-7-postgres pg_restore -l < "$backup" | head -15
ls -lh "$backup"
```
Do not continue if the backup fails. Existing user data, including game progress, stays in this database. Do not use docker compose if reusing it. The included compose is only for a fresh isolated database on port 5443.

### T1 — backend
```bash
cd ~/Desktop/finpilot-final-release/backend
umask 077
cp ~/Desktop/finpilot-fixed-11/backend/.env .env
chmod 600 .env
npm ci --ignore-scripts
npm audit --ignore-scripts
npm test
FINPILOT_ENABLE_PDF_EXTRACTION=false FINPILOT_CHAT_PROVIDER=data FINPILOT_ENABLE_OPTIONAL_LLM=false FINPILOT_HOST=127.0.0.1 npm start
```
Preserve PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD and JWT_SECRET in the copied file. Keep secrets private. Do not use the fresh-database port for your old database. Startup applies the existing idempotent schema. No new dependency versions were added. Wait for "FinPilot API running" before starting the frontend.

### T2 — frontend
```bash
cd ~/Desktop/finpilot-final-release/frontend
npm ci --ignore-scripts
npm audit --ignore-scripts
npm run build
npm run dev -- --host localhost --strictPort
```
The default API URL is http://localhost:5001 and the default frontend is http://localhost:5173; if you previously configured different ports, keep the frontend URL and backend CORS settings consistent.

### T4 — verify
```bash
curl -i http://127.0.0.1:5001/api/health
docker exec finpilot-fixed-7-postgres psql -U finpilot -d finpilot -c "SELECT 'users' AS tbl, count(*) FROM users UNION ALL SELECT 'portfolios', count(*) FROM portfolios UNION ALL SELECT 'holdings', count(*) FROM holdings UNION ALL SELECT 'watchlist', count(*) FROM watchlist;"
```
Expect HTTP 200 and database up. Open http://localhost:5173, log in to your original account, confirm holdings/watchlist, check each primary page, ask the chatbot a portfolio and concept question, complete one adventure and reload. Confirm the game has no external reading links. If anything crashes or macOS warns again, stop and preserve the exact error; do not bypass the warning.

## Honest limitations
- Market providers may be delayed, unavailable, or restrict usage. Production licensing and data redistribution rights have not been verified.
- No-key chat is calculated and rule-based, not a general-purpose generative model. Hosted model paths require separately configured credentials and user consent.
- Real email verification/password recovery requires a configured authorized sender and API key. SMS delivery is not implemented; profile mobile number is unverified. No real OTP was sent during fixture testing.
- For automatic price alerts the existing configuration must have ALERT_WORKER=true; otherwise manual checking remains available.
- Automated and fixture browser testing do not replace testing with your actual account and providers. See TEST-REPORT.md.
