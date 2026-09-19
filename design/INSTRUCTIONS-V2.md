# Sunflower Dashboard — v2 handoff

**Status:** changes from v1, ready for Claude Code to implement.
**Reference mock:** `Dashboard V2.html` (3 variations of the desktop screen).
**Original spec:** `design/design_handoff_sunflower_dashboard/README.md` — still valid except where this doc overrides.

---

## 0. TL;DR — what changes in v2

| Area | v1 | v2 |
|---|---|---|
| Body font | Caveat (handwriting) everywhere | **DM Sans** for UI/body; Caveat kept ONLY for display, dates, task labels, scratch notes |
| Ink color | `#2B2622` (warm dark brown) | **`#1C1814`** (darker, +14% contrast) |
| Accent strategy | Whisper-quiet sage + terracotta washes | **Botanical 3-color** at ~70% intensity: sage / terracotta / ochre. Always solid where used (no washes for primary signals). |
| Sunflower caption | "it's been a while — even one task helps" below card | **Removed.** Card breathes; sunflower speaks for itself. |
| Page density | 26/32 padding, 18–24 gaps | **36/44 padding, 28–32 gaps.** ~+25% breathing room. |
| Right-column stack | Sunflower / Stats / Notes — collided | **Sunflower (taller) / Stats / Notes** with consistent 28 gap; sunflower card grows to fill caption space (now ~420 tall). |
| R3 cards | Different states styled differently | **Uniform sage** treatment (per your call: "all just green"). State indicated by checkbox + trailing meta only. |

---

## 1. Typography

### 1.1 Fonts — three families, clear roles

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

| Role | Font | Weight | Use cases |
|---|---|---|---|
| `--font-hand` | **Caveat** | 600–700 | Date header, task labels, R3 priority titles, scratch notes, section accents |
| `--font-ui` | **DM Sans** | 400/500/600 | Section headers, body, all numbers/percentages, button labels, tabs, meta lines |
| `--font-mono` | **JetBrains Mono** | 400/500 | Timer readouts, time estimates, key shortcuts |

**Drop Kalam entirely.** The "tiny uppercase" labels move to DM Sans 500 with `letter-spacing: 0.12em`. Looks crisper, prints better.

Default `body { font-family: 'DM Sans', system-ui, sans-serif; color: var(--ink); }`. Apply `.hand` class explicitly where handwriting is wanted.

### 1.2 Type scale (px)

| Token | Size | Weight | Family | Use |
|---|---|---|---|---|
| `display` | 52 | 700 | Caveat | Date header (was 44 — bigger so the page has a clear focal point) |
| `h1` | 32 | 600 | DM Sans | Range view title, modal titles |
| `h2` | 24 | 600 | DM Sans | Card titles ("your sunflower", "today") |
| `h3` | 20 | 600 | DM Sans | Section headers ("Rule of 3", "Daily habits") |
| `task-label` | 22 | 600 | Caveat | Task & R3 labels — keep these handwritten, they're the user's voice |
| `body` | 15 | 500 | DM Sans | Lists, paragraphs, meta lines |
| `body-sm` | 13 | 500 | DM Sans | Sub-meta, helper text |
| `tiny` | 11 | 500 | DM Sans | `text-transform: uppercase`, `letter-spacing: 0.12em`, color `--ink-faint` |
| `numeric-lg` | 32 | 600 | DM Sans | Stats numbers (38%, 73%, etc.) — tabular-nums |
| `numeric-md` | 20 | 600 | DM Sans | Progress percent, time in deficit |
| `mono-sm` | 12 | 500 | JetBrains Mono | Timer / shortcuts, `letter-spacing: 0.03em` |

Add `font-variant-numeric: tabular-nums;` to every DM Sans number — stats columns must align.

### 1.3 Why this works

Caveat (handwriting) was carrying *everything* in v1 — date, body, meta, numbers, hints. At 18–22 px it reads as "vibe" not "information." Reserving Caveat for the user's voice (their tasks, their date, their notes) and letting DM Sans handle the *system's* voice (labels, numbers, structure) gives you legibility without losing warmth. The paper texture + ink color do most of the "cozy" work; the type doesn't need to.

---

## 2. Color tokens

All values in OKLCH+HEX. Define on `:root`, override under `[data-theme="dark"]`.

```css
:root {
  /* surfaces */
  --paper:        #F2EADA;   /* base */
  --paper-warm:   #E9DFCB;   /* secondary (tab bar, hover) */
  --paper-shadow: #DDD0B6;   /* edge tint */
  --paper-edge:   #C9B894;   /* artboard outline on canvas */

  /* ink — DARKER than v1 */
  --ink:          #1C1814;   /* primary text + borders (was #2B2622) */
  --ink-soft:     #3A322B;   /* body (was #4A423B) */
  --ink-faint:    #6E6457;   /* muted (was #8A8175 — slightly darker for contrast) */

  /* SAGE — success, R3, progress, week-avg stat */
  --sage:         #6B8A5C;   /* primary sage (was #8A9A82) */
  --sage-deep:    #4C6B3F;   /* emphasis, headers */
  --sage-wash:    #C8D4B8;   /* card backgrounds */
  --sage-tint:    rgba(107, 138, 92, 0.16);  /* hover/wash */

  /* TERRACOTTA — today, live timer, deficit, attention */
  --terra:        #B85C3E;   /* primary (was #C08775 — punchier) */
  --terra-deep:   #8E3F26;   /* emphasis */
  --terra-wash:   #EDC8B8;   /* card backgrounds */
  --terra-tint:   rgba(184, 92, 62, 0.16);

  /* OCHRE — sunflower echo, streak, accents */
  --ochre:        #C98A2E;   /* NEW. Primary ochre */
  --ochre-deep:   #9A6618;   /* NEW. Emphasis, deep streak */
  --ochre-wash:   #EFD9A8;   /* NEW. Streak tile high values */
  --ochre-tint:   rgba(201, 138, 46, 0.16);

  /* rules */
  --rule:         rgba(28, 24, 20, 0.10);
  --rule-strong:  rgba(28, 24, 20, 0.24);
}
```

Contrast (against `--paper`):
- `--ink` 13.4:1 (AAA)
- `--ink-soft` 9.1:1 (AAA)
- `--ink-faint` 4.8:1 (AA — keep for non-essential text only)
- `--sage-deep` 6.4:1 (AA)
- `--terra-deep` 6.0:1 (AA)
- `--ochre-deep` 4.6:1 (AA large only)

---

## 3. Where color lives — exhaustive map

Implement this table verbatim. If something isn't on this list, it stays ink.

| Element | Color | Treatment |
|---|---|---|
| **Date header underline** | `--terra` | Wobble underline, 3 px, 70% opacity (signature flourish) |
| **Date pill — today** | `--terra` fill, `--paper` text | Solid background; the four other days stay `ink-box-soft` outline-only |
| **Date pill — other days** | `--ink` outline | No fill |
| **Progress bar fill** | `--sage` → `--sage-deep` | 45° striped gradient like v1, but punchier sage |
| **Progress bar — over goal** | `--ochre` | Stripes shift to ochre when `pct > 100` |
| **Progress percent number** | `--sage-deep` | DM Sans 600, tabular |
| **R3 card (ALL slots — empty/filled/running/done)** | `--sage-wash` background, `--ink` border | Uniform "everything that matters today is green." State is shown by the checkbox + meta only, NOT by changing the card color. |
| **R3 checkbox — done** | `--sage-deep` filled, `--paper` check mark | Was terracotta-deep; moves to sage for consistency |
| **Task checkbox — open** | `--ink` outline | No fill |
| **Task checkbox — done** | `--sage-deep` filled, `--paper` check mark | Sage = success everywhere |
| **Task checkbox — running** | `--terra` pulsing inner square | Same pulse animation as v1 (1.4 s) |
| **Timer readout** | `--terra-deep` | JetBrains Mono 500 |
| **"Running" washi tape on R3 card** | `--terra-tint` background, dashed `--terra` edges | Same as v1, just punchier |
| **Section header — Rule of 3** | `--sage-deep` | DM Sans 600, uppercase tracking 0.12em ("RULE OF 3") |
| **Section header — Daily habits** | `--terra-deep` | Same treatment |
| **Section header — Other / Done** | `--ink-faint` | Same treatment |
| **Stats — today %** | `--ink` | Neutral — it's a fact |
| **Stats — week avg %** | `--sage-deep` | Sage = success |
| **Stats — time deficit (negative)** | `--terra-deep` | Red-flag value |
| **Stats — time deficit (positive)** | `--sage-deep` | Under-budget = good |
| **Streak squares** | Gradient `--ochre-wash` → `--ochre-deep` | Per-square opacity = `0.2 + (completion × 0.8)`; full-completion days fully saturated `--ochre-deep` |
| **Streak label "9 days"** | `--ochre-deep` | DM Sans 600 |
| **Sunflower head petals** | Bump saturation: `#E2A934` (front), `#C2912E` (back) | Was `#d9a857`/`#caa05b` — punchier ochre |
| **Sunflower watercolor wash** | `#E8B863` at opacity 0.5 | Was 0.4; more visible |
| **Sunflower seeds center** | `#5C3E1A` | Was `#3F2C14` — slightly warmer |
| **Reward badge "+1 ✿"** | `--ochre-deep` text on `--ochre-wash` pill | Was sage; ochre ties it to the flower visually |
| **Notepad margin line** | `--terra` at 45% opacity | Same as v1 |
| **Notepad ruled lines** | `--rule` | Unchanged |
| **Focus ring (everything)** | `--terra` | 2 px solid, 2 px offset |

---

## 4. Spacing — fix the cramping

### 4.1 Desktop artboard

- Outer padding: **36 px top/bottom, 44 px left/right** (was 26/32)
- Two-column grid: `1fr 480px`, gap **36 px** (was 24)
- Vertical gap between cards within a column: **28 px** (was 18–20)
- Card internal padding: **18/22** for tight cards, **24/28** for relaxed cards (was 14/18, 18/22)
- Artboard height: **1000 px** (was 940) — gives the right column room to breathe without the caption

### 4.2 Right column stack (the v1 collision zone)

```
┌─────────────────────────────┐  ← sunflower card: 420 tall
│  YOUR SUNFLOWER     day 23  │     - no caption underneath
│                             │     - meta moves INSIDE the card
│        [ flower ]           │     - "drooping — finish 1 more" lives
│                             │       as a tiny line at the bottom
│                             │       of the dotgrid (inside border)
│  drooping · 1 to perk up    │
└─────────────────────────────┘
            ↕  28 px
┌─────────────────────────────┐  ← stats card: 200 tall
│  TODAY   WEEK AVG  DEFICIT  │     - bigger numerics (32 px)
│   38%     73%      −1h 12m  │     - streak row below
│  ▢▢▣▣▣▣▣▣▢▣▣▣▣▣  9 days     │     - heatmap uses ochre gradient
└─────────────────────────────┘
            ↕  28 px
┌─────────────────────────────┐  ← notepad: fills remaining ~300+
│  SCRATCH NOTES              │
│  ‧                          │
│  ‧                          │
└─────────────────────────────┘
```

### 4.3 Left column

Same as v1 order: header → progress → R3 → habits → tasks → done → buttons.
- Progress card: bump padding to 18/24, give it 28 below before "RULE OF 3" header
- R3 row: 24 px gap between the three cards (was 16)
- Habits / tasks blocks: 24 px between items in the ruled list (was tight)

---

## 5. Three variations to build

The mock (`Dashboard V2.html`) shows all three side-by-side. They share §1–4; they differ in **how loud each accent is** and **how much area each covers**. Build all three; ship whichever you/we prefer after a side-by-side review.

### Variation A — "Balanced botanical" (recommended default)

All three colors carry roles. This is the literal application of §3.
- Sage: success/progress/R3
- Terra: today/live/deficit
- Ochre: streak/sunflower/reward

Feels: like a garden — three colors, three jobs, no single hero.

### Variation B — "Sunflower forward"

Ochre is promoted to **co-primary** with sage. The dashboard echoes the flower.
- **Progress bar fill**: switches to ochre→ochre-deep stripes (sage moves to "completed today" pill only)
- **Date header**: ochre underline instead of terra
- **Streak**: ochre saturation is dialed up — even partial days use `--ochre`, not the wash
- **R3 cards**: stay sage (per your preference)
- **Stats**: today % gets a small ochre dot prefix; otherwise same
- **Sunflower**: petals push further toward `#F2B43A` saturated yellow

Feels: cheerier, sunnier, more visibly branded. Risk: ochre starts to feel like a warning color if overused.

### Variation C — "Restrained ink-wash"

Sage is the **only** accent doing structural work. Terra is reserved strictly for *live now* state. Ochre lives only inside the sunflower SVG. Most chrome stays ink.
- **Progress bar**: sage (same as A)
- **Date pill — today**: stays `ink-box` outline + bold ink "16" — no fill
- **R3 cards**: sage wash, but lighter (`--sage-tint` not `--sage-wash`)
- **Streak**: monochrome ink, opacity gradient only
- **Stats**: today neutral, week avg sage, deficit ink (label only, not red)
- **Section headers**: all ink, not colored
- **Terra appears ONLY**: running timer pulse + date underline + notepad margin

Feels: editorial, calm, monastic. The flower becomes the *only* color event on the page. Risk: maybe too quiet — but for users who found v1's color too loud, this is the move.

---

## 6. Dark mode

Trigger: `[data-theme="dark"]` on `<html>`, follow `prefers-color-scheme: dark` by default with a manual toggle in settings.

```css
[data-theme="dark"] {
  --paper:        #1A1612;   /* very dark warm brown, OLED-safe (still not pure black) */
  --paper-warm:   #221D17;
  --paper-shadow: #100D0A;
  --paper-edge:   #2F2820;

  --ink:          #EDE3D0;   /* warm cream — primary text */
  --ink-soft:     #C9BFA9;
  --ink-faint:    #897F6E;

  --sage:         #9CBA8D;   /* lifted for contrast */
  --sage-deep:    #B8D5A8;
  --sage-wash:    rgba(156, 186, 141, 0.16);
  --sage-tint:    rgba(156, 186, 141, 0.08);

  --terra:        #E08361;
  --terra-deep:   #F0A382;
  --terra-wash:   rgba(224, 131, 97, 0.16);
  --terra-tint:   rgba(224, 131, 97, 0.08);

  --ochre:        #E8B260;
  --ochre-deep:   #F4CB85;
  --ochre-wash:   rgba(232, 178, 96, 0.18);
  --ochre-tint:   rgba(232, 178, 96, 0.08);

  --rule:         rgba(237, 227, 208, 0.10);
  --rule-strong:  rgba(237, 227, 208, 0.22);
}
```

**Paper texture in dark mode:** opacity of the speckle layers drops to ~40% (they were tuned for light paper; on dark they read as dust). Keep the corner shadows; flip them to corner *highlights* (very faint cream radial gradients at 4% opacity).

**Sunflower in dark mode:**
- Petals stay the same warm yellow; they now look like a sun on a night sky — intentional
- Watercolor wash drops to opacity 0.35 to avoid muddying
- Pot trapezoid switches to a slightly desaturated terra-deep fill

**Ink-box wobble borders:** the `--ink` color flip handles this automatically since the borders are token-driven.

---

## 7. Print stylesheet

Goal: pressing Cmd-P at the end of the day prints a real day-planner page on letter or A4, looks like a Hobonichi/Bullet Journal page, fits on one sheet.

```css
@media print {
  @page { size: letter portrait; margin: 0.5in; }

  /* Strip canvas, scaffolding, navigation */
  [data-dc-canvas-bg], .canvas-controls, .footer-buttons, button { display: none !important; }

  body { background: white; color: #000; }

  /* Paper texture off — printers hate halftone speckle */
  .paper { background: white !important; }
  .paper::before { display: none; }
  .dotgrid { background: white !important; }
  .ruled, .ruled-dense { background-image: repeating-linear-gradient(to bottom, transparent 0 23px, #ccc 23px 24px) !important; }

  /* Wobble filter — disable. Printers smear it. */
  .wobble, .ink-box, .ink-box-soft, .ink-box-dashed, .ink-box-double, .box, .bar { filter: none !important; }
  .ink-box, .ink-box-soft { border: 1px solid #000 !important; }
  .ink-box-dashed { border: 1px dashed #666 !important; }

  /* Accents print as ink-only (most home printers are b&w) */
  .progress-fill { background: repeating-linear-gradient(45deg, #444 0 4px, #000 4px 5px) !important; }
  [data-stat="deficit"], [data-stat="week-avg"] { color: #000 !important; font-weight: 700; }
  .strike { color: #999 !important; }

  /* Layout — single column for print, right rail moves below */
  .dashboard-grid { grid-template-columns: 1fr !important; gap: 24px !important; }
  .right-rail { page-break-before: avoid; }
  .sunflower-card { max-height: 320px; }
  .notepad { min-height: 280px; }

  /* Type — drop sizes ~15% to fit a day on a page */
  .display { font-size: 36pt; }
  h1 { font-size: 16pt; } h2 { font-size: 13pt; } h3 { font-size: 11pt; }
  body, .body { font-size: 10pt; }

  /* Show today's date prominently in a print header */
  .print-only { display: block !important; }
}

.print-only { display: none; }
```

Add a `print-only` element at the top of `<main>`:
```html
<div class="print-only" style="font-family:'JetBrains Mono'; font-size:9pt; letter-spacing:0.1em; text-transform:uppercase; border-bottom:1px solid #000; padding-bottom:8px; margin-bottom:16px;">
  SUNFLOWER · DAILY LOG · <span id="print-date"></span>
</div>
```

---

## 8. Empty-state copy + illustrations

Replace v1's silent empties with copy + a tiny illustration. Each empty state is **dashed border + centered content + handwritten copy**.

| Location | Headline (Caveat 24, ink) | Sub (DM Sans 14, ink-faint) | Mini-illustration |
|---|---|---|---|
| **R3 slot — empty** | "what matters most?" | "tap to set · keep it to 3" | None (the empty slot itself is the illustration) |
| **Today list — no open tasks** | "all clear ✿" | "the sunflower's having a great day" | The sunflower thrives icon, 80 × 80, inline |
| **Done list — nothing done yet** | "nothing finished yet" | "start with the smallest one" | A single empty check-square, 32 × 32, ink outline |
| **Habits — none configured** | "no habits yet" | "tap settings to add the ones you want to hold" | None |
| **Range view — week empty** | "fresh week" | "your past 5 days will show up here" | A row of 5 ghosted mini-pots |
| **Notepad — empty page** | "scratch notes…" | (no sub — let the user write) | None |
| **Archive — no past days** | "no history yet" | "your first archived day appears tomorrow" | A small sketch of a closed folder, 60 × 60 |
| **Stats — first day** | "come back tomorrow" | "stats need 2 days of data to mean anything" | None |
| **Sunflower — first-run** | (caption stays inside card: "fresh start") | — | The thriving state, but smaller scale (0.85×) and with a "✦ day 1" sparkle |

**Illustration style:** all empty-state illustrations are **inline SVG using the same wobble filter** as the rest of the UI. Stroke `--ink`, fill `--paper-warm` or no fill. Stay in the same hand-drawn vocabulary as the sunflower — no flat-vector icon-pack look.

---

## 9. Other small fixes for v2

1. **Date header**: bump from 44 → 52 px. The page needs a stronger focal point.
2. **"DRAG EDGES TO WIDEN WINDOW" helper text**: was prominent in v1, drop to 11 px DM Sans `--ink-faint`, only show on hover of the date strip.
3. **Buttons** (`+ add task`, `habits`, `range view`, `archive`, `⌘K`): switch from outline-only to `ink-box-soft` with `--paper-warm` fill on hover. Bump min-height to 36 px. Use DM Sans 500 for the labels (not Caveat — labels need to be legible at small size).
4. **Tab bar on mobile**: active tab gets a 3 px terracotta underline (already specced) **plus** the icon itself flips to `--terra` color. Inactive icons get `--ink-faint`, not `--ink`.
5. **Range view date strip**: today gets `--terra` filled pill (matching desktop pattern). Currently it's outlined — inconsistent.
6. **Streak row**: max 14 squares stay on desktop. Each square is 16 × 16, gap 4. On mobile stats, switch to 30 squares in a 15 × 2 grid.
7. **Reward "+1 ✿" badge**: change color from sage to ochre (ties to flower).

---

## 10. Implementation checklist

When this is done, every box in this list should be true:

- [ ] DM Sans loaded; Caveat reduced to weights 500/600/700 only; Kalam removed
- [ ] `--ink` is `#1C1814` everywhere (search for old `#2B2622`)
- [ ] Three new ochre tokens defined and used in: progress-over-100, streak, reward badge, sunflower petals
- [ ] No element has `font-family: 'Caveat'` AND `font-size < 16px` (handwriting must be readable)
- [ ] No element has `font-family: 'Caveat'` AND contains a number that must align in a column (tabular alignment requires DM Sans)
- [ ] Sunflower card has no caption text below it; the card itself ends with `</div>` and is followed by 28 px gap
- [ ] R3 cards have identical background (`--sage-wash`) across empty/filled/running/done states
- [ ] Progress bar uses sage by default; ochre only when `pct > 100`
- [ ] All numbers (percent, time, streak count, day number) use `font-variant-numeric: tabular-nums`
- [ ] `[data-theme="dark"]` works on `<html>` and flips every accent correctly
- [ ] Print preview (Cmd-P) shows a clean single-page B&W layout with no canvas chrome
- [ ] All empty states from §8 implemented
- [ ] Page padding is 36/44; column gap is 36; intra-column gap is 28
- [ ] Verified: no element overlaps another at any viewport ≥ 1280 px

---

## 11. Out of scope for v2 (still)

Same list as v1 README: no multi-user, no sync, no calendar integration, no custom species, no notifications, no settings page beyond a stub. Dark mode toggle in stub is OK.
