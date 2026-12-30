import type { LivePlayerSummary } from "@/domain/live";
import { FIRST_OFFERED_PRICE_SQL } from "@/server/auction-query/progress";
import type { Queryable } from "@/server/database/queryable";

/** Internal read model. Call only after live Auction membership is authorized. */
export async function loadLivePlayers(
  db: Queryable,
  auctionId: string,
  /** The details to show beside each name, in display order. */
  detailKeys: readonly string[],
): Promise<LivePlayerSummary[]> {
  const values = await loadDetailValues(db, auctionId, detailKeys);
  const result = await db.query<Omit<LivePlayerSummary, "details">>(
    `select pe."id", pe."display_name" as "displayName", pe."tier_id" as "tierId",
            case
              when pe."is_representative" and pe."team_id" is not null then 'preassigned'
              when s."id" is not null then case when s."source" = 'forced' then 'forced' else 'sold' end
              when exists (select 1 from "player_presentation" pp
                            where pp."player_entry_id" = pe."id" and pp."state" in ('open', 'closing')) then 'active'
              when um."resolution" = 'final_unsold' then 'final_unsold'
              when um."player_entry_id" is not null and um."resolved_at" is null then 'unsold'
              else 'waiting'
            end as "status",
            case when pe."is_representative" then pe."team_id" else s."team_id" end as "teamId",
            s."amount",
            coalesce(${FIRST_OFFERED_PRICE_SQL}, pe."starting_price_override",
                     case when a."rules_mode" = 'tiered' then t."starting_price" end,
                     ars."default_starting_price", 0) as "startingPrice"
       from "player_entry" pe
       join "auction" a on a."id" = pe."auction_id"
       left join "auction_rule_set" ars on ars."auction_id" = pe."auction_id"
       left join "tier" t on t."id" = pe."tier_id"
       left join "sale" s on s."player_entry_id" = pe."id" and s."reversed_at" is null
       left join "unsold_membership" um on um."player_entry_id" = pe."id"
      where pe."auction_id" = $1 and pe."removed_at" is null
      order by t."position" asc nulls last, pe."display_name" asc, pe."id" asc`,
    [auctionId],
  );
  return result.rows.map((row) => ({
    ...row,
    details: detailKeys.flatMap((key) => values.get(row.id)?.get(key) ?? []),
  }));
}

/** Each Player's chosen detail values by key. A missing value has no entry. */
async function loadDetailValues(
  db: Queryable,
  auctionId: string,
  detailKeys: readonly string[],
): Promise<Map<string, Map<string, string>>> {
  const byPlayer = new Map<string, Map<string, string>>();
  if (detailKeys.length === 0) return byPlayer;
  const result = await db.query<{ id: string; key: string; value: string }>(
    `select pe."id", detail."key", detail."value"
       from "player_entry" pe
       left join "tier" t on t."id" = pe."tier_id"
       cross join lateral (
         values ('role', pe."role"),
                ('external_id', pe."external_player_id"),
                ('tier', t."label")
         union all
         select pecv."custom_player_field_id"::text, pecv."value"
           from "player_entry_custom_value" pecv
          where pecv."player_entry_id" = pe."id"
       ) detail ("key", "value")
      where pe."auction_id" = $1
        and detail."key" = any($2::text[])
        and detail."value" is not null`,
    [auctionId, detailKeys],
  );
  for (const { id, key, value } of result.rows) {
    const values = byPlayer.get(id) ?? new Map<string, string>();
    values.set(key, value);
    byPlayer.set(id, values);
  }
  return byPlayer;
}
