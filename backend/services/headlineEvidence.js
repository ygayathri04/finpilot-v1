// Headline evidence is separate from official filings. Never fetch an article or its attachment.
// Recent coverage is context, not proof of a cause. Require a named publisher and valid date.
const { isRecentEvent } = require("../lib/eventFreshness");
const aliases = {
  PNB: "Punjab National Bank", TCS: "Tata Consultancy Services", INFY: "Infosys",
  RELIANCE: "Reliance Industries", HDFCBANK: "HDFC Bank", ULTRACEMCO: "UltraTech Cement",
  SBIN: "State Bank of India", LTM: "LTIMindtree"
};
const groups = {
  "Public sector banks": ["PSU banks India", /\b(?:psu bank\w*|public sector bank\w*|state[- ]owned bank\w*|nifty psu bank)\b/i],
  "Private banks": ["Indian private banks", /\b(?:private bank\w*|banking sector|nifty bank|bank nifty)\b/i],
  "IT services": ["Indian IT stocks", /\b(?:it stocks?|it services|tech stocks?|technology sector|nifty it)\b/i],
  "Oil & gas": ["India oil gas stocks", /\b(?:oil|gas|crude|energy stocks?)\b/i],
  "Cement": ["Indian cement sector", /\bcement\b/i],
};
function identity(symbol, name) {
  return (aliases[symbol] || name || symbol).replace(/\b(?:limited|ltd\.?|inc\.?|corporation)\b/gi,"").trim();
}
function mentions(title, phrase) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return !!phrase && new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`,"i").test(title);
}
function clean(items, predicate, now, quoteTime) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).filter(h => {
    if (!h?.title || !h.source || !isRecentEvent(h, now) || !predicate(h.title)) return false;
    const key = h.title.toLowerCase().replace(/\W/g,"");
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,4).map(h=>({
    title: h.title.slice(0,300), source: h.source.slice(0,100), publishedAt: h.publishedAt,
    // Display source details without launching an external page.
    afterQuote: Number.isFinite(quoteTime) && Date.parse(h.publishedAt)>quoteTime
  }));
}
async function getHeadlineEvidence({symbol, companyName, classification, quoteAsOf}, search = require("./freeSources").searchNews, now = Date.now()) {
  const name = identity(symbol,companyName);
  const [query, pattern] = groups[classification] || ["Indian stock market Nifty", /\b(?:nifty|sensex|indian stock market|indian equities)\b/i];
  const companyMatch = title => mentions(title,name) || (symbol.length>=3 && mentions(title,symbol));
  const [company, sector] = await Promise.allSettled([
    Promise.resolve().then(()=>search(`"${name}" stock India`, {limit:15,days:7})),
    Promise.resolve().then(()=>search(query,{limit:15,days:7}))
  ]);
  const quoteTime = Date.parse(quoteAsOf);
  return {
    company: {status:company.status==="fulfilled"?"available":"unavailable", items:company.status==="fulfilled"?clean(company.value,companyMatch,now,quoteTime):[]},
    broader: {status:sector.status==="fulfilled"?"available":"unavailable", label:groups[classification]?classification:"Indian market", items:sector.status==="fulfilled"?clean(sector.value,t=>pattern.test(t)&&!companyMatch(t),now,quoteTime):[]},
  };
}
module.exports = {getHeadlineEvidence};
