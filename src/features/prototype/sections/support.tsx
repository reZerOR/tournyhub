"use client";

import { useState } from "react";
import {
  ChevronDown,
  CircleCheck,
  CircleX,
  Pause,
  TriangleAlert,
  WifiOff,
  X,
} from "lucide-react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LIVE_SHORTCUTS } from "@/features/auctions/live/live-feedback";

import { PLAYER_FIELDS, REJECTIONS, useDemo } from "../demo-state";
import {
  Cap,
  Cr,
  Head,
  Kbd,
  Module,
  formatCredits,
  type Section,
} from "../parts";

/* ---- Player details ---- */

function usePlayerFacts(): { label: string; value: string }[] {
  const { activePlayer, tier } = useDemo();
  return [
    { label: "Role", value: activePlayer.role },
    { label: "Tier", value: tier.label },
    {
      label: "Starting Price",
      value: `${formatCredits(activePlayer.startingPrice)} cr`,
    },
    ...PLAYER_FIELDS,
  ];
}

/** Details float over the console, so their versions use the pop surface. */
function Pop({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container relative min-w-0 overflow-hidden rounded-[14px] bg-popover text-sm shadow-pop">
      {children}
    </div>
  );
}

function CloseKey({ className }: { className?: string }) {
  return (
    <Button
      aria-label="Close details"
      className={className}
      size="icon-sm"
      variant="ghost"
    >
      <X />
    </Button>
  );
}

function FactSheet() {
  const { activePlayer } = useDemo();
  return (
    <Pop>
      <div className="flex items-start justify-between gap-3 p-4 pb-2">
        <span className="text-xl font-semibold tracking-tight">
          {activePlayer.name}
        </span>
        <CloseKey />
      </div>
      <dl className="divide-y divide-border px-4 pb-2">
        {usePlayerFacts().map((fact) => (
          <div
            className="flex min-h-9 items-center justify-between gap-4 py-1.5"
            key={fact.label}
          >
            <dt className="text-muted-foreground">{fact.label}</dt>
            <dd className="text-right font-medium">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </Pop>
  );
}

function ProfileCard() {
  const { activePlayer, tier } = useDemo();
  return (
    <Pop>
      <div className="flex min-h-28 items-end justify-between gap-3 bg-foreground p-4 text-background">
        <div className="flex flex-col">
          <span className="text-2xl leading-tight font-semibold tracking-tight">
            {activePlayer.name}
          </span>
          <span className="opacity-80">
            {activePlayer.role}, {tier.label}
          </span>
        </div>
        <Cr
          className="shrink-0 text-xl font-semibold text-[var(--warning)]"
          value={activePlayer.startingPrice}
        />
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 p-4">
        {PLAYER_FIELDS.map((field) => (
          <div className="flex flex-col" key={field.label}>
            <dt className="text-xs text-muted-foreground">{field.label}</dt>
            <dd className="font-medium">{field.value}</dd>
          </div>
        ))}
      </dl>
    </Pop>
  );
}

function SideSheet() {
  const { activePlayer } = useDemo();
  return (
    <div className="flex min-w-0 justify-end overflow-hidden rounded-[14px] bg-foreground/25 text-sm">
      <div className="flex w-[78%] flex-col bg-popover shadow-pop">
        <div className="flex items-center gap-3 border-b p-4">
          <Cap name={activePlayer.name} size="md" />
          <span className="min-w-0 flex-1 truncate font-semibold">
            {activePlayer.name}
          </span>
          <CloseKey />
        </div>
        <dl className="flex flex-col gap-3 p-4">
          {usePlayerFacts().map((fact) => (
            <div className="flex flex-col" key={fact.label}>
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function UnfoldingRow() {
  const { activePlayer, tier } = useDemo();
  const [open, setOpen] = useState(true);
  return (
    <Module>
      <button
        aria-expanded={open}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 text-left hover:bg-white/40"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <Cap name={activePlayer.name} size="md" />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate font-semibold">{activePlayer.name}</span>
          <span className="text-xs text-muted-foreground">
            {activePlayer.role}, {tier.label}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t bg-white/40 px-4 py-3">
          {PLAYER_FIELDS.map((field) => (
            <div className="flex flex-col" key={field.label}>
              <dt className="text-xs text-muted-foreground">{field.label}</dt>
              <dd className="font-medium">{field.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Module>
  );
}

function TagList() {
  const { activePlayer } = useDemo();
  return (
    <Pop>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <Cap name={activePlayer.name} size="md" />
          <span className="min-w-0 flex-1 truncate text-base font-semibold">
            {activePlayer.name}
          </span>
          <Cr className="font-semibold" value={activePlayer.startingPrice} />
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {usePlayerFacts()
            .filter((fact) => fact.label !== "Starting Price")
            .flatMap((fact) =>
              fact.value.split(",").map((value) => (
                <li key={`${fact.label}-${value}`}>
                  <Badge className="h-6 px-2" variant="secondary">
                    <span className="sr-only">{fact.label}: </span>
                    {value.trim()}
                  </Badge>
                </li>
              )),
            )}
        </ul>
      </div>
    </Pop>
  );
}

export const detailsSection: Section = {
  id: "details",
  role: "both",
  title: "Player details",
  variants: [
    {
      name: "Fact sheet",
      note: "Every field on its own line. Handles any number of Custom Player Fields.",
      View: FactSheet,
    },
    {
      name: "Profile card",
      note: "The Player gets a proper introduction.",
      View: ProfileCard,
    },
    {
      name: "Side sheet",
      note: "Leaves the price and Bid key uncovered on a wide screen.",
      View: SideSheet,
    },
    {
      name: "Unfolding row",
      note: "No overlay, so bidding is never hidden.",
      View: UnfoldingRow,
    },
    {
      name: "Tags",
      note: "The smallest. Suits a hover card over a Player's name.",
      View: TagList,
    },
  ],
};

/* ---- State notices ---- */

type Tone = "bad" | "good" | "warn";
const NOTICES: {
  action?: string;
  icon: typeof Pause;
  text: string;
  title: string;
  tone: Tone;
}[] = [
  {
    icon: Pause,
    text: "The clock and the leading Bid are held.",
    title: "Auction paused",
    tone: "warn",
  },
  {
    icon: WifiOff,
    text: "Bidding returns when you are back in step.",
    title: "Reconnecting",
    tone: "bad",
  },
  {
    action: "Bid again",
    icon: TriangleAlert,
    text: "Padma Kings bid 1,400 cr.",
    title: "You were outbid",
    tone: "warn",
  },
  {
    icon: CircleCheck,
    text: "Nothing to do until someone bids.",
    title: "Your Team leads",
    tone: "good",
  },
];

function TintedRows() {
  const demo = useDemo();
  const tones: Record<Tone, string> = {
    bad: "bg-destructive/10 text-destructive",
    good: "bg-success/10 text-success",
    warn: "bg-warning/35",
  };
  return (
    <div className="flex flex-col gap-2 text-sm">
      {NOTICES.map((notice) => (
        <div
          className={cn(
            "flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 py-2",
            tones[notice.tone],
          )}
          key={notice.title}
        >
          <notice.icon aria-hidden className="size-4 shrink-0" />
          <p className="flex-1">
            <span className="font-semibold">{notice.title}.</span> {notice.text}
          </p>
          {notice.action && (
            <Button
              disabled={!demo.canBid}
              onClick={() => demo.bid(demo.nextAmount)}
              size="sm"
              variant="outline"
            >
              {notice.action}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

function StatusPills() {
  const tones: Record<Tone, string> = {
    bad: "bg-destructive text-destructive-foreground",
    good: "bg-success text-success-foreground",
    warn: "bg-warning text-warning-foreground",
  };
  return (
    <Module>
      <ul className="flex flex-wrap gap-2 p-4">
        {NOTICES.map((notice) => (
          <li
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-medium",
              tones[notice.tone],
            )}
            key={notice.title}
          >
            <notice.icon aria-hidden className="size-3.5" /> {notice.title}
          </li>
        ))}
      </ul>
    </Module>
  );
}

function InkBars() {
  const demo = useDemo();
  return (
    <div className="flex flex-col gap-2 text-sm">
      {NOTICES.map((notice) => (
        <div
          className="flex min-h-11 items-center gap-3 rounded-[12px] bg-foreground px-3.5 py-2 text-background shadow-pop"
          key={notice.title}
        >
          <notice.icon
            aria-hidden
            className={cn(
              "size-4 shrink-0",
              notice.tone === "warn" && "text-[var(--warning)]",
            )}
          />
          <p className="flex-1 font-medium">{notice.title}</p>
          {notice.action && (
            <Button
              disabled={!demo.canBid}
              onClick={() => demo.bid(demo.nextAmount)}
              size="sm"
              variant="outline"
            >
              {notice.action}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

function StageCover() {
  const { activePlayer, price } = useDemo();
  return (
    <Module>
      <div className="flex items-baseline justify-between gap-3 p-4 text-muted-foreground">
        <span className="truncate text-base">{activePlayer.name}</span>
        <Cr className="text-base" value={price} />
      </div>
      <div className="flex items-center gap-3 bg-warning p-4 text-warning-foreground">
        <Pause aria-hidden className="size-7 shrink-0" />
        <div className="flex flex-col">
          <span className="text-2xl leading-tight font-semibold tracking-tight">
            Auction paused
          </span>
          <span>The clock and the leading Bid are held.</span>
        </div>
      </div>
    </Module>
  );
}

function OnTheKey() {
  const demo = useDemo();
  const faces: Record<Tone, string> = {
    bad: "bg-muted text-destructive",
    good: "bg-success text-success-foreground",
    warn: "bg-warning text-warning-foreground",
  };
  return (
    <Module>
      <div className="flex flex-col gap-2 p-4">
        {NOTICES.map((notice) =>
          notice.action ? (
            <Button
              disabled={!demo.canBid}
              key={notice.title}
              onClick={() => demo.bid(demo.nextAmount)}
              size="xl"
              variant="bid"
            >
              Outbid. Bid {formatCredits(demo.nextAmount)} cr
            </Button>
          ) : (
            <div
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-[9px] text-[0.9375rem] font-semibold",
                faces[notice.tone],
              )}
              key={notice.title}
            >
              <notice.icon aria-hidden className="size-4.5" /> {notice.title}
            </div>
          ),
        )}
      </div>
    </Module>
  );
}

export const noticesSection: Section = {
  id: "notices",
  role: "both",
  title: "State notices",
  variants: [
    {
      name: "Tinted rows",
      note: "Says what happened and what to expect. Shown in all four states.",
      View: TintedRows,
    },
    {
      name: "Status pills",
      note: "Short enough to live in the header.",
      View: StatusPills,
    },
    {
      name: "Ink bars",
      note: "Match the toasts, so every message looks the same.",
      View: InkBars,
    },
    {
      name: "Stage cover",
      note: "Replaces the price while Paused, so no one tries to bid.",
      View: StageCover,
    },
    {
      name: "On the Bid key",
      note: "The state appears where your thumb already is. For Representatives.",
      View: OnTheKey,
    },
  ],
};

/* ---- Rejected Bids ---- */

function RejectTable() {
  return (
    <Module>
      <Head title="Rejected Bids">{REJECTIONS.length} tonight</Head>
      <div className="px-2 pb-2">
        <Table aria-label="Rejected Bids">
          <TableHeader>
            <TableRow>
              <TableHead>Bid</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {REJECTIONS.map((rejection) => (
              <TableRow key={rejection.time}>
                <TableCell className="font-semibold">
                  <Cr value={rejection.amount} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  {rejection.reason}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {rejection.time}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Module>
  );
}

function RejectGroups() {
  const groups = [
    { count: 2, label: "Below the next Bid" },
    { count: 1, label: "Over Budget" },
    { count: 1, label: "Bidding had closed" },
  ];
  return (
    <Module>
      <Head title="Why Bids were rejected" />
      <ul className="flex flex-col gap-2.5 px-4 pb-4">
        {groups.map((group) => (
          <li
            className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1"
            key={group.label}
          >
            <span>{group.label}</span>
            <span className="font-semibold tabular-nums">{group.count}</span>
            <span
              aria-hidden
              className="col-span-2 h-1.5 overflow-hidden rounded-full bg-foreground/10"
            >
              <span
                className="block h-full rounded-full bg-foreground"
                style={{ width: `${(group.count / REJECTIONS.length) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Module>
  );
}

function RejectRecovery() {
  const { bid, canBid, nextAmount } = useDemo();
  const [open, setOpen] = useState(true);
  return (
    <Module>
      {open ? (
        <div className="flex flex-col gap-3 p-4">
          <p className="flex gap-2.5">
            <CircleX
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-destructive"
            />
            <span>
              <span className="font-semibold">
                Your Bid of 1,300 cr was not placed.
              </span>{" "}
              Padma Kings bid first.
            </span>
          </p>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={!canBid}
              onClick={() => bid(nextAmount)}
              size="lg"
            >
              Bid {formatCredits(nextAmount)} cr
            </Button>
            <Button onClick={() => setOpen(false)} size="lg" variant="outline">
              Let it go
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-14 items-center justify-between gap-3 px-4">
          <span className="text-muted-foreground">Notice closed</span>
          <Button onClick={() => setOpen(true)} size="sm" variant="ghost">
            Show again
          </Button>
        </div>
      )}
    </Module>
  );
}

function RejectLines() {
  return (
    <Module>
      <ul className="flex flex-col divide-y divide-border px-4 py-1">
        {REJECTIONS.map((rejection) => (
          <li className="flex gap-3 py-2.5" key={rejection.time}>
            <CircleX
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-destructive"
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">{rejection.reason}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                Bid {formatCredits(rejection.amount)} cr at {rejection.time}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Module>
  );
}

function RejectFold() {
  const [latest, ...older] = REJECTIONS;
  return (
    <Module>
      <details className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 hover:bg-white/40 [&::-webkit-details-marker]:hidden">
          <Badge variant="destructive">{REJECTIONS.length} rejected</Badge>
          <span className="min-w-0 flex-1 truncate">{latest!.reason}</span>
          <ChevronDown
            aria-hidden
            className="size-4 transition-transform duration-150 group-open:rotate-180"
          />
        </summary>
        <ul className="flex flex-col divide-y divide-border border-t px-4">
          {older.map((rejection) => (
            <li
              className="flex min-h-9 items-center justify-between gap-3"
              key={rejection.time}
            >
              <span className="truncate">{rejection.reason}</span>
              <Cr className="text-muted-foreground" value={rejection.amount} />
            </li>
          ))}
        </ul>
      </details>
    </Module>
  );
}

export const rejectedSection: Section = {
  id: "rejected",
  role: "both",
  title: "Rejected Bids",
  variants: [
    {
      name: "Reject table",
      note: "The full record for the Organizer.",
      View: RejectTable,
    },
    {
      name: "By reason",
      note: "Shows whether people misunderstand a Rule.",
      View: RejectGroups,
    },
    {
      name: "Recover now",
      needs: "the Team that bid first",
      note: "For the Representative: what went wrong and the next move.",
      View: RejectRecovery,
    },
    {
      name: "Plain lines",
      note: "Leads with the reason. Best in a narrow column.",
      View: RejectLines,
    },
    {
      name: "Fold",
      note: "One line until you need it.",
      View: RejectFold,
    },
  ],
};

/* ---- Keyboard shortcuts ---- */

function ShortcutTable() {
  return (
    <Module>
      <Head title="Keyboard" />
      <dl className="divide-y divide-border px-4 pb-2">
        {LIVE_SHORTCUTS.map((shortcut) => (
          <div
            className="flex min-h-9 items-center justify-between"
            key={shortcut.key}
          >
            <dt>{shortcut.description}</dt>
            <dd>
              <Kbd>{shortcut.key.toUpperCase()}</Kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Module>
  );
}

function ShortcutStrip() {
  return (
    <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[10px] bg-foreground px-4 py-2.5 text-xs text-background">
      {LIVE_SHORTCUTS.map((shortcut) => (
        <div
          className="flex flex-row-reverse items-center gap-2"
          key={shortcut.key}
        >
          <dt>{shortcut.description}</dt>
          <dd>
            <Kbd>{shortcut.key.toUpperCase()}</Kbd>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ShortcutKeys() {
  return (
    <Module>
      <dl className="grid grid-cols-4 gap-2 p-4">
        {LIVE_SHORTCUTS.map((shortcut) => (
          <div
            className="flex flex-col-reverse items-center justify-end gap-2 text-center"
            key={shortcut.key}
          >
            <dt className="text-xs leading-snug text-balance">
              {shortcut.description}
            </dt>
            <dd className="flex size-11 key items-center justify-center rounded-[9px] bg-key text-lg font-semibold">
              {shortcut.key.toUpperCase()}
            </dd>
          </div>
        ))}
      </dl>
    </Module>
  );
}

const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
function ShortcutBoard() {
  const byKey = new Map(
    LIVE_SHORTCUTS.map((item) => [item.key.toUpperCase(), item.description]),
  );
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <div aria-hidden className="flex flex-col items-center gap-1">
          {KEY_ROWS.map((row) => (
            <div className="flex gap-1" key={row}>
              {[...row].map((letter) => (
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-[5px] text-xs @sm:size-7.5",
                    byKey.has(letter)
                      ? "bg-foreground font-semibold text-background"
                      : "bg-foreground/7 text-muted-foreground",
                  )}
                  key={letter}
                >
                  {letter}
                </span>
              ))}
            </div>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          {LIVE_SHORTCUTS.map((shortcut) => (
            <li className="flex items-center gap-2" key={shortcut.key}>
              <Kbd>{shortcut.key.toUpperCase()}</Kbd> {shortcut.description}
            </li>
          ))}
        </ul>
      </div>
    </Module>
  );
}

function ShortcutHints() {
  return (
    <Module>
      <ul className="flex flex-wrap gap-2 p-4">
        {LIVE_SHORTCUTS.map((shortcut) => (
          <li key={shortcut.key}>
            <Button variant="outline">
              {shortcut.description}
              <Kbd>{shortcut.key.toUpperCase()}</Kbd>
            </Button>
          </li>
        ))}
      </ul>
    </Module>
  );
}

export const shortcutsSection: Section = {
  id: "shortcuts",
  role: "organizer",
  title: "Keyboard shortcuts",
  variants: [
    {
      name: "List",
      note: "Plain and complete. Suits a dialog.",
      View: ShortcutTable,
    },
    {
      name: "Footer strip",
      note: "Always visible along the bottom of the console.",
      View: ShortcutStrip,
    },
    {
      name: "Large keys",
      note: "Looks like the keys you press.",
      View: ShortcutKeys,
    },
    {
      name: "Keyboard map",
      note: "Shows where your hands go. Assumes a QWERTY layout.",
      View: ShortcutBoard,
    },
    {
      name: "On the controls",
      note: "No separate panel. Each key carries its own letter.",
      View: ShortcutHints,
    },
  ],
};
