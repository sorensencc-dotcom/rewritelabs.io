#!/usr/bin/env python3
"""Three-column blog infographic (1600x900), on the daily briefing renderer's styles.

Usage:
  python render_three_column.py --input data/<slug>.json --slug <slug> [--thumb qa.png]

Writes website/img/blog/<slug>.png and .json. Any failed gate removes the PNG
and exits non-zero.
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import hashlib
import json
import struct
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

from render import (
    DEFAULT_FONTS_DIR,
    EXPECTED_FONTS,
    REPO_ROOT,
    TARGET_H,
    TARGET_W,
    THUMB_H,
    THUMB_W,
    base_css,
    brand_mark_svg,
    esc,
    normalize_ws,
    write_manifest,
)


def value_html(value: str) -> str:
    """Put "of ..." on its own smaller line so a ratio fits one column."""
    head, sep, tail = value.partition(" of ")
    if not sep:
        return f'<span class="num">{esc(value)}</span>'
    return f'<span class="num">{esc(head)}</span> <span class="num-of">of {esc(tail)}</span>'


def render_html(data: dict, fonts_dir: Path) -> str:
    cards = "".join(
        f'<article class="card col{" card--lead" if i == 0 else ""}">'
        f'<div class="value">{value_html(b["value"])}</div>'
        f'<p class="text">{esc(b["text"])}</p>'
        f'<p class="src">{esc(b["source"])}</p>'
        "</article>"
        for i, b in enumerate(data["blocks"])
    )
    # Type sizes are about 2.5x the daily templates: this image is read at 400px wide.
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
{base_css(fonts_dir)}
  .canvas {{ padding: 40px 44px 28px; gap: 26px; justify-content: flex-start; }}
  h1 {{ font-size: 80px; font-weight: 500; line-height: 1.05; letter-spacing: -0.035em; }}
  .subhead {{ margin-top: 12px; font-size: 36px; line-height: 1.25; color: var(--ink-2); }}
  .cols {{ flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; min-height: 0; }}
  .col {{ padding: 28px 28px 24px; justify-content: flex-start; gap: 18px; }}
  .value {{ height: 204px; display: flex; flex-direction: column; justify-content: center;
    font-family: var(--font-mono); font-weight: 500; color: var(--amber); letter-spacing: -0.055em; }}
  .num {{ font-size: 124px; line-height: 1; }}
  .num-of {{ font-size: 60px; line-height: 1.1; color: var(--ink); }}
  .text {{ font-size: 35px; line-height: 1.24; color: var(--ink); }}
  .src {{ margin-top: auto; padding-top: 16px; border-top: 1px solid var(--rule-2);
    font-size: 29px; line-height: 1.22; color: var(--ink-2); }}
  .footer {{ padding-top: 18px; justify-content: flex-start; gap: 16px; font-size: 30px; color: var(--ink-2); }}
</style>
</head>
<body>
<div class="canvas">
  <div class="top-rule"></div>
  <header>
    <h1>{esc(data["headline"])}</h1>
    <p class="subhead">{esc(data["subhead"])}</p>
  </header>
  <main class="cols">{cards}</main>
  <footer class="footer">{brand_mark_svg(34)}<span>{esc(data["footer"])}</span></footer>
</div>
</body>
</html>
"""


def spec_strings(data: dict) -> list[str]:
    spec = [data["headline"], data["subhead"], data["footer"]]
    return spec + [b[key] for b in data["blocks"] for key in ("value", "text", "source")]


def main(render=render_html, spec_of=spec_strings, description=__doc__) -> int:
    """Render, run the gates, write PNG and manifest. Sibling layouts pass their own render and spec_of."""
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--input", required=True)
    parser.add_argument("--slug", required=True)
    parser.add_argument("--thumb", help="Optional 400x225 QA thumbnail path.")
    args = parser.parse_args()

    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    out_png = REPO_ROOT / "website" / "img" / "blog" / f"{args.slug}.png"
    out_png.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / "infographic.html"
        html_path.write_text(render(data, DEFAULT_FONTS_DIR), encoding="utf-8")
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": TARGET_W, "height": TARGET_H}, device_scale_factor=1)
            page.goto(html_path.as_uri(), wait_until="load")
            page.evaluate("() => document.fonts.ready")
            fonts = page.evaluate(
                "() => [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family} ${f.weight}`)"
            )
            clipped = page.evaluate(
                """({ w, h }) => [...document.querySelectorAll('.canvas, .cols, .card, .value, .bar, .legend, .legend li, .footer')]
                    .filter(el => {
                        const r = el.getBoundingClientRect();
                        return r.right > w + 1 || r.bottom > h + 1
                            || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
                    })
                    .map(el => `${el.className} ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`)""",
                {"w": TARGET_W, "h": TARGET_H},
            )
            text = normalize_ws(page.evaluate("() => document.body.innerText"))
            page.screenshot(path=str(out_png), animations="disabled")
            if args.thumb:
                thumb = browser.new_page(viewport={"width": THUMB_W, "height": THUMB_H})
                src = "data:image/png;base64," + base64.b64encode(out_png.read_bytes()).decode("ascii")
                shot = Path(tmp) / "thumb.html"
                shot.write_text(f'<body style="margin:0"><img src="{src}" width="{THUMB_W}">', encoding="utf-8")
                thumb.goto(shot.as_uri(), wait_until="load")
                thumb.screenshot(path=args.thumb)
            browser.close()

    png = out_png.read_bytes()
    width, height = struct.unpack(">II", png[16:24])
    errors = [f"missing_verbatim: {s}" for s in spec_of(data) if s not in text]
    errors += [f"forbidden_char: {c}" for c in "#!" if c in text or c in data["alt_text"]]
    errors += [f"overflow: {c}" for c in clipped]
    errors += [f"missing_font: {f}" for f in EXPECTED_FONTS if f.endswith("500") and f not in fonts]
    if (width, height) != (TARGET_W, TARGET_H):
        errors.append(f"bad_dimensions: {width}x{height}")
    if errors:
        out_png.unlink()
    write_manifest(
        out_png.with_suffix(".json"),
        {
            "brand": "rewrite-labs",
            "asset_file": out_png.name,
            "asset_type": "infographic",
            "status": "failed" if errors else "ready",
            "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "dimensions": {"width": width, "height": height},
            "file_size_bytes": 0 if errors else len(png),
            "sha256": None if errors else hashlib.sha256(png).hexdigest(),
            "alt_text": data["alt_text"],
            "page_url": f"https://rewritelabs.io/blog/{args.slug}/",
            "image_url": f"https://rewritelabs.io/img/blog/{out_png.name}",
            "errors": errors,
        },
    )
    print(json.dumps({"status": "failed" if errors else "ready", "errors": errors, "fonts": fonts}))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
