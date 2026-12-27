"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Gavel, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Toggle } from "@/components/ui/toggle";

import { DemoProvider, useDemo, type Scenario } from "./demo-state";
import type { Section } from "./parts";
import { SECTIONS, letterFor } from "./registry";

/* Picks live in localStorage so a decision survives a reload. */
const STORAGE_KEY = "tournyhub-prototype-picks";
type Picks = Record<string, number>;
const listeners = new Set<() => void>();
let memory: null | string = null;

function readPicks(): string {
  if (memory === null) {
    try {
      memory = localStorage.getItem(STORAGE_KEY) ?? "{}";
    } catch {
      memory = "{}";
    }
  }
  return memory;
}
function writePicks(picks: Picks) {
  memory = JSON.stringify(picks);
  try {
    localStorage.setItem(STORAGE_KEY, memory);
  } catch {
    // Private windows may refuse storage. The choice still holds until reload.
  }
  listeners.forEach((listener) => listener());
}
function subscribePicks(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function usePicks(): Picks {
  const raw = useSyncExternalStore(subscribePicks, readPicks, () => "{}");
  try {
    return JSON.parse(raw) as Picks;
  } catch {
    return {};
  }
}

const SCENARIOS: { label: string; value: Scenario }[] = [
  { label: "Open", value: "open" },
  { label: "Final seconds", value: "final" },
  { label: "You lead", value: "leading" },
  { label: "Paused", value: "paused" },
];

type Mode = "all" | "page";

function Toolbar({
  mode,
  onMode,
  onPhone,
  phone,
}: {
  mode: Mode;
  onMode: (mode: Mode) => void;
  onPhone: (phone: boolean) => void;
  phone: boolean;
}) {
  const demo = useDemo();
  return (
    <div className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <ToggleGroup
          aria-label="View"
          onValueChange={(value) => value[0] && onMode(value[0] as Mode)}
          value={[mode]}
        >
          <ToggleGroupItem value="all">All versions</ToggleGroupItem>
          <ToggleGroupItem value="page">Your page</ToggleGroupItem>
        </ToggleGroup>
        {mode === "all" && (
          <div className="min-w-0 flex-1 sm:flex-none lg:hidden [&>div]:w-full">
            <NativeSelect
              aria-label="Go to component"
              onChange={(event) =>
                document
                  .getElementById(event.target.value)
                  ?.scrollIntoView({ block: "start" })
              }
              value=""
            >
              <NativeSelectOption disabled value="">
                Go to
              </NativeSelectOption>
              {SECTIONS.map((section) => (
                <NativeSelectOption key={section.id} value={section.id}>
                  {section.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
        <ToggleGroup
          aria-label="Auction state"
          onValueChange={(value) =>
            value[0] && demo.setScenario(value[0] as Scenario)
          }
          value={[demo.scenario]}
        >
          {SCENARIOS.map((scenario) => (
            <ToggleGroupItem
              className="max-sm:px-2 max-sm:text-xs"
              key={scenario.value}
              value={scenario.value}
            >
              {scenario.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-2 lg:ml-auto">
          <Button
            disabled={demo.paused}
            aria-label="Rival bids"
            className="pointer-coarse:h-8"
            onClick={demo.rivalBid}
            variant="outline"
          >
            <Gavel data-icon="inline-start" />
            <span className="max-sm:hidden">Rival bids</span>
          </Button>
          {mode === "all" && (
            <Toggle
              className="max-sm:hidden"
              onPressedChange={onPhone}
              pressed={phone}
              variant="outline"
            >
              <Smartphone /> Phone width
            </Toggle>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionNav({ picks }: { picks: Picks }) {
  return (
    <nav
      aria-label="Components"
      className="sticky top-16 hidden max-h-[calc(100dvh-5rem)] w-52 shrink-0 self-start overflow-y-auto pb-6 lg:block"
    >
      <ol className="flex flex-col">
        {SECTIONS.map((section) => {
          const pick = picks[section.id];
          return (
            <li key={section.id}>
              <a
                className="flex min-h-8 items-center justify-between gap-2 rounded-[7px] px-2.5 text-sm text-muted-foreground transition-colors hover:bg-foreground/7 hover:text-foreground"
                href={`#${section.id}`}
              >
                <span className="truncate">{section.title}</span>
                {pick !== undefined && (
                  <span className="flex size-5 items-center justify-center rounded-[5px] bg-foreground text-xs font-semibold text-background">
                    {letterFor(pick)}
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const ROLE_LABEL = {
  both: "Everyone",
  organizer: "Organizer",
  representative: "Representative",
};

function SectionGallery({
  onPick,
  phone,
  pick,
  section,
}: {
  onPick: (index: number) => void;
  phone: boolean;
  pick: number | undefined;
  section: Section;
}) {
  return (
    <section
      aria-labelledby={`${section.id}-title`}
      className="flex scroll-mt-30 flex-col gap-5 lg:scroll-mt-18"
      id={section.id}
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-foreground/25 pb-2">
        <h2
          className="text-xl font-semibold tracking-tight"
          id={`${section.id}-title`}
        >
          {section.title}
        </h2>
        <span className="text-xs text-muted-foreground">
          {ROLE_LABEL[section.role]}
        </span>
      </div>
      <ul
        className={cn(
          "grid items-start gap-x-6 gap-y-9",
          phone
            ? "grid-cols-[repeat(auto-fill,minmax(min(100%,22.5rem),22.5rem))]"
            : section.wide
              ? "grid-cols-1"
              : "md:grid-cols-2 2xl:grid-cols-3",
        )}
      >
        {section.variants.map((variant, index) => {
          const picked = pick === index;
          return (
            <li
              className={cn(
                "flex min-w-0 flex-col gap-2.5",
                variant.wide && !phone && "col-span-full",
              )}
              data-prototype={`${section.id}-${letterFor(index)}`}
              key={variant.name}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                    picked
                      ? "bg-foreground text-background"
                      : "bg-foreground/10",
                  )}
                >
                  {letterFor(index)}
                </span>
                <h3 className="flex-1 text-sm font-semibold">{variant.name}</h3>
                <Toggle
                  aria-label={`Pick ${variant.name} for ${section.title}`}
                  onPressedChange={() => onPick(index)}
                  pressed={picked}
                  size="sm"
                  variant="outline"
                >
                  {picked && <Check />}
                  {picked ? "Picked" : "Pick"}
                </Toggle>
              </div>
              <variant.View />
              <p className="max-w-[60ch] px-0.5 text-xs leading-relaxed text-muted-foreground">
                {variant.note}
                {variant.needs && (
                  <span className="text-foreground">
                    {" "}
                    Needs new data: {variant.needs}.
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Slot({ id, picks }: { id: string; picks: Picks }) {
  const section = SECTIONS.find((item) => item.id === id)!;
  const variant = section.variants[picks[id] ?? 0]!;
  return (
    <div className="min-w-0">
      <variant.View />
    </div>
  );
}

function AssembledPage({ picks }: { picks: Picks }) {
  const [role, setRole] = useState<"organizer" | "representative">(
    "representative",
  );
  const main =
    role === "organizer"
      ? ["player", "clock", "organizer", "offer"]
      : ["player", "clock", "bid", "your-team"];
  const tools =
    role === "organizer"
      ? ["tiers", "corrections", "direct-sale", "rejected"]
      : [];
  const missing = [
    "header",
    ...main,
    "stream",
    "teams",
    "players",
    ...tools,
  ].filter((id) => picks[id] === undefined);
  const wideTeams = SECTIONS.find((section) => section.id === "teams")!
    .variants[picks.teams ?? 0]!.wide;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          aria-label="Role"
          onValueChange={(value) =>
            value[0] && setRole(value[0] as "organizer" | "representative")
          }
          value={[role]}
        >
          <ToggleGroupItem value="representative">
            Representative
          </ToggleGroupItem>
          <ToggleGroupItem value="organizer">Organizer</ToggleGroupItem>
        </ToggleGroup>
        {missing.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {missing.length} not picked yet, shown as version A
          </p>
        )}
      </div>
      <Slot id="header" picks={picks} />
      <div
        className={cn(
          "grid items-start gap-4 md:grid-cols-2",
          !wideTeams && "xl:grid-cols-3",
        )}
      >
        <div className="flex min-w-0 flex-col gap-4">
          {main.map((id) => (
            <Slot id={id} key={id} picks={picks} />
          ))}
        </div>
        <Slot id="stream" picks={picks} />
        {!wideTeams && <Slot id="teams" picks={picks} />}
      </div>
      {wideTeams && <Slot id="teams" picks={picks} />}
      <Slot id="players" picks={picks} />
      {tools.length > 0 && (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tools.map((id) => (
            <Slot id={id} key={id} picks={picks} />
          ))}
        </div>
      )}
    </div>
  );
}

function PickBar({ picks }: { picks: Picks }) {
  const chosen = SECTIONS.filter((section) => picks[section.id] !== undefined);
  const copy = async () => {
    const text = chosen
      .map((section) => {
        const index = picks[section.id]!;
        return `${section.title}: ${letterFor(index)}, ${section.variants[index]!.name}`;
      })
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${chosen.length} picks`);
    } catch {
      toast.error("The browser blocked copying. Allow clipboard access.");
    }
  };
  return (
    <div className="sticky bottom-0 z-20 border-t bg-background">
      <div className="mx-auto flex max-w-[1720px] items-center gap-3 px-4 py-2.5 sm:px-6">
        <span aria-live="polite" className="ml-auto text-sm tabular-nums">
          <span className="font-semibold">{chosen.length}</span> of{" "}
          {SECTIONS.length} picked
        </span>
        <Button
          disabled={chosen.length === 0}
          onClick={() => writePicks({})}
          variant="ghost"
        >
          Clear
        </Button>
        <Button disabled={chosen.length === 0} onClick={copy}>
          <Copy data-icon="inline-start" /> Copy picks
        </Button>
      </div>
    </div>
  );
}

function Board() {
  const picks = usePicks();
  const [mode, setMode] = useState<Mode>("all");
  const [phone, setPhone] = useState(false);
  const pick = (sectionId: string, index: number) => {
    const next = { ...picks };
    if (next[sectionId] === index) delete next[sectionId];
    else next[sectionId] = index;
    writePicks(next);
  };
  return (
    <div className="setup-console flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-[1720px] flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 pt-5 pb-3 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Live Auction prototypes
        </h1>
        <p className="text-sm text-muted-foreground">
          Demo data. Every version shares one Auction, so a Bid in one moves all
          of them.
        </p>
      </header>
      <Toolbar
        mode={mode}
        onMode={(next) => {
          setMode(next);
          window.scrollTo({ behavior: "instant", top: 0 });
        }}
        onPhone={setPhone}
        phone={phone}
      />
      <main className="mx-auto flex w-full max-w-[1720px] flex-1 gap-8 px-4 py-6 sm:px-6">
        {mode === "all" ? (
          <>
            <SectionNav picks={picks} />
            <div className="flex min-w-0 flex-1 flex-col gap-16">
              {SECTIONS.map((section) => (
                <SectionGallery
                  key={section.id}
                  onPick={(index) => pick(section.id, index)}
                  phone={phone}
                  pick={picks[section.id]}
                  section={section}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="min-w-0 flex-1">
            <AssembledPage picks={picks} />
          </div>
        )}
      </main>
      <PickBar picks={picks} />
    </div>
  );
}

export function PrototypeBoard() {
  return (
    <DemoProvider>
      <Board />
    </DemoProvider>
  );
}
