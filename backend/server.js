const config = require("./config"); // loads .env first
const express = require("express");
const cors = require("cors");
const pool = require("./db");
const { requireAuth } = require("./middleware/auth");
const { startAlertWorker } = require("./services/alertService");
const { ensureSchema } = require("./lib/ensureSchema");
const { seedCompanies } = require("./lib/seedCompanies");

const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  next();
});

app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / curl (no Origin header) and the configured frontend origins.
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      return cb(new Error("Origin not allowed by CORS"));
    },
  })
);
app.use(express.json({ limit: "100kb" }));

// ---- public ----
app.use("/api/auth", require("./routes/auth"));
app.use("/api/market", require("./routes/market")); // market data is not user-specific
app.use("/api/sector", require("./routes/sector"));
app.use("/api/companies", require("./routes/companies"));
app.use("/api/performance", require("./routes/performance"));

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "up" });
  } catch {
    res.status(503).json({ status: "degraded", database: "down" });
  }
});

// ---- authenticated (each router also enforces ownership) ----
app.use("/api/intelligence", requireAuth, require("./routes/intelligence"));
app.use("/api/portfolios", require("./routes/portfolios"));
app.use("/api/holdings", require("./routes/holdings"));
app.use("/api/watchlist", require("./routes/watchlist"));
app.use("/api/alerts", require("./routes/alerts"));
app.use("/api/analytics", require("./routes/analytics"));
app.use("/api/risk", require("./routes/risk"));
app.use("/api/recommendations", require("./routes/recommendations"));
app.use("/api/news", require("./routes/news"));
app.use("/api/ai", require("./routes/ai"));
app.use("/api/learning", require("./routes/learning"));
app.use("/api/adaptive", require("./routes/adaptive"));
app.use("/api/adventure", require("./routes/adventure"));

app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.message === "Origin not allowed by CORS") return res.status(403).json({ error: err.message });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON request." });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request too large." });
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: "Something went wrong." });
});

if (require.main === module) {
  ensureSchema()
    .then(() => console.log("[db] schema is up to date"))
    .catch((err) => { console.error("[db] could not apply schema.sql:", err.message); process.exit(1); })
    .then(() => seedCompanies())
    .then((r) => console.log(r.skipped ? `[db] company list ready (${r.existing} companies)` : `[db] loaded ${r.inserted} NSE companies`))
    .catch((err) => console.error("[db] could not load company list:", err.message))
    .finally(() => {
      const server = app.listen(config.port, config.host, () => {
        console.log(`FinPilot API running on http://${config.host}:${config.port}`);
        startAlertWorker();
      });
      server.on("error", (err) => {
        console.error("[server] Could not listen:", err.message);
        process.exitCode = 1;
        void pool.end();
      });
    });
}

module.exports = app;
