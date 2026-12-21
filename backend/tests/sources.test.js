require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { parseRss, parseWikiSummary } = require("../services/freeSources");
const { quoteFromYahoo } = require("../services/priceService");
const { buildExecutors } = require("../chat/tools");

test("parseRss reads Google News items, strips publisher suffix and CDATA", () => {
  const xml = `<rss><channel><item><title><![CDATA[TCS wins big deal &amp; shares rise - Economic Times]]></title>
  <link>https://news.google.com/a</link><pubDate>Fri, 27 Nov 2026 10:00:00 GMT</pubDate><source url="https://et.com">Economic Times</source></item>
  <item><title>No link here</title></item></channel></rss>`;
  const items = parseRss(xml);
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].title, "TCS wins big deal & shares rise");
  assert.strictEqual(items[0].source, "Economic Times");
  assert.strictEqual(items[0].publishedAt, "2026-11-27T10:00:00.000Z");
});

test("parseWikiSummary ignores disambiguation and empty pages", () => {
  assert.strictEqual(parseWikiSummary({ type: "disambiguation", extract: "x" }), null);
  assert.strictEqual(parseWikiSummary(null), null);
  const ok = parseWikiSummary({ title: "P/E", extract: "The price-to-earnings ratio...", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/P/E" } } });
  assert.strictEqual(ok.url, "https://en.wikipedia.org/wiki/P/E");
});

const day = (s) => Math.floor(Date.parse(`${s}T04:00:00Z`) / 1000);

test("quoteFromYahoo: previous close is the last session BEFORE today's, live price from meta", () => {
  const result = {
    meta: { regularMarketPrice: 2520, regularMarketTime: day("2026-11-27") + 3600, gmtoffset: 19800, currency: "INR",
      currentTradingPeriod: { regular: { start: day("2026-11-27"), end: day("2026-11-27") + 23400 } } },
    timestamp: [day("2026-11-24"), day("2026-11-25"), day("2026-11-26"), day("2026-11-27")],
    indicators: { quote: [{ close: [2400, 2450, 2500, 2518] }] },
  };
  const q = quoteFromYahoo("RELIANCE", result, (day("2026-11-27") + 3600) * 1000);
  assert.strictEqual(q.price, 2520);
  assert.strictEqual(q.previousClose, 2500); // not 2450, not today's partial bar
  assert.ok(Math.abs(q.changePercent - 0.8) < 1e-9);
  assert.strictEqual(q.dataType, "LIVE_DELAYED");
  assert.strictEqual(q.source, "Yahoo Finance");
});

test("quoteFromYahoo: market closed uses last close label; bad data returns null", () => {
  const result = {
    meta: { regularMarketPrice: 100, regularMarketTime: day("2026-11-27"), gmtoffset: 19800,
      currentTradingPeriod: { regular: { start: day("2026-11-27"), end: day("2026-11-27") + 100 } } },
    timestamp: [day("2026-11-26"), day("2026-11-27")],
    indicators: { quote: [{ close: [98, 100] }] },
  };
  const q = quoteFromYahoo("X", result, (day("2026-11-28") + 99999) * 1000);
  assert.strictEqual(q.dataType, "LAST_CLOSE");
  assert.strictEqual(q.previousClose, 98);
  assert.strictEqual(quoteFromYahoo("X", { meta: {} }), null);
});

test("chat tools: free news + concept results become citable sources; failures say unavailable", async () => {
  const ex = buildExecutors({ userId: 1, portfolioId: 1 }, {
    getStockIntelligence: async () => ({}),
    searchNews: async () => [{ title: "Headline", url: "https://n/1", source: "ET", publishedAt: "2026-11-27T00:00:00Z" }],
    lookupConcept: async () => { throw new Error("offline"); },
    getIndices: async () => [{ name: "NIFTY 50", available: true, level: 25000.123, previous_close: 24900, change_pct: 0.4 }, { name: "SENSEX", available: false }],
  });
  const news = await ex.search_web_news({ query: "TCS" });
  assert.strictEqual(news.sources[0].url, "https://n/1");
  assert.match(news.data.note, /Headlines only/);
  const concept = await ex.lookup_concept({ term: "PE" });
  assert.match(concept.data.error, /unavailable/);
  const idx = await ex.get_market_indices();
  assert.strictEqual(idx.data.indices[0].level, 25000.12);
});
