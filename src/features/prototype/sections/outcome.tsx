"use client";

import { useId, useState } from "react";
import { ArrowRight, Check, Gavel } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { teamMonogramStyle } from "@/features/auctions/live/live-theme";

import { MAX_ROSTER, useDemo } from "../demo-state";
import {
  Cap,
  Cr,
  Head,
  Module,
  TeamName,
  formatCredits,
  type Section,
} from "../parts";

function useLastSale() {
  const demo = useDemo();
  const sale = demo.sales[0]!;
  return { ...demo, buyer: demo.team(sale.teamId)!, sale };
}

function SoldPlate() {
  const { buyer, sale } = useLastSale();
  return (
    <div
      className="flex min-w-0 flex-col gap-8 rounded-[14px] p-5 text-sm shadow-module"
      style={teamMonogramStyle(buyer.color)}
    >
      <span className="flex items-center gap-2 font-medium">
        <Gavel aria-hidden className="size-4" /> Sold to {buyer.name}
      </span>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <span className="text-3xl leading-tight font-semibold tracking-tight">
          {sale.playerName}
        </span>
        <Cr
          className="text-3xl leading-tight font-semibold tracking-tight"
          value={sale.amount}
        />
      </div>
    </div>
  );
}

function SaleReceipt() {
  const { buyer, players, sale } = useLastSale();
  const started = players.find(
    (player) => player.id === sale.playerId,
  )!.startingPrice;
  return (
    <Module>
      <div className="flex items-center gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-success text-success-foreground">
          <Check aria-hidden className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-base font-semibold">
            {sale.playerName} sold
          </span>
          <TeamName className="text-xs" team={buyer} />
        </div>
      </div>
      <dl className="flex flex-col divide-y divide-border border-t px-4">
        {(
          [
            ["Starting Price", <Cr key="1" value={started} />],
            [
              "Sold for",
              <Cr
                className="text-lg font-semibold"
                key="2"
                value={sale.amount}
              />,
            ],
            ["Budget left", <Cr key="3" value={buyer.remaining} />],
            ["Roster", `${buyer.roster.length} of ${MAX_ROSTER}`],
          ] as const
        ).map(([label, value]) => (
          <div
            className="flex min-h-10 items-center justify-between gap-3"
            key={label}
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Module>
  );
}

function BigSentence() {
  const { buyer, sale, waiting } = useLastSale();
  return (
    <Module>
      <div className="flex flex-col gap-4 p-5">
        <p className="text-2xl leading-snug font-semibold tracking-tight text-balance">
          {sale.playerName} goes to {buyer.name} for{" "}
          {formatCredits(sale.amount)} cr.
        </p>
        <p className="text-muted-foreground tabular-nums">
          {waiting.length} Players still to come in this Tier
        </p>
      </div>
    </Module>
  );
}

function RecentSales() {
  const demo = useLastSale();
  return (
    <Module>
      <Head title="Waiting for the next Player">
        {demo.waiting.length} to come
      </Head>
      <div className="px-2 pb-2">
        <Table aria-label="Latest Sales">
          <TableHeader>
            <TableRow>
              <TableHead>Latest Sales</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-right">Price</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {demo.sales.slice(0, 5).map((sale, index) => (
              <TableRow
                className={cn(index === 0 && "bg-white/60 font-semibold")}
                key={sale.id}
              >
                <TableCell>{sale.playerName}</TableCell>
                <TableCell>
                  <TeamName team={demo.team(sale.teamId)} />
                </TableCell>
                <TableCell className="text-right">
                  <Cr value={sale.amount} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Module>
  );
}

function LastAndNext() {
  const demo = useLastSale();
  const next = demo.waiting[0];
  return (
    <Module>
      <div className="grid grid-cols-2 divide-x divide-border">
        <div className="flex min-w-0 flex-col gap-1 p-4">
          <span className="text-xs text-muted-foreground">Last Sale</span>
          <span className="font-semibold">{demo.sale.playerName}</span>
          <Cr
            className="text-xl font-semibold tracking-tight"
            value={demo.sale.amount}
          />
          <TeamName className="text-xs" team={demo.buyer} />
        </div>
        <div className="flex min-w-0 flex-col gap-1 bg-white/45 p-4">
          <span className="text-xs text-muted-foreground">Up next</span>
          {next ? (
            <>
              <span className="font-semibold">{next.name}</span>
              <Cr
                className="text-xl font-semibold tracking-tight"
                value={next.startingPrice}
              />
              <span className="text-xs">{next.role}</span>
            </>
          ) : (
            <span>This Tier is finished</span>
          )}
        </div>
      </div>
      <div className="border-t p-3">
        <Button
          className="w-full"
          disabled={!next}
          onClick={() => next && demo.offer(next.id)}
          size="lg"
        >
          {next ? `Offer ${next.name}` : "Tier finished"}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </Module>
  );
}

export const soldSection: Section = {
  id: "sold",
  role: "both",
  title: "Sold and between Players",
  variants: [
    {
      name: "Sold plate",
      note: "The buying Team's colour fills the module. The biggest moment of the five.",
      View: SoldPlate,
    },
    {
      name: "Receipt",
      note: "Adds what the Sale did to the Budget and Roster.",
      View: SaleReceipt,
    },
    {
      name: "One sentence",
      note: "What an auctioneer would say. Reads well aloud.",
      View: BigSentence,
    },
    {
      name: "Recent Sales",
      note: "Turns the wait into a price check for the next Player.",
      View: RecentSales,
    },
    {
      name: "Last and next",
      needs: "a planned running order",
      note: "Keeps the night moving. Does not fit Random Selection.",
      View: LastAndNext,
    },
  ],
};

/* ---- The last Player in a Tier, with one eligible Team ---- */

function useLastPlayer() {
  const demo = useDemo();
  const player = demo.players.find((item) => item.id === "p11")!;
  const team = demo.team("teesta")!;
  const sales = demo.sales.filter((sale) =>
    demo.players.some(
      (item) => item.id === sale.playerId && item.tierId === player.tierId,
    ),
  );
  const average = Math.round(
    sales.reduce((sum, sale) => sum + sale.amount, 0) /
      Math.max(1, sales.length),
  );
  return {
    options: [
      { label: "Average price", value: average },
      { label: "Starting Price", value: player.startingPrice },
    ],
    player,
    sell: (amount: number) => {
      demo.directSale(player.id, team.id, amount);
      toast(`${player.name} sold to ${team.name}`);
    },
    sold: player.status === "sold",
    team,
  };
}

function TwoKeys() {
  const l = useLastPlayer();
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <p className="text-base font-semibold text-balance">
          Only {l.team.name} can take {l.player.name}
        </p>
        <div className="flex flex-wrap gap-2">
          {l.options.map((option, index) => (
            <Button
              disabled={l.sold}
              key={option.label}
              onClick={() => l.sell(option.value)}
              size="lg"
              variant={index === 0 ? "default" : "outline"}
            >
              Sell at {formatCredits(option.value)} cr
              <span className="font-normal">
                {option.label.split(" ")[0]!.toLowerCase()}
              </span>
            </Button>
          ))}
        </div>
      </div>
    </Module>
  );
}

function PriceChoice() {
  const l = useLastPlayer();
  const [choice, setChoice] = useState("0");
  const amount = l.options[Number(choice)]!.value;
  return (
    <Module>
      <Head title={`${l.player.name} is the last in this Tier`} />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <ToggleGroup
          aria-label="Price"
          className="grid w-full grid-cols-2 gap-2"
          onValueChange={(value) => value[0] && setChoice(String(value[0]))}
          value={[choice]}
          variant="outline"
        >
          {l.options.map((option, index) => (
            <ToggleGroupItem
              className="h-16 flex-col gap-0"
              key={option.label}
              value={String(index)}
            >
              <span className="text-xs font-normal">{option.label}</span>
              <Cr className="text-xl font-semibold" value={option.value} />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button disabled={l.sold} onClick={() => l.sell(amount)} size="lg">
          Sell to {l.team.name}
        </Button>
      </div>
    </Module>
  );
}

function PriceCompare() {
  const l = useLastPlayer();
  return (
    <Module>
      <Head title={`Sell ${l.player.name} to ${l.team.name}`} />
      <div className="px-2 pb-3">
        <Table aria-label="Price options">
          <TableHeader>
            <TableRow>
              <TableHead>Price</TableHead>
              <TableHead className="text-right">They pay</TableHead>
              <TableHead className="text-right">Left after</TableHead>
              <TableHead>
                <span className="sr-only">Action</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {l.options.map((option) => (
              <TableRow className="h-11" key={option.label}>
                <TableCell>{option.label}</TableCell>
                <TableCell className="text-right font-semibold">
                  <Cr value={option.value} />
                </TableCell>
                <TableCell className="text-right">
                  <Cr value={l.team.remaining - (l.sold ? 0 : option.value)} />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    aria-label={`Sell at ${option.label}`}
                    disabled={l.sold}
                    onClick={() => l.sell(option.value)}
                    size="sm"
                    variant="outline"
                  >
                    Sell
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Module>
  );
}

function Handover() {
  const l = useLastPlayer();
  const [average] = l.options;
  return (
    <Module>
      <div className="flex items-center justify-center gap-4 px-4 pt-5 pb-4">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <Cap name={l.player.name} size="lg" />
          <span className="font-semibold">{l.player.name}</span>
        </div>
        <ArrowRight aria-hidden className="size-6 text-muted-foreground" />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <Cap color={l.team.color} name={l.team.name} size="lg" />
          <span className="font-semibold">{l.team.name}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t p-3">
        <Button
          disabled={l.sold}
          onClick={() => l.sell(l.options[1]!.value)}
          size="lg"
          variant="outline"
        >
          Start {formatCredits(l.options[1]!.value)} cr
        </Button>
        <Button
          disabled={l.sold}
          onClick={() => l.sell(average!.value)}
          size="lg"
        >
          Average {formatCredits(average!.value)} cr
        </Button>
      </div>
    </Module>
  );
}

function NoticeRow() {
  const l = useLastPlayer();
  const id = useId();
  const [choice, setChoice] = useState(0);
  return (
    <div className="@container rounded-[10px] bg-warning/40 text-sm">
      <div className="flex flex-col gap-3 p-3 @lg:flex-row @lg:items-center">
        <p className="flex-1 font-medium">
          {l.player.name} can only go to {l.team.name}
        </p>
        <fieldset className="flex gap-4">
          <legend className="sr-only">Price</legend>
          {l.options.map((option, index) => (
            <label
              className="flex cursor-pointer items-center gap-1.5"
              key={option.label}
            >
              <input
                checked={choice === index}
                className="size-4 accent-foreground"
                name={id}
                onChange={() => setChoice(index)}
                type="radio"
              />
              <Cr value={option.value} />
              <span className="sr-only">{option.label}</span>
            </label>
          ))}
        </fieldset>
        <Button
          disabled={l.sold}
          onClick={() => l.sell(l.options[choice]!.value)}
        >
          Sell Player
        </Button>
      </div>
    </div>
  );
}

export const lastPlayerSection: Section = {
  id: "last-player",
  role: "organizer",
  title: "Last Player in a Tier",
  variants: [
    {
      name: "Two keys",
      note: "One line of context and one press.",
      View: TwoKeys,
    },
    {
      name: "Choose, then sell",
      note: "Two steps, so a wrong price is harder to press.",
      View: PriceChoice,
    },
    {
      name: "Compare",
      note: "Shows what the Team keeps at each price.",
      View: PriceCompare,
    },
    {
      name: "Handover",
      note: "Player to Team, drawn. Understood without reading.",
      View: Handover,
    },
    {
      name: "Notice row",
      note: "Sits above the controls instead of taking a module.",
      View: NoticeRow,
    },
  ],
};
