// Turns NSE announcement fields into a readable title and summary.
// NSE gives a generic category in `desc` (e.g. "Action(s) taken or orders passed") and the real
// description in `attchmntText`. We only ever use text NSE actually provided - nothing is invented.
const GENERIC =
  /^(action\(s\) taken or orders passed|general updates?|updates?|others?|press release|announcements?|company (business )?update|company announcement|other announcement|announcement under regulation 30.*)$/i;

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

function isGenericTitle(title) {
  const t = clean(title);
  return !t || GENERIC.test(t);
}

function truncate(text, max) {
  const t = clean(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).replace(/[\s,;:-]+$/, "")}…`;
}

const ABBREV = /^(mr|mrs|ms|dr|rs|no|ltd|pvt|inc|co|st|smt|shri|prof|[a-z])$/i;

function firstSentence(text, max = 110) {
  const t = clean(text);
  const re = /[.!?](?=\s|$)/g;
  let m;
  while ((m = re.exec(t))) {
    const before = t.slice(0, m.index).split(/\s+/).pop() || "";
    if (ABBREV.test(before)) continue; // "Mr A." / "Rs." is not the end of the sentence
    const sentence = t.slice(0, m.index + 1);
    if (sentence.length >= 20) return truncate(sentence, max);
  }
  return truncate(t, max);
}

// description: NSE's own text. Returns null when it adds nothing beyond the title.
function buildSummary(title, description) {
  const d = clean(description);
  if (!d) return null;
  if (clean(title).toLowerCase() === d.toLowerCase()) return null;
  return truncate(d, 320);
}

// Pick the best heading: keep a specific one, replace a generic one with NSE's own first sentence.
function pickTitle(candidateTitle, description) {
  const d = clean(description);
  if (isGenericTitle(candidateTitle) && d) return firstSentence(d);
  return clean(candidateTitle) || "Company announcement";
}

// ---------------------------------------------------------------------------
// NSE's own one-liner is often just a template: "<Company> has informed the Exchange about
// Action(s) taken or orders passed." That says nothing, so it must not be shown as a description.
// ---------------------------------------------------------------------------
const INFORMED_PREFIX = /^.{0,120}?\bhas informed the exchange\b\s*(?:about|regarding|that|on|of|for)?\s*/i;

function isGenericDescription(description) {
  const d = clean(description);
  if (!d) return true;
  const rest = d.replace(INFORMED_PREFIX, "").replace(/[.\s]+$/, "");
  return rest.length < 4 || isGenericTitle(rest);
}

function stripFilingDetails(description) {
  return clean(String(description || "").split(/\n+\s*NSE filing details:/i)[0]);
}

// Splits on sentence ends but not after abbreviations such as "Rs." or "Mr".
function splitSentences(text) {
  const out = [];
  const re = /[.!?](?=\s+[A-Z0-9(])/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(last, m.index).split(/\s+/).pop() || "";
    if (ABBREV.test(before)) continue;
    out.push(text.slice(last, m.index + 1));
    last = m.index + 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const BOILERPLATE_TITLE = /(regulation|lodr|sebi|listing obligations|intimation under|disclosure under|pursuant)/i;

// "Intimation under Regulation 30 of SEBI (LODR) Regulations, 2015 - Penalty imposed by X" -> "Penalty imposed by X"
function titleFromSubject(subject) {
  const s = clean(subject).replace(/[\s\-–—:]+$/, "");
  if (!s) return null;
  const parts = s.split(/\s+[–—-]\s+|:\s+/).map(clean).filter(Boolean);
  const specific = parts.filter((p) => !BOILERPLATE_TITLE.test(p));
  let title = specific.length ? specific.join(" - ") : "";
  if (!title) {
    // boilerplate only: drop the regulation reference and see if anything useful is left
    title = s.replace(/^.*?(?:regulations?,?\s*\d{4}|regulation\s*\d+[a-z]?(?:\([^)]*\))?)\s*[-–—:,.]*\s*/i, "").trim();
    if (BOILERPLATE_TITLE.test(title) || title.length < 8) return null;
  }
  return truncate(title.charAt(0).toUpperCase() + title.slice(1), 140);
}

const FACT_WORDS = /(penalt|order|fine|rs\.?\s?\d|₹|inr|crore|lakh|million|billion|impos|received|appoint|resign|dividend|results|profit|revenue|acqui|contract|approv|rating|allot|issue|incorporat|merger|amalgam|fraud|default|notice|show.?cause|investigation|raid|licen[cs]e|capital|bond|debenture|buyback|record date|meeting)/i;
const SKIP_SENTENCE = /^(dear|respected|yours|thanking|for\s+[A-Z]|sd\/|authori[sz]ed signatory|company secretary|compliance officer|date\s*:|place\s*:|encl|to,|the (manager|secretary|general manager)|national stock exchange|bse limited|exchange plaza|scrip code|symbol\s*:)/i;

// Pure: pulls a meaningful title and key sentences out of the filing's own text. Nothing is invented -
// everything returned is copied from the filing. Returns null when the text has nothing usable.
function extractFilingFacts(text) {
  const t = String(text || "").replace(/\r/g, "").trim();
  if (t.length < 40) return null;

  let subject = null;
  let afterIdx = 0;
  const m = /(?:^|[\s.])(?:sub(?:ject)?)\s*[:\-–]\s*/i.exec(t);
  if (m) {
    const start = m.index + m[0].length;
    const rest = t.slice(start, start + 420);
    const end = rest.search(/\n\s*\n|\s(?:dear\s+(?:sir|madam)|respected|ref(?:erence)?\s*[:.]|pursuant to|in terms of|with reference to|this is to|we (?:hereby|wish)|kindly|please find|scrip code|symbol\s*[:\-])/i);
    subject = clean(end === -1 ? rest.slice(0, 300) : rest.slice(0, end));
    afterIdx = start + (end === -1 ? 300 : end);
  }

  const title = subject ? titleFromSubject(subject) : null;
  const body = t
    .slice(afterIdx)
    .replace(/\s+/g, " ")
    .replace(/^\s*dear\s+(?:sir|madam|sirs?)(?:\s*\/\s*(?:madam|sir))?\s*,?\s*/i, "")
    // "Pursuant to Regulation 30 ..., we wish to inform you that the Bank has received ..." -> "The Bank has received ..."
    .replace(/^(?:pursuant to|in terms of|with reference to)[^.]*?(?:we\s+(?:hereby\s+)?(?:wish|would like)\s+to\s+(?:inform|intimate)(?:\s+you)?\s+that|we\s+(?:hereby\s+)?(?:inform|intimate)(?:\s+you)?\s+that)\s+/i, "");
  const sentences = splitSentences(body)
    .map(clean)
    .filter((x) => x.length >= 25 && !SKIP_SENTENCE.test(x))
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1));
  const facts = sentences.filter((x) => FACT_WORDS.test(x));
  // A sentence that only says "pursuant to Regulation 30 we inform" adds nothing unless it carries a fact.
  const picked = [];
  let total = 0;
  for (const x of facts) {
    if (picked.length >= 3 || total + x.length > 700) break;
    picked.push(x);
    total += x.length;
  }
  const details = picked.length ? picked.join(" ") : null;
  if (!title && !details) return null;
  return { title, details };
}

// Decides the heading and the description shown on an event card.
function describeEvent(event, candidateTitle) {
  const original = stripFilingDetails(event.originalDescription ?? event.description);
  const originalUseful = original && !isGenericDescription(original);
  const facts = extractFilingFacts(event.attachmentText);

  let title = clean(candidateTitle);
  // Prefer an actual quoted release title to a generic classification or filing boilerplate.
  const quoted=original.match(/(?:press release\s*[-–:]\s*)([^'’”]+?)(?:['’”]|$)/i);
  const filingRelease=clean(event.attachmentText).match(/(?:press release titled|press release entitled)\s*[“"']([^”"']+)[”"']/i);
  if(quoted&&quoted[1].length>12)title=truncate(quoted[1],145);
  else if(filingRelease&&filingRelease[1].length>12)title=truncate(filingRelease[1],145);
  else if(facts?.title&&!/we are sending|we enclose|copy of the press release/i.test(facts.title))title=facts.title;
  else if(/business update|acquisition update|earnings \/ financial results|other announcement|we are sending|we enclose/i.test(title)&&originalUseful)title=firstSentence(original.replace(INFORMED_PREFIX,"").replace(/^./,c=>c.toUpperCase()),145);
  if (isGenericTitle(title)) {
    if (facts?.title) title = facts.title;
    else if (originalUseful) {
      const trimmed = original.replace(INFORMED_PREFIX, "").replace(/^the\s+/i, "");
      title = firstSentence((trimmed || original).replace(/^./, (c) => c.toUpperCase())).replace(/\.$/, "");
    }
  }

  const combined = clean([original,event.attachmentText].filter(Boolean).join(" "));
  if (/^(shareholder event|shareholder update|postal ballot)$/i.test(title)) {
    if (/results of (?:remote )?e-voting|voting results|results of (?:the )?postal ballot/i.test(combined)) title="Postal ballot voting results";
    else if (/notice of postal ballot|postal ballot notice/i.test(combined)) title="Notice of postal ballot";
  }
  const pieces = [];
  const sources = [];
  if (originalUseful && clean(title).toLowerCase() !== original.toLowerCase()) { pieces.push(original); sources.push("nse"); }
  if (facts?.details && !pieces.some((p) => p.includes(facts.details.slice(0, 40)))) { pieces.push(facts.details); sources.push("filing"); }

  const summary = pieces.length ? truncate(pieces.join(" "), 700) : null;
  const summarySource = sources.includes("filing") ? (sources.includes("nse") ? "nse+filing" : "filing") : sources.includes("nse") ? "nse" : null;
  const candidates = splitSentences(clean([facts?.details, originalUseful ? original.replace(INFORMED_PREFIX,"") : ""].filter(Boolean).join(" ")));
  const suitable = candidates.map(x=>x.replace(/^(?:pursuant to|in terms of|with reference to).*?(?:we wish to inform you that|we hereby inform you that|we inform you that|we wish to inform that)\s+/i,""))
    .filter(x=>x.length>=25 && !/^(?:pursuant to|in terms of|with reference to|ref:|please find|we hereby submit|we are sending|we enclose)|\b(?:said,|said:|vice president|regulations? 30|listing obligations|regulations, 2015)\b/i.test(x));
  const detail = suitable.find(x=>FACT_WORDS.test(x)) || suitable[0];
  const shortSummary = detail ? firstSentence(detail.replace(/^./,c=>c.toUpperCase()),220) : (!isGenericTitle(title) && title.length > 20 ? title : null);
  return { title: title || "Company announcement", summary, summarySource, shortSummary };
}

module.exports = {
  isGenericTitle, truncate, firstSentence, buildSummary, pickTitle,
  isGenericDescription, stripFilingDetails, titleFromSubject, extractFilingFacts, describeEvent,
};
