// Native PDF decoding is opt-in; do not load the parser on normal startup.
const PDF_HOSTS = new Set(["nsearchives.nseindia.com", "archives.nseindia.com", "www.nseindia.com", "nseindia.com", "nsearchives.nseindia.in", "archives.nseindia.in"]);
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_JSON_BYTES = 3 * 1024 * 1024;
let activePdf = 0;

function safeNseAttachment(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password &&
      !u.port && PDF_HOSTS.has(u.hostname) && /\.pdf$/i.test(u.pathname) ? u.href : "";
  } catch { return ""; }
}

async function readLimited(response, limit) {
  const declared = Number(response.headers.get("content-length"));
  if (declared > limit) { await response.body?.cancel(); throw Error("Response exceeds size limit"); }
  if (!response.body) throw Error("Missing response body");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw Error("Response exceeds size limit"); }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, size);
  } finally { reader.releaseLock(); }
}

const NSE_BASE_URL = "https://www.nseindia.in";

function cleanText(text = "") {
  return String(text)
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

function isPdfBuffer(buffer) {
  if (!buffer || buffer.length < 5) {
    return false;
  }

  // PDF files normally begin with %PDF-
  return buffer.subarray(0, 5).toString() === "%PDF-";
}
function isAttachmentForCompany(text, event) {
  if (!text) return false;

  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/\bltd\.?\b/g, "limited")
      .replace(/[^a-z0-9]/g, "");

  const pdfText = normalize(text);

  // Strongest identifier: company ISIN
  const isin = normalize(event.isin);

  if (isin && pdfText.includes(isin)) {
    return true;
  }

  // Check the official company name
  const companyName = normalize(event.companyName);

  if (companyName && pdfText.includes(companyName)) {
    return true;
  }

  return false;
}

async function extractAttachmentText(url) {
  const safeUrl = safeNseAttachment(url);
  if (process.env.FINPILOT_ENABLE_PDF_EXTRACTION !== "true" || !safeUrl || activePdf >= 2) return "";
  activePdf++;
  try {
    console.log("Downloading bounded NSE attachment");

    const response = await fetch(safeUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) " +
          "AppleWebKit/537.36 (KHTML, like Gecko) " +
          "Chrome/139.0.0.0 Safari/537.36",

        Referer: "https://www.nseindia.in/",

        Accept:
          "application/pdf,application/octet-stream,*/*",
      },
    });

    if (!response.ok) {
      console.warn(
        `NSE attachment request failed: ${response.status}`
      );

      return "";
    }

    const buffer = await readLimited(response, MAX_PDF_BYTES);

    console.log(
      "Attachment downloaded:",
      buffer.length,
      "bytes"
    );

    if (!isPdfBuffer(buffer)) {
      console.warn(
        "NSE attachment is not a PDF. Skipping text extraction."
      );

      return "";
    }

    console.log("PDF detected. Extracting text...");

    const { PDFParse } = require("pdf-parse");
    const parser = new PDFParse({
      data: buffer,
      isEvalSupported: false,
      useSystemFonts: false,
    });

    try {
      const result = await parser.getText({first: 5});

      const text = cleanText(
        result?.text || ""
      ).slice(0, 12000);

      console.log(
        `Extracted ${text.length} characters from NSE PDF`
      );

      return text;
    } finally {
      await parser.destroy();
    }
  } catch (error) {
    console.error(
      "NSE attachment extraction error:",
      error.message
    );

    return "";
  } finally { activePdf--; }
}

function normalizeFilingDate(value) {
  const raw = String(value || "").trim();
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(raw);
  if (m) {
    const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
    const month = months.indexOf(m[2].toLowerCase());
    if (month < 0) return "";
    const iso = `${m[3]}-${String(month+1).padStart(2,"0")}-${m[1].padStart(2,"0")}T${m[4]}:${m[5]}:${m[6]}+05:30`;
    const time = Date.parse(iso);
    return Number.isFinite(time) ? new Date(time).toISOString() : "";
  }
  const time = Date.parse(raw);
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}

async function getCompanyNews(symbol, options = {}) {
  try {
    // NSE website terms restrict automated collection: enable only for authorised access.
    if (process.env.FINPILOT_ENABLE_NSE_FILINGS !== "true") {
      const error = new Error("NSE filings source is not configured");
      error.code = "FILINGS_DISABLED";
      throw error;
    }
    const upperSymbol =
      String(symbol || "").toUpperCase();

    const url =
      `${NSE_BASE_URL}/api/corporate-announcements?` +
      `index=equities&symbol=${encodeURIComponent(
        upperSymbol
      )}`;

    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        "User-Agent":
          "Mozilla/5.0",

        "Referer":
          "https://www.nseindia.in/",

        "Accept":
          "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(
        `NSE announcements request failed: ${response.status}`
      );
    }

    const data = JSON.parse((await readLimited(response, MAX_JSON_BYTES)).toString("utf8"));
    if (!Array.isArray(data)) throw Error("Unexpected NSE announcements response");

    const meaningfulKeywords = [
      "contract",
      "order",
      "deal",
      "partnership",
      "acquisition",
      "merger",
      "business",
      "transformation",
      "artificial intelligence",
      "ai ",
      "launch",
      "product",
      "results",
      "financial results",
      "earnings",
      "dividend",
      "buyback",
      "bonus",
      "appointment",
      "resignation",
      "approval",
      "regulatory",
      "agreement",
      "collaboration",
      "investment",
      "expansion",
      "record date",
      "split",
      "stock split",
      "rights issue",
      "fund raising",
      "fundraising",
      "capital",
      "takeover",
      "open offer",
      "scheme of arrangement",
      "shareholders meeting",
      "shareholder meeting",
      "annual general meeting",
      "agm",
      "postal ballot",
      "voting results",
      "scrutinizer",
      "regulation 31",
    ];

    const today = new Date();

    const cutoffDate = new Date();

    cutoffDate.setDate(
      today.getDate() - 90
    );

    /*
     * =========================================================
     * NSE API FIELD MAPPING
     * =========================================================
     *
     * NSE's corporate-announcements API gives us:
     *
     * desc
     *     -> announcement type/title
     *
     * attchmntText
     *     -> actual announcement description/topic
     *
     * attchmntFile
     *     -> PDF attachment URL
     *
     * IMPORTANT:
     *
     * `attchmntText` is NOT the extracted PDF text.
     *
     * It is the actual NSE announcement description.
     *
     * We therefore preserve it as the PRIMARY description.
     *
     * The PDF we download later becomes `attachmentText`.
     *
     * These two must remain separate.
     */

    const filtered = (data || [])
      .map((item) => {
        const announcementTitle =
          item.desc ||
          "";

        const announcementDescription =
          item.attchmntText ||
          item.description ||
          "";

        return {
          symbol:
            String(item.symbol || "").trim().toUpperCase(),

          companyName:
            item.sm_name ||
            "",

          /*
           * NSE announcement type/title.
           *
           * Examples:
           * - Press Release
           * - Shareholder Meeting
           * - Consolidated And Standalone Unaudited
           *   Financial Results...
           */
          title:
            cleanText(
              announcementTitle
            ),

          /*
           * ACTUAL PRIMARY NSE DESCRIPTION.
           *
           * This is what News Agent should use to decide
           * what the filing is about.
           */
          description:
            cleanText(
              announcementDescription
            ),

          publishedAt:
            normalizeFilingDate(item.an_dt),

          attachment: safeNseAttachment(item.attchmntFile),

          isin:
            item.sm_isin ||
            "",
        };
      })

      /*
       * ---------------------------------------------------------
       * DATE FILTER
       * ---------------------------------------------------------
       */

      .filter((item) => {
        const announcementDate =
          new Date(
            item.publishedAt
          );

        if (
          isNaN(
            announcementDate.getTime()
          )
        ) {
          return false;
        }

        return item.symbol === upperSymbol && announcementDate >= cutoffDate && announcementDate <= today;
      })

      /*
       * ---------------------------------------------------------
       * MEANINGFUL ANNOUNCEMENTS FILTER
       * ---------------------------------------------------------
       *
       * IMPORTANT:
       *
       * Search both the announcement title AND the actual
       * NSE announcement description.
       *
       * Do NOT search the PDF here.
       */

      .filter((item) => {
        const text =
          `${item.title} ${item.description}`
            .toLowerCase();

        return Boolean(item.attachment) || meaningfulKeywords.some(
          (keyword) =>
            text.includes(keyword)
        );
      })

      /*
       * ---------------------------------------------------------
       * MOST RECENT FIRST
       * ---------------------------------------------------------
       */

      .sort(
        (a, b) =>
          new Date(
            b.publishedAt
          ) -
          new Date(
            a.publishedAt
          )
      )

      /*
       * Keep enough events for News Agent to rank.
       */
      .slice(0, 30);

    /*
     * =========================================================
     * PDF ENRICHMENT
     * =========================================================
     *
     * The PDF is supporting evidence.
     *
     * It is NOT the original announcement.
     */

    const enrichedNews =
      await Promise.all(
        filtered.map(
          async (event, index) => {
            let attachmentText =
              "";

            if (index < 2 && event.attachment) {
  attachmentText =
    await extractAttachmentText(
      event.attachment
    );

  if (
    attachmentText &&
    !isAttachmentForCompany(attachmentText, event)
  ) {
    console.warn(
      `PDF company mismatch. Skipping attachment for ${event.symbol}:`,
      event.attachment
    );

    attachmentText = "";
  }
}

            /*
             * ---------------------------------------------------
             * CRITICAL SEPARATION
             * ---------------------------------------------------
             *
             * originalDescription
             *     = actual NSE API announcement text
             *
             * description
             *     = NSE announcement text + PDF details
             *
             * attachmentText
             *     = extracted PDF
             *
             * News Agent uses originalDescription/description
             * to classify the event and attachmentText for
             * supporting fact extraction.
             */

            const originalDescription =
              cleanText(
                event.description ||
                  ""
              );

            const combinedDescription =
              attachmentText
                ? `${originalDescription}\n\n` +
                  `NSE filing details:\n` +
                  `${attachmentText}`
                : originalDescription;

            return {
              ...event,

              /*
               * PRIMARY NSE ANNOUNCEMENT
               *
               * NEVER replace this with PDF text.
               */
              originalDescription,

              /*
               * SUPPORTING PDF TEXT
               */
              attachmentText,

              /*
               * Backward-compatible description.
               *
               * newsAgent.js already knows how to strip
               * "NSE filing details:" when it needs the
               * primary classification text.
               */
              description:
                combinedDescription,
            };
          }
        )
      );

    console.log(
      `NSE news loaded: ${enrichedNews.length} events`
    );

    const extractedCount =
      enrichedNews.filter(
        (event) =>
          event.attachmentText &&
          event.attachmentText.length > 0
      ).length;

    console.log(
      `NSE PDFs successfully extracted: ${extractedCount}`
    );

    return enrichedNews;
  } catch (error) {
    console.error(
      "Company announcements error:",
      error.message
    );

    if (options?.strict) throw error;
    return [];
  }
}

module.exports = {
  getCompanyNews, safeNseAttachment, readLimited, extractAttachmentText, normalizeFilingDate,
};