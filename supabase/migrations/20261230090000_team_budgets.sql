-- A Team may have its own Budget. Null means the Team uses the Auction's shared
-- Budget.

-- Adding a nullable column is instant, but it briefly takes an exclusive lock.
-- Give up rather than queue behind, and block, a Live Auction.
set lock_timeout = '5s';

alter table "team"
  add column "budget_override" integer
    constraint "team_budget_override_check" check ("budget_override" >= 1);

reset lock_timeout;
