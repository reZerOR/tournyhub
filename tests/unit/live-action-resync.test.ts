import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  finalize: vi.fn(),
  notify: vi.fn(),
  snapshot: vi.fn(),
}));

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: async () => ({ user: { id: "organizer" } }),
}));
vi.mock("@/server/database/pool", () => ({ getPool: () => ({}) }));
vi.mock("@/server/realtime/grant", () => ({ grantRealtimeAccess: vi.fn() }));
vi.mock("@/server/realtime/notify-revision", () => ({
  notifyRevision: mocks.notify,
}));
vi.mock("@/server/auction-query/live-snapshot", () => ({
  getLiveSnapshot: mocks.snapshot,
}));
vi.mock("@/server/auction-command/close-player", () => ({
  beginManualClose: vi.fn(),
  cancelManualClose: vi.fn(),
  finalizePresentation: mocks.finalize,
}));

import { finalizeAction } from "@/features/auctions/live/live-actions";

describe("a live command whose snapshot cannot be read", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.finalize.mockResolvedValue({
      result: { kind: "sold" },
      revision: 32,
      status: "accepted",
    });
  });

  it("still reports the committed Sale and asks for a resync", async () => {
    mocks.snapshot.mockRejectedValue(new Error("max clients reached"));

    expect(await finalizeAction("auction", { presentationId: "p" })).toEqual({
      outcome: { notice: undefined, status: "accepted" },
      resync: true,
      snapshot: null,
    });
    expect(mocks.notify).toHaveBeenCalledOnce();
  });

  it("does not ask for a resync when access simply ended", async () => {
    mocks.snapshot.mockResolvedValue(null);

    expect(
      await finalizeAction("auction", { presentationId: "p" }),
    ).not.toHaveProperty("resync");
  });
});
