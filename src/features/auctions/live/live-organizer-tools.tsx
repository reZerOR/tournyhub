"use client";

import { memo, useId, useState } from "react";
import { Check, CircleX, Gavel, Lock, Undo2 } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOptGroup,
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
import {
  BID_REJECTION_MESSAGES,
  CORRECTION_REASON_MAX,
  type LiveBidRejection,
  type LiveSale,
  type LiveSnapshot,
  type LiveTeamPublicState,
} from "@/domain/live";
import { nameWithDetails } from "./live-player-detail-fields";
import { directSaleBlock, directSaleGroups } from "./live-direct-sale";
import { LIVE_SHORTCUTS } from "@/features/auctions/live/live-feedback";
import {
  Credits,
  LiveModule,
  LiveModuleHead,
  TeamTag,
  teamLabel,
} from "./live-parts";
import { formatCredits, formatTime } from "./live-theme";

export interface DirectSaleInput {
  amount: number;
  playerEntryId: string;
  reason: string;
  teamId: string;
}

/** Each command resolves to whether the server accepted it. */
interface LiveOrganizerToolsProps {
  onCancelHighestBid: (reason: string) => Promise<boolean>;
  onDirectSale: (input: DirectSaleInput) => Promise<boolean>;
  onReverseSale: (saleId: string, reason: string) => Promise<boolean>;
  pending: boolean;
  snapshot: LiveSnapshot;
}

export function LiveTierSteps({
  onActivateTier,
  onCloseUnsoldPool,
  onCompleteAuction,
  onRequestMatching,
  onStartUnsoldRound,
  pending,
  snapshot,
}: {
  onActivateTier: (tierId: string) => void;
  onCloseUnsoldPool: () => void;
  onCompleteAuction: () => void;
  onRequestMatching: () => void;
  onStartUnsoldRound: () => void;
  pending: boolean;
  snapshot: LiveSnapshot;
}) {
  const { nextTierId, tiers, unsoldPoolCount, unsoldRound } = snapshot;
  const paused = snapshot.lifecycle === "paused";
  const busy = pending || !!snapshot.activePlayer;
  return (
    <LiveModule>
      <LiveModuleHead
        title={tiers.length > 0 ? "Tiers and Unsold Rounds" : "Unsold Rounds"}
      />
      <ol className="flex flex-col divide-y divide-border border-t px-4">
        {tiers.map((tier) => {
          const left = Math.max(0, tier.biddableCount - tier.offeredCount);
          // Tier order only holds while Live. Paused, any unfinished Tier opens.
          const canOpen =
            !tier.isActive &&
            !tier.complete &&
            (paused || tier.id === nextTierId);
          return (
            <li
              className="flex min-h-14 items-center gap-3 py-2.5"
              key={tier.id}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-lg",
                  tier.isActive
                    ? "bg-warning text-warning-foreground"
                    : tier.complete
                      ? "bg-foreground text-background"
                      : "bg-foreground/8 text-muted-foreground",
                )}
              >
                {tier.complete ? (
                  <Check aria-hidden className="size-4" />
                ) : tier.isActive ? (
                  <Gavel aria-hidden className="size-3.5" />
                ) : (
                  <Lock aria-hidden className="size-3.5" />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-medium">{tier.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {tier.complete
                      ? "Every Player offered"
                      : tier.isActive
                        ? `${left} to go`
                        : canOpen
                          ? unsoldRound
                            ? "Close the Unsold Pool first"
                            : snapshot.activePlayer
                              ? "Finish the Active Player first"
                              : `${left} to go`
                          : "Pause to open"}
                  </span>
                </span>
                {tier.isActive && (
                  <div
                    aria-hidden
                    className="h-1.5 overflow-hidden rounded-full bg-foreground/12"
                  >
                    <div
                      className="h-full origin-left bg-foreground transition-transform duration-200 ease-key"
                      style={{
                        transform: `scaleX(${tier.biddableCount ? tier.offeredCount / tier.biddableCount : 1})`,
                      }}
                    />
                  </div>
                )}
              </div>
              {canOpen && (
                <Button
                  disabled={busy || !!unsoldRound}
                  onClick={() => onActivateTier(tier.id)}
                  type="button"
                >
                  Activate {tier.label}
                </Button>
              )}
            </li>
          );
        })}
        <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
          <span className="flex flex-col">
            <span className="font-medium">Unsold Pool</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {unsoldRound
                ? `Round ${unsoldRound.sequence}: ${unsoldRound.offeredCount} offered, ${unsoldRound.eligibleCount} still unsold`
                : unsoldPoolCount === 1
                  ? "1 Player"
                  : `${unsoldPoolCount} Players`}
            </span>
          </span>
          <span className="flex flex-wrap gap-2">
            {unsoldRound ? (
              <>
                {snapshot.deficientTeamIds.length > 0 && (
                  <Button
                    disabled={busy}
                    onClick={onRequestMatching}
                    type="button"
                    variant="outline"
                  >
                    Request constrained matching
                  </Button>
                )}
                <Button
                  disabled={busy}
                  onClick={onCloseUnsoldPool}
                  type="button"
                  variant="outline"
                >
                  Close Unsold Pool
                </Button>
              </>
            ) : (
              <Button
                disabled={busy || paused || unsoldPoolCount === 0}
                onClick={onStartUnsoldRound}
                type="button"
                variant="outline"
              >
                Start Unsold Round
              </Button>
            )}
          </span>
        </li>
        <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
          <span className="flex flex-col">
            <span className="font-medium">Finish</span>
            <span className="text-xs text-muted-foreground">
              {!paused
                ? "Pause the Auction first"
                : unsoldPoolCount > 0
                  ? "Resolve the Unsold Pool first"
                  : snapshot.activePlayer
                    ? "Finish the Active Player first"
                    : "This cannot be undone"}
            </span>
          </span>
          <Button
            disabled={busy || !paused || unsoldPoolCount > 0}
            onClick={onCompleteAuction}
            type="button"
            variant="destructive"
          >
            Complete Auction permanently
          </Button>
        </li>
      </ol>
    </LiveModule>
  );
}

/** The inline "why" step that every correction needs for its Audit Entry. */
function ReasonForm({
  action,
  keep,
  onKeep,
  onSubmit,
  pending,
  question,
}: {
  action: string;
  keep: string;
  onKeep: () => void;
  onSubmit: (reason: string) => void;
  pending: boolean;
  question: string;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  return (
    <form
      className="flex flex-col gap-2 py-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim()) onSubmit(reason);
      }}
    >
      <label className="font-medium" htmlFor={id}>
        {question}
      </label>
      <Input
        autoFocus
        id={id}
        maxLength={CORRECTION_REASON_MAX}
        onChange={(event) => setReason(event.target.value)}
        value={reason}
      />
      <div className="flex justify-end gap-2">
        <Button onClick={onKeep} type="button" variant="ghost">
          {keep}
        </Button>
        <Button
          disabled={pending || !reason.trim()}
          type="submit"
          variant="destructive"
        >
          {action}
        </Button>
      </div>
    </form>
  );
}

function Corrections({
  onCancelHighestBid,
  onReverseSale,
  pending,
  snapshot,
}: Pick<
  LiveOrganizerToolsProps,
  "onCancelHighestBid" | "onReverseSale" | "pending" | "snapshot"
>) {
  /** "bid", or the id of the Sale whose row is asking for a reason. */
  const [asking, setAsking] = useState<null | string>(null);
  const paused = snapshot.lifecycle === "paused";
  const teamsById = new Map(snapshot.teams.map((team) => [team.id, team]));
  const leader = snapshot.currentBid
    ? teamsById.get(snapshot.currentBid.teamId)
    : undefined;
  const sales = [...snapshot.openSales].reverse();
  const keep = () => setAsking(null);
  // A refused correction keeps the reason on screen for another try.
  const done = (accepted: boolean) => accepted && setAsking(null);

  const saleRow = (sale: LiveSale) => {
    const team = teamsById.get(sale.teamId);
    if (paused && asking === sale.saleId)
      return (
        <TableRow className="bg-white/60" key={sale.saleId}>
          <TableCell className="whitespace-normal" colSpan={3}>
            <ReasonForm
              action="Reverse Sale"
              keep="Keep Sale"
              onKeep={keep}
              onSubmit={(reason) =>
                void onReverseSale(sale.saleId, reason).then(done)
              }
              pending={pending}
              question={`Why reverse ${sale.playerDisplayName}?`}
            />
          </TableCell>
        </TableRow>
      );
    return (
      <TableRow key={sale.saleId}>
        <TableCell className="w-full max-w-0 min-w-32">
          <span className="flex flex-col py-0.5 leading-tight">
            <span className="truncate font-medium">
              {sale.playerDisplayName}
            </span>
            <span className="flex min-w-0 items-center gap-1.5 text-xs">
              {team && <TeamTag team={team} />}
              {sale.source !== "bid" && (
                <span className="text-muted-foreground">
                  {sale.source === "forced" ? "Forced" : "Direct"}
                </span>
              )}
            </span>
          </span>
        </TableCell>
        <TableCell className="text-right">
          <Credits value={sale.amount} />
        </TableCell>
        <TableCell className="w-0">
          <Button
            aria-label={`Reverse ${sale.playerDisplayName}`}
            disabled={!paused || pending}
            onClick={() => setAsking(sale.saleId)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Undo2 />
          </Button>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <LiveModule>
      <LiveModuleHead title="Corrections">
        {paused
          ? `${sales.length} ${sales.length === 1 ? "Sale" : "Sales"}`
          : "Pause the Auction to correct it"}
      </LiveModuleHead>
      {snapshot.currentBid && snapshot.activePlayer && (
        <div className="border-t px-4 py-2.5">
          {paused && asking === "bid" ? (
            <ReasonForm
              action="Cancel Highest Bid"
              keep="Keep Bid"
              onKeep={keep}
              onSubmit={(reason) => void onCancelHighestBid(reason).then(done)}
              pending={pending}
              question={`Why cancel the Bid of ${formatCredits(snapshot.currentBid.amount)} cr?`}
            />
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span className="font-medium">Highest Bid</span>
                <span className="truncate text-xs text-muted-foreground tabular-nums">
                  {teamLabel(leader)},{" "}
                  {formatCredits(snapshot.currentBid.amount)} cr
                </span>
              </span>
              <Button
                disabled={!paused || pending}
                onClick={() => setAsking("bid")}
                type="button"
                variant="destructive"
              >
                Cancel Bid
              </Button>
            </div>
          )}
        </div>
      )}
      {sales.length === 0 ? (
        <p className="border-t px-4 py-4 text-muted-foreground">
          Completed Sales appear here.
        </p>
      ) : (
        <div className="relative max-h-80 overflow-y-auto border-t px-2 pb-2">
          <Table aria-label="Completed Sales">
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>
                  <span className="sr-only">Reverse</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{sales.map(saleRow)}</TableBody>
          </Table>
        </div>
      )}
    </LiveModule>
  );
}

const BLOCK_LABELS = { roster: "Full", tier: "Tier full" } as const;

function DirectSale({
  onDirectSale,
  pending,
  snapshot,
}: Pick<LiveOrganizerToolsProps, "onDirectSale" | "pending" | "snapshot">) {
  const { players, teams } = snapshot;
  const tiers = snapshot.rulesMode === "tiered" ? snapshot.tiers : [];
  const paused = snapshot.lifecycle === "paused";
  const groups = directSaleGroups({ players, tiers });
  const id = useId();
  const [playerId, setPlayerId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const player = groups
    .flatMap((group) => group.players)
    .find((item) => item.id === playerId);
  const amount = Number(typed);
  const blockFor = (item: LiveTeamPublicState) =>
    directSaleBlock({
      amount,
      maxRoster: snapshot.you.maxRoster,
      player,
      team: item,
      tiers,
    });
  const team = teams.find((item) => item.id === teamId && !blockFor(item));
  const ready = paused && !!player && !!team && amount > 0 && !!reason.trim();
  return (
    <LiveModule>
      <LiveModuleHead title="Direct Sale">
        {paused ? "No Bids needed" : "Pause the Auction to sell directly"}
      </LiveModuleHead>
      {paused && (
        <form
          className="flex flex-col gap-4 border-t p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ready || pending) return;
            void onDirectSale({
              amount,
              playerEntryId: player.id,
              reason,
              teamId: team.id,
            }).then((accepted) => {
              if (!accepted) return;
              setPlayerId("");
              setTeamId("");
              setTyped("");
              setReason("");
            });
          }}
        >
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field className="min-w-0">
              <FieldLabel htmlFor={`${id}-player`}>Player</FieldLabel>
              <NativeSelect
                id={`${id}-player`}
                onChange={(event) => {
                  setPlayerId(event.target.value);
                  const next = players.find(
                    (item) => item.id === event.target.value,
                  );
                  // The Starting Price is the likeliest amount.
                  if (next) setTyped(String(next.startingPrice));
                }}
                value={player?.id ?? ""}
              >
                <NativeSelectOption value="">
                  Choose a Player
                </NativeSelectOption>
                {groups.map((group) => {
                  const options = group.players.map((item) => (
                    <NativeSelectOption key={item.id} value={item.id}>
                      {nameWithDetails(
                        item.status === "unsold"
                          ? `${item.displayName} (Unsold)`
                          : item.displayName,
                        // The heading above already names the Tier.
                        item.details.filter((value) => value !== group.label),
                      )}
                    </NativeSelectOption>
                  ));
                  return group.label ? (
                    <NativeSelectOptGroup key={group.label} label={group.label}>
                      {options}
                    </NativeSelectOptGroup>
                  ) : (
                    options
                  );
                })}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-amount`}>Credits</FieldLabel>
              <Input
                className="tabular-nums"
                id={`${id}-amount`}
                inputMode="numeric"
                maxLength={9}
                onChange={(event) =>
                  setTyped(event.target.value.replace(/\D/g, ""))
                }
                value={typed}
              />
            </Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-medium" id={`${id}-teams`}>
              Team
            </span>
            <ToggleGroup
              aria-labelledby={`${id}-teams`}
              className="grid w-full grid-cols-2 gap-2"
              onValueChange={(value) => setTeamId(String(value[0] ?? ""))}
              value={team ? [team.id] : []}
              variant="outline"
            >
              {teams.map((item) => {
                const block = blockFor(item);
                return (
                  <ToggleGroupItem
                    className="h-11 min-w-0 justify-between gap-2 px-2.5"
                    disabled={block !== null}
                    key={item.id}
                    value={item.id}
                  >
                    <TeamTag className="text-xs" team={item} />
                    <span className="text-xs font-normal tabular-nums">
                      {block === "roster" || block === "tier"
                        ? BLOCK_LABELS[block]
                        : formatCredits(item.remainingBudget)}
                    </span>
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
          </div>
          <Field>
            <FieldLabel htmlFor={`${id}-reason`}>Direct Sale reason</FieldLabel>
            <Input
              id={`${id}-reason`}
              maxLength={CORRECTION_REASON_MAX}
              onChange={(event) => setReason(event.target.value)}
              value={reason}
            />
          </Field>
          <Button disabled={!ready || pending} type="submit">
            {player && team
              ? `Sell ${player.displayName} to ${teamLabel(team)}`
              : "Sell Player"}
          </Button>
        </form>
      )}
    </LiveModule>
  );
}

/** Private: every Team's for the Organizer, only its own for a Representative. */
export function LiveRejectedBids({
  rejections,
}: {
  rejections: LiveBidRejection[];
}) {
  return (
    <LiveModule>
      <LiveModuleHead title="Rejected Bids">
        {rejections.length} for this Player
      </LiveModuleHead>
      {rejections.length === 0 ? (
        <p className="border-t px-4 py-4 text-muted-foreground">
          No Bids have been rejected.
        </p>
      ) : (
        <ul className="flex max-h-72 flex-col divide-y divide-border overflow-y-auto border-t px-4">
          {rejections.map((rejection, index) => (
            <li
              className="flex gap-3 py-2.5"
              key={`${rejection.serverTime}-${index}`}
            >
              <CircleX
                aria-hidden
                className="mt-0.5 size-4 shrink-0 text-destructive"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">
                  {BID_REJECTION_MESSAGES[rejection.reason]}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  Bid {formatCredits(rejection.amount)} cr at{" "}
                  {formatTime(rejection.serverTime)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </LiveModule>
  );
}

const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

function KeyboardMap() {
  const used = new Set(LIVE_SHORTCUTS.map((item) => item.key.toUpperCase()));
  return (
    <LiveModule>
      <LiveModuleHead title="Keyboard shortcuts" />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <div aria-hidden className="flex flex-col items-center gap-1">
          {KEY_ROWS.map((row) => (
            <div className="flex gap-1" key={row}>
              {[...row].map((letter) => (
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-[5px] text-xs @sm:size-7.5",
                    used.has(letter)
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
        <ul className="grid gap-x-4 gap-y-1.5 text-xs @xs:grid-cols-2">
          {LIVE_SHORTCUTS.map((shortcut) => (
            <li className="flex items-center gap-2" key={shortcut.key}>
              <kbd className="inline-flex size-5 shrink-0 items-center justify-center rounded-[4px] bg-key font-sans font-medium shadow-[0_0_0_1px_rgb(0_0_0/0.12)]">
                {shortcut.key.toUpperCase()}
              </kbd>
              {shortcut.description}
            </li>
          ))}
        </ul>
      </div>
    </LiveModule>
  );
}

export const LiveOrganizerTools = memo(function LiveOrganizerTools(
  props: LiveOrganizerToolsProps,
) {
  const { onDirectSale, pending, snapshot } = props;
  return (
    <div className="grid items-start gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
      <Corrections {...props} />
      <DirectSale
        onDirectSale={onDirectSale}
        pending={pending}
        snapshot={snapshot}
      />
      <div className="flex min-w-0 flex-col gap-4">
        <LiveRejectedBids rejections={snapshot.rejections} />
        <KeyboardMap />
      </div>
    </div>
  );
});
