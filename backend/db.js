const { Pool } = require("pg");
const config = require("./config");

const pool = new Pool({
  connectionTimeoutMillis: 5000,
  statement_timeout: 20000,
  idleTimeoutMillis: 30000,
  max: 10,
  ...(config.db.connectionString
    ? { connectionString: config.db.connectionString }
    : {
        host: config.db.host,
        port: config.db.port,
        database: config.db.database,
        user: config.db.user,
        password: config.db.password,
      })
});

pool.on("error", (err) => console.error("[db] idle client error:", err.message));

module.exports = pool;
