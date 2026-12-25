# Adopt the Keycap interface

TournyHub replaces its permanent dark arena theme with Keycap: a single light, compact theme in which every action is a physical key. This supersedes the visual choices in [ADR 0010](0010-use-a-focused-shadcn-interface-system.md), namely the Nova style and Geist Sans. The rest of ADR 0010 stands: shadcn/ui on Base UI, semantic Tailwind tokens, one outline icon library, restrained motion, and state that never relies on color alone.

The existing token and variant names (`neon`, `bid`, `arena-*`) keep their place and point at the new values, so features did not have to change how they ask for a color. Page layouts and Auction behavior are unchanged. `Design.md` holds the working rules.
