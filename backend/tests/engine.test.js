require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const engine = require("../chat/engine");

const NOW = Date.now();
const daysAgo = (d) => new Date(NOW - d * 86400000).toISOString();

const analytics = {
  holdingsCount: 2, totalInvested: 16680.12, totalCurrentValue: 30249.6, totalProfitLoss: 13569.48, returnPercentage: 81.35,
  dayChange: -250.5, dayChangePercent: -0.82, dataComplete: true, unpricedSymbols: [], priceSource: "Yahoo Finance (live, ~15 min delay)",
  holdings: [
    { symbol: "TCS", quantity: 10, invested: 9000, currentValue: 25190, profitLoss: 16190, dayChange: -1061 },
    { symbol: "PNB", quantity: 50, invested: 7680.12, currentValue: 5059.6, profitLoss: -2620.52, dayChange: 810.5 },
  ],
};

function fakeDb(extra = {}) {
  return {
    query: async (sql) => {
      if (/FROM holdings/.test(sql)) return { rows: extra.holdings || [{ symbol: "TCS" }, { symbol: "PNB" }] };
      if (/FROM watchlist/.test(sql)) return { rows: [] };
      if (/symbol = ANY/.test(sql)) return { rows: (extra.known || ["PNB", "TCS", "INFY"]).map((symbol) => ({ symbol })) };
      if (/company_name ILIKE/.test(sql)) return { rows: extra.names || [] };
      return { rows: [] };
    },
  };
}

const intel = {
  symbol: "PNB",
  market: { price: 146.5, previousClose: 147.5, dataType: "LIVE_DELAYED", asOf: new Date().toISOString() },
  priceMovement: { changePercent: -0.68 },
  marketAnalysis: { available: true, marketChangePercent: -1.07, differenceFromMarket: 0.39, explanation: "Both are moving downward." },
  sectorComparison: { sector: "Public sector banks", classificationValue: "Public sector banks", sectorAverageChangePercent: -0.9, differenceFromSector: 0.22, peers: [{ symbol: "SBIN", changePercent: -1.4 }, { symbol: "CANBK", changePercent: -0.5 }] },
  reasoningAnalysis: { overallAssessment: "Observations give context but do not establish a cause." },
  news: [
    { displayTitle: "Penalty imposed by GBD", summary: "PNB informed the Exchange of a penalty.", publishedAt: daysAgo(2), attachment: "https://nsearchives.nseindia.in/a.pdf" },
    { displayTitle: "Board meeting outcome", publishedAt: daysAgo(40), date: daysAgo(40), attachment: "https://nsearchives.nseindia.in/b.pdf" },
  ],
};

const deps = (over = {}) => ({
  db: fakeDb(),
  getPortfolioAnalytics: async () => analytics,
  getPortfolioRisk: async () => ({ riskLevel: "HIGH", diversification: 2, concentration: [{ symbol: "TCS", percentage: 83.3 }, { symbol: "PNB", percentage: 16.7 }], riskFlags: ["Very high exposure to TCS (83.3%)"] }),
  getStockIntelligence: async () => intel,
  getQuote: async () => ({ price: 2519, previousClose: 2625.1, changePercent: -4.04, source: "Yahoo Finance", dataType: "LIVE_DELAYED" }),
  getIndices: async () => [{ name: "NIFTY 50", available: true, level: 24900, change_pct: -1.07 }],
  searchNews: async () => [{ title: "PNB shares slip", source: "Economic Times", url: "https://news.google.com/x", publishedAt: daysAgo(0) }],
  lookupConcept: async () => null,
  ...over,
});

const ask = (question, over, extra = {}) => engine.answerQuestion({ userId: 1, portfolioId: 1, question, mode: "assistant", ...extra }, deps(over));

test("intent detection", () => {
  const d = engine.detectIntent;
  assert.strictEqual(d("How is my portfolio performing?"), "portfolio");
  assert.strictEqual(d("Why is my portfolio down today?"), "portfolio_day");
  assert.strictEqual(d("Which of my stocks carries the most risk?"), "portfolio_risk");
  assert.strictEqual(d("Why did PNB move today?"), "stock_move");
  assert.strictEqual(d("Should I be concerned about TCS?"), "stock_move");
  assert.strictEqual(d("How is the market doing today?"), "market");
  assert.strictEqual(d("Explain P/E ratio"), "concept");
  assert.strictEqual(d("How is P/E calculated?"), "concept");
  assert.strictEqual(d("Give me a finance quiz"), "quiz_start");
  assert.strictEqual(d("hello"), "greeting");
  assert.strictEqual(d("Should I buy TCS?"), "advice");
  assert.strictEqual(d("tell me a joke"), "other");
});

test("portfolio question returns the real numbers, not a welcome message", async () => {
  const r = await ask("How is my portfolio performing?");
  assert.strictEqual(r.handled, true);
  for (const s of ["₹16,680.12", "₹30,249.60", "+₹13,569.48", "+81.35%"]) assert.ok(r.answer.includes(s), `missing ${s}`);
  assert.ok(!/welcome/i.test(r.answer));
  assert.match(r.answer, /TCS: 10 shares/);
});

test("portfolio answer works with no API key and reports unpriced holdings honestly", async () => {
  const partial = { ...analytics, dataComplete: false, unpricedSymbols: ["PNB"], holdings: [analytics.holdings[0], { symbol: "PNB", quantity: 50, invested: 7680, currentValue: null }] };
  const r = await ask("what is my portfolio worth", { getPortfolioAnalytics: async () => partial });
  assert.match(r.answer, /PNB: 50 shares - no price available/);
  assert.match(r.answer, /left out of value and profit\/loss rather than guessed/);
});

test("'why is my portfolio down' ranks contributions and names the biggest drag", async () => {
  const r = await ask("Why is my portfolio down today?");
  assert.match(r.answer, /down ₹250.50/);
  assert.ok(r.answer.indexOf("TCS") < r.answer.indexOf("PNB:"));
  assert.match(r.answer, /biggest drag is TCS/);
});

test("stock movement answer cites recent NSE filing and headlines, and treats old filings as background", async () => {
  const r = await ask("Why did PNB move today?");
  assert.strictEqual(r.handled, true);
  assert.match(r.answer, /down 0.68%/);
  assert.match(r.answer, /NIFTY 50 is -1.07%/);
  assert.match(r.answer, /Penalty imposed by GBD/);
  assert.match(r.answer, /\[S1\]/);
  assert.ok(!/Board meeting outcome/.test(r.answer)); // old filing is not used as evidence when a recent one exists
  assert.match(r.answer, /Recent headlines \(last 7 days/);
  assert.match(r.answer, /Economic Times/);
  assert.ok(r.sources.length >= 2); // recent NSE filing + headline
  assert.deepStrictEqual(r.sources.map((s) => s.id), r.sources.map((_, i) => `S${i + 1}`));
  assert.ok(r.sources.every((s) => s.url.startsWith("https://")));
  assert.match(r.answer, /doesn't prove/);
});

test("with only old filings, the answer says none are recent and labels the old one background only", async () => {
  const oldOnly = { ...intel, news: [intel.news[1]] };
  const r = await ask("Why did PNB move today?", { getStockIntelligence: async () => oldOnly });
  assert.match(r.answer, /none in the last 7 days/);
  assert.match(r.answer, /Board meeting outcome/);
  assert.match(r.answer, /background only/);
  assert.match(r.answer, /\[S1\]/);
});

test("stock answer still works when the headlines source is down", async () => {
  const r = await ask("why did pnb fall", { searchNews: async () => { throw new Error("offline"); } });
  assert.match(r.answer, /news search is unavailable/);
  assert.match(r.answer, /Penalty imposed/);
});

const rowsUp = Array.from({ length: 70 }, (_, i) => ({ date: `d${i}`, close: 100 + i * 0.6 })); // steady climb
const rowsDown = Array.from({ length: 70 }, (_, i) => ({ date: `d${i}`, close: 140 - i * 0.6 }));
const niftyFlat = Array.from({ length: 70 }, (_, i) => ({ date: `n${i}`, close: 25000 + (i % 3) }));
const withHistory = (rows) => ({ getHistory: async () => ({ rows }), getIndexHistory: async () => niftyFlat, getFundamentals: async () => ({ metrics: { trailingPE: 7.8, priceToBook: 0.9, roe: 0.11, debtToEquity: null, revenueGrowth: 0.08, earningsGrowth: null } }) });

test("'Should I buy PNB?' gives a qualified, evidence-based view - not a refusal", async () => {
  const up = { ...intel, priceMovement: { changePercent: 1.2 }, marketAnalysis: { available: true, marketChangePercent: -0.3, differenceFromMarket: 1.5 }, sectorComparison: { ...intel.sectorComparison, differenceFromSector: 1.1 } };
  const r = await ask("Should I buy PNB?", { ...withHistory(rowsUp), getStockIntelligence: async () => up });
  assert.strictEqual(r.handled, true);
  assert.match(r.answer, /My view on PNB: Bullish/);
  assert.match(r.answer, /Why \(short-term momentum\)/);
  assert.match(r.answer, /past month/);
  assert.match(r.answer, /outperforming NIFTY 50/);
  assert.match(r.answer, /Long-term quality/);
  assert.match(r.answer, /P\/E: 7\.8/);
  assert.match(r.answer, /What could change this view/);
  assert.match(r.answer, /Verdict:.*cautious about entering after a sharp rise/);
  assert.match(r.answer, /asset quality/); // PNB is a bank
  assert.match(r.answer, /What I don't know/);
  assert.match(r.answer, /not personalised advice/);
  assert.ok(!/can't tell you whether/.test(r.answer));
  assert.ok(!/will (definitely )?(go up|rise)|guarantee(d)? (profit|return)/i.test(r.answer.replace(/nothing here guarantees future returns/i, "")));
  assert.strictEqual(r.meta.view.startsWith("Bullish"), true);
});

test("a falling stock gets a bearish view that says a falling price is not automatically a bargain", async () => {
  const down = { ...intel, priceMovement: { changePercent: -3.4 }, marketAnalysis: { available: true, marketChangePercent: -0.2, differenceFromMarket: -3.2 }, sectorComparison: { ...intel.sectorComparison, differenceFromSector: -2.8 } };
  const r = await ask("is PNB a good buy", { ...withHistory(rowsDown), getStockIntelligence: async () => down });
  assert.match(r.answer, /My view on PNB: Bearish/);
  assert.match(r.answer, /not automatically a bargain/);
  assert.match(r.answer, /one-day fall/);
});

test("conflicting signals are reported as Mixed", async () => {
  const mixed = { ...intel, priceMovement: { changePercent: -1 }, marketAnalysis: { available: true, marketChangePercent: 0.5, differenceFromMarket: -1.5 }, sectorComparison: { ...intel.sectorComparison, differenceFromSector: -1.2 } };
  const r = await ask("should i hold PNB", { ...withHistory(rowsUp), getStockIntelligence: async () => mixed });
  assert.match(r.answer, /My view on PNB: Mixed/);
  assert.match(r.answer, /no clear edge/);
});

test("missing history and fundamentals are stated as unknown, never invented", async () => {
  const r = await ask("should I buy PNB?", { getHistory: async () => { throw new Error("x"); }, getIndexHistory: async () => { throw new Error("x"); }, getFundamentals: async () => ({ metrics: null }) });
  assert.match(r.answer, /Fundamentals were not available/);
  assert.match(r.answer, /price history was not available/);
});

test("owning a lot of the stock is flagged as concentration risk", async () => {
  const r = await ask("should I buy more PNB?", { ...withHistory(rowsUp), getPortfolioRisk: async () => ({ concentration: [{ symbol: "PNB", percentage: 62 }] }) });
  assert.match(r.answer, /already 62% of your portfolio/);
});

test("dates are never truncated (19-Nov-2026, not 19-Nov-202)", () => {
  assert.strictEqual(engine.fmtDate("19-Nov-2026 18:25:16"), "19-Nov-2026");
  assert.strictEqual(engine.fmtDate("2026-11-19T10:00:00.000Z"), "19-Nov-2026");
  assert.strictEqual(engine.fmtDate(""), "");
});

test("an article from 14 days ago is older background coverage, not a recent headline", async () => {
  const r = await ask("Why did PNB move today?", { searchNews: async () => [{ title: "Kotak Neo article", source: "Kotak Neo", url: "https://n/old", publishedAt: daysAgo(14) }] });
  assert.match(r.answer, /Recent headlines:\*\* none from the last 7 days/);
  assert.match(r.answer, /Older coverage \(background only\)/);
  assert.ok(r.answer.indexOf("Older coverage") < r.answer.indexOf("Kotak Neo article"));
});

test("Teacher Mode concept has formula, example and a Wikipedia source", async () => {
  const r = await ask("Explain P/E ratio", {}, { mode: "teacher" });
  assert.match(r.answer, /Formula:\*\* P\/E = Share price ÷ Earnings per share/);
  assert.match(r.answer, /2,500 ÷ 100 = 25/);
  assert.strictEqual(r.sources[0].id, "S1");
  assert.match(r.sources[0].url, /^https:\/\/en\.wikipedia\.org\/wiki\//);
  assert.match(r.answer, /\[S1\]/);
});

test("unknown concept uses Wikipedia when reachable and degrades gracefully when not", async () => {
  const ok = await ask("what is a debenture", { lookupConcept: async () => ({ title: "Debenture", extract: "A debenture is a type of debt instrument.", url: "https://en.wikipedia.org/wiki/Debenture" }) });
  assert.match(ok.answer, /debt instrument/);
  assert.strictEqual(ok.sources[0].url, "https://en.wikipedia.org/wiki/Debenture");
  const down = await ask("what is a debenture", { lookupConcept: async () => { throw new Error("offline"); } });
  assert.match(down.answer, /don't have a reliable source/);
});

test("quiz: start, grade a right and a wrong answer, then continue", async () => {
  const start = await ask("Give me a quiz", {}, { mode: "teacher" });
  assert.ok(start.meta.quiz);
  const { QUESTIONS } = require("../chat/quiz");
  const cur = QUESTIONS.find((q) => q.id === start.meta.quiz);
  const right = await ask(cur.answer, {}, { state: start.meta });
  assert.match(right.answer, /Correct/);
  assert.ok(right.meta.quiz && right.meta.quiz !== cur.id);
  const wrongLetter = ["A", "B", "C", "D"].find((l) => l !== cur.answer);
  const wrong = await ask(wrongLetter, {}, { state: start.meta });
  assert.match(wrong.answer, /Not quite/);
  const stop = await ask("stop", {}, { state: right.meta });
  assert.match(stop.answer, /Quiz stopped/);
});

test("symbol resolution: owned stock, alias, lowercase ticker, company name; stop-words ignored", async () => {
  const d = deps();
  assert.strictEqual(await engine.resolveSymbol("why did tcs fall", { userId: 1, portfolioId: 1 }, d), "TCS");
  const d2 = deps({ db: fakeDb({ holdings: [], known: [] }) });
  assert.strictEqual(await engine.resolveSymbol("how is infosys doing", { userId: 1 }, d2), "INFY");
  const d3 = deps({ db: fakeDb({ holdings: [], known: ["PNB"] }) });
  assert.strictEqual(await engine.resolveSymbol("Why did the market fall for PNB", { userId: 1 }, d3), "PNB");
  const d4 = deps({ db: fakeDb({ holdings: [], known: [] }) });
  assert.strictEqual(await engine.resolveSymbol("why did it fall today", { userId: 1 }, d4), null);
});

test("a failing data source never crashes the chat or produces invented numbers", async () => {
  const r = await ask("How is my portfolio performing?", { getPortfolioAnalytics: async () => { throw new Error("db down"); } });
  assert.strictEqual(r.handled, true);
  assert.match(r.answer, /won't guess/);
});

test("open-ended chat is handed on (not answered with a canned welcome)", async () => {
  const r = await ask("tell me a joke about bankers");
  assert.strictEqual(r.handled, false);
});

test("calculator intent", async () => {
  const r = await ask("calculate 15% of 25000");
  assert.match(r.answer, /3,750/);
});
