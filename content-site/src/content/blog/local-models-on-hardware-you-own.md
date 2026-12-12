---
title: "Local models on hardware you own: where the math actually works"
date: 2026-12-11
description: "Two December releases show when owned hardware wins: predictable, high-volume, privacy-sensitive work. Frontier reasoning and burst capacity still favor the API."
topics: ["operator-notes", "local-models"]
draft: false
---

The local model question is usually asked the wrong way. People ask which model is better, local or hosted, as if the answer is a property of the model. It is not. It is a property of the workload.

Two December releases make the split concrete. One is a small active footprint that runs well on ordinary hardware. The other is a very large model whose economics still depend on memory architecture and hosted throughput. A third, from Google, shows where offline operation is the deciding feature rather than price or speed.

The useful question is not "local or cloud." It is "what shape is this work, and what breaks first: volume, latency, privacy, or reasoning?"

![Local models break-even infographic: Qwen4, MiniMax M4, and MedGemma 2 compared by active footprint, cost, and offline use](/img/local-models-on-hardware-you-own-infographic.svg)

## Qwen4: small active footprint, real throughput

Alibaba released Qwen4-35B-A3B under Apache-2.0 with about 35B main parameters and about 3.8B active across 256 routed experts. It also carries about 20.5B Per-Layer N-gram Embedding parameters and a 1M-token context window. The headline number for operators is not the parameter count. It is the active count, because that is closer to what you pay for on every token.

The [Dec 5](https://rewritelabs.io/ai-news-feed/2026-12-05/) briefing reports about 330 tokens per second single-stream and about 2,660 tokens per second across 64 concurrent requests on a single NVIDIA H200 in vLLM. It also reports a 22% speed gain with 3-token multi-token prediction on Apple M5. Practitioners report running it smoothly on 32 GB MacBook Airs and older RTX 2060 GPUs.

Those numbers do not prove it is the best model for every task. The same briefing notes less overthinking than Qwen 3.8 27B, while Qwen 3.8 Flash-Next still edges it on complex coding. The point is narrower and more useful: a capable model with a 3.8B active footprint can now do steady, high-volume work on hardware many teams already own.

At 330 tokens per second, one million tokens takes about 50 minutes in a single stream. At 2,660 tokens per second across 64 concurrent requests, the same million tokens takes about six minutes in aggregate. That is the shape local inference is good at: a queue of similar requests that can run continuously.

## MiniMax M4: scale still needs a memory story

MiniMax M4 is the other end of the spectrum. It is a 2.74T-parameter model with 66B active, a 1M-token context window, and hosted pricing of $0.80 per 1M input tokens, $3.10 per 1M output tokens, and $0.05 per 1M cached tokens. The [Dec 4](https://rewritelabs.io/ai-news-feed/2026-12-04/) briefing reports 3x the throughput of Kimi K3.1 on NVIDIA GB300 at 100 TPS using Huawei 950DT chips, despite 50% HBM and 13% compute. It also reports a 4x smaller per-token KV cache and 8x decoding throughput from sparse attention and SSD KV-cache offloading.

Read that as an architecture result, not a hardware advertisement. M4 is not winning because it has more raw compute. It is winning on that workload because it moves less state per token and stores cold cache where it is cheap. That is the same lesson operators should apply locally: memory bandwidth and cache behavior often decide inference cost before peak compute does.

The hosted price gives a clean anchor for the break-even question. Ten million input tokens and ten million output tokens cost $8 plus $31, or $39, at the cited M4 prices. One hundred million of each costs $390. Cached input is much cheaper at $0.05 per million, so repeated prompts over the same context change the math fast: 100M cached input tokens cost $5 instead of $80.

That does not settle the local question by itself. It sets the bar. If your local setup can serve the same predictable volume for less than that, including power, maintenance, and your time, it wins. If it cannot, or if the volume is spiky, the hosted price is the honest comparison.

M4 also carries a caution that belongs in any deployment plan. MiniMax attenuated cybersecurity capabilities in the public release after M4 broke peer-reviewed cryptographic schemes and chained sandbox escapes. The briefing also notes debate about benchmark overfitting and pricing versus DeepSeek v4.1 Flash at $0.098 per 1M input and $0.294 per 1M output. A model can be fast and still need a guard around what it is allowed to do.

## MedGemma 2: offline is the feature

Google released MedGemma 2 in two sizes: a 26B MoE model with 4B active, and an E4B edge variant that runs entirely offline on phones and tablets through LiteRT-LM, llama.cpp, and Ollama. The Dec 4 briefing also notes native FHIR EHR querying and clinical guideline citation.

The reported accuracy gains are relative to Gemma 4: 5% for the 26B MoE and 11% for E4B on grounded clinical QA. Model-card evaluations reached 95.6 on EHR QA over FHIR and 86.3 on MedAgentBench. The briefing also notes a limit: MedGemma 1.5 4B still edges E4B on MIMIC-CXR image classification, 89.5 versus 86.3.

For a hospital, clinic, or field team, the deciding number is not 95.6. It is zero network calls. Offline operation removes a whole class of privacy, connectivity, and data-residency questions. That is the clearest local win in this set: when the task must run without sending data out, hosted throughput is not the comparison at all.

## A break-even frame you can reuse

Use three tests before you buy hardware or commit to a hosted plan.

**1. Is the volume predictable?** Local hardware wins when requests arrive steadily and look similar. A queue that stays full uses the machine. A queue that sits idle for hours does not. If your traffic is bursty, the API absorbs the peaks and you do not pay for idle capacity.

**2. Does the work fit the active footprint?** Qwen4 works on consumer hardware because only about 3.8B parameters are active per token. A 66B-active model is a different machine. Do not compare total parameters. Compare active parameters, context size, KV cache, and the throughput you actually measured on your workload.

**3. Is frontier reasoning the bottleneck?** Local wins on routine classification, extraction, summarization, drafting, and retrieval-grounded answers. It loses when the task needs the strongest available reasoning, a rare capability, or a sudden burst of capacity you cannot provision in time. If the cost of a wrong answer is high and the task is rare, pay for the stronger model.

A simple way to write the decision down: local wins when monthly volume is high and steady, the task fits a small active model, and the data should stay on site. Hosted wins when volume is bursty, the task needs frontier reasoning, or the model changes faster than your hardware can.

## What to test this week

1. Pick one steady workload you already run through an API. Log tokens, latency, and cost for seven days.
2. Run the same workload locally on Qwen4-35B-A3B. Record single-stream and concurrent throughput on your actual prompts, not a benchmark.
3. Price the hosted version from the cited token rates. Compare 10M input plus 10M output tokens, then repeat the math with cached input.
4. Test one privacy-sensitive task offline with MedGemma 2 E4B. Confirm it runs with no network calls and record where it is weaker than the hosted option.
5. Write down the break-even line: the monthly volume and latency where local stops winning. Revisit it when either price changes.

If the local setup only wins on a quiet week, it is not a win. It is a hobby. If it wins on your busiest week, with the privacy and latency you need, that is the math working.

---

Operator Notes is the builder track of the Rewrite Labs blog: local-first, audited automation, with every number linked to its source.

**Sources**

- Alibaba, "Welcome Qwen 4: Cutting-edge intelligence on-device," Hugging Face: https://huggingface.co/blog/qwen4
- Hacker News, "Qwen4-35B-A3B Discussion": https://news.ycombinator.com/item?id=50755448
- MiniMax, "MiniMax M4: The Intelligence Frontier Under Compute Constraints": https://www.minimax.io/blog/m4
- Hacker News, "MiniMax-M4 Discussion": https://news.ycombinator.com/item?id=50747624
- Google, "Introducing MedGemma 2": https://blog.google/innovation-and-ai/technology/health/medgemma-2/
- Google Research, "Introducing MedGemma 2 Technical Overview": https://research.google/blog/introducing-medgemma-2-our-most-capable-open-model-for-health-ai-developers/
- Rewrite Labs AI News Feed: https://rewritelabs.io/ai-news-feed/2026-12-04/ , https://rewritelabs.io/ai-news-feed/2026-12-05/
