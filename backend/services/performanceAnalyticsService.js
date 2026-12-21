
const TRADING_DAYS = 252;

// Calculate daily percentage returns.
function calculateDailyReturns(history) {
  const sorted = [...history].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );

  const returns = [];

  for (let i = 1; i < sorted.length; i++) {
    const previous = Number(sorted[i - 1].close);
    const current = Number(sorted[i].close);

    if (
      Number.isFinite(previous) &&
      Number.isFinite(current) &&
      previous > 0 &&
      current > 0
    ) {
      returns.push({
        date: sorted[i].date,
        value: ((current - previous) / previous) * 100,
      });
    }
  }

  return returns;
}

// Calculate annualized historical volatility.
function calculateVolatility(dailyReturns) {
  if (dailyReturns.length < 2) return null;

  const values = dailyReturns.map((item) => item.value);

  const mean =
    values.reduce((sum, value) => sum + value, 0) /
    values.length;

  const variance =
    values.reduce(
      (sum, value) => sum + Math.pow(value - mean, 2),
      0
    ) / (values.length - 1);

  return Number(
    (Math.sqrt(variance) * Math.sqrt(TRADING_DAYS)).toFixed(2)
  );
}

// Calculate maximum peak-to-trough decline.
function calculateMaxDrawdown(history) {
  let peak = 0;
  let maxDrawdown = 0;

  for (const point of [...history].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  )) {
    const price = Number(point.close);

    if (!Number.isFinite(price) || price <= 0) continue;

    peak = Math.max(peak, price);

    const drawdown = ((price - peak) / peak) * 100;

    maxDrawdown = Math.min(maxDrawdown, drawdown);
  }

  return Number(maxDrawdown.toFixed(2));
}

// Calculate risk classification using historical volatility.
// These are descriptive thresholds, not investment ratings.
function classifyVolatility(volatility) {
  if (volatility === null) return "INSUFFICIENT_DATA";
  if (volatility < 20) return "LOW";
  if (volatility < 35) return "MODERATE";
  return "HIGH";
}

function analyzeStock(stock) {
  const history = [...(stock.history || [])]
    .filter(
      (point) =>
        Number.isFinite(Number(point.close)) &&
        Number(point.close) > 0 &&
        !Number.isNaN(new Date(point.date).getTime())
    )
    .sort(
      (a, b) => new Date(a.date) - new Date(b.date)
    );

  if (history.length < 3) {
    throw new Error(
      `Insufficient historical data for ${stock.symbol}`
    );
  }

  const firstPrice = Number(history[0].close);
  const lastPrice = Number(history[history.length - 1].close);

  const periodReturn =
    ((lastPrice - firstPrice) / firstPrice) * 100;

  const dailyReturns = calculateDailyReturns(history);

  const dailyValues = dailyReturns.map((item) => item.value);

  const averageDailyReturn =
    dailyValues.reduce((sum, value) => sum + value, 0) /
    dailyValues.length;

  const volatility = calculateVolatility(dailyReturns);

  const bestDay =
    dailyReturns.reduce((best, current) =>
      current.value > best.value ? current : best
    );

  const worstDay =
    dailyReturns.reduce((worst, current) =>
      current.value < worst.value ? current : worst
    );

  return {
    symbol: stock.symbol,
    observations: history.length,
    firstPrice,
    lastPrice,
    periodReturn: Number(periodReturn.toFixed(2)),
    averageDailyReturn: Number(averageDailyReturn.toFixed(4)),
    annualizedVolatility: volatility,
    maxDrawdown: calculateMaxDrawdown(history),
    bestDay: {
      date: bestDay.date,
      return: Number(bestDay.value.toFixed(2)),
    },
    worstDay: {
      date: worstDay.date,
      return: Number(worstDay.value.toFixed(2)),
    },
    riskClassification: classifyVolatility(volatility),
  };
}

function compareStocks(stocks) {
  if (!Array.isArray(stocks) || stocks.length < 2 || stocks.length > 3) {
    throw new Error("Compare between 2 and 3 stocks.");
  }

  const symbols = stocks.map((stock) =>
    String(stock.symbol || "").toUpperCase()
  );

  if (
    symbols.some((symbol) => !/^[A-Z0-9&.-]+$/.test(symbol)) ||
    new Set(symbols).size !== symbols.length
  ) {
    throw new Error("Invalid or duplicate stock symbols.");
  }

  const analyses = stocks.map(analyzeStock);

  // Find all stocks sharing the highest or lowest metric.
  const getTiedStocks = (items, key, direction = "highest") => {
    const valid = items.filter(
      (item) => Number.isFinite(item[key])
    );

    if (!valid.length) return [];

    const extreme = valid.reduce((value, item) =>
      direction === "highest"
        ? Math.max(value, item[key])
        : Math.min(value, item[key]),
      valid[0][key]
    );

    return valid
      .filter((item) => item[key] === extreme)
      .map((item) => item.symbol);
  };

  const bestPerformers = getTiedStocks(
    analyses,
    "periodReturn",
    "highest"
  );

  const lowestPerformers = getTiedStocks(
    analyses,
    "periodReturn",
    "lowest"
  );

  const leastVolatileStocks = getTiedStocks(
    analyses,
    "annualizedVolatility",
    "lowest"
  );

  const returns = analyses.map(
    (stock) => stock.periodReturn
  );

  const highestReturn = Math.max(...returns);
  const lowestReturn = Math.min(...returns);

  return {
    analysis: analyses,

    insights: {
      // A single symbol only when there is a clear winner.
      bestPerformer:
        bestPerformers.length === 1
          ? bestPerformers[0]
          : null,

      lowestPerformer:
        lowestPerformers.length === 1
          ? lowestPerformers[0]
          : null,

      leastVolatile:
        leastVolatileStocks.length === 1
          ? leastVolatileStocks[0]
          : null,

      // Arrays preserve all tied stocks.
      bestPerformers,
      lowestPerformers,
      leastVolatileStocks,

      hasReturnTie:
        bestPerformers.length > 1 ||
        lowestPerformers.length > 1,

      hasVolatilityTie:
        leastVolatileStocks.length > 1,

      returnDifference: Number(
        (highestReturn - lowestReturn).toFixed(2)
      ),
    },

    methodology: {
      volatility:
        "Sample standard deviation of daily returns annualized using sqrt(252).",

      drawdown:
        "Maximum peak-to-trough decline within the selected historical period.",

      riskClassification:
        "LOW <20%, MODERATE 20–35%, HIGH >=35% annualized historical volatility.",

      limitation:
        "Historical metrics do not predict future performance.",
    },
  };
}
module.exports = {
  calculateDailyReturns,
  calculateVolatility,
  calculateMaxDrawdown,
  classifyVolatility,
  analyzeStock,
  compareStocks,
};