# Prior design rules

These rules come from the static Prior landing page, console and onboarding this codebase was ported from. The static files are the visual truth; when in doubt, match them.

## Colour

- **One accent per meaning.** If two things share a colour they must mean the same thing.
  - Pink `#E60076` (dark `#F472B6`) = **needs your review**. Review is a separate pink dot or pill, never an outcome.
  - Blue `#0A84FF` (dark `#60A5FA`) = **checking back**.
  - Green = win or live, red = loss, amber = paused or late. These are the source's status colours and stay limited to status.
- **Greyscale otherwise.** Ink, text, subtle, line and soft fill carry all hierarchy.
- **Data palette, non-status charts only:** lilac `#A78BFA`, peach `#FB923C`, teal `#2DD4BF`, sky `#7DD3FC`, sun `#FACC15`. Used for API key scopes, the Ask Prior mark and series that are not a status.
- **Money saved bars** on Overview use the brand blue (`#0A84FF`), with today's partial bar at 35% opacity, exactly as the source draws them.
- **No gradients in UI**, except the Prior line gradient `#7C9CFF → #C084FC → #FB923C` where the source uses it, and the hatched "future" fill on timelines.

## Type

- Inter for words. Geist Mono for numbers, ids, codes and timestamps (`R-14`, `case_8f3a21`, `11:31`, `+$412`).
- Small uppercase mono labels (12px, 0.06em tracking) for section labels and table headers.
- Page titles are mid-size (15 to 24px), never hero-sized inside the console.
- Every timestamp carries its zone (`2 Dec 11:31:04 WAT`).

## Shape

- Hairline borders (`1px`), no shadows in the console. The landing page keeps its floating photo panes, which the source draws with soft shadows.
- Radius: 6px controls, 10px cards and panels, 12px Overview cards. Onboarding tokens keep their 2px controls where the source uses them.
- Console content is centred at **1200px max**.

## Layout and content

- Lead with a sentence, then the number, then the proof. Bold the facts, grey the connecting words.
- No naked numbers: each gets context ("of 12", "▲ 22% vs last week", "oldest 2 days").
- Sort by what matters now and say the sort. "Needs review" groups sit above everything else.
- Every row ends in a next step, and buttons name the outcome ("Approve R-21", "Retire the wallet_7xk override").
- Overview stays calm: stat strip, daily bars, health ring, needs input, what's changed, recent decisions. No sparklines.
- Never add a component that isn't in the source. Usage and Settings reuse existing primitives only.
- Placeholder numbers are visibly marked: a small dashed **Sample data** chip shows while `useSample` is on.

## Motion

- Quick and mechanical: 150ms for hovers, 180ms rise-in stagger (24ms apart, first 12 rows), 240ms slide-overs, 200ms dim.
- Theme changes use a circular reveal from the toggle (View Transitions), with a plain switch under reduced motion.
- Everything respects `prefers-reduced-motion`.

## Accessibility

- Semantic buttons and links, visible blue focus rings, `aria-label` on every icon button.
- Slide-overs trap attention with a dim, close on Esc, and return focus to what opened them. J and K step through rows.
- Touch targets grow to 44px under 640px.
