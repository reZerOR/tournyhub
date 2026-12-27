"use client";

import { useState } from "react";
import { Gavel, Pause, Timer } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";

import { useClock, useDemo, useNow } from "../demo-state";
import { Module, type Section } from "../parts";

function clockLabel(clock: ReturnType<typeof useClock>): string {
  if (clock.paused) return "Clock held";
  return clock.final ? "Final seconds" : "Timed Close";
}

function DrainBar() {
  const clock = useClock();
  return (
    <Module>
      <div className="flex flex-col gap-2.5 p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">{clockLabel(clock)}</span>
          <span className="text-xl font-semibold tabular-nums">
            {clock.text} s
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-foreground/12">
          <div
            className={cn(
              "h-full w-full origin-left",
              clock.final ? "bg-warning" : "bg-foreground",
            )}
            style={{ transform: `scaleX(${clock.fraction})` }}
          />
        </div>
      </div>
    </Module>
  );
}

function BigDigits() {
  const clock = useClock();
  return (
    <Module>
      <div
        className={cn(
          "flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-150",
          clock.final && "bg-warning",
        )}
      >
        <span className="text-7xl leading-none font-semibold tracking-tight tabular-nums">
          {clock.text}
        </span>
        <span className="text-right font-medium">{clockLabel(clock)}</span>
      </div>
    </Module>
  );
}

function LampRow() {
  const clock = useClock();
  const count = clock.total === 5 ? 5 : 15;
  const lit = Math.ceil(clock.fraction * count);
  return (
    <Module>
      <div className="flex items-center gap-4 p-4">
        <span className="w-14 shrink-0 text-3xl leading-none font-semibold tracking-tight tabular-nums">
          {clock.text}
        </span>
        <div aria-hidden className="flex h-7 flex-1 gap-1">
          {Array.from({ length: count }, (_, index) => (
            <span
              className={cn(
                "flex-1 rounded-[4px] transition-colors duration-150",
                index >= lit
                  ? "bg-foreground/10 shadow-well"
                  : clock.final
                    ? "bg-warning shadow-[0_0_0_1px_rgb(0_0_0/0.15)]"
                    : "bg-foreground",
              )}
              key={index}
            />
          ))}
        </div>
      </div>
    </Module>
  );
}

function Dial() {
  const clock = useClock();
  const length = 2 * Math.PI * 42;
  return (
    <Module>
      <div className="flex items-center gap-4 p-4">
        <div className="relative size-24 shrink-0">
          <svg
            aria-hidden
            className="size-full -rotate-90"
            fill="none"
            viewBox="0 0 100 100"
          >
            <circle
              className="stroke-foreground/12"
              cx="50"
              cy="50"
              r="42"
              strokeWidth="12"
            />
            <circle
              cx="50"
              cy="50"
              r="42"
              stroke={clock.final ? "var(--warning)" : "var(--foreground)"}
              strokeDasharray={length}
              strokeDashoffset={length * (1 - clock.fraction)}
              strokeWidth="12"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-2xl font-semibold tabular-nums">
            {clock.text}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-base font-semibold">{clockLabel(clock)}</span>
          <span className="text-muted-foreground">
            {clock.final
              ? "A new Bid puts 5 s back"
              : `Closes ${clock.total} s after the offer`}
          </span>
        </div>
      </div>
    </Module>
  );
}

const CALLS = ["Going once", "Going twice", "Sold"];

/** Manual Close is a three-second warning, which is exactly three calls. */
function ThreeCalls() {
  const { paused } = useDemo();
  const [startedAt, setStartedAt] = useState<null | number>(null);
  const now = useNow();
  const elapsed =
    startedAt === null || now === null ? null : (now - startedAt) / 1000;
  const step = elapsed === null ? -1 : Math.min(2, Math.floor(elapsed));
  const running = elapsed !== null && elapsed < 2;
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <ol className="grid grid-cols-3 gap-1.5">
          {CALLS.map((call, index) => (
            <li
              className={cn(
                "flex min-h-14 items-center justify-center rounded-lg px-1 text-center font-semibold transition-colors duration-150",
                index > step
                  ? "bg-foreground/7 text-muted-foreground"
                  : index === 2
                    ? "bg-success text-success-foreground"
                    : "bg-warning text-warning-foreground",
              )}
              key={call}
            >
              {call}
            </li>
          ))}
        </ol>
        <Button
          disabled={paused}
          onClick={() => setStartedAt(running ? null : Date.now())}
          size="lg"
          variant={running ? "outline" : "default"}
        >
          {!running && <Gavel data-icon="inline-start" />}
          {running ? "Cancel close" : "Start 3-second close"}
        </Button>
      </div>
    </Module>
  );
}

function EdgeLine() {
  const clock = useClock();
  const { activePlayer } = useDemo();
  return (
    <Module>
      <div className="h-1.5 bg-foreground/10">
        <div
          className={cn(
            "h-full origin-left",
            clock.final ? "bg-warning" : "bg-foreground",
          )}
          style={{ transform: `scaleX(${clock.fraction})` }}
        />
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="truncate font-semibold">{activePlayer.name}</span>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[6px] px-2 font-semibold tabular-nums",
            clock.final ? "bg-warning" : "bg-foreground/8",
          )}
        >
          {clock.paused ? (
            <Pause aria-hidden className="size-3.5" />
          ) : (
            <Timer aria-hidden className="size-3.5" />
          )}
          {clock.text} s
        </span>
      </div>
    </Module>
  );
}

export const clockSection: Section = {
  id: "clock",
  role: "both",
  title: "Countdown",
  variants: [
    {
      name: "Drain bar",
      note: "Reads at a glance and by number. The safe choice.",
      View: DrainBar,
    },
    {
      name: "Big digits",
      note: "The whole module turns yellow for the final five seconds.",
      View: BigDigits,
    },
    {
      name: "Lamp row",
      note: "Lamps go out one by one, like the console it belongs to.",
      View: LampRow,
    },
    {
      name: "Dial",
      note: "Has room to explain the five-second rule while it runs.",
      View: Dial,
    },
    {
      name: "Three calls",
      note: "Built for Manual Close. Start it to see the calls run.",
      View: ThreeCalls,
    },
    {
      name: "Edge line",
      note: "A thin line along the top of another module. Takes almost no space.",
      View: EdgeLine,
    },
  ],
};
