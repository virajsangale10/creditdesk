# CreditDesk: PRD

> **The central bank for your AI credits.**
> Sets what each AI action costs in credits, protects your margin when model costs change, and shows customers what they'll pay *before* they click, so repricing never becomes a backlash.

**Author:** Viraj Sangale · **Status:** v2 (replaces "PriceLab") · **Date:** Nov 2026

---

## 1. Why v1 wasn't good enough
v1 was a **pricing simulator**: a smarter spreadsheet, used once a quarter. Billing tools (Stripe, Chargebee, Orb, Lago, Alguna) already model plans. The research shows the real pain is **ongoing**, not a one-time pricing decision:

| What the research says | Source | Implication |
|---|---|---|
| AI product gross margin ~**53%** vs ~**77%** median SaaS, because inference is in COGS | Chargebee / dev.to analyses 2026 | Margin must be watched **per account, per feature, per model**, continuously. |
| One user ran **$35,000** of inference on a **$200/month** plan | Analytics India Magazine | Heavy users silently eat margin. Light users subsidise them. |
| Replit margin reportedly went from **36% → −14%** in months | Every | Margin can flip fast when usage or models change. |
| **Token counts shift when models change**; newer models spend more tokens per task | dev.to, Cursor statements | Every model upgrade changes your cost per action. The credit price must be re-set. |
| **Cursor** apologised for unclear pricing; users expecting 500 requests got $20 of credits; agent mode drained credits through hidden background actions | TechCrunch, HackerNoon, The New Stack | The failure was **communication and predictability**, not the maths. |
| Credit pricing creates **"anxiety on every click"** → people use features less → churn | dev.to | Customers need to see the cost before acting, plus budget controls. |
| Google's credit model was criticised for not explaining **what a credit represents** | dev.to | Credits need a clear exchange rate. |

**The 5x shift:** from *"simulate a price once"* → *"run credits like a currency: set exchange rates per action, defend a margin floor every day, and roll out changes customers can trust."*

---

## 2. Problem statement
AI SaaS companies sell credits but can't see, per account and per action, whether those credits make or lose money. Model costs and token use shift every few weeks, so yesterday's credit price is wrong today. When they reprice, customers are surprised and angry, because nobody showed them what they'd pay or warned them in time.

## 3. Users
| Persona | Pain | Job to be done |
|---|---|---|
| **Neha, Head of Product / Pricing at an AI SaaS** (primary) | Margin falling; doesn't know which actions or accounts cause it | "Keep each action profitable without breaking customers' trust." |
| **Finance / RevOps** | Gross margin surprises at month end | "Alert me before an account or feature drops below our margin floor." |
| **Customer Success** | Angry tickets about surprise bills | "Tell me which customers get hit by a change, and give me the message." |
| **End customer (admin)** | Credit anxiety, bill shock | "Show me what this will cost and stop me before I overspend." |

## 4. Product pillars

### Pillar 1: Exchange-rate table
- A single table: **action × model → credits charged**, next to **actual cost** and **margin %**.
  - e.g. "Generate report (GPT-class large) = 12 credits · cost $0.09 · margin 61%"
- A **margin floor** per plan (e.g. 60%). Rows below the floor turn red.
- When a model's cost or token use changes, CreditDesk **proposes new rates** that restore the floor, and shows the trade-off.

### Pillar 2: Margin radar
- Live margin by **account, feature, model, plan**.
- **Subsidy map:** "8% of accounts use 61% of inference; 34% of accounts subsidise them."
- Alerts when an account or feature crosses the floor, with a **recommended fix** ranked by margin impact and customer impact:
  - route this action to a cheaper model (quality score shown)
  - cap background or agent actions
  - move the account to a higher plan
  - add an included-credit limit + overage

### Pillar 3: Change rollout desk (no more Cursor moments)
Before any rate or plan change ships:
- **Impact preview:** who pays more or less, **bill-shock list** (> 20% increase), expected margin.
- **Rollout options:** grandfather existing customers for N months · phase in · cap the increase per account.
- **Auto-drafted comms:** changelog, email per segment, in-app notice, FAQ, written in plain terms ("1 credit ≈ 1 short answer; a long report ≈ 12").
- **Trust score** for the change (notice period, % shocked, clarity of copy). The change can't ship below the threshold without sign-off.

### Pillar 4: Customer cost preview (embeddable widget)
- Before a costly action: **"This will use ~12 credits (≈ ₹40). You have 840 left."**
- **Month-end forecast** at current usage, and **budget caps** with alerts at 50 / 80 / 100%.
- Shows **background / agent actions** separately, so nothing drains silently.

### Pricing simulator (part of Pillar 3, not the whole product)
Model per-seat, seat + credits + overage, pure usage, and tiers, all on the same fake customer base.

## 5. Where AI fits
| AI does | AI never does |
|---|---|
| Proposes new exchange rates to restore the margin floor | Changes live prices without approval |
| Ranks fixes for an unprofitable account | Hides cost from customers |
| Drafts customer comms in plain language, per segment | Sends comms without review |
| Explains "why margin dropped this week" in one paragraph | — |

v1: all AI is **stubbed** behind `RateProposer`, `FixRanker`, `CommsWriter`, `Narrator` (template + rules). No API keys. Prompt designs in the README.

## 6. Metrics
| Type | Metric | Prototype target |
|---|---|---|
| **North star** | % of revenue from actions **above the margin floor** | 70% → 95% |
| Margin | Gross margin on AI features | 53% → 65% |
| Trust | Surprise-bill support tickets after a price change | −80% |
| Trust | Customers with > 20% bill increase given ≥ 30 days notice | 100% |
| Usage | Usage per active account after the cost preview ships (should **not** drop) | ≥ 0% change |
| Guardrail | Price changes shipped without impact preview + sign-off | 0 |

## 7. MVP scope (portfolio build)
**In**
- Fake AI SaaS ("Draftly", an AI writing + research assistant): 300 accounts, 4 plans, 8 actions, 3 models, 6 months of usage, including a model price change and a token-use jump.
- Exchange-rate table with margin floor and rate proposals.
- Margin radar: by account / feature / model, subsidy map, alerts, ranked fixes.
- Rollout desk: impact preview, bill-shock list, rollout options, comms drafts, trust score.
- Cost-preview widget demo (a mock app screen with credit preview, forecast and caps).
- Scenario compare (simulator).

**Out (later)**: real Stripe/Orb integration, live metering SDK, price-elasticity models from real data.

## 8. Key flows
1. **Model cost changes** (the "research" action moves to a model that uses 40% more tokens) → radar shows margin on that action falling 64% → 41% → rate proposer suggests 12 → 16 credits *or* routing short queries to a cheaper model → PM picks routing + a smaller rate change.
2. **Unprofitable account alert**: "Account #117: $200 plan, $1,400 inference, agent actions are 70% of the cost" → fixes ranked → move to Team plan with an agent cap → CS gets the drafted message.
3. **Plan change rollout**: new Pro plan → impact preview shows 22 accounts with bill shock → grandfather for 3 months + cap the increase at 15% → trust score 86 → comms drafted → ship.
4. **Customer side**: user starts a long report → "~16 credits (≈ ₹55) · 840 left · month-end forecast 1,020 of 1,000" → sets a cap.

## 9. Evaluation plan
- Unit tests for all money maths (rates, margin, forecast).
- 4 written case studies with expected outcomes, checked against the simulator:
  - heavy agent users become profitable with caps + overage
  - routing to a cheaper model keeps margin without a price rise
  - a naive price rise vs a staged rollout: bill-shock count and margin
  - the cost preview: forecast error vs actual (target < 10%)
- README: each case with screenshots + the decision I'd make and why.

## 10. Risks & mitigations
| Risk | Mitigation |
|---|---|
| Looks like a billing tool | Positioned as the **decision + trust layer** above billing; integrates with billing, doesn't replace it |
| Cheaper-model routing hurts quality | Every routing suggestion shows a quality score; a human decides |
| Showing cost lowers usage | Measured as a guardrail metric; show cost only above a threshold |

## 11. Why this is not a common idea
- Pricing tools set a price **once**. CreditDesk manages credits **continuously**, like a central bank manages a currency.
- It treats **customer trust** (bill shock, notice, plain-language comms) as a first-class metric next to margin.
- It's built straight from a real public failure (Cursor's 2025 pricing change) and current AI margin data.

## 12. Who this is for (job targets)
AI-native SaaS companies, plus billing / pricing infrastructure startups (Alguna, Lago, Orb, Metronome, Stripe Billing, Chargebee): PM roles in monetisation, growth and platform.
