const express = require("express");
const pool = require("../db");
const { requireAuth } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rateLimit");
const llm = require("../llm/provider");

const router = express.Router();
const limiter = rateLimit({ windowMs: 60_000, max: 30, message: "You're sending messages too quickly. Please wait a moment." });

router.get("/status", requireAuth, (req, res) => {
  res.json({ builtIn: true, provider: llm.providerName(), generationConfigured: llm.isConfigured(), dataMode: true });
});

router.post("/chat", requireAuth, limiter, async (req, res) => {
  const question = typeof req.body?.question === "string" ? req.body.question.trim().slice(0, 2000) : "";
  if (!question) return res.status(400).json({ error: "Please enter a question." });

  const mode = req.body?.mode === "teacher" ? "teacher" : "assistant";
  const history = Array.isArray(req.body?.history) ? req.body.history : [];
  const rawState=req.body?.state;
  const state=rawState&&typeof rawState==="object"?{quiz:typeof rawState.quiz==="string"?rawState.quiz:null,quizCorrect:Number.isInteger(rawState.quizCorrect)?Math.max(0,Math.min(5,rawState.quizCorrect)):0,quizAsked:Array.isArray(rawState.quizAsked)?rawState.quizAsked.filter(x=>typeof x==="string").slice(-100):[]}:null;

  try {
    // The portfolio always comes from the authenticated user, never from the request.
    const { rows } = await pool.query("SELECT id FROM portfolios WHERE user_id = $1 ORDER BY id LIMIT 1", [req.user.id]);
    const portfolioId = rows[0]?.id ?? null;
    const mastery = (await pool.query('SELECT topic,attempts,correct FROM concept_mastery WHERE user_id=$1',[req.user.id])).rows;
    const base = { mastery, userId: req.user.id, portfolioId, question, history, mode, state };

    const agent = ['vocabulary','game','teacher','portfolio','simulator'].includes(req.body?.agent) ? req.body.agent : mode === 'teacher' ? 'teacher' : 'portfolio';
    const context = ['game','simulator','vocabulary'].includes(agent) && JSON.stringify(req.body?.context || {}).length <= 12000 ? req.body.context : null;
    const input={...base,agent,context,mastery};
    if(llm.isConfigured()){
      try {
        const result = await require('../chat/harness').runHarness(input);
        return res.json(result);
      } catch (err) {
        console.warn('[chat] hosted generation unavailable:',err.status||'error');
      }
    }
    return res.json(await require('../chat/dataAnswer').dataAnswer(input));
  } catch (error) {
    console.error("AI chat error:", error);
    return res.status(500).json({ error: "FinPilot could not answer right now. Please try again." });
  }
});

module.exports = router;
