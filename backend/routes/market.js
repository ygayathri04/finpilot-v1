
const express = require("express");

const router = express.Router();

const { getQuote, fetchHistory } = require("../services/priceService");
const { getIndices } = require("../services/freeSources");

const ALLOWED_RANGES = {
  "1M": 30,
  "3M": 90,
  "6M": 180,
  "1Y": 365,
};

// GET /api/market/indices - NIFTY 50 / SENSEX / NIFTY Bank for the live ticker (free Yahoo data, cached 30s)
let indicesCache = { at: 0, data: null };
router.get("/indices", async (req, res) => {
  try {
    if (indicesCache.data && Date.now() - indicesCache.at < 30_000) return res.json(indicesCache.data);
    const indices = await getIndices();
    const payload = { indices, asOf: new Date().toISOString(), source: "Yahoo Finance" };
    if (indices.some((i) => i.available)) indicesCache = { at: Date.now(), data: payload };
    res.json(payload);
  } catch (error) {
    console.error("Indices error:", error.message);
    res.status(502).json({ error: "Index data unavailable right now." });
  }
});

// GET /api/market/:symbol
// Latest available end-of-day quote
router.get("/:symbol", async (req, res) => {
  try {
    const symbol = req.params.symbol.trim().toUpperCase();

    if (!/^[A-Z0-9&.-]+$/.test(symbol)) {
      return res.status(400).json({
        error: "Invalid stock symbol",
      });
    }

    // Live (Yahoo) first, labelled TejHQ end-of-day fallback. Never a guessed price.
    const quote = await getQuote(symbol);

    if (!quote) {
      return res.status(502).json({
        error: `No price available for ${symbol} from any provider.`,
        source: "none",
      });
    }

    let industryInfo = null;

    // Share Intelligence's cached classification rather than a separate fragile NSE request.
    if (req.query.industry === "1") {
      try { industryInfo = await require("../services/classificationService").getClassification(symbol); }
      catch (error) { console.error("Classification unavailable:",error.message); }
    }

    return res.json({
      symbol,
      price: quote.price,
      previousClose: quote.previousClose,
      change: quote.change,
      changePercent: quote.changePercent,
      currency: "INR",
      exchange: "NSE",
      marketState: quote.marketOpen ? "OPEN" : quote.dataType === "END_OF_DAY" ? "EOD" : "CLOSED",
      marketOpen: quote.marketOpen,
      dataDate: quote.dataDate,
      asOf: quote.asOf,
      dataType: quote.dataType,
      source: quote.source,
      timestamp: new Date().toISOString(),
      industryInfo,
    });
  } catch (error) {
    console.error("Market quote error:", error.message);

    return res.status(502).json({
      error: error.message,
      source: "none",
    });
  }
});

// GET /api/market/:symbol/history?range=1M
router.get("/:symbol/history", async (req, res) => {
  try {
    const symbol = req.params.symbol.trim().toUpperCase();

    const requestedRange = String(
      req.query.range || "1M"
    ).toUpperCase();

    const days = ALLOWED_RANGES[requestedRange];

    if (!/^[A-Z0-9&.-]+$/.test(symbol)) {
      return res.status(400).json({
        error: "Invalid stock symbol",
      });
    }

    if (!days) {
      return res.status(400).json({
        error: "Invalid range. Use 1M, 3M, 6M or 1Y.",
      });
    }

    const { rows, source: historySource } = await fetchHistory(symbol, days);

    const history = rows.map((row) => ({
      date: row.date,
      open: Number(row.open),
      high: Number(row.high),
      low: Number(row.low),
      close: Number(row.close),
      volume: Number(row.volume),
    }));

    if (history.length < 2) {
      return res.status(404).json({
        error: `Insufficient historical data for ${symbol}`,
      });
    }

    return res.json({
      symbol,
      range: requestedRange,
      currency: "INR",
      exchange: "NSE",
      source: historySource,
      dataType: "END_OF_DAY",
      latestDate: history[history.length - 1].date,
      history,
    });
  } catch (error) {
    console.error("Historical data error:", error.message);

    return res.status(502).json({
      error: error.message,
      source: "none",
    });
  }
});

module.exports = router;
