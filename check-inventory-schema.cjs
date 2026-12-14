const { Pool } = require("pg");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    console.log("\n========== INVENTORY INDEXES ==========");
    const indexes = await pool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
      AND tablename = 'inventory'
      ORDER BY indexname
    `);
    console.table(indexes.rows);

    console.log("\n========== INVENTORY CONSTRAINTS ==========");
    const constraints = await pool.query(`
      SELECT conname, contype, pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE conrelid = 'inventory'::regclass
      ORDER BY conname
    `);
    console.table(constraints.rows);

    console.log("\n========== CURRENT DATA COUNTS ==========");
    for (const table of [
      "products", "inventory", "stock_ins",
      "stock_in_items", "stock_outs",
      "stock_movements", "damaged_products", "users"
    ]) {
      const result = await pool.query(
        `SELECT COUNT(*)::int AS total FROM "${table}"`
      );
      console.log(`${table}: ${result.rows[0].total}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch(console.error);
