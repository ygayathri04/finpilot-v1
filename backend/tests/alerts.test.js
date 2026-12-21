require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { evaluateAlert } = require("../services/alertService");

const quote = { price: 2500, changePercent: -3.2, dataDate: "2026-11-27" };
const a = (alert_type, target_value) => ({ symbol: "RELIANCE", alert_type, target_value });

test("price alerts", () => {
  assert.strictEqual(evaluateAlert(a("price_above", 2400), quote).triggered, true);
  assert.strictEqual(evaluateAlert(a("price_above", 2600), quote).triggered, false);
  assert.strictEqual(evaluateAlert(a("price_below", 2600), quote).triggered, true);
  assert.strictEqual(evaluateAlert(a("price_below", 2400), quote).triggered, false);
});

test("percentage alerts compare day change", () => {
  assert.strictEqual(evaluateAlert(a("change_below", 3), quote).triggered, true);   // fell more than 3%
  assert.strictEqual(evaluateAlert(a("change_below", 5), quote).triggered, false);
  assert.strictEqual(evaluateAlert(a("change_above", 2), quote).triggered, false);  // it fell, not rose
  assert.strictEqual(evaluateAlert(a("change_above", 2), { ...quote, changePercent: 2.5 }).triggered, true);
});

test("no price or unknown type never fires", () => {
  assert.strictEqual(evaluateAlert(a("price_above", 1), null).triggered, false);
  assert.strictEqual(evaluateAlert(a("nonsense", 1), quote).triggered, false);
  assert.strictEqual(evaluateAlert(a("price_above", null), quote).triggered, false);
  assert.strictEqual(evaluateAlert(a("change_below", 1), { price: 1, changePercent: null }).triggered, false);
});
