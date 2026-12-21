// Unit tests never touch a real database. Stub db.js (and dotenv if it isn't installed yet).
const path = require("path");
const Module = require("module");

function stub(file, exports) {
  const resolved = require.resolve(path.join(__dirname, "..", file));
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}

stub("db.js", { query: async () => ({ rows: [] }), connect: async () => ({}), on() {} });

try {
  require.resolve("dotenv");
} catch {
  const orig = Module._load;
  Module._load = function (request, ...rest) {
    if (request === "dotenv") return { config() {} };
    return orig.call(this, request, ...rest);
  };
}

process.env.JWT_SECRET = "test-secret";
module.exports = { stub };
