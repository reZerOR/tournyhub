/**
 * Normalizes cloud provider connection strings for node-postgres.
 *
 * Hosted Supabase databases require SSL. Node's TLS validator rejects
 * Supabase pooler certificate chains with SELF_SIGNED_CERT_IN_CHAIN when
 * `sslmode=require` is parsed as verify-full. Using `sslmode=no-verify` ensures
 * transport encryption remains active while preventing certificate verification
 * crashes in serverless runtimes.
 */
export function normalizeConnectionString(rawUrl: string): string {
  if (
    rawUrl.includes("pooler.supabase.com") ||
    rawUrl.includes("supabase.co")
  ) {
    if (!rawUrl.includes("sslmode=")) {
      return `${rawUrl}${rawUrl.includes("?") ? "&" : "?"}sslmode=no-verify`;
    }
    return rawUrl
      .replace("sslmode=require", "sslmode=no-verify")
      .replace("sslmode=verify-full", "sslmode=no-verify")
      .replace("sslmode=verify-ca", "sslmode=no-verify");
  }
  return rawUrl;
}

/**
 * The connection string the running app must use.
 *
 * Supabase's shared pooler answers on two ports of the same host with the same
 * credentials. Port 5432 is session mode: each client keeps a database
 * connection until it disconnects, and the pooler refuses everyone beyond 15.
 * On serverless that takes the whole site down as soon as a Live Auction wakes
 * a few Function instances, as it did on 2026-12-26. Port 6543 is transaction
 * mode, which lends a connection for one transaction at a time.
 *
 * A wrong port looks fine until the busiest moment, so it is corrected here
 * instead of trusted to a setting. Backups and migrations need session mode and
 * do not come through this function.
 */
export function runtimeConnectionString(rawUrl: string): string {
  return normalizeConnectionString(rawUrl).replace(
    /(\.pooler\.supabase\.com)(?::5432)?(?=[/?]|$)/i,
    "$1:6543",
  );
}
