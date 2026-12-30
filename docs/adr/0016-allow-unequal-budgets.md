# Allow unequal Budgets

## Context

Every Team had the same Budget, and while paused it could only rise by the same amount for everyone. Some Organizers agree on different Budgets for their Teams, or need to correct one Team's Budget.

## Decision

A Team may have its own Budget. `team.budget_override` holds it, and null means the shared Budget. `TEAM_BUDGET_SQL` is the only definition of a Team's Budget. The Organizer sets it during setup, or raises or lowers it while paused.

A paused change goes through the Auction Command module (ADR 0009), needs a reason, records an Audit Entry, advances the revision, and is announced to participants.

## Consequences

- Fairness now rests on visibility rather than on equal Budgets.
- A Budget cannot fall below what the Team has spent plus a leading Bid it holds. Closing turns the leading Bid into a Sale without judging it again, so paused Budget, constraint, and Team Representative changes are checked as if that Bid had already won.
- Lowering a Budget is refused when it leaves no Legal Completion. Raising one is not checked, because more Credits cannot break one.
