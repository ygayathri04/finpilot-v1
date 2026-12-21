// Deterministic portfolio maths. No LLM touches these numbers.
const pool = require("../db");
const { getQuotes, normalizeSymbol } = require("./priceService");

const num = (v) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);

// ---------- pure functions (unit-tested) ----------

// holdings: [{symbol, quantity, average_price}], quotes: {SYMBOL: quote|null}
function computeAnalytics(portfolioId, holdings, quotes) {
  const rows = holdings.map((h) => {
    const symbol = normalizeSymbol(h.symbol);
    const quantity = Number(h.quantity);
    const averagePrice = Number(h.average_price);
    const invested = quantity * averagePrice;
    const quote = quotes[symbol] || null;
    const currentPrice = quote ? quote.price : null;
    const currentValue = currentPrice !== null ? quantity * currentPrice : null;
    const profitLoss = currentValue !== null ? currentValue - invested : null;
    const returnPercentage = profitLoss !== null && invested > 0 ? (profitLoss / invested) * 100 : null;
    const dayChange = quote && quote.change !== null ? quantity * quote.change : null;
    return {
      id: h.id ?? null,
      addedAt: h.created_at ?? null,
      symbol, quantity, averagePrice, currentPrice, invested, currentValue, profitLoss, returnPercentage,
      previousClose: quote ? quote.previousClose : null,
      dayChange,
      priceDate: quote ? quote.dataDate : null,
    };
  });

  const totalInvested = rows.reduce((t, r) => t + r.invested, 0);
  const priced = rows.filter((r) => r.currentValue !== null);
  const unpricedSymbols = [...new Set(rows.filter((r) => r.currentValue === null).map((r) => r.symbol))];

  // P/L is computed only over holdings that have a real price, so a missing quote can never
  // masquerade as a 100% loss.
  const pricedInvested = priced.reduce((t, r) => t + r.invested, 0);
  const totalCurrentValue = priced.reduce((t, r) => t + r.currentValue, 0);
  const totalProfitLoss = totalCurrentValue - pricedInvested;
  const returnPercentage = pricedInvested > 0 ? (totalProfitLoss / pricedInvested) * 100 : 0;

  const withDay = rows.filter((r) => r.dayChange !== null);
  const dayChange = withDay.reduce((t, r) => t + r.dayChange, 0);
  const prevValue = withDay.reduce((t, r) => t + r.quantity * r.previousClose, 0);

  return {
    portfolioId: Number(portfolioId),
    holdingsCount: rows.length,
    totalInvested,
    pricedInvested,
    pricedHoldingsCount: priced.length,
    totalCurrentValue,
    totalProfitLoss,
    returnPercentage,
    dayChange: withDay.length ? dayChange : null,
    dayChangePercent: withDay.length && prevValue > 0 ? (dayChange / prevValue) * 100 : null,
    dataComplete: unpricedSymbols.length === 0 && rows.length > 0,
    unpricedSymbols,
    priceSource: [...new Set(Object.values(quotes).filter(Boolean).map((q) => `${q.source} (${q.dataType === "LIVE_DELAYED" ? "live, ~15 min delay" : q.dataType === "LAST_CLOSE" ? "last close" : "end of day"})`))].join(" + ") || null,
    pricesAsOf: Object.values(quotes).filter(Boolean).map((q) => q.asOf || q.dataDate).filter(Boolean).sort().pop() || null,
    holdings: rows,
  };
}

// Combines lots of the same stock, flags concentration. Unpriced holdings are excluded from
// percentages (and reported) rather than counted as zero.
function computeRisk(portfolioId, holdings, quotes) {
  const grouped = {};
  for (const h of holdings) {
    const symbol = normalizeSymbol(h.symbol);
    const g = (grouped[symbol] ||= { symbol, quantity: 0, invested: 0 });
    g.quantity += Number(h.quantity);
    g.invested += Number(h.quantity) * Number(h.average_price);
  }

  const stocks = Object.values(grouped).map((g) => {
    const quote = quotes[g.symbol] || null;
    return {
      ...g,
      currentPrice: quote ? quote.price : null,
      currentValue: quote ? g.quantity * quote.price : null,
    };
  });

  const priced = stocks.filter((s) => s.currentValue !== null);
  const unpricedSymbols = stocks.filter((s) => s.currentValue === null).map((s) => s.symbol);
  const totalCurrentValue = priced.reduce((t, s) => t + s.currentValue, 0);

  const concentration = priced
    .map((s) => ({
      symbol: s.symbol,
      currentValue: s.currentValue,
      percentage: totalCurrentValue > 0 ? (s.currentValue / totalCurrentValue) * 100 : 0,
    }))
    .sort((a, b) => b.percentage - a.percentage);

  const riskFlags = [];
  for (const c of concentration) {
    if (c.percentage >= 60) riskFlags.push(`Very high exposure to ${c.symbol} (${c.percentage.toFixed(1)}%)`);
    else if (c.percentage >= 40) riskFlags.push(`High exposure to ${c.symbol} (${c.percentage.toFixed(1)}%)`);
  }
  if (stocks.length === 1) riskFlags.push("Portfolio is concentrated in a single stock");
  else if (stocks.length === 2) riskFlags.push("Portfolio has limited diversification");
  if (unpricedSymbols.length) riskFlags.push(`No current price for ${unpricedSymbols.join(", ")} - excluded from exposure %`);

  const largest = concentration[0]?.percentage ?? 0;
  let riskLevel = "LOW";
  if (largest >= 60 || stocks.length === 1) riskLevel = "HIGH";
  else if (largest >= 40 || stocks.length <= 2) riskLevel = "MEDIUM";
  if (stocks.length === 0) riskLevel = "LOW";

  return {
    portfolioId: Number(portfolioId),
    riskLevel,
    diversification: stocks.length,
    totalCurrentValue,
    concentration,
    riskFlags,
    unpricedSymbols,
    stocks: stocks.map((s) => ({ symbol: s.symbol, quantity: s.quantity, currentPrice: s.currentPrice, currentValue: s.currentValue })),
  };
}

function computeRecommendations(portfolioId, risk) {
  const recs = [];
  if (risk.concentration.length === 1) {
    recs.push({ type: "HIGH_RISK", title: "Portfolio is highly concentrated", message: "Your portfolio is invested in a single stock. Consider reviewing diversification across different companies or sectors." });
  }
  for (const s of risk.concentration) {
    if (s.percentage >= 60) {
      recs.push({ type: "HIGH_RISK", title: `High exposure to ${s.symbol}`, message: `${s.symbol} represents ${s.percentage.toFixed(1)}% of your portfolio value. This creates significant concentration risk.` });
    } else if (s.percentage >= 40) {
      recs.push({ type: "MEDIUM_RISK", title: `Large exposure to ${s.symbol}`, message: `${s.symbol} represents ${s.percentage.toFixed(1)}% of your portfolio value. Consider whether this level of exposure matches your investment strategy.` });
    }
  }
  if (risk.diversification === 1) {
    recs.push({ type: "DIVERSIFICATION", title: "Consider diversification", message: "Adding exposure to other companies or sectors could reduce dependence on a single investment." });
  } else if (risk.diversification === 2) {
    recs.push({ type: "DIVERSIFICATION", title: "Limited diversification", message: "Your portfolio contains only two different stocks. Consider reviewing whether additional diversification would be appropriate." });
  }
  if (risk.diversification === 0) {
    recs.push({ type: "INFO", title: "No holdings yet", message: "Add your first holding in My Stocks to see risk insights." });
  } else if (recs.length === 0) {
    recs.push({ type: "POSITIVE", title: "Portfolio looks reasonably diversified", message: "No major concentration risks were detected based on the current portfolio structure." });
  }
  const summary =
    risk.riskLevel === "HIGH"
      ? "Your portfolio currently has a high concentration risk. Review your exposure and consider whether greater diversification fits your investment goals."
      : risk.riskLevel === "MEDIUM"
        ? "Your portfolio has some concentration risk. Reviewing diversification may help reduce dependence on a small number of investments."
        : "Your portfolio currently shows relatively low concentration risk based on the available holdings.";
  return { portfolioId: Number(portfolioId), riskLevel: risk.riskLevel, summary, recommendations: recs };
}

// ---------- DB-backed wrappers ----------

async function loadHoldings(portfolioId) {
  const { rows } = await pool.query(
    "SELECT id, symbol, quantity, average_price, created_at FROM holdings WHERE portfolio_id = $1 ORDER BY id",
    [portfolioId]
  );
  return rows;
}

async function getPortfolioAnalytics(portfolioId) {
  const holdings = await loadHoldings(portfolioId);
  const quotes = await getQuotes(holdings.map((h) => h.symbol));
  return computeAnalytics(portfolioId, holdings, quotes);
}

async function getPortfolioRisk(portfolioId) {
  const holdings = await loadHoldings(portfolioId);
  const quotes = await getQuotes(holdings.map((h) => h.symbol));
  return computeRisk(portfolioId, holdings, quotes);
}

async function getPortfolioRecommendations(portfolioId) {
  return computeRecommendations(portfolioId, await getPortfolioRisk(portfolioId));
}

module.exports = {
  computeAnalytics, computeRisk, computeRecommendations,
  getPortfolioAnalytics, getPortfolioRisk, getPortfolioRecommendations, loadHoldings, num,
};
