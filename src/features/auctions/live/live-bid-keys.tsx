"use client";

import { useId, useState, type FormEvent } from "react";
import { CircleCheck, Gavel, Pause, WifiOff } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Credits, LiveModule } from "./live-parts";
import { formatCredits } from "./live-theme";

/** Jump keys, in Bid Increments above the current price. */
const JUMP_STEPS = [2, 5, 10];

/** Why bidding is closed to this Team right now, or null when it is open. */
export type BidBlock =
  "finalizing" | "leading" | "none_active" | "paused" | "reconnecting";

const BLOCKS: Record<
  BidBlock,
  { className: string; icon?: typeof Pause; label: string }
> = {
  finalizing: { className: "bg-muted", label: "Finalizing this Player…" },
  leading: {
    className: "bg-success text-success-foreground",
    icon: CircleCheck,
    label: "Your Team leads this Player.",
  },
  none_active: { className: "bg-muted", label: "Waiting for the next Player" },
  paused: {
    className: "bg-warning text-warning-foreground",
    icon: Pause,
    label: "Auction paused",
  },
  reconnecting: {
    className: "bg-muted text-destructive",
    icon: WifiOff,
    label: "Reconnecting before bidding is available…",
  },
};

export function LiveBidKeys({
  bidIncrement,
  block,
  currentPrice,
  nextBid,
  onBid,
  onBidNext,
  pending,
  remainingBudget,
}: {
  bidIncrement: number;
  block: BidBlock | null;
  currentPrice: null | number;
  nextBid: null | number;
  /** Submits exactly this amount. */
  onBid: (amount: number) => Promise<void>;
  /** Submits whatever the next valid Bid is when the server answers. */
  onBidNext: () => Promise<void>;
  pending: boolean;
  remainingBudget: number;
}) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const open = block === null && nextBid !== null;
  const amount = typed === "" ? null : Number(typed);
  const problem =
    !open || amount === null
      ? null
      : amount < nextBid
        ? `The next Bid is ${formatCredits(nextBid)} cr or more.`
        : amount > remainingBudget
          ? `Only ${formatCredits(remainingBudget)} cr remain.`
          : null;
  const cannotAfford = open && nextBid > remainingBudget;
  const state = block ? BLOCKS[block] : null;

  const submitTyped = (event: FormEvent) => {
    event.preventDefault();
    if (!open || pending || amount === null || problem) return;
    void onBid(amount).then(() => setTyped(""));
  };

  return (
    <LiveModule aria-label="Place a Bid">
      <div className="flex flex-col gap-3 p-4">
        {state ? (
          <div
            className={cn(
              "flex min-h-14 items-center justify-center gap-2 rounded-[9px] px-3 text-center text-base font-semibold",
              state.className,
            )}
            role="status"
          >
            {state.icon && <state.icon aria-hidden className="size-5" />}
            {state.label}
          </div>
        ) : (
          <Button
            className="h-14 w-full text-lg"
            disabled={pending || !open || cannotAfford}
            onClick={() => void onBidNext()}
            size="xl"
            type="button"
            variant="bid"
          >
            {pending ? <Spinner /> : <Gavel data-icon="inline-start" />}
            Bid {formatCredits(nextBid)} cr
          </Button>
        )}

        <div className="grid grid-cols-3 gap-2">
          {JUMP_STEPS.map((step) => {
            const jump = step * Math.max(1, bidIncrement);
            const target = currentPrice === null ? null : currentPrice + jump;
            return (
              <Button
                aria-label={
                  target === null
                    ? `Jump by ${jump} cr`
                    : `Jump to ${formatCredits(target)} cr`
                }
                className="h-13 flex-col gap-0"
                disabled={
                  !open ||
                  pending ||
                  target === null ||
                  target > remainingBudget
                }
                key={step}
                onClick={() => target !== null && void onBid(target)}
                type="button"
                variant="outline"
              >
                <span className="text-base font-semibold tabular-nums">
                  {formatCredits(target)}
                </span>
                <span className="text-xs font-normal opacity-80">
                  +{formatCredits(jump)}
                </span>
              </Button>
            );
          })}
        </div>

        <form className="flex flex-col gap-1.5" onSubmit={submitTyped}>
          <Field data-invalid={!!problem}>
            <FieldLabel htmlFor={id}>Your own amount</FieldLabel>
            <div className="flex gap-2">
              <span className="relative min-w-0 flex-1">
                <Input
                  aria-describedby={`${id}-problem`}
                  aria-invalid={!!problem}
                  className="h-9 pr-8 text-base font-semibold tabular-nums md:text-base"
                  disabled={!open}
                  id={id}
                  inputMode="numeric"
                  maxLength={9}
                  onChange={(event) =>
                    setTyped(event.target.value.replace(/\D/g, ""))
                  }
                  placeholder={open ? `${nextBid} or more` : undefined}
                  value={typed}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground"
                >
                  cr
                </span>
              </span>
              <Button
                className="h-9 shrink-0 px-4"
                disabled={!open || pending || amount === null}
                type="submit"
                variant="outline"
              >
                Place Bid
              </Button>
            </div>
          </Field>
          <p
            aria-live="polite"
            className="min-h-4 text-xs text-destructive"
            id={`${id}-problem`}
          >
            {problem}
          </p>
        </form>

        <p className="flex justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
          <span>{open ? "Left after the next Bid" : "Budget remaining"}</span>
          <Credits
            className="font-medium text-foreground"
            value={
              open && !cannotAfford
                ? remainingBudget - nextBid
                : remainingBudget
            }
          />
        </p>
      </div>
    </LiveModule>
  );
}
