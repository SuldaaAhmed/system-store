const { Pool } = require("pg");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    const migrations = await pool.query(`
      SELECT migration_name, finished_at, rolled_back_at
      FROM "_prisma_migrations"
      ORDER BY started_at
    `);

    console.log("\n========== MIGRATIONS ==========");
    console.table(migrations.rows);

    const tables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);

    console.log("\n========== TABLES ==========");
    console.table(tables.rows);

    const counts = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM products) AS products,
        (SELECT COUNT(*) FROM inventory) AS inventory,
        (SELECT COUNT(*) FROM customers) AS customers,
        (SELECT COUNT(*) FROM stock_ins) AS stock_ins,
        (SELECT COUNT(*) FROM stock_outs) AS stock_outs,
        (SELECT COUNT(*) FROM stock_movements) AS stock_movements,
        (SELECT COUNT(*) FROM users) AS users
    `);

    console.log("\n========== EXISTING DATA ==========");
    console.table(counts.rows);

  } finally {
    await pool.end();
  }
}

main().catch(console.error);
