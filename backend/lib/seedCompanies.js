// Loads the NSE company list (database/india_stock_metadata.csv) into company_metadata.
// Runs automatically on server start when the table is empty, or manually: npm run seed
const fs = require("fs");
const path = require("path");
const pool = require("../db");

const CSV_PATH = path.join(__dirname, "..", "..", "database", "india_stock_metadata.csv");

// Minimal CSV line parser that understands quoted fields containing commas.
function parseLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

// Pure (unit-tested): CSV text -> unique NSE rows [{symbol, name, sector}]
function parseCompaniesCsv(text) {
  const lines = String(text).replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const header = parseLine(lines[0]).map((h) => h.trim().toLowerCase());
  const col = (n) => header.indexOf(n);
  const [iName, iTicker, iMarket, iSector] = ["name", "ticker", "market", "sector"].map(col);
  if (iTicker < 0 || iName < 0) return [];

  const bySymbol = new Map();
  for (const line of lines.slice(1)) {
    const f = parseLine(line);
    const market = (f[iMarket] || "").trim().toUpperCase();
    const symbol = (f[iTicker] || "").trim().toUpperCase();
    if (market !== "NSE" || !symbol) continue;
    bySymbol.set(symbol, { symbol, name: (f[iName] || "").trim(), sector: (f[iSector] || "").trim() || null });
  }
  return [...bySymbol.values()];
}

async function seedCompanies({ force = false } = {}) {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM company_metadata");
  if (rows[0].n > 0 && !force) return { skipped: true, existing: rows[0].n };
  if (!fs.existsSync(CSV_PATH)) throw new Error(`Company CSV not found at ${CSV_PATH}`);

  const companies = parseCompaniesCsv(fs.readFileSync(CSV_PATH, "utf8"));
  for (let i = 0; i < companies.length; i += 500) {
    const batch = companies.slice(i, i + 500);
    await pool.query(
      `INSERT INTO company_metadata (symbol, company_name, sector)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
       ON CONFLICT (symbol) DO UPDATE
         SET company_name = EXCLUDED.company_name, sector = EXCLUDED.sector, last_updated = CURRENT_TIMESTAMP`,
      [batch.map((c) => c.symbol), batch.map((c) => c.name), batch.map((c) => c.sector)]
    );
  }
  return { skipped: false, inserted: companies.length };
}

module.exports = { parseCompaniesCsv, parseLine, seedCompanies };
