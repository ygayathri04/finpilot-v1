require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { fromProfile, getClassification } = require("../services/classificationService");

test("fromProfile needs a sector or an industry", () => {
  assert.deepStrictEqual(fromProfile({ sector: "Financial Services", industry: "Banks - Regional" }), { macroSector: "Financial Services", industry: "Banks - Regional" });
  assert.strictEqual(fromProfile({}), null);
  assert.strictEqual(fromProfile(null), null);
});

const opts = { noMemory: true };

test("uses the stored industry without calling Yahoo", async () => {
  let called = false;
  const db = { query: async () => ({ rows: [{ macro_sector: "Technology", industry: "IT Services" }] }) };
  const r = await getClassification("TCS", { ...opts, db, fetchProfile: async () => { called = true; } });
  assert.strictEqual(r.industry, "IT Services");
  assert.strictEqual(called, false);
});

test("fetches from Yahoo when missing and caches it in the database", async () => {
  const writes = [];
  const db = { query: async (sql, params) => { if (/INSERT/.test(sql)) { writes.push(params); return { rows: [] }; } return { rows: [{ macro_sector: null, industry: null }] }; } };
  const r = await getClassification("PNB", { ...opts, db, fetchProfile: async () => ({ macroSector: "Financial Services", industry: "Banks - Regional" }) });
  assert.strictEqual(r.source, "Yahoo Finance");
  assert.deepStrictEqual(writes[0], ["PNB", "Financial Services", "Banks - Regional"]);
});

test("falls back to the curated peer group when Yahoo fails, and to null when nothing is known", async () => {
  const db = { query: async () => ({ rows: [] }) };
  const fail = async () => { throw new Error("blocked"); };
  const r = await getClassification("PNB", { ...opts, db, fetchProfile: fail });
  assert.strictEqual(r.industry, "Public sector banks");
  assert.strictEqual(r.macroSector, "Financial Services");
  assert.strictEqual(await getClassification("NOSUCHCO", { ...opts, db, fetchProfile: fail }), null);
});
