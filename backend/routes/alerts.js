const express = require("express");
const pool = require("../db");
const { requireAuth, isSelf } = require("../middleware/auth");
const { normalizeSymbol, isValidSymbol } = require("../services/priceService");
const { ALERT_TYPES, checkAlerts } = require("../services/alertService");

const router = express.Router();
router.use(requireAuth);

// ---- notifications (alerts that actually fired) ----
router.get("/notifications/list", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50",
      [req.user.id]
    );
    res.json({ notifications: rows, unread: rows.filter((n) => !n.is_read).length });
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

router.post("/notifications/read", async (req, res) => {
  try {
    await pool.query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1", [req.user.id]);
    res.json({ message: "Notifications marked as read" });
  } catch (error) {
    res.status(500).json({ error: "Failed to update notifications" });
  }
});

// Run the evaluator now (also runs on a timer) - lets the UI refresh instantly after creating an alert.
router.post("/check-now", async (req, res) => {
  const result = await checkAlerts(req.user.id);
  if (result.error) return res.status(500).json({ error: `Alert check failed: ${result.error}` });
  res.json(result);
});

// Expose whether automatic checks are actually active.
router.get("/status",(_req,res)=>res.json({automatic:require("../config").alerts.enabled,intervalMs:require("../config").alerts.intervalMs}));

// ---- saved alerts ----
router.get("/:userId", isSelf(), async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM alerts WHERE user_id = $1 ORDER BY id DESC", [req.user.id]);
    res.json(result.rows);
  } catch (error) {
    console.error("Failed to fetch alerts:", error);
    res.status(500).json({ error: "Failed to fetch alerts" });
  }
});

router.post("/", async (req, res) => {
  const symbol = normalizeSymbol(req.body?.symbol);
  const alertType = String(req.body?.alert_type || "");
  const target = Number(req.body?.target_value);

  if (!isValidSymbol(symbol)) return res.status(400).json({ error: "Invalid stock symbol." });
  if (!ALERT_TYPES.includes(alertType)) return res.status(400).json({ error: `alert_type must be one of: ${ALERT_TYPES.join(", ")}` });
  if (!Number.isFinite(target) || target <= 0) return res.status(400).json({ error: "Enter a target value greater than zero." });

  try {
    const result = await pool.query(
      "INSERT INTO alerts (user_id, symbol, alert_type, target_value) VALUES ($1,$2,$3,$4) RETURNING *",
      [req.user.id, symbol, alertType, target]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Failed to create alert:", error);
    res.status(500).json({ error: "Failed to create alert" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE alerts SET is_active = $1 WHERE id = $2 AND user_id = $3 RETURNING *",
      [Boolean(req.body?.is_active), req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: "Alert not found" });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Failed to update alert:", error);
    res.status(500).json({ error: "Failed to update alert" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM alerts WHERE id = $1 AND user_id = $2 RETURNING id", [req.params.id, req.user.id]);
    if (!result.rows.length) return res.status(404).json({ error: "Alert not found" });
    res.json({ message: "Alert deleted" });
  } catch (error) {
    console.error("Failed to delete alert:", error);
    res.status(500).json({ error: "Failed to delete alert" });
  }
});

module.exports = router;
