import type { PoolClient } from "pg";
import { Pool } from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  normalizeConnectionString,
  runtimeConnectionString,
} from "@/server/database/connection-string";
import {
  isConnectionRefused,
  RetryingPool,
} from "@/server/database/retrying-pool";

const HOST = "aws-0-ap-southeast-1.pooler.supabase.com";
const LOGIN = "postgresql://postgres.ref:secret";

describe("runtimeConnectionString", () => {
  it.each([
    `${LOGIN}@${HOST}:5432/postgres`,
    `${LOGIN}@${HOST}/postgres`,
    `${LOGIN}@${HOST}:6543/postgres`,
  ])("sends the shared pooler to transaction mode", (url) => {
    expect(runtimeConnectionString(url)).toBe(
      `${LOGIN}@${HOST}:6543/postgres?sslmode=no-verify`,
    );
  });

  it("leaves every other database alone", () => {
    const local = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
    expect(runtimeConnectionString(local)).toBe(local);
    expect(
      runtimeConnectionString(
        "postgresql://postgres:secret@db.ref.supabase.co:5432/postgres",
      ),
    ).toContain("db.ref.supabase.co:5432");
  });

  it("does not move backups and migrations off session mode", () => {
    expect(
      normalizeConnectionString(`${LOGIN}@${HOST}:5432/postgres`),
    ).toContain(":5432");
  });
});

describe("RetryingPool", () => {
  const refusal = new Error(
    "(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15",
  );
  const client = { release: () => {} } as unknown as PoolClient;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function connectReturning(...results: (Error | PoolClient)[]) {
    const connect = vi.spyOn(
      Pool.prototype as unknown as { connect: () => Promise<PoolClient> },
      "connect",
    );
    for (const result of results) {
      if (result instanceof Error) connect.mockRejectedValueOnce(result);
      else connect.mockResolvedValueOnce(result);
    }
    return connect;
  }

  it("waits out a short connection shortage", async () => {
    vi.useFakeTimers();
    const connect = connectReturning(refusal, refusal, client);

    const pending = new RetryingPool().connect();
    await vi.runAllTimersAsync();

    expect(await pending).toBe(client);
    expect(connect).toHaveBeenCalledTimes(3);
  });

  it("serves the callback form that Pool.query uses", async () => {
    vi.useFakeTimers();
    connectReturning(refusal, client);

    const received = new Promise((resolve) =>
      new RetryingPool().connect((error, connected) =>
        resolve({ connected, error }),
      ),
    );
    await vi.runAllTimersAsync();

    expect(await received).toEqual({ connected: client, error: undefined });
  });

  it("gives up when the shortage lasts", async () => {
    vi.useFakeTimers();
    const connect = connectReturning(...Array<Error>(5).fill(refusal));

    const failure = new RetryingPool().connect().catch((error) => error);
    await vi.runAllTimersAsync();

    expect(await failure).toBe(refusal);
    expect(connect).toHaveBeenCalledTimes(5);
  });

  it("does not repeat a failure that waiting cannot fix", async () => {
    const wrongPassword = new Error("password authentication failed");
    const connect = connectReturning(wrongPassword);

    await expect(new RetryingPool().connect()).rejects.toBe(wrongPassword);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(isConnectionRefused(wrongPassword)).toBe(false);
  });
});
