---
title: "Background agents: plan for the run nobody watches"
date: 2027-01-08
description: "A scheduled agent can stop without an error, run twice, or act on old state. What to hand it, which four guardrails to set first, and how to notice when it goes quiet."
topics: ["operator-notes", "ai-agents"]
image: "/img/blog/background-agents-when-nobody-watches.png"
imageAlt: "Infographic titled \"Nobody is watching the run.\" Three figures. One: Claude Code users accepted 93% of manual permission prompts, according to Anthropic. Two: 60 days with no repository activity and GitHub disables scheduled workflows in a public repository. Three: 360 minutes is the default time a GitHub Actions job can run before it is cancelled. Sources: Anthropic and GitHub Docs."
miniAudit: true
draft: false
---

A background agent is one you start on a schedule or a trigger and then leave alone. That is the value, and it is also the problem. When a chat goes wrong, you see it. When a 3 a.m. job goes wrong, you find out from whatever it did, or from whatever it quietly stopped doing.

So decide what happens when nobody is watching before you schedule anything.

![Infographic titled "Nobody is watching the run." Three figures. One: Claude Code users accepted 93% of manual permission prompts, according to Anthropic. Two: 60 days with no repository activity and GitHub disables scheduled workflows in a public repository. Three: 360 minutes is the default time a GitHub Actions job can run before it is cancelled. Sources: Anthropic and GitHub Docs.](/img/blog/background-agents-when-nobody-watches.png)

## What to hand it

Good background work has three properties. A wrong result is cheap to undo, the result can be checked against something, and running it twice does no harm.

- Hand over: scheduled checks, summaries, triage, reconciliation reports, first drafts.
- Keep: sending to a customer, spending money, publishing, deleting, merging.

The second list is not off limits to the agent. It can prepare every item on it. It just cannot finish one. We use a draft, approve, queue pattern: the agent writes, a person approves, and only approved items go out.

## Four guardrails

### Approval gates on few actions

Gate the actions you cannot take back, and only those. Anthropic reports that Claude Code users [accept 93% of manual permission prompts](https://www.anthropic.com/research/claude-code-auto-mode). A prompt you nearly always accept is easy to stop reading.

Do not assume an automated reviewer closes the gap. In the same post, Anthropic's classifier missed 17% of real overeager actions, the ones that went past what the user had authorized. Put the hard limit where the agent cannot argue with it: in permissions, not in the prompt.

### Evidence with every result

Require each run to leave proof that a person can check in a minute: what it read, what it changed, the command or link that shows it, and what it skipped. "Done" is not evidence. A run with nothing to report should say what it checked.

### A dead man's switch

An error alert only fires if something runs long enough to raise an error. A dead man's switch works the other way round. The job reports in when it succeeds, and you get an alert [when the report does not arrive on time](https://healthchecks.io/docs/). Put the switch somewhere other than the machine that runs the job.

### A meter with a stop

Last month we argued that you should [meter the run, not the model](/blog/meter-the-run-not-the-model/). Background runs are where that matters most, because nobody is there to notice a loop.

Schedules multiply. A job every 10 minutes is 144 runs a day and 4,320 in 30 days. Record cost, turns and outcome for every run, and cap each one:

- Time. A GitHub Actions job [runs up to 360 minutes by default](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idtimeout-minutes) before it is cancelled. Set `timeout-minutes` far lower.
- Turns and money. Claude Code's non-interactive mode has [`--max-turns` and `--max-budget-usd`](https://code.claude.com/docs/en/cli-reference). The budget flag checks an estimate, and spend can pass the cap, so leave headroom.

## Three ways it fails

### Silent death

The job stops and nothing tells you.

- GitHub says scheduled workflows [can be delayed under high load, and some queued jobs may be dropped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). In a public repository, they are also disabled after 60 days with no repository activity.
- A recurring task scheduled inside a Claude Code session [expires 30 days after you create it](https://code.claude.com/docs/en/scheduled-tasks), and it only fires while Claude Code is running.

Fix: the dead man's switch.

### Stale state

The job runs, but on an old picture of the world. After an outage, a Kubernetes CronJob [starts a job only for the most recent schedule it missed](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/). The earlier ones never run, however many there were. A job that only looks at "the last hour" will skip everything from the outage.

Fix: save a checkpoint after each success and resume from it. Before acting, read the current state again.

### Duplicate work

The same Kubernetes page says there are cases where [two jobs might be created for one scheduled time, or none](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/), and that jobs should be idempotent. Idempotent means a second run changes nothing.

Fix: give each unit of work an ID. Mark it started before you act and done after. Skip anything done, and send anything started but not done to a person. For a message, that is the difference between one email and two.

## Before you schedule it

1. What is the worst thing this job can do, and what stops it?
2. What proof does each run leave?
3. Who hears about it if it does not run?
4. What is the most one run can cost in time, turns and money?
5. What happens if it runs twice?

If you cannot answer one of these, keep the job in front of you until you can.

Daily signals, free: [AI News Feed](/ai-news-feed/).
