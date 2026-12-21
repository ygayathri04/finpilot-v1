const pool = require("../db");
const { seedCompanies } = require("../lib/seedCompanies");

seedCompanies({ force: true })
  .then((r) => console.log(`Seeded ${r.inserted} NSE companies.`))
  .catch((e) => { console.error("seed failed:", e.message); process.exitCode = 1; })
  .finally(() => pool.end());
