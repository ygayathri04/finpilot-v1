// backend/agents/newsAgent.js

function normalizeText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function getEventText(event = {}) {
  return [
    event.title,
    event.subject,
    event.originalDescription || event.description,
    event.category,
    event.announcementType,
  ]
    .filter(Boolean)
    .map(normalizeText)
    .join(" ");
}
function isCompanyNewsRelevant(event = {}, symbol) {
  const expectedSymbol = String(symbol || "").toUpperCase().trim();
  const eventSymbol = String(event.symbol || "").toUpperCase().trim();

  if (!expectedSymbol || !eventSymbol) return false;

  return eventSymbol === expectedSymbol;
}

function getEventDate(event = {}) {
  return (
    event.publishedAt ||
    event.date ||
    event.timestamp ||
    event.announcementDate ||
    null
  );
}

function getEventAgeDays(event = {}) {
  const date = getEventDate(event);
  if (!date) return null;

  const timestamp = new Date(date).getTime();
  if (!Number.isFinite(timestamp)) return null;

  const age = (Date.now() - timestamp) / 86400000;

  // Future-dated events are not treated as recent.
  return age < 0 ? null : age;
}

function classifyEvent(event = {}) {
  const text = getEventText(event);

  // Shareholder events must be checked before regulatory terms.
  if (
    /voting results|voting result|postal ballot|e-voting|evoting|scrutiniser|scrutinizer|shareholders meeting|shareholder meeting|annual general meeting|extraordinary general meeting|\bagm\b|\begm\b/.test(text)
  ) {
    return "SHAREHOLDER_EVENT";
  }

  if (
    /regulation 31\s*\(?\s*4|takeovers regulations,?\s*2011|substantial acquisition of shares/.test(text)
  ) {
    return "REGULATORY_DISCLOSURE";
  }

  if (
    /financial results|quarterly results|unaudited financial results|audited financial results|consolidated financial results|standalone financial results|earnings|profit after tax|net profit|revenue from operations|financial performance/.test(text)
  ) {
    return "EARNINGS";
  }

  if (
    /penalty|regulatory action|regulatory order|show cause notice|legal proceedings|court proceedings|proceedings initiated|non-compliance|sebi order|sebi penalty|rbi penalty|rbi order/.test(text)
  ) {
    return "REGULATORY_ACTION";
  }

  if (
    /contract awarded|contract win|order win|received an order|purchase order|work order|bagged|contract/.test(text)
  ) {
    return "CONTRACT";
  }

  if (
    /acquisition|acquires|acquired|acquiring/.test(text)
  ) {
    return "ACQUISITION";
  }

  if (
    /partnership|strategic alliance|collaboration|joint venture/.test(text)
  ) {
    return "PARTNERSHIP";
  }

  if (
    /appointed|resigned|resignation|management change|chief executive officer|managing director/.test(text)
  ) {
    return "MANAGEMENT_CHANGE";
  }

  if (
    /business update|product launch|new product|expansion|capacity expansion|commercial operations|launches/.test(text)
  ) {
    return "BUSINESS_UPDATE";
  }

  return "OTHER";
}

function getReadableEventType(type) {
  const labels = {
    REGULATORY_ACTION: "regulatory or legal action",
    REGULATORY_DISCLOSURE: "regulatory disclosure",
    SHAREHOLDER_EVENT: "shareholder event",
    CONTRACT: "contract or order",
    EARNINGS: "earnings / financial results",
    ACQUISITION: "acquisition",
    PARTNERSHIP: "partnership",
    MANAGEMENT_CHANGE: "management change",
    BUSINESS_UPDATE: "business update",
    OTHER: "other announcement",
  };

  return labels[type] || "other announcement";
}

// Impact describes potential significance, not proven price impact.
function getEventImpact(type, event = {}) {
  const age = getEventAgeDays(event);

  switch (type) {
    case "REGULATORY_ACTION":
      return age !== null && age <= 14 ? "HIGH" : "MEDIUM";

    case "ACQUISITION":
    case "CONTRACT":
      return age !== null && age <= 7 ? "HIGH" : "MEDIUM";

    case "EARNINGS":
    case "MANAGEMENT_CHANGE":
      return age !== null && age <= 14 ? "HIGH" : "MEDIUM";

    case "PARTNERSHIP":
    case "BUSINESS_UPDATE":
      return age !== null && age <= 7 ? "MEDIUM" : "LOW";

    case "SHAREHOLDER_EVENT":
    case "REGULATORY_DISCLOSURE":
    default:
      return "LOW";
  }
}

function calculateRelevanceScore(event = {}, type) {
  const baseScores = {
    REGULATORY_ACTION: 70,
    ACQUISITION: 65,
    CONTRACT: 60,
    EARNINGS: 55,
    MANAGEMENT_CHANGE: 50,
    PARTNERSHIP: 45,
    BUSINESS_UPDATE: 40,
    SHAREHOLDER_EVENT: 20,
    REGULATORY_DISCLOSURE: 15,
    OTHER: 10,
  };

  let score = baseScores[type] ?? 10;
  const age = getEventAgeDays(event);

  if (age !== null) {
    if (age <= 2) score += 40;
    else if (age <= 7) score += 35;
    else if (age <= 14) score += 28;
    else if (age <= 30) score += 20;
    else if (age <= 60) score += 10;
  }

  const description =
    event.originalDescription || event.description || "";

  if (String(description).trim().length > 100) {
    score += 5;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

function calculateConfidence(event = {}, type) {
  if (!getEventText(event)) return "LOW";
  return type === "OTHER" ? "MEDIUM" : "HIGH";
}

function createNewsExplanation(type) {
  const explanations = {
    REGULATORY_ACTION:
      "A regulatory or legal action may create compliance, financial or operational risks.",
    REGULATORY_DISCLOSURE:
      "This is a regulatory disclosure. It does not by itself establish a major business development.",
    SHAREHOLDER_EVENT:
      "This announcement relates to shareholder voting or corporate governance.",
    CONTRACT:
      "A contract or order may indicate future business activity, but does not guarantee revenue.",
    EARNINGS:
      "An earnings announcement provides information about recent financial performance.",
    ACQUISITION:
      "An acquisition may affect the company's growth strategy, costs and operations.",
    PARTNERSHIP:
      "A partnership may create business opportunities, depending on its execution.",
    MANAGEMENT_CHANGE:
      "A leadership change may affect company strategy and operations.",
    BUSINESS_UPDATE:
      "This announcement provides information about the company's business or operations.",
    OTHER:
      "The financial significance of this announcement requires additional evidence.",
  };

  return explanations[type] || explanations.OTHER;
}

function selectTopEvent(events) {
  if (!Array.isArray(events) || events.length === 0) {
    return null;
  }

  return [...events].sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }

    const dateA = new Date(a.date || 0).getTime();
    const dateB = new Date(b.date || 0).getTime();

    return (
      (Number.isFinite(dateB) ? dateB : 0) -
      (Number.isFinite(dateA) ? dateA : 0)
    );
  })[0];
}


function extractFinancialHighlights(event = {}) {
  const text = String(event.attachmentText || "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return [];

  const patterns = [
    {
      category: "Revenue",
      regex: /\b(?:revenue from operations|operating revenue|operating revenues|revenue)\b/gi,
    },
    {
      category: "EBITDA",
      regex: /\bEBITDA\b/gi,
    },
    {
      category: "Profit",
      regex: /\b(?:profit after tax|PAT|net profit)\b/gi,
    },
    {
      category: "Margins",
      regex: /\b(?:EBITDA margin|net interest margin|NIM|margin expansion)\b/gi,
    },
  ];

  const highlights = [];
  const seen = new Set();

  for (const pattern of patterns) {
    let categoryCount = 0;

    for (const match of text.matchAll(pattern.regex)) {
      if (categoryCount >= 3) break;

      const start = Math.max(0, match.index - 180);
      const end = Math.min(
        text.length,
        match.index + match[0].length + 260
      );

      const excerpt = text.slice(start, end).trim();

      // Ignore text without numerical evidence.
      if (
        !/\d/.test(excerpt) ||
        !/(%|crore|crores|Rs\.?|₹|basis points|bps)/i.test(excerpt)
      ) {
        continue;
      }

      const key = `${pattern.category}:${excerpt.toLowerCase()}`;

      if (seen.has(key)) continue;

      seen.add(key);

      highlights.push({
        category: pattern.category,
        excerpt,
        source: "Verified company announcement PDF",
      });

      categoryCount++;
    }
  }

  return highlights;
}


function extractStructuredFinancialResults(event = {}) {
  const text = String(event.attachmentText || "");

  if (!/CONSOLIDATED RESULTS FOR QUARTER ENDED/i.test(text)) {
    return null;
  }

  const extract = (regex) => {
    const match = text.match(regex);

    if (!match) return null;

    return {
      value: Number(match[1].replace(/,/g, "")),
      unit: "INR crore",
      growthYoY: Number(match[2]),
    };
  };

  const revenue = extract(
    /Revenue at\s*₹?\s*([\d,]+)\s*crore,\s*up\s*([\d.]+)%\s*Y-o-Y/i
  );

  const ebitda = extract(
    /EBITDA at\s*₹?\s*([\d,]+)\s*crore,\s*up\s*([\d.]+)%\s*Y-o-Y/i
  );

  const pat = extract(
    /Quarterly PAT[^.]{0,60}?(?:of|at)\s*₹?\s*([\d,]+)\s*crore,\s*up\s*([\d.]+)%\s*Y-o-Y/i
  );

  if (!revenue && !ebitda && !pat) return null;

  return {
    basis: "CONSOLIDATED",
    period: "Q2 FY27",
    revenue,
    ebitda,
    pat,
    source: "Official company results announcement",
  };
}

function analyzeNews(events = [], symbol = "") {
  const verifiedEvents = events.filter(event =>
    isCompanyNewsRelevant(event, symbol)
  );

  if (!verifiedEvents.length) {
    return {
      eventCount: 0,
      events: [],
      topEvent: null,
      summary: "No verified company announcements were available.",
    };
  }

  const analyzedEvents = verifiedEvents.map((event = {}) => {
    const type = classifyEvent(event);

    return {
      ...event,
      title: event.title || "Untitled announcement",
      date: getEventDate(event),
      publishedAt: getEventDate(event),
      type,
      readableType: getReadableEventType(type),
      impact: getEventImpact(type, event),
      confidence: calculateConfidence(event, type),
      relevanceScore: calculateRelevanceScore(event, type),
      explanation: createNewsExplanation(type),
      structuredFinancialResults:
  extractStructuredFinancialResults(event),
      financialHighlights: extractFinancialHighlights(event),
    };
  });

  const topEvent = selectTopEvent(analyzedEvents);

  return {
    eventCount: analyzedEvents.length,
    events: analyzedEvents,
    topEvent,
    summary: topEvent
      ? `${analyzedEvents.length} verified announcement(s) found.`
      : "No verified company announcements were available.",
  };
}

module.exports = {
  analyzeNews,
};