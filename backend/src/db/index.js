const { Pool, types } = require("pg");
const { DATABASE_URL } = require("../config");
const schema = require("./schema");

// Return BIGINT (timestamps, COUNT) as numbers instead of strings; all our values fit safely.
types.setTypeParser(types.builtins.INT8, Number);

// With no DATABASE_URL, pg reads PGHOST / PGPORT / PGUSER / PGPASSWORD / PGDATABASE.
const pool = new Pool(DATABASE_URL ? { connectionString: DATABASE_URL } : {});

// Queries are written with `?` placeholders; convert them to Postgres' $1, $2, ...
const sql = (text) => {
  let i = 0;
  return text.replace(/\?/g, () => `$${++i}`);
};

const exec = (client, text, p) => client.query(sql(text), p);

const q = async (text, ...p) => (await exec(pool, text, p)).rows;
const one = async (text, ...p) => (await exec(pool, text, p)).rows[0];
const run = (text, ...p) => exec(pool, text, p);

// Runs fn with q/one/run bound to a single connection inside BEGIN ... COMMIT.
async function transaction(fn) {
  const client = await pool.connect();
  const tx = {
    q: async (text, ...p) => (await exec(client, text, p)).rows,
    one: async (text, ...p) => (await exec(client, text, p)).rows[0],
    run: (text, ...p) => exec(client, text, p),
  };
  try {
    await client.query("BEGIN");
    const result = await fn(tx);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

const init = () => pool.query(schema);

module.exports = { pool, q, one, run, transaction, init };
