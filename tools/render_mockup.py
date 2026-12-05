#!/usr/bin/env python3
"""Render docs/mockup.html from tools/mockup_template.html.

    python3 tools/build_mockup_data.py data/mockup-minis.json
    python3 tools/render_mockup.py [path/to/Menomonia.ttf]

The font is embedded, so the output is for private use only.
"""
import base64
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
font = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "Menomonia-Regular-fixed.ttf")
data = json.loads((ROOT / "data" / "mockup-minis.json").read_text())
page = (ROOT / "tools" / "mockup_template.html").read_text()
page = (page.replace("__MENOMONIA_B64__", base64.b64encode(font.read_bytes()).decode())
            .replace("__GENERATED__", data["generated"])
            .replace("__DATA__", json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")))
out = ROOT / "docs" / "mockup.html"
out.write_text(page)
print(f"wrote {out} ({out.stat().st_size / 1e3:.0f} kB)")
