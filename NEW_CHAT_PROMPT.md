# Prompt to start CreditDesk in a new chat

Open a new chat in `Desktop\JOB PLAN\creditdesk` and paste everything below the line.

---

I'm building **CreditDesk**, my second PM portfolio project for GitHub. My first project, **Upstream**, is in `..\upstream` (repo: github.com/virajsangale10/upstream). Use it as the reference for code quality, structure, README and eval style, but don't copy its domain.

**Read first, in this order:**
1. `PRD.md`. Follow it strictly: all 4 pillars (§4), the metrics (§6), the MVP scope (§7), the 4 key flows (§8) and the 4 eval case studies (§9). **Do not change the PRD.** If anything below conflicts with the PRD, tell me before building.
2. `DESIGN_AND_APPROACH.md`. Follow it: CreditDesk must look and feel like a sibling of Upstream (same tokens, fonts, components, UX principles and way of working).
3. `..\upstream\app\src\index.css`, `..\upstream\app\src\components\ui.tsx`, `..\upstream\app\src\screens\*`, `..\upstream\app\scripts\eval.ts` and `..\upstream\netlify.toml`. Copy the patterns, not the payroll content.

**What CreditDesk is:** "The central bank for your AI credits." It sets what each AI action costs in credits, protects a margin floor when model costs or token use change, and shows customers what they'll pay before they click, so a repricing never turns into a "Cursor moment" (Cursor's 2025 pricing backlash, from the PRD's research).

## Build rules
- **Stack:** same as Upstream. React + TypeScript + Vite + Tailwind v4, components written by hand in shadcn/ui style (a `components/ui.tsx` like Upstream's), lucide-react icons, **Recharts** for charts, hash routing. **No backend:** all money maths runs in the browser as pure TS functions. Node only (Python is not installed).
- **Folders:** the app goes in `app/`. Keep `PRD.md`, `DESIGN_AND_APPROACH.md` and `docs/` where they are. `netlify.toml` goes at the repo root with `base = "app"` (I'll connect Netlify myself).
- **Data:** a synthetic AI SaaS called **"Draftly"** (an AI writing + research assistant), with:
  - 300 accounts, 4 plans (including a **Pro** and a **Team** plan, because the PRD flows use them; one plan at $200/month), 8 actions, 3 model tiers (small / medium / large) and 6 months of usage
  - usage stored as **daily events**, split into user-started vs **background/agent** actions, so the month-end forecast can be tested on held-out days
  - a seeded, repeatable generator (mulberry32, like Upstream)
  - two shocks, each with a date: a **model price change**, and a **token-use jump** (the research action moves to a model that uses ~40% more tokens)
  - planted cases, plus boundary cases that must *not* fire:
    - heavy agent users who destroy margin (e.g. "Account #117": $200 plan, ~$1,400 of inference, agent actions ~70% of cost)
    - accounts that get bill shock (> 20% increase) under a naive price rise
    - actions that fall below the margin floor after the shocks
  - no real companies or people as customers
- **Versioned config (like Upstream's rule packs):**
  - model costs as **illustrative** $ per 1M input/output tokens, each with an effective date, read through `valueAt(id, date)`
  - credit rates per action × model, margin floor per plan (default 60%), and one **illustrative** $→₹ rate for the customer widget (the PRD shows ₹ there)
  - every value is labelled "illustrative". Never claim these are any vendor's real prices.
- **Definitions:** define gross margin once (revenue minus inference cost, over revenue), and state it in the README. Every screen and test uses that one function.
- **Calibration:** calibrate to the PRD's public figures, put the targets in code, and write a test that checks them.
  - blended gross margin ≈ **53%** before fixes (vs ~77% for typical SaaS)
  - ≈ **8% of accounts use ≈ 61% of inference**; ≈ 34% of accounts subsidise them
  - north star baseline: ≈ **70% of revenue** from actions above the margin floor
- **The PRD's §8 flows are acceptance tests.** The generator plus engine should reproduce their story with **computed** numbers close to the PRD's:
  - research margin 64% → 41%; rate 12 → 16 credits *or* routing
  - Account #117 → Team plan with an agent cap
  - new Pro plan → ~22 bill-shock accounts → grandfather 3 months + cap the increase at 15% → trust score ≈ 86
  - customer: "~16 credits (≈ ₹55) · 840 left · forecast 1,020 of 1,000"

  Never hard-code them. If the numbers differ, tune the generator and tell me what you changed.
- **AI is stubbed:** `RateProposer`, `FixRanker`, `CommsWriter` and `Narrator` interfaces, with template/rule implementations now (an LLM later). No API keys. The engine decides and the Narrator only explains. AI never changes live prices, never sends comms and never hides cost; a human approves every action.

## Screens (MVP)
1. **Exchange-rate table (hero):**
   - shows action × model → credits charged, actual cost and margin %, with a margin floor per plan
   - rows below the floor are red; rows near the floor are amber
   - a margin meter with a dashed floor line
   - "Propose rates" restores the floor and shows the trade-off: a rate change vs routing to a cheaper model, with a quality score
   - "Approve" stays disabled until a human picks an option
2. **Margin radar:**
   - margin by account / feature / model / plan (Recharts)
   - the subsidy map ("x% of accounts use y% of inference; z% subsidise them")
   - alerts when an account or feature crosses the floor
   - ranked fixes, scored on **both** margin impact and customer impact: route to a cheaper model, cap agent actions, upgrade the plan, included credits + overage
   - each fix links to an action
3. **Rollout desk:**
   - pick a rate or plan change
   - impact preview: who pays more or less, the bill-shock list (> 20%) and expected margin
   - rollout options: grandfather N months, phase in, cap the increase per account
   - auto-drafted comms per segment (changelog, email, in-app notice, FAQ) in plain terms, e.g. "1 credit ≈ 1 short answer; a long report ≈ 12"
   - a **trust score** built from notice period (≥ 30 days for every bill-shocked account), % shocked and copy clarity; shipping below the threshold is blocked without sign-off
   - **Scenario compare** (the PRD's simulator, part of Pillar 3) sits here as a tab or a linked page: per-seat vs seat + credits + overage vs pure usage vs tiers on the same customer base, with winners and losers by segment
4. **Customer cost preview:**
   - a mock Draftly screen in a framed card, so it reads as the customer's view
   - before a costly action: "~16 credits (≈ ₹55) · 840 left"
   - a month-end forecast and budget caps with alerts at 50 / 80 / 100%
   - background/agent actions shown separately

**Out of scope (don't build):** real Stripe/Orb integration, a live metering SDK, price-elasticity models.

## Quality bar
- **Tests:** Vitest unit tests for every piece of money maths (rates, margin, proposals, fix ranking, forecast, bill shock, trust score) and for the calibration targets.
- **Eval script (`npm run eval`):**
  - runs the PRD §9 case studies with expected outcomes and prints pass/fail plus the key numbers:
    1. heavy agent users become profitable with caps + overage
    2. routing to a cheaper model keeps margin without a price rise
    3. a naive price rise vs a staged rollout: bill-shock count and margin
    4. the cost preview's forecast error vs actual on held-out days (target < 10%)
  - recall/precision on the planted cases
  - compares against a **naive baseline** (a flat price rise, no rollout plan)
  - a §6 metrics table: north star before/after, gross margin 53% → target 65%, % of bill-shocked accounts given ≥ 30 days notice, and changes shipped without preview + sign-off (must be 0). Mark the metrics a prototype can't measure (surprise-bill tickets, usage after the preview ships) as "needs real users".
- **README**, in this order: problem → demo GIF → how it works → key decisions → evals → what's next.
  - one honest caveat paragraph on what the evals can and can't prove
  - position CreditDesk as the decision + trust layer **above** billing tools, not a replacement for them
- Keep tests, eval and build green after every step.

## Design
- **Figma:** I'll give you a Figma file (the Figma connector is set up) with one frame per screen.
  - pull each frame with `get_design_context`
  - translate it to our tokens and components; don't use raw absolute positioning
  - match the layout, fonts, colours and spacing
- **Visual summary:** calm, compliance-grade, editorial (Linear meets Stripe).
  - colours: canvas #F7FAF8; white cards with 1px #BDC9C6 borders; teal #005C55 primary; amber for "needs action"; red for "blocked" / below the floor
  - type: Instrument Serif for titles (28px) and every key figure (22px); Inter 13px body; JetBrains Mono 11px chips for IDs, citations and dates
  - shape: 12px card radius; 16px radius + a soft shadow only on floating panels
  - layout: a top app shell with the "CreditDesk" logo, tabs and a mono context chip; a 12-column grid with a main area and a side panel
- **Numbers:** where a design shows numbers, compute them from the data; never copy them from the design. If design and data disagree, tell me.
- **Verify each screen in the browser preview before moving on:** screenshots at 1280 and 375 (no horizontal page scroll), a click-through of the main flow, and no console errors.

## How to work
- Give a short plan first, then build step by step: engine + config + generator + tests + eval first, screens after.
- **Don't write a screen until I've shared its Figma frame.** Build everything else in the meantime.
- Keep my token and credit use low. Don't use Firecrawl or web search unless I ask.
- **Finish:** README → `git init` → commit → `gh repo create creditdesk --public` → push. Ask me before pushing.
