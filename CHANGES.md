# What changed, and what is still open

## Round 8 (full frontend redesign + navigation fixes)
- **Why the last restyle barely showed**: most pages painted their own flat `bg-slate-50 / dark:bg-slate-950` over the new canvas. That is now overridden globally, so the gradient canvas, glass cards and motion reach every page.
- **New page banners** (gradient hero with icon, per-page colour): Home (indigo), My Stocks (emerald), Explore & Watchlist (sky), Intelligence (fuchsia), Compare (amber), What-If Simulator (violet). Logic on every page is untouched.
- **New components**: live market ticker under the navbar (NIFTY 50 / SENSEX / NIFTY Bank, new public `GET /api/market/indices`), mobile bottom tab bar (the top nav is hidden on phones), Ctrl/Cmd + K command palette (jump to a page or analyze any NSE stock), allocation donut in Home's risk card, coloured stock avatars in Explore.
- Blue buttons (My Stocks, Intelligence) now share the brand gradient with the indigo ones.
- **Scroll**: every navigation resets scroll three times (before paint, next frame, +150 ms for pages that grow after data loads) and browser scroll-restoration is switched off.
- **Chatbot**: closes on every navigation (keyed on the navigation itself, so it also closes when you click the page you're already on); conversation is kept. On phones it sits above the tab bar.
- Tests: 62 passing. The frontend was syntax/unused-code checked but **not built or viewed** - please run it and tell me what looks wrong.

## Round 7 (event details, opinions, dates, look & feel)
- **Event headings/descriptions**: NSE's own one-liner for these filings is just a template ("X has informed the Exchange about Action(s) taken or orders passed"), so it is now treated as "no description". The real details come from the filing PDF you were already downloading: the heading is taken from the filing's *Subject:* line (regulation boilerplate removed) and the card shows the filing's key sentences, labelled "From the NSE filing:". If neither NSE nor the PDF has anything usable, the card says exactly "NSE gave no description for this filing." The NSE filing link stays on every card. Limitation: this depends on the PDF being downloadable and readable - scanned/image PDFs or blocked downloads fall back to the sentence above.
- **Truncated date** ("19-Nov-202"): cause was cutting NSE's "19-Nov-2026 18:25:16" to 10 characters in the chatbot. Dates now always print in full.
- **Headline freshness**: headlines older than 7 days are shown under "Older coverage (background only)", not "Recent headlines".
- **Investment questions** ("Should I buy PNB?", "is X a good buy", "outlook", "bullish?"): FinPilot now gives an evidence-based, qualified view instead of refusing - View (Bullish / Bearish / Mixed / Neutral, for short-term momentum), the reasons (1- and 3-month trend, 20-day average, vs NIFTY, vs peers), long-term quality (fundamentals when available, kept separate from momentum), what could change the view, a cautious verdict, and what it does not know. It never promises returns, flags concentration if you already hold a lot of the stock, and states missing data as unknown.
- **Chatbot closes when you change page**, and every page opens scrolled to the top.
- **Look & feel**: new fonts (Plus Jakarta Sans + Space Grotesk), gradient canvas, glass cards with hover lift, gradient buttons and titles, colour-coded navigation icons, page transitions, a branded login page, a floating-button pulse, and a Home greeting by name and time of day. Respects "reduce motion".
- Tests: 62 passing.

## Round 6 (testing-report fixes + no-key chatbot)
- **Chatbot no longer needs any API key** (and never a paid one). New built-in engine (`chat/engine.js`): portfolio performance/risk/"why is my portfolio down" from your PostgreSQL holdings; "why did X move" from market + peers + NSE filings + Google News headlines; market overview; Teacher Mode concepts from a curated glossary with a Wikipedia reference link; offline quiz bank with grading; calculator. Answers carry [S1] links. Gemini (free tier, cloud) is optional and only used for open-ended chat. No local model is used - nothing heavy runs on your laptop. The "AI model not configured" notice and the generic welcome reply are gone.
- **My Stocks**: shows the live/last-close label under each price; no longer silently uses your buy price when a quote is missing (shows "Unavailable" and "-" for P/L, excludes it from totals).
- **Reports (on screen)**: per-stock table with P/L and return, "Refresh prices", auto-refresh every minute (the earlier "-" appeared when prices had not loaded yet).
- **Search**: exact ticker and name-word matches first; matches buried inside a ticker (e.g. WSTCSTPAPR for "tcs") only appear when nothing better exists.
- **Peer names**: filled from the company table.
- **Event headings**: generic NSE headings such as "Action(s) taken or orders passed" are replaced by the first sentence of NSE's own description, and the card shows "NSE description: ..." (NSE's text only - nothing invented; if NSE gave none, it says so).
- **Login/loading**: requests now time out after 30 s, the Home loading state always ends, and login no longer double-navigates. I could not reproduce the stuck logo screen, so please re-test.
- Home: added a one-line explanation of historical vs concentration risk.
- Tests: 50 passing.

## Round 5 (industry classification)
- **Cause:** your database only holds a coarse sector per company (from the CSV) - no industry. The Intelligence page had nothing to classify with.
- **Fix:** new `classificationService`: reads the stored industry, otherwise fetches the company profile from Yahoo Finance (free, via the `yahoo-finance2` package you already use) and **caches sector + industry in `company_metadata`**, otherwise uses the curated peer group. The Sector card now shows "Sector: ... Industry: ...". Stocks outside the curated groups get peers from Yahoo's "similar companies" (NSE only), then the database sector.
- Tests: 32 passing. Not run against live Yahoo - if it is blocked you still get the curated-group classification for large stocks.

## Round 4 (Intelligence page: peers unavailable, stale event)
- **Peer comparison**: stocks now compare against curated peer groups of liquid names (PNB vs other public sector banks, TCS vs IT services, etc. - `backend/data/peerGroups.js`), instead of the first 20 alphabetical companies in a broad sector like "Finance". Works even if the stock is missing from the company table. Stocks outside the groups fall back to their database sector, liquid names first.
- **Stale evidence**: an announcement more than 7 days old is now labelled "Older announcement (background only)" and no longer raises confidence or appears as support for today's move. (Previously a 6-week-old results filing counted.)
- Tests: 28 passing.

## Round 3 (search returned nothing)
- **Cause:** the `company_metadata` table was empty, so searching "TCS" found nothing (your CSV does contain TCS).
- **Fix:** the backend now loads `database/india_stock_metadata.csv` into the table automatically on start when it is empty (2,600+ NSE companies). Manual option: `npm run seed`. Explore also lets you open an unlisted ticker directly.

## Round 2 (live prices, alerts, free chatbot sources)
- **Live prices**: quotes now come from Yahoo Finance (free, live during market hours, ~15 min delayed for NSE), with TejHQ end-of-day as a labelled fallback. Cards show "Live (~15 min delay)", "Market closed - last close" or "End of day". Explore, Home and My Stocks refresh every minute. Chart history falls back to Yahoo if TejHQ fails. The slow NSE lookup no longer blocks every price (only Compare asks for it).
- **Alerts**: the backend now applies `schema.sql` on every start (a missing column/table was a likely cause). Saving an alert immediately checks it and tells you the outcome; "Check now" shows how many were checked/triggered and which symbols have no price. Alerts now use the live price.
- **Chatbot free sources**: new tools - Google News headlines, Wikipedia definitions, NIFTY/SENSEX/Bank NIFTY levels - all key-less, all cited as [S1]. Headlines are labelled as headlines only.
- Tests: 22 passing (added Yahoo quote parsing, RSS/Wikipedia parsing, tool behaviour).


## Fixed
- **Chatbot never called an LLM** (regex + canned text). Now a Gemini tool-calling agent with grounding rules, source citations, Assistant/Teacher modes, 8-turn history; legacy engine kept only as a labelled fallback.
- **Intelligence "AI reasoning"** sent its evidence prompt to the canned engine. It now goes to the LLM (or the deterministic fallback text when no key).
- **No authentication / hardcoded user & portfolio `1`** everywhere. Added register/login/JWT; all routes are scoped to the user and ownership-checked; the open `GET /api/users` endpoint was removed.
- **Env loading**: `dotenv` pointed at a non-existent file; DB credentials were hardcoded. Now `backend/.env` (see `.env.example`).
- **Inconsistent pricing**: portfolio/risk used Yahoo while the app used TejHQ. Everything now uses one price service.
- **Misleading P/L**: a missing price used to look like a loss. Unpriced holdings are now excluded and reported (`dataComplete`, `unpricedSymbols`); the UI shows a warning.
- **Alerts were saved but never evaluated.** Added a worker (every 5 min) + `notifications` table + bell in the navbar. A saved alert and a fired alert are now separate.
- **Watchlist** duplicates handled (409), alert inputs validated, holdings validated.
- Agents: news/sector/market fetches run in parallel; self-calls use the configured port.
- Schema: `company_metadata`, `alerts`, `notifications`, password column were never defined in `schema.sql`; added. `npm run migrate` applies them.
- 41 hardcoded `localhost:5001` URLs replaced by one API client.
- Navigation matches the agreed structure: Companies, Calendar, Reports, Alerts, AI, Profile, News pages removed (old URLs redirect). Alerts live in Explore & Watchlist, Reports in My Stocks, the activity calendar on Home, account menu on the F logo, "Ask FinPilot" opens the floating chat.

## Not done / needs your input
- **Nothing here was run against a live database, TejHQ, NSE or Gemini** (no network in my environment). Backend logic is unit-tested (`npm test`, 17 tests) and every file passes a syntax/unused-code check, but you must run the app and report anything that breaks. The frontend was not built with Vite.
- **Reports**: Excel is CSV (opens in Excel) and PDF uses the browser's Save-as-PDF. **Realised P/L, dividends and charges show "Not recorded"** because there is no transactions table. A real `.xlsx` (e.g. `exceljs`) and a transactions model are the next steps.
- **Home page** keeps your existing cards/charts; I removed the duplicated holdings, watchlist and add-investment sections and added the calendar. A fuller redesign (alerts strip, "Explore stocks", brief activity) is still open.
- **Calendar** daily P/L assumes your *current* quantities were held all along (no transaction history). It says so on screen.
- Prices are **live but ~15 min delayed** (free Yahoo data), not tick-by-tick. If Yahoo blocks your network the app falls back to TejHQ end-of-day and says so.
- Self-HTTP calls remain for `/api/market` and `/api/sector` inside the intelligence service (now config-driven, not hardcoded).
- Intraday timing checks ("did the move start before the announcement?"), NIFTY-vs-peer deep dive and an `ai-service/` Python service are not built.
- No Docker image for the app itself, no CI, no deployment config.
- Gemini model names change; set `GEMINI_MODEL` / `GEMINI_EMBEDDING_MODEL` if the defaults are rejected. `EMBEDDING_DIMS` must match `vector(768)` in `schema.rag.sql`.
- Existing users from the old schema have no password: register again (or set `password_hash`).
