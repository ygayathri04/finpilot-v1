
const YahooFinance = require("yahoo-finance2").default;
const yahooFinance = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
});

const pool = require("../db");

const TEJ_BASE_URL = require("../config").tejBaseUrl;

function getRaw(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object" && "raw" in value) {
    return value.raw ?? null;
  }
  return typeof value === "number" ? value : null;
}

function median(values) {
  const sorted = values
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  if (!sorted.length) return null;

  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function extractMetrics(result) {
  const price = result.price || {};
  const valuation = result.summaryDetail || {};
  const statistics = result.defaultKeyStatistics || {};
  const financial = result.financialData || {};

  return {
    currentPrice: getRaw(price.regularMarketPrice),
    trailingPE: getRaw(valuation.trailingPE),
    forwardPE: getRaw(valuation.forwardPE),
    priceToBook:
      getRaw(statistics.priceToBook) ??
      getRaw(valuation.priceToBook),
    eps: getRaw(statistics.trailingEps),
    forwardEPS: getRaw(statistics.forwardEps),
    roe: getRaw(financial.returnOnEquity),
    debtToEquity: getRaw(financial.debtToEquity),
    profitMargin: getRaw(financial.profitMargins),
    operatingMargin: getRaw(financial.operatingMargins),
    revenueGrowth: getRaw(financial.revenueGrowth),
    earningsGrowth: getRaw(financial.earningsGrowth),
    freeCashFlow: getRaw(financial.freeCashflow),
    totalRevenue: getRaw(financial.totalRevenue),
    totalDebt: getRaw(financial.totalDebt),
    currentRatio: getRaw(financial.currentRatio),
  };
}

async function getYahooMetrics(symbol) {
  const result = await yahooFinance.quoteSummary(
    `${symbol}.NS`,
    {
      modules: [
        "price",
        "summaryDetail",
        "defaultKeyStatistics",
        "financialData",
      ],
    }
  );

  return {
    companyName:
      result.price?.longName ||
      result.price?.shortName ||
      symbol,
    currency: result.price?.currency || "INR",
    metrics: extractMetrics(result),
  };
}

async function getCompanyClassification(symbol) {
  try {
    const result = await pool.query(
      `SELECT
         symbol,
         company_name,
         macro_sector,
         sector,
         industry,
         basic_industry
       FROM company_metadata
       WHERE symbol = $1`,
      [symbol]
    );

    return result.rows[0] || null;
  } catch (error) {
    console.error("Company classification error:", error.message);
    return null;
  }
}

async function getPeerComparison(symbol, company) {
  if (!company) {
    return {
      status: "UNAVAILABLE",
      peers: [],
      peerCount: 0,
      medianPE: null,
      medianROE: null,
    };
  }

  const columns = [
    "basic_industry",
    "industry",
    "sector",
  ];

  let candidates = [];

  try {
    for (const column of columns) {
      const value = company[column];

      if (!value) continue;

      const result = await pool.query(
        `SELECT symbol, company_name
         FROM company_metadata
         WHERE ${column} = $1
           AND symbol <> $2
         ORDER BY symbol
         LIMIT 8`,
        [value, symbol]
      );

      if (result.rows.length >= 3) {
        candidates = result.rows;
        break;
      }
    }

    if (!candidates.length) {
      return {
        status: "INSUFFICIENT_PEERS",
        peers: [],
        peerCount: 0,
        medianPE: null,
        medianROE: null,
      };
    }

    const peerResults = await Promise.all(
      candidates.map(async (candidate) => {
        try {
          const data = await getYahooMetrics(candidate.symbol);
          const m = data.metrics;

          return {
            symbol: candidate.symbol,
            companyName: candidate.company_name,
            pe: m.trailingPE,
            roe: m.roe,
          };
        } catch {
          return null;
        }
      })
    );

    const peers = peerResults.filter(Boolean);

    const validPE = peers
      .map(peer => peer.pe)
      .filter(value => value !== null && value > 0);

    const validROE = peers
      .map(peer => peer.roe)
      .filter(value => value !== null);

    return {
      status: validPE.length >= 3
        ? "AVAILABLE"
        : "INSUFFICIENT_PEERS",
      classification: {
        basicIndustry: company.basic_industry,
        industry: company.industry,
        sector: company.sector,
        macroSector: company.macro_sector,
      },
      peers,
      peerCount: peers.length,
      medianPE: median(validPE),
      medianROE: median(validROE),
    };
  } catch (error) {
    console.error("Peer comparison error:", error.message);

    return {
      status: "UNAVAILABLE",
      peers: [],
      peerCount: 0,
      medianPE: null,
      medianROE: null,
    };
  }
}

async function getCorporateActions(symbol) {
  try {
    const response = await fetch(
      `${TEJ_BASE_URL}/v1/actions/${encodeURIComponent(symbol)}`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!response.ok) {
      throw new Error(`TejHQ returned ${response.status}`);
    }

    const payload = await response.json();

    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.data)
        ? payload.data
        : [];

    const actions = rows
      .filter(action => action.ex_date || action.date)
      .map(action => ({
        type: String(action.type || "other").toLowerCase(),
        exDate: action.ex_date || action.date,
        recordDate: action.record_date || null,
        ratioNumerator: action.ratio_num ?? null,
        ratioDenominator: action.ratio_den ?? null,
        cashAmount: action.cash_amount ?? null,
        faceValueFrom: action.face_value_from ?? null,
        faceValueTo: action.face_value_to ?? null,
        description: action.raw_subject || "",
      }))
      .sort((a, b) =>
        String(b.exDate).localeCompare(String(a.exDate))
      );

    const shareBasisActions = actions.filter(action =>
      ["split", "bonus", "merger", "demerger"].includes(action.type)
    );

    return {
      status: "AVAILABLE",
      source: "TejHQ",
      checkedAt: new Date().toISOString(),
      actions,
      shareBasisActions,
      requiresPurchaseDateCheck: shareBasisActions.length > 0,
    };
  } catch (error) {
    console.error(
      `Corporate action lookup failed for ${symbol}:`,
      error.message
    );

    return {
      status: "UNAVAILABLE",
      source: "TejHQ",
      actions: [],
      shareBasisActions: [],
      requiresPurchaseDateCheck: true,
      error: error.message,
    };
  }
}

async function getFundamentals(symbol) {
  const normalizedSymbol = String(symbol || "")
    .trim()
    .toUpperCase()
    .replace(/\.NS$/, "");

  if (!/^[A-Z0-9&-]+$/.test(normalizedSymbol)) {
    throw new Error("Invalid NSE stock symbol");
  }

  try {
    const [companyData, classification, corporateActions] =
      await Promise.all([
        getYahooMetrics(normalizedSymbol),
        getCompanyClassification(normalizedSymbol),
        getCorporateActions(normalizedSymbol),
      ]);

    const peerComparison = await getPeerComparison(
      normalizedSymbol,
      classification
    );

    const metrics = companyData.metrics;

    const missingMetrics = Object.entries(metrics)
      .filter(([, value]) => value === null)
      .map(([key]) => key);

    const availableMetrics = Object.values(metrics)
      .filter(value => value !== null).length;

    const criticalMetricsAvailable =
      metrics.currentPrice !== null &&
      metrics.trailingPE !== null &&
      metrics.eps !== null &&
      metrics.roe !== null;

    return {
      symbol: normalizedSymbol,
      companyName: companyData.companyName,
      currency: companyData.currency,
      exchange: "NSE",
      source: "Yahoo Finance",
      fetchedAt: new Date().toISOString(),
      metrics,
      classification,
      peerComparison,
      corporateActions,
      dataQuality: criticalMetricsAvailable
        ? "PARTIAL"
        : availableMetrics > 0
          ? "LIMITED"
          : "INSUFFICIENT",
      availableMetrics,
      missingMetrics,
    };
  } catch (error) {
    console.error(
      `Fundamentals fetch failed for ${normalizedSymbol}:`,
      error.message
    );

    return {
      symbol: normalizedSymbol,
      source: "Yahoo Finance",
      fetchedAt: new Date().toISOString(),
      metrics: null,
      peerComparison: {
        status: "UNAVAILABLE",
        peers: [],
      },
      corporateActions: {
        status: "UNAVAILABLE",
        actions: [],
      },
      dataQuality: "UNAVAILABLE",
      error: error.message,
    };
  }
}

module.exports = {
  getFundamentals,
  getPeerComparison,
  getCorporateActions,
};
