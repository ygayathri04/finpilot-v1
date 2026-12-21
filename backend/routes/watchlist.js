const express = require("express");
const pool = require("../db");
const { requireAuth, isSelf } = require("../middleware/auth");
const { normalizeSymbol, isValidSymbol } = require("../services/priceService");

const router = express.Router();
router.use(requireAuth);

router.post("/", async (req, res) => {
  const symbol = normalizeSymbol(req.body?.symbol);
  if (!isValidSymbol(symbol)) return res.status(400).json({ error: "Invalid stock symbol." });
  try {
    const result = await pool.query(
      "INSERT INTO watchlist (user_id, symbol) VALUES ($1, $2) RETURNING *",
      [req.user.id, symbol]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: `${symbol} is already in your watchlist.` });
    console.error(error);
    res.status(500).json({ error: "Failed to add to watchlist" });
  }
});

router.get("/:userId", isSelf(), async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM watchlist WHERE user_id = $1 ORDER BY id", [req.user.id]);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch watchlist" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM watchlist WHERE id = $1 AND user_id = $2", [req.params.id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ error: "Not found in your watchlist" });
    res.json({ message: "Stock removed from watchlist" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to remove stock" });
  }
});

module.exports = router;
