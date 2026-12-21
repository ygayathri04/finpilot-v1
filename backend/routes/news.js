const express = require("express");
const pool = require("../db");
const { requireAuth } = require("../middleware/auth");
const { getCompanyNews } = require("../services/newsService");
const { analyzeNews } = require("../agents/newsAgent");

const router = express.Router();

// GET /api/news/personalized  (user comes from the auth token)
router.get("/personalized", requireAuth, async (req, res) => {
  const userId = req.user.id;

  try {
    // Fetch user's holdings and watchlist
    const [holdingsResult, watchlistResult] = await Promise.all([
      pool.query(
        `SELECT DISTINCT UPPER(h.symbol) AS symbol
         FROM holdings h
         JOIN portfolios p ON p.id = h.portfolio_id
         WHERE p.user_id = $1`,
        [userId]
      ),

      pool.query(
        `SELECT DISTINCT UPPER(symbol) AS symbol
         FROM watchlist
         WHERE user_id = $1`,
        [userId]
      ),
    ]);

    const holdings = holdingsResult.rows.map(row => row.symbol);
    const watchlist = watchlistResult.rows.map(row => row.symbol);

    const symbols = [
      ...new Set([...holdings, ...watchlist]),
    ];

    if (symbols.length === 0) {
      return res.json({
        news: [],
        holdings,
        watchlist,
        message: "Add stocks to your holdings or watchlist to personalize your news feed.",
      });
    }

    // Fetch news for every relevant stock
    const newsResults = await Promise.allSettled(
      symbols.map(async symbol => {
        const rawNews = await getCompanyNews(symbol, {strict: true});
        const analysis = await analyzeNews(rawNews, symbol);

        return (analysis.events || []).map(event => ({
          ...event,
          symbol,
          relevance: holdings.includes(symbol)
            ? "HOLDING"
            : "WATCHLIST",
        }));
      })
    );

    const failed = [];
    const news = newsResults
      .flatMap((result, index) => {
        if (result.status === "fulfilled") return result.value;
        console.error(`[news] failed for ${symbols[index]}:`, result.reason?.message || result.reason);
        failed.push(symbols[index]);
        return [];
      })
      .sort((a, b) => {
        return new Date(b.publishedAt || b.date || 0) -
               new Date(a.publishedAt || a.date || 0);
      });

    res.json({
      news,
      holdings,
      watchlist,
      symbols,
      failedSymbols: failed,
      total: news.length,
    });

  } catch (error) {
    console.error("Personalized News Error:", error);

    res.status(500).json({
      error: "Unable to fetch personalized news",
    });
  }
});

module.exports = router;