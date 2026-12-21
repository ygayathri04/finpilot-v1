require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { parseCompaniesCsv, parseLine } = require("../lib/seedCompanies");

test("parseLine handles quoted commas", () => {
  assert.deepStrictEqual(parseLine('"Foo, Ltd.",FOO,NSE,Finance'), ["Foo, Ltd.", "FOO", "NSE", "Finance"]);
});

test("parseCompaniesCsv keeps NSE only, dedupes, strips BOM", () => {
  const csv = "\uFEFFname,ticker,market,sector\r\nTata Consultancy Services Limited,tcs,NSE,Technology services\r\nBSE Only Co,BSEONLY,BSE,Finance\r\n\"Foo, Ltd.\",FOO,NSE,\r\nTCS again,TCS,NSE,Tech\r\n";
  const rows = parseCompaniesCsv(csv);
  assert.deepStrictEqual(rows.map((r) => r.symbol).sort(), ["FOO", "TCS"]);
  assert.strictEqual(rows.find((r) => r.symbol === "FOO").name, "Foo, Ltd.");
  assert.strictEqual(rows.find((r) => r.symbol === "FOO").sector, null);
});

test("the real company CSV loads and contains TCS", () => {
  const text = fs.readFileSync(path.join(__dirname, "..", "..", "database", "india_stock_metadata.csv"), "utf8");
  const rows = parseCompaniesCsv(text);
  assert.ok(rows.length > 2000);
  assert.strictEqual(rows.find((r) => r.symbol === "TCS").name, "Tata Consultancy Services Limited");
});
