# FinPilot Fixed-10 — no-key financial assistant and redesigned workspace

Start here (supersedes earlier setup and limitations where they conflict). This release is based on Fixed-9, not the Mac filesystem. The old database containers and backups remain untouched.

## What is new
- No-key chatbot: the existing, tested financial-data engine now handles authenticated portfolio questions, risk, prices, market indices, stock evidence, calculations and quizzes, plus cited concept definitions. A missing or failed hosted model no longer disables these capabilities.
- Contextual vocabulary: additional definitions, formulas, examples and limits for dashboard metrics; actual portfolio examples and percentage-point calculations when relevant.
- Time Machine and simulator coach: no-key explanations calculate from the supplied fictional/hypothetical state. No real trades or predictions.
- Optional Groq or Gemini: shared LangGraph tool-call orchestration, read-only tools, citations, bounded calls; Groq adapter handles OpenAI-compatible tool IDs and JSON schemas. Teacher/game quiz generation also uses the selected provider; curated quiz fallback is available.
- A new desktop sidebar and mobile navigation, page-specific headings, a redesigned compact Home with value, risk, chart and calendar in a two-column workspace, more compact holding cards and charts, improved discovery, compare and simulation layouts. Login, profile, filing evidence and illustrated 12-scenario Time Machine remain integrated. Readable responsive chart axes, dark mode, keyboard/focus controls and reduced-motion support.

## T1–T4 setup (Mac, local development)
Unzip to ~/Desktop/finpilot-fixed-10. Don't delete any existing containers or volumes. Stop previous frontend/backend processes before starting the new ones.

**T3 — database**: For a clean test, use the new isolated container:
```sh
cd ~/Desktop/finpilot-fixed-10
cp backend/.env.example backend/.env
chmod 600 backend/.env
```
Edit backend/.env privately: set a unique stable JWT_SECRET, generated with `openssl rand -hex 32`. Keep the default PGPORT=5441 for the new isolated container. Leave both AI keys blank. The local development database credentials match docker-compose.yml. 
```sh
docker compose --env-file backend/.env up -d
docker exec finpilot-fixed-10-postgres pg_isready -U finpilot -d finpilot
```
For your previous holdings: first confirm which existing database and container contain your latest account, back it up with pg_dump -Fc. You can point the new backend at that existing database after creating a backup and checking credentials/port, rather than copy the data again. Run the additive schema migration before startup. Alternatively restore the backup to a verified empty new database before migrating. Never restore over existing rows; do not delete a database or volume. Keep your backups private.

**T1 — backend**
```sh
cd ~/Desktop/finpilot-fixed-10/backend
npm ci --ignore-scripts
npm audit --ignore-scripts
npm run migrate
npm test
npm start
```
**T2 — frontend**
```sh
cd ~/Desktop/finpilot-fixed-10/frontend
npm ci --ignore-scripts
npm audit --ignore-scripts
npm run build
npm run dev -- --host 127.0.0.1
```
Open http://localhost:5173.

**T4 — checks**
```sh
curl -i http://localhost:5001/api/health
docker exec finpilot-fixed-10-postgres psql -U finpilot -d finpilot -c '\dt'
```
Use a dummy account for initial testing. Check portfolio CRUD, reporting, calendar, watchlist/alerts, price availability, comparisons, stock intelligence, simulator, game/teacher assessment, login/logout and recovery.

## Chatbot: no API key required
Default `FINPILOT_CHAT_PROVIDER=auto` chooses Groq if configured, then Gemini, otherwise data mode. For **no hosted provider at all**, set:
```dotenv
FINPILOT_CHAT_PROVIDER=data
GROQ_API_KEY=
GEMINI_API_KEY=
FINPILOT_ENABLE_OPTIONAL_LLM=false
```
Restart backend after editing. Data mode uses deterministic computations, PostgreSQL-backed holdings, internal reference material, market providers and free information lookups (Wikipedia / Google News RSS where available). The source services need network connectivity; they are not guaranteed to be accessible, timely or licensed for public redistribution. Data mode is not an unrestricted conversational LLM; unfamiliar prompts may need more specific wording. It shows its mode rather than pretending that text was AI-generated.

### Optional free-tier hosted generation (without Gemini)
Groq documents a free plan with usage limits. Account eligibility, current limits and specific model access may differ. Create a key privately from https://console.groq.com/keys only if your account remains on the **Free** plan; do not enable billing. Set in backend/.env:
```dotenv
FINPILOT_CHAT_PROVIDER=groq
GROQ_API_KEY=your_own_key
GROQ_MODEL=openai/gpt-oss-20b
GEMINI_API_KEY=
```
Restart. Model access is not verified without your key. If missing, disabled, failing or over quota, read-only data mode remains available. Hosted models may receive authenticated portfolio numbers and chat text; use dummy data and review provider terms before enabling. Do not share, commit or include keys in a zip.
Official references:
- https://console.groq.com/docs/rate-limits
- https://console.groq.com/docs/billing-faqs
- https://console.groq.com/docs/tool-use/local-tool-calling
No Ollama, no paid API or new runtime npm packages required.

## Recovery
Mobile number is stored; SMS OTP is not enabled. Real email verification/reset requires a legitimate Resend account, verified sender, RESEND_API_KEY and RECOVERY_FROM_EMAIL. See Fixed-9 README's email configuration instructions. Test with your own verified email. An unverified account cannot bypass email ownership checks.

## Verification / remaining limitations
See TEST-REPORT.md. Browser tests used controlled test fixtures and actual pure game/comparison/data-chat logic, not a live Docker database or market feed. No live Groq, Gemini, market source, email or SMS delivery was verified. Financial data rights, XProtect warning from an earlier local installation, full accessibility and production security review remain separate tasks. Game prices are clearly synthetic, and quizzes without hosted AI use curated adaptive selection. Provider-generated content still needs factual verification. Runtime startup on the user's Mac and live database migration remain user-side verification steps.
