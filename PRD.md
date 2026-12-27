# CreditDesk: product doc

**By** Viraj Sangale · **Status:** working demo with made-up data, not tested with users · December 2026

## 1. The problem

Many AI products sell credits. What it costs to run each action changes when models or prices change, but the credit price usually does not. When a team corrects it, some customers see a sudden jump in their bill.

**What I have:** public articles. Cursor apologised in 2025 after a pricing change confused its users (TechCrunch). Articles by Chargebee and others put gross margin for AI products near 53%, against about 77% for other software.
**What I do not have:** a conversation with someone who sets these prices. So how they decide today, and whether they would pay for this, are guesses.

## 2. Who it is for

One person: the **head of product or pricing at a company that sells AI credits**. Finance and customer success use the result. They are not the user.

## 3. The main choice

| Option | Good | Bad | Decision |
|---|---|---|---|
| A calculator that finds the right price | Quick to build | Used a few times a year, and says nothing about who gets hurt | No |
| **Show the cost, the options and the customers affected before a change ships** | Covers the moment when things go wrong | Needs usage data for each customer | **Chosen** |
| Change prices automatically to protect margin | No work | Customers cannot plan, and trust is hard to win back | No |

**What I gave up:** margin. A gentle fix leaves some accounts below the target.

## 4. Rules for the design

1. Never recommend a fix that raises a bill, or cuts agent runs, by more than 20%. A person can still choose it, by signing their name.
2. If no fix is safe, say so.
3. Always show the harsher and the gentler option side by side.
4. Nothing reaches a customer without a person approving it.
5. Show customers the cost before a costly action, but not on every click.

## 5. What already exists

Stripe, Chargebee, Orb, Metronome and Lago measure usage and send invoices, and some model prices too. I have read about these but not used them, so I cannot say none of them previews who a change hurts. Checking that is the first job in the interviews.

## 6. Not building

- **Billing or metering.** Others do it well.
- **Automatic price changes.** See rule 4.
- **AI-written customer messages.** Templates are enough to test the idea.
- **Predicting who will leave.** That needs real data. Guessing it would make the numbers look better than they are.

## 7. What a self-review changed

| Before | What was wrong | After |
|---|---|---|
| "Recommended": $200 → about $1,800 a month for account #117 | It broke the product's own promise | Nothing recommended. Talk to the customer |
| Same kind of fix for all 24 loss-making accounts | I never compared it with a gentle option on its own merits | 23 of 24 stop losing money at the same bill |
| "Without shocking customers" | The same customers still pay 38–48% more in the end | "With fewer bill shocks", and the rise is shown |
| "AI proposes" | There is no AI | "The rules suggest" |
| "Public figures" for 8%, 61% and 34% | I chose those numbers | Labelled as my choice |

## 8. How I would know it works

Nothing is measured yet. First step: 5 people who set prices at companies that sell credits.

| Question | I would continue if |
|---|---|
| Tell me about your last price change | 3 of 5 did not know in advance who would be hit |
| What did you do about it? | 3 of 5 built a spreadsheet or lost customers |
| Would you accept "no safe fix" as an answer? | 4 of 5 find it useful, not annoying |
| Would you share usage data for a test? | At least 1 yes |

These limits are my own choice. **I would stop** if their billing tool already shows this.

## 9. Risks

| Risk | What I would do |
|---|---|
| The cheaper model is worse than the score says | Test real drafts side by side before any customer is moved |
| Customers leave after a price rise | Show it as an open question, and never count the extra revenue as certain |
| The trust score looks scientific | Label it as made up until it is tested with customers |
| Teams use it to hide price rises in small steps | Always show the final price in the message, not only the first step |
