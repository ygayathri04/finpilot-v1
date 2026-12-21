// Safe arithmetic evaluator (no eval). Supports + - * / % ^ parentheses and decimals.
function calculate(expression) {
  const src = String(expression || "").replace(/[,₹\s]/g, "").replace(/(\d+(?:\.\d+)?)%/g, "($1/100)");
  if (!src || src.length > 200) throw new Error("Empty or too-long expression");
  if (!/^[0-9+\-*/%^().]+$/.test(src)) throw new Error("Only numbers and + - * / ^ ( ) are allowed");

  let i = 0;
  const peek = () => src[i];
  function number() {
    const m = /^\d*\.?\d+/.exec(src.slice(i));
    if (!m) throw new Error("Expected a number");
    i += m[0].length;
    return parseFloat(m[0]);
  }
  function factor() {
    if (peek() === "-") { i++; return -factor(); }
    if (peek() === "+") { i++; return factor(); }
    if (peek() === "(") {
      i++;
      const v = expr();
      if (peek() !== ")") throw new Error("Missing )");
      i++;
      return v;
    }
    return number();
  }
  function power() {
    const base = factor();
    if (peek() === "^") { i++; return Math.pow(base, power()); }
    return base;
  }
  function term() {
    let v = power();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = src[i++];
      const r = power();
      if (op === "*") v *= r;
      else if (op === "/") { if (r === 0) throw new Error("Division by zero"); v /= r; }
      else v %= r;
    }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = src[i++];
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  const result = expr();
  if (i !== src.length) throw new Error("Unexpected character");
  if (!Number.isFinite(result)) throw new Error("Result is not finite");
  return Math.round(result * 1e8) / 1e8;
}

module.exports = { calculate };
