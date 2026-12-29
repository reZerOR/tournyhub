-- Which Player details the Organizer shows beside each name on the live page.
-- Each entry is 'role', 'external_id', 'tier', or a Custom Player Field id.
-- Null means the Organizer has not chosen, so the page keeps its defaults.

-- Adding a nullable column is instant, but it briefly takes an exclusive lock.
-- Give up rather than queue behind, and block, a Live Auction.
set lock_timeout = '5s';

alter table "auction"
  add column "live_player_details" text[]
    constraint "auction_live_player_details_check"
      check (cardinality("live_player_details") <= 25);

reset lock_timeout;
