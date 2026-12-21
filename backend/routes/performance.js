
const express = require("express");
const router = express.Router();

const {
  compareStocks,
} = require("../services/performanceAnalyticsService");

// Compare historical performance using frontend history data.
router.post("/compare", (req, res) => {
  try {
    const { stocks } = req.body || {};

    const result = compareStocks(stocks);

    return res.json(result);
  } catch (error) {
    return res.status(400).json({
      error:
        error instanceof Error
          ? error.message
          : "Unable to calculate performance analytics.",
    });
  }
});

module.exports = router;
