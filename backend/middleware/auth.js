const { verifyToken } = require("../lib/auth");
const pool = require("../db");

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const payload = verifyToken(token);
  if (!payload || !Number.isInteger(payload.sub)) {
    return res.status(401).json({ error: "Please log in to continue." });
  }
  const {rows}=await pool.query("SELECT id,email,name,session_version FROM users WHERE id=$1",[payload.sub]);
  const user=rows[0];
  if(!user || (payload.ver ?? 0)!==user.session_version)return res.status(401).json({error:"Session expired. Please log in again."});
  req.user = { id: user.id, email: user.email, name: user.name };
  next();
}

// Returns the portfolio row if it belongs to the user, otherwise null.
async function getOwnedPortfolio(userId, portfolioId) {
  const id = Number(portfolioId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const { rows } = await pool.query(
    "SELECT id, user_id, name FROM portfolios WHERE id = $1 AND user_id = $2",
    [id, userId]
  );
  return rows[0] || null;
}

// Route guard for :portfolioId params (or body.portfolio_id).
function ownsPortfolio(source = "params", key = "portfolioId") {
  return async (req, res, next) => {
    try {
      const portfolio = await getOwnedPortfolio(req.user.id, req[source]?.[key]);
      if (!portfolio) return res.status(404).json({ error: "Portfolio not found." });
      req.portfolio = portfolio;
      next();
    } catch (err) {
      next(err);
    }
  };
}

// Route guard for :userId params - a user may only read their own data.
function isSelf(key = "userId") {
  return (req, res, next) => {
    if (Number(req.params[key]) !== req.user.id) {
      return res.status(403).json({ error: "You can only access your own data." });
    }
    next();
  };
}

module.exports = { requireAuth, ownsPortfolio, isSelf, getOwnedPortfolio };
