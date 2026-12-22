#!/usr/bin/env python3
"""Split blog infographic (1600x900): stacked bar on the left half, two big numbers on the right.

Usage:
  python render_split.py --input data/<slug>.json --slug <slug> [--thumb qa.png]

Same outputs and gates as render_three_column.py.
"""

from __future__ import annotations

import sys
from pathlib import Path

from render import base_css, brand_mark_svg, esc
from render_three_column import main, spec_strings, value_html

SEGMENT_COLORS = ("var(--amber)", "var(--cool)", "var(--bad)", "var(--ink-2)")


def render_html(data: dict, fonts_dir: Path) -> str:
    bar = data["bar"]
    segments = list(zip(bar["segments"], SEGMENT_COLORS, strict=True))
    fills = "".join(f'<span style="flex: {float(s["hours"])} 1 0; background: {c}"></span>' for s, c in segments)
    legend = "".join(
        f'<li><i style="background: {c}"></i><span>{esc(s["label"])}</span><b>{esc(s["hours"])}</b></li>'
        for s, c in segments
    )
    cards = "".join(
        '<article class="card col">'
        f'<div class="value">{value_html(b["value"])}</div>'
        f'<p class="text">{esc(b["text"])}</p>'
        f'<p class="src">{esc(b["source"])}</p>'
        "</article>"
        for b in data["blocks"]
    )
    # Type is sized for reading at 400px wide, like render_three_column.py.
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
{base_css(fonts_dir)}
  .canvas {{ padding: 30px 44px 20px; gap: 16px; justify-content: flex-start; }}
  h1 {{ font-size: 80px; font-weight: 500; line-height: 1.05; letter-spacing: -0.035em; }}
  .subhead {{ margin-top: 12px; font-size: 36px; line-height: 1.25; color: var(--ink-2); }}
  .cols {{ flex: 1; display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
    gap: 22px; min-height: 0; }}
  .col {{ padding: 18px 24px 16px; justify-content: flex-start; gap: 14px; }}
  .value {{ height: 176px; flex-shrink: 0; display: flex; flex-direction: column; justify-content: center;
    font-family: var(--font-mono); font-weight: 500; color: var(--amber); letter-spacing: -0.055em; }}
  .value--bar {{ flex-direction: row; align-items: baseline; justify-content: flex-start; gap: 22px; height: auto; padding-bottom: 16px; }}
  .num {{ font-size: 108px; line-height: 1; }}
  .num-of {{ font-size: 52px; line-height: 1.1; color: var(--ink); }}
  .unit {{ font-size: 56px; color: var(--ink); }}
  .bar {{ display: flex; flex-shrink: 0; gap: 4px; height: 64px; border-radius: 8px; overflow: hidden; }}
  .legend {{ list-style: none; display: flex; flex-direction: column; flex-shrink: 0; gap: 4px; }}
  .legend li {{ display: flex; align-items: center; gap: 18px; font-size: 36px; line-height: 1.35; }}
  .legend i {{ width: 30px; height: 30px; border-radius: 6px; flex-shrink: 0; }}
  .legend b {{ margin-left: auto; font-family: var(--font-mono); font-weight: 500; }}
  .text {{ font-size: 30px; line-height: 1.22; color: var(--ink); }}
  .src {{ margin-top: auto; padding-top: 16px; border-top: 1px solid var(--rule-2);
    font-size: 29px; line-height: 1.22; color: var(--ink-2); }}
  .footer {{ padding-top: 14px; justify-content: flex-start; gap: 16px; font-size: 30px; color: var(--ink-2); }}
</style>
</head>
<body>
<div class="canvas">
  <div class="top-rule"></div>
  <header>
    <h1>{esc(data["headline"])}</h1>
    <p class="subhead">{esc(data["subhead"])}</p>
  </header>
  <main class="cols">
    <article class="card col card--lead">
      <div class="value value--bar"><span class="num">{esc(bar["value"])}</span> <span class="unit">{esc(bar["unit"])}</span></div>
      <div class="bar">{fills}</div>
      <ul class="legend">{legend}</ul>
      <p class="src">{esc(bar["source"])}</p>
    </article>
    {cards}
  </main>
  <footer class="footer">{brand_mark_svg(34)}<span>{esc(data["footer"])}</span></footer>
</div>
</body>
</html>
"""


def split_spec(data: dict) -> list[str]:
    bar = data["bar"]
    spec = spec_strings(data) + [f'{bar["value"]} {bar["unit"]}', bar["source"]]
    return spec + [f'{s["label"]} {s["hours"]}' for s in bar["segments"]]


if __name__ == "__main__":
    sys.exit(main(render_html, split_spec, __doc__))
