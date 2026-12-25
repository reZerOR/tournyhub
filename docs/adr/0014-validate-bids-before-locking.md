# Validate Bids before locking and commit them at one revision

## Context

A Bid ran about 22 statements while holding the Auction row, so every other Bid waited for its network round trips and for its Legal Completion search. In production the row lock averaged a 1.9 second wait. Moving the whole command into a database function would shorten that, but it needs a second Legal Completion implementation in SQL, which ADR 0009 forbids.

## Decision

`placeBid` uses two statements:

1. One unlocked read returns every fact the Bid is judged on. A single statement sees one committed state, so those facts all belong to one Auction revision. TypeScript then applies the Rules, including the only Legal Completion engine.
2. One write takes the Auction row lock and commits only if the Auction is still Live at that same revision, the Team still has the same Team Representative, and the deadline has not passed by database time. The Bid, revision, outbox event, Audit Entry, and stored command are written in that statement or not at all.

If the write matches nothing, the command reads again and returns the real reason. The Bid is never accepted on outdated facts.

## Consequences

- PostgreSQL still orders Bids and decides the winner (ADR 0002), and a Bid is still acknowledged and broadcast only after commit (ADR 0006). ADR 0006 describes validation happening under the lock; for Bids, the revision check now gives the same guarantee.
- **Every change to a Live Auction that can affect a Bid must advance the revision.** A command that changes Teams, Rosters, Sales, Rules, Tiers, or Presentations without calling `bumpRevision` would let a Bid commit on outdated facts.
- The Bid lock no longer appears as `SELECT ... FOR UPDATE`. In `pg_stat_statements`, look for the statement starting `with bumped as`.
- No migration is required.
