const express = require("express");
const { requireAuth, ownsPortfolio } = require("../middleware/auth");
const { getPortfolioAnalytics } = require("../services/portfolioService");

const router = express.Router();

router.get("/:portfolioId", requireAuth, ownsPortfolio(), async (req, res) => {
  try {
    res.json(await getPortfolioAnalytics(req.portfolio.id));
  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({ error: "Failed to calculate portfolio analytics" });
  }
});

module.exports = router;
