
import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  // Supabase PostgreSQL SSL
  ssl: {
    rejectUnauthorized: false,
  },

  // Connection settings
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  keepAlive: true,
  max: 5,

  // Query timeout
  query_timeout: 15000,
  statement_timeout: 15000,
});

// Log connection errors
pool.on("error", (err) => {
  console.error("PostgreSQL Pool Error:", err.message);
});
