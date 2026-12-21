"""Unit + Playwright smoke tests for content-site/scripts/infographic/render.py."""

from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
CONTENT_SITE = TESTS_DIR.parent
INFOGRAPHIC_DIR = CONTENT_SITE / "scripts" / "infographic"
RENDER_SCRIPT = INFOGRAPHIC_DIR / "render.py"
FIXTURE_DEC21 = TESTS_DIR / "fixtures" / "briefing-data-2026-12-21.json"

sys.path.insert(0, str(INFOGRAPHIC_DIR))
import render  # noqa: E402


class TestRenderHelpers(unittest.TestCase):
    def setUp(self) -> None:
        self.dec21 = json.loads(FIXTURE_DEC21.read_text(encoding="utf-8"))

    def test_esc_escapes_html_metacharacters(self) -> None:
        self.assertEqual(
            render.esc('<script>alert("x" & \'y\')</script>'),
            "&lt;script&gt;alert(&quot;x&quot; &amp; &#x27;y&#x27;)&lt;/script&gt;",
        )

    def test_build_alt_text_big_number_and_bars(self) -> None:
        alt_a = render.build_alt_text(self.dec21, "big-number")
        self.assertIn("infographic", alt_a)
        self.assertIn(">40%", alt_a)
        self.assertIn("Tradeoff:", alt_a)
        self.assertNotIn("#", alt_a)
        self.assertNotIn("!", alt_a)

        alt_b = render.build_alt_text(self.dec21, "bars")
        self.assertIn("before-and-after bar chart", alt_b)
        self.assertIn("Source: Google Blog", alt_b)
        self.assertNotIn("#", alt_b)
        self.assertNotIn("!", alt_b)

    def test_select_template_rotation_parity_and_fallback(self) -> None:
        self.assertEqual(render.select_template("2026-12-20", "auto", True)[0], "big-number")
        self.assertEqual(render.select_template("2026-12-21", "auto", True)[0], "bars")
        self.assertEqual(render.select_template("2026-12-21", "auto", False)[0], "big-number")

    def test_collect_verified_substrings_includes_tradeoff_chart_values(self) -> None:
        subs = render.collect_verified_substrings(self.dec21)
        for expected in (">40%", "$1.50/M", "$7.50/M", "1M", "8%", "18%", "$2.28", "$3.80"):
            self.assertIn(expected, subs)


class TestRenderPlaywrightSmoke(unittest.TestCase):
    def test_smoke_render_dec21_fixture_passes_all_gates(self) -> None:
        with tempfile.TemporaryDirectory(prefix="rl-render-smoke-") as tmp:
            out_png = Path(tmp) / "2026-12-21.png"
            out_manifest = Path(tmp) / "2026-12-21.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(RENDER_SCRIPT),
                    "--input",
                    str(FIXTURE_DEC21),
                    "--template",
                    "auto",
                    "--out",
                    str(out_png),
                    "--manifest",
                    str(out_manifest),
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, f"stderr={proc.stderr} stdout={proc.stdout}")
            self.assertTrue(out_png.exists())
            manifest = json.loads(out_manifest.read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "ready")
            self.assertEqual(manifest["template"], "bars")
            self.assertEqual(manifest["dimensions"], {"width": 1600, "height": 900})
            self.assertTrue(manifest["gates"]["dimensions_ok"])
            self.assertTrue(manifest["gates"]["overflow_ok"])
            self.assertTrue(manifest["gates"]["verbatim_check_ok"])
            self.assertTrue(manifest["gates"]["forbidden_chars_ok"])
            self.assertEqual(manifest["gates"]["missing_fonts"], [])
            actual_sha = hashlib.sha256(out_png.read_bytes()).hexdigest()
            self.assertEqual(manifest["sha256"], actual_sha)
            self.assertTrue(manifest["alt_text"])

    def test_forbidden_chars_fail_gate_and_remove_png(self) -> None:
        data = json.loads(FIXTURE_DEC21.read_text(encoding="utf-8"))
        data["headline"] = data["headline"] + " #bad!"
        with tempfile.TemporaryDirectory(prefix="rl-render-fail-") as tmp:
            inp = Path(tmp) / "bad.json"
            out_png = Path(tmp) / "bad.png"
            out_manifest = Path(tmp) / "bad.json"
            inp.write_text(json.dumps(data), encoding="utf-8")
            proc = subprocess.run(
                [
                    sys.executable,
                    str(RENDER_SCRIPT),
                    "--input",
                    str(inp),
                    "--template",
                    "big-number",
                    "--out",
                    str(out_png),
                    "--manifest",
                    str(out_manifest),
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 1)
            self.assertFalse(out_png.exists())
            manifest = json.loads(out_manifest.read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "failed")
            self.assertFalse(manifest["gates"]["forbidden_chars_ok"])


if __name__ == "__main__":
    unittest.main()
