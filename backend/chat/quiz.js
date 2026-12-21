// Offline quiz bank for Teacher Mode.
const QUESTIONS = [
  { id: "q1", topic: "mcap", q: "What does market capitalisation represent?", options: ["A company's total yearly revenue", "The total market value of all its shares", "The company's total debt", "Its annual profit"], answer: "B", why: "Market cap = share price × number of shares outstanding. It is the market's value of the whole company, not revenue or profit." },
  { id: "q2", topic: "pe", q: "A share trades at ₹600 and the company earns ₹30 per share. What is the P/E ratio?", options: ["10", "20", "30", "180"], answer: "B", why: "P/E = price ÷ EPS = 600 ÷ 30 = 20." },
  { id: "q3", topic: "diversification", q: "Which portfolio has the LEAST company-specific risk?", options: ["One stock holding 100% of the money", "Two stocks from the same sector", "Ten stocks across different sectors", "Three stocks, one holding 80%"], answer: "C", why: "Spreading money across many companies and sectors reduces dependence on any single one." },
  { id: "q4", topic: "dividend_yield", q: "A ₹40 yearly dividend on a ₹1,000 share gives a dividend yield of…", options: ["0.4%", "2.5%", "4%", "40%"], answer: "C", why: "Yield = 40 ÷ 1,000 × 100 = 4%." },
  { id: "q5", topic: "compound", q: "Which statement about compounding is true?", options: ["You earn returns only on your original amount", "You earn returns on your original amount and on past returns", "It only works with debt", "It guarantees profit"], answer: "B", why: "Compounding means earlier returns also earn returns, so growth accelerates with time." },
  { id: "q6", topic: "bull_bear", q: "A fall of 20% or more from a recent peak is commonly called…", options: ["A bull market", "A correction rally", "A bear market", "A dividend cut"], answer: "C", why: "A sustained decline of about 20% or more from a peak is the usual definition of a bear market." },
  { id: "q7", topic: "index", q: "What does NIFTY 50 track?", options: ["50 large NSE-listed companies", "All companies on the BSE", "50 mutual funds", "The 50 cheapest shares"], answer: "A", why: "NIFTY 50 is an index of 50 large, liquid companies listed on the NSE." },
  { id: "q8", topic: "roe", q: "ROE measures…", options: ["Revenue over expenses", "Profit generated from shareholders' money", "Debt compared with assets", "Dividends paid per share"], answer: "B", why: "Return on equity = net profit ÷ shareholders' equity." },
  { id: "q9", topic: "sip", q: "In a SIP, if the NAV falls, your fixed monthly amount buys…", options: ["Fewer units", "The same number of units", "More units", "No units"], answer: "C", why: "Units = amount ÷ NAV. A lower NAV means more units for the same amount." },
  { id: "q10", topic: "stop_loss", q: "A stop-loss order is meant to…", options: ["Guarantee a profit", "Limit your loss by selling if the price falls to a set level", "Buy more as price rises", "Stop dividends"], answer: "B", why: "It automatically sells at your chosen price to cap the loss, although a sharp gap can still execute at a worse price." },
  { id: "q11", topic: "de", q: "A company has debt of ₹300 crore and equity of ₹200 crore. Its debt-to-equity ratio is…", options: ["0.67", "1.0", "1.5", "2.0"], answer: "C", why: "300 ÷ 200 = 1.5." },
  { id: "q12", topic: "ipo", q: "An IPO is when a company…", options: ["Buys back its shares", "Sells shares to the public for the first time", "Pays its first dividend", "Merges with a competitor"], answer: "B", why: "IPO stands for Initial Public Offering - the first sale of shares to the public." },
];

const LETTERS = ["A", "B", "C", "D"];

function formatQuestion(q, number) {
  return `**Question ${number} of 5:** ${q.q}\n\n${q.options.map((o, i) => `${LETTERS[i]}) ${o}`).join("\n")}\n\nReply with A, B, C or D.`;
}

function pickQuestion(askedIds = []) {
  const remaining = QUESTIONS.filter((q) => !askedIds.includes(q.id));
  const pool = remaining.length ? remaining : QUESTIONS;
  return pool[Math.floor(Math.random() * pool.length)];
}

// "b", "B)", "(c)", "option d", "the answer is a" -> "A".."D"; otherwise null
function parseAnswer(text) {
  const t = String(text || "").trim();
  const m = /^(?:(?:my\s+)?(?:answer|option|choice)(?:\s+is)?\s+)?\(?([a-dA-D])\)?[\s.)!]*$/i.exec(t);
  return m ? m[1].toUpperCase() : null;
}

const byId = (id) => QUESTIONS.find((q) => q.id === id) || null;

module.exports = { QUESTIONS, formatQuestion, pickQuestion, parseAnswer, byId, LETTERS };
