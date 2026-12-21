// Evidence-based, qualified opinions ("view") on a stock. Deterministic: every number comes from
// price history, the Intelligence pipeline or fundamentals. It never promises returns and never
// decides for the user - it states a view, the reasons, the risks, what is unknown, and a cautious verdict.

const r1 = (n) => Math.round(n * 10) / 10;
const pctText = (n) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
const has = (n) => n !== null && n !== undefined && Number.isFinite(Number(n));

// rows: [{date, close}] ascending. Pure.
function computeMomentum(rows, indexRows = null) {
  const closes = (rows || []).map((r) => Number(r.close)).filter((c) => c > 0);
  if (closes.length < 15) return null;
  const last = closes[closes.length - 1];
  const back = (n) => (closes.length > n ? closes[closes.length - 1 - n] : null);
  const ret = (from) => (from ? ((last - from) / from) * 100 : null);

  const base1m = back(21);
  const base3m = closes.length >= 55 ? closes[0] : null; // only claim "3 months" with enough history
  const last20 = closes.slice(-20);
  const sma20 = last20.reduce((a, b) => a + b, 0) / last20.length;
  const high = Math.max(...closes);

  let niftyRet1m = null;
  if (indexRows && indexRows.length > 22) {
    const ic = indexRows.map((r) => Number(r.close)).filter((c) => c > 0);
    const ilast = ic[ic.length - 1];
    const ibase = ic[ic.length - 1 - 21];
    niftyRet1m = ibase ? ((ilast - ibase) / ibase) * 100 : null;
  }

  return {
    ret1m: ret(base1m),
    ret3m: ret(base3m),
    aboveSma20: last > sma20,
    sma20,
    fromHighPct: ((last - high) / high) * 100,
    niftyRet1m,
    sessions: closes.length,
  };
}

// Collects signals. tone: +1 positive, -1 negative.
function collectSignals({ sym, intel, momentum }) {
  const signals = [];
  const add = (tone, text) => signals.push({ tone, text });

  if (momentum) {
    if (has(momentum.ret1m)) {
      if (momentum.ret1m >= 5) add(1, `${sym} is ${pctText(momentum.ret1m)} over the past month.`);
      else if (momentum.ret1m <= -5) add(-1, `${sym} is ${pctText(momentum.ret1m)} over the past month.`);
    }
    if (has(momentum.ret3m)) {
      if (momentum.ret3m >= 10) add(1, `${sym} is ${pctText(momentum.ret3m)} over about three months.`);
      else if (momentum.ret3m <= -10) add(-1, `${sym} is ${pctText(momentum.ret3m)} over about three months.`);
    }
    add(momentum.aboveSma20 ? 1 : -1, `The price is ${momentum.aboveSma20 ? "above" : "below"} its 20-day average (₹${momentum.sma20.toFixed(2)}).`);
    if (has(momentum.ret1m) && has(momentum.niftyRet1m)) {
      const rel = momentum.ret1m - momentum.niftyRet1m;
      if (rel >= 3) add(1, `Over the past month it beat NIFTY 50 by ${rel.toFixed(1)} points.`);
      else if (rel <= -3) add(-1, `Over the past month it lagged NIFTY 50 by ${Math.abs(rel).toFixed(1)} points.`);
    }
  }

  const ma = intel?.marketAnalysis;
  if (ma?.available && has(ma.differenceFromMarket)) {
    if (ma.differenceFromMarket >= 0.5) add(1, `Today it is outperforming NIFTY 50 by ${ma.differenceFromMarket.toFixed(2)} points.`);
    else if (ma.differenceFromMarket <= -0.5) add(-1, `Today it is underperforming NIFTY 50 by ${Math.abs(ma.differenceFromMarket).toFixed(2)} points.`);
  }
  const sc = intel?.sectorComparison;
  if (sc && has(sc.differenceFromSector) && sc.peers?.length) {
    const g = sc.classificationValue || sc.sector || "its peers";
    if (sc.differenceFromSector >= 0.5) add(1, `Today it is ahead of ${g} by ${sc.differenceFromSector.toFixed(2)} points.`);
    else if (sc.differenceFromSector <= -0.5) add(-1, `Today it is behind ${g} by ${Math.abs(sc.differenceFromSector).toFixed(2)} points.`);
  }
  return signals;
}

function viewFrom(signals) {
  const pos = signals.filter((s) => s.tone > 0).length;
  const neg = signals.filter((s) => s.tone < 0).length;
  if (pos + neg === 0) return { label: "Neutral", pos, neg };
  if (pos >= 3 && neg <= 1) return { label: "Bullish (short-term momentum)", pos, neg };
  if (neg >= 3 && pos <= 1) return { label: "Bearish (short-term momentum)", pos, neg };
  if (pos > 0 && neg > 0) return { label: "Mixed", pos, neg };
  return { label: pos > 0 ? "Mildly positive" : "Mildly negative", pos, neg };
}

function fundamentalsLines(f) {
  const m = f?.metrics;
  if (!m) return { lines: [], missing: ["valuation (P/E, P/B)", "profitability (ROE, margins)", "growth and debt"] };
  const lines = [];
  const missing = [];
  const add = (label, value, fmt) => (has(value) ? lines.push(`${label}: ${fmt(value)}`) : missing.push(label));
  add("P/E", m.trailingPE, (v) => v.toFixed(1));
  add("P/B", m.priceToBook, (v) => v.toFixed(2));
  add("ROE", m.roe, (v) => `${(v * 100).toFixed(1)}%`);
  add("Debt/Equity", m.debtToEquity, (v) => v.toFixed(0));
  add("Revenue growth", m.revenueGrowth, (v) => `${(v * 100).toFixed(1)}%`);
  add("Earnings growth", m.earningsGrowth, (v) => `${(v * 100).toFixed(1)}%`);
  return { lines, missing };
}

// ctx: { sym, intel, momentum, fundamentals, concentration (percent or null), isBank }
function buildOpinion({ sym, intel, momentum, fundamentals, concentration, isBank }) {
  const signals = collectSignals({ sym, intel, momentum });
  const view = viewFrom(signals);
  const positives = signals.filter((s) => s.tone > 0).map((s) => s.text);
  const negatives = signals.filter((s) => s.tone < 0).map((s) => s.text);
  const fl = fundamentalsLines(fundamentals);

  const risks = [];
  if (momentum && has(momentum.ret1m) && momentum.ret1m >= 10) risks.push(`A ${pctText(momentum.ret1m)} rise in a month can reverse; entering after a sharp rise carries extra risk.`);
  if (momentum && momentum.fromHighPct > -2) risks.push("The price is close to its recent high, so there is less room for error if sentiment turns.");
  const day = intel?.priceMovement?.changePercent;
  if (has(day) && day <= -3) risks.push(`A ${Math.abs(day).toFixed(1)}% one-day fall can signal news you haven't seen yet.`);
  if (negatives.length) risks.push("Some signals above are negative, so the view could weaken quickly.");
  if (has(concentration) && concentration >= 40) risks.push(`${sym} is already ${concentration.toFixed(0)}% of your portfolio, so adding more increases concentration risk.`);
  risks.push("A broad market fall, a surprise announcement or weak results can invalidate any short-term view.");

  const caution = isBank ? "asset quality (NPAs), net interest margin" : "earnings growth, debt";
  let verdict;
  if (view.label.startsWith("Bullish")) {
    verdict = `Short-term momentum looks positive. I would still be cautious about entering after a sharp rise. Before deciding, check valuation, ${caution} and whether it fits your risk tolerance and time horizon.`;
  } else if (view.label.startsWith("Bearish")) {
    verdict = `Short-term momentum looks weak. A falling price is not automatically a bargain - find out what changed (results, regulatory or sector news) and check whether your reasons for owning it still hold. ${isBank ? "For banks, asset quality is the key thing to check." : ""}`.trim();
  } else if (view.label === "Mixed") {
    verdict = "The signals conflict, so the evidence gives no clear edge either way. Waiting for clearer evidence, or keeping any position small, are common cautious approaches.";
  } else if (view.label === "Neutral") {
    verdict = "There is no strong signal either way right now.";
  } else {
    verdict = `The evidence leans ${view.label === "Mildly positive" ? "slightly positive" : "slightly negative"}, but not strongly enough to call a clear short-term direction.`;
  }

  const unknown = [];
  if (fl.missing.length) unknown.push(`${fl.missing.join(", ")} not available`);
  if (!momentum) unknown.push("price history was not available, so month-long momentum could not be measured");
  else if (!has(momentum.ret3m)) unknown.push("less than about three months of price history, so no 3-month trend");
  unknown.push("no intraday timing, so I can't tell if a move began before or after any announcement");
  unknown.push("your goals, risk tolerance, tax position and time horizon");

  const lines = [];
  lines.push(`**My view on ${sym}: ${view.label}**`, "");
  lines.push("**Why (short-term momentum):**");
  if (positives.length) lines.push(...positives.map((t) => `• ✅ ${t}`));
  if (negatives.length) lines.push(...negatives.map((t) => `• ⚠️ ${t}`));
  if (!signals.length) lines.push("• No clear positive or negative signals in the data I could get.");

  lines.push("", "**Long-term quality (different from momentum):**");
  if (fl.lines.length) lines.push(`• ${fl.lines.join(" · ")} (Yahoo Finance; a snapshot, not a valuation verdict)`);
  else lines.push("• Fundamentals were not available, so I can't judge long-term quality or valuation.");
  lines.push("• Momentum shows what the price has done, not whether the business is worth owning for years.");

  lines.push("", "**What could change this view:**", ...risks.map((r) => `• ${r}`));
  lines.push("", `**Verdict:** ${verdict}`);
  lines.push("", `**What I don't know:** ${unknown.join("; ")}.`);
  return { text: lines.join("\n"), view: view.label };
}

module.exports = { computeMomentum, collectSignals, viewFrom, buildOpinion, fundamentalsLines };
