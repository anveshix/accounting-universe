# Full UX audit — Accounting Universe (Nov 2026)

**Scope.** `apps/web` production build, commit `ffa9fe6` (cache: "Home: the cash-flow band is a compact strip…", merged to `main`).
**Coverage.** 37 routes × 3 profiles (desktop 1280 light, desktop 1280 dark, phone 390 light) = **111 page loads**, plus targeted probes for keyboard, Hindi, payload and layout shift.
**Lenses.** `ui-ux-pro-max` (accessibility → touch → performance → style → layout → type/colour → motion → forms → navigation) and `frontend-design` (distinctiveness, typography, template tells, restraint).
**Companion to** `docs/UX_AUDIT_AND_UPGRADE_2026-11.md` (student-experience and rewards) and `docs/DESIGN_CRITIQUE_2026_12.md` (visual direction). This document is the measurement pass those two did not have.

---

## 0. How this was measured

| What | How |
|---|---|
| Accessibility | `axe-core` 4.x, `runOnly` tags `wcag2a, wcag2aa, wcag21a, wcag21aa`, injected per route per profile |
| Responsive | `scrollWidth − clientWidth` on `documentElement`; per-element right-edge overflow |
| Touch | every `button`, `a[href]`, `[role=button]`, input, select, summary with a non-zero box; inline prose links excluded from the 44 px rule |
| Layout shift | `PerformanceObserver('layout-shift')` with sources, 2.5 s after `data-app="ready"` |
| Keyboard | 14 `Tab` presses per page, ring read from computed `outline`/`box-shadow` |
| Hindi | toggle `[data-lang-toggle]`, then count **visible** text runs (`getBoundingClientRect` + computed style), separating Devanagari, Latin, and the bilingual `(.bi-alt)` parentheses |
| Payload | build output + `Content-Length` per response |

Reproduction commands are in Appendix B.

---

## 1. Executive summary

The platform is **better than most education sites on the things that are usually broken**: no serious axe findings on 34 of 37 routes in light mode, visible focus rings on every control tested, a real skip link, a real 404, `prefers-reduced-motion` honoured, no horizontal scroll on 36 of 37 routes, and a layout that survives 390 px. That is a solid floor.

It fails in five places, and four of them hit the exact student it was built for: **a Hindi-medium Class XI learner on a mid-range Android phone on a school network.**

| # | Blocker | Evidence | Who it hurts |
|---|---|---|---|
| **B1** | Hindi renders as empty boxes (tofu) on any device without a Devanagari font — no Devanagari face is bundled | `docs/ux-audit/hindi-tofu-1280.png`; every Devanagari run becomes `□` | The entire Hindi-medium audience |
| **B2** | Contrast failures in 4 token pairs, including Hindi text inside primary buttons at **1.36:1** | axe: `.bi-alt[lang=hi]` on `#1e3a8a` = 1.36 (desk, check); `.cas .primary.unavailable` = 3.45; dark `.topic-no` = 3.08 (study, materials); dark `.run-next` = 4.10 | Low-vision users; Hindi readers on those pages |
| **B3** | `#/materials` overflows horizontally on a phone (21 px) and clips its own filter ("Lesson plan" cut off) | `docs/ux-audit/materials-390.png`; `scrollWidth 411 > 390` | Phone users; the page is also 0/54 chapters of content (F12) |
| **B4** | Layout shift **CLS 0.216** on desktop (limit 0.1): the footer mounts after the route renders and then jumps | shift sources `FOOTER.app-footer@712 → final`; median across 37 routes 0.216 light / 0.221 dark | Everyone on first load; worst on slow networks |
| **B5** | 3.2 MB single JS chunk (838 KB gzip) + 185 KB fonts before any route is interactive | `dist/assets/index-*.js`; FCP 220–376 ms locally, but the payload is what a 3G classroom feels | Tier-2/3 school networks, the stated audience |

**Scorecard** (0 = broken, 5 = exemplary):

| Area | Score | One-line reason |
|---|---|---|
| Keyboard & focus | 4 | Skip link, visible rings everywhere; but 3 scrollable tables are not reachable |
| Screen-reader structure | 2 | No `h1` on any of 37 pages; heading levels skip (H2 → H4 → H5 → H3 on Home) |
| Colour & contrast | 3 | Mostly measured and good; four pairs below 4.5:1 |
| Mobile | 3 | No sideways scroll except one page; but header controls are 26–36 px tall |
| Hindi / localisation | 1 | Font failure (B1) + 15 routes English-only, including a primary nav item |
| Performance | 2 | Excellent repeat visits (service worker), heavy first visit |
| Information architecture | 4 | Six-item nav, quick-nav, breadcrumbs, deep links — genuinely good |
| Visual craft | 3 | A real identity (ledger folio), undermined by a 32-step type scale and template chrome |
| Content honesty | 2 | `materials` sells a library that is 0 of 54 chapters full; empty states have no action |

---

## 2. Findings

`P0` = fix before the next exam-season release. `P1` = next sprint. `P2` = polish.

| ID | Sev | Area | Finding | Evidence |
|---|---|---|---|---|
| F1 | **P0** | Hindi | No Devanagari font is bundled; Hindi text depends on the device having one | §3.1 |
| F2 | **P0** | Contrast | 4 token pairs under 4.5:1, one at 1.36:1 | §3.2 |
| F3 | **P0** | Mobile | `#/materials` scrolls sideways (411 px on 390) and clips a filter label | §3.5 |
| F4 | **P1** | Structure | No `h1` on any audited page; levels skip | §3.3 |
| F5 | **P1** | Performance | CLS 0.216 on desktop, caused by late footer + route mount | §3.4 |
| F6 | **P1** | Performance | 3.2 MB single chunk / 838 KB gzip; no route splitting | §3.9 |
| F7 | **P1** | Touch | Header cluster 26–36 px tall; 47 heat-map cells at 41 px; folio tabs 36 px | §3.6 |
| F8 | **P1** | A11y | Scrollable tables (`tablewrap`, `table`) not keyboard-focusable on 3 routes | §3.7 |
| F9 | **P1** | Typography | 32 distinct font sizes on Home; labels at 11.2–12.5 px; prose measure up to 173 characters | §3.10 |
| F10 | **P1** | Content | `materials` promises 54 chapters and holds 0; empty state has no action | §3.12 |
| F11 | **P1** | Hindi | 15 routes are English-only; one of them (`#/tlm`) is a primary nav item | §3.13 |
| F12 | **P2** | Metadata | `#/progress` title is `Accounting Universe · Accounting Universe`; Home title has no descriptor | §3.8 |
| F13 | **P2** | Icons | `☰` and `📤` used as structural icons | §3.14 |
| F14 | **P2** | Craft | Template chrome inventory: 33 middle dots on progress, 24 arrow-suffixed links on materials, 20 all-caps labels on notes, mono on 296 nodes on teacher | §4.3 |

---

## 3. Detailed findings

### 3.1 F1 — Hindi is unreadable when the device has no Devanagari font (P0)

The app self-hosts six latin `.woff2` files (Instrument Serif/Sans, JetBrains Mono) and declares

```css
--font: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Devanagari', sans-serif;
```

`'Noto Sans Devanagari'` is only a **name** — no file ships, and there is no `unicode-range` declaration. On any device where that family is absent, every Hindi glyph is a missing-glyph box.

**Evidence** (headless Chromium, `docs/ux-audit/hindi-tofu-1280.png`): with `lang="hi"` set, the nav reads `□□□□□`, the hero headline `□□□□ □□□□`, the buttons `□□□□□□`, and the language toggle itself `□□□□□□ (□□□□□)`. Measured in the same session: the six bundled faces cover Latin only; the toggle's own label is unreadable, so a Hindi user cannot even switch back by reading it.

This is not a hypothetical: Linux desktops, many cheap Android Go builds, some in-app browsers (WhatsApp/Instagram webviews) and any **offline** PWA install without a cached system font land here.

**Fix** (~90 KB, one file, no dependency):

```css
@font-face {
  font-family: 'Noto Sans Devanagari';
  src: url('./fonts/NotoSansDevanagari-Regular.woff2') format('woff2');
  font-weight: 400 700;
  font-display: swap;
  unicode-range: U+0900-097F, U+1CD0-1CFF, U+A830-A839;
}
```

Put it in `--font` and `--font-display` **before** `system-ui`, add it to the precache list, and add a test that renders `हिन्दी` in the toggle and asserts `document.fonts.check('16px "Noto Sans Devanagari"')` **and** a non-blank glyph box.

*Acceptance:* with all system Devanagari fonts disabled, every Hindi page reads correctly; the toggle is legible in both languages.

### 3.2 F2 — Four contrast pairs below 4.5:1 (P0)

| Pair | Ratio | Where | Cause | Fix |
|---|---|---|---|---|
| `.bi-alt[lang="hi"]` `#475569` on `#1e3a8a` | **1.36** | `#/desk`, `#/check` primary buttons (light **and** dark) | `.bi-alt { color: var(--muted) }` is applied inside a filled brand button | `.primary .bi-alt, .button .bi-alt { color: inherit; opacity: .82 }` |
| `.cas .primary.unavailable` `#fff` on `#7889b9` | **3.45** | `#/cas` | disabled state only desaturates | raise the tint to `#5b6ea8` or darken the label to `#f1f5f9` + `opacity: .9` |
| dark `.topic-no` `#237a71` on `#1b2427` | **3.08** | `#/study`, `#/materials` topic numbers | teal token reused as text on near-black | use `--accent-ink` for numerals in dark: `#5eead4` |
| dark `.run-next` `#c4c5c6` on `#1f625b` | **4.10** | `#/run` next-step label | muted ink on a green fill | lighten to `#e7f6f3` |

Only 3–10 nodes per profile, but two of them are Hindi text inside the most prominent button on the page — exactly the audience B1 is about.

*Acceptance:* `axe` `color-contrast` returns zero nodes on all 37 routes in both themes and on phone.

### 3.3 F4 — No `h1`, and levels skip (P1)

All 37 audited pages expose **zero `<h1>`**. Page titles are `h2`; the only two `h1` factories in the codebase are `pages/simulators.ts` and `sim-labs/shell.ts`, neither of which is in the audited route set. Heading order on Home: `H2 → H4 → H5 → H3 → H4`.

Impact: screen-reader users who navigate by heading get no page title; "jump to level 1" finds nothing; Google sees the same.

**Fix:** one `h1` per route, rendered by the shell from the route label, with each section's existing `h2` untouched. Cheapest version: in `main.ts`, prepend

```ts
h('h1', { class: 'visually-hidden' }, routeLabel(r.id))
```

if the visual design cannot carry a visible H1 on every page — then promote Home's hero line and each page's existing title element to `h1` in a second pass.

*Acceptance:* every route has exactly one `h1`; no skipped levels in the top three headings.

### 3.4 F5 — CLS 0.216, caused by late mount (P1)

Median across 37 routes: **0.216 (light)** / **0.221 (dark)**; phone = 0.000 because the mobile layout reserves height differently. Sources, Home:

```
0.1966  FOOTER.app-footer@712 (→ final y)
0.0137  P.foot-note
0.0095  SPAN.hud-wrap
```

The footer is built and appended during `boot()` before the route paints, so it sits at y≈712 for a frame and is then pushed to its real position. On `#/progress` the same footer accounts for 0.184 of 0.225.

**Fix (pick one, both are small):**
1. Mount the footer **after** `render()` resolves, and give `main` a `min-height: calc(100svh - var(--head-h))` so the footer's initial position is already near-final; or
2. `contain: layout` on `footer.app-footer` plus a reserved `min-height` equal to the tallest footer variant (the shell has no header-height token — set one, `--head-h`, while doing this).

*Acceptance:* field CLS < 0.05 on Home, `#/class/XI`, `#/progress`; Lighthouse "layout shift" audit clean.

### 3.5 F3 — `#/materials` breaks at 390 px (P0)

```
documentElement.scrollWidth 411  vs  clientWidth 390   (21 px overflow)
overflowing:  button "Lesson plan"  right=489  width=101
              code "incoming/XI.2.depreciation/PPT/slm-and-w…"  width=337
```

The "All kinds" filter is a segmented row that does not wrap or scroll inside its own container, so its last option is clipped at the screen edge (`docs/ux-audit/materials-390.png`), and a monospace path has no break opportunity.

**Fix:** the filter is `div.modes` (`pages/materials.ts`), a `chip()` row that does not wrap. Make it `overflow-x: auto; scrollbar-width: none;` with `flex: 0 0 auto` on each chip, and give a phone breakpoint where `Lesson plan` is reachable (or shorten it to `Plan`). Add `.materials code, .path { overflow-wrap: anywhere; }` for the incoming path. Then add a "no page scrolls sideways at 320 px" assertion to the responsive e2e.

### 3.6 F7 — Touch targets under 44 px (P1)

Measured **standalone** controls (inline prose links excluded):

| Page (390 px) | Controls | ≥ 44 px | Notable offenders |
|---|---|---|---|
| home | 33 | 22 | `a.brand` 358×26, `a.hud` 68×27, `button.display-btn` 33×36, `button.lang` 123×36, 3 × hero folio tabs 36 px |
| progress | 72 | 20 | **47 × `a.mcell` (heat map) at 41×41** |
| paper | 12 | 7 | same header cluster |
| class / labs / tlm / practice | 15–107 | ~93 % | header cluster only |

The header cluster is the recurring offender: brand link 26 px tall, XP HUD 27 px, display button 33×36. On a phone these are the only global controls.

**Fix:** give `.brand`, `.hud`, `.display-btn`, `.lang`, `.menu` a `min-height: 44px` with the visual box unchanged (`padding-block` + `display:inline-flex; align-items:center`), and bump heat-map cells to 44×44 at ≤ 480 px (they are a calendar, so 44 px still fits 7 columns at 390).

*Acceptance:* zero standalone controls below 44×44 on the eight phone routes above.

### 3.7 F8 — Scrollable tables are keyboard dead ends (P1)

axe `scrollable-region-focusable` (WCAG 2.1.1 Keyboard):

- `#/desk` → `article > .tablewrap`
- `#/countdown` → `table`
- `#/adjust` → `.adjust-out > .tablewrap`

A keyboard-only user cannot scroll those tables, so right-hand columns (Cr amounts, dates) are unreachable.

**Fix:** `tabindex="0"` + `role="region"` + `aria-label` on each scroll wrapper (desk, adjust), and wrap the countdown table the same way. One helper: `scrollableTable(label, table)`.

### 3.8 F12 — Route metadata (P2)

| Route | `<title>` | Problem |
|---|---|---|
| `#/progress` | `Accounting Universe · Accounting Universe` | duplicated brand |
| `#/` | `Accounting Universe` | no descriptor (all other routes have one) |

Fix: a `title` field per route, default `Accounting Universe — learn CBSE Accountancy by doing it`.

### 3.9 F6 — First visit is heavy (P1)

```
dist/assets/index-*.js        3,216,459 B   838 KB gzip   ← one chunk
dist/assets/index-*.css         162,519 B    31 KB gzip
fonts (6 woff2)                 185 KB
navigation timing (local)   DCL 187–198 ms · load 206–222 ms · FCP 220–376 ms
DOM nodes                   home 896 · class 491 · teacher 1,031
```

838 KB gzip of JavaScript before a single answer is possible. The service worker makes the **second** visit fast (18 files precached), which is why this has not been felt in local testing. On a 3G classroom connection (~1.5 Mbps, 150 ms RTT) that is roughly 5–6 s of download plus parse on a low-end phone.

**Fix, in order of return:**
1. Dynamic-import every page factory above the fold (the pattern already exists for `balanceScale-*.js`): Home, Class map, Practice, and the 30 game pages should not all be in the first chunk.
2. Subset the three text faces to `latin` + the punctuation the UI uses (`₹ · — →`) — the four Instrument files are ~110 KB for what amounts to two weights.
3. Defer JetBrains Mono (`font-display: optional`) — it is decoration-heavy on first paint (296 nodes on teacher).

*Acceptance:* first chunk < 300 KB gzip; Home interactive < 2.5 s on throttled 3G (Lighthouse mobile).

### 3.10 F9 — The type scale is not a scale (P1)

| Page | Distinct font sizes | Sample of the sub-13 px set |
|---|---|---|
| home | **32** | 11.2, 11.52, 11.84, 12.48, 13.12 px |
| progress | 18 | 11.52, 12.48 |
| class | 14 | 11.84, 12, 13.6 |
| notes | 14 | 11.52, 12, 13.33 |

`ui-ux-pro-max` rule *Font Size Scale* prescribes a modular scale (12/14/16/18/24/32). Home uses 32 steps, five of them between 11.2 and 13.1 px — that is what makes the page feel busy even though the layout is calm: nothing is obviously "the" small size, so every label competes.

Prose measure also runs long: paragraphs on `#/progress`, `#/ledger`, `#/teacher` render at **148–173 characters** (1166 px wide at 13.6 px), against the < 80-character guideline that `--lead` already follows on the hero.

**Fix:** collapse to a 6-step scale — `--fs-1: 12px, --fs-2: 14px, --fs-3: 16px, --fs-4: 18px, --fs-5: 24px, --fs-6: 32px` — and map the 32 current values onto the nearest step in one pass. Cap body copy at `max-width: 72ch` (the `.lead` rule is the model).

### 3.11 F1/F11 — The Hindi map (P1)

Visible text runs after switching to Hindi (Devanagari vs Latin, bilingual parentheses excluded):

| Route | Hindi | English | Reading |
|---|---|---|---|
| `#/study/XI` | 83 | 0 | 100 % translated |
| `#/practice` | 19 | 4 | 83 % |
| `#/progress` | 108 | 35 | 76 % — badge names stay English ("Apprentice", "First Entry") |
| `#/` | 55 | 40 | 58 % — the hero ledger artefact is intentionally English |
| `#/class/XI` | 79 | 90 | 47 % — **chapter names** stay English ("Accounting Process") |
| `#/tlm` | 1 | 21 | 5 % — English-only |
| `#/ledger` | 1 | 39 | 3 % — English-only |
| `#/materials` | 1 | 134 | 1 % — English-only |

`HINDI_PAGES` (22 ids) is honest: the other 15 show the "this page is in English" notice. But `#/tlm` — **Classroom TLM is one of six primary nav items** — is one of them. A teacher who switches to Hindi and taps the fifth nav item gets an English page.

Recommendation (product, not code): either translate the TLM kit headers (they are the teacher's first screen and mostly short strings), or label the nav item in Hindi as `कक्षा सामग्री (English)` so the visitor knows before tapping.

### 3.12 F10 — Empty states that promise (P1)

`#/materials` reports `0 published items across 0 of 54 chapters` and then renders 54 rows each saying `no material yet`. The only actions on the page are filters and "Open the study notes for this chapter". `ui-ux-pro-max` *Empty States*: "show helpful message and action", never a blank promise.

**Fix:** when `published === 0`, replace the 54-row list with one panel: what this page will hold, the exact drop path (`incoming/<chapter>/<kind>/`), and two real actions (open `#/notes`, open the authoring guide). Keep the list for when items exist.

### 3.13 F13 — Text glyphs and emoji used as icons (P2)

`☰ Menu` (all profiles) and `📤 Send to…` (`#/progress`) are characters, not vector icons. They render differently per platform (and `📤` is colourful in a monochrome header). Replace with the project's existing `icon()` set (`menu`, `share`).

### 3.14 What is genuinely good (keep this)

- **Focus**: 14/14 tab stops per page show a visible ring, including on the brand link and the language toggle.
- **Skip link** exists and is the first tab stop.
- **Deep links**: every game, lab and paper is addressable (`#/paper/XII/I/<seed>`, `#/tlm/<topic>-s<seed>-play`), back/forward behave.
- **Navigation**: six items, one wording per action, quick-nav on Home, breadcrumbs on Materials, "More" row in the footer.
- **Hindi honesty**: a language toggle that says `(draft)`, a page-level notice when a page has no Hindi, `lang` attributes on mixed-language spans.
- **Reduced motion**: `prefers-reduced-motion` stops the cash-flow coins, the cycle and the glow animations (verified in `e2e/web-app-home.cjs`).
- **Projector mode**: a real alternate presentation (paper background, larger text) rather than a dark-mode clone.
- **Offline**: service worker, IndexedDB, "works without internet" is true on the second visit.

---

## 4. Design critique (frontend-design lens)

### 4.1 What this product's world actually is

CBSE Accountancy, Classes XI–XII, Hindi and English medium, teachers and students, exam-bound. The materials of that world are **ledger paper, ruled lines, folio numbers, Dr/Cr columns, vouchers, the ₹ mark** — not dashboards, not "learning platforms". The current design already knows this: the hero is a *document* (a folio card with L.F., particulars, Dr and Cr), the palette is ink-navy on cream, the display face is a serif, the cash-flow band is a bank account with pipes, and the accounting cycle is a ring of steps. That is a real point of view, and it is the reason the site does not look generated.

### 4.2 The design-system database says Claymorphism; ignore it

Query: `"accounting education learning platform CBSE students" --design-system` returned:

> Style: **Claymorphism** — "soft 3D, chunky, playful, toy-like, bubbly"; Typography: **Baloo 2 / Comic Neue**; Accent `#EA580C`; "avoid dark modes + complex jargon".

That is a **verified but wrong fit**: the row is matched on "education", and its audience is children. Ours is 16–18, two weeks from a board exam, and the same UI must survive a projector in a classroom and a 390 px phone. Adopting it would (a) throw away the ledger identity that is the product's best asset, (b) contradict projector mode, (c) trade a measured 4.5:1 palette for an unmeasured one. The guidance is recorded here as **rejected with reason**, not silently dropped.

What *is* worth taking from the same query is structural, not stylistic: "one key message per card", "clear feature hierarchy", "CTA repetition after features".

### 4.3 The template chrome inventory

`frontend-design` lists five tells of generated pages; the build trips four of them, with counts:

| Tell | Where | Count |
|---|---|---|
| Middle-dot meta strings (`A · B`) | `#/progress` 33, `#/notes` 39, `#/labs` 12, `#/class/XI` 7 | ~91 |
| `→` appended to link text | `#/materials` 24, `#/class/XI` 10, `#/` 4 | 38 |
| ALL-CAPS eyebrow above a heading | `#/notes` 20, `#/` 7 (`CBSE 055 · CLASS XI · FOLIO XI-01`) | 27 |
| Monospace for small data labels | `#/teacher` 296, `#/class/XI` 43, `#/` 27 | 366 |

Individually each is defensible — the folio artefact *should* be monospaced, a ledger *does* use abbreviations. Collectively they are the house style of every AI-generated dashboard, and they flatten the hierarchy: when 296 nodes on the teacher page are mono, mono no longer means "this is a figure".

**Recommendation — spend the boldness in one place.** Keep the folio artefact (hero card, bank, cash-flow band) as the one memorable thing and make the *chrome* quiet:

1. **Mono = figures, codes, amounts only.** Never for eyebrows, never for navigation, never for section labels. That alone removes ~300 nodes of noise on `#/teacher` and ~40 on `#/class`.
2. **One eyebrow style, sentence case.** Drop the uppercase + letter-spacing treatment; the serif already carries hierarchy.
3. **Drop `→` from buttons.** Keep it for "next" affordances inside a flow (practice, TLM stage) where it means "continue", not "this is a link".
4. **Middle dots only where they separate two facts the reader needs at once** ("Dr = Cr ✓", "0 of 24 topics"). Not in every subtitle.

### 4.4 Type and colour, concretely

- **Type**: Instrument Serif (display) + Instrument Sans (text) + JetBrains Mono is a good, ungeneric pairing — keep it. The problem is not the families, it is **32 sizes on one page** (F9). Collapse to six steps, then set the rules: body 16 px / 1.6, prose ≤ 72 characters, labels ≥ 12 px.
- **Colour**: the palette is disciplined (`--eyebrow #1e40af`, ink navy, cream paper, amber rule, teal accent) and measures well on light. Dark mode is where it leaks: teal-as-text (`#237a71`) and muted-ink-on-green (`#c4c5c6`) are the two failures in F2. Add semantic pairs `--accent-ink` / `--on-accent-muted` and use them in dark, rather than reusing fills as text colours.
- **Motion**: already restrained (one orchestrated coin flow, one cycle rotation), and stopped by reduced motion. No change recommended beyond removing the per-card glow stagger on the cash-flow art, which draws attention to nothing.

---

## 5. Roadmap

### P0 — this week (before the next exam-season release)

| Task | Files | Done when |
|---|---|---|
| Bundle Noto Sans Devanagari + `unicode-range` + precache | `styles.css`, `apps/web/src/fonts/`, `vite.config.ts` | Hindi legible with system fonts disabled; test added |
| Fix the four contrast pairs | `styles.css` (`.bi-alt` in buttons, `.cas .primary.unavailable`, dark `.topic-no`, dark `.run-next`) | axe `color-contrast` = 0 nodes, 37 routes × 2 themes |
| `#/materials` phone overflow + clipped filter | `styles.css` (`.materials-kinds`, `code`) | `scrollWidth === clientWidth` at 320/360/390 |
| **Verify** the above with the harness (Appendix B) | — | three green runs recorded in the PR |

### P1 — next sprint

1. **`h1` per route** + heading-order test (F4).
2. **CLS**: footer after render + `main` min-height (F5) → field CLS < 0.05.
3. **Touch**: 44 px header cluster, heat-map cells (F7).
4. **Keyboard**: `tabindex=0` + `role=region` on the three scroll wrappers (F8).
5. **Payload**: route-level dynamic imports, font subsetting (F6) → first chunk < 300 KB gzip.
6. **Type scale**: 32 → 6 steps, prose ≤ 72ch (F9).
7. **Materials empty state**: one honest panel with two actions (F10).
8. **Hindi product decision** for `#/tlm` (translate headers or label the nav item) (F11).

### P2 — next month

Route titles (F12) · icon set instead of `☰`/`📤` (F13) · chrome cleanup per §4.3 (F14) · `#/chapter` bilingual eyebrows: decide whether Hindi-in-parentheses belongs in English mode at all.

---

## 6. What this audit did *not* do

- No screen-reader pass with NVDA/VoiceOver (axe + DOM inspection only).
- No real-device testing: Chromium 141 headless at DPR 2. The Devanagari tofu in §3.1 is *evidence that the fallback is missing*, not a claim that every real device shows boxes — it means **some** do, and the fix removes the dependency.
- No load test beyond first-paint timings; no throttled network profile was run (the 3G estimate in F6 is arithmetic, marked as such).
- Accounting correctness is out of scope — see `docs/ACCOUNTING_VALIDATION_REPORT.md`.

---

## Appendix A — per-route metrics

Desktop 1280 light, reduced motion, `data-app="ready"` + 220 ms:

| Route | Controls | < 44 px | < 24 px | Page height | CLS | axe nodes |
|---|---|---|---|---|---|---|
| home | 48 | 14 | 3 | 2023 | 0.216 | 0 |
| class/XI | 114 | 87 | 3 | 4740 | 0.216 | 0 |
| study/XI | 45 | 31 | 4 | 2287 | 0.216 | 0 |
| chapter | 28 | 7 | 2 | 1246 | 0.216 | 0 |
| labs | 45 | 8 | 3 | 3361 | 0.216 | 0 |
| sims | 32 | 6 | 2 | 2910 | 0.216 | 0 |
| ledger | 37 | 10 | 4 | 3024 | 0.216 | 0 |
| practice | 28 | 8 | 4 | 1154 | 0.216 | 0 |
| progress | 82 | 54 | 3 | 5743 | 0.216 | 0 |
| teacher | 320 | 303 | 297¹ | 1994 | 0.216 | 0 |
| tlm | 23 | 8 | 4 | 998 | 0.216 | 0 |
| notes | 50 | 7 | 3 | 2675 | 0.216 | 0 |
| materials | 57 | 32 | 28 | 3748 | 0.216 | 0 |
| paper | 22 | 10 | 5 | 1347 | 0.216 | 0 |
| crisis | 20 | 6 | 2 | 1670 | 0.216 | 0 |
| detective | 23 | 7 | 3 | 1267 | 0.216 | 0 |
| desk | 36 | 11 | 7 | 1991 | 0.216 | 1 (contrast) |
| run | 21 | 6 | 2 | 1110 | 0.216 | 0 |
| escape | 20 | 6 | 2 | 1532 | 0.216 | 0 |
| arc | 23 | 6 | 2 | 1342 | 0.216 | 0 |
| league | 22 | 6 | 2 | 1181 | 0.216 | 0 |
| check | 36 | 7 | 2 | 1694 | 0.216 | 1 (contrast) |
| business | 20 | 6 | 2 | 955 | 0.216 | 0 |
| countdown | 22 | 7 | 3 | 1381 | 0.216 | 0 |
| erp | 21 | 6 | 2 | 1029 | 0.216 | 0 |
| rescue | 30 | 6 | 2 | 1251 | 0.216 | 0 |
| weak | 21 | 7 | 3 | 900 | 0.216 | 0 |
| adjust | 54 | 8 | 4 | 2747 | 0.216 | 0 |
| voucher | 19 | 6 | 2 | 900 | 0.216 | 0 |
| boss | 20 | 6 | 2 | 900 | 0.216 | 0 |
| about | 17 | 6 | 2 | 1835 | 0.216 | 0 |
| tutor | 28 | 6 | 2 | 2310 | 0.216 | 0 |
| project | 28 | 12 | 7 | 1783 | 0.216 | 0 |
| cas | 39 | 6 | 2 | 3664 | 0.216 | 1 (contrast) |
| build | 47 | 10 | 2 | 1635 | 0.216 | 0 |
| cards | 26 | 6 | 2 | 1395 | 0.216 | 0 |
| trainer | 20 | 6 | 2 | 1025 | 0.216 | 0 |

¹ The teacher page's 297 "tiny" boxes are 19×19 checkboxes **inside** labelled rows of 1129×33 px — the real hit area is the label, but 33 px is still under 44. Counted as a touch finding, not a semantic one.

Phone 390: only `materials` overflows (21 px); `teacher` 306/315, `progress` 57/77, `materials` 35/52 under 44 px; every other route ≥ 90 %.

## Appendix B — reproduction

```bash
npm ci && npm run build
npm i -g http-server               # only for e2e/web-app-design.cjs
node e2e/web-app-home.cjs          # 57 checks incl. cash-flow geometry
node e2e/web-app-design.cjs        # 31 checks incl. page heights
node e2e/web-app-lang.cjs          # 107 checks incl. Hindi draft banner
```

The audit harness used here (Playwright + `axe-core` from `node_modules`, 37 routes × 3 profiles, JSON output) is disposable; the numbers above are reproducible with the same three inputs: the built app on `vite preview`, `axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } })`, and a `PerformanceObserver` on `layout-shift` with `buffered: true`.

Evidence images: `docs/ux-audit/home-1280.png`, `docs/ux-audit/hindi-tofu-1280.png`, `docs/ux-audit/materials-390.png`.

---

## 7. What has been fixed since (Nov 2026, branch `arena/f2ef5d6b-accounting-universe`)

Every P0 and P1 finding below was re-measured after the change, with the same instruments described in §0. Figures are the measured ones, not estimates.

| Finding | What changed | Measured after |
|---|---|---|
| **F1 Hindi renders as tofu** (P0) | Noto Sans Devanagari (variable, 120 KB, OFL text in `apps/web/public/licenses/`) bundled with `unicode-range`; the font stack no longer depends on the device | Devanagari renders with system fonts disabled; `test/typography.test.ts` checks the face, the range, the file on disk and the licence |
| **F2 contrast** (P0) | Four colour pairs darkened (`--muted` on `--surface`, chips, `note.warn`, the hero eyebrow) | axe `color-contrast`: **0 nodes** on 37 routes × light + dark |
| **F3 `#/materials` overflows on a phone** (P0) | Long catalogue codes wrap (`overflow-wrap: anywhere`), the filter row scrolls in its own box | `scrollWidth === clientWidth` at 320 / 360 / 390 px |
| **F4 heading outline** (P1) | `headings.ts`: the first `h2` becomes the route's `h1` in place (same type treatment, nothing moves), gaps are closed, every route gets a real `document.title` | 37 routes: exactly one `h1`, `contiguous = true`, sensible titles (`My progress · Accounting Universe`) |
| **F5 layout shift** (P1) | Footer no longer sits at y≈712 before the route paints (`main { min-height: 100svh }`); the two above-the-fold faces are preloaded from the emitted bundle (`preloadAboveFoldFonts` in `vite.config.ts`) | CLS: home 0.003, class 0.008, progress 0.002, labs 0.020, paper 0.002 (was 0.216) |
| **F7 touch targets** (P1) | Header cluster, `a.mcell` (both grids), the display/language/menu buttons and the hero controls are ≥ 44×44 on a phone, without changing how they look | Home 33 controls → 2 under 44 px, both inline prose links (WCAG 2.5.8 inline exception); progress 72 → 2 |
| **F8 keyboard scroll regions** (P1) | `scroll-regions.ts` gives every element that actually scrolls sideways a focus stop, `role="region"` and a name — at the shell, so pages that redraw are covered too | axe `scrollable-region-focusable`: 0 on desk / adjust / countdown / progress / study / teacher at 390 px |
| **F9 type scale** (P1) | 48 font sizes snapped to 11 (12→64 px); nothing under 12 px | `test/typography.test.ts` |
| **F10 payload** (P1) | Pages load through `import()` (`pageFor()` in `main.ts`); the curriculum content library is its own chunk (`sideEffects: false`); the skill index no longer drags the question bank (`skills.ts`, guarded by `test/skills.test.ts`) | Home: **720 KB → 293 KB** JS+CSS gzip; entry chunk 198 KB; `#/practice` (needs the bank) 519 KB; fonts separate (Instrument 55 KB, Devanagari 120 KB only when Devanagari text renders) |
| **F11 Hindi coverage** (P1) | The primary nav item is honest in Hindi (`कक्षा शिक्षण सामग्री (English)`) and `#/tlm` shows a page-specific note instead of the generic one; the decision is to translate the kit headers next, not to half-translate them now | Nav + note verified in Hindi mode |
| **F12 prose measure** (P1) | Paragraphs and list items stop at 72ch wherever they sit | Widest prose line on study / teacher / materials / labs: ≤ 72ch at every width; no overflow at 320 px |
| **Materials empty state** (P1) | When nothing is published the page says so once, at the top — what exists (the written notes), what does not (every file), and the two things a visitor can do | `#/materials` with 0 published items: one panel, 54 honest chapter rows below |
| **Icon set** (P1) | `☰` (a glyph the system font is missing) and `📤` replaced with the app's own stroke icons | Rendered as SVG, `aria-hidden`, label carries the meaning |

Tests: `apps/web` 117 passed, `packages/curriculum` 3269 passed (new: `test/skills.test.ts`), `npm run build` green, `npm run lint` and `npm run format:check` clean.

## 8. P2 — the chrome pass (Nov 2026)

§4.3 named four tells of a generated page. Every one was counted again on the same build, before and after the change, with the same instrument (`getComputedStyle` + `getBoundingClientRect` over the visible nodes of `main`, desktop 1280 light).

| Tell | Route | Before | After |
|---|---|---|---|
| Middle dots | `#/teacher` | 162 | **0** — the Bloom band is its own muted label instead of `… · Bloom: Apply` |
| | `#/notes` | 39 | 20 — the card meta said "Notes · 4 pages" on a page called Notes; it says "4 pages" |
| | `#/progress` | 35 | 33 (the remaining ones separate two facts: "0 day streak · best 0") |
| | `#/labs` | 12 | 6 (the lab pill no longer repeats the class the page is filtered to) |
| `→` on a link | `#/materials` | 24 | **0** |
| | `#/class/XI` | 15 | 5 — all five are the lab title "Journal → Ledger → Trial Balance", a flow, not a button |
| | `#/` | 2 | 1 — the hero's "Start here: Journal → Ledger → Trial Balance" |
| Mono | `#/teacher` | 296 | **0** |
| | `#/class/XI` | 43 | 18 (figures: "0 / 4 missions") |
| | `#/` | 34 | 34 — the folio artefact and the ledger figure columns, which is the one place mono means something |
| ALL-CAPS | `#/notes` | 20 | 1 — subject codes now read "Accountancy · XI" instead of "ACT · XI" |

What changed, in the order §4.3 recommends:

1. **Mono means a figure, an amount or a number.** `.cid` (a clause id, said aloud as words) and `.eyebrow` are no longer monospaced. The folio artefact keeps its monospaced kicker — explicitly, in CSS, and now asserted by a test.
2. **One eyebrow style, sentence case.** `.eyebrow` is the text face at 13 px with no uppercase and no 0.07em tracking, in both languages (Hindi mode used to have a second treatment; there is now one).
3. **`→` means "continue", not "this is a link".** Dropped from `materials`, `class`, `labs`, the note and study cross-links, `notes`, and the hero workbench link. Kept inside practice, the daily run, boss, rescue, the TLM stage, and the two level ladders ("Understand → Observe → …"), where it describes a sequence.
4. **Middle dots where two facts meet.** Section headings lost theirs (`Mastery map, Class XI`), per-row tails lost theirs (teacher), and a meta line that repeated its own page name lost one.

### `#/chapter` bilingual eyebrows — the decision

The open question in the roadmap was whether Hindi-in-parentheses belongs in English mode at all. **It does, but only where a term is being taught.** The chapter studio keeps its pairs on the chapter title, the "new idea" line and the mind-map words, because that page exists to move a Hindi-medium student between the two vocabularies. It no longer pairs on navigation chrome — the tab labels and the page eyebrow now speak one language. A tab is a place to go, not a word to learn.

### Two defects found while measuring

- `a.btn.primary` ("Make a worksheet", teacher page) rendered white ink on the white surface: `a.btn` reset the background after `.primary` had set the colour. It is now the brand fill again, in both themes, and axe passes.
- The desktop header showed an empty menu button: the 44 px rule forced `display: inline-flex` on `.menu`, which is meant to be hidden above 900 px.

New guard: `apps/web/test/chrome.test.ts` (5 tests) holds the eyebrow treatment, the mono rule, the folio exception and the arrow allowlist, so the next pass cannot quietly reintroduce them.

Tests after this pass: `apps/web` **127 passed** (19 files), `packages/curriculum` **3269 passed**, `npm run build` green, axe + phone overflow clean on 37 routes.
