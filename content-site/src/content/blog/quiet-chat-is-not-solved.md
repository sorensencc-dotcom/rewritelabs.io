---
title: "Chat widgets aren't dead. A quiet chat still isn't a solved one"
date: 2027-01-15
description: "Only 27% of customers would try a chatbot again after a bad experience, Gartner found. What a resolved chat can mean on your vendor's dashboard, and what to measure instead."
topics: ["operator-notes", "ai-agents"]
image: "/img/blog/quiet-chat-is-not-solved.png"
imageAlt: "Infographic titled \"A quiet chat is not a solved one.\" Three figures. One: 27% of customers would try a chatbot again after a negative experience, according to Gartner. Two: 7% used a chatbot or digital assistant in their most recent service interaction, according to Gartner. Three: a Fin resolution is counted when no further help is requested within 48 hours of the first answer, according to Intercom Help. Sources: Gartner and Intercom Help."
miniAudit: true
draft: false
---

Only [27% of customers say they would try a chatbot again after a negative experience](https://www.gartner.com/en/newsroom/press-releases/2026-09-02-gartner-finds-only-27-percent-of-customers-would-try-a-chatbot-again-after-a-negative-experience), Gartner reported after surveying 3,566 B2B and B2C customers in February and March 2026. If your website widget lets people down, few of them say they would give it a second chance.

The Gartner figures here are about customer service. They do not measure sales or lead capture widgets.

![Infographic titled "A quiet chat is not a solved one." Three figures. One: 27% of customers would try a chatbot again after a negative experience, according to Gartner. Two: 7% used a chatbot or digital assistant in their most recent service interaction, according to Gartner. Three: a Fin resolution is counted when no further help is requested within 48 hours of the first answer, according to Intercom Help. Sources: Gartner and Intercom Help.](/img/blog/quiet-chat-is-not-solved.png)

## Not dead, and not used much

We set out to write about dead chat widgets. The evidence we found does not say they are dead. It says use is low and has not moved.

- Gartner found that [use of company chatbots is statistically unchanged since 2022](https://www.gartner.com/en/newsroom/press-releases/2026-07-08-gartner-survey-finds-customers-are-three-times-more-likely-to-use-third-party-genai-than-company-provided-chatbots-for-customer-service).
- In the same research, customers were [about three times more likely to use third-party GenAI tools than a company's chatbot](https://www.gartner.com/en/newsroom/press-releases/2026-07-08-gartner-survey-finds-customers-are-three-times-more-likely-to-use-third-party-genai-than-company-provided-chatbots-for-customer-service) to resolve a service issue.
- [49% said they would have been willing to use a chatbot if the company had provided one, and 7% used a chatbot or digital assistant](https://www.gartner.com/en/newsroom/press-releases/2026-09-02-gartner-finds-only-27-percent-of-customers-would-try-a-chatbot-again-after-a-negative-experience) in their most recent service interaction. Some of that gap may be companies that offer none.

## What "resolved" can mean

The widget is the usual way to put AI on a website: paste a script, point it at your help pages, watch the dashboard. Before you trust the dashboard, read how your vendor defines a resolved chat.

Here is one definition in public. Intercom's Fin counts [a resolution](https://www.intercom.com/help/en/articles/8205718-fin-ai-agent-outcomes) when, after its last answer, the customer either confirms it helped or "exits the conversation without requesting further assistance". Intercom calls the second case an assumed resolution, and it bills both. The listed price for chat and email inside Intercom was $0.99 per resolution when we checked in December 2026.

The definition has limits. A greeting or an unanswered clarifying question does not count. If the customer comes back to the same conversation for more help within 48 hours of Fin's first answer, Intercom removes the charge. After 48 hours the outcome is final.

So the number includes people who got what they needed and left. It can also include people who gave up, emailed you, or bought elsewhere. Silence does not tell you which. Check your own vendor's wording, because another product may count differently.

## What to measure

These are our recommendations. We have no benchmark for any of them, so compare each one with your own last month.

1. **Confirmed and silent, separately.** Report chats where the customer said it worked apart from chats that only went quiet. Never add them into one headline.
2. **Came back anyway.** Count customers who opened a new chat, emailed or called about the same thing within 7 days.
3. **Left hanging.** Count chats where the last message is the customer's and nobody answered. Check nights and weekends first.
4. **Handoffs that landed.** For every chat passed to a person, record whether a person replied and how long it took.
5. **Read 20 quiet ones.** Pick them at random each week. Mark each as solved, not solved, or cannot tell.

## Keep it, shrink it or replace it

Gartner's advice is [reliability over reach](https://www.gartner.com/en/newsroom/press-releases/2026-09-02-gartner-finds-only-27-percent-of-customers-would-try-a-chatbot-again-after-a-negative-experience): start with issue types the bot resolves often, say what it can do, and widen only after that holds. The same release reports that [87% of customers say access to a human is essential](https://www.gartner.com/en/newsroom/press-releases/2026-09-02-gartner-finds-only-27-percent-of-customers-would-try-a-chatbot-again-after-a-negative-experience) when companies use GenAI in customer service.

- **Keep it** for the questions your 20 chats show it answers correctly.
- **Shrink it** when it handles a few topics well and guesses at the rest. Name those topics in the first message and offer a person for everything else.
- **Replace it** with a short form and a stated reply time when you cannot staff the handoff or nobody reads the transcripts.

Whichever you choose, keep a visible way to reach a person and pass along what the customer already typed. Count the hours your team spends cleaning up after the bot too. We covered how to [count babysitting hours](/blog/count-babysitting-hours/) in an earlier post.

Daily signals, free: [AI News Feed](/ai-news-feed/).
