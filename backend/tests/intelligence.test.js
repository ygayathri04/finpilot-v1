require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { analyzeReasoning } = require("../agents/reasoningAgent");
const { isRecentEvent, eventAgeDays } = require("../lib/eventFreshness");
const { findPeerGroup, GROUPS } = require("../data/peerGroups");

const NOW = Date.parse("2026-11-30T12:00:00Z");
const daysAgo = (d) => new Date(NOW - d * 86400000).toISOString();

test("event freshness: 7-day window", () => {
  assert.strictEqual(isRecentEvent({ publishedAt: daysAgo(2) }, NOW), true);
  assert.strictEqual(isRecentEvent({ publishedAt: daysAgo(45) }, NOW), false);
  assert.strictEqual(isRecentEvent({}, NOW), false);
  assert.ok(Math.abs(eventAgeDays({ publishedAt: daysAgo(3) }, NOW) - 3) < 1e-9);
});

const base = {
  symbol: "PNB",
  priceMovement: { changePercent: -0.68 },
  marketAnalysis: { available: true },
  companyAnalysis: { available: false },
};

test("an old earnings filing is background, not evidence for today's move", () => {
  const old = analyzeReasoning({ ...base, topEvent: { title: "Results", impact: "HIGH", confidence: "HIGH", relevanceScore: 80, publishedAt: new Date(Date.now() - 45 * 86400000).toISOString() } });
  assert.strictEqual(old.evidence.relevantEventAvailable, false);
  assert.strictEqual(old.evidence.olderEventOnly, true);
  assert.match(old.overallAssessment, /older than 7 days; it is background only/);
  assert.match(old.newsSignal, /background context/);
  const fresh = analyzeReasoning({ ...base, topEvent: { title: "Results", impact: "HIGH", confidence: "HIGH", relevanceScore: 80, publishedAt: new Date(Date.now() - 86400000).toISOString() } });
  assert.strictEqual(fresh.evidence.relevantEventAvailable, true);
  assert.match(fresh.overallAssessment, /recent company announcement/);
});

test("PNB is compared with public sector banks, and groups have no duplicates", () => {
  const g = findPeerGroup("pnb");
  assert.strictEqual(g.name, "Public sector banks");
  assert.ok(g.symbols.includes("SBIN") && !g.symbols.includes("HDFCBANK"));
  const all = GROUPS.flatMap((x) => x.symbols);
  assert.strictEqual(new Set(all).size, all.length);
  assert.strictEqual(findPeerGroup("UNKNOWNCO"), null);
});
