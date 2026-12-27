# TournyHub Design System: Keycap

> _"Every action is a key you can feel."_

TournyHub is a live player auction platform. The interface is a physical
console: putty housing, raised modules that hold the work, sunk wells for
typing, and keys that move when you press them. A Bid is a commitment, so the
control that makes it should never leave anyone wondering if it registered.

It is one permanent light theme. There is no dark variant and no theme switch.

---

## 1. Foundations

### 1.1 Principles

- **Press means press.** Every Button has an edge and 2px of travel.
- **Compact by default.** Controls are 28px and rows are 32px. Setup is worked
  in for an hour at a time and Live needs everything in view.
- **One action colour.** Tomato is the action. Yellow is what is live now.
- **Teams bring the colour.** Team colours appear as solid caps and edges; the
  console around them stays putty.

### 1.2 Domain terms

Follow the vocabulary in `CONTEXT.md`. Name surfaces for their lifecycle state
(`Draft`, `Ready`, `Live`, `Paused`, `Completed`, `Cancelled`) and the actor's
role. Avoid "bidding room" and "host mode".

### 1.3 Colour

All colours are tokens in `src/app/globals.css`. Never hardcode a hex value in
a component, except a Team's own stored colour.

| Token                   | Value     | Use                                      |
| ----------------------- | --------- | ---------------------------------------- |
| `--background`          | `#d9d7d2` | The housing: page ground                 |
| `--card`                | `#e8e6e1` | A raised module                          |
| `--popover`             | `#f5f3ef` | Dialogs, menus, sheets                   |
| `--key` / `--key-edge`  | `#faf9f6` | A key's face and its edge                |
| `--key-soft`            | `#cbc8c1` | The face of a secondary key              |
| `--well`                | `#f3f1ec` | Inside of a text field                   |
| `--muted`               | `#cfccc6` | Sunk tracks: tabs, segments, meters      |
| `--foreground`          | `#232220` | Ink                                      |
| `--muted-foreground`    | `#53504a` | Quiet text. Do not lower its opacity     |
| `--primary`             | `#d63a17` | Tomato fill: the action                  |
| `--warning`             | `#ffcb2e` | Yellow fill: live, leading, needs a look |
| `--destructive`         | `#a81f09` | Label of a key that removes something    |
| `--roster`, `--success` | greens    | Ready, connected, completed              |

Tomato and yellow are too light to read as text on putty. `text-primary`,
`text-neon`, `text-bid` and `text-warning` therefore resolve to darker inks
(`--primary-ink`, `--warning-ink`), while the matching `bg-*` keep the fill.

`neon`, `bid`, `arena-*` and `spotlight` are names kept from the previous
system so callers did not have to change. They now point at these tokens.

### 1.4 Type

Onest throughout. `text-sm` is 13px and is the interface size; `text-xs` is
12px and is the floor. Titles are semibold in sentence case. No tracked
capitals and no monospace: add `tabular-nums` only where digits change in place
or line up in a column, because a large price reads better without it.

### 1.5 Shape, spacing and elevation

- Keys and fields 7px, modules and dialogs 14px, badges 4px.
- The 4px scale through Tailwind (`gap-1`, `gap-4`, `gap-9`). Use
  `flex flex-col gap-*`, never `space-y-*`.
- `shadow-module` raises a block, `shadow-pop` floats a layer, `shadow-well`
  sinks a field. A module never contains another raised module: divide it with
  a hairline or a flat `bg-white/40` row.

---

## 2. Component library

Every component lives under `@/components/ui` (shadcn primitives on Base UI) or
`@/components/arena` (TournyHub composites). Composites are made only from
primitives.

### 2.1 shadcn primitives installed

`alert`, `avatar`, `badge`, `button`, `card`, `dialog`, `field`, `input`,
`empty`, `input-otp`, `label`, `native-select`, `select`, `separator`,
`sheet`, `sonner`, `spinner`, `switch`, `table`, `tabs`, `toggle`,
`toggle-group`, `tooltip`.

Components are `base` style (Base UI primitives, not Radix). Style:
`base-nova`. Icon library: `lucide-react`.

### 2.2 TournyHub composites (`@/components/arena`)

| Component              | When to use                                                                |
| ---------------------- | -------------------------------------------------------------------------- |
| `<AuctionPanel>`       | The raised module framing an Auction surface.                              |
| `<BidConsole>`         | The dedicated Bid placement surface a Team Rep uses inside a Live Auction. |
| `<TeamChip>`           | Team row in the Teams list / sidebar. Color comes from Team profile color. |
| `<PlayerRow>`          | Player row in the active-Tier list. Highlights the active Player.          |
| `<LiveBadge>`          | The yellow Live indicator. Used in headers and live console.               |
| `<Trophy>`             | The SVG trophy centerpiece. Used in hero, completed auctions, sign-in.     |
| `<ArenaBanner>`        | A plain label block.                                                       |
| `<CreditDisplay>`      | Whole-number Credit display. Always suffixed `cr`.                         |
| `<LiveAuctionStage>`   | The whole Live Auction layout: trophy + active player + bid + lists.       |
| `<ResultsTrophy>`      | Completed Auction layout: trophy, champion, final standings.               |
| `<AuctionHero>`        | The full-bleed surface used for auction readiness.                         |
| `<AuctionStatusCard>`  | The auction list card on `/auctions`. One rail color per lifecycle state.  |
| `<StationRail>`        | The ordered station list of a multi-step Operate surface.                  |
| `<StationRailItem>`    | One station row: readiness lamp, label, open-requirement count.            |
| `<StationLamp>`        | The readiness lamp itself. `clear` / `pending` / `blocked` / `unknown`.    |
| `<StationPlate>`       | One station: title, readout, optional action footer.                       |
| `<StationGroup>`       | A named division inside a plate, divided by a hairline rather than a box.  |
| `<CommandBar>`         | The bar pinned to the bottom of a working column: its one key action.      |
| `<Stat>` `<StatStrip>` | The fact row. Facts only; an explanation never goes here.                  |

### 2.3 Button

The press lives in the `key` utility in `globals.css`: down 2px in 40ms, back up
in 140ms. A variant picks a face and an edge. **Do not add a `shadow-*` class to
a Button**: it replaces the edge and the key goes flat.

| Variant               | Face           | When                                      |
| --------------------- | -------------- | ----------------------------------------- |
| `default`, `neon`     | tomato         | The one action a view exists for          |
| `bid`                 | tomato         | Placing a Bid, always `size="xl"`         |
| `outline`             | white          | Everything else in a module               |
| `secondary`           | grey           | Modifier keys: `+100`, Calculate, Archive |
| `destructive`         | white, red ink | Remove, Cancel, Sign out all              |
| `trophy`              | yellow         | Completed Auction action                  |
| `ghost`, `ghost-neon` | none           | Toolbar and icon actions                  |
| `link`                | none           | Inline reference                          |

Sizes: `xs` 22, `sm` 24, `default` 28, `lg` 32, `xl` 44, and `icon-*` to match.
On touch an invisible ring widens the target. A disabled key sits already
pressed and loses its colour.

### 2.4 Badge

18px, 4px corners, sentence case. `neon` (yellow) means Live and nothing else.
`roster` is Ready, `warning` Paused, `success` Completed, `destructive`
Cancelled, `secondary` Draft and neutral counts.

### 2.5 Selection, fields and alerts

- Tabs, segments and the station rail are a sunk track with one raised key.
- Option cards (`ToggleGroup variant="outline"`) stay pressed with a tomato
  outline.
- Text fields are wells. Selects are keys, because they open rather than type.
- Alerts are flat tints. A warning is yellow with ink text.
- Toasts are ink, the inverse of the console.
- A Team's monogram uses `teamMonogramStyle`, which flips the letter between ink
  and white so any chosen colour stays readable.

### 2.6 Forms

All forms follow shadcn rules:

- Wrap in `<FieldGroup>` and use `<Field>` per row.
- Use `<InputGroup>` + `<InputGroupAddon>` for buttons inside inputs.
- ToggleGroup for 2–7 options (Bid Increment choices, Rule Mode).
- Choice lists that must stay a real `<select>` use `<NativeSelect>` — the
  platform picker is faster for a long list and works before hydration.
- FieldSet + FieldLegend for grouped checkbox/radio (Custom Player Fields).
- A numeric field draws its unit inside itself (`cr`, `s`) rather than
  stating it in prose beneath the label.
- Validate with `data-invalid` on `<Field>` and `aria-invalid` on the
  control. Disabled submit only when the server requires it; prefer to
  show the error and let the user fix it.

The icon-in-button pattern uses `data-icon="inline-start"` / `inline-end`.
**Never** add sizing classes (`size-4`, `w-4 h-4`) to icons inside
components — the component handles icon sizing.

### 2.7 Auction lifecycle color rail

`AuctionStatusCard` shows lifecycle with a left-side color rail, never
text alone:

| State | Token | Rail |
| ---

## 3. Surfaces

The composition of the system: which composite lives on which page.

### 3.1 Landing (`/`)

Sports-campaign landing page with original stadium and team-huddle photography.
Barlow Condensed headlines pair with Onest body text. Scoped `landing-*` styles
read the app's own tokens, so its buttons are the same keys at a larger size. The
hero alone sits on a dark ground, because its photo is a floodlit night. Sections cover sports, setup, auction features,
and common questions; all primary actions lead to `/app/auctions/new`.
Native disclosure controls and a keyboard-accessible mobile navigation keep
the page lightweight. Entry motion respects reduced-motion preferences.
The favicon and Apple touch icon use a simplified version of the blue T shield.
See `docs/design/landing-assets.md` for image provenance.

### 3.2 Sign-in / Invitations

One raised module centred on the putty ground. No photograph. The OTP code uses
separate wells.

### 3.3 Dashboard (`/app`)

The authenticated shell is putty with a slightly darker sidebar. The current page
is a raised key in the navigation. Navigation stays visible on desktop and moves
into a `<Sheet>` on smaller screens.

The Dashboard opens with a compact welcome module and then uses full-composition
`<Card>` sections for organized Auctions, represented Teams, invitations, and
Archived Auctions. Populated sections use `<Table>` with status badges and
tabular dates. Empty sections use the shadcn `<Empty>` composition. The layout
must render real query results and must not use sample rows from the reference
mockup.

### 3.4 Live Auction (`/auctions/[id]/live`)

`<LiveConsole>` is the primary surface. It hosts:

- **Header**: the Auction title, its state, connection, sound, and one row of
  facts.
- **Stage**: the Player card with the Organizer's custom fields on it. While
  Paused a yellow "Auction paused" cover replaces the price. Between Players it
  is the last Sale in the winning Team's colour.
- **Player draw**: a wheel that turns under a pointer fixed to its hub. The
  server has already chosen; the wheel only reveals. Every console sees it, it
  can be skipped, and reduced motion goes straight to the Player.
- **Closing calls**: going once, going twice, Sold or Unsold.
- **Bid keys** for a Representative: the exact next Bid, three jumps that print
  their final amount, and a field for any other amount. When bidding is closed
  to the Team, the main key becomes the reason.
- **Organizer deck**: Close, Pause, Return and Random never change position.
- **Bids**: a conversation. Rivals sit left and your Team right, each bubble
  tinted with its Team's colour. The leading Bid is solid and larger, with a
  yellow "Leading" tag.
- **Teams** and **Players**: colour boards. Any Player opens their details.
  Players also has the sortable table.

### 3.5 Completed Auction (`/auctions/[id]/results`)

Results use centered Team headings above moderate-density roster tables. Each
Team's stored color appears in a thin top strip and a tinted heading background;
names stay in the foreground color for contrast. Roster counts, spent Credits,
remaining Credits, and Tier counts sit between the heading and the Player rows.
On mobile, Source and Tier move beneath the Player name so Credits remain visible.

Team navigation links jump to each roster. The footer holds Copy roster, PDF,
and authorized Excel/CSV downloads. Excel preserves centered, colored Team
headings; CSV uses plain Team sections. PDFs use light printable sheets, repeated
Team headings on overflow, and aligned tables. Copy and PDF omit phone numbers.
Team order is setup order and must not imply standings or a Champion.

### 3.6 Organizer setup (`/auctions/new`, `/auctions/[id]/setup/*`)

The Setup console. An identity band (Auction name in large type, a
lifecycle `<Badge>`, a `<StatStrip>` of Game / Rules / Close, and Manage
Auction) sits above two columns:

- A `<StationRail>` on the left lists the stations in the order they are
  worked — Basics, Players, Teams, Representatives, Rules, Tiers (Tiered
  Rules only), Readiness. Every row carries a `<StationLamp>` lit by the
  same Readiness engine that gates the Auction, plus the count of open
  requirements that station owns. The rail is the Draft's progress map.
- The right column holds the active `<StationPlate>` and a sticky
  `<CommandBar>` carrying the open-requirement readout and the one tomato
  Start Auction key. Starting lives only in that bar, on every station,
  and the server names what is missing when it refuses.

Each station is one `<StationPlate>`: its title names
it and a readout at its right reports the save state and the
station's own count. Hairline `<StationGroup>` rules divide its work; the
plate footer holds the station's action. Rosters and ladders use `<Table>`
with a caption, or hairline-divided rows, and their empty state is the
`<Empty>` composition. Tiered Rules is a `<ToggleGroup>`, Custom Player
Fields a list of labelled inputs.

`/auctions/new` uses the same plate for both entries — Start a fresh Draft
(tomato, one per viewport) and Copy an earlier Auction (outline).

Two rules keep the rail honest, because a gate that lies is worse than no
gate: the Readiness lamp reports the whole gate rather than the one group of
requirements it happens to own, and the console re-reads the route whenever
the Organizer moves station or a station saves. Setup is a shared layout, so
without the second rule the lamps and the launch count would replay whatever
the station looked like the first time it was opened.

### 3.7 Account / Admin

The Account route opens with a compact identity header (avatar, name, email,
current device, plus verified-email, Google, and session-count badges)
followed by a single `dashboard-panel` module: **Profile**,
**Active sessions**, and **Connected accounts** stack as divided sections
with hairline separators instead of nested cards. Sessions render as compact
rows with device, active date, and IP on one line, with bulk sign-out actions
right-aligned in the section footer. A short ShieldCheck note replaces the
snapshot rail. Do not add an Appearance, Sound, or general
Preferences section. Recent-auth challenges open in a focused `<Dialog>` so
the page structure stays stable.

Admin routes use dense tables (`<Table>`) inside
`<AuctionPanel>`. Both areas share the authenticated
sidebar and account header with the Dashboard.

---

## 4. Motion

| Use                 | Duration     | Easing                           |
| ------------------- | ------------ | -------------------------------- |
| Key press / release | 40ms / 140ms | `ease-key`                       |
| Switch, hover       | 120 to 150ms | `ease-key` / `ease`              |
| Dialog              | 200ms        | `ease-key`, from 0.95 scale      |
| Sheet               | 300ms        | `cubic-bezier(0.32, 0.72, 0, 1)` |
| Live lamp           | 2.2s loop    | `ease-in-out`                    |

Nothing triggered by the keyboard animates beyond the key itself. The global
rule in `globals.css` collapses all motion under `prefers-reduced-motion`.

---

## 5. States — every component has nine

Per the platform rule, every component must be designed for all nine
states. The auction surfaces bake these in:

| State    | Example surface                                               |
| -------- | ------------------------------------------------------------- |
| Idle     | `<AuctionPanel>` at rest                                      |
| Hover    | `<TeamChip>` shows Budget total on hover                      |
| Active   | Bid stepper button mid-press (2px travel)                     |
| Focused  | `<Button>` shows an ink ring on `:focus-visible`              |
| Loading  | Place-bid Button shows `<Spinner data-icon>` inside           |
| Empty    | "No Players in this Tier" empty state inside `<AuctionPanel>` |
| Error    | Rejected Bid → `<Alert variant="destructive">` toast + row    |
| Disabled | Place-bid Button disabled when Bid < currentBid               |
| Overflow | Tier name truncated with ellipsis; Player row → drawer        |

---

## 6. Accessibility

- All interactive elements are real `<button>`, `<a>`, `<input>` — never
  `<div onClick>`.
- Focus rings stay visible at all times. The `:focus-visible` rule in
  `globals.css` is the only outline spec — never `outline: none`.
- Color is never the sole carrier of meaning. Auction state is always
  icon + text + color (the radio icon, the side rail, the crown).
- Live updates use `aria-live="polite"` for current bid and player
  announcement, `aria-live="assertive"` only for Forced Assignment.
- Bid amount updates announce via the bid input's accessible label.
- Forms: never use placeholder as the only label. Submit is never
  disabled until the form is valid — show the error and let the user fix
  it.
- All targets ≥ 44×44px on touch. Hit areas expanded with `::before` when
  the visible element is smaller.
- Minimum 16px font on inputs under 640px to avoid iOS Safari zoom.

---

## 7. Composition patterns

The app is a **monitor** + **operate** surface. Apply the matching
rules:

- **Monitor** surfaces — Live console, audit feed, bid feed — use status
  boards, live counts, and right-aligned timestamps. Density high; visual
  hierarchy through scale, not boxes.
- **Operate** surfaces — Bid placement, Organizer setup, admin actions —
  use command bars, side panels, and direct manipulation. Always show the
  primary action in tomato at the bottom of the right column.
- **Compare** surfaces — Results, Team standings, Roster comparison — use
  tables, ranked lists, and stable scanning lanes. Avoid cards; use rows
  with hairline dividers.
- **Decide** surfaces — Ready state, Confirm Start, Forced Assignment
  modal — use a focused pitch with one dominant tomato action and a single
  destructive ghost.

---

## 8. Copy

- One verb per button: "Start auction", "Place bid", "Resume auction",
  "Force assign". No "OK", "Confirm", "Yes".
- **Never put a sentence under a heading.** A title carries its own weight;
  the fact behind it belongs beside the control it constrains, in the
  short factual register (`cr`, `max 2,000`, `3s warning`, `saves as you type`).
- Errors are recovery paths. "Bid rejected — only 240 credits remain."
  Never "Invalid input".
- Empty states teach the space: "No players in this tier yet. Import
  players from a CSV to begin."
- Loading copy names the work: "Recording bid…" not "Loading…".
- Sentence case everywhere. No exclamation points. Em dashes are reserved
  for the design system doc — not for product copy.

---

## 9. Smell test

- **A flat Button** is a bug. Something overrode the key's edge.
- **Yellow on something that is not live, leading or a warning** is a bug.
- **Two tomato keys side by side** means nobody chose the main action.
- **Glow, blur, gradients or glass** belong to the previous system.
- **Tracked capitals above a heading** do too. Write a normal label.
- **A raised module inside a raised module** should be a row.

---

## 10. Files

| Path                                            | Purpose                                                   |
| ----------------------------------------------- | --------------------------------------------------------- |
| `src/app/globals.css`                           | Tokens, the `key` utility, focus and motion rules.        |
| `src/app/layout.tsx`                            | Root layout: Onest, TooltipProvider, Toaster.             |
| `src/app/app/layout.tsx`                        | Authenticated shell and account header.                   |
| `src/app/app/page.tsx`                          | Dashboard hero, Auction tables, and empty states.         |
| `src/features/navigation/app-navigation.tsx`    | Desktop and mobile authenticated navigation.              |
| `src/components/ui/button.tsx`                  | Key variants and sizes.                                   |
| `src/components/ui/badge.tsx`                   | Badge + neon/bid/roster/warning/success variants.         |
| `src/components/ui/alert.tsx`                   | Alert + neon/live/warning/success variants.               |
| `src/components/ui/sonner.tsx`                  | Ink toasts.                                               |
| `src/components/ui/*`                           | Other shadcn primitives (Dialog, Sheet, Table, Tabs…).    |
| `src/components/arena/index.ts`                 | Public barrel for TournyHub composites.                   |
| `src/components/arena/auction-panel.tsx`        | The base module wrapper.                                  |
| `src/components/arena/bid-controls.tsx`         | `<BidConsole>`.                                           |
| `src/components/arena/team-chip.tsx`            | `<TeamChip>`.                                             |
| `src/components/arena/player-row.tsx`           | `<PlayerRow>`.                                            |
| `src/components/arena/live-badge.tsx`           | `<LiveBadge>`.                                            |
| `src/components/arena/trophy.tsx`               | `<Trophy>` SVG.                                           |
| `src/components/arena/arena-banner.tsx`         | `<ArenaBanner>` label.                                    |
| `src/components/arena/credit-display.tsx`       | `<CreditDisplay>`.                                        |
| `src/components/arena/live-auction-stage.tsx`   | `<LiveAuctionStage>`.                                     |
| `src/components/arena/results-trophy.tsx`       | `<ResultsTrophy>`.                                        |
| `src/components/arena/auction-hero.tsx`         | `<AuctionHero>`.                                          |
| `src/components/arena/auction-status-card.tsx`  | `<AuctionStatusCard>`.                                    |
| `src/components/arena/station-rail.tsx`         | `<StationRail>` + `<StationLamp>`.                        |
| `src/components/arena/station-plate.tsx`        | `<StationPlate>` + `<StationGroup>`.                      |
| `src/components/arena/stat-strip.tsx`           | `<Stat>` / `<StatStrip>`.                                 |
| `src/components/arena/command-bar.tsx`          | `<CommandBar>`.                                           |
| `src/components/ui/native-select.tsx`           | `<NativeSelect>` for choices that stay a real `<select>`. |
| `src/app/app/auctions/[id]/setup/layout.tsx`    | The Setup console shell: identity band, rail, gate bar.   |
| `src/features/auctions/setup/setup-stations.ts` | Station list and the Readiness → lamp mapping.            |
| `public/background.png`                         | Previous reference image, used only by `<AuctionHero>`.   |

When adding a new surface:

1. Check `arena/index.ts` first. Build from composites before adding new
   primitives.
2. Pick the closest shadcn primitive. Customize variants in `ui/*` only
   when the variant is shared by more than one component.
3. Honor the lifecycle color rail and the badge variant for state.
4. Match the spacing to the 1-4-9 rhythm. Never `space-y-*`.
5. Test the nine states and 200% zoom before merging.
