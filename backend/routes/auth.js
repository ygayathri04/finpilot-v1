const express = require("express");
const pool = require("../db");
const { hashPassword, verifyPassword, signToken } = require("../lib/auth");
const { requireAuth } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rateLimit");

const router = express.Router();
const recovery=require("../lib/emailRecovery");
const recoverLimit=rateLimit({windowMs:15*60_000,max:12});
const limiter = rateLimit({ windowMs: 15 * 60_000, max: 30, message: "Too many attempts. Try again in a few minutes." });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function session(user, portfolio) {
  const token = signToken({ sub: user.id, email: user.email, name: user.name, ver: user.session_version ?? 0 });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email },
    portfolioId: portfolio ? portfolio.id : null,
  };
}

async function primaryPortfolio(userId) {
  const { rows } = await pool.query("SELECT id, name FROM portfolios WHERE user_id = $1 ORDER BY id LIMIT 1", [userId]);
  return rows[0] || null;
}

router.post("/register", limiter, async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const mobile=String(req.body?.mobile||"").trim();
  if(!/^\+[1-9]\d{7,14}$/.test(mobile))return res.status(400).json({error:"Enter a valid international mobile number, including country code."});

  if (name.length < 1 || name.length > 100) return res.status(400).json({ error: "Please enter your name." });
  if (!EMAIL_RE.test(email) || email.length > 150) return res.status(400).json({ error: "Please enter a valid email." });
  if (password.length < 8 || password.length > 200) return res.status(400).json({ error: "Password must be at least 8 characters." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const created = await client.query(
      "INSERT INTO users (name, email, password_hash,mobile) VALUES ($1, $2, $3,$4) RETURNING id, name, email,session_version",
      [name, email, hashPassword(password),mobile]
    );
    const user = created.rows[0];
    const pf = await client.query(
      "INSERT INTO portfolios (user_id, name) VALUES ($1, $2) RETURNING id, name",
      [user.id, "My Portfolio"]
    );
    await client.query("COMMIT");
    res.status(201).json(session(user, pf.rows[0]));
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23505") return res.status(409).json({ error: "An account with this email already exists." });
    console.error("register error:", err.message);
    res.status(500).json({ error: "Could not create your account." });
  } finally {
    client.release();
  }
});

router.post("/login", limiter, async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const { rows } = await pool.query("SELECT id, name, email, password_hash,session_version FROM users WHERE email = $1", [email]);
    const user = rows[0];
    // Same message for unknown email and wrong password.
    if (!user || password.length>200 || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }
    res.json(session(user, await primaryPortfolio(user.id)));
  } catch (err) {
    console.error("login error:", err.message);
    res.status(500).json({ error: "Could not log you in." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT id, name, email, mobile, (email_verified_at IS NOT NULL) AS email_verified FROM users WHERE id = $1", [req.user.id]);
    if (!rows[0]) return res.status(401).json({ error: "Account no longer exists." });
    const pf = await primaryPortfolio(req.user.id);
    res.json({ user: rows[0], portfolioId: pf ? pf.id : null });
  } catch (err) {
    res.status(500).json({ error: "Could not load your account." });
  }
});

router.get('/recovery-status', (_req,res)=>res.json({emailConfigured:recovery.configured()}));
router.post('/verify/request', requireAuth, recoverLimit, async(req,res)=>{
 if(!recovery.configured())return res.status(503).json({error:'Email delivery must be configured by the administrator.'});
 // Return before provider delivery, preventing delivery timing from exposing account existence.
 res.status(202).json({message:'If eligible, an email code will be sent. Wait at least one minute before requesting again.'});
 void recovery.issue(pool,req.user.id,'verify').catch(()=>{});
});
router.post('/verify/confirm', requireAuth, recoverLimit, async(req,res)=>{
 if(!await recovery.redeem(pool,req.user.id,'verify',req.body?.code))return res.status(400).json({error:'Invalid or expired code. Request a new one.'});
 res.json({message:'Email verified.'});
});
router.post('/forgot-password', recoverLimit, async(req,res)=>{
 if(!recovery.configured())return res.status(503).json({error:'Email recovery is not configured. Contact the administrator.'});
 const email=String(req.body?.email||'').trim().toLowerCase().slice(0,150);
 res.status(202).json({message:'If an eligible verified account exists, a code will be emailed. Check your inbox and spam folder.'});
 void (async()=>{const {rows}=await pool.query('SELECT id FROM users WHERE email=$1 AND email_verified_at IS NOT NULL',[email]);if(rows[0])await recovery.issue(pool,rows[0].id,'reset')})().catch(()=>{});
});
router.post('/reset-password',recoverLimit,async(req,res)=>{
 const {code,password,confirmPassword}=req.body||{};
 if(!recovery.passwordValid(password)||password!==confirmPassword)return res.status(400).json({error:'Enter matching passwords of 8–200 characters.'});
 const email=String(req.body?.email||'').trim().toLowerCase().slice(0,150);
 const {rows}=await pool.query('SELECT id FROM users WHERE email=$1 AND email_verified_at IS NOT NULL',[email]);
 if(!rows[0]||!await recovery.redeem(pool,rows[0].id,'reset',code,password))return res.status(400).json({error:'Invalid or expired code. Request a new one.'});
 res.json({message:'Password changed. Log in with your new password.'});
});
router.patch('/mobile',requireAuth,rateLimit({max:5}),async(req,res)=>{
 const mobile=String(req.body?.mobile||'').trim();if(!/^\+[1-9]\d{7,14}$/.test(mobile))return res.status(400).json({error:'Enter a valid international mobile number.'});
 await pool.query('UPDATE users SET mobile=$1 WHERE id=$2',[mobile,req.user.id]);res.json({message:'Mobile saved (not verified).'});
});
module.exports = router;
