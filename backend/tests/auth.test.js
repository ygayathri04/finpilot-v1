require("./helpers");
const test = require("node:test");
const assert = require("node:assert");
const { hashPassword, verifyPassword, signToken, verifyToken } = require("../lib/auth");

test("password hashing round-trips and rejects wrong password", () => {
  const h = hashPassword("correct horse");
  assert.ok(h.startsWith("scrypt$"));
  assert.notStrictEqual(h, hashPassword("correct horse")); // random salt
  assert.strictEqual(verifyPassword("correct horse", h), true);
  assert.strictEqual(verifyPassword("wrong", h), false);
  assert.strictEqual(verifyPassword("x", null), false);
});

test("JWT verifies, and rejects tampering, wrong secret and expiry", () => {
  const t = signToken({ sub: 7 }, { secret: "s", ttlSeconds: 60 });
  assert.strictEqual(verifyToken(t, { secret: "s" }).sub, 7);
  assert.strictEqual(verifyToken(t, { secret: "other" }), null);
  const [h, b, s] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: 1, exp: 9999999999 })).toString("base64url");
  assert.strictEqual(verifyToken(`${h}.${forged}.${s}`, { secret: "s" }), null);
  const expired = signToken({ sub: 7 }, { secret: "s", ttlSeconds: -10 });
  assert.strictEqual(verifyToken(expired, { secret: "s" }), null);
  assert.strictEqual(verifyToken("garbage", { secret: "s" }), null);
});
