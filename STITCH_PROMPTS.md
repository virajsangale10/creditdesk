# Google Stitch prompts: CreditDesk

Use them in order. Paste the **style prompt** first (or add it to each screen prompt), then one prompt per screen. Choose **Web** (desktop, 1440px).
Numbers below come from the CreditDesk engine run on the synthetic "Draftly" data, so the mockups tell the same story. The built app recomputes every number, so a design never needs to be pixel-exact on figures.

---

## 0. Style prompt (paste first)
Design a desktop web app called **CreditDesk**, a B2B SaaS tool for pricing and finance teams at AI software companies. Tagline: "The central bank for your AI credits." It sets what each AI action costs in credits, protects a margin floor when model costs change, and shows customers what they'll pay before they click. Style: calm, compliance-grade and editorial, like **Linear meets the Stripe Dashboard**, with a serif display face for warmth. Light theme only. No gradients and no heavy shadows.

**Palette:**
- Canvas #F7FAF8 · cards #FFFFFF · 1px borders #BDC9C6 everywhere
- Ink #181C1C · secondary text #3E4947 · meta / placeholder #6E7977
- Brand teal #005C55 (primary buttons, active states, key figures) · soft teal #C5E6E1
- Chips #EBEFED · subtle fill #F1F4F3 (table headers, stat tiles, inner cards) · meter track #E5E9E7
- Amber for "needs action" / near the floor: background #FEF3C7, dot #D97706, text #B45309
- Red for "blocked" / below the margin floor: red-50 background, red-600 dot, red-800 text
- Green only for status pills: background #DCFCE7, text #14532D

**Typography:**
- **Instrument Serif** for page and section titles (28px) and for **every key figure** (22px): margins, credits, money, scores. Italic for names inside titles, e.g. "Margin rescue for *Account #117*".
- **Inter** 13px for body, 12px medium for meta and timestamps.
- **JetBrains Mono** 11px inside small grey chips for IDs, dates and sources: `#117`, `1 Dec 2026`, `illustrative price`, `internal policy`.

**Shape:** cards 12px radius; buttons 8px; chips 6px; status pills fully round. Only floating panels (assistant, drawer, modal) get a 16px radius and a soft shadow. Everything else is flat with 1px borders.

**Layout:** a 56px white top bar with a bottom border: a logo (24px teal square with a white bank/landmark icon) + "CreditDesk", tabs "Exchange rates · Margin radar · Rollout desk · Customer preview" (the active tab has a chip-grey background), and on the right a mono chip "DRAFTLY · SYNTHETIC · ILLUSTRATIVE PRICES". Content max-width 1280px, 24px gutters, 12-column grid with a main area (8–9 columns) and a side panel (3–4 columns). Build from **shadcn/ui** components (new-york look) recoloured with this palette. Use realistic data, never lorem ipsum. Label every price "illustrative".

---

## 1. Exchange-rate table (hero screen)
Screen: **Exchange rates**. A contextual bar at the top: "← All actions" and a mono chip `as of 28 Nov 2026` on the left; on the right a secondary button "Propose rates" and a primary teal button "Approve" that looks **disabled** with a tooltip "Pick an option first".
Serif title "Exchange rates" with the sub "What each AI action costs in credits, what it costs us, and the margin left. Floor: 60% (Pro)". A segmented control for the plan: Starter · **Pro** · Max · Team (floor 55%).
**Main card, the rate table** (8 rows, one per action; columns: Action, Model chip, Credits, Cost / call, Margin, Status):
- Short answer · `small` · 1 · $0.0005 · 98%
- Rewrite paragraph · `small` · 2 · $0.0015 · 96%
- Translate page · `small` · 2 · $0.002 · 95%
- Summarise document · `medium` · 4 · $0.024 · 70%
- Draft document · `medium` · 6 · $0.043 · 64%, tinted **amber** row, pill "Near floor"
- **Research report · `large` · 12 · $0.141 · 41%**, tinted **red** row, pill "Below floor", expanded to show model sub-rows (small / medium / large with cost, margin and a quality score 58 / 84 / 93)
- Source monitor (agent) · `small` · 1 · $0.0008 · 96%
- Auto-draft (agent) · `large` · 8 · $0.069 · 57%, red row, "Below floor"
Under the table: a **margin meter** card "Research report · margin 64% → 41%": a thin 3px track, a grey "before" dot at 64%, a red dot at 41%, a red segment between them, and a **dashed vertical floor line labelled "60% · floor"**. Mono chips: `price change 1 Sep 2026`, `large-v2 +40% tokens 1 Oct 2026`.
**Right side panel, "Rate proposal"** (opened by "Propose rates"): a serif headline "Routing short research queries to the medium model and raising **12 → 16** credits restores margin to **62%**." Three selectable option cards (radio-style; the selected one gets a teal border and a soft-teal ring dot):
1. "Raise 12 → 18 credits" · margin 60% · quality 93 · price +50%
2. "Route short queries to medium" · margin 50% · quality 92 · "does not reach the floor" (red text)
3. "Route short queries + 12 → 16 credits" · margin 62% · quality 92 · price +33% · tag "Recommended"
A note: "AI proposes; a human approves. Nothing changes until you click Approve. Takes effect 1 Dec 2026." At the bottom, an activity list (mono timestamps): "Margin alert: Research report below 60%", "CreditDesk proposed 3 options".

## 2. Margin radar
Screen: **Margin radar**. Serif title "Margin radar", sub "Where margin is made and lost: last 30 days, by account, action, model and plan."
**Stat tiles row:** "52%" Gross margin (amber tile, sub "vs ~77% typical SaaS") · "72%" Revenue above the floor · "24" Accounts losing money (amber) · "2" Actions below the floor (amber).
**Subsidy map card:** a serif sentence "**8%** of accounts use **61%** of inference; **34%** of accounts subsidise them." Below it a horizontal stacked bar of all 300 accounts: a red segment (loss-making, 24), a grey middle, a teal segment (subsidisers, 103).
**Charts card** with tabs "By action · By model · By plan · By account": a clean horizontal bar chart of margin per action, teal bars, bars below the floor in amber/red, and a dashed vertical line at 60% labelled "floor". Minimal axes, no gridline clutter. Second chart: research report margin by month as a line, Jun–Nov: 64, 64, 64, 58, 41, 41, with the dashed floor at 60%.
**Alerts list** (bordered list like a findings list; each row has a severity icon, title, a mono chip and a chevron):
- Red, "*Account #117* · Max plan · $200 / month, $1,380 inference · agents 70% of cost" `#117`, expanded to show **ranked fixes**, each with two small scores (Margin impact, Customer impact) and an outline button:
  1. "Move to Team (5 seats) with an agent cap" · margin 75% · bill $200 → $1,838 · button "Create change" (tag "Recommended")
  2. "Move to Team (5 seats)" · margin 68% · bill → $4,295
  3. "Included 10,000 credits + overage" · margin 68% · bill → $4,295
  4. "Route agent drafts to the medium model" · margin −234% · "does not reach the floor"
  5. "Cap agent actions at 10,000 credits / month" · margin −150% · "does not reach the floor"
- Red, "Research report below the floor · 41%" `action`, button "Open in Exchange rates"
- Red, "Auto-draft (agent) below the floor · 57%" `action`
- Amber, "Draft document near the floor · 64%" `action`
**Right side panel:** "Why margin dropped": a short paragraph with figures in teal serif: "Research report margin fell from 64% to 41% because the large model got more expensive on 1 Sep and research moved to large-v2, which spends about 40% more tokens per report…" Mono chips at the bottom: `illustrative prices`, `synthetic data`.

## 3. Rollout desk
Screen: **Rollout desk**, styled like a ticket page. Contextual bar: "← Changes" + mono chip `RC-204` on the left; on the right "Save draft" (secondary) and "Ship change" (primary teal; disabled with tooltip "Trust score below 80 needs sign-off" when it is low).
Serif title "New *Pro* plan", pill tags: "Needs action" (amber dot), "Neha · Head of Pricing", mono chip `effective 1 Dec 2026`. A small compare line: "$50 · 2,500 credits · $0.025 overage → $60 · 2,000 credits · $0.03 overage".
**Impact preview tiles:** "108" Pro accounts · "108" pay more · "22" bill-shocked (> 20%), red tile · "82% → 86%" plan margin.
**Rollout options card** with segmented controls: Grandfather "None · 1 · **3** · 6 months"; Phase in "1 · 2 · 3 bills"; Cap per bill "None · 10% · **15%** · 20%". When set, the bill-shock tile animates to "0".
**Bill-shock table** (first 8 rows + "Show all 22"): Account · Credits / month · Bill today · New bill · Change · First higher bill · Notice. Example: "Account #088 · 3,740 · $81.00 · $112.20 · +39% · 1 Mar 2027 · 93 days" (an example row; the app fills the real list).
**Trust score card:** a 64px ring with "**88**" in serif in the centre and a tooltip "Notice 30 + shock 30 + size 8 + copy clarity 20". Four thin rows show the parts. A line: "Threshold 80. Below it, shipping needs a named sign-off."
**Right floating assistant panel (16px radius, soft shadow), "Comms drafts":** tabs "Email · In-app · Changelog · FAQ"; a segment picker "Bill-shocked (22) · Pay more (86) · Pay less or same". The draft email reads in plain terms: "Your Pro bill will change. Here is what you will pay… Your bill stays the same for 3 months. No bill will go up by more than 15% from one month to the next. 1 credit ≈ 1 short answer; a long report ≈ 16." Buttons "Edit" and "Use draft", and a note "Drafts are never sent automatically."
A secondary tab at the top of the page: "Change · **Scenario compare**".

## 4. Scenario compare (tab of the Rollout desk)
Screen: **Scenario compare**. Title "Scenario compare", sub "Four ways to price the same 300 Draftly customers. Illustrative prices."
Four side-by-side cards (the current one marked "Today"): **Seat + credits + overage** (today) · **Per seat** ($30 / seat, unlimited) · **Pure usage** ($0.025 / credit) · **Tiers** (1k / 3k / 10k / 30k bundles at $20 / $50 / $150 / $400). Each card: a serif revenue figure, a serif gross margin %, and "winners / losers" counts with small green-down / amber-up arrows.
Below, a table "Winners and losers by segment": rows Light (< 1k credits) · Regular (1k–5k) · Heavy (> 5k) · Agent-heavy (agents ≥ 50% of cost); columns per pricing model showing revenue change vs today (e.g. "Agent-heavy · Pure usage · +600%" in amber). A side note: "Pure usage makes agent-heavy accounts pay for what they use; per seat makes them free riders."

## 5. Customer cost preview
Screen: **Customer preview**. A page header "Customer preview", sub "What a Draftly customer sees before they click. This is the embeddable widget, shown inside a mock Draftly app." Then a **framed device-style card** (laptop-like frame, light grey bezel) containing a mock **Draftly** app (an AI writing + research assistant with its own simple purple-free, neutral look: left list of documents, an editor in the middle).
Inside the mock app: the user has typed a research question and is about to click "Generate long report". A small popover above the button: "This will use **~16 credits** (≈ ₹55). You have **840** left." with buttons "Generate" and "Cancel", and a small link "Why 16?".
A right sidebar in the mock app, "Credits this month": a progress bar "160 of 1,000 used", a small line chart (actual so far solid, forecast dashed) ending at "Month-end forecast **1,020 of 1,000**" in amber with an "Over budget by ~20" note. Two rows split usage: "You · 149 credits" and "Background agents · 11 credits" (with an agent icon, "so nothing drains silently"). A "Budget cap" input "1,000 credits" with alert checkboxes at 50% · 80% · 100% (50% already reached, amber chip).
Outside the frame, on the right, a small CreditDesk side panel: "Account #042 · Starter · cycle 24 Nov – 23 Dec", the rate shown comes from the approved exchange rate (mono chip `rate approved 1 Dec`), and "Top-up price $0.04 / credit · ₹86 per $ (illustrative)".

## 6. (Optional) Empty / onboarding state
Screen: **Welcome to CreditDesk**. A centred card: "Run your credits like a currency." Three numbered steps in subtle inner cards with round teal icon badges: "1. Connect usage and billing (Draftly demo data loaded)", "2. Set a margin floor per plan (default 60%)", "3. Review exchange rates below the floor". A full-width teal button "Open the exchange-rate table". Trust line underneath: "Illustrative prices · every number computed from usage · a human approves every change".
