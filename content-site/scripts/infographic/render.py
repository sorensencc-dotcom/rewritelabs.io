#!/usr/bin/env python3
"""Rewrite Labs daily briefing infographic renderer (Playwright Chromium).

Renders deterministic 1600x900 PNGs using the self-hosted Rewrite Labs palette
and typography. Supports two templates sharing one strict JSON input contract:
  - big-number: hero-scale lead figure + 2 supporting stat blocks + tradeoff callout
  - bars: compact hero band with lead figure + before/after bar comparison + 3 stat blocks

Template rotation is deterministic by date (day-of-year parity):
  - even day-of-year -> big-number
  - odd day-of-year  -> bars (falls back deterministically to big-number when no
                        paired comparison bars are present in tradeoff.charts)

Canonical input JSON contract:
  {
    "date": "YYYY-MM-DD",
    "lead_theme": "...",
    "headline": "...",
    "headline_highlight": "...",           # optional
    "date_display": "Mon Dec 21, 2026",    # optional
    "stats": [                             # exactly 3 entries
      { "eyebrow": "...", "value": "...", "caption": "..." },
      { "eyebrow": "...", "value": "...", "caption": "...", "lines": [...] },
      { "eyebrow": "...", "value": "...", "caption": "..." }
    ],
    "secondary": [ { "chip": "...", "text": "..." } ],
    "tradeoff": {
      "label": "Tradeoff:",
      "text": "...",
      "charts": [ ... ]                    # optional paired bars for `bars` template
    },
    "source_label": "Source: ...",
    "briefing_url": "https://rewritelabs.io/ai-news-feed/YYYY-MM-DD/",
    "footer_line": "rewritelabs.io/ai-news-feed",  # optional
    "verified_substrings": ["..."],        # optional extra verbatim checks
    "forbidden_chars": ["#", "!"]          # optional, defaults to ["#", "!"]
  }

Hard fallback contract: any gate failure removes any generated PNG, writes
status="failed" in the manifest with errors, and exits non-zero.
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import hashlib
import html
import json
import re
import struct
import sys
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_FONTS_DIR = REPO_ROOT / "website" / "fonts"
EXPECTED_FONTS = [
    "Host Grotesk 400",
    "Host Grotesk 500",
    "Atkinson Hyperlegible Mono 400",
    "Atkinson Hyperlegible Mono 500",
]
TARGET_W = 1600
TARGET_H = 900
THUMB_W = 400
THUMB_H = 225


def esc(value: str) -> str:
    return html.escape(str(value), quote=True)


def normalize_ws(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def format_date_display(date_str: str) -> str:
    d = dt.date.fromisoformat(date_str)
    return f"{d.strftime('%a %b')} {d.day}, {d.year}"


def select_template(date_str: str, requested: str, has_charts: bool) -> tuple[str, str]:
    """Deterministically choose template by day-of-year parity."""
    if requested in ("big-number", "bars"):
        if requested == "bars" and not has_charts:
            return "big-number", "forced_bars_fallback_no_charts"
        return requested, "explicit"
    d = dt.date.fromisoformat(date_str)
    doy = d.timetuple().tm_yday
    if doy % 2 == 0:
        return "big-number", f"doy_{doy}_even"
    if has_charts:
        return "bars", f"doy_{doy}_odd"
    return "big-number", f"doy_{doy}_odd_fallback_no_charts"


def format_headline(headline: str, highlight: str) -> str:
    if highlight and highlight in headline:
        before, after = headline.split(highlight, 1)
        return f'{esc(before)}<span class="accent">{esc(highlight)}</span>{esc(after)}'
    return esc(headline)


def brand_mark_svg(size: int = 24) -> str:
    return (
        f'<svg viewBox="0 0 32 32" width="{size}" height="{size}" aria-hidden="true">'
        '<rect x="1" y="1" width="30" height="30" rx="7" fill="#14191f" stroke="#35404e" stroke-width="1.2"></rect>'
        '<rect x="7" y="9" width="13" height="3" rx="1.5" fill="#6cb4ee"></rect>'
        '<path d="M5.5 14.5L23 7.5" stroke="#f1f4f7" stroke-width="1.75" stroke-linecap="round" fill="none"></path>'
        '<rect x="7" y="18" width="18" height="4" rx="2" fill="#e8b85a"></rect>'
        "</svg>"
    )


def font_faces_css(fonts_dir: Path) -> str:
    base = fonts_dir.resolve().as_uri()
    return f"""
  @font-face {{
    font-family: 'Host Grotesk';
    font-style: normal;
    font-weight: 400;
    src: url('{base}/host-grotesk-400-latin.woff2') format('woff2');
  }}
  @font-face {{
    font-family: 'Host Grotesk';
    font-style: normal;
    font-weight: 500;
    src: url('{base}/host-grotesk-500-latin.woff2') format('woff2');
  }}
  @font-face {{
    font-family: 'Atkinson Hyperlegible Mono';
    font-style: normal;
    font-weight: 400;
    src: url('{base}/atkinson-mono-400-latin.woff2') format('woff2');
  }}
  @font-face {{
    font-family: 'Atkinson Hyperlegible Mono';
    font-style: normal;
    font-weight: 500;
    src: url('{base}/atkinson-mono-500-latin.woff2') format('woff2');
  }}
"""


def base_css(fonts_dir: Path) -> str:
    return font_faces_css(fonts_dir) + """
  :root {
    --bg: #0d1013;
    --surface: #14191f;
    --surface-2: #192028;
    --rule: #252d37;
    --rule-2: #35404e;
    --ink: #f1f4f7;
    --ink-2: #c9d1da;
    --muted: #8f9aa6;
    --amber: #e8b85a;
    --amber-border: rgba(232, 184, 90, 0.42);
    --cool: #6cb4ee;
    --cool-soft: rgba(108, 180, 238, 0.12);
    --cool-border: rgba(108, 180, 238, 0.34);
    --bad: #e37464;
    --bad-text: #f3a195;
    --bad-surface: #1b1313;
    --bad-border: rgba(227, 116, 100, 0.46);
    --bar-muted: #647282;
    --font-sans: 'Host Grotesk', system-ui, sans-serif;
    --font-mono: 'Atkinson Hyperlegible Mono', ui-monospace, monospace;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1600px;
    height: 900px;
    overflow: hidden;
    background: var(--bg);
    color: var(--ink);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    position: relative;
    width: 1600px;
    height: 900px;
    padding: 34px 56px 30px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background:
      radial-gradient(920px 440px at 88% -6%, rgba(232, 184, 90, 0.085), transparent 64%),
      radial-gradient(760px 380px at 6% 106%, rgba(108, 180, 238, 0.055), transparent 62%),
      var(--bg);
  }
  .top-rule {
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 3px;
    background: linear-gradient(90deg, var(--amber) 0%, rgba(232, 184, 90, 0.25) 48%, var(--rule) 100%);
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--rule);
  }
  .brand { display: flex; align-items: center; gap: 11px; }
  .wordmark { font-size: 18px; font-weight: 500; letter-spacing: -0.015em; color: var(--ink); }
  .wordmark span { color: var(--muted); }
  .header-sep { width: 1px; height: 15px; background: var(--rule-2); margin: 0 4px; }
  .header-label { font-size: 15px; color: var(--muted); }
  .date-chip {
    font-family: var(--font-mono);
    font-size: 13.5px;
    color: var(--ink-2);
    padding: 5px 12px;
    border-radius: 6px;
    background: var(--surface);
    border: 1px solid var(--rule-2);
  }
  .kicker {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--amber);
  }
  .kicker-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--amber); }
  .accent { color: var(--amber); font-family: var(--font-mono); font-weight: 500; letter-spacing: -0.04em; }
  .card {
    position: relative;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 14px;
    padding: 26px 30px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
  }
  .card--lead {
    background: linear-gradient(180deg, rgba(232, 184, 90, 0.075) 0%, var(--surface) 60%);
    border-color: var(--amber-border);
  }
  .card--lead::before {
    content: ''; position: absolute; top: 0; left: 0; right: 0; height: 4px; background: var(--amber);
  }
  .card--cool::before {
    content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: var(--cool);
  }
  .eyebrow {
    font-family: var(--font-mono);
    font-size: 12.5px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .card--lead .eyebrow { color: var(--amber); }
  .card--cool .eyebrow { color: var(--cool); }
  .tradeoff-panel {
    position: relative;
    background: linear-gradient(180deg, rgba(227, 116, 100, 0.08) 0%, var(--bad-surface) 100%);
    border: 1px solid var(--bad-border);
    border-radius: 14px;
    overflow: hidden;
  }
  .tradeoff-panel::before {
    content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 5px; background: var(--bad);
  }
  .coral-label {
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--bad);
    margin-right: 6px;
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 16px;
    border-top: 1px solid var(--rule);
  }
  .source { font-size: 15px; color: var(--muted); }
  .url { font-family: var(--font-mono); font-size: 15px; color: var(--ink-2); }
"""


def validate_contract(data: dict) -> list[str]:
    errs: list[str] = []
    for key in ("date", "lead_theme", "headline", "stats", "tradeoff", "source_label", "briefing_url"):
        if not data.get(key):
            errs.append(f"missing_required_field: {key}")
    date_val = str(data.get("date", ""))
    if date_val:
        try:
            dt.date.fromisoformat(date_val)
        except ValueError:
            errs.append(f"invalid_date: {date_val}")
    stats = data.get("stats")
    if not isinstance(stats, list) or len(stats) != 3:
        errs.append(f"invalid_stats_count: expected 3, got {len(stats) if isinstance(stats, list) else type(stats).__name__}")
    else:
        for i, st in enumerate(stats):
            if not isinstance(st, dict) or not st.get("eyebrow") or not (st.get("value") or st.get("lines")):
                errs.append(f"invalid_stat_entry: stats[{i}]")
    tradeoff = data.get("tradeoff")
    if not isinstance(tradeoff, dict) or not tradeoff.get("text"):
        errs.append("invalid_tradeoff: tradeoff.text is required")
    return errs


def giant_num_size(value: str) -> int:
    n = len(value)
    if n <= 4:
        return 158
    if n <= 6:
        return 126
    if n <= 8:
        return 102
    return 82


def ctx_num_size(value: str, compact: bool = False) -> int:
    n = len(value)
    if compact:
        if n <= 4:
            return 46
        if n <= 7:
            return 38
        return 30
    if n <= 4:
        return 64
    if n <= 7:
        return 50
    if n <= 10:
        return 40
    return 32


def render_stat_body(stat: dict, variant: str) -> str:
    """Render stat[1] (stacked lines or single value) or stat[2]."""
    if stat.get("lines"):
        cls_line = "price-line-b" if variant == "b" else "price-line"
        cls_num = "price-num-b" if variant == "b" else "price-num"
        cls_lbl = "price-lbl-b" if variant == "b" else "price-label"
        cls_note = "price-note-b" if variant == "b" else "price-note"
        rows = "".join(
            f'<div class="{cls_line}"><span class="{cls_num}">{esc(ln["value"])}</span>'
            f'<span class="{cls_lbl}">{esc(ln["label"])}</span></div>'
            for ln in stat["lines"]
        )
        note = f'<div class="{cls_note}">{esc(stat["note"])}</div>' if stat.get("note") else ""
        return f'<div class="price-stack">{rows}</div>{note}' if variant == "a" else f"{rows}{note}"

    val = str(stat.get("value", ""))
    cap = str(stat.get("caption", ""))
    if variant == "b":
        sz = ctx_num_size(val, compact=True)
        return f'<div class="ctx-row"><span class="ctx-num-b" style="font-size:{sz}px">{esc(val)}</span><span class="ctx-lbl-b">{esc(cap)}</span></div>'
    sz = ctx_num_size(val, compact=False)
    return f'<div class="ctx-num" style="font-size:{sz}px">{esc(val)}</div><div class="ctx-label">{esc(cap)}</div>'


def render_big_number_html(data: dict, fonts_dir: Path) -> str:
    hero, stat2, stat3 = data["stats"]
    secondary = data.get("secondary") or []
    tradeoff = data["tradeoff"]
    date_display = data.get("date_display") or format_date_display(data["date"])
    footer_line = data.get("footer_line") or "rewritelabs.io/ai-news-feed"
    highlight = data.get("headline_highlight") or str(hero.get("value", ""))
    secondary_html = ""
    if secondary:
        joined = " · ".join(esc(item["text"]) for item in secondary)
        secondary_html = f'<p class="effort-strip">{joined}</p>'
    hero_sz = giant_num_size(str(hero["value"]))
    stat2_col = "1.08fr" if stat2.get("lines") else "0.86fr"
    stat3_col = "0.62fr" if len(str(stat3.get("value", ""))) <= 4 else "0.84fr"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Rewrite Labs — {esc(data['lead_theme'])} (Big Number)</title>
<style>
{base_css(fonts_dir)}
  .main-a {{
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 24px;
    padding: 32px 0 26px;
  }}
  .hero-split {{
    display: grid;
    grid-template-columns: 1.24fr 0.96fr;
    gap: 36px;
    align-items: stretch;
    flex: 1;
  }}
  .hero-copy {{
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 20px;
    padding-right: 8px;
  }}
  .headline-a {{
    font-size: 62px;
    font-weight: 500;
    line-height: 1.05;
    letter-spacing: -0.036em;
    color: var(--ink);
  }}
  .effort-strip {{
    margin-top: 6px;
    padding-top: 16px;
    border-top: 1px solid var(--rule);
    font-size: 17.5px;
    line-height: 1.42;
    color: var(--ink-2);
  }}
  .hero-card {{
    justify-content: center;
    align-items: flex-start;
    padding: 34px 40px;
    gap: 14px;
  }}
  .hero-card .eyebrow {{
    font-size: 14px;
    letter-spacing: 0.1em;
  }}
  .giant-num {{
    font-family: var(--font-mono);
    font-size: {hero_sz}px;
    font-weight: 500;
    line-height: 0.94;
    letter-spacing: -0.06em;
    color: var(--amber);
    font-variant-numeric: tabular-nums slashed-zero;
  }}
  .hero-caption {{
    font-size: 24px;
    line-height: 1.28;
    color: var(--ink-2);
    max-width: 24ch;
  }}
  .bottom-a {{
    display: grid;
    grid-template-columns: {stat2_col} {stat3_col} 1.3fr;
    gap: 20px;
    height: 202px;
  }}
  .price-stack {{
    display: flex;
    flex-direction: column;
    gap: 5px;
  }}
  .price-line {{
    display: flex;
    align-items: baseline;
    gap: 10px;
  }}
  .price-num {{
    font-family: var(--font-mono);
    font-size: 36px;
    font-weight: 500;
    line-height: 1.06;
    letter-spacing: -0.035em;
    color: var(--ink);
    font-variant-numeric: tabular-nums slashed-zero;
  }}
  .price-label {{ font-size: 18px; color: var(--ink-2); }}
  .price-note {{ font-size: 15.5px; color: var(--muted); }}
  .ctx-num {{
    font-family: var(--font-mono);
    font-size: 64px;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.045em;
    color: var(--ink);
    font-variant-numeric: tabular-nums slashed-zero;
  }}
  .ctx-label {{ font-size: 18px; line-height: 1.3; color: var(--ink-2); }}
  .tradeoff-a {{
    padding: 24px 30px 24px 34px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 12px;
  }}
  .tradeoff-a-copy {{
    font-size: 21px;
    line-height: 1.38;
    color: #f5e6e4;
  }}
</style>
</head>
<body>
<div class="canvas">
  <div class="top-rule"></div>
  <header class="header">
    <div class="brand">
      {brand_mark_svg(24)}
      <div class="wordmark">Rewrite <span>Labs</span></div>
      <div class="header-sep"></div>
      <div class="header-label">Daily AI Briefing</div>
    </div>
    <div class="date-chip">{esc(date_display)}</div>
  </header>

  <main class="main-a">
    <section class="hero-split">
      <div class="hero-copy">
        <div class="kicker"><span class="kicker-dot"></span>{esc(data['lead_theme'])}</div>
        <h1 class="headline-a">{format_headline(data['headline'], highlight)}</h1>
        {secondary_html}
      </div>

      <article class="card card--lead hero-card">
        <div class="eyebrow">{esc(hero['eyebrow'])}</div>
        <div class="giant-num">{esc(hero['value'])}</div>
        <div class="hero-caption">{esc(hero.get('caption', ''))}</div>
      </article>
    </section>

    <section class="bottom-a">
      <article class="card card--cool">
        <div class="eyebrow">{esc(stat2['eyebrow'])}</div>
        {render_stat_body(stat2, 'a')}
      </article>

      <article class="card">
        <div class="eyebrow">{esc(stat3['eyebrow'])}</div>
        {render_stat_body(stat3, 'a')}
      </article>

      <article class="tradeoff-panel tradeoff-a">
        <p class="tradeoff-a-copy"><span class="coral-label">{esc(tradeoff.get('label', 'Tradeoff:'))}</span> {esc(tradeoff['text'])}</p>
      </article>
    </section>
  </main>

  <footer class="footer">
    <div class="source">{esc(data['source_label'])}</div>
    <div class="url">{esc(footer_line)}</div>
  </footer>
</div>
</body>
</html>
"""


def render_bars_html(data: dict, fonts_dir: Path) -> str:
    hero, stat2, stat3 = data["stats"]
    secondary = data.get("secondary") or []
    tradeoff = data["tradeoff"]
    date_display = data.get("date_display") or format_date_display(data["date"])
    footer_line = data.get("footer_line") or "rewritelabs.io/ai-news-feed"
    highlight = data.get("headline_highlight") or str(hero.get("value", ""))
    badge_sz = min(102, giant_num_size(str(hero["value"])))

    charts_html = []
    for chart in tradeoff.get("charts") or []:
        max_val = max(b["numeric"] for b in chart["bars"])
        rows_html = []
        for bar in chart["bars"]:
            pct = (bar["numeric"] / max_val) * 100.0 if max_val else 0.0
            fill_cls = f"bar-fill--{esc(bar['tone'])}"
            val_cls = "bar-val--bad" if bar["tone"] == "bad" else ""
            rows_html.append(
                f'<div class="bar-row">'
                f'<span class="bar-tag">{esc(bar["tag"])}</span>'
                f'<div class="bar-track"><div class="bar-fill {fill_cls}" style="width: {pct:.2f}%;"></div></div>'
                f'<span class="bar-val {val_cls}">{esc(bar["value"])}</span>'
                f"</div>"
            )
        charts_html.append(
            f'<div class="chart-group">'
            f'<div class="chart-title">{esc(chart["title"])}</div>'
            + "".join(rows_html)
            + "</div>"
        )

    secondary_card_html = ""
    if secondary:
        rows = "".join(
            f'<div class="effort-row"><span class="chip">{esc(item.get("chip", "note"))}</span>'
            f'<span class="effort-text">{esc(item["text"])}</span></div>'
            for item in secondary
        )
        secondary_card_html = (
            '<article class="card side-card">'
            f'<div class="eyebrow">{esc(data.get("secondary_eyebrow", "Additional Context"))}</div>'
            f'<div class="effort-list">{rows}</div>'
            "</article>"
        )

    side_rows = "1.05fr 0.72fr 1.25fr" if secondary else "1.2fr 1fr"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Rewrite Labs — {esc(data['lead_theme'])} (Before/After Bars)</title>
<style>
{base_css(fonts_dir)}
  .main-b {{
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 0 16px;
    min-height: 0;
  }}
  .hero-b {{
    display: grid;
    grid-template-columns: 1fr 370px;
    gap: 28px;
    align-items: center;
  }}
  .hero-b-left {{
    display: flex;
    flex-direction: column;
    gap: 10px;
  }}
  .headline-b {{
    font-size: 50px;
    font-weight: 500;
    line-height: 1.07;
    letter-spacing: -0.034em;
    color: var(--ink);
  }}
  .hero-badge {{
    padding: 18px 26px;
    align-items: flex-start;
    gap: 6px;
  }}
  .badge-num {{
    font-family: var(--font-mono);
    font-size: {badge_sz}px;
    font-weight: 500;
    line-height: 0.94;
    letter-spacing: -0.055em;
    color: var(--amber);
    font-variant-numeric: tabular-nums slashed-zero;
  }}
  .badge-caption {{
    font-size: 15.5px;
    line-height: 1.3;
    color: var(--ink-2);
  }}
  .split-b {{
    flex: 1;
    display: grid;
    grid-template-columns: 1.24fr 0.76fr;
    gap: 22px;
    min-height: 0;
  }}
  .bars-panel {{
    padding: 28px 34px 28px 38px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 18px;
  }}
  .chart-stack {{
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 26px;
  }}
  .chart-group {{
    display: flex;
    flex-direction: column;
    gap: 12px;
  }}
  .chart-group + .chart-group {{
    padding-top: 22px;
    border-top: 1px solid rgba(227, 116, 100, 0.22);
  }}
  .chart-title {{
    font-size: 16.5px;
    font-weight: 500;
    color: #e4ccc8;
  }}
  .bar-row {{
    display: grid;
    grid-template-columns: 78px 1fr 122px;
    align-items: center;
    gap: 16px;
  }}
  .bar-tag {{
    font-family: var(--font-mono);
    font-size: 15px;
    color: #cbb5b1;
  }}
  .bar-track {{
    height: 36px;
    background: rgba(255, 255, 255, 0.06);
    border-radius: 6px;
    overflow: hidden;
  }}
  .bar-fill {{ height: 100%; border-radius: 6px; }}
  .bar-fill--muted {{ background: var(--bar-muted); }}
  .bar-fill--cool {{ background: var(--cool); }}
  .bar-fill--bad {{ background: var(--bad); }}
  .bar-val {{
    font-family: var(--font-mono);
    font-size: 32px;
    font-weight: 500;
    color: var(--ink);
    text-align: right;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }}
  .bar-val--bad {{ color: var(--bad-text); }}
  .bars-caption {{
    padding-top: 16px;
    border-top: 1px solid rgba(227, 116, 100, 0.26);
    font-size: 17.5px;
    line-height: 1.38;
    color: #f4e6e4;
  }}
  .side-stack {{
    display: grid;
    grid-template-rows: {side_rows};
    gap: 12px;
    min-height: 0;
  }}
  .side-card {{
    padding: 16px 24px;
    justify-content: center;
    gap: 6px;
  }}
  .price-line-b {{
    display: flex;
    align-items: baseline;
    gap: 10px;
  }}
  .price-num-b {{
    font-family: var(--font-mono);
    font-size: 32px;
    font-weight: 500;
    letter-spacing: -0.035em;
    color: var(--ink);
    font-variant-numeric: tabular-nums slashed-zero;
  }}
  .price-lbl-b {{ font-size: 17px; color: var(--ink-2); }}
  .price-note-b {{ font-size: 15px; color: var(--muted); }}
  .ctx-row {{
    display: flex;
    align-items: baseline;
    gap: 14px;
  }}
  .ctx-num-b {{
    font-family: var(--font-mono);
    font-size: 46px;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.04em;
    color: var(--ink);
    font-variant-numeric: tabular-nums slashed-zero;
  }}
  .ctx-lbl-b {{ font-size: 17px; line-height: 1.25; color: var(--ink-2); }}
  .effort-list {{
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 2px;
  }}
  .effort-row {{
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }}
  .chip {{
    flex-shrink: 0;
    margin-top: 3px;
    padding: 2px 8px;
    border-radius: 4px;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--cool);
    background: var(--cool-soft);
    border: 1px solid var(--cool-border);
  }}
  .effort-text {{
    font-size: 16.5px;
    line-height: 1.35;
    color: var(--ink-2);
  }}
</style>
</head>
<body>
<div class="canvas">
  <div class="top-rule"></div>
  <header class="header">
    <div class="brand">
      {brand_mark_svg(24)}
      <div class="wordmark">Rewrite <span>Labs</span></div>
      <div class="header-sep"></div>
      <div class="header-label">Daily AI Briefing</div>
    </div>
    <div class="date-chip">{esc(date_display)}</div>
  </header>

  <main class="main-b">
    <section class="hero-b">
      <div class="hero-b-left">
        <div class="kicker"><span class="kicker-dot"></span>{esc(data['lead_theme'])}</div>
        <h1 class="headline-b">{format_headline(data['headline'], highlight)}</h1>
      </div>
      <article class="card card--lead hero-badge">
        <div class="badge-num">{esc(hero['value'])}</div>
        <div class="badge-caption">{esc(hero.get('caption', ''))}</div>
      </article>
    </section>

    <section class="split-b">
      <article class="tradeoff-panel bars-panel">
        <div class="chart-stack">
          {''.join(charts_html)}
        </div>
        <p class="bars-caption"><span class="coral-label">{esc(tradeoff.get('label', 'Tradeoff:'))}</span> {esc(tradeoff['text'])}</p>
      </article>

      <div class="side-stack">
        <article class="card card--cool side-card">
          <div class="eyebrow">{esc(stat2['eyebrow'])}</div>
          {render_stat_body(stat2, 'b')}
        </article>

        <article class="card side-card">
          <div class="eyebrow">{esc(stat3['eyebrow'])}</div>
          {render_stat_body(stat3, 'b')}
        </article>

        {secondary_card_html}
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="source">{esc(data['source_label'])}</div>
    <div class="url">{esc(footer_line)}</div>
  </footer>
</div>
</body>
</html>
"""


def collect_verified_substrings(data: dict) -> list[str]:
    phrases: list[str] = []
    def add(val: str) -> None:
        if val and val not in phrases:
            phrases.append(val)

    for st in data.get("stats") or []:
        if st.get("lines"):
            for ln in st["lines"]:
                if ln.get("value"):
                    add(str(ln["value"]))
        elif st.get("value"):
            add(str(st["value"]))
    for chart in (data.get("tradeoff") or {}).get("charts") or []:
        for bar in chart.get("bars") or []:
            if bar.get("value"):
                add(str(bar["value"]))
    for phrase in data.get("verified_substrings") or []:
        add(str(phrase))
    return phrases


def build_alt_text(data: dict, template: str) -> str:
    hero, stat2, stat3 = data["stats"]
    date_display = data.get("date_display") or format_date_display(data["date"])
    tradeoff = data["tradeoff"]
    t_label = tradeoff.get("label", "Tradeoff:")
    if stat2.get("lines"):
        s2_text = " ".join(f"{ln['value']} {ln['label']}" for ln in stat2["lines"])
        if stat2.get("note"):
            s2_text += f" {stat2['note']}"
    else:
        s2_text = f"{stat2['value']} {stat2.get('caption', '')}".strip()
    s3_text = f"{stat3['value']} {stat3.get('caption', '')}".strip()
    secondary_items = [item["text"] for item in (data.get("secondary") or [])]
    sec_text = f"; {'; '.join(secondary_items)}" if secondary_items else ""

    if template == "big-number":
        return (
            f"Rewrite Labs Daily AI Briefing infographic ({date_display}): "
            f"{data['headline']} "
            f"Key stats: {hero['value']} {hero.get('caption', '')}; {s2_text}; {s3_text}{sec_text}. "
            f"{t_label} {tradeoff['text']}. "
            f"{data['source_label']}."
        )
    return (
        f"Rewrite Labs Daily AI Briefing before-and-after bar chart ({date_display}): "
        f"{data['headline']} "
        f"{t_label} {tradeoff['text']}. "
        f"Also shown: {hero['value']} {hero.get('caption', '')}; {s2_text}; {s3_text}{sec_text}. "
        f"{data['source_label']}."
    )


def write_manifest(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Render Rewrite Labs daily briefing infographic.")
    parser.add_argument("--input", required=True, help="Path to briefing infographic input JSON.")
    parser.add_argument("--template", default="auto", choices=["auto", "big-number", "bars"])
    parser.add_argument("--out", required=True, help="Output PNG path (1600x900).")
    parser.add_argument("--manifest", required=True, help="Output manifest JSON path.")
    parser.add_argument("--thumb", required=False, help="Optional 400x225 QA thumbnail PNG path.")
    parser.add_argument("--html-out", required=False, help="Optional path to keep rendered HTML.")
    parser.add_argument("--fonts-dir", default=str(DEFAULT_FONTS_DIR), help="Directory with woff2 fonts.")
    args = parser.parse_args()

    t0 = time.perf_counter()
    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    out_png = Path(args.out)
    manifest_path = Path(args.manifest)
    fonts_dir = Path(args.fonts_dir)

    contract_errors = validate_contract(data)
    if contract_errors:
        manifest = {
            "brand": "rewrite-labs",
            "asset_file": out_png.name,
            "asset_type": "infographic",
            "status": "failed",
            "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "errors": contract_errors,
            "gates": {
                "dimensions_ok": False,
                "overflow_ok": False,
                "fonts_loaded": [],
                "missing_fonts": EXPECTED_FONTS,
                "verbatim_check_ok": False,
                "forbidden_chars_ok": False,
            },
        }
        write_manifest(manifest_path, manifest)
        print(json.dumps({"status": "failed", "errors": contract_errors}))
        return 1

    has_charts = bool(data["tradeoff"].get("charts"))
    template, template_reason = select_template(data["date"], args.template, has_charts)
    alt_text = build_alt_text(data, template)
    html_doc = (
        render_big_number_html(data, fonts_dir)
        if template == "big-number"
        else render_bars_html(data, fonts_dir)
    )

    out_png.parent.mkdir(parents=True, exist_ok=True)
    cleanup_html = False
    if args.html_out:
        html_path = Path(args.html_out)
        html_path.parent.mkdir(parents=True, exist_ok=True)
    else:
        fd, tmp_name = tempfile.mkstemp(prefix="rl-infographic-", suffix=".html")
        import os
        os.close(fd)
        html_path = Path(tmp_name)
        cleanup_html = True
    html_path.write_text(html_doc, encoding="utf-8")

    errors: list[str] = []
    loaded_fonts: list[str] = []
    overflow: dict = {}
    inner_text = ""

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": TARGET_W, "height": TARGET_H}, device_scale_factor=1)
            page.goto(html_path.as_uri(), wait_until="load")
            page.evaluate("() => document.fonts.ready")
            loaded_fonts = page.evaluate(
                "() => [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family} ${f.weight}`)"
            )
            overflow = page.evaluate(
                """({ tw, th }) => {
                    const canvas = document.querySelector('.canvas');
                    const clipped = [];
                    const containers = document.querySelectorAll('.canvas, .card, .tradeoff-panel, .hero-copy, .header, .footer');
                    for (const el of containers) {
                        const r = el.getBoundingClientRect();
                        if (r.right > tw + 1 || r.bottom > th + 1 || r.left < -1 || r.top < -1) {
                            clipped.push({ cls: el.className, reason: 'outside_canvas', r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
                        }
                        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
                            clipped.push({ cls: el.className, reason: 'inner_overflow', sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
                        }
                    }
                    return {
                        sw: document.documentElement.scrollWidth,
                        sh: document.documentElement.scrollHeight,
                        canvas_sw: canvas ? canvas.scrollWidth : 0,
                        canvas_sh: canvas ? canvas.scrollHeight : 0,
                        clipped,
                    };
                }""",
                {"tw": TARGET_W, "th": TARGET_H},
            )
            inner_text = page.evaluate("() => document.body.innerText")
            page.screenshot(path=str(out_png), full_page=False, animations="disabled")

            if args.thumb:
                thumb_png = Path(args.thumb)
                thumb_png.parent.mkdir(parents=True, exist_ok=True)
                data_url = "data:image/png;base64," + base64.b64encode(out_png.read_bytes()).decode("ascii")
                thumb_page = browser.new_page(viewport={"width": THUMB_W, "height": THUMB_H}, device_scale_factor=1)
                thumb_b64 = thumb_page.evaluate(
                    """async ({ src, w, h }) => {
                        const img = new Image();
                        img.src = src;
                        await img.decode();
                        const c = document.createElement('canvas');
                        c.width = w;
                        c.height = h;
                        const ctx = c.getContext('2d');
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'high';
                        ctx.drawImage(img, 0, 0, w, h);
                        return c.toDataURL('image/png').split(',')[1];
                    }""",
                    {"src": data_url, "w": THUMB_W, "h": THUMB_H},
                )
                thumb_png.write_bytes(base64.b64decode(thumb_b64))
            browser.close()
    except Exception as exc:
        errors.append(f"render_exception: {exc}")
    finally:
        if cleanup_html and html_path.exists():
            html_path.unlink(missing_ok=True)

    raw_bytes = out_png.read_bytes() if out_png.exists() else b""
    width, height = struct.unpack(">II", raw_bytes[16:24]) if len(raw_bytes) >= 24 else (0, 0)
    sha256 = hashlib.sha256(raw_bytes).hexdigest() if raw_bytes else None

    if (width, height) != (TARGET_W, TARGET_H):
        errors.append(f"bad_dimensions: expected {TARGET_W}x{TARGET_H}, got {width}x{height}")
    overflow_ok = (
        overflow.get("sw") == TARGET_W
        and overflow.get("sh") == TARGET_H
        and overflow.get("canvas_sw") == TARGET_W
        and overflow.get("canvas_sh") == TARGET_H
        and not overflow.get("clipped")
    )
    if not overflow_ok:
        errors.append(f"overflow_detected: {overflow}")
    missing_fonts = [f for f in EXPECTED_FONTS if f not in loaded_fonts]
    if missing_fonts:
        errors.append(f"missing_fonts: {missing_fonts}")

    verified = collect_verified_substrings(data)
    norm_text = normalize_ws(inner_text)
    for phrase in verified:
        if normalize_ws(phrase).lower() not in norm_text.lower():
            errors.append(f"missing_verbatim_number: {phrase}")

    for ch in data.get("forbidden_chars", ["#", "!"]):
        if ch in inner_text:
            errors.append(f"forbidden_char_in_image: {ch}")
        if ch in alt_text:
            errors.append(f"forbidden_char_in_alt_text: {ch}")

    elapsed = round(time.perf_counter() - t0, 2)
    status = "ready" if not errors else "failed"

    if status != "ready" and out_png.exists():
        out_png.unlink(missing_ok=True)

    manifest = {
        "brand": "rewrite-labs",
        "date": data["date"],
        "asset_file": out_png.name,
        "asset_type": "infographic",
        "image_url": f"https://rewritelabs.io/img/briefings/{out_png.name}",
        "template": template,
        "template_reason": template_reason,
        "lead_theme": data["lead_theme"],
        "status": status,
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "render_seconds": elapsed,
        "dimensions": {"width": width, "height": height},
        "file_size_bytes": len(raw_bytes) if status == "ready" else 0,
        "sha256": sha256 if status == "ready" else None,
        "alt_text": alt_text,
        "briefing_url": data["briefing_url"],
        "source_label": data["source_label"],
        "verified_numbers": verified,
        "gates": {
            "dimensions_ok": (width, height) == (TARGET_W, TARGET_H),
            "overflow_ok": overflow_ok,
            "fonts_loaded": loaded_fonts,
            "missing_fonts": missing_fonts,
            "verbatim_check_ok": not any(e.startswith("missing_verbatim_number") for e in errors),
            "forbidden_chars_ok": not any(e.startswith("forbidden_char") for e in errors),
        },
        "errors": errors,
    }
    write_manifest(manifest_path, manifest)
    print(json.dumps({
        "date": data["date"],
        "template": template,
        "template_reason": template_reason,
        "status": status,
        "out": str(out_png) if status == "ready" else None,
        "size": len(raw_bytes) if status == "ready" else 0,
        "dim": f"{width}x{height}",
        "elapsed_s": elapsed,
        "errors": errors,
    }))
    return 0 if status == "ready" else 1


if __name__ == "__main__":
    sys.exit(main())
