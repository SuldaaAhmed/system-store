const { Pool } = require("pg");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    console.log("\n========== DATABASE ==========");
    const db = await pool.query("SELECT current_database()");
    console.table(db.rows);

    console.log("\n========== IMPORTANT COLUMNS ==========");
    const columns = await pool.query(`
      SELECT table_name, column_name, is_nullable, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name IN (
        'products', 'stock_ins', 'stock_in_items',
        'stock_outs', 'activity_logs', 'customers',
        'inventory', 'stock_movements', 'damaged_products'
      )
      ORDER BY table_name, ordinal_position
    `);
    console.table(columns.rows);

    console.log("\n========== ENUM VALUES ==========");
    const enums = await pool.query(`
      SELECT t.typname AS enum_name, e.enumlabel AS enum_value
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public'
      AND t.typname IN ('StockOutStatus', 'ReferenceType', 'StockInType')
      ORDER BY t.typname, e.enumsortorder
    `);
    console.table(enums.rows);

    console.log("\n========== CUSTOMER INDEXES ==========");
    const indexes = await pool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
      AND tablename = 'customers'
      ORDER BY indexname
    `);
    console.table(indexes.rows);

  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
