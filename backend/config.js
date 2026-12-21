// Loads environment variables once, from backend/.env (falls back to repo-root .env).
const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

for (const file of [path.join(__dirname, ".env"), path.join(__dirname, "..", ".env")]) {
  if (fs.existsSync(file)) {
    dotenv.config({ path: file });
    break;
  }
}

const isProd = process.env.NODE_ENV === "production";

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) {
    throw new Error("JWT_SECRET must be set in production.");
  }
  jwtSecret = require("crypto").randomBytes(32).toString("hex");
  console.warn("[config] JWT_SECRET not set - using a temporary secret. Logins reset on every restart.");
}

module.exports = {
  isProd,
  port: Number(process.env.PORT) || 5001,
  host: process.env.FINPILOT_HOST || "127.0.0.1",
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:5173")
    .split(",").map((s) => s.trim()).filter(Boolean),
  jwtSecret,
  jwtTtlSeconds: Number(process.env.JWT_TTL_SECONDS) || 60 * 60 * 24 * 7,
  db: {
    connectionString: process.env.DATABASE_URL || undefined,
    host: process.env.PGHOST || "localhost",
    port: Number(process.env.PGPORT) || 5432,
    database: process.env.PGDATABASE || "finpilot",
    user: process.env.PGUSER || "finpilot",
    password: process.env.PGPASSWORD || "finpilot_dev",
  },
  priceProvider: (process.env.PRICE_PROVIDER || "auto").toLowerCase(), // auto | yahoo | tej
  tejBaseUrl: process.env.TEJ_BASE_URL || "https://api.tejhq.dev",
  llm: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
    embeddingDims: Number(process.env.EMBEDDING_DIMS) || 768,
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 30000,
  },
  alerts: {
    intervalMs: Number(process.env.ALERT_CHECK_INTERVAL_MS) || 5 * 60 * 1000,
    enabled: process.env.ALERT_WORKER !== "false",
  },
  selfBaseUrl: `http://localhost:${Number(process.env.PORT) || 5001}`,
};
