# Suggested Rules

Status: resolved

## Goal

Once an Auction has Players and Teams, TournyHub calculates a working set of Rules for the Organizer: Roster sizes, Budget, Starting Price, Bid Increment, and Tier limits. Every value stays editable. Nothing is saved until the Organizer saves it.

## Behavior

- Suggestions fill blank fields. A value the Organizer typed or saved is kept, and the other values are calculated around it.
- When a saved value differs from the current suggestion, the field shows the suggestion beside it with a **Use** action. Changing the Player or Team count therefore never overwrites saved Rules.
- **Use all** fills every field on the page. The Organizer still presses Save.
- Suggestions appear only while the Auction is editable in setup. Live and Paused Auctions are unaffected.
- With fewer than two Teams, no Players available for bidding, or fewer Players than Teams, the page says what is missing instead of showing numbers.

## Formulas

`N` = all Player Entries, including Player Representatives. `T` = Teams. "Available" excludes Player Representatives, who cost nothing.

| Value | Formula |
|---|---|
| Maximum Roster size | `ceil(N / T)` |
| Minimum Roster size | the smaller of `ceil(0.75 × maximum)` and `floor(N / T)` |
| Default Starting Price (Simple) | 100, or derived from the Budget when the Organizer entered one |
| Budget | sum of available Starting Prices ÷ `T` × Budget Style, rounded up to two significant digits |
| Bid Increment | 10% of the Starting Price (Tiered: of the lowest Tier price), rounded down to 1, 2, or 5 × a power of ten |
| Tier maximum per Team | `ceil(Players in Tier / T)` |
| Tier minimum per Team | the Roster minimum formula, applied to that Tier |
| Tier Starting Price | first Tier 500; each new Tier continues the ladder at ÷ 1.5, or × 1.5 when the ladder rises |

**Budget Style** sets how much room there is above Starting Prices: Tight 2×, **Balanced 3× (default)**, Open 5×. It is a page control, not a saved Rule.

**Budget floor.** The Budget is never below the highest Starting Price plus the cheapest Players needed to finish a minimum Roster. Otherwise a Player with a high price override could be impossible to buy.

**Budget entered first (Simple).** Starting Price = Budget × `T` ÷ (Style × available Players), rounded down to two significant digits, minimum 1.

**Final check.** Every suggestion must pass the existing Legal Completion engine before it is shown. If it fails, lower the Roster minimum by one and check again. If nothing passes, show the engine's reason. Values must also respect `RULE_LIMITS` and `TIER_LIMITS`.

### Examples (Balanced, Starting Price as shown)

| Players | Teams | Player Representatives | Starting Price | Roster | Budget | Increment | Largest possible first purchase |
|---|---|---|---|---|---|---|---|
| 60 | 6 | 0 | 50 | 8–10 | 1,500 | 5 | 1,150 |
| 60 | 6 | 6 | 50 | 8–10 | 1,400 | 5 | 1,050 |
| 47 | 5 | 3 | 100 | 8–10 | 2,700 | 10 | 2,000 |
| 100 | 8 | 8 | 100 | 10–13 | 3,500 | 10 | 2,600 |

The last column assumes a Team with no Player Representative. The live console already enforces this reserve through Legal Completion, so no new maximum-Bid rule is needed.

## Evidence

- **Minimum near 75% of maximum.** Pro Kabaddi Season 12 uses 18–25 (72%) [1]. A local-cricket guide suggests 11–15 (73%) [2]. Search summaries also give 18–25 for the IPL, but the articles could not be opened.
- **Budget multiple.** There is no standard. Pro Kabaddi's 5 crore purse is about 2.2× the cost of 25 Players at its lowest category price [1]. The local guide's 1,000 points is about 1.7–2.3× a full Roster at its Category B price [2]. Fantasy football's $200 for 16 places at a $1 minimum is 12.5× [3], because $1 is only a token price. Balanced 3× is a judgment call and should be adjusted after real Auctions.
- **Price steps.** Pro Kabaddi's categories are 9, 13, 20, and 30 lakh, about 1.5× per step [1].
- **Increment.** The local guide uses 5–10 points on prices of 10–150 [2]. Custom Jump Bidding already lets Teams skip ahead, so a small increment is safe.

Prototype check against the real engines, with random setups:

| Mode | Setups | Result |
|---|---|---|
| Simple | about 12,000 | all passed |
| Tiered | about 17,500 | 126 failed at first; all passed after lowering the Roster minimum by one |
| Budget entered first | about 5,000 | 6 failed, so this path needs the "nothing passes" message |

The slowest Tiered check took 275 ms, so run suggestions on the server when the page loads or an input is submitted, not on every keystroke.

Sources:
1. https://www.prokabaddi.com/features/everything-you-need-to-know-about-pro-kabaddi-league-season-12-player-auction-rules
2. https://www.cricauction.live/blog-read/ipl-auction-experience-for-local-cricket-tournaments-how-to-run-it (vendor blog)
3. https://www.pff.com/news/fantasy-football-10-tips-for-fantasy-football-auction-drafts

## Implementation steps

1. **Calculation module.** Add `src/domain/rule-suggestions.ts` as pure functions, reusing `evaluateLegalCompletion` and `evaluateTieredCompletion`. Add `tests/unit/rule-suggestions.test.ts` covering the examples above, uneven division, Player Representatives with and without a Tier, high price overrides, entered values, limits, and randomized setups that must always pass Legal Completion.
2. **Server query.** Add an Organizer-only query in `src/server/auction-query/` that builds its input from `loadReadinessInput`, so suggestions and Readiness read the same data. No migration is needed.
3. **Rules page.** Update `rules/page.tsx` and `rules-editor.tsx` with filled blanks, per-field **Use**, **Use all**, and the Budget Style control. Existing save actions stay unchanged.
4. **Tiers page.** Update `tiers-editor.tsx` to suggest limits once Players are assigned, and prices by Tier order. Under Tiered Rules, the Budget suggestion waits until every available Player has a Tier.
5. **Teams page.** Let the Organizer enter a Team count and get Roster sizes. The current calculator only works the other way, from Roster sizes to Team count.
6. **Docs and browser test.** Add "Suggested Rules" and "Budget Style" to `CONTEXT.md`, update the setup section of `docs/product-spec.md`, and add a browser test that goes from Players and Teams to saved suggestions.

Steps 1–3 deliver the feature for Simple Rules. Steps 4 and 5 can follow separately.

## Risks

- **Must-Have Tiers.** When a Tier's minimum equals its maximum, the app treats it as Must-Have and blocks assigning more Players than Teams × that count. The Tiers page must say so when a suggestion causes this.
- **Tier order.** Prices assume the first Tier is the most valuable. If prices already exist, keep them and suggest only limits.
- **Playing side.** The app does not know that cricket needs 11 Players. The Organizer raises the minimum when the Game requires it.

## Comments

Changes made while building:

- **Tier prices.** A Tier cannot exist without a Starting Price, so there are never blank prices to fill later. The suggestion moved into the Add Tier dialog and follows the existing ladder. This also removes the "Tier order" risk above.
- **Tier limits save when taken.** The Tiers page saves every other edit immediately, so its suggestions do too.
- **Team count.** Entering a Team count adds only the missing Teams, unlike the older calculator, which always adds the full count.
- **Budget Style on reopening.** The style is not stored. The Rules page picks the style that matches the saved Budget, or Balanced.

## Out of scope

Changing Rules during a Live or Paused Auction, different Budgets per Team, valuing individual Players, and estimating Auction length.
