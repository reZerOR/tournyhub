import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LiveCountdown } from "@/features/auctions/live/live-countdown";

describe("LiveCountdown", () => {
  it.each([false, true])(
    "leaves the time out of server HTML the browser could not match (compact: %s)",
    (compact) => {
      const html = renderToString(
        createElement(LiveCountdown, {
          clockOffsetMs: 0,
          closeDeadline: new Date(Date.now() + 4_000).toISOString(),
          compact,
          warningDeadline: null,
        }),
      );

      expect(html).not.toMatch(/\d/);
    },
  );
});
