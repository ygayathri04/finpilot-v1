// Minimal Gemini REST client (free tier). No SDK needed.
const config = require("../config");

const BASE = "https://generativelanguage.googleapis.com/v1beta";

function isConfigured() {
  return Boolean(config.llm.apiKey);
}

async function post(path, body) {
  const res = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": config.llm.apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(config.llm.timeoutMs),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// contents: Gemini-format [{role:'user'|'model', parts:[...]}]
// Returns {parts, text, functionCalls}
async function generateRaw({ system, contents, tools, temperature = 0.3, maxOutputTokens = 1024 }) {
  const body = {
    contents,
    generationConfig: { temperature, maxOutputTokens },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (tools?.length) body.tools = [{ functionDeclarations: tools }];

  const data = await post(`models/${config.llm.model}:generateContent`, body);
  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  return {
    parts,
    text: parts.filter((p) => p.text).map((p) => p.text).join("").trim(),
    functionCalls: parts.filter((p) => p.functionCall).map((p) => p.functionCall),
    finishReason: candidate?.finishReason,
  };
}

async function generateText(prompt, opts = {}) {
  const out = await generateRaw({ contents: [{ role: "user", parts: [{ text: prompt }] }], ...opts });
  return out.text;
}

function l2normalize(vec) {
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

// Embeds texts (batched). taskType: RETRIEVAL_DOCUMENT | RETRIEVAL_QUERY
async function embed(texts, taskType = "RETRIEVAL_DOCUMENT") {
  const dims = config.llm.embeddingDims;
  const out = [];
  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50);
    const data = await post(`models/${config.llm.embeddingModel}:batchEmbedContents`, {
      requests: batch.map((text) => ({
        model: `models/${config.llm.embeddingModel}`,
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: dims,
      })),
    });
    for (const e of data.embeddings || []) out.push(l2normalize(e.values));
  }
  if (out.length !== texts.length) throw new Error("Embedding count mismatch");
  return out;
}

module.exports = { isConfigured, generateRaw, generateText, embed };
