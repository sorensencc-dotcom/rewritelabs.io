---
title: "Agent pull requests get fixed more often. Check their size first"
date: 2027-01-22
description: "A study of 200 public repositories found 29% of agent pull requests changed more than 500 lines, against 15% of human ones. Repository mix and size explain much of why agent code got fixed more. What to change at the merge gate."
topics: ["operator-notes", "ai-agents"]
image: "/img/blog/agent-pull-request-size.png"
imageAlt: "Infographic titled \"Check the size of the change.\" Three figures from Siddhant Khare's 2026 study of 200 public repositories. One: 29% of agent pull requests changed more than 500 lines, against 15% of human ones. Two: at equal repository and size, the gap in pull requests reverted or later fixed was 1.1 points, with an interval that includes zero. The raw rates were 13.7% for agents and 7.0% for humans. Three: in the same repository, agent pull requests with passing CI had 2.3 fewer per 100 reverted or later fixed. This is an association, not a cause."
miniAudit: true
relatedBriefings: ["2026-12-19"]
draft: false
---

In a study of 200 public repositories, [29% of agent pull requests changed more than 500 lines, against 15% of human ones](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). That difference, along with which repositories the agents worked in, explains much of why agent code got fixed more often.

[Siddhant Khare's study](https://siddhantkhare.com/writing/what-happens-after-an-agent-pull-request-merges) followed [66,767 agent pull requests and 17,822 human ones](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md), merged from September 1 to October 26, 2026. Each one was traced for 28 days. A "bad merge" in the study means the pull request was reverted, or a later fix changed the lines it added.

![Infographic titled "Check the size of the change." Three figures from Siddhant Khare's 2026 study of 200 public repositories. One: 29% of agent pull requests changed more than 500 lines, against 15% of human ones. Two: at equal repository and size, the gap in pull requests reverted or later fixed was 1.1 points, with an interval that includes zero. The raw rates were 13.7% for agents and 7.0% for humans. Three: in the same repository, agent pull requests with passing CI had 2.3 fewer per 100 reverted or later fixed. This is an association, not a cause.](/img/blog/agent-pull-request-size.png)

## The headline gap, and what is left of it

- Across all repositories, [13.7% of agent pull requests were bad merges, against 7.0% of human ones](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md).
- Comparing within the same repository, the [gap was 3.5 points](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md).
- Comparing within the same repository and size band, it was [1.1 points, with a 95% interval from minus 0.2 to plus 2.4](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). That interval includes zero.

Size does not settle everything. At equal repository and size, agent pull requests were still [more likely to have their lines changed again for any reason, by 7.1 points](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). [Fixes that named the pull request were also 1.7 points more common for agents, with an interval from 0.3 to 3.1](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md).

## Read the limits before you quote it

- A flag is not a proven bug. An audit [confirmed only 42% to 50% of flags as defects the pull request introduced](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md), and AI models did that audit. No person checked the labels. Weighted for this, the defect rates were [about 6% for agents and 3.5% for humans](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md).
- These are associations in popular public repositories. Your private codebase may behave differently.
- [87% of the agent pull requests carried a Claude Code marker](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md), so this says little about other tools.
- The author [builds a tool that records what coding agents do](https://siddhantkhare.com/writing/what-happens-after-an-agent-pull-request-merges), and says so.

## Review and CI

[Only 34% of agent pull requests got a human review before merge, against 59% of human ones](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). For agent pull requests, those with a human review [went bad about as often as those without](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). That does not show review is useless. Reviewers choose what to look at, and the study cannot say what more review would have caught. A human approval, a narrower signal, [did line up with fewer agent bad merges in the same repository, by 3.9 points](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). At equal size the gap was [2.8 points, with an interval that reaches just past zero](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md).

Passing CI did line up with fewer fixes. In the same repository, agent pull requests with passing CI had [2.3 fewer bad merges per 100](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md) than the rest.

## What to change at the merge gate

These are our recommendations, drawn partly from the study author's. None has been tested as a fix.

1. **Set a size budget.** Start at about [500 changed lines, the study's cutoff for "large"](https://github.com/Siddhant-K-code/agent-pr-studies/blob/main/agent-pr-rework/results/RESULTS.md). It is a reporting band, not a proven limit. Ask the agent to keep refactors, generated files and behavior changes in separate pull requests.
2. **Make CI required.** [Required status checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) block a merge while a check is failing or pending. A [merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) also tests a change against the ones ahead of it.
3. **Point reviewers at what CI cannot see.** Ask where the change runs, what calls it, and what happens on a different OS or configuration.
4. **Make fixes name what they fix.** "Fixes a regression from #1234" turns a hidden loop into something you can count.
5. **Keep the CI result.** GitHub [deletes checks and statuses after your retention period](https://github.blog/changelog/2026-10-01-actions-retention-now-covers-checks-runs-and-statuses/), at most 90 days for public repositories. If you audit merges later, record the result at merge.

## Measure your own

Take a month of merged pull requests that is at least 28 days old. Count the reverts and the fixes that name one of them. Compare agent and human changes within the same repository and the same size band. If your fixes rarely name their source, start there.

Review time is part of the cost of an agent. We covered how to [count babysitting hours](/blog/count-babysitting-hours/) and what [background agents need when nobody watches](/blog/background-agents-when-nobody-watches/).

Daily signals, free: [AI News Feed](/ai-news-feed/).
