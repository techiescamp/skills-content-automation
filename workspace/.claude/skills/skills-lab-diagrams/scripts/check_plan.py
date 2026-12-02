#!/usr/bin/env python3
"""Skills Content Lab: checks a diagram plan before create_drawing / update_drawing.

Usage: python3 check_plan.py plan.json

plan.json is exactly the input you will send to create_drawing (layout
"manual"), plus one extra top-level key the tool does not use:
  "frames": [{"name": "1. Architecture", "x": 0, "y": 0, "w": 1200, "h": 675}, ...]
Remove "frames" before you send the plan to the tool.

Prints one FAIL or WARN line per problem, then a RESULT line.
Exit code 1 if anything FAILs.
"""
import json
import sys

plan = json.load(open(sys.argv[1], encoding="utf-8"))
SIZES = {"small": 16, "normal": 20, "medium": 20, "large": 28, "xlarge": 36}
fails, warns = [], []


def fail(msg):
    fails.append("FAIL " + msg)


def warn(msg):
    warns.append("WARN " + msg)


def text_width(text, size):
    """Width in px. Capitals and digits are wider than small letters."""
    def line_width(line):
        w = 0.0
        for ch in line:
            if ch.isupper():
                w += 0.70
            elif ch.isdigit():
                w += 0.615
            elif ch.islower():
                w += 0.533
            elif ch == " ":
                w += 0.35
            else:
                w += 0.39
        return w * size * 1.05  # 5% safety margin
    return max((line_width(l) for l in str(text).split("\n")), default=0)


def box(at):
    return at.get("x", 0), at.get("y", 0), at.get("w"), at.get("h")


# ---- style -------------------------------------------------------------
style = plan.get("style", {})
if str(style.get("font", "")).lower() != "playpen sans":
    fail("style.font must be \"Playpen Sans\"")
if style.get("corners") != "sharp":
    fail("style.corners must be \"sharp\"")
if style.get("sketchy") is not False:
    fail("style.sketchy must be false")
if plan.get("title"):
    fail("no title inside the image: remove \"title\"")
if style.get("brand"):
    fail("never use style.brand: the watermark is a text extra")
if plan.get("layout") != "manual":
    fail("layout must be \"manual\"")

frames = plan.get("frames", [])
if not frames:
    fail("add a \"frames\" list (name, x, y, w, h) so the frame checks can run")
for f in frames:
    ratio = f["w"] / f["h"]
    if not (abs(ratio - 16 / 9) < 0.02 or abs(ratio - 4 / 5) < 0.02):
        fail(f"frame '{f['name']}' is {f['w']}x{f['h']}: it must be exactly 16:9 or 4:5")


def frame_of(x, y):
    for f in frames:
        if f["x"] <= x <= f["x"] + f["w"] and f["y"] <= y <= f["y"] + f["h"]:
            return f
    return None


zones = {z["id"]: z for z in plan.get("zones", []) if z.get("at")}


def zone_containing(x, y):
    best = None
    for z in zones.values():
        zx, zy, zw, zh = box(z["at"])
        if zw and zh and zx <= x <= zx + zw and zy <= y <= zy + zh:
            if best is None or zw * zh < best["at"]["w"] * best["at"]["h"]:
                best = z
    return best


items = []  # (name, x, y, right_edge, bottom) for frame fill and edge checks
texts = []  # (name, text, x, y, width, size, centre_x, centre_y) of text extras


def node_containing(x, y):
    best = None
    for nd in plan.get("nodes", []):
        at = nd.get("at")
        if not at or nd.get("shape") == "plain" or not at.get("w") or not at.get("h"):
            continue
        nx, ny, nw, nh = box(at)
        if nx <= x <= nx + nw and ny <= y <= ny + nh:
            if best is None or nw * nh < best["at"]["w"] * best["at"]["h"]:
                best = nd
    return best

# ---- zones: the label must be empty (the corner label box is a node) ----
for z in plan.get("zones", []):
    if z.get("label"):
        fail(f"zone '{z['id']}' has a label: leave it empty and draw the corner label box as a node")
    if z.get("at"):
        x, y, w, h = box(z["at"])
        if w and h:
            items.append((f"zone {z['id']}", x, y, x + w, y + h))

# ---- nodes -------------------------------------------------------------
for nd in plan.get("nodes", []):
    at = nd.get("at")
    if not at:
        fail(f"node '{nd['id']}' has no at: every node needs at {{x, y, w, h}}")
        continue
    x, y, w, h = box(at)
    if not w or not h:
        fail(f"node '{nd['id']}' needs both w and h")
        continue
    label = nd.get("label", "")
    if nd.get("icon") and label:
        fail(f"node '{nd['id']}' has an icon and a label: draw the name as a separate text extra with its own width")
    elif nd.get("shape") == "plain" and label == " ":
        pass  # an invisible arrow anchor
    elif nd.get("shape") == "ellipse" and label.isdigit() and w <= 40:
        pass  # a step badge: one or two digits in a small circle
    elif label:
        # The editor keeps about 22 px of padding on each side of a box label,
        # so a label that fits text_width + 40 can still wrap. Use + 50.
        need = text_width(label, 20) + 50
        if need > w:
            fail(f"node '{nd['id']}' label \"{label}\" needs about {need:.0f} px but the node is {w} px wide")
    items.append((f"node {nd['id']}", x, y, x + w, y + h))

# ---- extras ------------------------------------------------------------
for i, ex in enumerate(plan.get("extras", [])):
    at = ex.get("at", {})
    x, y, w, h = box(at)
    name = ex.get("id") or f"extra #{i + 1} ({ex.get('kind')})"
    txt = ex.get("text") or ex.get("label") or ex.get("heading") or ""
    size = SIZES.get(ex.get("size", "normal"), 20)
    if ex.get("kind") in ("text", "note") and txt:
        need = text_width(txt, size) + (0 if ex.get("kind") == "text" else 40)
        if not w:
            fail(f"{name} \"{txt[:30]}\" has no w: give it a width of at least {need:.0f} px")
            w = need
        elif need > w:
            fail(f"{name} \"{txt[:30]}\" needs about {need:.0f} px but is {w} px wide")
        right = x + need
        cx, cy = x + need / 2, y + size * 0.65
        texts.append((name, txt, x, y, need, size, cx, cy))
        f = frame_of(cx, cy)
        if f is None:
            if "." not in str(txt)[:4]:  # frame name labels sit outside the frame on purpose
                warn(f"{name} \"{txt[:30]}\" is outside every frame")
        else:
            if right > f["x"] + f["w"] - 20:
                fail(f"{name} \"{txt[:30]}\" ends {right - (f['x'] + f['w']):.0f} px from the frame's right edge (keep 20 px inside)")
            if x < f["x"] + 20:
                fail(f"{name} \"{txt[:30]}\" starts less than 20 px inside the frame")
            host = node_containing(cx, cy)
            if host and ex.get("kind") == "text":
                hx, hy, hw, hh = box(host["at"])
                if x < hx + 10 or right > hx + hw - 10:
                    fail(f"{name} \"{txt[:30]}\" is wider than box '{host['id']}' ({hw} px): widen the box or shorten the text")
            z = zone_containing(cx, cy)
            if z:
                zx, zy, zw, zh = box(z["at"])
                if right > zx + zw - 20:
                    fail(f"{name} \"{txt[:30]}\" crosses or touches zone '{z['id']}' (keep 20 px inside)")
            items.append((name, x, y, right, y + (h or size * 1.3)))

# ---- centring: text in boxes and under icons -----------------------------
by_box = {}
for t in texts:
    name, txt, x, y, need, size, cx, cy = t
    host = node_containing(cx, cy)
    if host and host.get("shape") != "plain":
        by_box.setdefault(host["id"], []).append(t)
        hx, hy, hw, hh = box(host["at"])
        if abs(cx - (hx + hw / 2)) > 6:
            fail(f"{name} \"{txt[:30]}\" is off-centre in box '{host['id']}' by {cx - (hx + hw / 2):+.0f} px: use x = {hx + (hw - need) / 2:.0f}")
        continue
    for nd in plan.get("nodes", []):
        at = nd.get("at") or {}
        if nd.get("icon") and at.get("w") and at.get("h"):
            ix, iy, iw, ih = box(at)
            below = iy + ih - 5 <= y <= iy + ih + 70
            overlaps = x < ix + iw and x + need > ix
            if below and overlaps and abs(cx - (ix + iw / 2)) > 6:
                fail(f"{name} \"{txt[:30]}\" is not centred under icon '{nd['id']}' (off by {cx - (ix + iw / 2):+.0f} px): use x = {ix + (iw - need) / 2:.0f}")
                break
for bid, ts in by_box.items():
    host = next(nd for nd in plan["nodes"] if nd["id"] == bid)
    hx, hy, hw, hh = box(host["at"])
    top = min(t[3] for t in ts)
    bottom = max(t[3] + t[5] * 1.25 for t in ts)
    gap_top, gap_bottom = top - hy, hy + hh - bottom
    if abs(gap_top - gap_bottom) > 8:
        fail(f"text in box '{bid}' is not centred top to bottom (space above {gap_top:.0f} px, below {gap_bottom:.0f} px): move it by {(gap_bottom - gap_top) / 2:+.0f} px")

# ---- arrow labels and sub-text: words, not fragments ----------------------
FRAGMENTS = ["no dnat", "endpoint", "input, output", "prerouting", "output:"]
for name, txt, *_ in texts:
    low = str(txt).lower()
    if any(f in low for f in FRAGMENTS) or ":" in low and "," in low:
        warn(f"{name} \"{txt[:30]}\" looks like a code fragment: write a short phrase that says what happens")

# ---- parts per frame and crossing arrows ---------------------------------
centres = {}
for nd in plan.get("nodes", []):
    at = nd.get("at") or {}
    if at.get("w") and at.get("h"):
        centres[nd["id"]] = (at["x"] + at["w"] / 2, at["y"] + at["h"] / 2)
def _helper(i):
    n = next((n for n in plan["nodes"] if n["id"] == i), {})
    lab = n.get("label", "")
    return (n.get("shape") == "plain" and lab == " " and not n.get("icon")) or \
           (n.get("shape") == "ellipse" and lab.isdigit())

# The drawing tool accepts at most 120 nodes per drawing (all frames together).
node_total = len(plan.get("nodes", []))
if node_total > 115:
    fail(f"the plan has {node_total} nodes: the tool accepts at most 120 per drawing. Use anchors only where the recipe needs them, then simplify frames (merge parts, drop decoration) until it is at most 115")
elif node_total > 105:
    warn(f"the plan has {node_total} nodes, close to the tool's limit of 120")

for f in frames:
    parts = [i for i, (cx, cy) in centres.items()
             if f["x"] <= cx <= f["x"] + f["w"] and f["y"] <= cy <= f["y"] + f["h"]
             and not _helper(i)]  # anchors and step badges are not parts
    labels = [i for i in parts if next((n for n in plan["nodes"] if n["id"] == i), {}).get("shape") == "rectangle"
              and next((n for n in plan["nodes"] if n["id"] == i), {}).get("at", {}).get("h", 99) <= 50]
    count = len(parts) - len(labels)  # zone label boxes don't count
    if count > 25:
        fail(f"frame '{f['name']}' has {count} parts (at most 25): split it into two diagrams")
    dashed = [e for e in plan.get("edges", []) if e.get("style") == "dashed"
              and e.get("from") in parts and e.get("to") in parts]
    if len(dashed) > 6:
        warn(f"frame '{f['name']}' has {len(dashed)} dashed arrows: group the set-up arrows or move them to their own diagram")


def crosses(a, b, c, d):
    def ccw(p, q, r):
        return (r[1] - p[1]) * (q[0] - p[0]) - (q[1] - p[1]) * (r[0] - p[0])
    return (ccw(a, b, c) * ccw(a, b, d) < 0) and (ccw(c, d, a) * ccw(c, d, b) < 0)


segs = [(e, centres[e["from"]], centres[e["to"]]) for e in plan.get("edges", [])
        if e.get("from") in centres and e.get("to") in centres and e.get("route", "elbow") in ("straight", "elbow")]
for i in range(len(segs)):
    for j in range(i + 1, len(segs)):
        e1, a, b = segs[i]
        e2, c, d = segs[j]
        if len({e1["from"], e1["to"], e2["from"], e2["to"]}) < 4:
            continue
        if crosses(a, b, c, d):
            warn(f"arrows {e1['from']}->{e1['to']} and {e2['from']}->{e2['to']} may cross: move a part or reroute one")

# ---- edges -------------------------------------------------------------
nodes_by_id = {n.get("id"): n for n in plan.get("nodes", [])}
def is_anchor(n):
    return n.get("shape") == "plain" and n.get("label") == " " and not n.get("icon")
for n in plan.get("nodes", []):
    if n.get("shape") == "plain" and not n.get("icon") and (n.get("label") or "") == "":
        fail(f"node '{n['id']}' is a plain node with an empty label: the tool drops it. Anchors use label ' ' (one space)")
def side_hit(src, dst, end):
    """Which side of the box at `end` the straight arrow touches."""
    (x1, y1), (x2, y2) = centres[src], centres[dst]
    horiz = abs(x2 - x1) >= abs(y2 - y1)
    if end == "from":
        return ("right" if x2 > x1 else "left") if horiz else ("bottom" if y2 > y1 else "top")
    return ("left" if x2 > x1 else "right") if horiz else ("top" if y2 > y1 else "bottom")

for e in plan.get("edges", []):
    if e.get("from") not in centres or e.get("to") not in centres:
        continue
    straight = e.get("route") == "straight"
    for end in ("from", "to"):
        n = nodes_by_id.get(e.get(end))
        if n is None or is_anchor(n):
            continue
        if not straight:
            warn(f"edge {e['from']}->{e['to']} is not straight and connects to '{n['id']}' directly: check its ends with the overlap script after drawing")
            continue
        side = side_hit(e["from"], e["to"], end)
        at = n["at"]
        if side in ("left", "top"):
            fail(f"edge {e['from']}->{e['to']} meets the {side} side of '{n['id']}' directly: the tool ends it inside the box. Put an anchor node there (skill section 5, tested recipe)")
        else:
            edge = at["x"] + at["w"] if side == "right" else at["y"] + at["h"]
            if edge % 20 != 10:
                fail(f"edge {e['from']}->{e['to']} leaves the {side} side of '{n['id']}' at {edge:g}: put that side at a multiple of 20 plus 10 (for example {int(edge // 20) * 20 + 10}) so the arrow stops 10 px away")
    if e.get("label"):
        fail(f"edge {e['from']}->{e['to']} has a label: it crashes manual layout; use a text extra")
    if e.get("step") is not None:
        fail(f"edge {e['from']}->{e['to']} uses step {e['step']}: the tool draws that badge on the arrow. Draw the badge as its own 30 px ellipse node, 15 px beside the line (skill section 5, tested recipe)")
    if e.get("width", 1) != 1:
        fail(f"edge {e['from']}->{e['to']} has width {e['width']}: all lines are width 1")

# ---- frame fill --------------------------------------------------------
for f in frames:
    inside = [it for it in items
              if f["x"] <= (it[1] + it[3]) / 2 <= f["x"] + f["w"] and f["y"] <= (it[2] + it[4]) / 2 <= f["y"] + f["h"]]
    if not inside:
        fail(f"frame '{f['name']}' has nothing in it")
        continue
    bx0, by0 = min(i[1] for i in inside), min(i[2] for i in inside)
    bx1, by1 = max(i[3] for i in inside), max(i[4] for i in inside)
    fill = (bx1 - bx0) * (by1 - by0) / (f["w"] * f["h"])
    if fill < 0.75:
        fail(f"frame '{f['name']}': content fills {fill:.0%} of the frame (at least 75%): tighten the layout or shrink the frame")
    zones_in = [z for z in plan.get("zones", []) if z.get("at") and f["x"] <= z["at"]["x"] <= f["x"] + f["w"] and f["y"] <= z["at"]["y"] <= f["y"] + f["h"]]
    if zones_in:
        widest = max(z["at"].get("w", 0) for z in zones_in)
        if (bx1 - bx0) > widest + 200:
            fail(f"frame '{f['name']}': parts beside the main zone make the diagram {bx1 - bx0 - widest:.0f} px wider than the zone: move outside parts (for example Pods on other nodes, an external API) above or below the zone")
    if bx1 > f["x"] + f["w"] or by1 > f["y"] + f["h"] or bx0 < f["x"] or by0 < f["y"]:
        fail(f"frame '{f['name']}': something sticks out of the frame")

for line in fails + warns:
    print(line)
print(f"RESULT: {len(fails)} FAIL, {len(warns)} WARN")
sys.exit(1 if fails else 0)
