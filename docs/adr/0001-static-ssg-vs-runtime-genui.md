# ADR-0001: Static SSG Core vs. Runtime GenUI / "Ask & Act" Isolation

- **Status:** Accepted
- **Date:** 2026-12-10
- **Repository:** `rewritelabs.io`

---

## Context

`rewritelabs.io` is positioned around an **"SEO Preservation Engine"** that eliminates client-side JavaScript hydration failures and crawler bot-blindness. In the current repository:

- Static pages (`website/index.html`, `website/case-study.html`, `website/privacy.html`) and compiled content (`/blog/*`, `/ai-news-feed/*`, `website/sitemap.xml`) are served as pre-rendered static assets from `website/`.
- `.github/workflows/site-checks.yml` enforces build-time parity via `node scripts/prerender-pages.mjs --check`, `npm run build`, and `git diff --exit-code -- ../website`.
- Dynamic backend behavior is limited to Cloudflare Pages Functions (`functions/api/waitlist.js`).
- No runtime Generative UI (GenUI) or "Ask & Act" conversational runtime exists in `rewritelabs-io` today.

Concurrent strategic roadmaps propose adding **"Ask & Act"** conversational modules and **Generative UI (GenUI)** that dynamically rearrange layouts based on referral or user context. Deploying runtime GenUI directly inside core marketing/content pages would re-introduce client-side JavaScript execution, hydration latency, layout shift (CLS), and crawler indexing gaps—directly contradicting the static SSG guarantee.

---

## Decision

1. **Zero-JS Static Core for Acquisition & Content Routes**
   - All marketing, documentation, and content routes (`/`, `/blog/*`, `/ai-news-feed/*`, `/case-study`, `/privacy`) **must remain 100% pre-rendered static HTML** compiled at build time (`website/` + Astro SSG).
   - Runtime GenUI layout mutation and blocking client-side hydration are **prohibited** on these routes.

2. **Explicit Isolation Boundaries for "Ask & Act" / GenUI**
   Any future "Ask & Act" or GenUI feature must be isolated behind one of two explicit boundaries:
   - **Dedicated App Route (`/app/*`):** A separate interactive surface isolated from core SEO/GEO landing pages, with its own bundle budget and `noindex` metadata where appropriate.
   - **Opt-In Post-LCP Island (Shadow-DOM Web Component):** Loaded asynchronously *after* Largest Contentful Paint (triggered by user interaction or `requestIdleCallback`), mounted inside an isolated Shadow DOM container with fixed reserved dimensions (zero CLS), and forbidden from mutating or replacing static primary DOM content.

3. **CI & Parity Guardrails**
   - Every change introducing interactive islands or `/app/*` routes must continue to pass `.github/workflows/site-checks.yml` (`prerender-pages.mjs --check`, `npm run build`, `git diff --exit-code -- ../website`).
   - Core static routes must remain fully readable and crawlable with JavaScript disabled.

---

## Consequences

- **Positive:** Preserves deterministic static HTML parity, search/AI crawler readability, and Core Web Vitals (LCP/CLS/INP) across all acquisition and briefing pages.
- **Positive:** Prevents accidental drift into client-side SPA hydration on `rewritelabs.io` while giving future interactive features a clear, non-breaking integration path.
- **Trade-off:** Referral-personalized or conversational UI cannot reshape core landing-page HTML on initial load; personalization on static routes must happen at build/edge-rewrite time or inside a post-LCP island.
