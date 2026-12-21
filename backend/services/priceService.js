// Single source of truth for stock prices. Every part of the app (portfolio, risk, alerts, chat,
// intelligence) reads prices from here so numbers never disagree between pages.
//
// Provider order (PRICE_PROVIDER=auto):
//   1. Yahoo Finance (free, no key) - live during market hours, typically ~15 min delayed for NSE.
//   2. TejHQ end-of-day - used only if Yahoo fails, and the quote says so (source / dataType).
// If both fail we return null - never a guess.
const config = require("../config");

const CACHE_TTL_MS = 20_000;
const YAHOO_HOSTS = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
const YAHOO_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "application/json",
};
const cache = new Map();

function normalizeSymbol(symbol) {
  return String(symbol || "").trim().toUpperCase().replace(/\.NS$/, "");
}

function isValidSymbol(symbol) {
  return /^[A-Z0-9&.-]{1,20}$/.test(symbol);
}

async function fetchTejHistory(symbol, days = 90) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);
  const fmt = (d) => d.toISOString().slice(0, 10);

  const url = new URL(`${config.tejBaseUrl}/v1/ohlcv/nse/${encodeURIComponent(symbol)}`);
  url.searchParams.set("from", fmt(from));
  url.searchParams.set("to", fmt(to));

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`TejHQ returned ${response.status} for ${symbol}`);

  const payload = await response.json();
  const rows = Array.isArray(payload) ? payload : payload.data;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`No TejHQ data found for ${symbol}`);

  return rows
    .filter((r) => r.date && Number.isFinite(Number(r.close)) && Number(r.close) > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}


// ---------------------------------------------------------------------------
// Yahoo Finance (free). NSE symbols are "<SYMBOL>.NS"; indices look like "^NSEI".
// ---------------------------------------------------------------------------

async function yahooChart(yahooSymbol, range, interval) {
  let lastError;
  for (const host of YAHOO_HOSTS) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${range}&interval=${interval}&includePrePost=false`;
      const res = await fetch(url, { headers: YAHOO_HEADERS, signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`Yahoo returned ${res.status} for ${yahooSymbol}`);
      const json = await res.json();
      const result = json?.chart?.result?.[0];
      if (!result) throw new Error(`Yahoo has no data for ${yahooSymbol}`);
      return result;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

const isoDay = (unixSeconds, gmtoffset = 0) =>
  new Date((unixSeconds + gmtoffset) * 1000).toISOString().slice(0, 10);

// Pure (unit-tested): chart result (range=5d, interval=1d) -> quote.
function quoteFromYahoo(symbol, result, nowMs = Date.now()) {
  const meta = result?.meta || {};
  const price = Number(meta.regularMarketPrice);
  if (!Number.isFinite(price) || price <= 0) return null;

  const offset = Number(meta.gmtoffset) || 0;
  const stamps = result.timestamp || [];
  const closes = result.indicators?.quote?.[0]?.close || [];
  const bars = stamps
    .map((t, i) => ({ day: isoDay(t, offset), close: closes[i] }))
    .filter((b) => Number.isFinite(b.close) && b.close > 0);

  const marketTime = Number(meta.regularMarketTime) || null;
  const marketDay = marketTime ? isoDay(marketTime, offset) : null;

  // Previous close = the last completed session BEFORE the session that produced `price`.
  let previousClose = null;
  if (bars.length) {
    const before = bars.filter((b) => (marketDay ? b.day < marketDay : true));
    if (before.length) previousClose = before[before.length - 1].close;
  }
  if (previousClose === null && Number(meta.previousClose) > 0) previousClose = Number(meta.previousClose);

  const reg = meta.currentTradingPeriod?.regular;
  const nowSec = nowMs / 1000;
  const open = Boolean(reg && nowSec >= reg.start && nowSec <= reg.end);

  const change = previousClose !== null ? price - previousClose : null;
  return {
    symbol,
    price,
    previousClose,
    change,
    changePercent: previousClose ? (change / previousClose) * 100 : null,
    dataDate: marketDay,
    asOf: marketTime ? new Date(marketTime * 1000).toISOString() : null,
    marketOpen: open,
    dataType: open ? "LIVE_DELAYED" : "LAST_CLOSE",
    source: "Yahoo Finance",
    currency: meta.currency || "INR",
  };
}

async function fetchYahooQuote(symbol, yahooSymbol = `${symbol}.NS`) {
  return quoteFromYahoo(symbol, await yahooChart(yahooSymbol, "5d", "1d"));
}

// Daily rows {date, open, high, low, close, volume} for any Yahoo symbol (stocks ".NS", indices "^NSEI").
async function fetchYahooSeries(yahooSymbol, range = "3mo") {
  const result = await yahooChart(yahooSymbol, range, "1d");
  const q = result.indicators?.quote?.[0] || {};
  const offset = Number(result.meta?.gmtoffset) || 0;
  const rows = (result.timestamp || [])
    .map((t, i) => ({
      date: isoDay(t, offset),
      open: q.open?.[i], high: q.high?.[i], low: q.low?.[i], close: q.close?.[i], volume: q.volume?.[i] ?? 0,
    }))
    .filter((r) => Number.isFinite(r.close) && r.close > 0);
  if (!rows.length) throw new Error(`No Yahoo history for ${yahooSymbol}`);
  return rows;
}

// Daily history rows in the same shape as TejHQ rows.
async function fetchYahooHistory(symbol, days = 90) {
  const range = days <= 30 ? "1mo" : days <= 90 ? "3mo" : days <= 180 ? "6mo" : "1y";
  return fetchYahooSeries(`${symbol}.NS`, range);
}

// History with a labelled fallback: TejHQ first (your existing integration), then Yahoo.
async function fetchHistory(symbol, days = 90) {
  const errors = [];
  const order = config.priceProvider === "yahoo" ? ["yahoo"] : config.priceProvider === "tej" ? ["tej"] : ["tej", "yahoo"];
  for (const provider of order) {
    try {
      if (provider === "tej") return { rows: await fetchTejHistory(symbol, days), source: "TejHQ" };
      return { rows: await fetchYahooHistory(symbol, days), source: "Yahoo Finance" };
    } catch (err) {
      errors.push(err.message);
    }
  }
  throw new Error(errors.join(" | "));
}

// Pure: turn history rows into a quote. Exported for tests.
function quoteFromHistory(symbol, history) {
  if (!Array.isArray(history) || history.length === 0) return null;
  const latest = history[history.length - 1];
  const price = Number(latest.close);
  const previousClose =
    latest.prev_close != null && Number(latest.prev_close) > 0
      ? Number(latest.prev_close)
      : history.length > 1
        ? Number(history[history.length - 2].close)
        : null;
  const change = previousClose != null ? price - previousClose : null;
  const changePercent = previousClose ? (change / previousClose) * 100 : null;
  return {
    symbol,
    price,
    previousClose,
    change,
    changePercent,
    dataDate: latest.date,
    asOf: null,
    marketOpen: false,
    dataType: "END_OF_DAY",
    source: "TejHQ",
    currency: "INR",
  };
}

// Returns a quote, or null when the price is unavailable (never throws).
// The quote always says where it came from (source) and how fresh it is (dataType).
async function getQuote(rawSymbol) {
  const symbol = normalizeSymbol(rawSymbol);
  if (!isValidSymbol(symbol)) return null;

  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.quote;

  const order = config.priceProvider === "yahoo" ? ["yahoo"] : config.priceProvider === "tej" ? ["tej"] : ["yahoo", "tej"];
  let quote = null;
  for (const provider of order) {
    try {
      if (provider === "yahoo") {
        // One quick retry: Yahoo occasionally fails the first request under load.
        try {
          quote = await fetchYahooQuote(symbol);
        } catch {
          await new Promise((r) => setTimeout(r, 250));
          quote = await fetchYahooQuote(symbol);
        }
      } else {
        quote = quoteFromHistory(symbol, await fetchTejHistory(symbol, 14));
      }
      if (quote) break;
    } catch (err) {
      console.error(`[price] ${provider} failed for ${symbol}: ${err.message}`);
    }
  }
  if (quote) cache.set(symbol, { at: Date.now(), quote });
  return quote;
}

async function getQuotes(symbols) {
  const unique = [...new Set(symbols.map(normalizeSymbol))];
  const entries = await Promise.all(unique.map(async (s) => [s, await getQuote(s)]));
  return Object.fromEntries(entries);
}

module.exports = {
  normalizeSymbol, isValidSymbol, fetchTejHistory, fetchYahooHistory, fetchYahooSeries, fetchHistory,
  quoteFromHistory, quoteFromYahoo, fetchYahooQuote, getQuote, getQuotes,
};
