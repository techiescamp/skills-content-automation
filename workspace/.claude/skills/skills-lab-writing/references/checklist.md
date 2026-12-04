# Master checklist: every rule, one place

This is the **single list** of everything the user has asked for. It merges the project instructions, both skills and every instruction the user gave in chat. Where two instructions conflicted, they are merged here and the merged rule wins.

- The **writer** reads the T, W and H parts before writing, and checks the draft against them before handing it over.
- The **diagram maker** reads the D part before planning, and checks the canvas against it before handing it over.
- The **reviewer** checks **every ID**, every round, and writes one row per ID in `review-<round>.md`: `| ID | PASS |`, `| ID | FAIL | what is wrong, where |` or `| ID | N/A | why |`. The script `scripts/check_review.py` fails a review that skips any ID. A missing row counts as a FAIL.
- "Script" means a check script fails it automatically. "Read" means a person or agent must check it by reading.

## P. Process and safety

| ID | Rule | How |
|---|---|---|
| P01 | One topic gives one Ghost draft and one Excalidraw canvas. Several topics give several drafts, never merged. | Read |
| P02 | The Ghost connector only creates drafts. Never publish, update or delete anything in Ghost. | Read |
| P03 | Never create an EKS or DOKS cluster. Generic topics use a fresh kind cluster; EKS or DOKS topics use the current kubectl context, which the user sets up. | Read |
| P04 | No approvals during a run. Use only allowed commands; anything else is marked RUN BY HAND. If a permission check denies a call, stop and report; never work around it. | Read |
| P05 | The Ghost key never appears in files or chat. | Read |
| P06 | Never draw over, change or delete another drawing. New canvas per draft; `update_drawing` only on this draft's own canvas. | Read |
| P07 | Hands-on is decided at Step 1. If the user says "no hands-on", "concept only" or "no lab", there is no lab at all and no hands-on section. | Read |
| P08 | Only tested facts go in a hands-on tip: every command and output comes from the lab. Untested steps are RUN BY HAND and marked. | Read |
| P09 | Research uses official docs first, then verified community sources. Every fact in the tip is backed by `research.md` or the lab. | Read |
| P10 | Models: Opus for research, writing, diagrams and review; Sonnet for the lab; Haiku for hand-offs. Never Fable unless the user asks. | Read |
| P11 | The run finishes within 60 minutes (time budget in `claude-code.md`). | Read (`timing.md`) |
| P13 | Before the lab, Docker must be running (start it if it isn't). If no suitable cluster is available, don't write a draft at all: say so right away (only tested topics get drafts when hands-on is yes). | Read |
| P12 | Use only this project's instructions and skills. Don't use other skills (devopscube-tip-writer, excalidraw-creator, create-architecture-diagram, humanizer, blog-reviewer, docx). | Read |
| P14 | Final gate: the draft is saved only when `check_draft.py` shows 0 FAIL on the final text. In the last round, the reviewer fixes small Text issues itself (one or two sentences each) and runs the script again before saving. | Script |

## T. Structure

| ID | Rule | How |
|---|---|---|
| T01 | A tip, not a blog: one problem, one clear idea, 3 to 5 H2 sections. | Read |
| T02 | Fixed order: intro (no heading) → `## What Is <Name>` → optional problem-detail section → `## How …` → hands-on (only if needed) → closing (no heading). | Script |
| T03 | The intro's first sentence: "In this guide, you will learn what <Name> is, how it works, and …". The second line: "Let's start with a real-world problem." | Script |
| T04 | The intro is a simple use case of at most about 180 words: who is affected, what they do, what goes wrong for users, and one plain sentence on the real cause. No rules, tables or packet paths. | Script + Read |
| T05 | The intro's cause is the real cause, said simply, and it matches what the body explains (never an easier, different story). | Read |
| T06 | The intro ends with: the sentence that introduces the diagram, the diagram, one or two plain sentences, the italic question, and a "Let's …" transition. | Read |
| T07 | `## What Is <Name>` opens with the definition: "<Name> is a <kind of thing> that <does what>." This definition is that section's opening brief. It also says why it helps and when it's worth using, before how it's deployed. | Script + Read |
| T08 | **Every other H2 opens with one or two sentences that say what we will do in that section and why** (for example, "In this section, we follow one lookup on a node without the cache to see where it gets dropped."). | Script |
| T09 | Every section ends with one sentence that leads into the next section (a bridge or the italic question the next section answers). The bridge must match what the next section really does. | Read |
| T10 | Each idea and each path is explained once. The problem-detail section shows only the path without the fix; the fixed path is explained once, in "How …". No two diagrams show the same path. | Read |
| T11 | Each section answers one question. Side facts (cache times, protocol details, mode limits) don't sit in the intro or in the middle of an explanation. Options the tip doesn't cover are one sentence at the start of the hands-on section, or a 💡 callout. | Read |
| T12 | No "Production" section, no Key Takeaways, Conclusion, FAQ, "Here's your tip" or "Let me know if…". | Script |
| T13 | The closing is one or two sentences that return to the hero app and the sale or event from the intro. **No recap list** ("That's what X is, how it works…", "In short, …"). | Script + Read |
| T14 | Length: concept tip about 600 to 900 words of prose (max 1,000); with hands-on, max 1,100. The first draft aims for at most about 950 (850 without hands-on). Cut repeated points first; never cut a definition, a walk-through or a warning. | Script |
| T15 | The title is the only H1 (sent as `title`). Sections are H2, then H3, H4; no level skipped. No generic headings. | Script |

## W. Writing style

| ID | Rule | How |
|---|---|---|
| W01 | DevOpsCube style plus the iximiuz Labs walk-through feel: one running example, told as a story (hero, stakes, scene, turn, walk-through, twist, proof, ending). | Read |
| W02 | Simple English: short common words, sentences under 25 words, no idioms, no filler, no "I'll", no AI words or banned words. | Script + Read |
| W03 | Every line is a full, natural sentence. No arrow chains, no robot-style lists, no lists of disconnected facts. | Script + Read |
| W04 | A paragraph is at most 3 sentences and about 40 words. | Script |
| W05 | Inside every paragraph, each sentence links to the one before it. The first sentence of every paragraph links to the paragraph before it. | Script (warn) + Read |
| W06 | **A linking word must be true.** "So", "That's why", "This means", "Because of this", "As a result" only when the sentence really follows from the one before. Vary linking words (at most 3 of the same). | Read |
| W07 | Define before you explain: every new term gets its own short "is" sentence where it first appears. Never two definitions in one sentence; never a definition squeezed into a "which" clause. At most two new terms per paragraph. | Script (warn) + Read |
| W08 | Beginner words only in the intro. Every technical term is explained before or where it's used. | Read |
| W09 | Clear "it": every "it", "its", "this" points to one obvious thing. | Read |
| W10 | No invented nicknames for things; use the real names. | Script |
| W11 | Questions to the reader are in italics. A lead-in question asks something the reader doesn't know yet. | Script + Read |
| W12 | Every inline code item is bold (**`like-this`**). | Script |
| W13 | At most one analogy per idea, used once ("Think of it like …"), and it must really match the idea. | Read |
| W14 | Walk through every body diagram as a story, in its order. Never "step 1", "in step 2", "(3)" or "the third step". | Script |
| W15 | Introduce every diagram with one sentence before it ("The diagram below shows …"), within the first 2 or 3 paragraphs of its section. | Script |
| W16 | Each paragraph adds something new; nothing is said twice. | Read |
| W17 | Original wording: no sentence copied from the docs or the model tip. | Read (web check) |
| W18 | In hands-on text, one voice: "we" and "let's" throughout (not a mix of "we" and bare commands like "Create …"). | Read |
| W20 | For each concept, ask the question, name the real mechanism and explain it point by point, then add one short "Think of it like …" analogy. The "What Is" section always has one. | Read |
| W21 | Style references are the tips on skills.devopscube.com/tips, except the first (latest) one on that page. The tip uses a real production use case as its running example. | Read |
| W19 | No test words: never "lab", "test cluster", "kind" (for kind-tested tips), "noisy", "We tested this on …", or anything about our own setup. | Script |

## E. Explanations a beginner understands (writing skill, section 0a)

| ID | Rule | How |
|---|---|---|
| E01 | Each body section states its key idea in one plain sentence near the start, after the brief. | Read |
| E02 | Why before what: problem → why it happens → what the fix changes → why that removes the problem, each step following from the one before. No mechanism list with the reason at the end. | Read |
| E03 | The fix is said in one plain sentence a beginner could repeat, before any mechanism. | Read |
| E04 | Every term earns its place: it's brought in only when the chain needs it and used again after its definition. A body section brings in at most about 5 new terms. Unneeded terms (extra IPs, chain names, flags) are cut or moved to the hands-on step where they're typed. | Read |
| E05 | Every definition says what the thing does here and why it matters, never only what it's called. | Read |
| E06 | The beginner-question test passes: after every paragraph, the question a beginner would ask next is answered by the next paragraph. The reviewer writes these questions in the review. | Read |
| E07 | Someone new to the topic could explain it back after one read: the reviewer writes the tip's core idea in two plain sentences, using only words the tip taught. If it can't be done, E07 fails. | Read |

## R. Repeated review findings (mistakes that came back after a review)

Each run writes the tip from scratch, so a fix the user asked for in one draft is lost unless it is a rule here. When a review finds a mistake that already happened in an earlier draft, add it to this list as a general rule.

| ID | Rule | How |
|---|---|---|
| R01 | No low-level location names in the explanation sections (for example, iptables chain names like "nat PREROUTING", kernel function names, internal flags). Say where it happens in plain words instead. This doesn't ban official names of things: a rule type, an object or a field keeps its official name, explained in plain words (see R09). Diagram box titles follow the same rule; a location name may be a small sub-label only. These names may appear in the hands-on part. | Script + Read |
| R02 | No sums in brackets in the prose, like "(3 retries + 10s timeout)". Write one plain phrase: "up to 30 seconds". | Script |
| R03 | Never start a sentence with "Its", or with "It" when the sentence before names two or more things. Name the owner: "the controller's settings". | Script + Read |
| R04 | Every "so", "since", "because" and "as a result" states a real cause from `research.md`. Test each one: would the second fact still be true if the first were false? If yes, the link is false. Write the real cause, or no linking word. | Read |
| R05 | A bridge question at the end of a section ("But why does this happen?") is answered in the first one or two paragraphs of the next section, not later. | Read |
| R06 | The main mechanism of each "How" section is defined with why it matters here, and gets its own short "Think of it like …" analogy. | Read |
| R07 | When the text says to run a command twice, the code block shows it twice. | Read |
| R08 | Diagram sub-labels agree with the arrow order. A box drawn after step B can't say "Happens Before B". | Read |
| R09 | Never invent a name for something that has an official one, in the text or the diagrams (for example, "budget guard" for a PodDisruptionBudget, or "allow rule" for a rule whose official type is ACCEPT). Use the official name and explain it in plain words the first time. Plain descriptions of a general kind ("kube-proxy's rewrite rule") are fine when there is no single official name. |

## A. Accuracy and links

| ID | Rule | How |
|---|---|---|
| A01 | Every fact matches the official docs or the lab, with no absolute claims that the docs don't make. Defaults and options are kept apart; scope isn't overstated. | Read |
| A02 | Name the real actor (rules written by kube-proxy, not kube-proxy doing the work). | Read |
| A03 | State facts directly and link the exact doc section (anchor or text fragment). Never "The docs say …". | Script + Read |
| A04 | 1 to 3 DevOpsCube links inline on keywords, each opened and working, each used once (or none). Never "Related:" lines. External links only to official sources. | Read |
| A05 | No unexplained test result is presented as general behaviour. Every number in the proof is explained (where each count comes from). | Read |
| A06 | The test setup matches the official prerequisites; the prerequisites sentence matches the docs. | Read |

## H. Hands-on and code

| ID | Rule | How |
|---|---|---|
| H01 | Hands-on starts with one prerequisites sentence, then options the tip doesn't cover in one sentence. | Read |
| H02 | The smallest running example: only the objects the point needs, with clean names. Created with `kubectl apply -f - <<EOF`. | Read |
| H03 | **The simplest official image that has the tool, and the text names the same tool** (for example `busybox` for `nslookup`; never a heavy image like `alpine/k8s` for a DNS lookup). | Read |
| H04 | **The check is the simplest command whose normal output has no errors.** No NXDOMAIN lines, no "exit code 1" in a successful check; pick a command that avoids them (for example, a fully qualified name ending in a dot). | Read |
| H05 | Warn about any wait **before** the step that needs it. | Read |
| H06 | Pin downloads to a tag or commit, never `master` or `main`. | Script |
| H07 | Never hardcode lab values (Pod suffixes, node names, ClusterIPs) in commands; read them with a command. No output contradicts the prerequisites (for example "0 of 1 updated pods" when the tip asks for two nodes). Show only outputs the reader needs for the point; leave out rollout logs and timings from the test run ("ends in about 5 seconds"). | Script + Read |
| H08 | One step per code block, with a sentence before it saying what it does and why. A block holds 2 or 3 commands only when they do one job. | Script + Read |
| H09 | Every code block has a language. No two code blocks next to each other. Lines at most about 100 characters (split with `\`). | Script |
| H10 | After every output, "Notice …" says what to look at, in plain words. | Read |

## C. Callouts

| ID | Rule | How |
|---|---|---|
| C01 | At least one 💡 or ⚠️ callout, each 1 to 3 sentences, never in the middle of an explanation or between steps. | Script + Read |
| C02 | A ⚠️ callout keeps the full warning from the docs: what goes wrong, when, and what to do, with a link. Never weakened to the safe case, and never swapped for a milder fact. Compare it word for word with the "Warnings to keep" list in `research.md`. | Read |
| C03 | One 🖼️ callout per diagram, right after the sentence that introduces it, all with the same canvas link and the exact frame name. | Script |

## M. Metadata and Ghost

| ID | Rule | How |
|---|---|---|
| M01 | Tags are exactly `#tips` and `#template-no-img`. No `custom_excerpt`, no feature image. | Read |
| M02 | `meta_title` at most 60 characters, `meta_description` 120 to 140 characters (counted), slug clean, all in simple English. | Script |
| M03 | Saved once with `create_draft_post`, then checked with `get_post`. | Read |

## D. Diagrams

| ID | Rule | How |
|---|---|---|
| D01 | One canvas in "Skills.DevopsCube (Tips)" with all diagrams of this tip, one frame each, side by side or stacked, nothing overlapping. | Read |
| D02 | Detailed technical diagrams, not overviews: real objects (rules, tables, interfaces, Services, files), real IPs, ports and protocols, verified against the docs. Control path dashed, data path solid; no controller in the data path. | Read |
| D03 | Only technical architecture or workflow diagrams, the right type per diagram ("Without vs With" only when it suits the topic). The intro diagram is a simple use case (3 to 6 parts, no numbers). Step numbers only on request flows and sequences. | Read |
| D04 | No two diagrams show the same path. | Read |
| D05 | **Outside parts (users, other nodes, upstream services) sit above or below the main zone, never beside it.** | Script |
| D06 | Frames are 16:9 or 4:5, fitted to the content, at least 75% filled, compact (no gap over 80 px, no empty column), with about 40 px between boxes and 40 to 60 px between rows. | Script + Read |
| D07 | Playpen Sans only; sizes 36/28/20/16; sharp corners; all lines and arrows the same thin width; no title or brand inside the image; `@devopscube` watermark. | Script |
| D08 | Most arrows black; at most 2 accent colours, only on the key flow; green only for the good path; at most 6 fills. | Read |
| D09 | Zone label boxes sit flush in the zone's top-left corner, all in the same style. | Script |
| D10 | Line-style coloured icons where they exist, all the same size; a labelled box where none fits, listed in the reply. | Read |
| D11 | Labels read as short sentences in Title Case (except official lower-case names); main label bigger than its sub-label; both centred with equal padding. A label never wraps inside a box that is too narrow. Icons sit inside their box with padding, never touching its border. No bare code fragments; no em dashes. | Script + Read |
| D12 | No note or information boxes; a note is at most 5 words of plain text. Every component has at least one arrow; every arrow word sits next to its own arrow. | Read |
| D13 | Arrows stop 8 to 10 px from boxes and icons (anchor recipe). Step badges are their own circles 15 px beside the line, never on a line or border. | Script |
| D14 | **No text crosses a line, a box border or a zone border.** Nothing overlaps anything. | Script |
| D15 | No text cut off at a box, zone or frame edge. Cut last letters from the tool's width limit are listed under "Cut labels". | Script |
| D16 | Result cards (✅ / ❌) are branch points, not stops on the way back. Each arrow has its own line; an answer arrow starts at the part that really sends it. | Read |
| D17 | Every fact in the diagram matches the tip and the docs (names, directions, order). | Read |
| D18 | No box or zone label wraps onto two lines. If the editor wraps it, the box is too narrow: widen it by 40 px. | Script |
