import { afterAll, describe, expect, it } from "vitest";

import { getPool } from "@/server/database/pool";

const pool = getPool();

/** The roles Supabase's Data API uses. The browser holds the key for `anon`. */
const API_ROLES = ["anon", "authenticated"] as const;

afterAll(async () => {
  await pool.end();
});

describe("Supabase Data API access", () => {
  it("has row level security on every public table", async () => {
    const { rows } = await pool.query<{ name: string }>(
      `select c.relname as name
         from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relkind in ('r', 'p')
          and not c.relrowsecurity
        order by 1`,
    );

    expect(rows.map((row) => row.name)).toEqual([]);
  });

  it.each(API_ROLES)("gives %s no privilege on any table", async (role) => {
    const { rows } = await pool.query<{ name: string }>(
      `select c.relname as name
         from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relkind in ('r', 'p', 'v', 'm', 'f')
          and has_table_privilege(
            $1, c.oid, 'select, insert, update, delete, truncate')
        order by 1`,
      [role],
    );

    expect(rows.map((row) => row.name)).toEqual([]);
  });

  it.each(API_ROLES)("refuses %s on tables and new tables", async (role) => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(`create table "zz_new_table" ("id" int)`);
      await client.query(`set local role ${role}`);
      for (const table of ["user", "session", "player_entry", "zz_new_table"]) {
        await client.query("savepoint attempt");
        await expect(
          client.query(`select * from public."${table}" limit 1`),
        ).rejects.toMatchObject({ code: "42501" });
        await client.query("rollback to savepoint attempt");
      }
    } finally {
      await client.query("rollback");
      client.release();
    }
  });
});
