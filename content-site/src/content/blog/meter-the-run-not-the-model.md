---
title: "Cheaper tokens, bigger bills: meter the run, not the model"
date: 2026-12-25
description: "Token prices fell 84% this year. Agent bills did not follow, because the cost sits in how a run behaves, not in the price sheet. Here is what to meter instead."
topics: ["operator-notes", "agent-costs"]
image: "/img/blog/meter-the-run-not-the-model.png"
imageAlt: "Infographic titled \"Tokens got cheaper. Runs did not.\" Three figures. One: the average price per million paid tokens on OpenRouter fell 84%, from $0.88 to $0.14, between January and November 2026. Two: the same model run through eight coding harnesses used between 17.35 million and 48.23 million tokens per task, a 2.8x spread, while the top six scored within 1.31 points. Three: in one review window of Cockroach Labs' coding-agent pipeline, three issues spent $631 of $1,046. Sources: OpenRouter via Stripe, the MiniMax Code paper, Cockroach Labs."
draft: false
---

The price of a token fell hard in 2026. On OpenRouter, the average price per million paid tokens dropped 84%, from $0.88 in the first full week of January to $0.14 in the week of November 23, according to OpenRouter's year-end analysis on the Stripe blog.

Spend went the other way. Over the same months, paid spend grew 26x on open-weight models and more than 6x on closed-weight models.

Both facts hold at once because the unit people price is not the unit they pay for. You price the token. You pay for the run.

![Infographic titled "Tokens got cheaper. Runs did not." Three figures. One: the average price per million paid tokens on OpenRouter fell 84%, from $0.88 to $0.14, between January and November 2026. Two: the same model run through eight coding harnesses used between 17.35 million and 48.23 million tokens per task, a 2.8x spread, while the top six scored within 1.31 points. Three: in one review window of Cockroach Labs' coding-agent pipeline, three issues spent $631 of $1,046. Sources: OpenRouter via Stripe, the MiniMax Code paper, Cockroach Labs.](/img/blog/meter-the-run-not-the-model.png)

## Agents read a lot

In October 2026, the average agentic request on OpenRouter carried 86,200 tokens. Requests from keys that behave like a person carried about 3,500. An agent rereads its instructions, its tool output and its own earlier work on every turn. A cheaper token multiplied by a much larger request is not a smaller bill.

## Same model, different bill

MiniMax ran one model checkpoint through eight coding harnesses on 230 tasks. The top six harnesses scored within 1.31 points of each other, from 56.87% to 58.18%. Their raw token use per task ranged from 17.35M to 48.23M, nearly threefold. The model was identical. The run was not.

The authors are careful here: the score gap between their harness and the top scorer has a confidence interval that spans zero, so it does not prove the two are equivalent. The token spread is the finding that matters for a budget.

## A few runs eat the window

Cockroach Labs ran its agent pipeline, MOLT Sinai, for about five months. It consumed just over $135,000 in Claude tokens, around $84 per GitHub issue.

The average hides the tail. In one review window, three complex issues went nine, nine and seven rework rounds and consumed about $631 of the $1,046 the pipeline spent in that window. The fix that merged was a circuit breaker: once a pull request goes four consecutive rework rounds that each surface a new blocking finding, the reviewer must hand it off.

## Where the money hides

Happycapy screened 115 job candidates with 125 parallel agents for about $65. Cache writes were $40.85 of that, roughly 63%. Each parallel agent builds its own prompt cache, and no agent can reuse another's. The input and output rates on the price sheet were the small lines.

## What to meter instead

1. Cost per accepted result. Divide spend by work that shipped, not work attempted. Cockroach's roughly $84 per discharged issue is the right shape.
2. Tokens per task, by harness and setting. The same model can cost nearly three times as much depending on the wrapper.
3. Rework rounds, with a hard stop in code. A prompt that asks an agent to stop is a suggestion. A counter is a limit.
4. Cache writes against cache reads. Fan-out multiplies writes. Long single sessions earn reads.
5. The tail. Report your most expensive 5% of runs apart from the mean.

## Why we care

Rewrite Labs builds local-first, audited automation. The audit part is not decoration. A record of tokens, rework rounds and outcome for every run is what turns a falling price sheet into a bill you can predict.

Daily signals, free: [AI News Feed](/ai-news-feed/).
