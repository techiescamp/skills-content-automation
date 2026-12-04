#!/usr/bin/env python3
"""Check an exported canvas for things that sit on top of each other.

Usage:
  python3 .claude/skills/skills-lab-diagrams/scripts/check_overlap.py <export file>

The export file is what export_drawing returns (Claude Code saves big results
to a file). The script finds the "elements" list in it and checks:

  FAIL  a step badge (small orange circle) touches an arrow
  FAIL  a step badge crosses the border of a box or zone, or sits on text
  FAIL  an arrow ends inside a box, or closer than 4 px to it (aim for 8-10 px)
  FAIL  an arrow runs through a box or an icon it doesn't start or end at
  FAIL  an arrow crosses a text label
  FAIL  two badges or two free text labels overlap
  FAIL  a text label crosses a box or zone border
  FAIL  an outside part (users, another node, a service) sits beside the main zone
  FAIL  a box or zone label wraps onto two lines (its box is too narrow)
  FAIL  a text sits on top of an icon image

These are real layout problems, not tool limits: fix them in the plan and
call update_drawing on the same canvas (within the round limits).
Exit code 1 if anything FAILs.
"""
import json
import math
import sys


def find_elements(o):
    if isinstance(o, dict):
        if isinstance(o.get("elements"), list):
            return o["elements"]
        for v in o.values():
            r = find_elements(v)
            if r:
                return r
    if isinstance(o, list):
        for v in o:
            r = find_elements(v)
            if r:
                return r
    return None


def load(path):
    raw = open(path, encoding="utf-8").read()
    start = raw.find("{")
    data = json.loads(raw[start:])
    if isinstance(data, dict) and isinstance(data.get("text"), str) and "elements" in data["text"]:
        data = json.loads(data["text"])
    els = find_elements(data) or []
    return [e for e in els if not e.get("isDeleted")]


def rect(e):
    return (e["x"], e["y"], e["x"] + e["width"], e["y"] + e["height"])


def contains(a, b, pad=0):
    return a[0] - pad <= b[0] and a[1] - pad <= b[1] and a[2] + pad >= b[2] and a[3] + pad >= b[3]


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    if dx == dy == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def seg_hits_rect(a, b, r, shrink=0):
    """True if segment a-b passes through the inside of rect r (shrunk)."""
    x1, y1, x2, y2 = r[0] + shrink, r[1] + shrink, r[2] - shrink, r[3] - shrink
    if x1 >= x2 or y1 >= y2:
        return False
    # Liang-Barsky clipping
    (ax, ay), (bx, by) = a, b
    dx, dy = bx - ax, by - ay
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, ax - x1), (dx, x2 - ax), (-dy, ay - y1), (dy, y2 - ay)):
        if p == 0:
            if q < 0:
                return False
        else:
            t = q / p
            if p < 0:
                t0 = max(t0, t)
            else:
                t1 = min(t1, t)
            if t0 > t1:
                return False
    return True


def point_rect_gap(px, py, r):
    """Distance from a point to a rect border; negative when inside."""
    inside = r[0] < px < r[2] and r[1] < py < r[3]
    dx = max(r[0] - px, 0, px - r[2])
    dy = max(r[1] - py, 0, py - r[3])
    if inside:
        return -min(px - r[0], r[2] - px, py - r[1], r[3] - py)
    return math.hypot(dx, dy)


def short(t):
    t = " ".join((t or "").split())
    return t[:30]


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    els = load(sys.argv[1])
    by_id = {e["id"]: e for e in els}
    rects = [e for e in els if e["type"] == "rectangle"]
    images = [e for e in els if e["type"] == "image"]
    texts = [e for e in els if e["type"] == "text" and e.get("text", "").strip()]
    arrows = [e for e in els if e["type"] in ("arrow", "line") and e.get("points")]
    badges = [e for e in els if e["type"] == "ellipse" and e["width"] <= 50 and e["height"] <= 50]

    # A rectangle that holds another rectangle is a zone or frame; the rest are boxes.
    # Frames are the page borders around each diagram: transparent rectangles
    # that hold other rectangles. They are not zones.
    frames = [r for r in rects if r.get("backgroundColor") in ("transparent", None)
              and any(o is not r and contains(rect(r), rect(o)) for o in rects)]
    rects = [r for r in rects if r not in frames]
    zones, boxes = [], []
    for r in rects:
        rr = rect(r)
        if any(o is not r and contains(rr, rect(o)) for o in rects + images):
            zones.append(r)
        elif r["width"] < 8 or r["height"] < 8:
            continue  # thin rules and spines
        else:
            boxes.append(r)

    def label_of(e):
        for t in texts:
            if t.get("containerId") == e["id"]:
                return short(t["text"])
        rr = rect(e)
        inner = [t for t in texts if contains(rr, rect(t), 2)]
        if inner:
            return short(inner[0]["text"])
        below = [t for t in texts if 0 <= t["y"] - rr[3] <= 30 and t["x"] < rr[2] and t["x"] + t["width"] > rr[0]]
        return short(below[0]["text"]) if below else e["type"]

    badge_text = {}
    for b in badges:
        br = rect(b)
        inner = [t for t in texts if t.get("containerId") == b["id"] or contains(br, rect(t), 4)]
        badge_text[b["id"]] = inner[0]["text"].strip() if inner else "?"
    badge_text_ids = {t["id"] for t in texts for b in badges
                      if t.get("containerId") == b["id"] or contains(rect(b), rect(t), 4)}
    # free text = labels that are not inside a box, badge or zone label box
    free_texts = [t for t in texts if t["id"] not in badge_text_ids and not t.get("containerId")
                  and not any(contains(rect(bx), rect(t), 2) for bx in boxes)]

    fails = []
    # A box or zone label that the editor broke onto two lines (box too narrow).
    for t in texts:
        if t.get("containerId") in by_id and "\n" in t.get("text", ""):
            fails.append(f"FAIL label \"{short(t['text'])}\" wraps onto two lines: widen its box by 40 px")
    # Text on top of an icon image (the icon hides the words, or the words hide the icon).
    for t in texts:
        tr = (t["x"], t["y"], t["x"] + t["width"], t["y"] + t["height"])
        for im in images:
            ir = (im["x"], im["y"], im["x"] + im["width"], im["y"] + im["height"])
            ox = min(tr[2], ir[2]) - max(tr[0], ir[0])
            oy = min(tr[3], ir[3]) - max(tr[1], ir[1])
            if ox > 3 and oy > 3:
                fails.append(f"FAIL text \"{short(t['text'])}\" sits on an icon: move the text beside the icon or make the icon smaller")
                break


    def segments(a):
        pts = [(a["x"] + p[0], a["y"] + p[1]) for p in a["points"]]
        return pts, list(zip(pts, pts[1:]))

    # 1. badges
    for b in badges:
        n = badge_text[b["id"]]
        cx, cy, r = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, b["width"] / 2
        for a in arrows:
            _, segs = segments(a)
            if any(seg_dist(cx, cy, *p, *q) < r + 2 for p, q in segs):
                fails.append(f"FAIL badge {n} sits on an arrow: move it 10 px beside the arrow")
                break
        for z in zones + boxes:
            zr = rect(z)
            gap = point_rect_gap(cx, cy, zr)
            if abs(gap) < r + 2:
                fails.append(f"FAIL badge {n} crosses the border of \"{label_of(z)}\": keep it fully inside or 10 px outside")
                break
        for t in texts:
            if t["id"] in badge_text_ids:
                continue
            tr = rect(t)
            if point_rect_gap(cx, cy, tr) < r:
                fails.append(f"FAIL badge {n} sits on the text \"{short(t['text'])}\"")
                break
    for i, b1 in enumerate(badges):
        for b2 in badges[i + 1:]:
            d = math.hypot(b1["x"] - b2["x"], b1["y"] - b2["y"])
            if d < (b1["width"] + b2["width"]) / 2 + 4:
                fails.append(f"FAIL badges {badge_text[b1['id']]} and {badge_text[b2['id']]} overlap")

    # 2. arrows
    targets = boxes + images
    for a in arrows:
        pts, segs = segments(a)
        name = f"arrow from ({pts[0][0]:.0f},{pts[0][1]:.0f})"
        start_box = min(targets, key=lambda o: abs(point_rect_gap(*pts[0], rect(o))), default=None)
        end_box = min(targets, key=lambda o: abs(point_rect_gap(*pts[-1], rect(o))), default=None)
        if end_box is not None:
            gap = point_rect_gap(*pts[-1], rect(end_box))
            if gap < 4 and a["type"] == "arrow":
                where = "ends inside" if gap < 0 else f"ends {gap:.0f} px from"
                fails.append(f"FAIL {name} {where} \"{label_of(end_box)}\": leave an 8-10 px gap")
        for o in targets:
            if o is start_box or o is end_box:
                continue
            if any(seg_hits_rect(p, q, rect(o), shrink=2) for p, q in segs):
                fails.append(f"FAIL {name} runs through \"{label_of(o)}\": route it around")
        for t in free_texts:
            if any(seg_hits_rect(p, q, rect(t), shrink=1) for p, q in segs):
                fails.append(f"FAIL {name} crosses the text \"{short(t['text'])}\": move the text 8-10 px off the line")

    # 3. text crossing a box or zone border (D14)
    for t in free_texts:
        tr = rect(t)
        for z in zones + boxes:
            zr = rect(z)
            overlaps = tr[0] < zr[2] - 1 and zr[0] < tr[2] - 1 and tr[1] < zr[3] - 1 and zr[1] < tr[3] - 1
            if overlaps and not contains(zr, tr, 1):
                fails.append(f"FAIL text \"{short(t['text'])}\" crosses the border of \"{label_of(z)}\": move it fully inside or 8-10 px outside")
                break
        for f in frames:
            fr = rect(f)
            overlaps = tr[0] < fr[2] and fr[0] < tr[2] and tr[1] < fr[3] and fr[1] < tr[3]
            if overlaps and not contains(fr, tr, 0):
                fails.append(f"FAIL text \"{short(t['text'])}\" runs over the frame edge")
                break

    # 4. parts beside the main zone (D05): outside parts go above or below it
    top_zones = [z for z in zones if not any(o is not z and contains(rect(o), rect(z)) for o in zones)]
    for o in images + boxes:
        orr = rect(o)
        if any(contains(rect(z), orr, 2) for z in zones):
            continue
        for z in top_zones:
            zr = rect(z)
            side_by_side = orr[1] < zr[3] and zr[1] < orr[3]
            gap = zr[0] - orr[2] if orr[2] <= zr[0] else orr[0] - zr[2] if orr[0] >= zr[2] else None
            if side_by_side and gap is not None and gap < 300:
                fails.append(f"FAIL \"{label_of(o)}\" sits beside the zone \"{label_of(z)}\": outside parts go above or below the main zone")
                break

    # 5. free text on free text
    for i, t1 in enumerate(free_texts):
        r1 = rect(t1)
        for t2 in free_texts[i + 1:]:
            r2 = rect(t2)
            if r1[0] < r2[2] - 1 and r2[0] < r1[2] - 1 and r1[1] < r2[3] - 1 and r2[1] < r1[3] - 1:
                fails.append(f"FAIL text \"{short(t1['text'])}\" overlaps \"{short(t2['text'])}\"")

    seen = set()
    for f in fails:
        if f not in seen:
            print(f)
            seen.add(f)
    print(f"RESULT: {len(seen)} FAIL")
    sys.exit(1 if seen else 0)


if __name__ == "__main__":
    main()
