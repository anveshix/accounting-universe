# Design critique, December 2026

Scope: Home, Class XI, Labs index, a lab (Bank Reconciliation), Practice, Daily run, Accounts office (`#/erp`), Progress. Each screen at 1280 × 900 and 390 × 844, in English and Hindi (32 screenshots), plus a scripted measure of each page (height, font sizes, background colours, icons, small targets). Stage: working product, polish pass. Fixes are taken one slice at a time (section 8).

## 1. Overall impression

The base is sound: one navy-and-gold palette, a real accounting demo in the hero, Learn / Worked example / Try tabs, and consistent cards. The poor impression comes from **too much stacked in one column and too many voices**, not from bad colours. Home is a 4,547 px page on desktop (8,994 px on a phone) with 12 sections, 4 of which ask the student to "do today's thing". Grids leave orphan gaps, lab pages leave 40 % of the screen empty, and Home uses 30 different font sizes.

## 2. Measurements

| Page | Height desktop / phone (px) | Font sizes in `main` | Icons in `main` | Targets < 32 px |
|---|---|---|---|---|
| Home | 4547 / 8994 | **30** | 23 | 6 |
| Class XI | 4214 / 7485 | 14 | 10 | **83** |
| Labs | 3124 / 6203 | 14 | 24 | 4 |
| Lab (BRS) | 1441 / 1885 | 9 | **0** | 4 |
| Practice | 1050 / 1479 | 9 | 2 | 5 |
| Daily run | 1068 / 1375 | 10 | **0** | 3 |
| Accounts office | 987 / 1443 | 7 | 2 | 3 |
| Progress | 5329 / 8181 | 18 | 19 | **51** |

## 3. Usability

| # | Finding | Severity | Recommendation |
|---|---|---|---|
| U1 | Home has four competing "today" panels (Ledger run, Mystery voucher, Today/review, Today's quests) before any learning content. The student cannot tell which one to do first. | 🔴 Critical | One **Today hub**: a single card with the next action as the main button, and voucher, review count and quests as three compact tiles beside it. |
| U2 | Home shows the same labs twice ("Interactive Accounting Workbenches" and "Popular for Class XI"), then simulators, the detective, the teacher panel and coverage. That is 12 sections in one column. | 🔴 Critical | Keep one lab strip (6 items plus "All labs"). Move coverage to the Class page and the teacher panel to the footer area. Target: Home under 2,500 px on desktop. |
| U3 | The Accounts office, the newest and most "real-world" feature, appears only as a small grey chip inside the Error Detective card. | 🟡 Moderate | Give it its own tile in the Home "Explore" row, with an icon. |
| U4 | On phones the Accounts office shows the long menu cards before the work area. The student scrolls past setup to reach vouchers. | 🟡 Moderate | Once a company exists, collapse the menu into a horizontal tab strip and show the work area first. |
| U5 | The Labs index flagship row scrolls sideways and its last card is cut off at the edge. The "Lab A · Class XI" meta wraps onto two lines. | 🟡 Moderate | Use a wrapping grid (`auto-fill, minmax(260px,1fr)`), and shorten the meta to "Lab A". |
| U6 | In the Daily run, the disabled "Next step" button is a pale blue that reads as broken, not as "answer first". | 🟢 Minor | Use the existing `unavailable` style and show the reason (`data-why`) under it. |

## 4. Visual hierarchy

- **What draws the eye first:** on Home, the hero headline and the gold "Start here" button, which is correct. Below the fold, every section has the same weight (white card, thin border, coloured top line), so nothing leads.
- **Reading flow:** a single long column. Desktop width is used only in the hero and in the 4-column grids.
- **Emphasis:** the important daily action has the same weight as secondary panels. Section headings are 18–20 px bold sans with no icon or label, so they are hard to scan.
- **Wasted space (the "every space used" request):**
  - Lab pages hold the text in a ~770 px column and leave the right 40 % empty.
  - 4-column grids end in orphans: 7 workbenches leave 1 empty slot, and 6 "Popular" items leave 2.
  - The Progress quest board stretches 10 px progress bars across 1,100 px.

## 5. Consistency

| Element | Issue | Recommendation |
|---|---|---|
| Type | 30 font sizes on Home. Three type voices are mixed (serif display, sans, uppercase monospace for labels, meta and even buttons such as "Open Full Workbench"). | A 6-step type scale as tokens (12/14/16/20/28/40). Monospace only for figures, folio numbers and ledger tables. |
| Icons | Lab cards reuse the same "document" icon for different labs. The Lab, Practice and Run pages have none. | One outline icon per unit or topic family (ledger, scale, bank, depreciation, partnership, company, analysis), reused in cards, headings and nav. |
| Card tops | Card top lines use brown, navy and gold borders without a rule. | Colour means class or unit: XI = one accent, XII = another. Status uses green, amber and red only. |
| Buttons | Primary buttons appear as navy, gold, outline navy and dark navy pills on the same screen. | One primary style (navy), one highlight (gold, at most one per screen), one secondary (outline). |
| Hindi draft notice | Shown as plain text flush to the screen edge between the header and the nav, half Hindi and half English. | Style it as a slim dismissible strip inside the page width, with the Hindi line first and the English line in small type. |

## 6. Accessibility

- **Colour contrast:** axe passes on every suite. The disabled run button and small grey meta text (e.g. "+10 XP each") are near the limit; recheck when restyling.
- **Touch targets:** 83 targets on Class XI and 51 on Progress are under 32 px. These are the topic pills and links. Aim for 44 px on phones.
- **Text readability:** body text at 16–17 px with good line height. In Hindi, the nav is 13 px. Devanagari needs about 1 px more than Latin script, and the Hindi "Start here" button breaks over three lines on phones.
- **Language:** English text inside Hindi pages is correctly marked `lang="en"`. Untranslated questions in the run are flagged with a notice. Keep both.

## 7. What works well

- The hero demo is a real ledger with Dr = Cr verification and a balance scale. It shows the product instead of describing it.
- The navy and gold palette, the serif display face and the ledger tables feel like accounting, not a generic template.
- The Learn → Worked example → Try tabs and the "Stuck? Review the … lab" links give every page a clear next step.
- State is visible: machines expose `data-state`, refusals give a reason, and progress is honest ("0 are not built yet").

## 8. Slice plan (one commit each, with browser tests and before/after screenshots)

| Slice | What | Fixes | Done |
|---|---|---|---|
| D1 | **Home**: Today hub, a single lab strip, an Explore row with icon tiles (Accounts office, Simulators, Detective, Escape, Business, Teacher), coverage moved out, orphan-free grids. Target under 2,500 px on desktop. | U1, U2, U3, orphans | Done, with big-screen scaling, projector header fix, lab two-column Learn tab (D4) and Hindi strip (D5) pulled in; `web-app-design.cjs` |
| D2 | Type scale and button tokens in `styles.css`; monospace limited to figures | Type, Buttons || Partly: type now scales with the screen (see D1); one type scale and button tokens still to do |
| D3 | Icon set: one outline icon per topic family, used on cards, headings and the lab page | Icons || Partly: Home tiles carry icons; one icon per topic family across all pages still to do |
| D4 | Lab page two-column layout on desktop: a sticky aside with clauses, outcomes, "next lab" and practice links | Wasted space || Done (in D1): Learn tab in two columns with a sticky syllabus aside |
| D5 | Hindi polish: draft strip, nav size, CTA wrapping | Hindi notice, readability || Done (in D1): styled draft strip, Hindi nav size, start button wraps as one line |
| D6 | Accounts office on mobile (work area first) and Labs index grid | U4, U5 || Done: Accounts office menu is one swipe strip on phones; Labs index wraps on wide screens and its heading counts what is shown |
| D7 | Progress page layout and touch targets ≥ 44 px on Class and Progress; disabled-button style | Targets, U6 || Done for touch targets (pills, chips, kingdom tiles ≥ 36 px, 44 px on touch screens); Progress layout and disabled-button style still to do |

Owner's brief (Dec 2026): design it as the owner would, for teachers and students, readable on a big classroom screen from a distance; no questions, best version. Defaults used:
- main colour: keep navy and gold;
- feel: serious and exam-focused, with game elements kept secondary;
- logo/mascot: none; the existing mark stays.
