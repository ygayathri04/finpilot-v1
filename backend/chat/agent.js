// Tool-calling chat agent: the model decides which tools to call, code executes them, the model explains.
const llm = require("../llm/gemini");
const { declarations, buildExecutors } = require("./tools");
const { ASSISTANT, TEACHER } = require("./prompts");

const MAX_STEPS = 5;
const MAX_HISTORY = 8;

function toContents(history, question) {
  const turns = (Array.isArray(history) ? history : [])
    .slice(-MAX_HISTORY)
    .map((m) => ({
      role: m.role === "ai" || m.role === "assistant" || m.role === "model" ? "model" : "user",
      text: String(m.text || m.content || "").slice(0, 1500),
    }))
    .filter((m) => m.text);

  // Gemini requires strict user/model alternation starting with user.
  const merged = [];
  for (const t of turns) {
    const last = merged[merged.length - 1];
    if (last && last.role === t.role) last.parts[0].text += `\n${t.text}`;
    else merged.push({ role: t.role, parts: [{ text: t.text }] });
  }
  while (merged.length && merged[0].role !== "user") merged.shift();
  const last = merged[merged.length - 1];
  if (last && last.role === "user") merged.pop();
  merged.push({ role: "user", parts: [{ text: question }] });
  return merged;
}

// deps lets tests inject a fake model / executors.
async function runChat({ userId, portfolioId, question, history = [], mode = "assistant" }, deps = {}) {
  const generate = deps.generateRaw || llm.generateRaw;
  const executors = deps.executors || buildExecutors({ userId, portfolioId });
  const system = mode === "teacher" ? TEACHER : ASSISTANT;
  const contents = toContents(history, question);

  const sources = [];
  const toolsUsed = [];
  const registerSources = (list = []) => {
    const ids = [];
    for (const s of list) {
      let idx = sources.findIndex((x) => x.url === s.url);
      if (idx === -1) { sources.push({ ...s }); idx = sources.length - 1; }
      ids.push(`S${idx + 1}`);
    }
    return ids;
  };

  for (let step = 0; step < MAX_STEPS; step++) {
    const out = await generate({ system, contents, tools: declarations, temperature: mode === "teacher" ? 0.5 : 0.3 });

    if (!out.functionCalls.length) {
      const answer = out.text || "I couldn't put together an answer for that. Could you rephrase?";
      // Only return sources the answer actually cites.
      const cited = sources
        .map((s, i) => ({ id: `S${i + 1}`, ...s }))
        .filter((s) => answer.includes(`[${s.id}]`));
      return { answer, sources: cited, toolsUsed, mode };
    }

    contents.push({ role: "model", parts: out.parts });

    const responses = [];
    for (const call of out.functionCalls) {
      const exec = executors[call.name];
      toolsUsed.push(call.name);
      let payload;
      if (!exec) {
        payload = { error: `Unknown tool ${call.name}` };
      } else {
        try {
          const result = await exec(call.args || {});
          const ids = registerSources(result.sources);
          payload = ids.length ? { ...result.data, source_ids: ids, sources: result.sources.map((s, i) => ({ id: ids[i], title: s.title, date: s.publishedAt })) } : result.data;
        } catch (err) {
          console.error(`[chat] tool ${call.name} failed:`, err.message);
          payload = { error: `Tool failed: ${call.name}. Data is unavailable.` };
        }
      }
      responses.push({ functionResponse: { name: call.name, response: { result: payload } } });
    }
    contents.push({ role: "user", parts: responses });
  }

  return { answer: "That question needed more steps than I could complete. Try asking about one stock or one topic at a time.", sources: [], toolsUsed, mode };
}

module.exports = { runChat, toContents };
