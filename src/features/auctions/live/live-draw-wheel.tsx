"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Shuffle } from "lucide-react";
import { cn } from "cn";

import {
  DRAW_HOLD_MS,
  landingRotation,
  segmentAt,
  type LiveDraw,
} from "./live-draw";
import { LiveModule, LiveModuleHead } from "./live-parts";
import type { LiveTone } from "./live-sound";

const CENTER = 160;
const RADIUS = 150;
const HUB = 25;
/** How far the pointer reaches. Names stop short of it. */
const POINTER = 48;
/** Beyond this many slices a name no longer fits its slice. */
const MOST_NAMED_SLICES = 24;
const FACES = ["var(--key)", "var(--key-soft)", "var(--muted)"];

function point(angle: number, radius: number): string {
  const radians = ((angle - 90) * Math.PI) / 180;
  // Fixed precision keeps the server and browser markup identical.
  return `${(CENTER + radius * Math.cos(radians)).toFixed(2)} ${(CENTER + radius * Math.sin(radians)).toFixed(2)}`;
}

function slicePath(index: number, count: number): string {
  const segment = 360 / count;
  const start = index * segment;
  // A lone slice is the whole face, which one arc cannot draw.
  if (count === 1)
    return `M ${point(0, RADIUS)} A ${RADIUS} ${RADIUS} 0 1 1 ${point(180, RADIUS)} A ${RADIUS} ${RADIUS} 0 1 1 ${point(0, RADIUS)} Z`;
  return `M ${CENTER} ${CENTER} L ${point(start, RADIUS)} A ${RADIUS} ${RADIUS} 0 ${segment > 180 ? 1 : 0} 1 ${point(start + segment, RADIUS)} Z`;
}

/** Neighbours never share a face, including the last slice and the first. */
function faceFor(index: number, count: number): string {
  if (index === count - 1 && count % 3 === 1 && count > 1) return FACES[1]!;
  return FACES[index % 3]!;
}

function shorten(name: string, count: number): string {
  const room = count > 14 ? 12 : 13;
  return name.length > room ? `${name.slice(0, room - 1).trimEnd()}…` : name;
}

/** Fast away, then a long settle, so the last few names pass one by one. */
function settle(progress: number): number {
  return 1 - (1 - progress) ** 3.4;
}

/**
 * The draw. The wheel turns under a pointer that is fixed to the hub, and stops
 * on the Player the server already chose.
 */
export function LiveDrawWheel({
  children,
  draw,
  idleNames,
  onTone,
}: {
  /** The Organizer's controls. */
  children?: ReactNode;
  draw: LiveDraw | null;
  idleNames: { id: string; name: string }[];
  onTone: (tone: LiveTone) => void;
}) {
  const wheel = useRef<SVGGElement>(null);
  const pointer = useRef<SVGGElement>(null);
  const rotation = useRef(0);
  const [under, setUnder] = useState<null | number>(null);
  const [landedFor, setLandedFor] = useState<null | string>(null);
  const tone = useRef(onTone);
  useEffect(() => {
    tone.current = onTone;
  });

  const names = draw?.names ?? idleNames;
  const count = names.length;
  const landed = draw !== null && landedFor === draw.presentationId;

  useEffect(() => {
    if (!draw) return;
    const total = draw.names.length;
    const winner = draw.names.findIndex((entry) => entry.id === draw.winnerId);
    const from = rotation.current;
    const to = landingRotation({
      count: total,
      from,
      index: winner,
      turns: Math.max(2, Math.round(draw.durationMs / 700)),
    });
    let frame = 0;
    let last = segmentAt(from, total);
    let startedAt: null | number = null;
    let tickedAt = 0;
    const step = (now: number) => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / draw.durationMs);
      rotation.current = from + (to - from) * settle(progress);
      wheel.current?.setAttribute(
        "transform",
        `rotate(${rotation.current} ${CENTER} ${CENTER})`,
      );
      const current = segmentAt(rotation.current, total);
      if (current !== last) {
        last = current;
        setUnder(current);
        // A fast wheel would tick faster than anyone can hear.
        if (now - tickedAt > 45) {
          tickedAt = now;
          tone.current("tick");
          pointer.current?.animate(
            [{ transform: "rotate(-7deg)" }, { transform: "rotate(0deg)" }],
            { duration: 90, easing: "ease-out" },
          );
        }
      }
      if (progress < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      setUnder(winner);
      setLandedFor(draw.presentationId);
      tone.current("drawn");
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [draw]);

  const reading = draw && under !== null ? names[under]?.name : null;
  return (
    <LiveModule>
      <LiveModuleHead title="Player draw">
        {count} {count === 1 ? "Player" : "Players"}
      </LiveModuleHead>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <div className="relative mx-auto w-full max-w-[21rem]">
          <svg
            aria-label={`Wheel of ${count} Players who can be drawn`}
            className="block w-full"
            role="img"
            viewBox="0 0 320 320"
          >
            <circle
              cx={CENTER}
              cy={CENTER}
              fill="var(--foreground)"
              r={RADIUS + 8}
            />
            {count === 0 ? (
              <circle cx={CENTER} cy={CENTER} fill="var(--muted)" r={RADIUS} />
            ) : (
              <g ref={wheel}>
                {names.map((entry, index) => {
                  const isWinner = landed && entry.id === draw?.winnerId;
                  const middle = (index + 0.5) * (360 / count);
                  return (
                    <g key={entry.id}>
                      <path
                        className="transition-[fill] duration-150"
                        d={slicePath(index, count)}
                        fill={
                          isWinner ? "var(--warning)" : faceFor(index, count)
                        }
                        stroke="var(--foreground)"
                        strokeOpacity={count > 60 ? 0.1 : 0.25}
                      />
                      {count <= MOST_NAMED_SLICES && (
                        <text
                          className="font-medium"
                          dominantBaseline="central"
                          fill="var(--foreground)"
                          fontSize={count > 14 ? 11 : 13}
                          fontWeight={isWinner ? 700 : 500}
                          textAnchor="end"
                          transform={`rotate(${(middle - 90).toFixed(3)} ${CENTER} ${CENTER})`}
                          x={CENTER + RADIUS - 9}
                          y={CENTER}
                        >
                          {shorten(entry.name, count)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}
            {/* The indicator grows out of the hub and points to the top. */}
            <g
              ref={pointer}
              style={{ transformOrigin: `${CENTER}px ${CENTER}px` }}
            >
              <path
                d={`M ${CENTER - 13} ${CENTER - 16} L ${CENTER} ${CENTER - POINTER} L ${CENTER + 13} ${CENTER - 16} Z`}
                fill="var(--primary)"
                stroke="var(--key)"
                strokeLinejoin="round"
                strokeWidth="3"
              />
              <circle
                cx={CENTER}
                cy={CENTER}
                fill="var(--primary)"
                r={HUB}
                stroke="var(--key)"
                strokeWidth="4"
              />
            </g>
          </svg>
          <Shuffle
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 size-5 -translate-1/2 text-primary-foreground"
          />
        </div>

        <p
          className={cn(
            "flex min-h-14 items-center justify-center rounded-[10px] px-3 text-center text-2xl font-semibold tracking-tight transition-colors duration-150",
            landed
              ? "bg-warning text-warning-foreground"
              : "bg-foreground text-background",
          )}
          style={{ transitionDuration: `${DRAW_HOLD_MS / 5}ms` }}
        >
          <span className="max-w-full truncate">
            {reading ??
              (draw
                ? "Drawing…"
                : count === 0
                  ? "No Player left to draw"
                  : "Ready to draw")}
          </span>
        </p>
        {children}
      </div>
    </LiveModule>
  );
}
