"use client";

import { useId, useRef, useState, type PointerEvent } from "react";
import { ChevronsRight, Delete, Gavel } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { INCREMENT, useDemo } from "../demo-state";
import { Cr, Module, formatCredits, type Section } from "../parts";

/** What the Bid key says. A key that cannot be pressed explains itself. */
function keyLabel(demo: ReturnType<typeof useDemo>, amount: number): string {
  if (demo.paused) return "Bidding is paused";
  if (demo.youLead) return `You lead at ${formatCredits(demo.price)} cr`;
  return `Bid ${formatCredits(amount)} cr`;
}

function BudgetLine({ amount }: { amount?: number }) {
  const { you } = useDemo();
  return (
    <p className="flex justify-between gap-3 text-xs text-muted-foreground">
      <span>{amount ? "Left after this Bid" : "Budget remaining"}</span>
      <Cr
        className="font-medium text-foreground"
        value={you.remaining - (amount ?? 0)}
      />
    </p>
  );
}

function OneKey() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <Button
          className="h-16 w-full text-xl"
          disabled={!demo.canBid}
          onClick={() => demo.bid(demo.nextAmount)}
          size="xl"
          variant="bid"
        >
          <Gavel data-icon="inline-start" />
          {keyLabel(demo, demo.nextAmount)}
        </Button>
        <BudgetLine amount={demo.canBid ? demo.nextAmount : undefined} />
      </div>
    </Module>
  );
}

function QuickKeys() {
  const demo = useDemo();
  const jumps = [200, 500, 1000];
  return (
    <Module>
      <div className="grid grid-cols-3 gap-2 p-4">
        <Button
          className="col-span-3 h-14 text-lg"
          disabled={!demo.canBid}
          onClick={() => demo.bid(demo.nextAmount)}
          size="xl"
          variant="bid"
        >
          {keyLabel(demo, demo.nextAmount)}
        </Button>
        {jumps.map((jump) => {
          const amount = demo.price + jump;
          return (
            <Button
              aria-label={`Bid ${formatCredits(amount)} cr, a jump of ${jump}`}
              className="h-14 flex-col gap-0"
              disabled={!demo.canBid || amount > demo.you.remaining}
              key={jump}
              onClick={() => demo.bid(amount)}
              variant="outline"
            >
              <span className="text-base font-semibold tabular-nums">
                {formatCredits(amount)}
              </span>
              <span className="text-xs font-normal opacity-80">
                +{formatCredits(jump)}
              </span>
            </Button>
          );
        })}
        <div className="col-span-3">
          <BudgetLine />
        </div>
      </div>
    </Module>
  );
}

const KNOB = 52;

function SlideToBid() {
  const demo = useDemo();
  const track = useRef<HTMLDivElement>(null);
  const grabbedAt = useRef<null | number>(null);
  const [offset, setOffset] = useState(0);
  const travel = () => (track.current?.clientWidth ?? KNOB) - KNOB - 8;
  const move = (event: PointerEvent) => {
    if (grabbedAt.current === null) return;
    setOffset(
      Math.max(0, Math.min(travel(), event.clientX - grabbedAt.current)),
    );
  };
  const release = () => {
    if (grabbedAt.current !== null && offset >= travel() * 0.9)
      demo.bid(demo.nextAmount);
    grabbedAt.current = null;
    setOffset(0);
  };
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <div
          className="relative h-15 rounded-[12px] bg-well shadow-well"
          ref={track}
        >
          <span className="absolute inset-0 flex items-center justify-center pl-12 text-base font-semibold">
            {demo.canBid
              ? `Slide to bid ${formatCredits(demo.nextAmount)} cr`
              : keyLabel(demo, demo.nextAmount)}
          </span>
          <Button
            aria-label={keyLabel(demo, demo.nextAmount)}
            className="absolute top-1 left-1 size-13 touch-none"
            disabled={!demo.canBid}
            // A pointer has to complete the slide. The keyboard presses the key.
            onClick={(event) => {
              if (event.detail === 0) demo.bid(demo.nextAmount);
            }}
            onLostPointerCapture={release}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              grabbedAt.current = event.clientX - offset;
            }}
            onPointerMove={move}
            style={{
              translate: `${offset}px 0`,
              transitionProperty: offset ? "none" : "translate, box-shadow",
            }}
            variant="bid"
          >
            <ChevronsRight className="size-5" />
          </Button>
        </div>
        <BudgetLine amount={demo.canBid ? demo.nextAmount : undefined} />
      </div>
    </Module>
  );
}

function Keypad() {
  const demo = useDemo();
  const [typed, setTyped] = useState("");
  const amount = typed ? Number(typed) : demo.nextAmount;
  const tooLow = amount < demo.nextAmount;
  const tooHigh = amount > demo.you.remaining;
  const press = (digit: string) =>
    setTyped((current) => (current + digit).replace(/^0+/, "").slice(0, 6));
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <output
          className={cn(
            "flex h-12 items-center justify-end rounded-[9px] bg-well px-3 text-2xl font-semibold tabular-nums shadow-well",
            !typed && "text-muted-foreground",
          )}
        >
          {formatCredits(amount)}
        </output>
        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0"].map(
            (digit) => (
              <Button
                className="h-11 text-lg"
                key={digit}
                onClick={() => press(digit)}
                variant="outline"
              >
                {digit}
              </Button>
            ),
          )}
          <Button
            aria-label="Delete last digit"
            className="h-11"
            onClick={() => setTyped(typed.slice(0, -1))}
            variant="secondary"
          >
            <Delete />
          </Button>
        </div>
        <Button
          className="w-full"
          disabled={!demo.canBid || tooLow || tooHigh}
          onClick={() => {
            demo.bid(amount);
            setTyped("");
          }}
          size="xl"
          variant="bid"
        >
          {demo.canBid && tooLow
            ? `Minimum is ${formatCredits(demo.nextAmount)} cr`
            : demo.canBid && tooHigh
              ? `Only ${formatCredits(demo.you.remaining)} cr remain`
              : keyLabel(demo, amount)}
        </Button>
      </div>
    </Module>
  );
}

function BudgetSlider() {
  const demo = useDemo();
  const id = useId();
  const [wanted, setWanted] = useState(0);
  const amount = Math.min(
    Math.max(wanted, demo.nextAmount),
    demo.you.remaining,
  );
  const risky = amount > demo.safeMax;
  return (
    <Module>
      <div className="flex flex-col gap-4 p-4">
        <Field>
          <div className="flex items-baseline justify-between">
            <FieldLabel htmlFor={id}>Your Bid</FieldLabel>
            <Cr className="text-2xl font-semibold" value={amount} />
          </div>
          <input
            className="h-6 w-full cursor-pointer accent-foreground"
            disabled={!demo.canBid}
            id={id}
            max={demo.you.remaining}
            min={demo.nextAmount}
            onChange={(event) => setWanted(Number(event.target.value))}
            step={INCREMENT}
            type="range"
            value={amount}
          />
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>Next {formatCredits(demo.nextAmount)}</span>
            <span>Safe up to {formatCredits(demo.safeMax)}</span>
            <span>All {formatCredits(demo.you.remaining)}</span>
          </div>
        </Field>
        {risky && (
          <p className="rounded-lg bg-warning/35 px-3 py-2 text-xs">
            This leaves too little to fill your minimum Roster.
          </p>
        )}
        <Button
          disabled={!demo.canBid || risky}
          onClick={() => {
            demo.bid(amount);
            setWanted(0);
          }}
          size="xl"
          variant="bid"
        >
          {keyLabel(demo, amount)}
        </Button>
      </div>
    </Module>
  );
}

function BidAndType() {
  const demo = useDemo();
  const id = useId();
  const [typed, setTyped] = useState("");
  const amount = Number(typed);
  const problem =
    typed && amount < demo.nextAmount
      ? `The next Bid is ${formatCredits(demo.nextAmount)} cr or more.`
      : typed && amount > demo.you.remaining
        ? `Only ${formatCredits(demo.you.remaining)} cr remain.`
        : null;
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <Button
          className="w-full"
          disabled={!demo.canBid}
          onClick={() => demo.bid(demo.nextAmount)}
          size="xl"
          variant="bid"
        >
          {keyLabel(demo, demo.nextAmount)}
        </Button>
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!typed || problem) return;
            demo.bid(amount);
            setTyped("");
          }}
        >
          <Field data-invalid={!!problem}>
            <FieldLabel htmlFor={id}>Another amount</FieldLabel>
            <div className="flex gap-2">
              <Input
                aria-invalid={!!problem}
                className="tabular-nums"
                disabled={!demo.canBid}
                id={id}
                inputMode="numeric"
                onChange={(event) =>
                  setTyped(event.target.value.replace(/\D/g, ""))
                }
                value={typed}
              />
              <Button
                className="shrink-0 pointer-coarse:h-9"
                disabled={!demo.canBid}
                type="submit"
                variant="outline"
              >
                Place Bid
              </Button>
            </div>
          </Field>
          <p aria-live="polite" className="min-h-4 text-xs text-destructive">
            {problem}
          </p>
        </form>
      </div>
    </Module>
  );
}

export const bidSection: Section = {
  id: "bid",
  role: "representative",
  title: "Place a Bid",
  variants: [
    {
      name: "One key",
      note: "Next Bid only. The fastest, and the hardest to get wrong.",
      View: OneKey,
    },
    {
      name: "Quick keys",
      note: "Every key shows its final amount, so a jump is one press.",
      View: QuickKeys,
    },
    {
      name: "Slide to bid",
      note: "Stops accidental Bids on a phone. Slower than a key; Enter still works.",
      View: SlideToBid,
    },
    {
      name: "Keypad",
      note: "Large digits for exact amounts on a tablet or phone.",
      View: Keypad,
    },
    {
      name: "Budget slider",
      needs: "the highest safe Bid",
      note: "Shows how far you can go and still fill your Roster.",
      View: BudgetSlider,
    },
    {
      name: "Key and field",
      note: "Today's two controls with less around them.",
      View: BidAndType,
    },
  ],
};
