const { Pool } = require("pg");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    console.log("\n========== DUPLICATE CUSTOMER PHONES ==========");
    const phones = await pool.query(`
      SELECT phone, COUNT(*) AS total,
             ARRAY_AGG("fullName") AS customers
      FROM customers
      GROUP BY phone
      HAVING COUNT(*) > 1
    `);
    console.table(phones.rows);

    console.log("\n========== DUPLICATE CUSTOMER EMAILS ==========");
    const emails = await pool.query(`
      SELECT LOWER(email) AS email, COUNT(*) AS total,
             ARRAY_AGG("fullName") AS customers
      FROM customers
      WHERE email IS NOT NULL
      GROUP BY LOWER(email)
      HAVING COUNT(*) > 1
    `);
    console.table(emails.rows);

    console.log("\n========== MIGRATION HISTORY ==========");
    const history = await pool.query(`
      SELECT COUNT(*) AS applied_migrations
      FROM "_prisma_migrations"
    `);
    console.table(history.rows);
  } finally {
    await pool.end();
  }
}

main().catch(console.error);
