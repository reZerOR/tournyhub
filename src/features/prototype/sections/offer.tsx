"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, Shuffle } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useDemo } from "../demo-state";
import { Cr, Head, Module, formatCredits, type Section } from "../parts";

function useRandomOffer() {
  const { offer, waiting } = useDemo();
  return () => {
    const next = waiting[Math.floor(Math.random() * waiting.length)];
    if (next) offer(next.id);
  };
}

function InlineForm() {
  const { offer, waiting } = useDemo();
  const id = useId();
  const random = useRandomOffer();
  const [choice, setChoice] = useState("");
  const chosen = waiting.some((player) => player.id === choice) ? choice : "";
  return (
    <Module>
      <form
        className="flex flex-col gap-3 p-4 @md:flex-row @md:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (chosen) offer(chosen);
        }}
      >
        <Field className="flex-1">
          <FieldLabel htmlFor={id}>Next Player</FieldLabel>
          <NativeSelect
            id={id}
            onChange={(event) => setChoice(event.target.value)}
            value={chosen}
          >
            <NativeSelectOption value="">Choose a Player</NativeSelectOption>
            {waiting.map((player) => (
              <NativeSelectOption key={player.id} value={player.id}>
                {player.name}, {formatCredits(player.startingPrice)} cr
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex gap-2">
          <Button disabled={!chosen} type="submit">
            Offer Player
          </Button>
          <Button onClick={random} type="button" variant="secondary">
            <Shuffle data-icon="inline-start" /> Random
          </Button>
        </div>
      </form>
    </Module>
  );
}

function SearchList() {
  const { offer, waiting } = useDemo();
  const id = useId();
  const random = useRandomOffer();
  const [query, setQuery] = useState("");
  const rows = waiting.filter((player) =>
    player.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Module>
      <div className="relative p-3">
        <label className="sr-only" htmlFor={id}>
          Find the next Player
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-6 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          className="h-8 pl-8"
          id={id}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find the next Player"
          type="search"
          value={query}
        />
      </div>
      <ul className="max-h-56 divide-y divide-border overflow-y-auto border-y px-4">
        {rows.map((player) => (
          <li
            className="flex min-h-10 items-center justify-between gap-3"
            key={player.id}
          >
            <span className="min-w-0 flex-1 truncate font-medium">
              {player.name}
            </span>
            <Cr
              className="text-muted-foreground"
              value={player.startingPrice}
            />
            <Button
              aria-label={`Offer ${player.name}`}
              onClick={() => offer(player.id)}
              size="sm"
              variant="outline"
            >
              Offer
            </Button>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="py-3 text-muted-foreground">
            No waiting Player has that name.
          </li>
        )}
      </ul>
      <div className="p-3">
        <Button className="w-full" onClick={random} size="lg">
          <Shuffle data-icon="inline-start" /> Offer a random Player
        </Button>
      </div>
    </Module>
  );
}

const DRAW_MS = 1400;
function RandomDraw() {
  const { activePlayer, offer, waiting } = useDemo();
  const [shown, setShown] = useState<null | string>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);
  const draw = () => {
    if (waiting.length === 0) return;
    const pick = waiting[Math.floor(Math.random() * waiting.length)]!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      offer(pick.id);
      return;
    }
    // Names pass quickly, then slow into the Player that was drawn.
    const steps = 12;
    for (let step = 0; step < steps; step++) {
      timers.current.push(
        setTimeout(
          () => setShown(waiting[step % waiting.length]!.name),
          DRAW_MS * (step / steps) ** 2,
        ),
      );
    }
    timers.current.push(
      setTimeout(() => {
        setShown(null);
        offer(pick.id);
      }, DRAW_MS),
    );
  };
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex h-24 flex-col items-center justify-center overflow-hidden rounded-[10px] bg-foreground px-3 text-center text-background">
          <span className="max-w-full truncate text-2xl font-semibold tracking-tight">
            {shown ?? activePlayer.name}
          </span>
          <span aria-live="polite" className="text-xs opacity-80">
            {shown ? "Drawing" : "On offer now"}
          </span>
        </div>
        <Button
          disabled={shown !== null || waiting.length === 0}
          onClick={draw}
          size="xl"
        >
          <Shuffle data-icon="inline-start" /> Draw from {waiting.length}{" "}
          Players
        </Button>
      </div>
    </Module>
  );
}

function PlayerKeys() {
  const { offer, waiting } = useDemo();
  return (
    <Module>
      <Head title="Offer next">{waiting.length} waiting</Head>
      <ul className="grid grid-cols-2 gap-2 px-4 pb-4 @md:grid-cols-3">
        {waiting.map((player) => (
          <li key={player.id}>
            <Button
              className="h-13 w-full flex-col items-start gap-0 px-3"
              onClick={() => offer(player.id)}
              variant="outline"
            >
              <span className="max-w-full truncate font-semibold">
                {player.name}
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                <Cr value={player.startingPrice} />
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </Module>
  );
}

function PickTable() {
  const { offer, waiting } = useDemo();
  const name = useId();
  const [choice, setChoice] = useState<null | string>(null);
  const chosen = waiting.find((player) => player.id === choice);
  return (
    <Module>
      <div className="px-2 pt-2">
        <Table aria-label="Players waiting to be offered">
          <TableHeader>
            <TableRow>
              <TableHead>Player</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Starts at</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {waiting.map((player) => (
              <TableRow
                className={cn(player.id === choice && "bg-white/60")}
                key={player.id}
              >
                <TableCell>
                  <label className="flex cursor-pointer items-center gap-2.5 font-medium">
                    <input
                      checked={player.id === choice}
                      className="size-4 accent-primary"
                      name={name}
                      onChange={() => setChoice(player.id)}
                      type="radio"
                    />
                    {player.name}
                  </label>
                </TableCell>
                <TableCell>{player.role}</TableCell>
                <TableCell className="text-right">
                  <Cr value={player.startingPrice} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex justify-end border-t p-3">
        <Button
          disabled={!chosen}
          onClick={() => chosen && offer(chosen.id)}
          size="lg"
        >
          {chosen ? `Offer ${chosen.name}` : "Choose a Player"}
        </Button>
      </div>
    </Module>
  );
}

export const offerSection: Section = {
  id: "offer",
  role: "organizer",
  title: "Offer the next Player",
  variants: [
    {
      name: "Inline form",
      note: "Today's form, tightened. The platform picker suits a long list.",
      View: InlineForm,
    },
    {
      name: "Search list",
      note: "Type two letters and press Offer. No menu to open.",
      View: SearchList,
    },
    {
      name: "Random draw",
      note: "Makes the draw a moment the room can watch. For Random Selection.",
      View: RandomDraw,
    },
    {
      name: "Player keys",
      note: "One press offers a Player. Good for a small Tier.",
      View: PlayerKeys,
    },
    {
      name: "Pick table",
      needs: "Player role",
      note: "Compare before you choose. The key names the Player you picked.",
      View: PickTable,
    },
  ],
};
