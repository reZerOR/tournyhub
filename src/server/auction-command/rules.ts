import type { Pool } from "pg";

import type { RulesMode } from "@/domain/auction";
import {
  simpleRulesInputSchema,
  tieredRulesInputSchema,
  type AuctionRuleSet,
  type SimpleRulesInput,
  type TieredRulesInput,
} from "@/domain/rules";
import {
  lockEditableAuction,
  markAuctionDraft,
} from "@/server/auction-command/lock-editable-auction";
import { mapRuleSetRow, type RuleSetRow } from "@/server/auction-query/rules";

/** A Rules rule the Organizer can repair, as opposed to an unexpected failure. */
export class RuleSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleSetupError";
  }
}

/**
 * Saves the shared Simple Rules. Every Team uses the same Bid Increment, total
 * Roster limits, and default Starting Price, and the same Budget unless it has
 * its own. Returns null when the Auction is not editable by this Organizer.
 */
export async function saveSimpleRules(
  pool: Pool,
  organizerId: string,
  auctionId: string,
  input: SimpleRulesInput,
): Promise<null | AuctionRuleSet> {
  const parsed = simpleRulesInputSchema.parse(input);
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (!(await lockEditableAuction(client, organizerId, auctionId))) {
      await client.query("rollback");
      return null;
    }

    const auction = await client.query<{ rules_mode: RulesMode }>(
      `select "rules_mode" from "auction" where "id" = $1`,
      [auctionId],
    );
    if (auction.rows[0]?.rules_mode === "tiered") {
      await client.query("rollback");
      throw new RuleSetupError(
        "This Auction uses Tiered Rules. Tier configuration arrives in a later step.",
      );
    }

    const saved = await client.query<RuleSetRow>(
      `insert into "auction_rule_set"
          ("auction_id", "roster_min", "roster_max", "budget", "bid_increment",
           "default_starting_price", "timed_close_seconds")
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict ("auction_id") do update
         set "roster_min" = excluded."roster_min",
             "roster_max" = excluded."roster_max",
             "budget" = excluded."budget",
             "bid_increment" = excluded."bid_increment",
             "default_starting_price" = excluded."default_starting_price",
             "timed_close_seconds" = excluded."timed_close_seconds",
             "updated_at" = now()
       returning *`,
      [
        auctionId,
        parsed.rosterMin,
        parsed.rosterMax,
        parsed.budget,
        parsed.bidIncrement,
        parsed.defaultStartingPrice,
        parsed.timedCloseSeconds,
      ],
    );
    await markAuctionDraft(client, auctionId);
    await client.query("commit");
    return mapRuleSetRow(saved.rows[0]!);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Saves the shared Tiered Rules. Every Team uses the same Bid Increment and
 * total Roster limits, and the same Budget unless it has its own; each Tier supplies its own Starting
 * Price and shared per-Team counts. Returns null when the Auction is not
 * editable by this Organizer.
 */
export async function saveTieredRules(
  pool: Pool,
  organizerId: string,
  auctionId: string,
  input: TieredRulesInput,
): Promise<null | AuctionRuleSet> {
  const parsed = tieredRulesInputSchema.parse(input);
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (!(await lockEditableAuction(client, organizerId, auctionId))) {
      await client.query("rollback");
      return null;
    }

    const auction = await client.query<{ rules_mode: RulesMode }>(
      `select "rules_mode" from "auction" where "id" = $1`,
      [auctionId],
    );
    if (auction.rows[0]?.rules_mode !== "tiered") {
      await client.query("rollback");
      throw new RuleSetupError(
        "This Auction uses Simple Rules. Save Simple Rules instead.",
      );
    }

    const saved = await client.query<RuleSetRow>(
      `insert into "auction_rule_set"
          ("auction_id", "roster_min", "roster_max", "budget", "bid_increment",
           "default_starting_price", "timed_close_seconds")
       values ($1, $2, $3, $4, $5, null, $6)
       on conflict ("auction_id") do update
         set "roster_min" = excluded."roster_min",
             "roster_max" = excluded."roster_max",
             "budget" = excluded."budget",
             "bid_increment" = excluded."bid_increment",
             "default_starting_price" = null,
             "timed_close_seconds" = excluded."timed_close_seconds",
             "updated_at" = now()
       returning *`,
      [
        auctionId,
        parsed.rosterMin,
        parsed.rosterMax,
        parsed.budget,
        parsed.bidIncrement,
        parsed.timedCloseSeconds,
      ],
    );
    await markAuctionDraft(client, auctionId);
    await client.query("commit");
    return mapRuleSetRow(saved.rows[0]!);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
