require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const a = require("../lib/announcementText");

const GENERIC = "Punjab National Bank has informed the Exchange about Action(s) taken or orders passed.";

const PENALTY_PDF = `To, The Manager, Listing Department National Stock Exchange of India Limited Exchange Plaza Symbol: PNB
Sub: Intimation under Regulation 30 of SEBI (Listing Obligations and Disclosure Requirements) Regulations, 2015 - Penalty imposed by Goods and Services Tax Authority
Dear Sir / Madam,
Pursuant to Regulation 30 of the SEBI Listing Regulations, we wish to inform you that the Bank has received an order dated 18.11.2026 from the Additional Commissioner of GST imposing a penalty of Rs. 12,34,567 for alleged short payment of tax.
The Bank is evaluating the order and will file an appeal before the appellate authority. There is no material impact on the financial operations of the Bank.
Yours faithfully, For Punjab National Bank Company Secretary`;

test("the generic NSE template is recognised and not shown as a description", () => {
  assert.strictEqual(a.isGenericDescription(GENERIC), true);
  assert.strictEqual(a.isGenericDescription("Action(s) taken or orders passed"), true);
  assert.strictEqual(a.isGenericDescription("Punjab National Bank has informed the Exchange about the appointment of Mr X as Chief Financial Officer."), false);
  assert.strictEqual(a.isGenericDescription(""), true);
});

test("a meaningful title is taken from the filing's Subject line, boilerplate removed", () => {
  const f = a.extractFilingFacts(PENALTY_PDF);
  assert.strictEqual(f.title, "Penalty imposed by Goods and Services Tax Authority");
  assert.match(f.details, /penalty of Rs\. 12,34,567/);
  assert.match(f.details, /file an appeal/);
  assert.ok(!/Yours faithfully/.test(f.details));
});

test("event card: generic NSE text is replaced by the filing's own title and details", () => {
  const d = a.describeEvent({ originalDescription: GENERIC, description: `${GENERIC}\n\nNSE filing details:\n${PENALTY_PDF}`, attachmentText: PENALTY_PDF }, "Action(s) taken or orders passed");
  assert.strictEqual(d.title, "Penalty imposed by Goods and Services Tax Authority");
  assert.strictEqual(d.summarySource, "filing");
  assert.match(d.summary, /12,34,567/);
  assert.ok(!/informed the Exchange about Action/.test(d.summary));
});

test("when NSE gave nothing useful and the filing cannot be read, there is no summary (UI shows the fallback)", () => {
  const d = a.describeEvent({ originalDescription: GENERIC, description: GENERIC, attachmentText: "" }, "Action(s) taken or orders passed");
  assert.strictEqual(d.summary, null);
  assert.strictEqual(d.summarySource, null);
  assert.strictEqual(d.title, "Action(s) taken or orders passed");
});

test("a useful NSE description is used as heading and shown in full", () => {
  const text = "Punjab National Bank has informed the Exchange about the appointment of Mr A. Kumar as Chief Financial Officer with effect from 1 December 2026.";
  const d = a.describeEvent({ originalDescription: text, attachmentText: "" }, "Company announcement");
  assert.match(d.title, /^Appointment of Mr A\. Kumar as Chief Financial Officer/);
  assert.strictEqual(d.summarySource, "nse");
});

test("boilerplate-only subject gives no title rather than a regulation reference", () => {
  assert.strictEqual(a.titleFromSubject("Intimation under Regulation 30 of SEBI (LODR) Regulations, 2015"), null);
  assert.strictEqual(a.titleFromSubject("Outcome of Board Meeting - Approval of financial results for the quarter ended 30 September 2026"), "Outcome of Board Meeting - Approval of financial results for the quarter ended 30 September 2026");
});
