# FinPilot — Teacher Mode topic fix
Overlay on finpilot-final-release (after the Intelligence patch).
No dependencies, .env edits, database migrations or data reset needed.
1. Stop backend and frontend.
2. Download the ZIP. If macOS expands it to ~/Desktop/finpilot-teacher-patch,
   run:
   cd ~/Desktop/finpilot-final-release
   cp -R ~/Desktop/finpilot-teacher-patch/. .
   Alternatively, if the ZIP is still on Desktop, use:
   unzip -o ~/Desktop/finpilot-teacher-patch.zip
3. Restart backend and frontend normally.
4. Select Teacher Mode > Adaptive Teacher quiz. Type or select volatility,
   start practice, answer, and select Next question. Both questions must
   concern volatility and be distinct until that question bank is exhausted.
5. Blank topic retains adaptive practice based on mastery; unsupported
   topics are reported clearly instead of falling back to unrelated questions.

14 supported curated topics: drawdown, liquidity, diversification, volatility,
opportunity cost, risk and return, purchasing power, concentration risk,
sector sensitivity, SIP, P/E ratio, dividend yield, market capitalization,
compounding. Supported aliases include inflation, market cap and P/E.
There are 37 questions (at least two per topic), intentionally separate from
the Time Machine challenge bank. Answers are graded by the server, with stale
attempts rejected for new sessions. Explicit topics always override mastery.
The adaptive quiz uses curated English questions without a hosted AI key.
Free-text Teacher chat, Intelligence, and Time Machine adventure content are unchanged.

Verification: 104 backend tests passed (including authenticated fixture-based
HTTP coverage), frontend production build passed. Local Mac retest pending.
