"use client";

import { useId, useState } from "react";
import { ArrowRight, Undo2 } from "lucide-react";
import { toast } from "sonner";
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

const REASONS = ["Wrong Team", "Wrong price", "Player withdrew"];

function useReversal() {
  const demo = useDemo();
  const [saleId, setSaleId] = useState("");
  const [reason, setReason] = useState("");
  const sale = demo.sales.find((item) => item.id === saleId);
  return {
    ...demo,
    ready: !!sale && !!reason.trim(),
    reason,
    sale,
    setReason,
    setSaleId,
    submit: () => {
      if (!sale || !reason.trim()) return;
      demo.reverse(sale.id);
      toast(
        `Sale reversed. ${formatCredits(sale.amount)} cr back to ${demo.team(sale.teamId)?.name}`,
      );
      setSaleId("");
      setReason("");
    },
  };
}
type Reversal = ReturnType<typeof useReversal>;

function SaleSelect({ id, r }: { id: string; r: Reversal }) {
  return (
    <NativeSelect
      id={id}
      onChange={(event) => r.setSaleId(event.target.value)}
      value={r.sale?.id ?? ""}
    >
      <NativeSelectOption value="">Choose a Sale</NativeSelectOption>
      {r.sales.map((sale) => (
        <NativeSelectOption key={sale.id} value={sale.id}>
          {sale.playerName}, {formatCredits(sale.amount)} cr
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

function StackedForm() {
  const r = useReversal();
  const id = useId();
  return (
    <Module>
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          r.submit();
        }}
      >
        <Field>
          <FieldLabel htmlFor={`${id}-s`}>Sale to reverse</FieldLabel>
          <SaleSelect id={`${id}-s`} r={r} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-r`}>
            Reason
            <span className="font-normal text-muted-foreground">
              everyone sees it
            </span>
          </FieldLabel>
          <Input
            id={`${id}-r`}
            maxLength={200}
            onChange={(event) => r.setReason(event.target.value)}
            value={r.reason}
          />
        </Field>
        <Button
          className="self-end"
          disabled={!r.ready}
          type="submit"
          variant="destructive"
        >
          Reverse Sale
        </Button>
      </form>
    </Module>
  );
}

function FromTheTable() {
  const r = useReversal();
  const id = useId();
  return (
    <Module>
      <Head title="Sales">{r.sales.length} completed</Head>
      <div className="max-h-80 overflow-y-auto px-2 pb-2">
        <Table aria-label="Completed Sales">
          <TableHeader>
            <TableRow>
              <TableHead>Player</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>
                <span className="sr-only">Action</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.sales.map((sale) =>
              sale.id === r.sale?.id ? (
                <TableRow className="bg-white/60" key={sale.id}>
                  <TableCell colSpan={3}>
                    <form
                      className="flex flex-col gap-2 py-1.5"
                      onSubmit={(event) => {
                        event.preventDefault();
                        r.submit();
                      }}
                    >
                      <label className="font-medium" htmlFor={id}>
                        Why reverse {sale.playerName}?
                      </label>
                      <Input
                        autoFocus
                        id={id}
                        maxLength={200}
                        onChange={(event) => r.setReason(event.target.value)}
                        value={r.reason}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          onClick={() => r.setSaleId("")}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          Keep Sale
                        </Button>
                        <Button
                          disabled={!r.ready}
                          size="sm"
                          type="submit"
                          variant="destructive"
                        >
                          Reverse Sale
                        </Button>
                      </div>
                    </form>
                  </TableCell>
                </TableRow>
              ) : (
                <TableRow key={sale.id}>
                  <TableCell>
                    <span className="flex flex-col py-0.5 leading-tight">
                      <span className="font-medium">{sale.playerName}</span>
                      <TeamName
                        className="text-xs"
                        team={r.team(sale.teamId)}
                      />
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Cr value={sale.amount} />
                  </TableCell>
                  <TableCell className="w-0">
                    <Button
                      aria-label={`Reverse ${sale.playerName}`}
                      onClick={() => {
                        r.setSaleId(sale.id);
                        r.setReason("");
                      }}
                      size="icon-sm"
                      variant="ghost"
                    >
                      <Undo2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ),
            )}
          </TableBody>
        </Table>
      </div>
    </Module>
  );
}

function BeforeAfter() {
  const r = useReversal();
  const id = useId();
  const team = r.sale && r.team(r.sale.teamId);
  const changes =
    r.sale && team
      ? [
          {
            after: `${formatCredits(team.remaining + r.sale.amount)} cr`,
            before: `${formatCredits(team.remaining)} cr`,
            label: `${team.name} Budget`,
          },
          {
            after: String(team.roster.length - 1),
            before: String(team.roster.length),
            label: "Roster",
          },
          {
            after: "Unsold Pool",
            before: "Sold",
            label: r.sale.playerName,
          },
        ]
      : null;
  return (
    <Module>
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          r.submit();
        }}
      >
        <div className="grid gap-3 @sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`${id}-s`}>Sale</FieldLabel>
            <SaleSelect id={`${id}-s`} r={r} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-r`}>Reason</FieldLabel>
            <Input
              id={`${id}-r`}
              maxLength={200}
              onChange={(event) => r.setReason(event.target.value)}
              value={r.reason}
            />
          </Field>
        </div>
        <dl className="flex min-h-30 flex-col justify-center divide-y divide-border rounded-[10px] bg-white/45 px-3">
          {changes ? (
            changes.map((change) => (
              <div
                className="flex min-h-9 items-center justify-between gap-3"
                key={change.label}
              >
                <dt className="truncate">{change.label}</dt>
                <dd className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span className="text-muted-foreground">{change.before}</span>
                  <ArrowRight
                    aria-label="becomes"
                    className="size-3.5 text-muted-foreground"
                  />
                  <span className="font-semibold">{change.after}</span>
                </dd>
              </div>
            ))
          ) : (
            <div className="text-center text-muted-foreground">
              Choose a Sale to see what changes
            </div>
          )}
        </dl>
        <Button
          className="self-end"
          disabled={!r.ready}
          type="submit"
          variant="destructive"
        >
          Reverse Sale
        </Button>
      </form>
    </Module>
  );
}

function ReasonKeys() {
  const r = useReversal();
  const id = useId();
  return (
    <Module>
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          r.submit();
        }}
      >
        <Field>
          <FieldLabel htmlFor={`${id}-s`}>Reverse</FieldLabel>
          <SaleSelect id={`${id}-s`} r={r} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="font-medium" id={`${id}-l`}>
            Because
          </span>
          <ToggleGroup
            aria-labelledby={`${id}-l`}
            className="flex-wrap"
            onValueChange={(value) => r.setReason(String(value[0] ?? ""))}
            value={[r.reason]}
            variant="outline"
          >
            {REASONS.map((reason) => (
              <ToggleGroupItem key={reason} value={reason}>
                {reason}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Input
            aria-label="Another reason"
            maxLength={200}
            onChange={(event) => r.setReason(event.target.value)}
            placeholder="Another reason"
            value={REASONS.includes(r.reason) ? "" : r.reason}
          />
        </div>
        <Button disabled={!r.ready} type="submit" variant="destructive">
          Reverse Sale
        </Button>
      </form>
    </Module>
  );
}

function LastAction() {
  const r = useReversal();
  const last = r.sales[0];
  const id = useId();
  return (
    <Module>
      <div className="flex flex-col divide-y divide-border">
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 flex-col">
            <span className="font-medium">Highest Bid</span>
            <span className="truncate text-muted-foreground">
              {r.leader
                ? `${r.leader.name}, ${formatCredits(r.price)} cr`
                : "No Bids yet"}
            </span>
          </div>
          <Button
            disabled={!r.paused || !r.leader}
            onClick={() => toast("Highest Bid cancelled")}
            variant="destructive"
          >
            {r.paused ? "Cancel Bid" : "Pause first"}
          </Button>
        </div>
        {last && (
          <form
            className="flex flex-col gap-3 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              r.submit();
            }}
          >
            <div className="flex min-w-0 flex-col">
              <span className="font-medium">Last Sale</span>
              <span className="truncate text-muted-foreground">
                {last.playerName} to {r.team(last.teamId)?.name},{" "}
                {formatCredits(last.amount)} cr
              </span>
            </div>
            <div className="flex gap-2">
              <Input
                aria-label="Reason for reversing the last Sale"
                id={id}
                maxLength={200}
                onChange={(event) => {
                  r.setSaleId(last.id);
                  r.setReason(event.target.value);
                }}
                placeholder="Reason"
                value={r.reason}
              />
              <Button
                className={cn("shrink-0 pointer-coarse:h-9")}
                disabled={!r.ready}
                type="submit"
                variant="destructive"
              >
                Reverse
              </Button>
            </div>
          </form>
        )}
      </div>
    </Module>
  );
}

export const correctionsSection: Section = {
  id: "corrections",
  role: "organizer",
  title: "Corrections",
  variants: [
    {
      name: "Stacked form",
      note: "Two fields and a key. Matches the setup forms.",
      View: StackedForm,
    },
    {
      name: "From the table",
      note: "Find the Sale where you already see it. The row opens to ask why.",
      View: FromTheTable,
    },
    {
      name: "Before and after",
      note: "Shows the refund and the Roster change before you commit. The safest.",
      View: BeforeAfter,
    },
    {
      name: "Reason keys",
      note: "Common reasons are one press, so the audit history stays consistent.",
      View: ReasonKeys,
    },
    {
      name: "Last action",
      note: "Most mistakes are the most recent thing. Older Sales need another version.",
      View: LastAction,
    },
  ],
};
