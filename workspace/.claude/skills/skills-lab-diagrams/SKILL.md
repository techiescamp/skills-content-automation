---
name: skills-lab-diagrams
description: Excalidraw diagram rules for Skills Content Lab tip drafts (draw.devopsproject.dev, collection "Skills.DevopsCube (Tips)"). Use only inside the Skills Content Lab flow, at Step 7, before planning and drawing the diagrams of a tip.
---

# Skills Content Lab: Diagram rules

Draw **every diagram the tip needs** for a beginner to understand it. There is no fixed number. For example, one diagram for the problem and one for how it works. Each diagram must earn its place: if the text is clear without it, leave it out.

**Only technical diagrams.** Each image is a technical architecture diagram or a workflow diagram. No decorative pictures and no text-only boxes.

## 0. Technical depth: detailed, not an overview

The diagrams are **detailed technical diagrams**. They show how the feature really works, with **more detail than the text**. The writer's diagram list is a starting point, not the limit.

- **Show the real objects in the path,** where they apply: Pods, Service ClusterIPs, iptables or nftables chains and tables (for example, `raw` table `NOTRACK`, `nat` table `DNAT`), the conntrack table, network interfaces (for example, the `nodelocaldns` interface), `hostNetwork` Pods, DaemonSet Pods on **every** node shown, ConfigMaps, and config files such as `/etc/resolv.conf`.
- **Label the technical values:** IPs (for example, `10.96.0.10`, `169.254.20.10`), ports, protocols (UDP 53, TCP 53, `:9253` metrics), Service names (for example, `kube-dns-upstream`) and rule names.
- **Separate the control path from the data path.** The data path (where packets or requests go) uses solid arrows. The control path (which component writes rules, config or state) uses dashed grey arrows with a short label, for example "Writes iptables Rules".
- **Never draw a controller as if packets pass through it.** For example, kube-proxy writes iptables rules; packets go through those rules, not through the kube-proxy process. Draw the rules in the path and kube-proxy on the control path.
- **Show the full round trip** when it matters: the request, the answer, and what happens on a miss or failure.
- **Every extra detail must be verified.** Before planning, read the research notes, the lab results, and the official manifest or config the tip uses. Use only details found there or in the official docs. Never invent a value.
- **Self-check before planning:** for each diagram, list the data path hops, the control path, and the labels (IPs, ports, protocols, rules). If a diagram has fewer than about 10 parts, it's probably an overview: add the real objects that are missing.

## 1. The canvas

- **One draft = exactly one canvas.** All diagrams of this tip go in **one** Excalidraw canvas. Call `create_drawing` **once** per draft. Never create a second canvas ("v2", "v3") for the same draft.
- Always make a **new** drawing with `create_drawing` in the collection **"Skills.DevopsCube (Tips)"**. Get its id from `list_collections`.
- **Name the drawing (canvas)** after the tip, for example "Argo CD Sync Waves".
- Place the diagrams **side by side or one under another**, each in its own frame, with 160 px between frames. **Never overlap** two diagrams.
- Give each frame its own small name label above it (outside the frame, size 16, grey `#757575`), for example "1. Architecture". The editor uses it to know which frame goes where.
- Keep the link that `create_drawing` returns. It goes into every diagram callout in the draft.
- `update_drawing` is only for the canvas **this run created**. **Never** update, draw over or delete any other drawing in the workspace.

## 2. Order of work

1. **Look at the reference diagrams first** (`diagram-style.png` and `zone-label-style.png` in the project files, or `project/reference/` in Claude Code). Match their compact spacing, icon size, colour use and zone labels. Our diagrams must be at least as clear and as tight as the reference.
2. **Choose the type** of each diagram (section 3) and **plan every diagram** with coordinates.
3. **Write the plan as a file and check it with the script before you draw.** The plan file is exactly the input you will send to `create_drawing`, plus a `"frames"` list with each frame's name, x, y, w and h. Run the plan check script (section 6) and fix the plan until it shows no FAIL. Also check by eye that no gap is over 80 px and that every component has an arrow. This avoids most redraws.
4. Remove the `"frames"` key, then draw them all in **one** `create_drawing` call.
5. Check the result with `export_drawing` and the checklist in section 7.
6. **Fix mistakes on the same canvas.** If something is wrong, or the Step 9 review sends diagram issues, fix the plan file, run the plan check script again until it shows no FAIL, then call `update_drawing` with the **same canvas id** and the full corrected description of **all** the diagrams of this tip. The canvas keeps its link, so the draft link stays the same, and the old version stays in the canvas history.
7. **At most 3 fix rounds.** If it still fails after 3 `update_drawing` calls, keep the best version and list the remaining problems in the reply.

## 3. Diagram types

**Choose the diagram type for each diagram by what it must show.** Not every diagram is a comparison.

| The diagram must show… | Use |
|---|---|
| A feature that replaces or improves a default path (for example, DNS without and with NodeLocal DNSCache, or iptables vs IPVS) | **Without vs With** comparison |
| Which components exist and how they connect (for example, a controller, its CRDs and the Pods it manages) | **Architecture** diagram |
| One request or job moving through steps (for example, a DNS query, an image signing pipeline) | **Workflow / request flow** with numbered steps |
| A conversation between two or three parties over time (for example, a TLS handshake, an OIDC token exchange) | **Sequence** diagram |
| States or phases over time (for example, Pod startup, probe timeline, a rollout) | **Lifecycle / timeline** diagram |
| Options side by side (for example, three scheduling modes) | **Comparison table** diagram |

A tip can mix types: for example, one Without vs With diagram followed by one request-flow diagram for the details.

- **For a Without vs With diagram:** put both paths in **one** diagram, stacked: the old path in the top zone, the new path in the zone below. This shows the difference at a glance.
- **Draw a shared component once,** outside the zones, and point both paths at it. Never draw the same component twice.
- **Put outside parts above or below the main zone, never beside it.** Parts that live outside the node or cluster (for example, CoreDNS Pods on other nodes, an upstream DNS server, a registry) go in a row under or over the main zone. Placing them beside the zone makes the diagram wide, leaves empty space next to them, and shrinks everything when the image is scaled to the page width. The plan check script fails when parts beside the main zone add more than 200 px of width.
- **Show decision outcomes as result cards:** ✅ for the success outcome (for example, "Cache Found: Resolved Locally") and ❌ for the other outcome (for example, "Cache Not Found"). Use them instead of a diamond with small text.
- **One idea per diagram.** About 10 to 25 parts at most per diagram.

## 4. Shape and size

- **Landscape 16:9** (for example, 1600 × 900) for most diagrams. **Portrait 4:5** (for example, 1200 × 1500) for top-to-bottom flows with many steps.
- **Choose** by the shape of the content: wide layouts (tiers, left-to-right flows) → landscape; tall layouts (step lists, timelines, stacks) → portrait.
- **Compact first, frame last.**
  1. Draw the content at the fixed tight gaps below, with no frame in mind.
  2. Measure the content's bounding box.
  3. Draw a hairline frame (`#ced4da`, width 1, transparent fill) around it with a 40 px margin.
  4. To reach exactly 16:9 or 4:5, make **only the shorter side** a little longer and centre the content in it.
  - **Never move parts apart to fill the frame.** If the extra space is more than about 15% of a side, the layout is wrong: rearrange it (for example, stack two zones instead of placing them side by side), don't spread it.
  - Use a small canvas: about **1200 px wide** for landscape and **1000 × 1250** for portrait. Big canvases make icons and text look tiny.
- The width is never more than **2 times** the height. **No long horizontal strips.**
- More than 4 or 5 steps in a row: wrap them into 2 or 3 rows, or switch to portrait.
- **No title inside the image.** The tip's heading already names it. Leave out `title`.
- **Mobile test:** if the image shrinks to phone width, can the reader still read every label? If not, cut the scope or split it.

## 5. House style

### Fonts and lines

- `style.font: "Playpen Sans"` (otherwise the tool uses the wrong font)
- `style.corners: "sharp"`
- `style.sketchy: false`
- **Font sizes only 36, 28, 20, 16** (xlarge, large, normal, small): 28 for zone or section names, 20 for box labels, 16 for sub-text, arrow words and notes.
- **All lines, arrows and borders have the same thin width (1).** Don't use thick lines, not even for the main path.

### Colours

- **Arrows are black (`#1e1e1e`) by default.** Most arrows in a diagram stay black.
- **Use colour only here and there,** to make the key flow easy to follow. At most 2 accent colours in one diagram. For example:
  - The one main path the diagram is about: green (`#2f9e44`).
  - A failure, miss or fallback path: orange (`#f08c00`) or red (`#e03131`), dashed for a fallback.
  - In a "Without vs With" diagram, the old path can be red and the new path green.
  - Never colour every arrow. If everything is coloured, nothing stands out.
  - **Green only means the good or improved path.** Never use green for a problem step (for example, a query crossing the network in the "before" diagram). Problem steps are black, red or orange.
- **Fills:** at most 6 fills, one meaning per colour, from one family:
  - **Classic** (stroke `#1e1e1e`): green `#b2f2bb` for main components; blue `#a5d8ff` for network or client side; yellow `#ffec99` for highlights or outside services; violet `#d0bfff` for the control plane or "the tool"; red `#ffc9c9` for errors; teal `#99e9f2` for data or storage; grey `#e9ecef` or `#f8f9fa` for neutral groups.
  - **Dark colours are allowed** where they make the image clearer, for example a dark header bar inside a zone with white text, or a dark component box: dark green `#2b8a3e`, dark blue `#1864ab`, dark red `#c92a2a`, dark violet `#5f3dc4`, charcoal `#343a40`. Text on a dark fill is white. Dark fills count toward the 6 fills.
  - **Soft pairs** (stroke / fill): violet `#9b6ad6` / `#efe6fb`; blue `#4a8bd0` / `#e3effb`; yellow `#e0a83a` / `#fdf3d0`; teal `#2f9a8a` / `#ddf3ef`; green `#4f9a3c` / `#e5f4dd`; pink `#d4589a` / `#fbe4ef`.

### Space and sizes

- 20 px grid. Content starts at x = 40.
- **Gaps (fixed, tight):** 40 px between parts in a row (60 only when an arrow label or step badge must fit between), 40 px between rows, 30 px inside zones, 30 px between zones.
- **Padding:** 20 px inside boxes, equal on all sides. Text never touches a border.
- **Compact, not empty.** If a zone has empty space, make the zone smaller or move parts closer. Never spread parts out to fill space.
- **Standard sizes:** component box 320 × 100; small box 200 × 60; step card 220 × 160; icons 80 to 100 tall. **All icons in one diagram are the same size** (for example, all 90 × 90).

### Layout and zones

- **Architecture layout:** users and outside tools on the left; the system in the middle, inside named zones (cloud → cluster → node → Pod, at most 3 to 4 levels); data at the bottom; outside services on the right.
- **Zone label box:** name each zone with a label box **fixed in the zone's top-left corner**: its top edge sits on the zone's top border and its left edge sits on the zone's left border, with no gap (like "Control Plane" and "Worker Node" in `zone-label-style.png`). Pale yellow fill (`#fff3bf`), dark stroke (`#1e1e1e`), text size 20, box padding 10 px. Every zone uses the same style. Never inset it with a gap, never centre it, and never let it float. Draw it as a rectangle node at exactly the zone's x and y, and leave the zone's own `label` empty.

### Words

- Box names are 1 to 3 words, in official spelling.
- **Words read as short sentences, not code fragments.** A reader should understand every label without the article.
  - **Arrow words** read as a sentence with the part they start from: "[source] [arrow words] [target]". For example, kube-proxy → "Writes DNAT Rules" → iptables nat, or node-cache → "Asks CoreDNS Over TCP" → kube-dns-upstream. 2 to 5 words, starting with a verb.
    - Wrong: "No DNAT", "Endpoint", "DNAT Race", "Writes raw + filter Rules".
    - Right: "Skips The DNAT Rule", "Sends To CoreDNS Pod", "Race Drops The Query", "Writes NOTRACK Rules".
  - **Sub-text** under a name says what the part does, in 2 to 6 words, and can include the key technical value. At most 2 lines in a box.
    - Wrong: "PREROUTING, OUTPUT: NOTRACK", "INPUT, OUTPUT: ACCEPT", "1 Entry Per UDP Query".
    - Right: "Marks DNS Packets NOTRACK", "Lets DNS Packets In", "Tracks Every UDP Lookup".
  - **Notes** follow the same rule: a short phrase that says something ("Retry Waits Up To 30 s"), not a bare value.
- **Start every word in the image with a capital letter**: box names, sub-text, arrow words, zone labels ("Gets Queue Messages", "Sets Replicas 0 To 5"). The only exceptions are official lower-case names and code, which keep their exact spelling (kube-apiserver, kubectl, etcd, `minReplicas`, `queue_messages`).
- **No em dashes.** Use a colon.
- Spell-check every label.
- **No information boxes in the image.** No note panels, condition lists or explanation boxes inside the diagram. That information goes in the tip's text or a callout. Only add a note box if the user asks for one.
  - **One exception:** a short note, only if it really helps. It is **at most 5 words**, plain text with **no box around it**, placed right next to the part or arrow it describes, within 20 px (for example, "Skips Conntrack" or "Resolved On The Same Node"). A note in empty space, away from its part, is not allowed.

### Icons, labels and steps

- **Icons:** use real product icons (`list_icons`), `shape: "plain"` with the name under the icon.
  - Use **line-style coloured icons** (outline icons with colour, like the Prometheus, kube-apiserver, HPA and Pod icons in the team's diagrams) as much as possible. Use an icon for every component that has one.
  - **No suitable icon?** Put a plain box of the same size in the icon's place and write the component name inside it. List it under "Missing icons" in the reply.
- **Main label and sub-label under an icon:** the main label (component name) is **bigger** than the sub-label (main 20, sub 16). Both are **centred under the icon**, on the same centre line. The sub-label sits right under the main label, with a 5 px gap.
- **Text in boxes is centred**, left to right and top to bottom, with equal padding on all sides (at least 20 px). A box with one word or one line has that text exactly in the centre.
  - **A text extra is drawn from its left edge (`at.x`)**, not from its centre. So the tool does not centre it for you. Place it at **x = box x + (box w − text width) / 2**, with text width from the width formula in section 6, and set its `w` to the text width.
  - **One line of text in a box:** use the node's own `label` instead of a text extra. The editor centres a node label for you.
  - **Two lines (name and sub-text):** stack them as one block, and centre the block both ways: the space above the name equals the space below the sub-text.
  - **Labels under an icon:** centre each one on the icon's centre line, with the same formula.
  - The plan check script checks the centring and prints the x to use when a label is off-centre.
- **Steps:** number every flow with `step` on the edges (orange badges), starting from the user. Put a step badge **beside** its arrow (10 px away, near the arrow's start), never on it.
- **Watermark:** `@devopscube` as a small text extra, colour `#757575`, 20 px under the lowest element, right-aligned. Never use `style.brand`.

### Arrows

- **Every component has at least one arrow.** Nothing floats unconnected. If a part has no connection, it doesn't belong in the diagram.
- **Arrows almost touch, but never touch.** Each arrow ends 8 to 10 px before the icon or box it points to, and starts 8 to 10 px after the one it leaves.
- **Arrows are aligned.** A straight arrow runs from the centre of one side to the centre of the facing side. A vertical arrow lines up with the centre of both the source and the target. If they can't line up, move the box, or use one clean L-turn (`route: "elbow"`).
- **Arrow labels:** each label sits next to its **own** arrow, centred on it, never next to a different part. Leave the **same gap (10 px) between the label and the arrow**, and keep equal free space on all four sides of the label. If one side has nothing near it, keep the label close to its arrow anyway, neatly aligned. Never let a label float far away or drift towards a box.
- **Nothing overlaps.** Step numbers, labels and icon names never sit on top of a line, an arrow, a box border or a zone border. **An arrow never runs along a box or zone border;** keep at least 20 px between an arrow and any border it passes.

## 6. Tool quirks and measuring

### Tool quirks

- Use `layout: "manual"` with `at: {x, y, w, h}` on every node, zone and extra.
- **Never give an edge a `label` in manual layout. It crashes the tool.** Put arrow words as small `text` extras: above a horizontal arrow, or to the right of a vertical one, clear of the step badge.
- A `\n` in a node label is dropped. For name + sub-text: leave `label` empty, and add a name text extra (normal) and a sub-text extra (small) inside the box, centred with the formula in "Icons, labels and steps".
- Text colour on an extra is set with `stroke`.
- For a small note, use an empty rectangle node with a small text extra inside it. A `note` extra ignores `size: small`.

### Measuring (before drawing and after export)

- **Labels under or beside an icon are separate text extras with their own width,** never the icon node's own `label`. An icon node is only as wide as the icon, so its label gets cut. In the plan, write the computed text width next to every label.
- **The plan check script** does the width, frame, zone, font, edge and fill checks for you. In Claude Code, run `python3 .claude/skills/skills-lab-diagrams/check_plan.py runs/<slug>/diagram-plan.json`. In the desktop app, save the code in Appendix A as `check_plan.py` (once per chat), save the plan as `diagram-plan.json`, and run `python3 check_plan.py diagram-plan.json`. Boxes with two lines of text (a name and a sub-text such as "PREROUTING + OUTPUT, Port 53") need the width of the longer line.
- **Width check for every label:** in Playpen Sans, a small letter is about **0.53 × font size** wide, a capital **0.70 ×**, a digit **0.62 ×** and a space **0.35 ×**. A rough rule for mixed text is **0.6 × font size × number of characters**. For example, "NOTRACK Rule" (12 characters) at size 16 is about 115 px wide, so its node needs `w` of at least 135 px (20 px padding). An icon node narrower than its label cuts the label. Check this for every label in the plan before drawing, and give each text enough width so it's never cut off.
- **No text is wider than its box, its zone or the frame.** Labels and notes on the right edge must end at least 20 px inside the frame. **Side labels** (text to the right or left of an icon) and short notes must end at least 20 px inside their zone's border; if not, shorten the text, move the icon, or widen the zone. A label that touches or crosses a zone border counts as cut off.
- **Spacing:** content (the bounding box of all parts) fills at least **75%** of each frame's area, and no gap between two neighbouring parts is more than **80 px**.
- **After export:** in Claude Code, run a short script on the `export_drawing` result to check the width, frame and spacing rules. In the desktop app, check the same things by reading the exported coordinates. Also check every label, sub-label and arrow word by eye: **no text is cut off.**
- If a check fails, fix the layout and call `update_drawing` on the **same** canvas (never a new canvas).

### Cut-off text after drawing

The drawing tool sets the width of every text element itself, and for Playpen Sans it often gives text with many capitals a few pixels too little. The editor then cuts the last letter (for example, "CoreDNS Pod" shows as "CoreDNS Poc"). The plan check can't see this, because the plan's widths are right.

- **After every `create_drawing` or `update_drawing`, run the export check script** on the `export_drawing` result. In Claude Code, a large export is saved to a file automatically; run `python3 .claude/skills/skills-lab-diagrams/check_export.py <that file>`. In the desktop app, save the code in Appendix B as `check_export.py` and run it on the saved export.
- For each cut-off label, first try a fix in the plan: a shorter label, or fewer capitals where the official name allows it (for example, "Sends To CoreDNS" → "Sends To The DNS Pod"). Official names like "CoreDNS Pod" stay as they are.
- **List every label that is still cut** under "Cut labels" in the Step 10 reply. The editor fixes each one in seconds: double-clicking the text in the editor makes it measure the text again.

## 7. Diagram checklist (after `export_drawing`)

- [ ] One canvas for this draft in "Skills.DevopsCube (Tips)" (no "v2" or "v3"), with **all** diagrams of this tip in it, side by side or one under another, nothing overlapping, each with its frame name.
- [ ] Detailed, not an overview: the real objects in the path (rules, tables, interfaces, Services, config files), technical labels (IPs, ports, protocols), control path dashed and data path solid, and no controller drawn in the packet path. Every detail is verified.
- [ ] Outside parts (other nodes, upstream services) sit above or below the main zone, not beside it, and there's no empty column on the right.
- [ ] Each diagram uses the type that fits what it shows (Without vs With only when a feature replaces or improves a default path). Shared components drawn once. Outcomes shown with ✅ / ❌ cards.
- [ ] Each diagram in its own frame of 16:9 or 4:5, the right one for its shape, content fitted inside. No long strip, readable on a phone. No title in the image.
- [ ] Only Playpen Sans, only sizes 36/28/20/16. Sharp corners. All lines and arrows the same thin width.
- [ ] Most arrows black. At most 2 accent colours, only on the key flow; green only for the good path. At most 6 fills.
- [ ] Zone label boxes fixed in the zone's top-left corner, flush with the top and left borders, all in the same style.
- [ ] Line-style coloured icons where they exist, all the same size. A labelled box wherever no icon was found, listed in the reply.
- [ ] Main labels bigger than sub-labels, both centred under the icon. Text centred in boxes with equal padding (the plan script's centring check passed).
- [ ] Every arrow label reads as a sentence with its source and target, and every sub-text says what the part does. No bare code fragments like "No DNAT" or "INPUT, OUTPUT: ACCEPT".
- [ ] Every word starts with a capital letter (except official lower-case names and code), spelled right, no em dashes, no stray text.
- [ ] No information or note boxes. Any note is at most 5 words, plain text, with no box.
- [ ] Numbered flow with a clear start and end. Every component has at least one arrow.
- [ ] Arrows end 8 to 10 px before boxes and icons, and are aligned centre to centre. Every arrow label sits next to its own arrow, with equal space around it.
- [ ] No step badge, label or name on top of a line or border.
- [ ] The width check passed, and no text is cut off at a box, zone or frame edge. The export check script ran after the last drawing call, and any label it still reports is listed under "Cut labels".
- [ ] The spacing check passed: content fills at least 75% of each frame, no gap over 80 px, no large empty areas.
- [ ] Compared with the reference diagrams: at least as tight, as clear and as easy to follow.
- [ ] Every fact matches the tip and the official docs (field names, arrow directions, order).
- [ ] Watermark present.

## Appendix A: check_plan.py

Save this code exactly as it is. It uses a four-backtick fence because the code itself contains three backticks.

````python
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
    elif label:
        need = text_width(label, 20) + 40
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

# ---- edges -------------------------------------------------------------
for e in plan.get("edges", []):
    if e.get("label"):
        fail(f"edge {e['from']}->{e['to']} has a label: it crashes manual layout; use a text extra")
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
            fail(f"frame '{f['name']}': parts beside the main zone make the diagram {bx1 - bx0 - widest:.0f} px wider than the zone: move outside parts (for example CoreDNS Pods, upstream DNS) above or below the zone")
    if bx1 > f["x"] + f["w"] or by1 > f["y"] + f["h"] or bx0 < f["x"] or by0 < f["y"]:
        fail(f"frame '{f['name']}': something sticks out of the frame")

for line in fails + warns:
    print(line)
print(f"RESULT: {len(fails)} FAIL, {len(warns)} WARN")
sys.exit(1 if fails else 0)
````

## Appendix B: check_export.py

Save this code exactly as it is.

````python
#!/usr/bin/env python3
"""Skills Content Lab: finds cut-off text in a drawn canvas.

Usage: python3 check_export.py export.json

export.json is the output of export_drawing (in Claude Code, a large
export is saved to a file automatically; pass that file). The drawing
tool sets each text element's width itself. When that width is smaller
than the real width of the text in Playpen Sans, the editor cuts off the
last letters (for example "CoreDNS Pod" shows as "CoreDNS Poc").

Prints one FAIL line per cut-off text, then a RESULT line.
Exit code 1 if anything FAILs.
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

fails = []
for el in scene["elements"]:
    if el.get("type") != "text" or el.get("isDeleted"):
        continue
    need = real_width(el.get("text", ""), el.get("fontSize", 20))
    if need > el.get("width", 0) + 2:
        fails.append(f"FAIL \"{el['text'][:40]}\" is cut off: it needs about {need:.0f} px but the editor gives it {el['width']:.0f} px")

for line in fails:
    print(line)
print(f"RESULT: {len(fails)} FAIL")
sys.exit(1 if fails else 0)
````
