import { attachDatabasePool } from "@vercel/functions";
import type { Pool } from "pg";

import { serverEnv } from "@/config/server-env";

import { runtimeConnectionString } from "./connection-string";
import { RetryingPool } from "./retrying-pool";

declare global {
  var __tournyhubPgPool: Pool | undefined;
}

function createPool(): Pool {
  const pool = new RetryingPool({
    connectionString: runtimeConnectionString(serverEnv.DATABASE_URL),
    max: 3,
    idleTimeoutMillis: 5_000,
    // Fail fast. A starved request must surface as an error the console can
    // retry, not as a stall that outlives the client's staleness window.
    connectionTimeoutMillis: 5_000,
    allowExitOnIdle: true,
  });
  // A dropped idle connection is replaced on the next query. Without a listener
  // the error event would end the whole process.
  pool.on("error", (error) => {
    console.warn("Idle database connection lost", error.message);
  });
  // Vercel freezes an idle instance, and its timers with it, so connections it
  // still holds would never time out. This closes them before the freeze.
  attachDatabasePool(pool);
  return pool;
}

/**
 * Reused across hot reloads in development so `next dev` does not exhaust
 * Postgres connections by creating a new pool on every module reload.
 *
 * Many concurrent Function instances each open their own pool, so the bounds
 * above keep one instance's share small enough that every instance still fits
 * inside the pooler's client budget.
 */
export function getPool(): Pool {
  globalThis.__tournyhubPgPool ??= createPool();
  return globalThis.__tournyhubPgPool;
}
