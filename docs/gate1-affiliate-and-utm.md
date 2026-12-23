# Gate 1: affiliate disclosure and UTM tags

Decisions approved by Chris on Dec 22, 2026.

## Status

- The only affiliate program planned first is Kit. Chris applies.
- No paid link is live, and nothing may claim membership in a program until it is approved.
- UTM tags go live on both social lanes only after signup capture is merged and deployed.

## Disclosure copy

| Where | Text |
|-------|------|
| Top of a blog post with paid links | Some links in this post are paid links: Rewrite Labs gets a commission if you sign up through them. |
| Right after each paid link's text | (paid link) |
| Newsletter | Paid link: Rewrite Labs gets a commission if you sign up for Kit through it. Kit is the email tool we use; we don't run it. |
| Social | No paid links. If one is ever needed, the post starts with "Ad:". |

## Paid links in a blog post

Set the flag in the frontmatter. The template adds the top line.

```yaml
paidLinks: true
```

Write each paid link as HTML, because markdown links cannot carry `rel`:

```html
<a href="https://example.com/your-affiliate-url" rel="sponsored noopener">Kit</a> (paid link)
```

`npm run validate:blog` (in `content-site`) fails if the flag, the `rel` or the marker is missing.

## Placement rules

- No paid links in the daily feed (AI News Feed briefings).
- No paid links in the auto-queued daily social lane.
- Social posts link to the blog post, never straight to a paid link.

## UTM scheme

Lowercase, with hyphens.

| Parameter | Values |
|-----------|--------|
| `utm_source` | `x`, `threads`, `linkedin`, `instagram`, `newsletter` |
| `utm_medium` | `social`, `email` |
| `utm_campaign` | `daily-lane`, `weekly-lane`, `newsletter` |
| `utm_content` | `top`, `bottom`, `issue-N`. Only when one message has two links to the same page. |
| `utm_term` | unused |

Examples (built from the table above):

```
https://rewritelabs.io/blog/why-local-sites-fail-mobile-audits/?utm_source=x&utm_medium=social&utm_campaign=daily-lane
https://rewritelabs.io/blog/more-agents-is-not-a-tooling-strategy/?utm_source=linkedin&utm_medium=social&utm_campaign=weekly-lane
https://rewritelabs.io/blog/local-models-on-hardware-you-own/?utm_source=newsletter&utm_medium=email&utm_campaign=newsletter&utm_content=top
```

## What signup records

The browser keeps the first tagged page of a visit in `sessionStorage` (no cookie). On signup the server keeps only
the path and the five UTM parameters, stores them on the waitlist or newsletter record, adds `utm_source` to `source`
as `...:utm-x`, and sends the newsletter landing URL to Kit as `referrer`. Cloudflare Web Analytics ignores query
strings, so this is where attribution is read.

## Mini-audit subject

Posts with the `field-notes` topic, or `miniAudit: true` in frontmatter, get the call to action from the template, with the subject
`Free mini-audit (post-slug)`. Do not write the link into the post.

## Privacy page: add only after Kit approves the affiliate application

> Rewrite Labs is in affiliate programs for some tools we use, including Kit. Paid links are marked where they appear.
