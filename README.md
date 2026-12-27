# CreditDesk

**For teams that sell AI credits: see who a price change hurts before you ship it.**

**[Live demo](https://virajsangale10.github.io/creditdesk/)** · 2-minute guided tour, no login · **[Product doc](PRD.md)** · **[One-page case study](docs/case-study.html)**

Product and design by Viraj Sangale. Code written with Claude Code. All accounts, prices and usage are made up. No pricing team has tested it yet.

## The idea in one example

An AI writing app charges 12 credits for a research report. In September the AI model gets dearer. In October it starts using 40% more tokens. The credit price stays the same, so margin on that report falls from 63% to 40%.

CreditDesk shows three options: raise the price by 50%, send short questions to a cheaper model, or do both with a 33% rise. Then it shows which customers would see a sudden jump, and what happens if you roll it out in steps.

## What I got wrong, and changed

The first version treated the margin floor as a rule that could not bend. For all 24 loss-making customers it recommended a bill 2.5 to 9 times larger, and assumed nobody would leave.

- **23 of the 24** stop losing money if automatic drafts run on a cheaper model. Same bill, nothing paused. The (made-up) quality score drops from 92 to 86.
- **For the last one, account #117, every option hurts.** The app now suggests nothing and says to talk to the customer.
- **The cost:** 84% of revenue ends up above the margin floor, not the 95% I aimed for. I kept the target and report it as missed.

## What is real and what is not

| Real | Made up |
|---|---|
| The calculations, which run in your browser | The company, its 300 customers, all prices |
| The rules for options, bill jumps and rollout steps | Model quality scores (no model was tested) |
| | The trust score's weights (my judgement) |

There is **no AI in the app**. The rules suggest, a person approves, and all text comes from templates. Usage stays fixed, so no customer leaves after a price rise. That makes every "after" number a best case.

**"22 → 0" needs care.** It counts sudden jumps of more than 20% in one bill. With the staged rollout those 22 customers still end 38–48% higher, in smaller steps.

## Run it

```bash
cd app
npm install
npm test          # 70 tests
npm run eval      # four worked cases against a blunt option
npm run dev
```

The tests show the maths and rules do what I meant. I made the data and the answers, so they do not show that real customers would react this way.

## Files

```
app/src/engine/      cost, margin, fixes, rollout, forecast
app/src/config/      every price and limit, with a start date
app/tests/           tests
PRD.md               problem, choices, risks, what I would test
docs/case-study.html one-page case study
```
