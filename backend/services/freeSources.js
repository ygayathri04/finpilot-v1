// Free, key-less information sources the chatbot can cite:
//   - Google News RSS   (recent headlines about a company / topic, India edition)
//   - Wikipedia         (definitions for Teacher Mode and general finance questions)
//   - Yahoo Finance     (NIFTY 50 / SENSEX / NIFTY Bank index levels)
const { fetchYahooQuote } = require("./priceService");

const UA = { "User-Agent": "Mozilla/5.0 (compatible; FinPilot/1.0)", Accept: "*/*" };

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " " };
const decode = (s) =>
  String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => ENTITIES[m])
    .replace(/<[^>]+>/g, "")
    .trim();

const tag = (block, name) => {
  const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(block);
  return m ? decode(m[1]) : "";
};

// Pure (unit-tested): RSS XML -> [{title, url, source, publishedAt}]
function parseRss(xml, limit = 6) {
  const items = [];
  for (const m of String(xml).matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    let title = tag(block, "title");
    const source = tag(block, "source");
    // Google News appends " - Publisher" to titles.
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    const url = tag(block, "link");
    const pub = tag(block, "pubDate");
    if (!title || !url) continue;
    const date = pub && !Number.isNaN(Date.parse(pub)) ? new Date(pub).toISOString() : null;
    items.push({ title, url, source: source || null, publishedAt: date });
    if (items.length >= limit) break;
  }
  return items;
}

async function searchNews(query, { limit = 6, days = 14 } = {}) {
  const q = `${String(query).slice(0, 120)} when:${days}d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10000), redirect: "error" });
  if (!res.ok) throw new Error(`Google News returned ${res.status}`);
  const xml = (await require("./newsService").readLimited(res, 1024*1024)).toString("utf8");
  if (!/<rss[\s>]/i.test(xml)) throw new Error("Unexpected Google News response");
  return parseRss(xml, limit);
}

// Pure: Wikipedia summary JSON -> {title, extract, url}
function parseWikiSummary(json) {
  if (!json || json.type === "disambiguation" || !json.extract) return null;
  return {
    title: json.title,
    extract: String(json.extract).slice(0, 900),
    url: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(json.title)}`,
  };
}

async function lookupConcept(term) {
  const t = String(term).trim().slice(0, 80);
  const search = await fetch(
    `https://en.wikipedia.org/w/api.php?action=opensearch&limit=3&format=json&search=${encodeURIComponent(t)}`,
    { headers: UA, signal: AbortSignal.timeout(8000) }
  );
  if (!search.ok) throw new Error(`Wikipedia search returned ${search.status}`);
  const [, titles] = await search.json();
  for (const title of titles || []) {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, {
      headers: UA, signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) continue;
    const summary = parseWikiSummary(await res.json());
    if (summary) return summary;
  }
  return null;
}

const INDICES = [
  { name: "NIFTY 50", yahoo: "^NSEI", symbol: "NIFTY50" },
  { name: "SENSEX", yahoo: "^BSESN", symbol: "SENSEX" },
  { name: "NIFTY Bank", yahoo: "^NSEBANK", symbol: "NIFTYBANK" },
];

async function getIndices() {
  const out = await Promise.allSettled(INDICES.map((i) => fetchYahooQuote(i.symbol, i.yahoo)));
  return INDICES.map((i, idx) => {
    const r = out[idx];
    if (r.status !== "fulfilled" || !r.value) return { name: i.name, available: false };
    const q = r.value;
    return {
      name: i.name, level: q.price, previous_close: q.previousClose,
      change_pct: q.changePercent, as_of: q.asOf || q.dataDate, type: q.dataType, source: "Yahoo Finance", available: true,
    };
  });
}

module.exports = { parseRss, parseWikiSummary, searchNews, lookupConcept, getIndices };
