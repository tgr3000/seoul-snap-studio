"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
const pg_1 = require("pg");
exports.pool = new pg_1.Pool({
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
exports.pool.on("error", (err) => {
    console.error("PostgreSQL Pool Error:", err.message);
});
