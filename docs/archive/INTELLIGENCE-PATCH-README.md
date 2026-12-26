# FinPilot final release — Intelligence patch

This is an overlay for finpilot-final-release, not a replacement project.
Stop the backend and frontend before applying. Keep PostgreSQL running.
Extract the ZIP into your existing project root. The ZIP contains only
changed source files, tests and this README. It does not include your
actual .env, credentials, database, node_modules or dependencies.
No database migration or dependency installation is required.

Changes:
- Retains stock, benchmark and peer evidence at the top.
- Adds separate recent company-specific and wider sector/market headline
  context using the existing RSS source, with dates, publisher and relevant
  filtering. Headlines are not verified full articles or proven causes.
- Distinguishes unavailable/disabled sources from an empty filing list.
- Updates selected stock in the Intelligence page URL.
- Preserves eligible filing metadata and original validated PDF URLs when
  an authorized filings source is configured. No automatic PDF download.
- Uses the current official NSE domain for the optional filings adapter.
  Automated collection requires authorization; the adapter defaults off.
  Only if authorized, set FINPILOT_ENABLE_NSE_FILINGS=true in your existing
  backend/.env. Keep FINPILOT_ENABLE_PDF_EXTRACTION=false.
- If headlines or filings cannot be obtained, the price/peer evidence
  remains available. No invented headlines or filing results.

Verification: 100 backend tests passed using controlled fixtures/mocks.
The frontend production build passed. Live provider behavior on your Mac
has not yet been verified.

Apply on macOS:
1. Stop T1 and T2 with Ctrl+C.
2. In T4:
   cd ~/Desktop/finpilot-final-release
   unzip -o ~/Downloads/finpilot-intelligence-patch.zip
3. Restart backend and frontend as before.
4. Open Intelligence and check PNB, TCS and RELIANCE. Confirm headline dates
   and publisher, source status and stock switching.
