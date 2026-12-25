"use client";

import { useId } from "react";
import {
  ArrowRight,
  Gavel,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Undo2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CORRECTION_REASON_MAX,
  type CloseMode,
  type LiveActivePlayer,
  type LiveStatus,
  type LiveTeamPublicState,
} from "@/domain/live";
import { Cap, LiveModule, LiveModuleHead, teamLabel } from "./live-parts";
import { formatCredits, getTeamColor } from "./live-theme";

const RETURN_REASONS = ["No Bids", "Offered by mistake", "Player withdrew"];
const DECK_KEY = "h-18 min-w-0 flex-col gap-1.5";

export function LiveOrganizerDeck({
  activePlayer,
  canDraw,
  closeMode,
  hasBid,
  lifecycle,
  onCancelClose,
  onDraw,
  onFinalize,
  onPauseResume,
  onReturn,
  onReturning,
  onReturnReason,
  onStartClose,
  pending,
  returnReason,
  returning,
}: {
  activePlayer: LiveActivePlayer | null;
  canDraw: boolean;
  closeMode: CloseMode;
  hasBid: boolean;
  lifecycle: LiveStatus;
  onCancelClose: () => void;
  onDraw: () => void;
  onFinalize: () => void;
  onPauseResume: () => void;
  onReturn: () => void;
  onReturning: (open: boolean) => void;
  onReturnReason: (reason: string) => void;
  onStartClose: () => void;
  pending: boolean;
  returnReason: string;
  returning: boolean;
}) {
  const id = useId();
  const paused = lifecycle === "paused";
  const warning = activePlayer?.warningDeadline != null;
  const canReturn = !!activePlayer && !hasBid;
  return (
    <LiveModule>
      <LiveModuleHead title="Organizer controls">
        {pending && <Spinner />}
      </LiveModuleHead>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <div className="grid grid-cols-2 gap-2 @xs:auto-cols-fr @xs:grid-flow-col @xs:grid-cols-none">
          {closeMode === "manual" &&
            (warning && !paused ? (
              <Button
                aria-label="Cancel warning"
                className={DECK_KEY}
                disabled={pending}
                onClick={onCancelClose}
                type="button"
                variant="outline"
              >
                <Undo2 className="size-5" /> Keep open
              </Button>
            ) : (
              <Button
                aria-label="Start 3-second close"
                className={DECK_KEY}
                disabled={pending || paused || !activePlayer}
                onClick={onStartClose}
                type="button"
              >
                <Gavel className="size-5" /> Close
              </Button>
            ))}
          <Button
            aria-label={paused ? "Resume Auction" : "Pause Auction"}
            className={DECK_KEY}
            disabled={pending}
            onClick={onPauseResume}
            type="button"
            variant={paused ? "default" : "outline"}
          >
            {paused ? (
              <Play className="size-5" />
            ) : (
              <Pause className="size-5" />
            )}
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button
            aria-expanded={returning && canReturn}
            className={DECK_KEY}
            disabled={pending || !canReturn}
            onClick={() => onReturning(!returning)}
            type="button"
            variant="outline"
          >
            <RotateCcw className="size-5" /> Return
          </Button>
          <Button
            className={DECK_KEY}
            disabled={pending || !canDraw}
            onClick={onDraw}
            type="button"
            variant="outline"
          >
            <Shuffle className="size-5" /> Random
          </Button>
        </div>

        {warning && !paused && (
          <Button
            disabled={pending}
            onClick={onFinalize}
            size="lg"
            type="button"
          >
            Finalize now
          </Button>
        )}

        {returning && canReturn && (
          <form
            className="flex flex-col gap-2.5 border-t pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (returnReason.trim()) onReturn();
            }}
          >
            <Field>
              <FieldLabel htmlFor={id}>Return reason</FieldLabel>
              <Input
                autoFocus
                id={id}
                maxLength={CORRECTION_REASON_MAX}
                onChange={(event) => onReturnReason(event.target.value)}
                value={returnReason}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <ToggleGroup
                aria-label="Common reasons"
                className="flex-wrap"
                onValueChange={(value) =>
                  onReturnReason(String(value[0] ?? ""))
                }
                size="sm"
                value={[returnReason]}
                variant="outline"
              >
                {RETURN_REASONS.map((reason) => (
                  <ToggleGroupItem key={reason} value={reason}>
                    {reason}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Button
                className="ml-auto"
                disabled={pending || !returnReason.trim()}
                type="submit"
              >
                Return Player
              </Button>
            </div>
          </form>
        )}
      </div>
    </LiveModule>
  );
}

/** The last Player in a Tier, when only one Team still has room for them. */
export function LiveHandover({
  averagePrice,
  basePrice,
  disabled,
  onResolve,
  playerName,
  team,
}: {
  averagePrice: number;
  basePrice: number;
  disabled: boolean;
  onResolve: (pricing: "average" | "base") => void;
  playerName: string;
  team: LiveTeamPublicState;
}) {
  return (
    <LiveModule>
      <LiveModuleHead title="Last Player in this Tier" />
      <div className="flex items-center justify-center gap-4 px-4 pt-2 pb-4">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <Cap name={playerName} size="lg" />
          <span className="max-w-full font-semibold break-words">
            {playerName}
          </span>
        </div>
        <ArrowRight
          aria-label="can only go to"
          className="size-6 shrink-0 text-muted-foreground"
        />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <Cap color={getTeamColor(team)} name={teamLabel(team)} size="lg" />
          <span className="max-w-full font-semibold break-words">
            {teamLabel(team)}
          </span>
        </div>
      </div>
      <div className="grid gap-2 border-t p-3 @xs:grid-cols-2">
        <Button
          disabled={disabled}
          onClick={() => onResolve("base")}
          size="lg"
          type="button"
          variant="outline"
        >
          Sell at start, {formatCredits(basePrice)} cr
        </Button>
        <Button
          disabled={disabled}
          onClick={() => onResolve("average")}
          size="lg"
          type="button"
          variant="outline"
        >
          Sell at average, {formatCredits(averagePrice)} cr
        </Button>
      </div>
    </LiveModule>
  );
}
