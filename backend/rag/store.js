// Retrieval-Augmented Generation store on pgvector. Entirely optional: if the table or the
// embedding key is missing, every function degrades to a no-op / empty result.
const crypto = require("crypto");
const pool = require("../db");
const llm = require("../llm/gemini");

let available = null; // cached after first check

async function isAvailable() {
  if (!llm.isConfigured()) return false;
  if (available !== null) return available;
  try {
    const { rows } = await pool.query("SELECT to_regclass('public.news_chunks') AS t");
    available = Boolean(rows[0]?.t);
  } catch {
    available = false;
  }
  if (!available) console.warn("[rag] disabled: news_chunks table not found (run `npm run migrate` on a pgvector database).");
  return available;
}

const hash = (s) => crypto.createHash("sha1").update(s).digest("hex");

// Split long text into ~900-char chunks on sentence boundaries. Pure; unit-tested.
function chunkText(text, max = 900) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= max) return [clean];
  const sentences = clean.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) || [clean];
  const chunks = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + s).length > max && cur) {
      chunks.push(cur.trim());
      cur = "";
    }
    cur += s + " ";
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

// events: analysed news events from the News Agent.
async function ingestEvents(symbol, events) {
  if (!(await isAvailable()) || !Array.isArray(events) || !events.length) return 0;
  const sym = String(symbol).toUpperCase();

  const items = [];
  for (const ev of events.slice(0, 25)) {
    const title = ev.displayTitle || ev.title || ev.subject || "";
    const body = [ev.summary, ev.description, ev.explanation, ev.investorExplanation].filter(Boolean).join(" ");
    for (const chunk of chunkText(`${title}. ${body}`)) {
      if (chunk.length < 30) continue;
      items.push({
        symbol: sym, title, content: chunk,
        url: ev.attachment || ev.url || ev.link || null,
        category: ev.type || ev.category || null,
        published: ev.publishedAt || ev.date || null,
        hash: hash(`${sym}|${chunk}`),
      });
    }
  }
  if (!items.length) return 0;

  const { rows: existing } = await pool.query(
    "SELECT content_hash FROM news_chunks WHERE content_hash = ANY($1)", [items.map((i) => i.hash)]
  );
  const have = new Set(existing.map((r) => r.content_hash.trim()));
  const fresh = items.filter((i) => !have.has(i.hash));
  if (!fresh.length) return 0;

  const vectors = await llm.embed(fresh.map((i) => `${i.title}\n${i.content}`), "RETRIEVAL_DOCUMENT");
  for (let i = 0; i < fresh.length; i++) {
    const it = fresh[i];
    const published = it.published && !Number.isNaN(Date.parse(it.published)) ? new Date(it.published) : null;
    await pool.query(
      `INSERT INTO news_chunks (symbol, title, content, source_url, category, published_at, content_hash, embedding)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::vector) ON CONFLICT (content_hash) DO NOTHING`,
      [it.symbol, it.title, it.content, it.url, it.category, published, it.hash, `[${vectors[i].join(",")}]`]
    );
  }
  return fresh.length;
}

// Semantic search, optionally restricted to tickers (e.g. the user's holdings).
async function search(query, { symbols = [], k = 5 } = {}) {
  if (!(await isAvailable())) return [];
  const [vec] = await llm.embed([query], "RETRIEVAL_QUERY");
  const syms = symbols.map((s) => String(s).toUpperCase());
  const { rows } = await pool.query(
    `SELECT id, symbol, title, content, source_url, category, published_at,
            1 - (embedding <=> $1::vector) AS score
     FROM news_chunks
     WHERE ($2::text[] IS NULL OR cardinality($2::text[]) = 0 OR symbol = ANY($2))
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    [`[${vec.join(",")}]`, syms, Math.min(k, 10)]
  );
  // De-duplicate near-identical chunks from the same source so the model never sees repeats.
  const seen = new Set();
  return rows.filter((r) => {
    const key = `${r.source_url || ""}|${r.content.slice(0, 80)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = { isAvailable, chunkText, ingestEvents, search };
