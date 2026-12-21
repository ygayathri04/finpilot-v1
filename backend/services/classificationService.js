// Sector / industry classification for a stock.
// Order: database (cached) -> Yahoo Finance company profile (free) -> curated peer group.
// A successful Yahoo lookup is cached in company_metadata so it is only fetched once per stock.
const pool = require("../db");
const { findPeerGroup } = require("../data/peerGroups");

let client = null;
function yahoo() {
  if (!client) {
    const YahooFinance = require("yahoo-finance2").default;
    client = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
  }
  return client;
}

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

// Pure (unit-tested)
function fromProfile(profile) {
  if (!profile) return null;
  const macroSector = profile.sector || null;
  const industry = profile.industry || null;
  if (!macroSector && !industry) return null;
  return { macroSector, industry };
}

async function fetchYahooProfile(symbol) {
  const res = await withTimeout(
    yahoo().quoteSummary(`${symbol}.NS`, { modules: ["assetProfile"] }, { validateResult: false }),
    10000
  );
  return fromProfile(res?.assetProfile);
}

// Yahoo's "similar companies" - used as peers for stocks outside the curated groups.
async function getSimilarSymbols(symbol) {
  try {
    const res = await withTimeout(yahoo().recommendationsBySymbol(`${symbol}.NS`, {}, { validateResult: false }), 10000);
    const list = Array.isArray(res) ? res[0]?.recommendedSymbols : res?.recommendedSymbols;
    return (list || [])
      .map((r) => String(r.symbol || ""))
      .filter((s) => s.endsWith(".NS"))
      .map((s) => s.slice(0, -3))
      .filter((s) => s && s !== symbol)
      .slice(0, 10);
  } catch (err) {
    console.error(`[classification] similar companies failed for ${symbol}: ${err.message}`);
    return [];
  }
}

const memory = new Map();

async function getClassification(rawSymbol, deps = {}) {
  const symbol = String(rawSymbol).toUpperCase();
  const db = deps.db || pool;
  const fetchProfile = deps.fetchProfile || fetchYahooProfile;

  if (memory.has(symbol) && !deps.noMemory) return memory.get(symbol);

  let result = null;

  // 1. Already stored with an industry
  try {
    const { rows } = await db.query("SELECT macro_sector, industry FROM company_metadata WHERE symbol = $1", [symbol]);
    if (rows[0]?.industry) {
      result = { macroSector: rows[0].macro_sector, industry: rows[0].industry, source: "database" };
    }
  } catch (err) {
    console.error(`[classification] database read failed: ${err.message}`);
  }

  // 2. Yahoo Finance profile (cached back into the database)
  if (!result) {
    try {
      const profile = await fetchProfile(symbol);
      if (profile) {
        result = { ...profile, source: "Yahoo Finance" };
        await db
          .query(
            `INSERT INTO company_metadata (symbol, macro_sector, industry) VALUES ($1, $2, $3)
             ON CONFLICT (symbol) DO UPDATE SET macro_sector = EXCLUDED.macro_sector, industry = EXCLUDED.industry, last_updated = CURRENT_TIMESTAMP`,
            [symbol, profile.macroSector, profile.industry]
          )
          .catch((err) => console.error(`[classification] could not cache ${symbol}: ${err.message}`));
      }
    } catch (err) {
      console.error(`[classification] Yahoo profile failed for ${symbol}: ${err.message}`);
    }
  }

  // 3. Curated peer group
  if (!result) {
    const group = findPeerGroup(symbol);
    if (group) result = { macroSector: group.sector, industry: group.name, source: "FinPilot peer group" };
  }

  if (result && !deps.noMemory) memory.set(symbol, result);
  return result;
}

module.exports = { fromProfile, getClassification, getSimilarSymbols, fetchYahooProfile };
