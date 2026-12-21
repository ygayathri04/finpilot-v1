const express = require("express");
const pool = require("../db");
const { requireAuth, ownsPortfolio } = require("../middleware/auth");
const { normalizeSymbol, isValidSymbol } = require("../services/priceService");

const router = express.Router();
router.use(requireAuth);

function parseHolding(body) {
  const symbol = normalizeSymbol(body.symbol);
  const quantity = Number(body.quantity);
  const averagePrice = Number(body.average_price);
  if (body.symbol !== undefined && !isValidSymbol(symbol)) return { error: "Invalid stock symbol." };
  if (!Number.isFinite(quantity) || quantity <= 0) return { error: "Quantity must be greater than zero." };
  if (!Number.isFinite(averagePrice) || averagePrice < 0) return { error: "Average price must be zero or more." };
  return { symbol, quantity, averagePrice };
}

router.post("/", ownsPortfolio("body", "portfolio_id"), async (req, res) => {
  const parsed = parseHolding(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  try {
    const result = await pool.query(
      `INSERT INTO holdings (portfolio_id, symbol, quantity, average_price)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.portfolio.id, parsed.symbol, parsed.quantity, parsed.averagePrice]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to add holding" });
  }
});

router.get("/:portfolioId", ownsPortfolio(), async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM holdings WHERE portfolio_id = $1 ORDER BY id", [req.portfolio.id]);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch holdings" });
  }
});

router.put("/:id", async (req, res) => {
  const parsed = parseHolding({ ...req.body, symbol: undefined });
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  try {
    const result = await pool.query(
      `UPDATE holdings h SET quantity = $1, average_price = $2
       FROM portfolios p
       WHERE h.id = $3 AND h.portfolio_id = p.id AND p.user_id = $4
       RETURNING h.*`,
      [parsed.quantity, parsed.averagePrice, req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: "Holding not found" });
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update holding" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM holdings h USING portfolios p
       WHERE h.id = $1 AND h.portfolio_id = p.id AND p.user_id = $2
       RETURNING h.*`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: "Holding not found" });
    res.json({ message: "Holding removed successfully", holding: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to remove holding" });
  }
});

module.exports = router;
