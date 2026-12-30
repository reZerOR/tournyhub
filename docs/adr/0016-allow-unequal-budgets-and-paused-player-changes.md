# Allow unequal Budgets and Player changes during Pause

## Context

Every Team had the same Budget. While paused, a Budget could only rise by the same amount for everyone, Players could join only an unopened Tier, and no Player could leave or change Tier. Organizers asked for more control: some events agree on different Budgets, and Players withdraw or were placed in the wrong Tier.

## Decision

1. **A Team may have its own Budget.** `team.budget_override` holds it, and null means the shared Budget. `TEAM_BUDGET_SQL` is the only definition of a Team's Budget. The Organizer sets it during setup, or raises or lowers it while paused.
2. **A Player may join any Tier while paused.** A finished Tier becomes unfinished again until the new Player has been offered.
3. **An unsold Player may be removed or moved while paused.** A sold Player, the Active Player, a Player Representative, and a Final Unsold Player may not.
4. **A removed Player is marked, not deleted.** `player_entry.removed_at` keeps the Presentations and Bids that ADR 0004 requires, because deleting the row would delete them. The Player leaves the Unsold Pool with the resolution `removed`.

Each change goes through the Auction Command module (ADR 0009), needs a reason, records an Audit Entry, advances the revision, and is announced to participants.

## Consequences

- Fairness now rests on visibility rather than on equal Budgets.
- A Budget cannot fall below what the Team has spent plus a leading Bid it holds. Closing turns the leading Bid into a Sale without judging it again, so every paused change is checked as if that Bid had already won.
- A change that leaves no Legal Completion is refused. Raising a Budget is not checked, because more Credits cannot break one.
- A moved Player who was already offered keeps that Starting Price. A Player never offered takes the new Tier's price.
- Any query that lists or counts available Players must exclude `removed_at`.
