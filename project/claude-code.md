# Skills Content Lab: Claude Code only

This part is only for Claude Code. The desktop app doesn't use it.

## Before every run: check the drawing tools are allowed

Find the drawing tools you have (`create_drawing`, `update_drawing`, `export_drawing`) and note their full names, for example `mcp__<server>__update_drawing`. Read `.claude/settings.json`. If no line in its `allow` list covers that `mcp__<server>__` prefix, **stop before Step 1** and tell the user the one line to add, for example `"mcp__<server>__*"`. A run without this line gets its drawing calls denied halfway through.

## Models and agents

| Job | Agent | Model |
|---|---|---|
| Research (Steps 4 and 6) | `researcher` | **Opus** |
| Hands-on lab test (Step 5) | `lab-runner` | **Sonnet** |
| Structure and wording of the tip (Step 8, and text fixes in Step 9) | `writer` | **Opus** |
| Diagrams (Step 7) | `diagram-maker` | **Opus** |
| Final review and saving the draft (Step 9) | `reviewer` | **Opus** |
| Passing data between agents (shortening long notes) | `handoff` | **Haiku** |

- You are the coordinator. Do Steps 1 to 3 yourself. In Step 1, write `hands-on: yes` or `hands-on: no` with a one-line reason in `brief.md`. **If the user said "no hands-on", "concept only" or "no lab", it is always `no`.** Then run the later steps in this order, with the speed rules below:
  1. **Only with `hands-on: yes`: right after Step 3, start the cluster yourself** with `lab_start` (the target from Step 2), and write the lab id in `brief.md`. Don't wait for it: a cluster takes minutes to boot, and it boots while research runs.
  2. `researcher` (Steps 4 and 6). It also writes `flow.md`.
  3. **Flow check:** call `reviewer` in **flow-check mode** (about 3 minutes). It checks the numbered steps in `flow.md` against `research.md` and the official manifest, and fixes `flow.md` itself. This catches wrong step orders before anything is drawn or written.
  4. **Start `diagram-maker` in the background** (it draws from `flow.md` and `research.md`, so it doesn't need the lab). Its tools are all allowed in `.claude/settings.json`, so it never waits for approval.
  5. **Only with `hands-on: yes`:** while the diagrams are drawn, run `lab-runner` (Step 5) in the foreground. It uses the cluster you already started.
  6. Then run `writer` (Step 8) in the foreground. With hands-on, it needs `lab.md`. With `hands-on: no`, it starts right after the flow check and works from `research.md` and `flow.md` only.

  **With `hands-on: no`, there is no lab at all:** skip `lab_targets` (Step 3), `lab_start`, `lab-runner` and every other lab tool, and never write a hands-on section. The reply says "Tested on: not tested (no hands-on)".
  7. **Wait for the diagram-maker's completion notice** before the review. If its `diagrams.md` or `diagram-plan.json` is missing, run it again in the foreground. If the lab-runner added a "STEP CHANGE" note to `flow.md`, call `diagram-maker` in fix mode for it now.
  8. The review loop below.
  9. The Step 10 reply, which you write yourself.

## Speed rules (same steps, less waiting)

- **Respect the diagram round limits** in the diagrams skill (section 2, item 7): at most 2 rounds for wrong content, 1 for looks, and none only for cut labels. Cut labels go under "Cut labels" in the reply.
- **The whole run must finish within 60 minutes.** Keep to this time budget, and check `timing.md` before every step:

  | Step | Budget |
  |---|---|
  | Steps 1 to 3 (topic, Ghost search, cluster check) | 3 min |
  | Research and `flow.md` | 8 min |
  | Flow check | 3 min |
  | Lab (while the diagrams are drawn) | 10 min |
  | Writer (after the lab, while the diagrams finish) | 8 min |
  | Diagrams (start right after the flow check; lab and writer run during this time) | 25 min |
  | Review loop | 15 min |
  | Step 10 reply | 2 min |

  - The review loop has **at most 2 rounds** in Claude Code, with one exception: if round 2 still finds issues and `timing.md` shows **under 45 minutes** so far, run a **third round** (fix, then review). Round 3 is always the last round.
  - **At 50 minutes**, whatever step is running, tell the reviewer its next round is the **last round**: it saves the draft and lists every issue left under "Verification" and "Diagram problems left". Never let a run go past 60 minutes for more fixes.
  - If one step goes over its budget by more than 5 minutes, write why in `timing.md` and in the Step 10 reply.
- **Time every step.** Before and after each step, run `date +%H:%M:%S` and add a line to `runs/<slug>/timing.md` (step, start, end). Put the total time and the slowest step in the Step 10 reply, so we know where the time goes.
- **Never stop for approval.** If a command asks for permission, the run waits until a human answers. Use only the commands allowed in `.claude/settings.json`. If a step needs something else, mark it RUN BY HAND instead of waiting.
- **Don't fetch what the skills already describe.** The writing skill already describes the reference tips and the iximiuz Labs feel. Agents open those pages only if they are unsure.
- **Run independent agents in parallel** only where this file says so (the background diagram-maker in steps 4 to 7 above, and the fix step of the review loop). Everything else stays in order, because each step needs the file from the step before it.
- **The review loop (Step 9), 2 rounds (3 when under 45 minutes, see the time budget):**
  1. Call `reviewer` with the slug and the round number.
  2. Run `python3 .claude/skills/skills-lab-writing/scripts/check_review.py runs/<slug>/review-<round>.md`. If it shows any FAIL (an ID was skipped), send the reviewer back to finish the table before anything else; this doesn't count as a new round. Never accept a review or a save that skipped an ID.
  2a. If it replies "READY" (last round), run the **save gate** yourself: `check_draft.py runs/<slug>/draft.md runs/<slug>/meta.json` and `check_overlap.py` on the newest export. If either shows a FAIL, send the FAIL lines back to the reviewer once to fix (text) or to `diagram-maker` in fix mode (diagram), then run the gate again. Then tell the reviewer "save". Never let a draft be saved with a `check_draft.py` FAIL; if one is left after the retry, put it first in the Step 10 reply.
  2b. If it replies "SAVED", the loop ends.
  3. If it replies "ISSUES", read `runs/<slug>/review-<round>.md`.
     - If it has **both** Text and Diagram issues, and no Text issue changes the numbered steps or `flow.md`, call `writer` and `diagram-maker` in fix mode **at the same time** (two Task calls in one message).
     - If a Text issue changes the steps, call `writer` first, then `diagram-maker`.
     - If it has only one kind of issue, call only that agent.
  4. Call `reviewer` again with round 2. Add the words "last round" unless the third-round exception applies (issues likely remain and `timing.md` shows under 45 minutes; then say "not last round"). In the last round, the reviewer saves the draft even if issues are left, and lists them.
- Never fix issues yourself, and never skip the reviewer's next round after a fix. (In the last round, the reviewer fixes small Text issues itself and reruns `check_draft.py` before saving; see its step 6.)
- The two skills are in `.claude/skills/skills-lab-writing/SKILL.md` and `.claude/skills/skills-lab-diagrams/SKILL.md`. Each agent reads the skill its step needs (see the agent files). You don't need to load them yourself.
- **Agents pass data through files**, not long messages. Each topic gets a folder `runs/<slug>/`:

  | File | Written by | Holds |
  |---|---|---|
  | `brief.md` | you (coordinator) | the topic, keywords, platform, lab target, similar posts |
  | `research.md` | researcher | facts in our own words with source URLs, the production use case, the problems people hit, checked DevOpsCube links |
  | `flow.md` | researcher (reviewer fixes it in the flow check; lab-runner adds notes) | the question chain the tip answers, the diagrams it needs, and each diagram's numbered steps with the real objects, IPs, ports and rules in each step |
  | `timing.md` | you (coordinator) | the start and end time of every step |
  | `lab.md` | lab-runner | the plan, every command with real output, the Kubernetes version, failures, RUN BY HAND steps |
  | `draft.md` and `meta.json` | writer | the tip in Markdown, with `{{CANVAS_LINK}}` in the diagram callouts and a list of the diagrams needed. Also the title, slug, meta title, meta description and keywords. |
  | `diagrams.md` | diagram-maker | the canvas link, the frame names and the missing icons |
  | `diagram-plan.json` | diagram-maker | the exact `create_drawing` input plus a `frames` list, checked by the plan check script |
  | `flow-check.md` | reviewer (flow check) | what it checked in `flow.md` and every change it made |
  | `review-<round>.md` | reviewer | the issue list for that round (Text and Diagrams), and, in the last round, the draft link and the `get_post` check |

- If a file is too long for the next agent (for example, a long lab transcript), ask `handoff` to write a short version next to it (for example, `lab-short.md`). It must keep every command, output line and fact the next step needs. Never drop facts.
- Every agent follows the project instructions and the skill for its step.
- Run each agent in the **foreground**, except the first `diagram-maker` run (steps 4 to 7 above). A background agent can still write files and use the Excalidraw tools, but a permission prompt would make it wait for a human. It runs in the background only because every tool it needs is in the allow list. Parallel runs in the review loop are two foreground Task calls in one message.

## Fix a saved draft from a review file

Use this when the user says "fix the draft with <file>" and gives a review file (for example `fix-<topic>.md` from the desktop app). The user never edits the draft or the canvas by hand.

1. Find the run folder: the review file names the topic. List `runs/` and pick the folder whose `brief.md` has that topic. If none exists, say so and stop.
2. Copy the review file to `runs/<slug>/review-user.md`. It has a **Text** list, a **Diagrams** list and, if given, a **Corrected text** block.
3. Call `writer` in fix mode with `review-user.md`. If the file has a Corrected text block, the writer uses it as the new `draft.md` body, keeps the callout HTML and `{{CANVAS_LINK}}` in place of the `KEEP …` lines, and then runs `check_draft.py`.
4. Call `diagram-maker` in fix mode with `review-user.md` (same message as step 3, two Task calls). It changes `diagram-plan.json` and calls `update_drawing` on this run's own canvas only. Never a new canvas, and never another drawing.
5. Call `reviewer` with "last round". It checks the review file's items are all done, runs the scripts, and saves the draft with `create_draft_post`. The Ghost connector can't change or delete the old draft, so this makes a new draft. Say in the reply that the old draft can be deleted in Ghost.
6. Reply with the new draft link, the canvas link and what changed. Time limit: 20 minutes.
