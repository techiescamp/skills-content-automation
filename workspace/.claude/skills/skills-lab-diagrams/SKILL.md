---
name: skills-lab-diagrams
description: Excalidraw diagram rules for Skills Content Lab tip drafts (draw.devopsproject.dev, collection "Skills.DevopsCube (Tips)"). Use only inside the Skills Content Lab flow, at Step 7, before planning and drawing the diagrams of a tip.
---

# Skills Content Lab: Diagram rules

Draw **every diagram the tip needs** for a beginner to understand it. There is no fixed number. For example, one diagram for the problem and one for how it works. Each diagram must earn its place: if the text is clear without it, leave it out.

**Only technical diagrams.** Each image is a technical architecture diagram or a workflow diagram. No decorative pictures and no text-only boxes.

## 0. Technical depth: detailed, not an overview

The diagrams are **detailed technical diagrams**. They show how the feature really works, with **more detail than the text**. The writer's diagram list is a starting point, not the limit.

- **Show the real objects in the path,** where they apply: Pods, Service ClusterIPs, rules (named by what they do, with the iptables or nftables chain as a small sub-label), kernel tables, network interfaces, `hostNetwork` Pods, DaemonSet Pods on **every** node shown, controllers, ConfigMaps and config files.
- **Label the technical values:** IPs (for example, a Service IP or a Pod IP), ports, protocols (for example, TCP 443), Service names (for example, `orders-api`) and rule names.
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
5. Check the result with `export_drawing`, then run **both** export scripts on the saved export file: `scripts/check_export.py` (cut labels, WARN only) and `scripts/check_overlap.py` (arrows into boxes, badges on arrows or borders, arrows through text: **FAIL**). Then go through the checklist in section 7. Every overlap FAIL is a content issue: fix it in a fix round.
6. **Fix mistakes on the same canvas.** If something is wrong, or the Step 9 review sends diagram issues, fix the plan file, run the plan check script again until it shows no FAIL, then call `update_drawing` with the **same canvas id** and the full corrected description of **all** the diagrams of this tip. The canvas keeps its link, so the draft link stays the same, and the old version stays in the canvas history.
7. **Fix rounds have limits, so the run doesn't wait on the diagrams.**
   - **Wrong content** (a wrong step, a missing part, a wrong label, arrows in the wrong direction or crossing, and every FAIL from the overlap check script): at most **2** `update_drawing` rounds. If overlap FAILs are still left after 2 rounds, list each one under "Diagram problems left" in the reply; never call them tool limits.
   - **Looks only** (spacing, alignment, a label a few pixels off): at most **1** round, and only if you can fix every looks issue in that one round.
   - **Never use a round for a known tool limit** (section 6, "Known tool limits"). When only tool limits are left, stop and list them in `diagrams.md`.
   - If problems are still left after these rounds, keep the best version and list them in the reply. The Step 9 review fix rounds follow the same limits.

## 3. Diagram types

**Choose the diagram type for each diagram by what it must show.** Not every diagram is a comparison.

| The diagram must show… | Use |
|---|---|
| A feature that replaces or improves a default path (for example, without and with a cache, or iptables vs IPVS) | **Without vs With** comparison |
| Which components exist and how they connect (for example, a controller, its CRDs and the Pods it manages) | **Architecture** diagram |
| One request or job moving through steps (for example, a DNS query, an image signing pipeline) | **Workflow / request flow** with numbered steps |
| The use case in the intro: who talks to what, and where it goes wrong (for example, an app, its node and the service it calls) | **Simple use-case** diagram: 3 to 6 parts, **no numbers**, one ❌ where it goes wrong |
| A conversation between two or three parties over time (for example, a TLS handshake, an OIDC token exchange) | **Sequence** diagram |
| States or phases over time (for example, Pod startup, probe timeline, a rollout) | **Lifecycle / timeline** diagram |
| Options side by side (for example, three scheduling modes) | **Comparison table** diagram |

A tip can mix types: for example, one Without vs With diagram followed by one request-flow diagram for the details. **But no two diagrams show the same path.** If a later diagram walks through the fixed path (for example, a cache hit), the problem diagram shows only the path without the fix.

**Use step numbers only where the order matters.**
- **Number:** workflow / request-flow diagrams, sequence diagrams, and any diagram where a reader can't tell the order without numbers.
- **Don't number:** architecture diagrams, the simple use-case diagram in the intro, Without vs With comparisons, comparison tables and timelines (their order is already left to right or top to bottom). Arrows and their words show the connections.
- `flow.md` says for each diagram whether it is numbered. If you are not sure, ask: *Would a reader follow this picture without the numbers?* If yes, leave them out.

- **For a Without vs With diagram:** put both paths in **one** diagram, stacked: the old path in the top zone, the new path in the zone below. This shows the difference at a glance.
- **Draw a shared component once,** outside the zones, and point both paths at it. Never draw the same component twice.
- **Put outside parts above or below the main zone, never beside it.** Parts that live outside the node or cluster (for example, Pods on other nodes, an external API, a registry) go in a row under or over the main zone. Placing them beside the zone makes the diagram wide, leaves empty space next to them, and shrinks everything when the image is scaled to the page width. The plan check script fails when parts beside the main zone add more than 200 px of width.
- **No fake placeholders in labels** like "10.244.y.y". Use a real value from the lab, or plain words ("Pod IP").
- **Show decision outcomes as result cards:** ✅ for the success outcome (for example, "Cache Found: Resolved Locally") and ❌ for the other outcome (for example, "Cache Not Found"). Use them instead of a diamond with small text.
- **A result card is a branch point, not a stop on the way back.** Arrows leave it towards what happens next. An answer that comes back is drawn to the part that really receives it (for example, a cache answer goes into the "Answer Cache" box, not into the "❌ Cache Not Found" card).
- **Each arrow has its own line.** A request and its answer never share one line with two labels on it. Draw them as two parallel arrows 20 px apart, each with its own step number and words, so the reader can see which way each one goes.
- **An answer arrow starts at the part that sends the answer** (for example, the backend Pod), not at a rule table it passed on the way.
- **One idea per diagram.** About 10 to 25 parts at most per diagram (a part is a node: an icon, a box or a result card). The plan check script fails above 25.
  - **If a flow needs more, split it into two diagrams** in the same canvas, for example "cache hit path" and "cache miss path". Two clear diagrams are better than one crowded one.
  - **Keep "who sets this up" arrows light.** If more than 3 dashed control-path arrows are needed (for example, a Pod that creates an interface, writes raw rules and writes filter rules), group them into one arrow to the group of rules ("Writes The iptables Rules"), or move them to their own small diagram.
- **Arrows never cross each other** and never run through a label. If two arrows would cross, move a part or route one arrow around with one L-turn. The plan check script warns when two straight arrows cross.
- **Only things a packet or request really passes through sit in the data path.** A record or table that is only updated on the side (for example, a connection table or a cache record) hangs off the path with a short dashed arrow; the main arrow goes straight from the rule to the target.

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
  - **Arrow words** read as a sentence with the part they start from: "[source] [arrow words] [target]". For example, kube-proxy → "Writes Service Rules" → iptables, or the drain → "Asks To Evict" → API server. 2 to 5 words, starting with a verb.
    - Wrong: "No Evict", "Endpoint", "PDB Check", "Writes rules + config".
    - Right: "Skips The Rewrite Rule", "Sends To The Backend Pod", "Checks The Budget", "Writes Routing Rules".
  - **Sub-text** under a name says what the part does, in 2 to 6 words, and can include the key technical value. At most 2 lines in a box.
    - Wrong: "minAvailable: 2", "INPUT, OUTPUT: ACCEPT", "1 Entry Per Query".
    - Right: "Keeps 2 Pods Running", "Lets The Traffic In", "Tracks Every Request".
  - **Notes** follow the same rule: a short phrase that says something ("Retry Waits Up To 30 s"), not a bare value.
- **Start every word in the image with a capital letter**: box names, sub-text, arrow words, zone labels ("Gets Queue Messages", "Sets Replicas 0 To 5"). The only exceptions are official lower-case names and code, which keep their exact spelling (kube-apiserver, kubectl, etcd, `minReplicas`, `queue_messages`).
- **No em dashes.** Use a colon.
- Spell-check every label.
- **No information boxes in the image.** No note panels, condition lists or explanation boxes inside the diagram. That information goes in the tip's text or a callout. Only add a note box if the user asks for one.
  - **One exception:** a short note, only if it really helps. It is **at most 5 words**, plain text with **no box around it**, placed right next to the part or arrow it describes, within 20 px (for example, "Skips The Rule" or "Answered On The Same Node"). A note in empty space, away from its part, is not allowed.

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
- **Steps:** in a **numbered** diagram (section 3, "Use step numbers only where the order matters"), number the flow starting from the user. Diagrams that don't need numbers have no badges at all.

### Arrows and badges that never overlap (tested recipe)

Two tool behaviours cause overlaps, so never leave arrow ends or badges to the tool:
- The tool's `step` field draws the badge **on** the arrow.
- The tool puts arrow ends on its own 20 px grid. An edge drawn straight to a box often ends **inside** that box's left or top side.

This recipe was tested on the real tool: every arrow stopped exactly 10 px from its box, in all four directions. It uses as few extra nodes as possible, because **the tool accepts at most 120 nodes per drawing** (all frames together, anchors and badges included).

1. **Grid.** Put box and icon edges that arrows touch on multiples of 10 that are **not** multiples of 20 (for example x = 330, 470; y = 230, 310). Put every box centre that an arrow runs through on a multiple of 20 (for example a box from y 170 to 230 has its centre at 200). The tool rounds positions to 5 anyway.
2. **Right and bottom sides: connect directly.** An arrow that leaves or enters a box through its **right** or **bottom** side can connect to the box itself. With the side on a multiple of 20 plus 10, the arrow stops exactly 10 px away.
3. **Left and top sides: use one anchor.** An arrow that leaves or enters a box through its **left** or **top** side must connect to an invisible anchor node instead, because the tool would end it inside the box. Anchor: `shape: "plain"`, `label: " "` (one space; an empty label makes the tool drop the node), `w 5, h 10` for a horizontal arrow or `w 10, h 5` for a vertical one. One anchor per arrow end; never share one.
   - Box **left** edge at E: anchor `x = E - 15`. Box **top** edge at E: anchor `y = E - 15`. The arrow end lands 10 px outside.
   - The other coordinate puts the anchor on the arrow line: `y = line - 5` for a horizontal arrow, `x = line - 5` for a vertical one.
   - Example: from box A (right side 330) to box B (left side 470) on line y = 200: connect the edge from `A` to an anchor at (455, 195). The arrow runs from x 340 to x 460.
   - So a left-to-right or top-to-bottom arrow needs one anchor, at its end. A right-to-left or bottom-to-top arrow needs one anchor, at its start.
4. **Badges.** Never use `step` on an edge. Draw each badge as its own node: `shape: "ellipse"`, `w 30, h 30`, `fill: "#ffd8a8"`, `stroke: "#1e1e1e"`, label `"1"`, `"2"`… Put it **15 px beside the line** (above a horizontal arrow, to the right of a vertical one), near the arrow's start. For the example above: badge at (380, 155), so its bottom is at 185 and the line at 200. Keep it fully inside its zone, at least 10 px from every border, box and text.
5. **Words.** Put an arrow's words on the other side of the line from its badge, 8 to 10 px from the line. A badge and words on one arrow need at least 100 px of arrow.
6. **L-shaped arrows:** use two straight edges through a shared corner anchor only when a straight line is impossible, and check the result with the overlap script.

7. **Node budget.** Count every node in the plan, including anchors and badges: at most **115** for the whole canvas. If a 4-frame tip is over, first check that anchors are only on left and top sides, then simplify (merge parts that do the same job, drop decoration). Never split the canvas and never drop a real step.

The plan check script fails an edge that uses `step`, a straight edge that meets a left or top side without an anchor, a right or bottom side that isn't on a multiple of 20 plus 10, an anchor with an empty label, and a plan with more than 115 nodes. Anchors and badges don't count towards the 25 parts per frame. The overlap check script (`scripts/check_overlap.py`) checks the drawn result after `export_drawing`.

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

### Known tool limits (don't spend a round on these)

The drawing tool does a few things we can't change from the plan. Fix rounds can't remove them, so never call `update_drawing` only for these:

- **Text with many capitals gets a few pixels too little width,** so the editor cuts the last letter (for example "KUBE-SERVICES" shows as "KUBE-SERVICE!"). Official names stay as they are. The export check script reports these as WARN. List them under "Cut labels"; the editor fixes each one with a double-click.

**Not tool limits (these must be fixed):** an arrow that ends inside or on a box or icon, a step badge on an arrow or on a border, and an arrow through text or another box. They come from how the plan places things, so the overlap check script fails them and they count as **content** issues. Section 5, "Arrows and badges that never overlap", says how to place them so they come out right the first time.
- **Edge labels crash the tool** (see "Tool quirks"), so arrow words are always text extras.

If you are fixing other issues in a round anyway, you may also try a shorter label for a cut one in the same round.

### Measuring (before drawing and after export)

- **Labels under or beside an icon are separate text extras with their own width,** never the icon node's own `label`. An icon node is only as wide as the icon, so its label gets cut. In the plan, write the computed text width next to every label.
- **The plan check script** does the width, frame, zone, font, edge and fill checks for you. The script ships with this skill, in `scripts/check_plan.py`. In Claude Code, run `python3 .claude/skills/skills-lab-diagrams/scripts/check_plan.py runs/<slug>/diagram-plan.json`. In the desktop app, this skill's folder (scripts included) is in the code execution sandbox: save the plan as `diagram-plan.json` and run `python3 <this skill's folder>/scripts/check_plan.py diagram-plan.json`. If you can't find the folder, search the sandbox for `check_plan.py`. Boxes with two lines of text (a name and a sub-text such as "PREROUTING + OUTPUT, Port 53") need the width of the longer line.
- **Width check for every label:** in Playpen Sans, a small letter is about **0.53 × font size** wide, a capital **0.70 ×**, a digit **0.62 ×** and a space **0.35 ×**. A rough rule for mixed text is **0.6 × font size × number of characters**. For example, "NOTRACK Rule" (12 characters) at size 16 is about 115 px wide, so its node needs `w` of at least 135 px (20 px padding). An icon node narrower than its label cuts the label. Check this for every label in the plan before drawing, and give each text enough width so it's never cut off.
- **No text is wider than its box, its zone or the frame.** Labels and notes on the right edge must end at least 20 px inside the frame. **Side labels** (text to the right or left of an icon) and short notes must end at least 20 px inside their zone's border; if not, shorten the text, move the icon, or widen the zone. A label that touches or crosses a zone border counts as cut off.
- **Spacing:** content (the bounding box of all parts) fills at least **75%** of each frame's area, and no gap between two neighbouring parts is more than **80 px**.
- **After export:** in Claude Code, run `python3 .claude/skills/skills-lab-diagrams/scripts/check_overlap.py <export file>` and `check_export.py` on the `export_drawing` result. The overlap script must show 0 FAIL before the diagram is done. In the desktop app, check the same things by reading the exported coordinates. Also check every label, sub-label and arrow word by eye: **no text is cut off** at a box, zone or frame edge. (Cut last letters from the known tool limit are listed, not fixed.)
- If a check fails, fix the layout and call `update_drawing` on the **same** canvas (never a new canvas), within the round limits in section 2.

### Cut-off text after drawing

The drawing tool sets the width of every text element itself, and for Playpen Sans it often gives text with many capitals a few pixels too little. The editor then cuts the last letter (for example, "CoreDNS Pod" shows as "CoreDNS Poc"). The plan check can't see this, because the plan's widths are right.

- **After every `create_drawing` or `update_drawing`, run the export check script** on the `export_drawing` result. The script ships with this skill, in `scripts/check_export.py`. In Claude Code, a large export is saved to a file automatically; run `python3 .claude/skills/skills-lab-diagrams/scripts/check_export.py <that file>`. In the desktop app, save the export as `export.json` and run `python3 <this skill's folder>/scripts/check_export.py export.json`.
- **Before drawing,** avoid the cut: where a label isn't an official name, prefer words with fewer capitals (for example, "Sends To CoreDNS" → "Sends To The DNS Pod"). Official names like "CoreDNS Pod" or "KUBE-SERVICES" stay as they are.
- **After drawing,** a cut label is a known tool limit (see "Known tool limits"). Don't start a fix round for it. If you are already fixing other issues, you may try a shorter non-official label in that same round.
- **List every label that is still cut** under "Cut labels" in the Step 10 reply. The editor fixes each one in seconds: double-clicking the text in the editor makes it measure the text again.

## 7. Diagram checklist (after `export_drawing`)

**The master checklist `references/checklist.md` (in the skills-lab-writing skill) is the full list of every rule, with an ID for each.** The reviewer marks every ID PASS, FAIL or N/A. The items below repeat the most important ones; where they and the master checklist differ, the master checklist wins.

- [ ] Step numbers appear only on diagrams that need them (request flows, sequences). Architecture, use-case and comparison diagrams have none.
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
- [ ] No step badge, label or name on top of a line or border, and no arrow ends inside or on a box or icon: `check_overlap.py` shows 0 FAIL.
- [ ] No box or zone label wraps onto two lines (give zone labels the plan width the plan check asks for; `check_overlap.py` fails a wrapped label).
- [ ] Boxes are named by what they do (for example, "Rewrite Rule" or "Budget Check"), not by low-level names a beginner doesn't know (for example, an iptables chain name); such a name may be the small sub-label. Sub-labels agree with the arrow order (checklist R01, R08).
- [ ] The width check passed, and no text is cut off at a box, zone or frame edge. The export check script ran after the last drawing call, and any label it still reports is listed under "Cut labels".
- [ ] The spacing check passed: content fills at least 75% of each frame, no gap over 80 px, no large empty areas.
- [ ] Compared with the reference diagrams: at least as tight, as clear and as easy to follow.
- [ ] Every fact matches the tip and the official docs (field names, arrow directions, order).
- [ ] Watermark present.


