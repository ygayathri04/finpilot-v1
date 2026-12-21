const express = require("express");
const { requireAuth, ownsPortfolio } = require("../middleware/auth");
const { getPortfolioRecommendations } = require("../services/portfolioService");

const router = express.Router();

router.get("/:portfolioId", requireAuth, ownsPortfolio(), async (req, res) => {
  try {
    res.json(await getPortfolioRecommendations(req.portfolio.id));
  } catch (error) {
    console.error("Recommendation engine error:", error);
    res.status(500).json({ error: "Failed to generate recommendations" });
  }
});

module.exports = router;
