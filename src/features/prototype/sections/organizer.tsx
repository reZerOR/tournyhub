"use client";

import { useState } from "react";
import { Gavel, Pause, Play, RotateCcw, Shuffle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { useDemo } from "../demo-state";
import { Head, Kbd, Module, formatCredits, type Section } from "../parts";

function useControls() {
  const demo = useDemo();
  const random = () => {
    const next = demo.waiting[Math.floor(Math.random() * demo.waiting.length)];
    if (next) demo.offer(next.id);
  };
  return {
    ...demo,
    close: () => demo.setScenario("final"),
    hasBid: demo.topBid !== null,
    random,
    returnPlayer: () => {
      toast(`${demo.activePlayer.name} returned to the Unsold Pool`);
      random();
    },
    togglePause: () => demo.setScenario(demo.paused ? "open" : "paused"),
  };
}

function KeyDeck() {
  const c = useControls();
  const keyClass = "h-18 flex-col gap-1.5";
  return (
    <Module>
      <div className="grid grid-cols-2 gap-2 p-4 @md:grid-cols-4">
        <Button
          className={keyClass}
          disabled={c.paused || !c.hasBid}
          onClick={c.close}
        >
          <Gavel className="size-5" /> Close
        </Button>
        <Button className={keyClass} onClick={c.togglePause} variant="outline">
          {c.paused ? (
            <Play className="size-5" />
          ) : (
            <Pause className="size-5" />
          )}
          {c.paused ? "Resume" : "Pause"}
        </Button>
        <Button
          className={keyClass}
          disabled={c.paused || c.hasBid}
          onClick={c.returnPlayer}
          variant="outline"
        >
          <RotateCcw className="size-5" /> Return
        </Button>
        <Button
          className={keyClass}
          disabled={c.paused || c.hasBid}
          onClick={c.random}
          variant="outline"
        >
          <Shuffle className="size-5" /> Random
        </Button>
      </div>
    </Module>
  );
}

function CommandLine() {
  const c = useControls();
  return (
    <Module className="rounded-[10px]">
      <div className="flex flex-wrap items-center gap-2 p-2">
        <Button onClick={c.togglePause} variant="outline">
          {c.paused ? "Resume" : "Pause"} <Kbd>P</Kbd>
        </Button>
        <Button
          disabled={c.paused || c.hasBid}
          onClick={c.returnPlayer}
          variant="outline"
        >
          Return <Kbd>U</Kbd>
        </Button>
        <Button
          disabled={c.paused || c.hasBid}
          onClick={c.random}
          variant="outline"
        >
          Random <Kbd>N</Kbd>
        </Button>
        <Button
          className="ml-auto"
          disabled={c.paused || !c.hasBid}
          onClick={c.close}
        >
          Start close <Kbd>C</Kbd>
        </Button>
      </div>
    </Module>
  );
}

/** Exactly one main action, chosen from the state of the Auction. */
function NextStep() {
  const c = useControls();
  const step = c.paused
    ? {
        act: c.togglePause,
        fact: "Bids and clock are held",
        label: "Resume auction",
      }
    : c.hasBid
      ? {
          act: c.close,
          fact: `${c.leader?.name} lead at ${formatCredits(c.price)} cr`,
          label: `Close ${c.activePlayer.name}`,
        }
      : {
          act: c.returnPlayer,
          fact: `No Bid at ${formatCredits(c.price)} cr`,
          label: `Return ${c.activePlayer.name}`,
        };
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <p className="text-center font-medium">{step.fact}</p>
        <Button className="h-14 text-lg" onClick={step.act} size="xl">
          {step.label}
        </Button>
        <div className="flex justify-center gap-2">
          {!c.paused && (
            <Button onClick={c.togglePause} variant="ghost">
              <Pause data-icon="inline-start" /> Pause
            </Button>
          )}
          <Button
            disabled={c.paused || c.hasBid}
            onClick={c.random}
            variant="ghost"
          >
            <Shuffle data-icon="inline-start" /> Offer another
          </Button>
        </div>
      </div>
    </Module>
  );
}

function ControlRows() {
  const c = useControls();
  const [reason, setReason] = useState("");
  return (
    <Module>
      <Head title="Organizer controls" />
      <div className="flex flex-col divide-y divide-border border-t px-4">
        <div className="flex min-h-13 items-center justify-between gap-3">
          <span>
            <span className="font-medium">Close bidding</span>
            <span className="text-muted-foreground"> 3 s warning</span>
          </span>
          <Button disabled={c.paused || !c.hasBid} onClick={c.close}>
            Start close
          </Button>
        </div>
        <div className="flex min-h-13 items-center justify-between gap-3">
          <span>
            <span className="font-medium">Auction</span>
            <span className="text-muted-foreground">
              {c.paused ? " paused" : " running"}
            </span>
          </span>
          <Button onClick={c.togglePause} variant="outline">
            {c.paused ? "Resume" : "Pause"}
          </Button>
        </div>
        <form
          className="flex items-end gap-3 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            c.returnPlayer();
            setReason("");
          }}
        >
          <Field className="flex-1">
            <FieldLabel htmlFor="proto-return">
              Reason to return {c.activePlayer.name}
            </FieldLabel>
            <Input
              disabled={c.hasBid || c.paused}
              id="proto-return"
              onChange={(event) => setReason(event.target.value)}
              value={reason}
            />
          </Field>
          <Button
            className="pointer-coarse:h-9"
            disabled={c.hasBid || c.paused || !reason.trim()}
            type="submit"
            variant="outline"
          >
            Return
          </Button>
        </form>
      </div>
    </Module>
  );
}

function Transport() {
  const c = useControls();
  return (
    <Module>
      <div className="flex items-center justify-center gap-5 px-4 pt-5 pb-4">
        <div className="flex flex-col items-center gap-2">
          <Button
            aria-label="Return Player"
            className="size-12 rounded-[12px]"
            disabled={c.paused || c.hasBid}
            onClick={c.returnPlayer}
            variant="outline"
          >
            <RotateCcw className="size-5" />
          </Button>
          <span aria-hidden className="text-xs">
            Return
          </span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <Button
            aria-label={c.paused ? "Resume auction" : "Pause auction"}
            className="size-18 rounded-[16px]"
            onClick={c.togglePause}
            variant={c.paused ? "default" : "outline"}
          >
            {c.paused ? (
              <Play className="size-8" />
            ) : (
              <Pause className="size-8" />
            )}
          </Button>
          <span aria-hidden className="text-xs">
            {c.paused ? "Resume" : "Pause"}
          </span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <Button
            aria-label="Start close"
            className="size-12 rounded-[12px]"
            disabled={c.paused || !c.hasBid}
            onClick={c.close}
            variant={c.paused ? "outline" : "default"}
          >
            <Gavel className="size-5" />
          </Button>
          <span aria-hidden className="text-xs">
            Close
          </span>
        </div>
      </div>
    </Module>
  );
}

export const organizerSection: Section = {
  id: "organizer",
  role: "organizer",
  title: "Organizer controls",
  variants: [
    {
      name: "Key deck",
      note: "Four large keys that never move. Learn it once.",
      View: KeyDeck,
    },
    {
      name: "Command line",
      note: "Shortcuts printed on the keys. Can stick to the bottom of the page.",
      View: CommandLine,
    },
    {
      name: "Next step",
      note: "One main key that changes with the Auction. Best for a first-time Organizer.",
      View: NextStep,
    },
    {
      name: "Control rows",
      note: "Each control sits beside its state, with room for the return reason.",
      View: ControlRows,
    },
    {
      name: "Transport",
      note: "Works like a media player. Good on a tablet.",
      View: Transport,
    },
  ],
};
