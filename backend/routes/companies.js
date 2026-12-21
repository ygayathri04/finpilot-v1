const express = require("express");
const pool = require("../db");
const { rankCompanies } = require("../lib/searchRank");

const router = express.Router();

// Search NSE companies by ticker or company name
router.get("/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim().slice(0, 60);

    if (query.length < 1) {
      return res.json([]);
    }

    const { rows } = await pool.query(
      `SELECT symbol, company_name, sector, industry, basic_industry, macro_sector
       FROM company_metadata
       WHERE symbol ILIKE $1 OR company_name ILIKE $1
       LIMIT 200`,
      [`%${query}%`]
    );

    res.json(rankCompanies(rows, query).slice(0, 15));
  } catch (error) {
    console.error("Company search error:", error.message);

    res.status(500).json({
      error: "Failed to search companies",
    });
  }
});

module.exports = router;
