-- A Team may have its own Budget, and a Player may leave a running Auction.
--
-- team.budget_override: null means the Team uses the Auction's shared Budget.
-- player_entry.removed_at: set when the Organizer removes an unsold Player
--   while Paused. The row stays because its Presentations, Bids, and Audit
--   Entries are immutable history, and deleting it would delete them too.

-- These changes are quick, but they briefly take an exclusive lock. Give up
-- rather than queue behind, and block, a Live Auction.
set lock_timeout = '5s';

alter table "team"
  add column "budget_override" integer
    constraint "team_budget_override_check" check ("budget_override" >= 1);

alter table "player_entry"
  add column "removed_at" timestamptz,
  add constraint "player_entry_removed_check" check (
    "removed_at" is null or (not "is_representative" and "team_id" is null)
  );

-- A removed Player also leaves the Unsold Pool, without becoming Final Unsold.
alter table "unsold_membership"
  drop constraint "unsold_membership_resolution_check",
  add constraint "unsold_membership_resolution_check" check (
    "resolution" is null
    or "resolution" in ('assigned', 'final_unsold', 'removed')
  );

reset lock_timeout;
