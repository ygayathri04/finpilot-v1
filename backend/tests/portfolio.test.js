require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { computeAnalytics, computeRisk, computeRecommendations } = require("../services/portfolioService");
const { quoteFromHistory } = require("../services/priceService");

const q = (price, prev) => ({ price, previousClose: prev, change: price - prev, changePercent: ((price - prev) / prev) * 100, dataDate: "2026-11-27" });

test("analytics: totals, P/L and day change are exact", () => {
  const holdings = [
    { symbol: "TCS", quantity: 10, average_price: 3000 },
    { symbol: "INFY", quantity: 20, average_price: 1500 },
  ];
  const a = computeAnalytics(1, holdings, { TCS: q(3300, 3200), INFY: q(1400, 1450) });
  assert.strictEqual(a.totalInvested, 60000);
  assert.strictEqual(a.totalCurrentValue, 33000 + 28000);
  assert.strictEqual(a.totalProfitLoss, 1000);
  assert.ok(Math.abs(a.returnPercentage - (1000 / 60000) * 100) < 1e-9);
  assert.strictEqual(a.dayChange, 10 * 100 + 20 * -50);
  assert.strictEqual(a.dataComplete, true);
});

test("analytics: a missing price never shows up as a loss", () => {
  const holdings = [
    { symbol: "TCS", quantity: 10, average_price: 3000 },
    { symbol: "NOPRICE", quantity: 100, average_price: 500 },
  ];
  const a = computeAnalytics(1, holdings, { TCS: q(3300, 3300), NOPRICE: null });
  assert.strictEqual(a.dataComplete, false);
  assert.deepStrictEqual(a.unpricedSymbols, ["NOPRICE"]);
  assert.strictEqual(a.totalProfitLoss, 3000); // only TCS counted
  assert.strictEqual(a.holdings[1].profitLoss, null);
  assert.strictEqual(a.holdings[1].currentValue, null);
});

test("risk: groups lots, flags concentration, excludes unpriced from %", () => {
  const holdings = [
    { symbol: "TCS", quantity: 10, average_price: 100 },
    { symbol: "TCS", quantity: 10, average_price: 200 },
    { symbol: "INFY", quantity: 5, average_price: 100 },
    { symbol: "GHOST", quantity: 5, average_price: 100 },
  ];
  const r = computeRisk(1, holdings, { TCS: q(100, 100), INFY: q(100, 100), GHOST: null });
  assert.strictEqual(r.diversification, 3);
  assert.strictEqual(r.concentration[0].symbol, "TCS");
  assert.ok(Math.abs(r.concentration[0].percentage - (2000 / 2500) * 100) < 1e-9);
  assert.strictEqual(r.riskLevel, "HIGH");
  assert.deepStrictEqual(r.unpricedSymbols, ["GHOST"]);
  const recs = computeRecommendations(1, r);
  assert.ok(recs.recommendations.some((x) => x.type === "HIGH_RISK"));
});

test("recommendations: empty portfolio gives an info message, not 'diversified'", () => {
  const r = computeRisk(1, [], {});
  const recs = computeRecommendations(1, r);
  assert.strictEqual(recs.recommendations[0].type, "INFO");
});

test("quoteFromHistory: uses prev_close, falls back to previous row, handles single row", () => {
  const h = [{ date: "2026-11-26", close: 100 }, { date: "2026-11-27", close: 103, prev_close: 100 }];
  const quote = quoteFromHistory("X", h);
  assert.strictEqual(quote.changePercent, 3);
  assert.strictEqual(quoteFromHistory("X", [{ date: "d", close: 50 }]).previousClose, null);
  assert.strictEqual(quoteFromHistory("X", [{ date: "d", close: 50 }]).changePercent, null);
  assert.strictEqual(quoteFromHistory("X", []), null);
});
