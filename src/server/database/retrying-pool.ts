import { Pool, type PoolClient } from "pg";

/** Waits between attempts. Together they stay under two seconds. */
const RETRY_DELAYS_MS = [100, 250, 500, 1_000];

const REFUSED =
  /EMAXCONN|max clients reached|max client connections|too many (?:clients|connections)|remaining connection slots/i;
const REFUSED_CODES = new Set(["53300", "ECONNREFUSED", "ECONNRESET"]);

/** True when the database turned the connection away, so a later try may work. */
export function isConnectionRefused(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const { code } = error as Error & { code?: unknown };
  return (
    REFUSED.test(error.message) ||
    (typeof code === "string" && REFUSED_CODES.has(code))
  );
}

type ConnectCallback = (
  error: Error | undefined,
  client: PoolClient | undefined,
  done: (release?: boolean | Error) => void,
) => void;

/**
 * A Pool that waits out a brief connection shortage instead of failing the
 * page or command that met it.
 *
 * Only opening a connection is retried. Nothing has been sent to the database
 * at that point, so a retry can never repeat a Bid or a Sale.
 */
export class RetryingPool extends Pool {
  override connect(): Promise<PoolClient>;
  override connect(callback: ConnectCallback): void;
  override connect(callback?: ConnectCallback): Promise<PoolClient> | void {
    const client = this.connectPatiently();
    if (!callback) return client;
    client.then(
      (connected) => callback(undefined, connected, connected.release),
      (error: Error) => callback(error, undefined, () => {}),
    );
  }

  private async connectPatiently(): Promise<PoolClient> {
    for (const delay of RETRY_DELAYS_MS) {
      try {
        return await super.connect();
      } catch (error) {
        if (!isConnectionRefused(error)) throw error;
        // Spread out, so waiting requests do not all return at one moment.
        const wait = delay * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
    }
    return super.connect();
  }
}
