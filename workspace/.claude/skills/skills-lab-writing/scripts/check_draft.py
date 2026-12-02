#!/usr/bin/env python3
"""Skills Content Lab: rule checks for a tip draft.

Usage: python3 check_draft.py draft.md [meta.json] [--hands-on]

Prints one FAIL or WARN line per problem, then a RESULT line.
Exit code 1 if anything FAILs. Judgement rules (flow, accuracy) are
not checked here; the reviewer checks those by reading.
"""
import json
import re
import sys

args = [a for a in sys.argv[1:] if not a.startswith("--")]
raw = open(args[0], encoding="utf-8").read()
meta = json.load(open(args[1], encoding="utf-8")) if len(args) > 1 else None
hands_on = "--hands-on" in sys.argv or bool(re.search(r"hands-on:\s*yes", raw, re.I))

fails, warns = [], []


def fail(n, msg):
    fails.append(f"FAIL line {n}: {msg}")


def warn(n, msg):
    warns.append(f"WARN line {n}: {msg}")


# Drop the writer's diagram list and HTML comments (keep line numbers).
text = raw.split("<!-- DIAGRAMS -->")[0]
text = re.sub(r"<!--.*?-->", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
lines = text.split("\n")

# ---- split into blocks -------------------------------------------------
blocks = []  # (kind, content, line_no)
buf, start, fence = [], 0, None
code = []


def flush():
    global buf
    if buf:
        blocks.append(("para", "\n".join(buf).strip(), start))
        buf = []


for n, line in enumerate(lines, 1):
    if fence is None:
        m = re.match(r"^\s*```(.*)$", line)
        if m:
            flush()
            fence, code = (m.group(1).strip(), n), []
            continue
        if not line.strip():
            flush()
            continue
        if re.match(r"^#{1,6}\s", line):
            flush()
            blocks.append(("head", line.strip(), n))
            continue
        if line.lstrip().startswith('<div class="kg-card'):
            flush()
            blocks.append(("callout", line.strip(), n))
            continue
        if not buf:
            start = n
        buf.append(line)
    else:
        if re.match(r"^\s*```\s*$", line):
            blocks.append(("code", (fence[0], "\n".join(code)), fence[1]))
            fence = None
        else:
            code.append(line)
flush()
if fence:
    fail(fence[1], "code block is never closed")


def plain(s):
    """Prose text as the reader sees it (for counting)."""
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = s.replace("**", "").replace("`", "")
    s = re.sub(r"(?<!\w)\*(?!\s)", "", s)
    return s


def strip_code_spans(s):
    return re.sub(r"`[^`]*`", "CODE", s)


BANNED = [
    "in today's", "in the world of", "rapidly evolving", "delve", "dive deep", "intricacies",
    "it is important to note", "it should be noted", "it is worth mentioning",
    "it's essential to understand", "crucial", "pivotal", "seamless", "leverage", "robust",
    "unlock", "powerful mechanism", "game-changer", "game-changing", "this feature enables",
    "provides enhanced control", "let's explore", "comprehensive guide",
    "by understanding these concepts", "in conclusion", "overall, this shows", "noisy",
    "chatty", "magic", "effortless", "streamline", "supercharge", "harness", "empower",
    "elevate", "cutting-edge", "myriad", "plethora", "realm", "landscape", "journey",
    "embark", "boasts", "a breeze", "out of the box", "piece of cake", "on the fly",
    "heavy lifting", "moreover", "furthermore", "conversely", "nevertheless", "i'll",
    "we tested", "we ran this", "docs say", "the docs say", "according to the docs",
    "official guide recommends", "as per the", "we did not test", "in our cluster",
]
TEST_WORDS = r"\b(lab|labs|lab only|test cluster|throwaway|sandbox|playground|demo cluster|kind)\b"
FILLER = r"\b(very|really|just|simply|basically|actually|quite)\b"
GENERIC_HEADINGS = [
    "what difference does it make", "why does it matter", "how it differs",
    "why is this important", "key takeaways", "final thoughts", "conclusion", "faq",
]

prose_words = 0
need_definition = False
h2_seen = 0
first_para = None
last_para = ""
LINK_START = r"^(so|because|but|then|now|next|first|finally|also|however|instead|that's why|this means|as a result|after that|this|that|these|those|it|they|here|once|when|if|without|with that|in step)\b"
LINK_ANY = r"\b(because|so that|which means|as a result|that's why|this means)\b"
paras_in_section = 0
prev_level_section_has_heading = False
intro = True
intro_terms = set()
INTRO_TERMS = ["dnat", "snat", "conntrack", "iptables", "nftables", "ipvs", "notrack", "netfilter",
               "clusterip", "endpointslice", "daemonset", "link-local", "udp", "tcp", "nat table", "raw table"]
prev_level = 1
prev_kind = None
callout_count = 0
canvas_links = set()
in_hands_on = False   # set at the first code block
chain_names = {}      # chain name -> first line, in the explanation sections
CHAIN_RE = re.compile(r"\b(nat|raw|filter|mangle)\s+(PREROUTING|OUTPUT|INPUT|POSTROUTING|FORWARD)\b")
section_dashes = 0

for kind, content, n in blocks:
    # ---- code blocks ---------------------------------------------------
    if kind == "code":
        lang, body = content
        in_hands_on = True
        if not lang:
            fail(n, "code block has no language")
        if prev_kind == "code":
            fail(n, "two code blocks next to each other: add a sentence between them")
        if lang == "bash":
            for m in re.finditer(r"=\s*['\"]?\d{1,3}(\.\d{1,3}){3}\b", body):
                fail(n, f"IP typed into a variable ({m.group(0).strip()}): set it with a command")
            for m in re.finditer(r"\b[a-z][a-z0-9-]*-(?=[a-z0-9]{5}\b)(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{5}\b", body):
                warn(n, f"'{m.group(0)}' looks like a random Pod name from the lab: set it with a command")
        if lang == "bash":
            for ln in body.split("\n"):
                if len(ln) > 100 and "http" not in ln:
                    warn(n, f"a {len(ln)}-character line in a code block: split it over several lines with \\")
            if "<<" not in body:
                cmds, cont = 0, False
                for ln in body.split("\n"):
                    s_ = ln.strip()
                    if not s_ or s_.startswith("#"):
                        continue
                    if not cont:
                        cmds += 1
                    cont = s_.endswith("\\")
                if cmds > 3:
                    warn(n, f"{cmds} commands in one code block: one step per block, with a sentence before each")
        if lang == "bash" and re.search(r"raw\.githubusercontent\.com/[^/]+/[^/]+/(master|main)/", body):
            warn(n, "a download from master/main: pin it to a release tag or commit")
        if lang == "bash" and re.search(r"<[a-z][a-z0-9-]*>", body):
            warn(n, "a <placeholder> in a command: set the value with a command if one worked in the lab")
        if re.search(r"\blab-[a-z0-9]{4,}", body):
            fail(n, "a lab-<id> name is left in the code")
        prev_kind = "code"
        continue

    # ---- headings ------------------------------------------------------
    if kind == "head":
        level = len(content) - len(content.lstrip("#"))
        title = content.lstrip("#").strip().lower()
        if level == 1:
            fail(n, "a '#' (H1) heading inside the content: the H1 is the title only")
        elif level > prev_level + 1:
            fail(n, f"heading level skipped (H{prev_level} to H{level})")
        prev_level = max(level, 2) if level > 1 else prev_level
        if any(g in title for g in GENERIC_HEADINGS):
            fail(n, f"generic heading: '{title}'")
        if "production" in title:
            fail(n, "separate 'Production' section: put production points in the flow")
        if level == 2:
            h2_seen += 1
            if h2_seen == 1:
                need_definition = True
            section_dashes = 0
            paras_in_section = 0
            prev_level_section_has_heading = True
            if intro and len(intro_terms) > 2:
                warn(n, f"the intro uses {len(intro_terms)} technical terms ({', '.join(sorted(intro_terms))}): describe the problem by what the user sees, and keep the mechanism for 'How it works'")
            intro = False
        prev_kind = "head"
        continue

    # ---- callouts ------------------------------------------------------
    if kind == "callout":
        if "kg-callout-card-grey" in content and "diagram below" not in last_para.lower() and "diagram shows" not in last_para.lower():
            warn(n, "introduce the diagram in the sentence before it: 'The diagram below shows how…'")
        if "kg-callout-card-grey" in content and paras_in_section > 3 and prev_level_section_has_heading:
            warn(n, f"this diagram comes after {paras_in_section} paragraphs of its section: put it within the first 2 or 3 paragraphs, then walk through its steps")
        if "kg-callout-card-blue" in content or "kg-callout-card-yellow" in content:
            callout_count += 1
        for link in re.findall(r'href="(https://draw\.devopsproject\.dev[^"]*)"', content):
            canvas_links.add(link)
        if "{{CANVAS_LINK}}" in content:
            canvas_links.add("{{CANVAS_LINK}}")
        for m in re.finditer(r"<code>", content):
            before = content[max(0, m.start() - 8):m.start()]
            if not before.endswith("<strong>"):
                fail(n, "inline <code> in a callout is not inside <strong>")
        words = len(plain(content).split())
        prose_words += words
        prev_kind = "callout"
        continue

    # ---- paragraphs and lists --------------------------------------------
    para = content
    is_list = all(re.match(r"^\s*([-*]|\d+\.)\s", l) for l in para.split("\n") if l.strip())
    visible = plain(para)
    words = len(visible.split())
    prose_words += words
    no_code = strip_code_spans(para)
    low = plain(no_code).lower()

    if not is_list:
        if words > 40:
            fail(n, f"paragraph has {words} words (at most about 40): split it")
        sentences = [s for s in re.split(r"(?<=[.!?])\s+", plain(no_code).strip()) if len(s.split()) > 1]
        if len(sentences) > 3:
            fail(n, f"paragraph has {len(sentences)} sentences (at most 3): split it")
        for s_ in sentences:
            if len(s_.split()) > 25:
                fail(n, f"sentence has {len(s_.split())} words (under 25): '{s_[:50]}...'")
    if re.search(r",\s+which (is|are|means|[a-z]+s)\b", plain(no_code)):
        warn(n, "a definition squeezed into a sentence with ', which is/means': explain the term in its own short sentence")
    if re.search(r"\b(from here on|we call it|we'll call it|we will call it)\b", low):
        fail(n, "an invented nickname: use the official name every time")
    if intro:
        intro_terms.update(t for t in INTRO_TERMS if re.search(r"\b" + t + r"\b", low))

    for m in re.finditer(r"(\*\*)?`[^`]+`(\*\*)?", para):
        if not (m.group(1) and m.group(2)):
            fail(n, f"inline code {m.group(0).strip('*')} is not bold: write **`...`**")

    for m in re.finditer(r"\?", no_code):
        after = no_code[m.end():m.end() + 1]
        before_q = no_code[:m.start()]
        if "](" in before_q[-200:] and ")" not in before_q[before_q.rfind("]("):]:
            continue  # inside a link URL
        if after != "*" or no_code[m.end():m.end() + 2] == "**":
            fail(n, "a question to the reader is not in italics: write *...?*")

    for b in BANNED:
        if re.search(r"(?<!\w)" + re.escape(b) + r"(?!\w)", low):
            fail(n, f"banned phrase: '{b}'")
    for m in re.finditer(TEST_WORDS, low):
        fail(n, f"test word in the tip: '{m.group(0)}'")
    for m in re.finditer(FILLER, low):
        fail(n, f"filler word: '{m.group(0)}'")
    if "→" in no_code or "->" in no_code:
        fail(n, "arrow chain in a sentence: tell the flow in sentences")
    # R01: chain names in the explanation sections (before the hands-on code)
    if not in_hands_on:
        for m in CHAIN_RE.finditer(plain(no_code)):
            chain_names.setdefault(m.group(0), n)
    # R02: arithmetic in brackets, like "(3 retries + 10s timeout)"
    if re.search(r"\([^)]*\d[^)]*\+[^)]*\)", plain(no_code)):
        fail(n, "R02: numbers added up in brackets: write one plain phrase, like 'up to 30 seconds'")
    # R03: a sentence that starts with "Its" leaves the owner unclear
    for m in re.finditer(r"(?:^|[.!?]\s+)(Its)\s", plain(no_code)):
        fail(n, "R03: a sentence starts with 'Its': name the owner, like \"the controller's settings\"")
    paras_in_section += 1
    if need_definition:
        need_definition = False
        first_sentence = re.split(r"(?<=[.!?])\s+", plain(no_code).strip())[0]
        if not re.search(r"\b(is|are) (a|an)\b", first_sentence):
            fail(n, "the 'What Is' section must open with a plain definition: '<Name> is a <kind of thing> that <does what>.'")
    if first_para is None:
        first_para = low
        if "you will learn" not in low:
            warn(n, "the intro should open with what the reader will learn: 'In this guide, you will learn …'")
    last_para = para
    if not is_list:
        sents = [s for s in re.split(r"(?<=[.!?])\s+", plain(no_code).strip()) if len(s.split()) > 1]
        if len(sents) >= 3:
            linked = sum(1 for s in sents[1:] if re.match(LINK_START, s.strip().strip("*"), re.I) or re.search(LINK_ANY, s, re.I))
            if linked == 0:
                warn(n, "no sentence in this paragraph links to the one before it: add a linking word (so, because, but, then, this means…)")
    section_dashes += no_code.count("—")
    if section_dashes > 1:
        fail(n, "more than one em dash in this section")
    prev_kind = "para"

# ---- repeated sentence openers ---------------------------------------------
openers = {}
for kind, content, n in blocks:
    if kind != "para":
        continue
    for s_ in re.split(r"(?<=[.!?])\s+", plain(strip_code_spans(content)).strip()):
        w = re.match(r"^\W*([A-Za-z']+)", s_)
        if w:
            word = w.group(1).lower()
            if word in ("so", "because", "then", "but", "this", "that's", "also", "now", "next", "first", "finally", "as", "in"):
                openers[word] = openers.get(word, 0) + 1
for word, count in openers.items():
    if count > 3 and word not in ("in", "this"):
        warn(0, f"{count} sentences start with '{word.capitalize()}': vary the linking words (at most 3 per word)")

# ---- every diagram is walked through, as a story ------------------------
# 1. No "step 1"-style phrases in the prose: the walk-through follows the
#    diagram's order as a flowing story, not as a numbered list.
# 2. After each diagram callout, at least two explaining paragraphs come
#    before the next heading or diagram callout. Italic questions and
#    "Let's…" transition lines don't count.
STEP_WORDS = r"\b(in |at |from |after |before |during )?(step|steps)\s+\d+\b|\(\d\)|\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|last) step\b"
for kind, content, n in blocks:
    if kind == "para":
        m = re.search(STEP_WORDS, strip_code_spans(plain(content)), re.I)
        if m:
            fail(n, f"'{m.group(0).strip()}': don't number the walk-through. Follow the diagram's order as a story ('First…', 'From there…', 'Once…'), naming each part as the request reaches it")

grey = [i for i, b in enumerate(blocks) if b[0] == "callout" and "kg-callout-card-grey" in b[1]]
first_head = next((k for k, b in enumerate(blocks) if b[0] == "head"), len(blocks))

# The first section is always "What Is <Name>", right after the intro.
heads = [(b[1], b[2]) for b in blocks if b[0] == "head"]
if heads:
    h1_text = re.sub(r"^#+\s*", "", heads[0][0]).strip()
    if not re.match(r"(what is|what are)\b", h1_text, re.I):
        fail(heads[0][1], f"the first section is '{h1_text}': it must be 'What Is <Name>' (or 'What Are …'), right after the intro, with the definition as its first sentence. A problem-detail section comes after it")
intro_first = next((plain(b[1]) for b in blocks[:first_head] if b[0] == "para"), "")
if not re.search(r"you will learn what\b.+\b(is|are)\b", intro_first, re.I):
    fail(0, "the first sentence must say what the reader will learn, starting with what it is: 'In this guide, you will learn what <Name> is, how it works, and …'")

# The intro is a simple use case, not the full workflow.
intro_words = sum(len(strip_code_spans(plain(b[1])).split()) for b in blocks[:first_head] if b[0] == "para")
if intro_words > 180:
    fail(0, f"the intro has {intro_words} words: keep it a simple use case of at most about 180 words. Move rules, tables and packet paths into the body")

for i in grey:
    if i < first_head:
        continue  # the intro diagram needs only one or two plain sentences
    m = re.search(r'frame\s+"([^"]+)"', blocks[i][1])
    frame = m.group(1) if m else "this diagram"
    explained = 0
    for kind, content, n in blocks[i + 1:]:
        if kind == "head" or (kind == "callout" and "kg-callout-card-grey" in content):
            break
        if kind != "para":
            continue
        text = plain(content).strip()
        if re.fullmatch(r"\*[^*]+\*", content.strip()) or text.lower().startswith("let's") or text.endswith("?"):
            continue
        explained += 1
    if explained < 2:
        fail(blocks[i][2], f"diagram \"{frame}\" is not walked through: after the callout, explain what it shows in its order, as a story, in at least two paragraphs")

# ---- T08: every H2 after "What Is" opens with a brief of the section ------
OPENER = re.compile(r"\b(in this section|this section|let's|let us|we will|we'll|here,? we|now we|next, we|first, we)\b", re.I)
h2_idx = [i for i, b in enumerate(blocks) if b[0] == "head" and re.match(r"^##\s", b[1])]
for k, i in enumerate(h2_idx):
    if k == 0:
        continue  # "What Is": its definition is the opening brief
    first = next((b for b in blocks[i + 1:] if b[0] in ("para", "code", "callout", "head")), None)
    title = re.sub(r"^#+\s*", "", blocks[i][1])
    if first is None or first[0] != "para":
        fail(blocks[i][2], f"section '{title}' must open with one or two sentences that say what we will do in it, before any diagram or code")
        continue
    sentences = re.split(r"(?<=[.!?])\s+", plain(first[1]))
    if not OPENER.search(" ".join(sentences[:2])):
        fail(first[2], f"section '{title}' doesn't open with a brief of what we will do. Start with one or two sentences like 'In this section, we …' or 'Let's …'")

# ---- W20: the "What Is" section has one "Think of it like" analogy --------
if h2_idx:
    end = h2_idx[1] if len(h2_idx) > 1 else len(blocks)
    sec = " ".join(plain(b[1]) for b in blocks[h2_idx[0] + 1:end] if b[0] == "para")
    if not re.search(r"\b(think of (it|a|an|this)|it works like|it.s like|is like a)\b", sec, re.I):
        fail(blocks[h2_idx[0]][2], "the 'What Is' section needs one short analogy: 'Think of it like …'")

# ---- T13: the closing returns to the story, no recap list -----------------
last_para = next((b for b in reversed(blocks) if b[0] == "para" and not b[1].startswith("<!--")), None)
topic = ""
if h2_idx:
    m = re.match(r"^##\s*what (?:is|are)\s+(.+?)\s*$", blocks[h2_idx[0]][1], re.I)
    topic = m.group(1) if m else ""
if last_para:
    lp = plain(last_para[1])
    recap = re.search(r"\b(that's (what|how)\b.*\b(is|works)\b|in short\b|to sum up|to recap|in summary|to summarize)", lp, re.I)
    if not recap and topic:
        recap = re.search(r"(^|[.!?]\s+)" + re.escape(topic) + r"\s+(is|are)\b", lp, re.I)
    if recap:
        fail(last_para[2], "the closing is a recap. End with one or two sentences that return to the hero app and the event from the intro")

# ---- H04: a check's normal output has no errors ----------------------------
for kind, content, n in blocks:
    if kind == "code" and content[0] in ("text", "console", "output", ""):
        if re.search(r"NXDOMAIN|exit code [1-9]|command terminated|Error from server|error:", content[1], re.I):
            warn(n, "this output shows errors. Pick a check whose normal output has no errors (for example, a fully qualified name ending in a dot for nslookup), unless the error is the point")

# ---- whole-draft checks --------------------------------------------------
if len(chain_names) >= 2:
    first = min(chain_names.values())
    fail(first, f"R01: iptables chain names in the explanation ({', '.join(sorted(chain_names))}): say what each rule does instead ('the rewrite rule', 'the rule that lets traffic in'). Chain names may appear only in the hands-on part")
limit = 1100 if hands_on else 1000
if prose_words > limit:
    fail(0, f"{prose_words} prose words, over the limit of {limit}: cut, then count again")
if callout_count == 0:
    fail(0, "no 💡 or ⚠️ callout")
if len(canvas_links) > 1:
    fail(0, "the diagram callouts use different canvas links: use one canvas link")

if meta:
    mt, md, slug = meta.get("meta_title", ""), meta.get("meta_description", ""), meta.get("slug", "")
    if not mt or len(mt) > 60:
        fail(0, f"meta_title is {len(mt)} characters (at most 60)")
    if not 120 <= len(md) <= 140:
        fail(0, f"meta_description is {len(md)} characters (must be 120 to 140)")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug or "x_") or len(slug) > 60:
        fail(0, f"slug '{slug}' must be lowercase words with hyphens, at most 60 characters")
    if "custom_excerpt" in meta or "feature_image" in meta:
        fail(0, "meta has custom_excerpt or feature_image: remove it")

for line in fails + warns:
    print(line)
print(f"RESULT: {len(fails)} FAIL, {len(warns)} WARN, {prose_words} prose words "
      f"(limit {limit}, hands-on {'yes' if hands_on else 'no'})")
sys.exit(1 if fails else 0)
