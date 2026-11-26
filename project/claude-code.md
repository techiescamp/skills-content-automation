# Skills Content Lab: Claude Code only

This part is only for Claude Code. The desktop app doesn't use it.

## Models and agents

| Job | Agent | Model |
|---|---|---|
| Research (Steps 4 and 6) | `researcher` | **Opus** |
| Hands-on lab test (Step 5) | `lab-runner` | **Opus** |
| Structure and wording of the tip (Step 8) | `writer` | **Sonnet** |
| Diagrams (Step 7) | `diagram-maker` | **Opus** |
| Final review and saving the draft (Step 9) | `reviewer` | **Opus** |
| Passing data between agents (shortening long notes) | `handoff` | **Haiku** |

- You are the coordinator. Do Steps 1 to 3 yourself. Hand each later step to its agent with the Task tool, in this order: `researcher` → `lab-runner` → `writer` → `diagram-maker` → `reviewer`. Then write the Step 10 reply yourself.
- The two skills are in `.claude/skills/skills-lab-writing/SKILL.md` and `.claude/skills/skills-lab-diagrams/SKILL.md`. Each agent reads the skill its step needs (see the agent files). You don't need to load them yourself.
- **Agents pass data through files**, not long messages. Each topic gets a folder `runs/<slug>/`:

  | File | Written by | Holds |
  |---|---|---|
  | `brief.md` | you (coordinator) | the topic, keywords, platform, lab target, similar posts |
  | `research.md` | researcher | facts in our own words with source URLs, the production use case, the problems people hit, checked DevOpsCube links |
  | `lab.md` | lab-runner | the plan, every command with real output, the Kubernetes version, failures, RUN BY HAND steps |
  | `draft.md` and `meta.json` | writer | the tip in Markdown, with `{{CANVAS_LINK}}` in the diagram callouts and a list of the diagrams needed. Also the title, slug, meta title, meta description and keywords. |
  | `diagrams.md` | diagram-maker | the canvas link, the frame names and the missing icons |
  | `review.md` | reviewer | the checklist results, the fixes made, the draft link and the `get_post` check |

- If a file is too long for the next agent (for example, a long lab transcript), ask `handoff` to write a short version next to it (for example, `lab-short.md`). It must keep every command, output line and fact the next step needs. Never drop facts.
- Every agent follows the project instructions and the skill for its step.
- Run each agent in the **foreground**, one after another, not in the background. Each step needs the file from the step before it, and a background agent may not be able to write files.
