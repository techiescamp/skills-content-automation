#!/usr/bin/env python3
"""Skills Content Lab: finds cut-off text in a drawn canvas.

Usage: python3 check_export.py export.json

export.json is the output of export_drawing (in Claude Code, a large
export is saved to a file automatically; pass that file). The drawing
tool sets each text element's width itself. When that width is smaller
than the real width of the text in Playpen Sans, the editor cuts off the
last letters (for example "CoreDNS Pod" shows as "CoreDNS Poc").

This is a known tool limit: fix rounds can't change it. So the script
prints one WARN line per cut-off text and a RESULT line, and always exits
with code 0. List every WARN under "Cut labels" in diagrams.md and the
Step 10 reply. The editor fixes each one with a double-click.
"""
import json
import sys

# Measured widths of Playpen Sans glyphs, as a share of the font size.
WIDTH = {"lower": 0.533, "upper": 0.70, "digit": 0.615, "space": 0.35, "other": 0.39}


def real_width(text, size):
    best = 0.0
    for line in str(text).split("\n"):
        w = 0.0
        for ch in line:
            if ch.isupper():
                w += WIDTH["upper"]
            elif ch.islower():
                w += WIDTH["lower"]
            elif ch.isdigit():
                w += WIDTH["digit"]
            elif ch == " ":
                w += WIDTH["space"]
            else:
                w += WIDTH["other"]
        best = max(best, w * size)
    return best


def find_scene(obj):
    if isinstance(obj, dict):
        if isinstance(obj.get("elements"), list):
            return obj
        for v in obj.values():
            found = find_scene(v)
            if found:
                return found
    elif isinstance(obj, list):
        for v in obj:
            found = find_scene(v)
            if found:
                return found
    elif isinstance(obj, str) and obj.lstrip().startswith("{"):
        try:
            return find_scene(json.loads(obj))
        except ValueError:
            return None
    return None


scene = find_scene(json.load(open(sys.argv[1], encoding="utf-8")))
if not scene:
    print("FAIL could not find the elements in this file")
    sys.exit(1)

warns = []
for el in scene["elements"]:
    if el.get("type") != "text" or el.get("isDeleted"):
        continue
    need = real_width(el.get("text", ""), el.get("fontSize", 20))
    if need > el.get("width", 0) + 2:
        warns.append(f"WARN cut label (tool limit, no fix round): \"{el['text'][:40]}\" needs about {need:.0f} px but the editor gives it {el['width']:.0f} px")

for line in warns:
    print(line)
print(f"RESULT: 0 FAIL, {len(warns)} cut labels to list under \"Cut labels\"")
sys.exit(0)
