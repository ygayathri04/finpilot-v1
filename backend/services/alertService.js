// Price-alert evaluation. Saving an alert and *firing* one are separate: this worker does the firing,
// writing a row to `notifications` and deactivating the alert.
const pool = require("../db");
const config = require("../config");
const { getQuotes, normalizeSymbol } = require("./priceService");

const ALERT_TYPES = ["price_above", "price_below", "change_above", "change_below"];

const fmt = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

// Pure. quote: {price, changePercent, dataDate} | null
function evaluateAlert(alert, quote) {
  if (!quote) return { triggered: false, reason: "no_price" };
  const target = alert.target_value === null || alert.target_value === undefined || alert.target_value === "" ? NaN : Number(alert.target_value);
  if (!Number.isFinite(target) || target <= 0) return { triggered: false, reason: "no_target" };
  const sym = alert.symbol;

  switch (alert.alert_type) {
    case "price_above":
      return quote.price >= target
        ? { triggered: true, message: `${sym} closed at ₹${fmt(quote.price)}, above your target of ₹${fmt(target)}.` }
        : { triggered: false };
    case "price_below":
      return quote.price <= target
        ? { triggered: true, message: `${sym} closed at ₹${fmt(quote.price)}, below your target of ₹${fmt(target)}.` }
        : { triggered: false };
    case "change_above": {
      const t = Math.abs(target);
      return quote.changePercent !== null && quote.changePercent >= t
        ? { triggered: true, message: `${sym} rose ${quote.changePercent.toFixed(2)}% (your alert: +${t}%).` }
        : { triggered: false };
    }
    case "change_below": {
      const t = Math.abs(target);
      return quote.changePercent !== null && quote.changePercent <= -t
        ? { triggered: true, message: `${sym} fell ${Math.abs(quote.changePercent).toFixed(2)}% (your alert: -${t}%).` }
        : { triggered: false };
    }
    default:
      return { triggered: false, reason: "unknown_type" };
  }
}

let running = false;

async function checkAlerts(userId = null) {
  if (running) return { skipped: true, noPrice: [] };
  running = true;
  try {
    const { rows: alerts } = userId
      ? await pool.query("SELECT * FROM alerts WHERE is_active = TRUE AND user_id = $1", [userId])
      : await pool.query("SELECT * FROM alerts WHERE is_active = TRUE");
    if (!alerts.length) return { checked: 0, fired: 0, noPrice: [] };

    const quotes = await getQuotes(alerts.map((a) => a.symbol));
    let fired = 0;
    const noPrice = [];

    for (const alert of alerts) {
      const quote = quotes[normalizeSymbol(alert.symbol)] || null;
      const result = evaluateAlert(alert, quote);
      if (!quote && !noPrice.includes(alert.symbol)) noPrice.push(alert.symbol);
      if (result.triggered) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          // Re-check is_active inside the transaction so overlapping runs can't double-fire.
          const upd = await client.query(
            "UPDATE alerts SET is_active = FALSE, triggered_at = NOW(), last_checked_at = NOW() WHERE id = $1 AND is_active = TRUE RETURNING id",
            [alert.id]
          );
          if (upd.rowCount) {
            await client.query(
              "INSERT INTO notifications (user_id, alert_id, symbol, message, price, data_date) VALUES ($1,$2,$3,$4,$5,$6)",
              [alert.user_id, alert.id, alert.symbol, result.message, quote.price, quote.dataDate]
            );
            fired += 1;
          }
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          console.error(`[alerts] failed to fire alert ${alert.id}:`, err.message);
        } finally {
          client.release();
        }
      } else {
        await pool.query("UPDATE alerts SET last_checked_at = NOW() WHERE id = $1", [alert.id]).catch(() => {});
      }
    }
    return { checked: alerts.length, fired, noPrice };
  } catch (err) {
    console.error("[alerts] worker error:", err.message);
    return { error: err.message };
  } finally {
    running = false;
  }
}

function startAlertWorker() {
  if (!config.alerts.enabled) {
    console.log("[alerts] worker disabled (ALERT_WORKER=false)");
    return null;
  }
  const timer = setInterval(checkAlerts, config.alerts.intervalMs);
  timer.unref();
  setTimeout(checkAlerts, 15_000).unref();
  console.log(`[alerts] worker running every ${Math.round(config.alerts.intervalMs / 1000)}s`);
  return timer;
}

module.exports = { ALERT_TYPES, evaluateAlert, checkAlerts, startAlertWorker };
