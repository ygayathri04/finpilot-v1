require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { runChat, toContents } = require("../chat/agent");
const { chunkText } = require("../rag/store");

test("history is alternated, starts with user and ends with the new question", () => {
  const c = toContents(
    [{ role: "ai", text: "hi" }, { role: "user", text: "a" }, { role: "user", text: "b" }, { role: "ai", text: "ok" }, { role: "user", text: "dangling" }],
    "new?"
  );
  assert.strictEqual(c[0].role, "user");
  assert.strictEqual(c[c.length - 1].parts[0].text, "new?");
  for (let i = 1; i < c.length; i++) assert.notStrictEqual(c[i].role, c[i - 1].role);
});

test("agent calls a tool, feeds the result back, and returns only cited sources", async () => {
  const calls = [];
  let step = 0;
  const generateRaw = async ({ contents }) => {
    step++;
    if (step === 1) {
      return { text: "", functionCalls: [{ name: "get_stock_intelligence", args: { symbol: "TCS" } }], parts: [{ functionCall: { name: "get_stock_intelligence", args: { symbol: "TCS" } } }] };
    }
    const last = contents[contents.length - 1];
    const result = last.parts[0].functionResponse.response.result;
    calls.push(result);
    return { text: "TCS fell 2.5% while peers were flat [S1].", functionCalls: [], parts: [] };
  };
  const executors = {
    async get_stock_intelligence() {
      return { data: { change: -2.5 }, sources: [{ title: "Order win", url: "https://nse/x.pdf", publishedAt: "2026-11-27" }, { title: "Unused", url: "https://nse/y.pdf" }] };
    },
  };
  const out = await runChat({ userId: 1, portfolioId: 1, question: "why did TCS fall?" }, { generateRaw, executors });
  assert.deepStrictEqual(out.toolsUsed, ["get_stock_intelligence"]);
  assert.strictEqual(calls[0].change, -2.5);
  assert.deepStrictEqual(calls[0].source_ids, ["S1", "S2"]);
  assert.strictEqual(out.sources.length, 1);
  assert.strictEqual(out.sources[0].id, "S1");
  assert.strictEqual(out.sources[0].url, "https://nse/x.pdf");
});

test("a failing tool is reported to the model as unavailable, not thrown", async () => {
  let step = 0;
  const generateRaw = async ({ contents }) => {
    step++;
    if (step === 1) return { text: "", functionCalls: [{ name: "get_portfolio_summary", args: {} }], parts: [{ functionCall: { name: "get_portfolio_summary", args: {} } }] };
    const r = contents[contents.length - 1].parts[0].functionResponse.response.result;
    assert.match(r.error, /unavailable/i);
    return { text: "I couldn't load your portfolio right now.", functionCalls: [], parts: [] };
  };
  const out = await runChat({ userId: 1, portfolioId: 1, question: "q" }, { generateRaw, executors: { async get_portfolio_summary() { throw new Error("db down"); } } });
  assert.match(out.answer, /couldn't/);
});

test("agent stops after the step limit instead of looping forever", async () => {
  const generateRaw = async () => ({ text: "", functionCalls: [{ name: "calculate", args: { expression: "1+1" } }], parts: [{ functionCall: { name: "calculate", args: {} } }] });
  const out = await runChat({ userId: 1, portfolioId: 1, question: "q" }, { generateRaw, executors: { async calculate() { return { data: { result: 2 } }; } } });
  assert.ok(out.toolsUsed.length <= 5);
  assert.match(out.answer, /more steps/);
});

test("chunkText splits long text on sentence boundaries and drops empties", () => {
  assert.deepStrictEqual(chunkText(""), []);
  assert.strictEqual(chunkText("Short.").length, 1);
  const long = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} about the company results.`).join(" ");
  const chunks = chunkText(long, 300);
  assert.ok(chunks.length > 5);
  assert.ok(chunks.every((c) => c.length <= 340));
});
