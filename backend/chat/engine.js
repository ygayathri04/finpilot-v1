// Built-in chat engine: answers from FinPilot's own data and free sources WITHOUT any LLM or API key.
//   - portfolio questions  -> your holdings (PostgreSQL) + live prices
//   - "why did X move"     -> Intelligence pipeline (market, peers, NSE filings) + free news headlines
//   - finance concepts     -> curated glossary + Wikipedia reference
//   - quizzes              -> offline question bank
// Only genuinely open-ended conversation is handed on to an optional LLM (see routes/ai.js).
const { findTerm, termSource } = require("./glossary");
const quiz = require("./quiz");
const { calculate } = require("./calculator");
const { rankCompanies } = require("../lib/searchRank");
const { isRecentEvent, RECENT_DAYS } = require("../lib/eventFreshness");
const { computeMomentum, buildOpinion } = require("./opinion");

// ---------- formatting helpers (pure) ----------
const num = (n, d = 2) => Number(n).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
const inr = (n) => `${Number(n) < 0 ? "-" : ""}₹${num(Math.abs(n))}`;
const signedInr = (n) => `${Number(n) >= 0 ? "+" : "-"}₹${num(Math.abs(n))}`;
const pct = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n).toFixed(2)}%`;
// "19-Nov-2026" from ISO strings or NSE's "19-Nov-2026 18:25:16" (never cut mid-year).
function fmtDate(v) {
  if (!v) return "";
  const t = Date.parse(v);
  if (!Number.isNaN(t)) return new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
  const m = /(\d{1,2}-[A-Za-z]{3}-\d{4})/.exec(String(v));
  return m ? m[1] : "";
}
const short = (s, n = 300) => (String(s).length > n ? `${String(s).slice(0, n).replace(/\s+\S*$/, "")}…` : String(s));
const has = (n) => n !== null && n !== undefined && Number.isFinite(Number(n));

function freshnessText(q) {
  if (!q) return "";
  if (q.dataType === "LIVE_DELAYED") return `live, about 15 min delayed${q.asOf ? ` (${new Date(q.asOf).toLocaleTimeString("en-IN")})` : ""}`;
  if (q.dataType === "LAST_CLOSE") return `market closed - last close ${q.dataDate || ""}`.trim();
  return `end of day ${q.dataDate || ""}`.trim();
}

// ---------- symbol resolution ----------
const STOP = new Set(("A AN AND ARE AS AT BE BUY BY CAN DID DO DOES DOWN FALL FELL FOR FROM GET GO HAS HAVE HOW I IF IN IS IT ITS ME MY NEWS NOT OF ON OR OUR PRICE RISE RISK SELL SHARE SHARES SHOULD SO STOCK STOCKS TELL THAN THAT THE THIS TO TODAY UP US WAS WE WHAT WHEN WHICH WHO WHY WILL WITH YOU YOUR MARKET PORTFOLIO HOLDING HOLDINGS ABOUT CONCERNED WORRIED MOVE MOVED DROP DROPPED JUMP SURGE CRASH GAIN GAINED LOSS NOW CURRENT LATEST RECENT SHOW GIVE EXPLAIN TEACH QUIZ HELLO HI HEY").split(" "));

const ALIASES = {
  "tata consultancy": "TCS", "infosys": "INFY", "reliance": "RELIANCE", "hdfc bank": "HDFCBANK", "icici bank": "ICICIBANK",
  "state bank": "SBIN", "sbi": "SBIN", "punjab national": "PNB", "axis bank": "AXISBANK", "kotak": "KOTAKBANK",
  "bajaj finance": "BAJFINANCE", "bharti airtel": "BHARTIARTL", "airtel": "BHARTIARTL", "larsen": "LT", "hindustan unilever": "HINDUNILVR",
  "maruti": "MARUTI", "tata motors": "TATAMOTORS", "tata steel": "TATASTEEL", "sun pharma": "SUNPHARMA", "wipro": "WIPRO",
  "hcl tech": "HCLTECH", "tech mahindra": "TECHM", "adani ports": "ADANIPORTS", "adani enterprises": "ADANIENT", "asian paints": "ASIANPAINT",
  "bank of baroda": "BANKBARODA", "canara bank": "CANBK", "ongc": "ONGC", "coal india": "COALINDIA", "titan": "TITAN",
};

async function resolveSymbol(question, ctx, deps) {
  const tokens = [...new Set((String(question).match(/[A-Za-z][A-Za-z0-9&.-]{1,19}/g) || []).map((t) => t.toUpperCase()))];
  const candidates = tokens.filter((t) => !STOP.has(t));

  // 1. a stock the user already owns / watches
  try {
    const [h, w] = await Promise.all([
      ctx.portfolioId ? deps.db.query("SELECT DISTINCT symbol FROM holdings WHERE portfolio_id = $1", [ctx.portfolioId]) : { rows: [] },
      deps.db.query("SELECT DISTINCT symbol FROM watchlist WHERE user_id = $1", [ctx.userId]),
    ]);
    const mine = new Set([...h.rows, ...w.rows].map((r) => String(r.symbol).toUpperCase()));
    const own = candidates.find((t) => mine.has(t));
    if (own) return own;
  } catch { /* fall through */ }

  // 2. well-known company names
  const lower = ` ${String(question).toLowerCase()} `;
  for (const [alias, sym] of Object.entries(ALIASES)) {
    if (lower.includes(` ${alias}`)) return sym;
  }

  // 3. exact ticker in the company list
  if (candidates.length) {
    try {
      const { rows } = await deps.db.query("SELECT symbol FROM company_metadata WHERE symbol = ANY($1::text[])", [candidates]);
      const found = new Set(rows.map((r) => r.symbol));
      const hit = candidates.find((t) => found.has(t));
      if (hit) return hit;
    } catch { /* fall through */ }
  }

  // 4. company-name search
  for (const t of candidates.filter((x) => x.length >= 4)) {
    try {
      const { rows } = await deps.db.query("SELECT symbol, company_name FROM company_metadata WHERE company_name ILIKE $1 LIMIT 40", [`%${t}%`]);
      const ranked = rankCompanies(rows, t);
      if (ranked.length) return ranked[0].symbol;
    } catch { /* ignore */ }
  }
  return null;
}

// ---------- answer builders (pure, unit-tested) ----------
function buildPortfolioAnswer(a) {
  if (!a || !a.holdingsCount) {
    return "You don't have any holdings yet. Add your first stock in **My Stocks** and I can show your returns, risk and daily movement.";
  }
  const lines = [];
  const pl = a.totalProfitLoss;
  lines.push(
    `Your portfolio is ${pl >= 0 ? "up" : "down"} ${inr(Math.abs(pl))} (${pct(a.returnPercentage)}) overall.`,
    `• Invested: ${inr(a.totalInvested)}`,
    `• Current value: ${inr(a.totalCurrentValue)}`,
    `• Profit/Loss: ${signedInr(pl)} (${pct(a.returnPercentage)})`
  );
  if (has(a.dayChange)) lines.push(`• Today: ${signedInr(a.dayChange)}${has(a.dayChangePercent) ? ` (${pct(a.dayChangePercent)})` : ""}`);

  // group lots by symbol
  const by = new Map();
  for (const h of a.holdings) {
    const g = by.get(h.symbol) || { symbol: h.symbol, qty: 0, invested: 0, value: 0, priced: false };
    g.qty += h.quantity; g.invested += h.invested;
    if (h.currentValue !== null && h.currentValue !== undefined) { g.value += h.currentValue; g.priced = true; }
    by.set(h.symbol, g);
  }
  lines.push("", "By holding:");
  for (const g of by.values()) {
    if (g.priced) {
      const p = g.value - g.invested;
      lines.push(`• ${g.symbol}: ${g.qty} shares, value ${inr(g.value)}, ${signedInr(p)} (${pct((p / g.invested) * 100)})`);
    } else {
      lines.push(`• ${g.symbol}: ${g.qty} shares - no price available right now`);
    }
  }
  if (a.unpricedSymbols?.length) lines.push("", `Note: no price for ${a.unpricedSymbols.join(", ")}, so those are left out of value and profit/loss rather than guessed.`);
  if (a.priceSource) lines.push("", `Prices: ${a.priceSource}.`);
  return lines.join("\n");
}

function buildPortfolioDayAnswer(a, indices) {
  if (!a || !a.holdingsCount) return "You don't have any holdings yet, so there is no daily movement to explain.";
  const movers = a.holdings.filter((h) => has(h.dayChange)).map((h) => ({ symbol: h.symbol, day: h.dayChange }));
  if (!movers.length || !has(a.dayChange)) return "I couldn't get today's price changes for your holdings right now, so I can't say what moved your portfolio.";
  const by = new Map();
  movers.forEach((m) => by.set(m.symbol, (by.get(m.symbol) || 0) + m.day));
  const sorted = [...by.entries()].sort((x, y) => x[1] - y[1]);
  const dir = a.dayChange >= 0 ? "up" : "down";
  const lines = [`Your portfolio is ${dir} ${inr(Math.abs(a.dayChange))}${has(a.dayChangePercent) ? ` (${pct(a.dayChangePercent)})` : ""} today.`, "", "Contribution by holding:"];
  for (const [sym, v] of sorted) lines.push(`• ${sym}: ${signedInr(v)}`);
  const nifty = indices?.find((i) => i.name === "NIFTY 50" && i.available);
  if (nifty) lines.push("", `For context, NIFTY 50 is ${pct(nifty.change_pct)} today.`);
  const worst = sorted[0], best = sorted[sorted.length - 1];
  if (a.dayChange < 0 && worst[1] < 0) lines.push("", `The biggest drag is ${worst[0]}. Ask me "Why did ${worst[0]} move today?" for the evidence.`);
  else if (best[1] > 0) lines.push("", `The biggest contributor is ${best[0]}. Ask me "Why did ${best[0]} move today?" for the evidence.`);
  return lines.join("\n");
}

function buildRiskAnswer(r) {
  if (!r || !r.diversification) return "You don't have any holdings yet, so there is no risk to measure. Add stocks in **My Stocks** first.";
  const lines = [`Concentration risk: **${r.riskLevel}** across ${r.diversification} stock${r.diversification > 1 ? "s" : ""}.`, "", "Share of portfolio value:"];
  for (const c of r.concentration) lines.push(`• ${c.symbol}: ${c.percentage.toFixed(1)}%`);
  if (r.riskFlags?.length) lines.push("", "Flags:", ...r.riskFlags.map((f) => `• ${f}`));
  lines.push("", "Concentration risk shows how much depends on a few stocks. It is different from volatility, which shows how much prices swing.");
  return lines.join("\n");
}

// Returns { text, sources } with [S#] markers.
function buildMovementAnswer(intel, extra = {}) {
  const sources = [];
  const cite = (title, url, publishedAt) => {
    if (!url) return "";
    let i = sources.findIndex((s) => s.url === url);
    if (i === -1) { sources.push({ id: `S${sources.length + 1}`, title, url, publishedAt: publishedAt || null }); i = sources.length - 1; }
    return ` [S${i + 1}]`;
  };

  const sym = intel.symbol;
  const pm = intel.priceMovement;
  const m = intel.market || {};
  const lines = [];

  if (pm && has(pm.changePercent)) {
    const dir = pm.changePercent > 0 ? "up" : pm.changePercent < 0 ? "down" : "flat";
    lines.push(`**${sym}** is ${dir} ${Math.abs(pm.changePercent).toFixed(2)}%${has(m.price) ? ` at ${inr(m.price)}` : ""}${has(m.previousClose) ? ` (previous close ${inr(m.previousClose)})` : ""}${freshnessText(m) ? ` - ${freshnessText(m)}` : ""}.`);
  } else {
    lines.push(`I couldn't get a reliable price change for **${sym}** right now, so I can't say how much it moved.`);
  }

  const ma = intel.marketAnalysis;
  if (ma?.available) {
    lines.push("", `**Market:** NIFTY 50 is ${pct(ma.marketChangePercent)}, so ${sym} is ${ma.differenceFromMarket >= 0 ? "ahead of" : "behind"} the market by ${Math.abs(ma.differenceFromMarket).toFixed(2)} points. ${ma.explanation}`);
  } else {
    lines.push("", "**Market:** a market comparison isn't available right now.");
  }

  const sc = intel.sectorComparison;
  if (sc && has(sc.sectorAverageChangePercent) && sc.peers?.length) {
    const movers = [...sc.peers].filter((p) => has(p.changePercent)).sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)).slice(0, 3)
      .map((p) => `${p.symbol} ${pct(p.changePercent)}`).join(", ");
    lines.push("", `**Peers (${sc.classificationValue || sc.sector || "sector"}):** the average is ${pct(sc.sectorAverageChangePercent)} across ${sc.peers.length} peers; ${sym} is ${sc.differenceFromSector >= 0 ? "ahead of" : "behind"} by ${Math.abs(sc.differenceFromSector).toFixed(2)} points.${movers ? ` Biggest peer moves: ${movers}.` : ""}`);
  } else {
    lines.push("", "**Peers:** peer comparison isn't available right now.");
  }

  const events = Array.isArray(intel.news) ? intel.news : [];
  const recent = events.filter((e) => isRecentEvent(e)).slice(0, 3);
  if (recent.length) {
    lines.push("", `**Company announcements (last ${RECENT_DAYS} days):**`);
    for (const e of recent) {
      lines.push(`• ${e.displayTitle || e.title}${fmtDate(e.publishedAt || e.date) ? ` (${fmtDate(e.publishedAt || e.date)})` : ""}${e.summary ? ` - ${short(e.summary)}` : ""}${cite(`${sym}: ${e.displayTitle || e.title} (NSE filing)`, e.attachment, e.publishedAt)}`);
    }
  } else {
    lines.push("", intel.filingsStatus === "disabled" ? "**Company announcements:** filing source is not configured." : intel.filingsStatus === "unavailable" ? "**Company announcements:** filing source could not be reached." : `**Company announcements:** none in the last ${RECENT_DAYS} days.`);
    const older = events[0];
    if (older) lines.push(`Latest older filing: ${older.displayTitle || older.title}${fmtDate(older.publishedAt || older.date) ? ` (${fmtDate(older.publishedAt || older.date)})` : ""}${cite(`${sym}: ${older.displayTitle || older.title} (NSE filing)`, older.attachment, older.publishedAt)} - background only.`);
  }

  if (extra.headlines?.length) {
    const fresh = extra.headlines.filter((h) => isRecentEvent({ publishedAt: h.publishedAt }));
    const old = extra.headlines.filter((h) => !isRecentEvent({ publishedAt: h.publishedAt }));
    const line = (h) => `• ${h.title}${h.source ? ` - ${h.source}` : ""}${fmtDate(h.publishedAt) ? ` (${fmtDate(h.publishedAt)})` : " (date unknown)"}${cite(`${h.title}${h.source ? ` (${h.source})` : ""}`, h.url, h.publishedAt)}`;
    if (fresh.length) {
      lines.push("", `**Recent headlines (last ${RECENT_DAYS} days, Google News):**`, ...fresh.slice(0, 3).map(line));
    } else {
      lines.push("", `**Recent headlines:** none from the last ${RECENT_DAYS} days.`);
    }
    if (old.length) lines.push("", "**Older coverage (background only):**", ...old.slice(0, 2).map(line));
  } else if (extra.headlinesFailed) {
    lines.push("", "Headlines: the news search is unavailable right now.");
  }

  if (intel.reasoningAnalysis?.overallAssessment) lines.push("", `**What the evidence says:** ${intel.reasoningAnalysis.overallAssessment}`);
  lines.push("", "Timing alone doesn't prove an announcement or headline caused the move. This is research support, not advice.");
  return { text: lines.join("\n"), sources };
}

// Compact, cited evidence list used under an opinion.
function buildEvidenceBlock(intel, headlines = []) {
  const sources = [];
  const cite = (title, url, publishedAt) => {
    if (!url) return "";
    let i = sources.findIndex((x) => x.url === url);
    if (i === -1) { sources.push({ id: `S${sources.length + 1}`, title, url, publishedAt: publishedAt || null }); i = sources.length - 1; }
    return ` [S${i + 1}]`;
  };
  const lines = [];
  const events = (Array.isArray(intel?.news) ? intel.news : []).filter((e) => isRecentEvent(e)).slice(0, 2);
  for (const e of events) lines.push(`• ${e.displayTitle || e.title}${fmtDate(e.publishedAt || e.date) ? ` (${fmtDate(e.publishedAt || e.date)})` : ""}${cite(`${intel.symbol}: ${e.displayTitle || e.title} (NSE filing)`, e.attachment, e.publishedAt)}`);
  for (const h of headlines.filter((x) => isRecentEvent({ publishedAt: x.publishedAt })).slice(0, 2)) {
    lines.push(`• ${h.title}${h.source ? ` - ${h.source}` : ""}${fmtDate(h.publishedAt) ? ` (${fmtDate(h.publishedAt)})` : ""}${cite(`${h.title}${h.source ? ` (${h.source})` : ""}`, h.url, h.publishedAt)}`);
  }
  return { text: lines.length ? ["", `**Recent evidence (last ${RECENT_DAYS} days):**`, ...lines].join("\n") : `\n\nNo recent company announcements or headlines were available in the evidence retrieved for the last ${RECENT_DAYS} days.`, sources };
}

function buildQuoteAnswer(sym, q) {
  if (!q) return `I couldn't get a price for **${sym}** right now. I won't estimate one - please try again shortly.`;
  const change = has(q.changePercent) ? `${pct(q.changePercent)} vs previous close ${inr(q.previousClose)}` : "previous close unavailable";
  return `**${sym}** is at ${inr(q.price)} (${change}).\nSource: ${q.source} - ${freshnessText(q)}.`;
}

function buildIndicesAnswer(indices) {
  const ok = (indices || []).filter((i) => i.available);
  if (!ok.length) return "I couldn't get index levels right now, so I can't describe the market. Please try again shortly.";
  return ["Here is the market right now:", ...ok.map((i) => `• ${i.name}: ${num(i.level)} (${pct(i.change_pct)})`), "", "Source: Yahoo Finance (free, can be ~15 minutes delayed)."].join("\n");
}

// ---------- intent detection (pure) ----------
function detectIntent(question, state) {
  const q = String(question).toLowerCase().trim();
  if (state?.quiz && quiz.parseAnswer(question)) return "quiz_answer";
  if (/^(stop|quit|exit|end)( the)?( quiz)?$/.test(q) && state?.quiz) return "quiz_stop";
  if (/\b(quiz|test me|practice question|mcq)\b/.test(q) || (state?.quiz && /^(next|another|more|yes|ok|okay)\b/.test(q))) return "quiz_start";
  if (/^(hi|hello|hey|hii|yo|good (morning|afternoon|evening)|namaste)\b[\s!.]*$/.test(q)) return "greeting";
  if (/^(thanks|thank you|thx|ok thanks|great)[\s!.]*$/.test(q)) return "thanks";
  if (/\b(what can you do|who are you|how (do|can) i use|what do you do|help me use|capabilities)\b/.test(q) || q === "help") return "help";
  if (/\bshould i (buy|sell|invest|hold|exit|add|book)\b|\b(buy|sell|hold) (or|and) (sell|hold|buy)\b|\b(good|bad|safe) (buy|investment|stock|time to (buy|sell|invest))\b|\bworth (buying|holding|investing)\b|\b(bullish|bearish)\b|\boutlook\b|\bis it (a )?(good|bad) time\b/.test(q)) return "advice";

  if (findTerm(q) && /^(explain|define|what is|what does|teach me|meaning of)\b/.test(q)) return "concept";
  if (/\b(contributed?|biggest|largest|most)\b/.test(q)&&/\b(today|today.s|daily)\b/.test(q)&&/\b(loss|gain|drop|fall|impact)\b/.test(q)) return "portfolio_day";
  const portfolioWord = /\b(my|portfolio|holdings?|investments?)\b/.test(q);
  if (portfolioWord && /\b(why|what)\b.*\b(down|up|fall|fell|drop|dropped|rise|rising|falling|red|green|today)\b/.test(q) && /\bportfolio|holdings|investments\b/.test(q)) return "portfolio_day";
  if (portfolioWord && /\b(risk|risky|diversif|concentrat|exposure|safe)\b/.test(q)) return "portfolio_risk";
  if (portfolioWord && /\b(perform|performing|performance|doing|return|returns|profit|loss|gain|worth|value|invested|investment|how much|total|summary|status)\b/.test(q)) return "portfolio";
  if (portfolioWord && /\b(biggest|largest|top|most|contribut|highest)\b/.test(q)) return "portfolio";

  // "How is P/E calculated?" / "What is dividend yield?" are concept questions, not stock lookups.
  if (findTerm(q) && /^(what|explain|define|teach|tell|difference|how)\b/.test(q) && !/\b(today|now|doing|current|level|price)\b/.test(q)) return "concept";

  if (/\b(calculate|compute)\b/.test(q) || /^[\d\s+\-*/().%^₹,x]+$/.test(q) && /\d/.test(q) && /[+\-*/^%x]/.test(q)) return "calculate";
  if (/\b(market|nifty|sensex|indices|index)\b/.test(q) && /\b(today|doing|how|now|level|status|going|trend)\b/.test(q)) return "market";
  if (/\b(why|reason|cause|what('?s| is) (happening|going on)|concerned|worried|worry)\b/.test(q) && /\b(fall|fell|drop|down|rise|rose|up|move|moved|jump|surge|crash|gain|decline|tank|slump|rally|concerned|worried|happening|going on)\b/.test(q)) return "stock_move";
  if (/\b(news|latest|headlines?|announcement|developments)\b/.test(q)) return "stock_news";
  if (/\b(price|quote|trading|how is|how's|how are|doing|worth)\b/.test(q)) return "stock_quote";
  if (/^(what is|what's|what are|explain|define|teach me|tell me about|meaning of|difference between|how does)\b/.test(q) || /\b(explain|teach me)\b/.test(q)) return "concept";
  return "other";
}

const HELP = `I'm FinPilot. I can help with:
• **Your portfolio** - "How is my portfolio performing?", "Which stock is my biggest risk?"
• **Why a stock moved** - "Why did PNB move today?" (price, market, peers, NSE filings and headlines)
• **The market** - "How is the market doing today?"
• **Learning** - "Explain P/E ratio", or "Give me a quiz" (Teacher Mode)

Everything comes from your own data and free sources, and I show where it came from.`;


// ---------- main entry ----------
async function answerQuestion(input, deps) {
  const { userId, portfolioId, question, mode = "assistant" } = input;
  const state = input.state && typeof input.state === "object" ? input.state : null;
  const ctx = { userId, portfolioId };
  const intent = detectIntent(question, state);
  const done = (answer, extra = {}) => ({ handled: true, answer, sources: [], toolsUsed: [], meta: { intent }, mode, ...extra });

  try {
    switch (intent) {
      case "greeting":
        return done("Hi! I'm FinPilot. Ask me about your portfolio, why a stock moved, the market, or a finance concept - or try Teacher Mode to learn with quizzes.");
      case "thanks":
        return done("You're welcome! Ask me anything else about your investments or finance.");
      case "help":
        return done(HELP);

      case "quiz_stop":
        return done("Quiz stopped. Ask for a quiz any time, or ask me to explain a concept.", { meta: { intent } });
      case "quiz_start":
      case "quiz_answer": {
        let prefix = "";
        let asked = Array.isArray(state?.quizAsked)?state.quizAsked.slice(0,12):[];
        let correctCount = Number.isInteger(state?.quizCorrect)?Math.max(0,Math.min(12,state.quizCorrect)):0;
        if (intent === "quiz_answer") {
          const cur = quiz.byId(state.quiz);
          const letter = quiz.parseAnswer(question);
          if (cur && letter) {
            const right = letter === cur.answer;
            prefix = `${right ? "✅ Correct!" : `❌ Not quite - the answer is ${cur.answer}) ${cur.options[quiz.LETTERS.indexOf(cur.answer)]}.`} ${cur.why}\n\n`;
            asked = [...asked, cur.id];
            correctCount += Number(right);
          }
        }
        if(asked.length>=5)return done(prefix+`**Quiz complete!**\n\nScore: ${correctCount}/5. Ask for another quiz to practise again.`,{meta:{intent:"quiz_complete"}});
        const next = quiz.pickQuestion(asked);
        return done(`${prefix}${quiz.formatQuestion(next, asked.length + 1)}\n(Say "stop" to end the quiz.)`, { meta: { intent: "quiz", quiz: next.id, quizAsked: asked, quizCorrect:correctCount } });
      }

      case "portfolio": {
        const a = await deps.getPortfolioAnalytics(portfolioId);
        return done(buildPortfolioAnswer(a), { toolsUsed: ["portfolio"], meta: { intent } });
      }
      case "portfolio_day": {
        const [a, indices] = await Promise.all([deps.getPortfolioAnalytics(portfolioId), deps.getIndices().catch(() => [])]);
        return done(buildPortfolioDayAnswer(a, indices), { toolsUsed: ["portfolio", "indices"] });
      }
      case "portfolio_risk": {
        const r = await deps.getPortfolioRisk(portfolioId);
        return done(buildRiskAnswer(r), { toolsUsed: ["risk"] });
      }
      case "market": {
        return done(buildIndicesAnswer(await deps.getIndices()), { toolsUsed: ["indices"] });
      }
      case "calculate": {
        const expr = String(question)
          .replace(/^(please\s+)?(calculate|compute)\b/i, "")
          .replace(/(\d+(?:\.\d+)?)\s*%\s*of\s*([\d.,₹]+)/gi, "($1/100)*$2")
          .replace(/\bx\b/gi, "*")
          .replace(/[?=]/g, "");
        try {
          return done(`${expr.trim()} = **${num(calculate(expr), 2).replace(/\.00$/, "")}**`, { toolsUsed: ["calculator"] });
        } catch {
          return done("I couldn't read that calculation. Try something like: calculate 15% of 25000, or (150*2450.5)-(150*2300).");
        }
      }

      case "stock_move":
      case "stock_news":
      case "stock_quote": {
        const sym = await resolveSymbol(question, ctx, deps);
        if (!sym) {
          return done("Which stock do you mean? Try the NSE ticker or company name, for example: \"Why did PNB move today?\"", { meta: { intent, needsSymbol: true } });
        }

        if (intent === "stock_quote") {
          return done(buildQuoteAnswer(sym, await deps.getQuote(sym)), { toolsUsed: ["quote"], meta: { intent, symbol: sym } });
        }

        const [intel, headlines] = await Promise.all([
          deps.getStockIntelligence(sym),
          deps.searchNews(`${sym} stock NSE`, { limit: 3 }).then((h) => ({ ok: true, h })).catch(() => ({ ok: false, h: [] })),
        ]);
        const built = buildMovementAnswer(intel, { headlines: headlines.h, headlinesFailed: !headlines.ok });
        const text = built.text;
        return done(text, { sources: built.sources, toolsUsed: ["intelligence", "news"], meta: { intent, symbol: sym } });
      }

      case "advice": {
        const sym = await resolveSymbol(question, ctx, deps);
        if (!sym) return done("Which stock do you mean? Tell me the NSE ticker or company name (for example \"What's your view on PNB?\") and I'll give an evidence-based view.", { meta: { intent, needsSymbol: true } });

        const safe = (p) => p.then((v) => v).catch(() => null);
        const [intel, headlines, hist, idx, fund, risk] = await Promise.all([
          deps.getStockIntelligence(sym),
          safe(deps.searchNews(`${sym} stock NSE`, { limit: 4 })),
          safe(deps.getHistory(sym)),
          safe(deps.getIndexHistory()),
          safe(deps.getFundamentals(sym)),
          portfolioId ? safe(deps.getPortfolioRisk(portfolioId)) : Promise.resolve(null),
        ]);

        const momentum = hist?.rows ? computeMomentum(hist.rows, idx) : null;
        const conc = risk?.concentration?.find((c) => c.symbol === sym)?.percentage ?? null;
        const group = `${intel?.sectorComparison?.classificationValue || ""} ${intel?.sectorComparison?.industry || ""}`;
        const opinion = buildOpinion({ sym, intel, momentum, fundamentals: fund, concentration: conc, isBank: /bank/i.test(group) });
        const evidence = buildEvidenceBlock(intel, headlines || []);
        const text = `${opinion.text}${evidence.text}\n\nThis is evidence-based research support. It is not personalised advice, and nothing here guarantees future returns - the decision is yours.`;
        return done(text, { sources: evidence.sources, toolsUsed: ["intelligence", "history", "fundamentals", "news"], meta: { intent, symbol: sym, view: opinion.view } });
      }

      case "concept": {
        const term = findTerm(question);
        if (term) {
          const src = termSource(term);
          let portfolioExample = "";
          if (portfolioId && ["concentration_risk","diversification"].includes(term.id)) {
            try { const risk = await deps.getPortfolioRisk(portfolioId); const top = risk?.concentration?.[0]; if (top && Number.isFinite(top.percentage)) portfolioExample = `Your priced holdings: ${top.symbol} represents ${top.percentage.toFixed(2)}% of available portfolio value. Missing quotes may affect this calculation.`; } catch { portfolioExample = "Your portfolio example is unavailable right now."; }
          }
          const body = [
            `**${term.title}**`, "", term.definition, "", `**Formula:** ${term.formula}`, `**Example:** ${term.example}`,
            "", portfolioExample, `**How investors use it:** ${term.usage}`, `**Limits:** ${term.limits}`, "", "Reference: [S1]",
          ].join("\n");
          return done(body, { sources: [{ id: "S1", title: src.title, url: src.url }], toolsUsed: ["glossary"], meta: { intent, term: term.id } });
        }
        // not in the glossary: free Wikipedia lookup
        const topic = String(question).replace(/^(what is|what's|what are|explain|define|teach me( about)?|tell me about|meaning of)\s+/i, "").replace(/[?.!]+$/, "").trim();
        try {
          const hit = topic ? await deps.lookupConcept(topic) : null;
          if (hit) {
            return done(`**${hit.title}**\n\n${hit.extract}\n\nReference: [S1]`, { sources: [{ id: "S1", title: `${hit.title} - Wikipedia`, url: hit.url }], toolsUsed: ["wikipedia"] });
          }
        } catch { /* fall through */ }
        return done(`I don't have a reliable source for "${topic || "that"}" right now. I can explain terms like P/E ratio, market cap, diversification, dividend yield, ROE, SIP, NAV, volatility and compound interest.`);
      }

      default:
        return { handled: false, mode, meta: { intent } };
    }
  } catch (err) {
    console.error(`[chat] ${intent} failed:`, err.message);
    return done("I couldn't load that data right now. Please try again in a moment - I won't guess the numbers.");
  }
}

function defaultDeps() {
  const pool = require("../db");
  const free = require("../services/freeSources");
  const portfolio = require("../services/portfolioService");
  const { getQuote } = require("../services/priceService");
  return {
    db: pool,
    getPortfolioAnalytics: portfolio.getPortfolioAnalytics,
    getPortfolioRisk: portfolio.getPortfolioRisk,
    getStockIntelligence: (s) => require("../services/intelligenceService").getStockIntelligence(s),
    getQuote,
    getHistory: (sym) => require("../services/priceService").fetchHistory(sym, 120),
    getIndexHistory: () => require("../services/priceService").fetchYahooSeries("^NSEI", "3mo"),
    getFundamentals: (sym) => require("../services/fundamentalsService").getFundamentals(sym),
    getIndices: free.getIndices,
    searchNews: free.searchNews,
    lookupConcept: free.lookupConcept,
  };
}

module.exports = {
  answerQuestion, detectIntent, resolveSymbol, defaultDeps, HELP,
  buildPortfolioAnswer, buildPortfolioDayAnswer, buildRiskAnswer, buildMovementAnswer, buildQuoteAnswer, buildIndicesAnswer, buildEvidenceBlock, fmtDate,
};
