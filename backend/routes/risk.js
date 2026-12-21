const express = require("express");
const { requireAuth, ownsPortfolio } = require("../middleware/auth");
const { getPortfolioRisk } = require("../services/portfolioService");

const router = express.Router();

router.get("/:portfolioId", requireAuth, ownsPortfolio(), async (req, res) => {
  try {
    res.json(await getPortfolioRisk(req.portfolio.id));
  } catch (error) {
    console.error("Risk analysis error:", error);
    res.status(500).json({ error: "Failed to calculate portfolio risk" });
  }
});

module.exports = router;
