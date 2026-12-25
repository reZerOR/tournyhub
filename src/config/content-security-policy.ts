/**
 * The Content Security Policy. `unsafe-eval` is needed by the development
 * compiler's hot reload and is omitted from a production build. Frame
 * ancestors is denied outright, so the application can never be framed.
 */
export function buildContentSecurityPolicy({
  isProduction,
  supabaseUrl,
}: {
  isProduction: boolean;
  supabaseUrl: string;
}): string {
  const { origin } = new URL(supabaseUrl);
  // An `https:` source does not cover `wss:`. Without the second entry the
  // browser blocks the Realtime socket and every console silently falls back to
  // polling.
  const realtimeOrigin = origin.replace(/^http/, "ws");
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${origin} ${realtimeOrigin}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}
