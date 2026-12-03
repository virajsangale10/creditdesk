# CreditDesk

> **The central bank for your AI credits.**

### ▶ [Open the live prototype](https://virajsangale10.github.io/creditdesk/)

**https://virajsangale10.github.io/creditdesk/** · works on phone and desktop, no sign-up. Click **Start the 2-minute guided demo**.

CreditDesk sets what each AI action costs in credits, protects a margin floor when model costs or token use change, and shows customers what they'll pay **before they click**, so a repricing never turns into a backlash.

It is the **decision and trust layer above billing**. Stripe, Chargebee, Orb, Lago or Metronome still meter and invoice. CreditDesk decides what the exchange rate should be, who a change hurts, and how to roll it out, then hands the approved change to billing.

PM portfolio project · [PRD](PRD.md) · [Design & approach](DESIGN_AND_APPROACH.md) · sibling of [Upstream](https://github.com/virajsangale10/upstream)

---

## 1. Problem

AI SaaS companies sell credits, but they can't see, per account and per action, whether those credits make or lose money. Inference sits in cost of goods, so every model upgrade or token-hungry feature moves the cost of an action, and yesterday's credit price is wrong today. When teams reprice, customers are surprised and angry, because nobody showed them what they'd pay or warned them in time.

Public evidence (desk research, from the [PRD](PRD.md#1-why-v1-wasnt-good-enough)):
- AI products run at **~53% gross margin** vs **~77%** for typical SaaS (Chargebee and dev.to analyses, 2026)
- One user ran **$35,000** of inference on a **$200/month** plan (Analytics India Magazine)
- Newer models spend **more tokens per task**, so each model upgrade changes the cost per action (dev.to, Cursor statements)
- Cursor's 2025 pricing change: the failure was **communication and predictability**, not the maths. Users expecting 500 requests got $20 of credits, and agent mode drained credits through background actions (TechCrunch, HackerNoon, The New Stack)
- Credit pricing creates **"anxiety on every click"**, so people use features less (dev.to)

## 2. Demo

Open the app and click **Start the 2-minute guided demo**. A spotlight walks through 11 steps on four screens and clicks the real controls with you. **Show me around** in the top bar restarts it. Decisions are saved in your browser; **Reset demo** on the Welcome page clears them.

Screens, built from the Figma section "CreditDesk" in the Upstream design file (Instrument Serif / Inter / JetBrains Mono, teal #005C55):
0. **Welcome**: the idea, the worked example, then the guided demo or "Explore on my own". (Redesigned after the Figma frame.)
1. **Exchange rates** (hero): action × model → credits, cost per call and margin %, a margin floor per plan, and red / amber rows. A margin meter has a dashed floor line. **Propose rates** shows the trade-off between a rate change and routing to a cheaper model, each with a quality score. **Approve** stays disabled until a human picks an option.
2. **Margin radar**: stat tiles and the subsidy map ("8% of accounts use 61% of inference; 34% subsidise them"). Margin charts by action, model, plan and account. Floor alerts with ranked fixes, scored on both margin and customer impact; fixes that raise a bill by more than 20% are marked as bill shock and need a named sign-off; each fix creates a change and drafts the Customer Success message.
3. **Rollout desk**: the impact preview (who pays more, the bill-shock list, plan margin) and rollout options (grandfather, phase in, cap per bill). Comms drafts per segment, and a trust score. Shipping below the threshold needs a named sign-off.
4. **Scenario compare** (tab of the rollout desk): per seat vs seat + credits + overage vs pure usage vs tiers, all on the same 300 customers, with winners and losers by segment.
5. **Customer preview**: the embeddable widget inside a mock Draftly app. "~16 credits (≈ ₹55) · 847 left", the month-end forecast, budget caps with alerts at 50 / 80 / 100%, and background agents shown separately.

**Demo story (PRD §8, every number computed):**
1. The research action moves to a model that spends ~40% more tokens, after an earlier price rise on the large model. Research margin falls **63% → 40%**. CreditDesk offers three options: raise **12 → 18** credits; route short queries to the medium model (only 50%, which misses the floor); or route **and** raise **12 → 16** (62%, quality 92). The PM approves the third.
2. **Account #117**: a $200 plan with **$1,380** of inference, **70%** of it from agents. The top-ranked fix is to **move to Team (5 seats) with an agent cap**: margin 75%. It is also a bill shock ($200 → $1,838), so it needs a named sign-off, and Customer Success gets a drafted message.
3. **New Pro plan** ($50 → $60, 2,500 → 2,000 credits): **22** accounts are bill-shocked if it ships as is (trust score 23, with the drafted comms; 6 with generic copy, as in the eval baseline). With 3 months of grandfathering and a 15% cap per bill: **0** shocked, everyone gets ≥ 30 days notice, trust score **88**. Ship.
4. **The customer** starts a long report and sees "**~16 credits (≈ ₹55) · 847 left · forecast 1,022 of 1,000**", then sets a cap.

**PRD targets vs computed results.** The PRD's flow numbers were targets. The app shows what its engine computes:

| Figure | PRD | App |
|---|---|---|
| Research margin | 64% → 41% | 63% → 40% |
| Rate-only fix | 12 → 16 | 12 → 18 |
| Account #117 inference | $1,400 | $1,380 |
| Staged Pro rollout, trust score | 86 | 88 |
| Credits left / forecast | 840 / 1,020 | 847 / 1,022 |

## 3. How it works

```
daily usage events ──► engine (pure TS, in the browser) ──► structured results
 (seeded generator)      │ cost = tokens × $/1M at the event's date     │
                         │ grossMargin(revenue, cost)  ← one definition ▼
 versioned config ───────┘ proposals · fixes · rollout · forecast   AI seams (templates now, LLM later)
 (valueAt(id, date))                                                     ▼
                                                    UI: a human approves every change
```

**One definition of gross margin**, used by every screen, test and the eval ([`margin.ts`](app/src/engine/margin.ts)):

> **gross margin = (revenue − inference cost) ÷ revenue**
> Revenue is what the account is billed. For an action's exchange rate, it is credits × the plan's $ value per credit (fee ÷ included credits).

- **Versioned config** ([`config.ts`](app/src/config/config.ts)): model prices ($ per 1M input / output tokens), tokens per action, credit rates per action × model, routing, quality scores, plans, margin floors (default 60%, Team 55%), the bill-shock line, notice days, trust threshold, and an illustrative $→₹ rate. Every value has an effective date and is read through `valueAt(id, date)`. A proposal is an *override layer* with a future date, so nothing changes until it's approved. **All prices are illustrative.** None are any vendor's real prices.
- **Data** ([`generate.ts`](app/src/data/generate.ts)): **Draftly** is a synthetic AI writing and research assistant. It has 300 accounts on 4 plans (Starter $20, Pro $50, **Max $200** unlimited, Team $40/seat), 8 actions, 3 model tiers, and 6 months of **daily** usage events (272k rows) split into user-started vs background/agent actions. It is seeded with mulberry32, so every run is identical. Two dated shocks: the large-model price rises on 1 Sep 2026, and research moves to large-v2 (+40% tokens) on 1 Oct 2026. No real companies or people.
- **Calibration** ([`calibration.ts`](app/src/data/calibration.ts)), with a test that checks every target:

  | Target (PRD) | Target | Generated |
  |---|---|---|
  | Blended gross margin before fixes | 53% | 52.4% |
  | Loss-making accounts / their share of inference | 8% / 61% | 8.0% / 60.9% |
  | Accounts that subsidise them (margin ≥ 85%) | 34% | 34.3% |
  | North star: revenue from actions above the floor | 70% | 71.6% |
  | Research margin before → after the shocks | 64% → 41% | 63.2% → 40.5% |

- **Engine** ([`app/src/engine`](app/src/engine)): proposals that restore the floor on a legible credit ladder; ranked fixes for accounts; bill paths under grandfathering, phasing and caps; a trust score; a ship gate; a month-end forecast; and scenario compare. Every output is structured data. Nothing here writes prose.
- **AI seams** ([`interfaces.ts`](app/src/ai/interfaces.ts), [`templates.ts`](app/src/ai/templates.ts)): `RateProposer`, `FixRanker`, `CommsWriter` and `Narrator`. Today they are rules and templates, with no API keys. **The engine decides, the Narrator only explains.** AI never changes live prices, never sends comms and never hides cost.

**Prompt designs** (for when an LLM sits behind each interface):
- *RateProposer*: "Given these options (each with rate, margin, quality, price change) and the floor, pick one and give a one-line reason. You may only choose from the list; never invent a rate." Output is validated against the engine's options.
- *FixRanker*: "Re-order these fixes for this account's context (contract notes, CS history). Fixes that restore the floor must stay above those that don't." The engine re-checks that constraint.
- *CommsWriter*: "Write the changelog, an email per segment, an in-app notice and an FAQ. Use only the figures provided. Sentences ≤ 20 words; no jargon (tokens, inference, margin); explain what a credit buys; name the date; say what they'll pay and how to cap it." The clarity checks then score the copy, and a human edits and sends it.
- *Narrator*: "Explain in one paragraph why this margin moved, using only these dated config changes and computed numbers."

No backend. Stack: React 19 + TypeScript + Vite + Tailwind v4, hand-written shadcn-style components ([`ui.tsx`](app/src/components/ui.tsx)), lucide-react, Recharts and hash routing. Deployed to GitHub Pages on every push to `main` ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)); Netlify also works ([`netlify.toml`](netlify.toml), base `app`).

## 4. Key decisions

- **Rates are set per action, and margin is judged per action.** Customers pay for an action, not a model. The table shows each model as a sub-row, so a PM can see that long reports on the large model still run below the floor at 16 credits, while the action as a whole clears it once short queries are routed to the medium model. That cross-subsidy is shown on screen rather than hidden.
- **Floor first, then customer impact.** Rate options and account fixes that restore the floor rank above those that don't. Within each group, the smallest price rise or customer impact wins. The routing alternative is always shown, with its quality score, and a recommendation needs quality ≥ 85.
- **A credit ladder** (…12, 14, 16, 18, 20…) keeps exchange rates legible ("a long report ≈ 16") instead of 15.3 credits.
- **Bill shock means a single bill-to-bill jump of more than 20%.** Exactly +20% doesn't count, and the boundary is tested. Notice is measured to the *first higher bill*, so grandfathering earns notice.
- **The trust score** is notice (30) + share shocked (30) + size of the first increase (20) + copy clarity (20). The threshold is 80, and below it shipping needs a named sign-off. The weights are a product judgement, labelled *internal*.
- **The customer sees the top-up price in ₹** (16 credits × $0.04 × ₹86 ≈ ₹55). Actions under 5 credits show no popover, to avoid click anxiety (PRD risk table).
- **Calibration is to public figures, not hard-coded results.** The PRD's flow numbers are acceptance tests the generator and engine must reproduce. Where the PRD's own numbers conflicted (64% → 41% needs ≥ 17.7 credits to restore 60%, not 16), the engine computes **18** for a rate-only fix, and the PM's routing-plus-16 option is the one customers see.

## 5. Evals

```bash
cd app && npm run eval
```

**Case studies (PRD §9), each against a naive baseline:**

| Case | CreditDesk | Naive baseline |
|---|---|---|
| 1. Heavy agent users profitable with caps + overage | 24 / 24 loss-making accounts become profitable (−67% → 73%) | flat +30% on Max: 7 / 24 profitable |
| 2. Routing keeps margin without a price rise | Auto-draft 57% → **89%** at the same 8 credits, quality 92 → 86 | rate-only: 8 → 10 credits (+25%) |
| 3. Naive price rise vs staged rollout | **0** bill-shocked, 100% ≥ 30 days notice, trust 88 | **22** bill-shocked, 0% notice, trust 6 (generic copy) |
| 4. Forecast error on held-out days (target < 10%) | WAPE **2.0%** · median per account 3.8% | straight-line run-rate: 3.5% · 5.7% |

Case 3's staged rollout ends at the same plan margin (86%) as the naive one. It gives up about $5,200 of revenue over 12 months in exchange for zero bill shock.

**Planted cases (recall / precision):** margin destroyers 24 / 24, bill shock 22 / 22, actions below the floor 2 / 2, all at **100% / 100%**. Boundary cases that must *not* fire: Max accounts that are heavy but still profitable, Pro accounts at exactly +20%, and Draft document near (not below) the floor.

**§6 metrics, before → after the approved package** (research routing + 16 credits, auto-draft routing, Team + cap for the 24 loss-making accounts, staged Pro plan):

| Metric | Target | Before | After |
|---|---|---|---|
| North star: revenue from actions above the floor | 70% → 95% | 72% | **97%** |
| Gross margin on AI features | 53% → 65% | 52% | **82%** |
| Accounts with > 20% increase given ≥ 30 days notice | 100% | 0% (naive) | **100%** |
| Changes shipped without preview + sign-off | 0 | 4 attempts | **0** |
| Surprise-bill tickets after a price change | −80% | *needs real users* | |
| Usage per active account after the cost preview ships | ≥ 0% | *needs real users* | |

**Honest caveat.** These evals show that the engine reproduces the PRD's story on data built to contain it, and that each design choice beats a naive baseline on the same data. They can't show that real customers behave this way. Usage is held constant: nobody churns when Account #117's bill goes from $200 to $1,838, which is why margin "after" reaches 82%, well past the 65% target. 100% recall is expected, because the detectors and the planted labels share definitions. The 2% forecast error is on smooth synthetic daily usage, so real usage will be noisier. The trust-score weights are a judgement, not a measured model of trust. The two trust and usage metrics need real users, and are marked so.

Tests: `npm test` (Vitest) runs **64 tests**. They cover every piece of money maths (cost per call, margins, bills, routing, proposals, fix ranking, bill paths, bill shock, trust score, ship gate, forecast, budget alerts, scenario compare), the calibration targets, generator repeatability and the eval cases.

## 6. What's next
- Price elasticity: let usage and churn respond to a bill change, so "after" metrics stop assuming that nobody leaves
- A billing-tool integration (Stripe or Orb) that exports an approved change as plan and price objects, and reads real metered usage
- An LLM behind each AI seam, with the engine validating every output
- A live metering SDK for the cost-preview widget, and an A/B test of the preview against usage per active account
- Per-segment trust scores, and a comms send-log that measures notice and surprise-bill tickets for real

## Run it

```bash
cd app
npm install
npm run dev      # app
npm test         # unit tests
npm run eval     # case studies, recall / precision, §6 metrics
npm run build    # production build (Netlify: netlify.toml at repo root builds app/)
```
