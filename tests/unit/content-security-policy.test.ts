import { describe, expect, it } from "vitest";

import { buildContentSecurityPolicy } from "@/config/content-security-policy";

describe("buildContentSecurityPolicy", () => {
  it.each([
    ["https://project.supabase.co", "wss://project.supabase.co"],
    ["http://127.0.0.1:54321", "ws://127.0.0.1:54321"],
  ])("lets the console open the Realtime socket for %s", (http, socket) => {
    const policy = buildContentSecurityPolicy({
      isProduction: true,
      supabaseUrl: http,
    });

    expect(policy.split("; ")).toContain(
      `connect-src 'self' ${http} ${socket}`,
    );
  });

  it("allows eval only outside production", () => {
    const build = (isProduction: boolean) =>
      buildContentSecurityPolicy({
        isProduction,
        supabaseUrl: "https://project.supabase.co",
      });

    expect(build(true)).not.toContain("unsafe-eval");
    expect(build(false)).toContain("unsafe-eval");
  });
});
