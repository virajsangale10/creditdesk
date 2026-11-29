# Design & approach brief (carried over from Upstream)

CreditDesk should look and feel like a sibling of Upstream (github.com/virajsangale10/upstream, code in `..\upstream\app`). Same design language, same level of polish, same way of working. Read `..\upstream\app\src\index.css`, `..\upstream\app\src\components\ui.tsx` and `..\upstream\app\src\screens\*` before writing UI.

## 1. Visual system (exact tokens)
- **Feel:** calm, compliance-grade, editorial. Like Linear meets Stripe Dashboard, with a serif display face for warmth. Light theme only.
- **Colours:**
  - canvas `#F7FAF8`; cards white
  - border `#BDC9C6` (1px everywhere)
  - ink `#181C1C`, ink-2 `#3E4947` (body/secondary), ink-3 `#6E7977` (placeholder/meta)
  - brand teal `#005C55` (primary buttons, active tab, accent figures); brand-soft `#C5E6E1`
  - chip `#EBEFED`, subtle `#F1F4F3` (table headers, stat tiles, inner cards), track `#E5E9E7`
  - amber: bg `#FEF3C7`, dot `#D97706`, ink `#78350F`, text `#B45309`
  - status green: bg `#DCFCE7`, text `#14532D`, dot `#15803D`
  - upcoming blue: bg `#E0F2FE`, text `#0C4A6E`
  - red: Tailwind red-50/600/800 for blocks
- **Type:**
  - **Instrument Serif** for page and section titles at 28/34 with −0.15px tracking, and for every key figure (stat values, gap %, money) at 22/28. Italic for names in titles ("Raise for *Lena Fischer*").
  - **Inter** 13/18–19 for body, 12/16 medium with +0.1px tracking for meta and timestamps.
  - **JetBrains Mono** 11/16 medium for chips: IDs, citations, dates, "DE · L4".
- **Shape:** cards 12px radius; floating panels (assistant, drawer, onboarding, modal) 16px; buttons 8px; chips 6px; status pills fully round.
- **Shadows:** only on floating panels: `0 20px 25px -5px rgb(0 0 0/.1), 0 8px 10px -6px rgb(0 0 0/.1)`. Everything else is flat, with borders.
- **Layout:**
  - Top app shell: 56px white bar with a bottom border. Logo (24px teal square with a white icon) + "Upstream", nav tabs (active = chip bg), and a mono context chip on the right (e.g. "DE · EU · IN").
  - Content: max-width 1280, 24px gutters, 32px top padding, 24px gaps, 12-column grid (main 8 or 9 cols + side panel 4 or 3).
  - The hero detail page instead uses a contextual bar: ← back + mono ID chip on the left, Secondary + Primary actions on the right.
- **Icons:** lucide-react at 13–20px.

## 2. Component patterns we built (reuse them)
- **Page header:** serif H1 plus a one-line sub in ink-2.
- **Stat tiles:** subtle background with a serif value and a 13px label. A warning tile is tinted amber with amber text.
- **Tables:** subtle header row, 13px text, numbers right-aligned, 1px row dividers, the row action as an outline button ("Create pay change"). Long lists show the first 8 rows plus "Show all N".
- **Checks/findings list:** a bordered list. Each row has a severity icon, a title (semibold when open), a mono citation chip and a chevron. Expanding a row shows the explanation, the "Fix:" and a source link. Open rows are tinted amber (warning) or red (block).
- **Meter:** a 3px track with a "before" dot, an "after" dot, a coloured delta segment and a dashed threshold line labelled "5% · Art.10 trigger". For CreditDesk: the margin floor line.
- **Assistant panel (floating, 16px radius, shadow):** a serif headline sentence with the key figures in serif and teal, one note line, and an action card ("Draft justification" → Preview → editable → Use). At the bottom, a reply box with a teal send button.
- **Selectable timeline cards:** the selected card gets a teal border, a subtle background and a dot with a 4px brand-soft ring. Each card drives a different detail view and side panel.
- **Side summary panel:** "Source: X" plus a status pill, narrated paragraphs, and mono chips at the bottom.
- **Heatmap:** cells over threshold are tinted amber, with an icon for justified or not, and a legend footer on a subtle background.
- **Readiness ring:** a 64px SVG ring with the % in serif in the centre, and a tooltip explaining how the score is calculated.
- **Drawer:** title + chip + serif value, then "Plain-English explanation", "Checks using this rule" (each with an "Active" mono chip), and "Version history" in mono.
- **Report modal:** printable (Print button), with indicator rows labelled exactly as in the law/spec.
- **Onboarding card:** 3 numbered steps in subtle inner cards with round icon badges, a full-width teal CTA, and a trust line ("Rules from real law · every check cites its source").
- **Queue popover** behind the back link: a list of items with status dots, a search box to start a new item, and links to the other screens.
- **Status chip with dot:** Needs action (amber) · Blocked (red) · Ready / Approved (teal) · Sent back (grey).

## 3. UX principles (non-negotiable)
1. **Every number is computed from the data and engine.** Never paste design numbers. If the data can't tell the design's story, tune the seeded generator and say so.
2. **Every finding cites its source:** a short mono chip plus a full citation and link on expand. Label honestly: "internal (not law)", "illustrative prices", "rules pending".
3. **The engine decides and the Narrator explains.** All prose comes from a Narrator interface (templates now, an LLM later). Figures sit inside sentences in the serif.
4. **A human approves.** Primary actions are disabled until the requirements are met, and a tooltip says why. Every decision is logged in an Activity feed.
5. **No dead ends.** Each insight links to its action (Radar row → "Create pay change" → prefilled ticket; Welcome → sample ticket; Readiness → report).
6. **History is preserved.** A decided item keeps showing the state it was decided on, not one recomputed afterwards.
7. **Responsive.** It must work at 1280 and at 375 with no horizontal page scroll. Tables scroll inside their card, and chips wrap.
8. **Honest edge cases on screen.** For example, "women in this category are paid more; the rule applies in either direction", and empty states that explain *why* (e.g. "No NL-specific rules yet; EU directive applies").

## 4. How we worked (repeat this)
1. Read PRD + docs. Give a short plan. Keep token use low (no Firecrawl/web unless asked).
2. **Engine first:** typed domain → versioned config with an effective date per value (`valueAt(id, date)`) → pure check functions returning structured findings → Vitest tests for every rule and for the maths.
3. **Seeded generator** (mulberry32), calibrated to public figures with a test that checks it, with planted known cases plus boundary cases that must *not* fire.
4. **Eval script** (`npm run eval`): recall/precision per rule, plus a **naive baseline** to show what each design decision buys. Add an honest caveat in the README.
5. **Screens one at a time from Figma**, using the connector:
   - `get_design_context` per frame, then translate to our Tailwind tokens and components (not raw absolute positioning).
   - lucide icons stand in for the SVG exports.
   - The design's static parts become interactive.
6. **Verify every screen in the browser preview**: screenshot at 1280 and 375, click through the main flow, check the console for errors. Fix real bugs found this way (Upstream examples: approved tickets re-running their checks; a title wrapping; table overflow).
7. Keep tests, eval and build green after every step. Then README → `git init` → commit → `gh repo create --public` → push. `netlify.toml` at the root, with base = `app`.
8. Flag inconsistencies between the design and the law/data rather than copying them, e.g. "142 employees" shown with the wrong Art. 9 band.

## 5. Mapping to CreditDesk
- **Exchange-rate table (hero):** contextual bar with "Propose rates" / "Approve". Rate table rows as the findings list (margin % chip; red/amber when below the floor). **Margin meter** with a dashed **floor line** instead of 5%. **Advisor panel:** "Routing short research queries to the medium model keeps margin at **61%**; or raise 12 → **16** credits." Plus a draft card.
- **Margin radar:** stat tiles + Recharts styled to the tokens (teal series, amber for below floor, no chart junk). Subsidy map; alert rows with ranked fixes as outline buttons.
- **Rollout desk:** the ticket-style page (like PC-1042). Impact preview tiles, bill-shock table, rollout options as segmented controls, **trust score ring**, comms drafts in the assistant panel, Approve disabled below the threshold without sign-off.
- **Customer cost preview:** a mock Draftly screen inside a framed device-style card, so it reads as "the customer's view".
- **Scenario compare:** side-by-side cards plus a table, with winners and losers by segment.
