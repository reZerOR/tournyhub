"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { useDemo } from "../demo-state";
import {
  Cr,
  Head,
  Module,
  TeamName,
  formatCredits,
  type Section,
} from "../parts";

function useDirectSale() {
  const demo = useDemo();
  const id = useId();
  const [playerId, setPlayerId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const options = demo.players.filter(
    (player) => player.status === "waiting" || player.status === "unsold",
  );
  const player = options.find((item) => item.id === playerId);
  const team = demo.team(teamId);
  const credits = Number(amount);
  const tooHigh = !!team && credits > team.remaining;
  return {
    amount,
    credits,
    id,
    options,
    player,
    ready: !!player && !!team && credits > 0 && !tooHigh && !!reason.trim(),
    reason,
    setAmount: (value: string) => setAmount(value.replace(/\D/g, "")),
    setPlayer: (value: string) => {
      setPlayerId(value);
      const next = options.find((item) => item.id === value);
      // The Starting Price is the likeliest amount.
      if (next) setAmount(String(next.startingPrice));
    },
    setReason,
    setTeamId,
    submit: () => {
      if (!player || !team) return;
      demo.directSale(player.id, team.id, credits);
      toast(`${player.name} sold to ${team.name}`);
      setPlayerId("");
      setTeamId("");
      setAmount("");
      setReason("");
    },
    team,
    teams: demo.teams,
    tooHigh,
  };
}
type Direct = ReturnType<typeof useDirectSale>;

function PlayerSelect({ d }: { d: Direct }) {
  return (
    <NativeSelect
      aria-label="Player"
      id={`${d.id}-p`}
      onChange={(event) => d.setPlayer(event.target.value)}
      value={d.player?.id ?? ""}
    >
      <NativeSelectOption value="">Choose a Player</NativeSelectOption>
      {d.options.map((player) => (
        <NativeSelectOption key={player.id} value={player.id}>
          {player.name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
function TeamSelect({ d }: { d: Direct }) {
  return (
    <NativeSelect
      aria-label="Team"
      id={`${d.id}-t`}
      onChange={(event) => d.setTeamId(event.target.value)}
      value={d.team?.id ?? ""}
    >
      <NativeSelectOption value="">Choose a Team</NativeSelectOption>
      {d.teams.map((team) => (
        <NativeSelectOption key={team.id} value={team.id}>
          {team.name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
function Amount({ className, d }: { className?: string; d: Direct }) {
  return (
    <span className={cn("relative block", className)}>
      <Input
        aria-invalid={d.tooHigh}
        aria-label="Price in Credits"
        className="pr-7 tabular-nums"
        id={`${d.id}-a`}
        inputMode="numeric"
        onChange={(event) => d.setAmount(event.target.value)}
        value={d.amount}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground"
      >
        cr
      </span>
    </span>
  );
}
function Reason({ d }: { d: Direct }) {
  return (
    <Input
      aria-label="Reason"
      id={`${d.id}-r`}
      maxLength={200}
      onChange={(event) => d.setReason(event.target.value)}
      value={d.reason}
    />
  );
}
function TooHigh({ d }: { d: Direct }) {
  if (!d.tooHigh || !d.team) return null;
  return (
    <p className="text-xs text-destructive">
      {d.team.name} have {formatCredits(d.team.remaining)} cr left.
    </p>
  );
}
function Form({
  children,
  className,
  d,
}: {
  children: React.ReactNode;
  className?: string;
  d: Direct;
}) {
  return (
    <form
      className={cn("flex flex-col gap-4 p-4", className)}
      onSubmit={(event) => {
        event.preventDefault();
        d.submit();
      }}
    >
      {children}
    </form>
  );
}

function GridForm() {
  const d = useDirectSale();
  return (
    <Module>
      <Form d={d}>
        <div className="grid gap-3 @sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`${d.id}-p`}>Player</FieldLabel>
            <PlayerSelect d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-t`}>Team</FieldLabel>
            <TeamSelect d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-a`}>Price</FieldLabel>
            <Amount d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-r`}>Reason</FieldLabel>
            <Reason d={d} />
          </Field>
        </div>
        <TooHigh d={d} />
        <Button className="self-end" disabled={!d.ready} type="submit">
          Sell Player
        </Button>
      </Form>
    </Module>
  );
}

function SentenceForm() {
  const d = useDirectSale();
  return (
    <Module>
      <Form d={d}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-3 text-base font-medium">
          <span>Sell</span>
          <PlayerSelect d={d} />
          <span>to</span>
          <TeamSelect d={d} />
          <span>for</span>
          <Amount className="w-24" d={d} />
          <span>because</span>
          <span className="min-w-40 flex-1">
            <Reason d={d} />
          </span>
        </div>
        <TooHigh d={d} />
        <Button className="self-start" disabled={!d.ready} type="submit">
          Sell Player
        </Button>
      </Form>
    </Module>
  );
}

function TeamKeys() {
  const d = useDirectSale();
  return (
    <Module>
      <Form d={d}>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field>
            <FieldLabel htmlFor={`${d.id}-p`}>Player</FieldLabel>
            <PlayerSelect d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-a`}>Price</FieldLabel>
            <Amount d={d} />
          </Field>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-medium" id={`${d.id}-tl`}>
            Team
          </span>
          <ToggleGroup
            aria-labelledby={`${d.id}-tl`}
            className="grid w-full grid-cols-2 gap-2"
            onValueChange={(value) => d.setTeamId(String(value[0] ?? ""))}
            value={d.team ? [d.team.id] : []}
            variant="outline"
          >
            {d.teams.map((team) => (
              <ToggleGroupItem
                className="h-11 justify-between px-2.5"
                disabled={d.credits > team.remaining}
                key={team.id}
                value={team.id}
              >
                <TeamName className="text-xs" team={team} />
                <span className="text-xs font-normal tabular-nums">
                  {formatCredits(team.remaining)}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <Field>
          <FieldLabel htmlFor={`${d.id}-r`}>Reason</FieldLabel>
          <Reason d={d} />
        </Field>
        <Button disabled={!d.ready} type="submit">
          Sell Player
        </Button>
      </Form>
    </Module>
  );
}

function Receipt() {
  const d = useDirectSale();
  const rows: [string, React.ReactNode][] = [
    ["Player", d.player?.name ?? "Not chosen"],
    ["Team", d.team ? <TeamName key="t" team={d.team} /> : "Not chosen"],
    [
      "Budget now",
      d.team ? <Cr key="b" value={d.team.remaining} /> : "Not chosen",
    ],
    [
      "Budget after",
      d.team && !d.tooHigh ? (
        <Cr
          className="font-semibold"
          key="a"
          value={d.team.remaining - d.credits}
        />
      ) : d.tooHigh ? (
        "Not enough Credits"
      ) : (
        "Not chosen"
      ),
    ],
  ];
  return (
    <Module>
      <div className="grid @lg:grid-cols-2">
        <Form className="gap-3" d={d}>
          <Field>
            <FieldLabel htmlFor={`${d.id}-p`}>Player</FieldLabel>
            <PlayerSelect d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-t`}>Team</FieldLabel>
            <TeamSelect d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-a`}>Price</FieldLabel>
            <Amount d={d} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${d.id}-r`}>Reason</FieldLabel>
            <Reason d={d} />
          </Field>
          <Button disabled={!d.ready} type="submit">
            Sell Player
          </Button>
        </Form>
        <dl className="flex flex-col divide-y divide-border border-t bg-white/45 px-4 py-2 @lg:border-t-0 @lg:border-l">
          {rows.map(([label, value]) => (
            <div
              className="flex min-h-10 items-center justify-between gap-3"
              key={label}
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 truncate">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Module>
  );
}

function EntryRow() {
  const d = useDirectSale();
  const demo = useDemo();
  const recent = demo.sales.filter((sale) => sale.source === "direct");
  return (
    <Module>
      <Head title="Direct Sales">{recent.length} recorded</Head>
      <form
        className="grid grid-cols-2 gap-2 border-y bg-white/45 p-3 @xl:grid-cols-[1fr_1fr_6rem_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          d.submit();
        }}
      >
        <span className="[&>div]:w-full">
          <PlayerSelect d={d} />
        </span>
        <span className="[&>div]:w-full">
          <TeamSelect d={d} />
        </span>
        <Amount d={d} />
        <Input
          aria-label="Reason"
          onChange={(event) => d.setReason(event.target.value)}
          placeholder="Reason"
          value={d.reason}
        />
        <Button
          className="col-span-2 @xl:col-span-1"
          disabled={!d.ready}
          type="submit"
        >
          Sell
        </Button>
      </form>
      <ul className="divide-y divide-border px-4 py-1">
        {recent.map((sale) => (
          <li
            className="flex min-h-9 items-center justify-between gap-3"
            key={sale.id}
          >
            <span className="flex-1 truncate font-medium">
              {sale.playerName}
            </span>
            <TeamName className="text-xs" team={demo.team(sale.teamId)} />
            <Cr value={sale.amount} />
          </li>
        ))}
        {recent.length === 0 && (
          <li className="py-2.5 text-muted-foreground">
            Sales made without bidding appear here.
          </li>
        )}
      </ul>
    </Module>
  );
}

export const directSaleSection: Section = {
  id: "direct-sale",
  role: "organizer",
  title: "Direct Sale",
  variants: [
    {
      name: "Grid form",
      note: "Four labelled fields. Matches the setup forms.",
      View: GridForm,
    },
    {
      name: "Sentence",
      note: "Reads aloud as the action it performs, which makes mistakes easy to hear.",
      View: SentenceForm,
    },
    {
      name: "Team keys",
      note: "Teams that cannot afford the price are already locked.",
      View: TeamKeys,
    },
    {
      name: "Receipt",
      note: "The effect on the Budget is worked out while you fill it in.",
      View: Receipt,
    },
    {
      name: "Entry row",
      note: "Fast for several Sales in a row, with the record underneath.",
      View: EntryRow,
    },
  ],
};
