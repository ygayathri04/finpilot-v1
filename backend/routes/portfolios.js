const express = require("express");
const pool = require("../db");
const { requireAuth, isSelf } = require("../middleware/auth");

const router = express.Router();

router.get("/:userId", requireAuth, isSelf(), async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM portfolios WHERE user_id = $1 ORDER BY id", [req.user.id]);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch portfolios" });
  }
});

module.exports = router;
