// src/db/connection.ts

import mysql from 'mysql2/promise';
import { config } from '../config/env';

// ============================================================
// WHY A POOL AND NOT A SINGLE CONNECTION?
// A single connection handles one query at a time.
// If 50 requests come in simultaneously, 49 would wait.
// A pool maintains multiple connections ready to use.
// connectionLimit: 10 means max 10 simultaneous DB operations.
// ============================================================
const pool = mysql.createPool({
  host:               config.db.host,
  port:               config.db.port,
  user:               config.db.user,
  password:           config.db.password,
  database:           config.db.name,

  connectionLimit:    10,     // max 10 simultaneous connections
  waitForConnections: true,   // queue requests if all 10 are busy
  queueLimit:         0,      // 0 = unlimited queue size

  // ============================================================
  // WHY timezone UTC?
  // MySQL stores timestamps in local time by default.
  // Setting UTC ensures timestamps are consistent regardless
  // of where your server is physically located.
  // ============================================================
  timezone: '+00:00',
});

// ============================================================
// TEST THE CONNECTION AT STARTUP
// We try to get a connection immediately.
// If MySQL is down or credentials are wrong,
// the app crashes here with a clear message — not later
// during a real request. Same fail-fast principle as env.ts
// ============================================================
export async function connectDB(): Promise<void> {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL connected successfully');
    connection.release(); // IMPORTANT: always release back to pool
  } catch (error) {
    console.error('❌ MySQL connection failed:', error);
    process.exit(1); // kill the app — no point running without DB
  }
}

// Export the pool itself for use in service files
// Services will call pool.query() or pool.getConnection()
export default pool;