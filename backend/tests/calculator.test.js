const test = require("node:test");
const assert = require("node:assert");
const { calculate } = require("../chat/calculator");

test("arithmetic and precedence", () => {
  assert.strictEqual(calculate("2+3*4"), 14);
  assert.strictEqual(calculate("(2+3)*4"), 20);
  assert.strictEqual(calculate("2^3^2"), 512);
  assert.strictEqual(calculate("-5+10"), 5);
  assert.strictEqual(calculate("₹1,000 * 12%"), 120);
  assert.strictEqual(calculate("(150*2450.5)-(150*2300)"), 22575);
});

test("rejects code and bad input", () => {
  for (const bad of ["process.exit()", "1+", "1/0", "alert(1)", "", "(1+2", "2**3"]) {
    assert.throws(() => calculate(bad), undefined, bad);
  }
});
