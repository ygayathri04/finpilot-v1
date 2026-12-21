require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const companies = require("../lib/searchRank");

const rows = [
  { symbol: "WSTCSTPAPR", company_name: "West Coast Paper Mills Limited" },
  { symbol: "TCS", company_name: "Tata Consultancy Services Limited" },
  { symbol: "TCSDUMMY", company_name: "Tcs Dummy Ltd" },
  { symbol: "TATAMOTORS", company_name: "Tata Motors Limited" },
];

test("search: exact ticker first, and tickers that merely contain the text are dropped", () => {
  const out = companies.rankCompanies(rows, "tcs").map((r) => r.symbol);
  assert.strictEqual(out[0], "TCS");
  assert.deepStrictEqual(out, ["TCS", "TCSDUMMY"]);
});

test("search: weak ticker-contains matches appear only when nothing better exists", () => {
  const strongPlenty = [
    { symbol: "TCS", company_name: "A" }, { symbol: "TCSX", company_name: "B" }, { symbol: "TCSY", company_name: "C" },
    { symbol: "WSTCSTPAPR", company_name: "West Coast Paper" },
  ];
  assert.ok(!companies.rankCompanies(strongPlenty, "tcs").some((r) => r.symbol === "WSTCSTPAPR"));
  const onlyWeak = [{ symbol: "WSTCSTPAPR", company_name: "West Coast Paper" }];
  assert.strictEqual(companies.rankCompanies(onlyWeak, "tcs").length, 1);
});

test("search: company-name words match (tata -> Tata Motors)", () => {
  const out = companies.rankCompanies(rows, "motors").map((r) => r.symbol);
  assert.deepStrictEqual(out, ["TATAMOTORS"]);
});
