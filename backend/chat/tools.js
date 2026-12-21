// Tools the chat agent may call. Every number comes from deterministic code or fetched data;
// the model only decides which tool to call and how to explain the result.
const pool = require("../db");
const { calculate } = require("./calculator");
const { getQuote, normalizeSymbol, isValidSymbol } = require("../services/priceService");
const { getPortfolioAnalytics, getPortfolioRisk } = require("../services/portfolioService");
const rag = require("../rag/store");
const free = require("../services/freeSources");

const declarations = [
  { name: "get_portfolio_summary", description: "The user's own portfolio: holdings, invested amount, current value, profit/loss, return %, today's change. Use for any question about 'my portfolio/holdings/returns'.", parameters: { type: "OBJECT", properties: {} } },
  { name: "get_portfolio_risk", description: "Concentration and diversification risk of the user's portfolio, with risk flags.", parameters: { type: "OBJECT", properties: {} } },
  { name: "get_watchlist", description: "Symbols on the user's watchlist.", parameters: { type: "OBJECT", properties: {} } },
  { name: "get_stock_quote", description: "Latest end-of-day price, previous close and % change for one NSE symbol.", parameters: { type: "OBJECT", properties: { symbol: { type: "STRING", description: "NSE ticker, e.g. TCS" } }, required: ["symbol"] } },
  { name: "get_stock_intelligence", description: "Stock Movement Intelligence for one NSE symbol: price move, comparison with NIFTY and sector peers, recent company announcements and an evidence-based explanation of why it moved. Use for 'why did X move/fall/rise' and 'should I be concerned about X'.", parameters: { type: "OBJECT", properties: { symbol: { type: "STRING" } }, required: ["symbol"] } },
  { name: "search_news", description: "Semantic search over stored company news and announcements. Optionally restrict to a symbol.", parameters: { type: "OBJECT", properties: { query: { type: "STRING" }, symbol: { type: "STRING" } }, required: ["query"] } },
  { name: "search_web_news", description: "FREE live search of recent news headlines (Google News, India edition) about a company, sector or market topic. Use it for 'what's happening with X', 'latest news', and to add context when explaining a price move.", parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "e.g. 'Reliance Industries' or 'RBI repo rate'" } }, required: ["query"] } },
  { name: "lookup_concept", description: "FREE definition lookup from Wikipedia for a finance or economics term (e.g. 'Price-to-earnings ratio', 'Repo rate'). Use in Teacher Mode and for 'what is X' questions; cite it.", parameters: { type: "OBJECT", properties: { term: { type: "STRING" } }, required: ["term"] } },
  { name: "get_market_indices", description: "Current NIFTY 50, SENSEX and NIFTY Bank levels and % change (free, from Yahoo Finance). Use for 'how is the market today' and to compare a stock with the market.", parameters: { type: "OBJECT", properties: {} } },
  { name: "search_companies", description: "Find NSE companies by name or ticker.", parameters: { type: "OBJECT", properties: { query: { type: "STRING" } }, required: ["query"] } },
  { name: "calculate", description: "Exact arithmetic. ALWAYS use this for any calculation instead of computing in your head.", parameters: { type: "OBJECT", properties: { expression: { type: "STRING", description: "e.g. (150*2450.5)-(150*2300)" } }, required: ["expression"] } },
];

const round = (n, d = 2) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? null : Number(Number(n).toFixed(d)));

function compactEvent(e) {
  return {
    title: e.displayTitle || e.title,
    type: e.type || e.category,
    date: e.publishedAt || e.date,
    impact: e.impact,
    why_it_matters: e.explanation || e.investorExplanation,
    url: e.attachment || e.url || null,
  };
}

// ctx: { userId, portfolioId }. Each executor returns { data, sources? }.
function buildExecutors(ctx, deps = {}) {
  const getIntel = deps.getStockIntelligence || require("../services/intelligenceService").getStockIntelligence;
  const ragSearch = deps.ragSearch || rag.search;
  const newsSearch = deps.searchNews || free.searchNews;
  const conceptLookup = deps.lookupConcept || free.lookupConcept;
  const indices = deps.getIndices || free.getIndices;

  return {
    async get_portfolio_summary() {
      const a = await getPortfolioAnalytics(ctx.portfolioId);
      return {
        data: {
          holdings: a.holdings.map((h) => ({
            symbol: h.symbol, quantity: h.quantity, average_price: round(h.averagePrice), current_price: round(h.currentPrice),
            invested: round(h.invested), current_value: round(h.currentValue), profit_loss: round(h.profitLoss), return_pct: round(h.returnPercentage),
          })),
          total_invested: round(a.totalInvested), total_current_value: round(a.totalCurrentValue),
          total_profit_loss: round(a.totalProfitLoss), return_pct: round(a.returnPercentage),
          day_change: round(a.dayChange), day_change_pct: round(a.dayChangePercent),
          prices_complete: a.dataComplete, symbols_without_price: a.unpricedSymbols,
          price_source: a.priceSource, prices_as_of: a.pricesAsOf,
          note: "Prices come from free sources (Yahoo Finance live/delayed, TejHQ end-of-day fallback). P/L covers only holdings that have a price.",
        },
      };
    },
    async get_portfolio_risk() {
      const r = await getPortfolioRisk(ctx.portfolioId);
      return { data: { risk_level: r.riskLevel, diversification_count: r.diversification, concentration: r.concentration.map((c) => ({ symbol: c.symbol, pct: round(c.percentage, 1) })), flags: r.riskFlags } };
    },
    async get_watchlist() {
      const { rows } = await pool.query("SELECT symbol FROM watchlist WHERE user_id = $1 ORDER BY id", [ctx.userId]);
      return { data: { symbols: rows.map((r) => r.symbol) } };
    },
    async get_stock_quote({ symbol }) {
      const s = normalizeSymbol(symbol);
      if (!isValidSymbol(s)) return { data: { error: "Invalid symbol" } };
      const q = await getQuote(s);
      if (!q) return { data: { error: `No price data available for ${s}. Do not estimate it.` } };
      return { data: { symbol: s, price: round(q.price), previous_close: round(q.previousClose), change_pct: round(q.changePercent), as_of: q.asOf || q.dataDate, source: q.source, type: q.dataType, market_open: q.marketOpen } };
    },
    async get_stock_intelligence({ symbol }) {
      const s = normalizeSymbol(symbol);
      if (!isValidSymbol(s)) return { data: { error: "Invalid symbol" } };
      const i = await getIntel(s);
      const events = (i.news || []).slice(0, 5).map(compactEvent);
      return {
        data: {
          symbol: s,
          price_movement: i.priceMovement,
          vs_market: i.marketAnalysis,
          vs_sector: i.sectorComparison ? { sector: i.sectorComparison.sector, sector_avg_change_pct: i.sectorComparison.sectorAverageChangePercent, difference: i.sectorComparison.differenceFromSector, peers: (i.sectorComparison.peers || []).slice(0, 5), verdict: i.sectorComparison.comparison } : null,
          company_analysis: i.companyAnalysis,
          cause_assessment: i.causeAssessment,
          confidence: i.confidence,
          top_event: i.topEvent ? compactEvent(i.topEvent) : null,
          recent_events: events,
          missing_data_rule: "If a field is null/unavailable, say it is unavailable. Never claim an announcement caused the move unless the evidence says so.",
        },
        sources: events.filter((e) => e.url).map((e) => ({ title: e.title, url: e.url, publishedAt: e.date })),
      };
    },
    async search_news({ query, symbol }) {
      const hits = await ragSearch(query, { symbols: symbol ? [normalizeSymbol(symbol)] : [], k: 5 });
      if (!hits.length) return { data: { results: [], note: "No stored news matched. Try get_stock_intelligence for live announcements." } };
      return {
        data: { results: hits.map((h) => ({ symbol: h.symbol, title: h.title, excerpt: h.content.slice(0, 400), date: h.published_at, url: h.source_url })) },
        sources: hits.filter((h) => h.source_url).map((h) => ({ title: h.title || h.symbol, url: h.source_url, publishedAt: h.published_at })),
      };
    },
    async search_web_news({ query }) {
      const q = String(query || "").trim();
      if (!q) return { data: { results: [] } };
      let items;
      try {
        items = await newsSearch(q, { limit: 6 });
      } catch (e) {
        return { data: { error: "News search is unavailable right now. Say so; do not invent headlines." } };
      }
      if (!items.length) return { data: { results: [], note: "No recent headlines found." } };
      return {
        data: { results: items.map((i) => ({ headline: i.title, publisher: i.source, date: i.publishedAt })), note: "Headlines only - you have not read the articles. Do not state details beyond the headline." },
        sources: items.map((i) => ({ title: `${i.title}${i.source ? ` (${i.source})` : ""}`, url: i.url, publishedAt: i.publishedAt })),
      };
    },
    async lookup_concept({ term }) {
      let hit;
      try {
        hit = await conceptLookup(term);
      } catch {
        return { data: { error: "Concept lookup is unavailable right now. Explain from general knowledge and say no source was available." } };
      }
      if (!hit) return { data: { found: false, note: "No Wikipedia article matched. Explain from general knowledge and say no source was available." } };
      return { data: { found: true, title: hit.title, summary: hit.extract }, sources: [{ title: `${hit.title} - Wikipedia`, url: hit.url }] };
    },
    async get_market_indices() {
      const list = await indices();
      const ok = list.filter((i) => i.available);
      return {
        data: { indices: list.map((i) => (i.available ? { ...i, level: round(i.level), previous_close: round(i.previous_close), change_pct: round(i.change_pct) } : i)), note: ok.length ? "Free Yahoo Finance data; may be ~15 min delayed." : "Index data unavailable. Do not estimate." },
      };
    },
    async search_companies({ query }) {
      const q = String(query || "").trim().slice(0, 60);
      if (!q) return { data: { results: [] } };
      const { rows } = await pool.query(
        `SELECT symbol, company_name, sector FROM company_metadata WHERE symbol ILIKE $1 OR company_name ILIKE $1 ORDER BY (UPPER(symbol) = UPPER($2)) DESC, company_name LIMIT 8`,
        [`%${q}%`, q]
      );
      return { data: { results: rows } };
    },
    async calculate({ expression }) {
      try {
        return { data: { expression, result: calculate(expression) } };
      } catch (e) {
        return { data: { error: e.message } };
      }
    },
  };
}

module.exports = { declarations, buildExecutors };
