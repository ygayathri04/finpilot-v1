// Applies schema.sql (always) and schema.rag.sql (if pgvector is available).
const fs = require("fs");
const path = require("path");
const pool = require("../db");

async function run(file, optional = false) {
  const sql = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  try {
    await pool.query(sql);
    console.log(`applied ${file}`);
  } catch (err) {
    if (!optional) throw err;
    console.warn(`skipped ${file}: ${err.message}\n  (RAG needs the pgvector image - see docker-compose.yml)`);
  }
}

(async () => {
  try {
    await run("schema.sql");
    await run("schema.rag.sql", true);
  } catch (err) {
    console.error("migration failed:", err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
