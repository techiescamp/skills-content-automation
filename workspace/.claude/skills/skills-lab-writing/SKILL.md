---
name: skills-lab-writing
description: Writing, format and final-check rules for Skills Content Lab tip drafts (skills.devopscube.com/tips). Use only inside the Skills Content Lab flow, at Step 5 (accuracy and examples), Step 8 (writing the tip) and Step 9 (final checklist before create_draft_post).
---

# Skills Content Lab: Writing rules

These rules turn the research and lab results into a tip. They go with the project instructions (the flow, the top rules and the reply). When rules clash, the priority is: 1. simple English, 2. story flow, 3. everything else.

## 0. Read the model tip first

**`references/model-tip.md`** (in this skill's folder) is a complete tip written to every rule in this skill. It passes the check script with no FAIL and no WARN. It is the target: a beginner can read it from the first sentence to the last without getting lost.

- **Read it in full before you write,** and again before you call the draft finished. In Claude Code, it's at `.claude/skills/skills-lab-writing/references/model-tip.md`. In the desktop app, it's in this skill's folder in the sandbox (search for `model-tip.md` if needed).
- **Copy its way of writing, not its words.** The model is about Pod topology spread constraints on purpose, so its sentences can't be pasted into most topics. Copy:
  - how the intro tells a small story with a real app (**`payments-api`**), a moment of trouble ("After a busy week of deploys, though…") and what the user feels (checkouts time out)
  - how the intro stays a simple use case: a short story, one plain sentence of cause ("By default, the scheduler only prefers to spread Pods."), a simple diagram and one sentence after it
  - how the concept section opens with a plain definition ("A topology spread constraint is a rule that tells the scheduler how evenly to spread matching Pods across zones or nodes."), then shows the few lines of config and explains each line by the question it answers, with no term the reader won't need again
  - how the intro gives the real "why" in plain words ("By default, the scheduler treats an even spread as a wish, not a rule.") and the "How" section states its key idea before the walk-through ("The key idea: before it picks a zone, it counts Pods and rejects any zone that makes the gap too big.")
  - how one analogy makes the idea stick, and comes only once
  - how every new term gets its own short "is" sentence right where it first appears
  - how the walk-through of each diagram follows the diagram's order as one flowing story, never as "step 1, step 2", naming each part as the request reaches it, with real numbers
  - how the twist comes as a question ("*What if every zone would break the rule?*") and ties back to the problem
  - how each command has a reason before it and "what to notice" after its output
  - how the closing returns to the hero app and to the promise in the first sentence
- **Never copy its sentences, names or numbers.** If your topic is the model's own topic, read only its top comment and section order, and write everything from your own research and lab results. The model's outputs only show the shape of a real run.
- **The final test:** put your draft next to the model. *Would a beginner find mine as easy to follow, section by section?* If not, rewrite the weaker section before saving.

## 0a. Explanations a beginner understands (this comes before every other style rule)

A tip can follow every rule below and still lose the reader. The test is simple: **could someone who doesn't know the topic explain it back to a friend after reading once?** Five rules make that happen.

1. **Key idea first.** Each body section says its key idea in one plain sentence near the start, right after the brief (for example, "The key idea is simple: before it picks a zone, the scheduler counts Pods, and it rejects any zone that would make the gap too big."). The details that follow only support that sentence.
2. **Why before what.** Explain as a chain of causes, each step following from the one before: problem → why it happens → what the fix changes → why that removes the problem. Each step answers the question the step before it raised. Never list mechanisms first and give the reason at the end.
3. **The fix in one sentence.** Before any mechanism, say the trick in one plain sentence a beginner could repeat (for example, "The cache takes the DNS server's own address on every node, so nothing needs to be rewritten.").
4. **Every term earns its place.** Bring in a technical term only when the chain needs it, and use it again after you define it. A term the explanation doesn't need (an extra IP, a rule chain name, a flag) is cut, or moved to the hands-on step where it's typed. A body section brings in at most about 5 new terms.
5. **A definition says what the thing does here, and why it matters.** "A ClusterIP is a virtual IP that a Service gets" names the thing but explains nothing. "But no Pod really has this address: it's only a label for the Service, so the node must change it to a real Pod's IP" explains why the reader should care.

**Wrong** (a list of mechanisms; the reason comes last; terms nobody needs):

> A readiness probe is a check. The kubelet runs it every 10 seconds. If it fails, the Pod is removed from the EndpointSlice. An EndpointSlice is a list of Pod IPs. This stops traffic to Pods that aren't ready.

**Right** (problem → cause → fix, each sentence answering the last):

> A Service sends requests to every Pod behind it, even one that is still starting. So a new Pod can get requests before it's ready, and users see errors. A readiness probe stops this. It's a small check, such as a call to **`/healthz`**, that Kubernetes runs on the Pod. Until the check passes, the Service doesn't send the Pod any requests.

**The beginner-question test.** After each paragraph, ask the question a beginner would ask next ("Why does the kernel track lookups at all?", "So what?", "Where does that address come from?"). The next paragraph must answer it. If no paragraph answers it, the explanation has a hole. The reviewer runs this test on every paragraph.

## 1. Shape of a tip

### Match the real DevOpsCube tips

- **Match the shape of the existing tips** at https://skills.devopscube.com/tips/. The notes below describe them, so you don't need to open them every time; open one only if you are unsure. Good references: "ArgoCD Sync Waves" (about 850 words, 3 H2s), "Kubernetes Container Device Interface (CDI) Explained" (about 550 words, 4 H2s), "Kubernetes Client-side Vs Server-side Apply" and "Keyless Container Image Signing in CI/CD Pipelines". Don't use the first (latest) tip on the page, or the "Detailed List" post, as a style reference.
- These tips explain **one idea** with a scenario, a diagram and short snippets. They are a 2 to 4 minute read. Tips that set something up, like "Kubernetes Gang Scheduling with PodGroup", add a short hands-on part and run a little longer.

### When to add hands-on

- **Add a hands-on section** when the reader must set up, turn on or check something to get the value of the tip. For example: enabling NodeLocal DNSCache, creating a PodGroup for gang scheduling, or setting up keyless image signing.
- **Skip it** when the tip explains a concept or a difference and a snippet is enough. For example: what CDI is, or client-side vs server-side apply.
- **If you're not sure,** ask: *Can the reader use this tip without running the steps?* If yes, use snippets only. If no, add the hands-on section.
- **This is decided at Step 1, before any lab work,** and written in `brief.md` as `hands-on: yes` or `hands-on: no` with a one-line reason. **If the user says "no hands-on" (or "concept only", "no lab"), it is always `no`.** With `no`, there is no lab: no cluster is started and nothing is tested, and the facts come only from the official docs and source code.
- Say in the Step 10 reply which one you chose and why, in one line.

### Structure (problem first)

A tip has **3 or 4 H2 sections** (at most 5). **The order is fixed:**
1. the intro (no heading), whose first sentence starts with "In this guide, you will learn what <Name> is, …"
2. **`## What Is <Name>`**: always this heading, always the first section, opening with the definition
3. only if the reader needs it, one section on the problem in detail (for example "## Why Lookups Stall on a Busy Node")
4. **`## How …`**: how it works
5. the "Using it" or hands-on section
6. the closing (no heading)

The check script fails a tip whose first section isn't "What Is …" or whose first sentence doesn't start with what the topic is. Pick the other headings to fit the topic.

**Every concept gets one short analogy.** Ask the question, name the real mechanism, explain it point by point, then add one "Think of it like …" sentence. The "What Is" section always has one (for example, "Think of it like a phone number you write down instead of calling reception again."). Use each analogy once, and only if it really matches.

**Explain each idea once.** The problem-detail section shows only how the problem happens (the path without the fix). The fix's path is explained once, in the "How …" section. Never walk through the same path twice, and never use a "Without vs With" diagram in the problem section when a later diagram walks through the "with" path. A question that leads into a section must ask something the reader doesn't know yet.

1. **Intro.** No heading. Follow this order (it is the editor's own intro style):
   1. **One sentence on what the reader will learn**, naming the 2 or 3 things the tip delivers, in the order the sections deliver them. For example: "In this guide, you will learn what NodeLocal DNSCache is, how it works in Kubernetes, and how to test it on a Kubernetes cluster."
   2. **A one-line bridge into the scenario:** "Let's start with a real-world problem."
   3. **The real problem, told as a short story** in 2 to 4 short paragraphs, with a linking word in almost every sentence ("So", "Because of this", "As a result", "This becomes a problem when…").
   4. **One sentence that introduces the diagram** ("The diagram below shows how a lookup from **`checkout-api`** leaves its node to reach a CoreDNS Pod on another node."), then the diagram callout.
   **The cause in the intro is the real cause, said simply.** It must match what the body later explains, never a different, easier story. For example, if the body shows that a full connection table drops lookups, the intro says "the busy node can't keep track of every lookup, so it drops some", not "the lookups cross the network".
   4a. **After the callout, at most one or two plain sentences** about what the picture shows ("Each lookup leaves the node, and under heavy load some never come back."). No walk-through of rules, tables or packets here.

   **The intro is a simple use case, not the full workflow.** It tells who is affected, what they do and what goes wrong, in words a beginner knows. The intro diagram is a **simple use-case diagram** (3 to 6 parts, no numbers). The detailed flow of the problem (rules, tables, packets) goes in the body, **after the "What Is" section**: in its own section or at the start of the "how it works" section, with its own numbered diagram, and only if the reader needs it to understand the fix. The whole intro is **at most about 180 words**; the check script fails a longer one.
   5. **The italic question** the tip answers ("*So can the node answer repeated lookups itself?*").
   6. **A transition into the first section:** "Let's look at how NodeLocal DNSCache does this, and how to set it up."

   This is a complete example of the intro (each line is a paragraph):

   > In this guide, you will learn what NodeLocal DNSCache is, how it works in Kubernetes, and how to test it on a Kubernetes cluster.
   >
   > Let's start with a real-world problem.
   >
   > Let's say a **`checkout-api`** app calls a **`payments`** Service on every request. Before each call, the app needs the Service's IP. So it asks the cluster's DNS server, CoreDNS.
   >
   > The CoreDNS Pods can run on a different node. Because of this, every lookup may cross the network.
   >
   > This becomes a problem on a busy node. Some of these lookups get dropped on the way, and the app waits and retries. As a result, one lookup can take [up to 30 seconds](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#:~:text=up%20to%2030s), and the checkout request hangs for that whole time.
   >
   > The diagram below shows how a lookup from **`checkout-api`** leaves its node to reach a CoreDNS Pod on another node.
   >
   > (diagram callout)
   >
   > *So can the node answer repeated lookups itself?*
   >
   > Let's look at how NodeLocal DNSCache does this, and how to set it up.

   More rules for the intro:
   - Keep the intro on the problem only. **Describe the problem by what the user sees** (a slow checkout, a lookup that hangs), and use **at most two technical terms** in the whole intro. The full mechanism (DNAT, conntrack races) belongs in "How it works", not in the intro.
     - Wrong: "The DNAT step, which rewrites the Service IP to a Pod IP, can also hit conntrack races. In a race, two packets update the same conntrack entry at the same moment, and one of them is dropped."
     - Right: "On a busy node, the kernel has to track every one of these lookups. Under heavy load, some lookups get dropped, and the app waits for a retry. One lookup can then take [up to 30 seconds](…), and the checkout request hangs."
   - **If the problem is a flow or a scenario** (for example, a DNS query crossing nodes and conntrack), add a **simple use-case diagram** right after the problem paragraphs: the app, what it calls, and a ❌ where it goes wrong, with no numbers and no rule tables. The reader should see the problem, not study it. The detailed problem flow, if needed, belongs in the body.
   - Use only words a beginner knows in the intro. Leave out options and details that need extra background (for example, `ndots:5`). If such a detail matters, explain it later in plain words, or leave it out.
2. **Concept** (`##`): what it is, in 1 to 3 short paragraphs. Use this pattern:
   1. **A plain definition as the very first sentence of the section,** in this form: "**[Name] is a [kind of thing] that [does what].**" For example: "NodeLocal DNSCache is a Kubernetes add-on that runs a small DNS cache on every node." Not how it's deployed, and not what it "puts" or "adds".
      - If the kind of thing is a word a beginner may not know, define it in the next sentence: "A DNS cache is a store of recent answers."
   2. **Why that helps,** tied back to the problem in the intro.
   3. **What it is made of,** only after 1 and 2.
   4. **When it's worth using,** in one or two sentences from the official docs (for example, busy clusters with many DNS lookups, or apps that suffer from DNS timeouts). Readers need this to decide if the tip is for them.
   - Wrong (no definition): "NodeLocal DNSCache puts a small DNS cache on every node. A cache keeps recent answers…"
   - Wrong (starts with how it's deployed): "NodeLocal DNSCache is a DaemonSet that runs one node-local-dns Pod on each node."
   - Right: "NodeLocal DNSCache is a Kubernetes add-on that runs a small DNS cache on every node. A DNS cache is a store of recent answers. When a Pod asks for a name it asked before, the cache answers right away." Then the analogy, then why it helps, then when it's worth using, then "Behind the scenes, the add-on is a DaemonSet…".
   - **Anywhere else in the tip, the reader must never wonder "what is this?"** Every new term gets a short "is" sentence the first time it appears.
3. **How it works** (`##`): the core flow in simple terms, told as connected sentences. Don't write arrow chains like `Pod → kube-dns IP → CoreDNS` in the text; the diagram shows the flow. Put the **diagram** right after the flow is introduced, **within the first two or three paragraphs of the section**, then explain each step in sentences that follow one another, in the same order as the numbered steps in the diagram. Never put the diagram after the whole explanation; the reader needs the picture while reading the steps.
4. **Using it** (`##`, for example "Configuring Sync Waves"): the key snippets (section 2), each explained in plain words. **Or, when the topic needs it, a hands-on section** (`##`, for example "Enabling NodeLocal DNSCache"): the short tested steps (section 2).
   - **Options the tip doesn't cover** (for example, IPVS mode) go in **one sentence at the start of the "Using it" or hands-on section**, or in a 💡 callout. Never put them in the intro or the concept part, where they break the story. For example: "NodeLocal DNSCache also works with IPVS mode, but that needs a kubelet change, so this tip uses iptables mode, the default." Don't use a list for this, and never write "We did not test it".
5. **Important behavior** (`##`, optional): one or two things the reader must know, such as a default, a limit or a common mistake. Often a ⚠️ callout is enough instead of a section.
   - **Never add a separate "Production" section** (like "X in Production"). Production use comes from the running example and the scenarios, all through the tip. Put each production point (failure, scale, upgrades, limits) where it belongs in the flow.
6. **Closing:** one or two short sentences that sum up the concept and **tie back to the promise in the first sentence of the intro** (what it is, how it works, how you tested it). No heading. For example: "In simple terms, Sync Waves let you decide which resources Argo CD applies first, second and third."

Never add "Key Takeaways", "Final Thoughts", "Conclusion", FAQ, an intro like "Here's your tip", or an outro like "Let me know if…".

### Section openers and bridges

- **Start every section** (H2 and H3) with one or two sentences that say what we are going to do in it and why. For example: "Before we install anything, we need three values from the cluster."
- **End every section** with one sentence that leads into the next section. For example: "Now that the cache is running, let's check if Pods really use it." Sometimes this is the question the next section answers (see "Story flow").
- The last section ends with the closing sentence instead.

### Headings and title

- **The H1 is the title.** There is only one H1. Send it as `title`. **Never** put a `#` heading inside the content.
- The content uses `##` (H2) for sections. A heading inside an H2 section is `###` (H3). A heading inside an H3 is `####` (H4), and so on. **Never skip a level.** No H3 without an H2 above it.
- **Headings are natural and topic-specific**, for example "Argo CD Sync Waves", "Sync Order", "Field Ownership".
  - Never use generic AI headings: "What Difference Does It Make?", "Why Does It Matter?", "How It Differs", "Why Is This Important?", "Key Takeaways", "Final Thoughts", "Conclusion", "FAQ".
- Put the primary keyword in the title and in at least one H2, where it reads naturally.
- Don't use a heading where a transition sentence works better.
- **Title:** contains the primary keyword naturally, in Title Case. At most about 70 characters. No em dash, no clickbait, no full stop at the end.

## 2. The tested part: snippets or hands-on

### Rules for every tip

- **Never write "We tested this on…" or "We ran this on…".** Never describe our own test setup.
  - For EKS or DOKS topics, name the platform in a sentence: "On Amazon EKS (1.34 or later)…" or "On DigitalOcean Kubernetes (DOKS)…".
  - **Tested on kind:** don't mention kind anywhere in the tip, including headings, text, commands and outputs. Just say Kubernetes, not "generic Kubernetes".
- **Write it like a real cluster, not a test.** Never use test words (see the banned list in section 4). Never say a step is only for testing. If a step shouldn't go to production as it is, explain the production way instead.
- Explain every snippet, command and flag the first time it appears, and every YAML block right after it, in plain words.
- **Before a code block, say in one or two sentences what it does and why.** After it, add at most one short paragraph about what the reader should notice. Never follow a code block with several separate paragraphs that each explain one line; explain the lines in order, in one connected paragraph, or split the block into smaller blocks with a sentence before each.
- Use only snippets and outputs that really ran in the lab. Trim each output to the lines that matter. **Never invent output.**
- **Remove private details from outputs:**
  - Replace `lab-<id>` namespaces with a namespace that fits the use case (for example, `checkout`), the same everywhere. Don't use `demo` or `test`.
  - Replace kube context names, cluster names, account IDs, ARNs and IPs that identify our accounts with placeholders like `<cluster-name>` and `<account-id>`.
- A RUN BY HAND step stays out of the tip unless the tip can't make sense without it. If you must include it, add a ⚠️ callout saying we did not run this step ourselves.
- There is no limit on code blocks or outputs, but each one must be needed.

### Snippets only (no hands-on section)

- **Snippets, not steps.** Show only the snippets that make the idea concrete: the key manifest part, the one setting that turns the feature on, or the one command that proves it works.
- Show only the fields that matter, for example the `metadata.annotations` part of a Deployment, not the full manifest.
- Show an output only when it is the proof the reader needs (for example, the line that shows the cache answered the query).
- **No prerequisites section.** If a minimum version or setting matters, say it in one sentence where it matters, or in a ⚠️ callout. For example: "NodeLocal DNSCache needs [at least two worker nodes](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#before-you-begin) to be useful."
- If the reader may want the full steps, link a DevOpsCube guide or the official task page instead of adding them.

### Hands-on section (only when needed)

It replaces the "Using it" section.

- **Keep it short:** only the steps the reader needs to make it work and to see that it works.
- **Start with one prerequisites sentence**, not a list or a section about our setup. For example: "To follow along, you need a Kubernetes cluster (v1.34 or later) with at least two worker nodes, and kube-proxy in iptables mode." For EKS or DOKS: "You need an Amazon EKS cluster (1.34 or later)…" or "You need a DigitalOcean Kubernetes (DOKS) cluster…".
- **Keep the running example as small as the point needs.** Create only the objects the reader needs to see the feature work. For example, a DNS lookup of a Service needs only the Service, not a backend Deployment behind it. One small client Deployment is enough to make traffic.
- **Warn about a wait before the reader hits it.** If a step only works after a delay (for example, the cache adds its rules about a minute after it starts), say so before the check, in one sentence: "Wait about a minute before the next step, because…". Never show a working output first and explain the wait afterwards; the reader runs the command right away and sees nothing.
- **Pin downloads to a release tag or a commit,** not `master` or `main`, so the steps keep working when the file changes upstream. Use the same version the lab used.
- **Use the simplest check.** Prefer one built-in `kubectl` command (for example `kubectl get --raw` through the API server proxy, `kubectl logs` or `kubectl exec`) over a helper Pod with sleeps and loops. Use a helper Pod only if no simple command worked in the lab.
- Make the steps reproducible, one by one: deploy the running example first, then the command that shows it works.
- **Never hardcode values from our lab** that differ on the reader's cluster, such as Pod names with random suffixes, node names or ClusterIPs. **Set them with a command**, so the reader doesn't have to read an output and type a value. For example, `coredns=$(kubectl get svc kube-dns -n kube-system -o jsonpath='{.spec.clusterIP}')`. To find the Pod on the same node as another Pod, use `NODE=$(kubectl get pod checkout-client -n checkout -o jsonpath='{.spec.nodeName}')` and then `kubectl get pods -n kube-system -l k8s-app=node-local-dns --field-selector spec.nodeName=$NODE -o name`. Use a placeholder like `<node-local-dns-pod>` only if no command worked in the lab.
- **An output must not contradict the prerequisites.** For example, if the tip needs two nodes, don't show a Pod list with only one cache Pod. Show only the lines that prove the point.
- **Before every output,** add one line saying what the output shows. **After it,** explain what it means.
- **Leave out checks the reader can skip:** reading a config value with a known default, listing placeholders, "created" outputs, or a second check that proves the same thing.

### Code blocks

- **Every** code block has a language. No exceptions:

  | Content | Language |
  |---|---|
  | Commands | `bash` |
  | Command output | `text` |
  | Kubernetes manifests, Helm values | `yaml` |
  | JSON | `json` |
  | Dockerfile | `dockerfile` |
  | Terraform | `hcl` |
  | Python, Go, JavaScript | `python`, `go`, `javascript` |
  | Config files | `ini`, `toml`, `properties` |
  | Anything else | the matching name, or `text` |

- Never use the wrong language (for example, never `golang` or `bash` for YAML).
- One command per line. No `$` prompt. Keep code minimal: only what the explanation needs.
- **Use the simplest official image that has the tool, and name that same tool in the text** (for example `busybox` for `nslookup`). Never a heavy image like `alpine/k8s` just to run a lookup.
- **The check's normal output has no errors.** Choose a command whose successful output shows no NXDOMAIN lines, no "exit code 1" and no error text. For example, look up a fully qualified name ending in a dot (`payments.shop.svc.cluster.local.`) so the resolver doesn't try other search domains. Show errors only when the error is the point.
- **One voice in the hands-on section:** "we" and "let's" all the way ("Next, we download …"), never a mix with bare commands ("Download …").
- **One step per code block,** with a sentence before it that says what this step does and why. A block may hold 2 or 3 short commands only when they do the same job (for example, two `kubectl get` commands that list where Pods run). Never put download, set-variables and edit-file in one block.
- **No cramped lines.** Split a long command over several lines with `\`, one option or one expression per line. Keep every line under about 100 characters; only a long URL may be longer, on its own line. For example:

  ```bash
  sed -i \
    -e "s/__PILLAR__LOCAL__DNS__/169.254.20.10/g" \
    -e "s/__PILLAR__DNS__DOMAIN__/cluster.local/g" \
    -e "s/__PILLAR__DNS__SERVER__/$coredns/g" \
    nodelocaldns.yaml
  ```
- **The hands-on rhythm** for every step: a sentence on why → the command block → one line on what the output shows → the output → what to notice in it. When something odd or surprising shows up in the output, point it out ("Notice that…").
- **Create resources with `kubectl apply -f - <<EOF`.** Put the manifest inside the command, in one `bash` code block, so the reader can copy and run it in one go:

  ```bash
  kubectl apply -f - <<EOF
  apiVersion: v1
  kind: Namespace
  metadata:
    name: checkout
  EOF
  ```

  Only use a separate manifest file when this isn't possible, for example when the reader downloads an official manifest and edits it first.
- **Never put two code blocks next to each other.** Write at least one sentence between them. For example, between a command and its output: "The output shows two Pods in the Running state."

### Examples

- **Don't copy the examples from the official docs.** Use the docs for facts, not for examples.
- Build your own example that fits the topic and a real situation (for example, a `queue-worker` Deployment that scales on queue length, instead of the docs' sample app).
- Keep it simple and realistic. Use the same example in the lab, the text and the diagrams.
- **Use production use cases, not just any use case.** Write the tip like a small production guide:
  - Show where and why teams use the feature in real systems. For example, gang scheduling for distributed training and batch jobs, PodDisruptionBudgets for databases during node upgrades, or HPA on queue length for background workers.
  - Name the production concerns that matter for that use case: what happens on failure, at scale, during upgrades, and how to verify it works.
  - Avoid toy examples (like "hello world" or a plain nginx Deployment) unless the topic is only about basics.

## 3. Callouts, diagrams, links, length and metadata

### Callouts

Write each callout as **one line of HTML** inside the Markdown, with a blank line before and after it. This makes Ghost show it as a callout box. Markdown is not processed inside this HTML, so use `<strong>`, `<code>` and `<a href="…">` for formatting.

**💡 Note** (blue): side information that would break the main flow, such as naming conventions, version history (alpha, beta, GA), cloud-specific differences, and further-reading links to official docs.

```html
<div class="kg-card kg-callout-card kg-callout-card-blue"><div class="kg-callout-emoji">💡</div><div class="kg-callout-text"><strong>Note:</strong> Sync waves are only annotations. They are not Kubernetes objects.</div></div>
```

**⚠️ Caveat** (yellow): defaults, opt-in settings, limits and common traps.

**A ⚠️ callout keeps the full warning from the official docs:** what goes wrong, when it happens, and what to do about it, with a link to the exact doc section. Never shorten it to the safe case or a reassurance. For example, for NodeLocal DNSCache the docs warn that an OOMKilled `node-local-dns` container leaves its packet rules behind, so lookups on that node fail until it restarts. Saying "when the Pod stops, its rules are removed" drops the risk and is wrong for the case the reader needs to know. Fix rounds and word cuts never weaken a warning.

```html
<div class="kg-card kg-callout-card kg-callout-card-yellow"><div class="kg-callout-emoji">⚠️</div><div class="kg-callout-text"><strong>Default:</strong> iptables is still the default mode. Set <code>mode: nftables</code> to switch.</div></div>
```

- Keep each callout to 1 to 3 sentences.
- Use **at least one** callout, and only where it helps. A tip usually has 1 to 3.
- Don't put the main explanation inside a callout.
- **Never put a callout in the middle of an explanation or between two steps.** It breaks the reader's flow. Put it at the end of the section, after the explanation or the steps are finished. For example, "stable since v1.18" goes at the end of the concept part or is left out, and a memory warning goes after the last step.

### Diagram callouts

Put each diagram right after the part of the text it explains. There is no fixed number of diagrams, but each one must earn its place. Use one grey callout **per diagram**. Every callout uses the **same** canvas link, and names its frame:

```html
<div class="kg-card kg-callout-card kg-callout-card-grey"><div class="kg-callout-emoji">🖼️</div><div class="kg-callout-text"><strong>Diagram 1 of 2:</strong> Architecture. <a href="https://draw.devopsproject.dev/...">Open the Excalidraw canvas</a> and export frame "1. Architecture". Replace this box with the image before publishing.</div></div>
```

**Introduce every diagram before it**, with one sentence that says what it shows: "The diagram below shows how…". After the callout, go straight on with the explanation, walking through the diagram in its order, or with the italic question that leads to the next part.

**Walk through every body diagram as a story, never as a numbered list.** After each diagram callout in the body, the text explains **everything** the diagram shows, in its order, before the next diagram or the end of the tip. A diagram the text never walks through leaves the reader guessing.

- **Never write "step 1", "in step 2", "(3)" or "the third step".** Numbered steps read like a manual, and the reader loses the story.
- **Follow the request like a guide.** Name the part it reaches, say what that part does, and link each sentence to the one before ("First…", "From there…", "On its way…", "Once…", "By the time…", "That's when…").
- **A numbered diagram keeps its numbers** for readers who look at the picture. The text matches them by order and by the names of the parts, not by number. A diagram without numbers (architecture, comparison) is walked through in its natural reading order: the way the request goes, or left to right, top to bottom.
- **The intro diagram is the exception:** one or two plain sentences after it are enough (see "Structure", item 1).
- Wrong: "In step 2, a NOTRACK rule in the raw table matches the packet. In step 3, the packet skips the nat table."
- Right: "The packet first meets the raw table. A NOTRACK rule there tells the kernel not to track it, so it slips past kube-proxy's rules in the nat table."

The check script fails any "step 1"-style phrase in the prose, and a body diagram callout with fewer than two explaining paragraphs after it.

### Links

- 1 to 3 checked DevOpsCube links (from Step 6), on the keyword, inline, each URL used once.
- Official doc links go in a 💡 callout for further reading, or inline where a fact needs a source.
- **State the fact, and link the proof.** Never write "The Kubernetes docs say…", "The official guide recommends…", "According to the docs…" or "As per the blog…". Write the fact as a plain statement and put the link on the fact itself, pointing to the **exact place** in the page: a section anchor (`…/nodelocaldns/#motivation`) or, if there is no anchor, a text fragment (`…/nodelocaldns/#:~:text=up%20to%2030s`).
  - Wrong: "The Kubernetes docs say these timeouts can reach 30 seconds."
  - Right: "These retries can make one lookup take [up to 30 seconds](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#motivation)."
  - Wrong: "The official guide recommends at least two worker nodes."
  - Right: "You need a cluster with [at least two worker nodes](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#before-you-begin)."
- Check that every anchor or text fragment really jumps to the right place before you use it.
- No links to competing blogs.

### Length and the trim pass

- **Concept tip (snippets only):** about **600 to 900 words** of prose. The hard limit is **1,000**.
- **Tip with a hands-on section:** about **800 to 1,000 words** of prose. The hard limit is **1,100**.
- **Aim for at most about 950 words in the first draft** of a hands-on tip (at most about 850 for a concept tip). This leaves room for review fixes, so a fix round doesn't also need a cut round.
- **When you cut, cut repeated points first.** Never cut a definition or a step of a diagram walk-through to save words.
- Prose is everything except code blocks and outputs, including callouts. Code and outputs don't count, but keep them short too: the whole tip should be a **3 to 5 minute read** in Ghost.
- **To the point:** explain each needed point fully for a beginner, but leave out every point the reader doesn't need. The limit is not a target to fill. Even if research and testing found much more, the tip keeps only the relevant information.

**The trim pass (before saving):**

1. **List the key points first.** Before writing, write down the 3 or 4 things the reader must take away. Everything in the tip must support one of them.
2. **Test every paragraph, command and output:** *Does the reader need this to understand the topic, use it, or check that it works?* If not, cut it.
3. **Usually cut:** background the reader already knows; history and version trivia, unless the version decides what the reader must do; modes, options or tools the tip doesn't use (one sentence at most); rare edge cases.
4. **Keep:** the problem, how it works, the key snippets, at most one clear proof, and the limits that can really hurt the reader.
5. **Count the prose words** before saving. In Claude Code, count with a script on `draft.md`, not by guessing. Report the final count in the Step 10 reply.
6. **The word limit is a hard gate.** Never call `create_draft_post` while the prose is over the limit. If it's over, cut in this order, then count again:
   1. checks the reader can skip (for example, reading a config value that has a known default, or listing the leftover placeholders)
   2. a second output, metric or check that proves the same thing as the first
   3. trivial outputs ("pod/x created", "condition met"), unless they show something new, and the sentence that introduces them
   4. extra snippets and outputs
   5. extra explanation of a detail that isn't one of the key points, and other side details
   6. the intro

   Keep the one snippet that shows how to use the feature.

### Metadata and tags

Send these as fields of `create_draft_post`, **not** in the content:

| Field | Rule |
|---|---|
| `title` | The H1 (see "Headings and title") |
| `slug` | Lowercase, hyphens, built from the primary keyword, at most 60 characters. For example, `argocd-sync-waves`. |
| `meta_title` | At most 60 characters. Primary keyword near the start. Simple English. |
| `meta_description` | 120 to 140 characters (count them). Simple English. Says what the reader will learn. Primary keyword included naturally. No clickbait. Doesn't repeat the title word for word. |
| `tags` | Exactly `#tips` and `#template-no-img`. Nothing else. |

- **No excerpt.** Never send `custom_excerpt`.
- **No feature image.**

## 4. Writing style

**Write like an experienced engineer explaining a concept to another engineer sitting next to them.** Explain **why** before **how**.

### House style: DevOpsCube with the iximiuz Labs walk-through feel

The tips mix the DevOpsCube rules in this skill with the hands-on, guided feel of the tutorials at https://labs.iximiuz.com (for example, "How Container Networking Works: Building a Bridge Network From Scratch"). The list below describes how they keep the reader with them, so you don't need to open them each time. Take the **feel**, never the words or the structure of a specific article. When this section and simple English disagree, simple English wins.

What to take from the iximiuz Labs style:

- **Say up front what the reader will get,** then deliver it in that order. Our intro's first sentence does this ("In this guide, you will learn…").
- **Walk the reader through it as a guide sitting next to them.** Use "we" and "let's" for the walk-through ("Let's check where the Pod runs."), and "you" for what the reader does on their own cluster.
- **Every step has the same rhythm:** why we need this step, the command, what the output shows, and what to notice in it.
- **Keep the reader oriented.** After each big part, one sentence says what we know now and what comes next. For example: "That answers the first question: the cache answers on the same IP. Next, let's see what happens when it doesn't have the answer."
- **Use a question to open the next step,** in italics: "*But what if the cache doesn't have the answer yet?*"
- **Show a surprise when the lab found one,** and explain it right away. For example, the cache shows no hits for the first minute, and the reason is the first periodic sync.
- **Put side trips in callouts,** so the main path stays clean.
- **End by tying back** to what the reader set out to learn.

What not to take: emojis in the text, jokes, exclamation marks, long sentences with many asides, and "I" (we write as DevOpsCube, not as one person).

### Flow from start to end

The reader must never lose the thread, from the first sentence to the last.

- **Plan the thread before writing.** In the HTML comment at the top of `draft.md`, write the chain of questions the tip answers, in order. For example: "What problem? → What is NodeLocal DNSCache? → How does a lookup reach it? → What if the answer isn't cached? → How do I turn it on? → How do I know it works? → What can go wrong?" Each H2 answers one link of this chain, in this order, and every promise in the intro's first sentence is one link.
- **Every section ends by handing over to the next,** and the next section's first sentence picks it up. Read each pair of section end and section start together: they must sound like one conversation.
- **Inside a paragraph, every sentence links to the one before it.** Use a linking word (so, because, but, then, that's why, this means, as a result) or pick up the last sentence's subject. Short sentences are fine, but they must follow from each other.
  - Wrong: "CoreDNS sits behind a Service named kube-dns. Every Pod sends its lookups to that Service's IP, its ClusterIP. In this example, that IP is 10.96.0.10."
  - Right: "CoreDNS sits behind a Service named **`kube-dns`**. So every Pod sends its lookups to that Service's IP, which is **`10.96.0.10`** in this example. Because of this, the cache can take over by answering on the same IP."
- **Never jump to a new subject without a bridge.** If the next idea is a new subject, add one sentence that says why we're going there.

### Simple English (always wins)

Most readers are not native English speakers. Every sentence must be easy to read on the first try.

1. **Name the real thing.** Not "things", "stuff" or "various components", but "the database", "the ConfigMap", "the API server".
2. **Use clear actions.** Not "do useful work" or "set itself up", but "handle requests" or "load its config".
3. **Don't make software sound like a person.** Not "the Pod wants", but "the Pod requests".
4. **One idea per sentence.** Keep most sentences under 20 words.
5. **Use common words:** *use*, not *utilize*; *check*, not *verify*; *needs*, not *requires*; *help*, not *facilitate*. Keep the real technical terms.
6. **Use simple verbs:** *start*, not *kick off*; *find*, not *figure out*; *remove*, not *get rid of*. "Set up" and "log in" are fine.
7. **No idioms or slang:** no "out of the box", "piece of cake", "on the fly", "heavy lifting". "Under the hood" is allowed.
8. **Make every "it", "this" and "that" clear.** If the reader could ask "what is it?", repeat the noun.
9. **Use the same term every time.** A "Pod" stays a "Pod".
10. **Use active voice.** "The kubelet restarts the container."
11. **No double negatives.** "This is common", not "this isn't uncommon".
12. **Follow a general statement with a concrete example.** Start it with "For example, …".
13. **Use simple linking words:** *However, But, Also, So, Because, That's why, This means, Instead*. Don't use *Moreover, Furthermore, Conversely, Nevertheless*. Starting a sentence with "Because" is fine. Always put a comma after "However".
14. **Contractions:** common ones are fine (*it's, don't, you'll, isn't*). Never use rare ones (*it'd, would've*). **Never write "I'll".** Write "I will".
15. **Cut filler words:** *very, really, just, simply, basically, actually, quite*.
16. **Define acronyms on first use**, like "CDI (Container Device Interface)". Also explain each technical term in plain words the first time it appears.
    - **Explain a term in its own short sentence,** before or right after the sentence that uses it. Never squeeze a definition into the middle of a long sentence with "which is…" or "which means…".
      - Wrong: "The cache agent creates a dummy network interface named nodelocaldns, which is a virtual interface that only holds IPs, and adds both IPs to it."
      - Right: "First, the agent creates a network interface named **`nodelocaldns`**. It's a virtual interface, so it carries no traffic of its own. It only holds the two IPs the agent listens on."
    - **At most two new terms in one paragraph.** If a paragraph needs more, split the idea across paragraphs and connect them.
    - **Keep every sentence under 25 words.** Put the subject first and the action right after it. Avoid long noun groups such as "iptables rules that kube-proxy writes pick one CoreDNS Pod"; write "kube-proxy writes iptables rules on each node. These rules send the lookup to one CoreDNS Pod."
    - **Don't invent nicknames** like "from here on, we call it the cache agent". Use the official name every time (rule 9).
17. **Don't make it hard for the reader.** If a detail needs extra background to understand (like a resolver option such as `ndots:5`), either explain it fully in plain words with an example, show it in the "Using it" or hands-on section, or leave it out. Never drop it in one short sentence that leaves the reader confused.
    - Wrong: "The `ndots:5` option makes it worse by turning one lookup into several queries."
    - Right: leave it out of the intro. In the "Using it" section, show the Pod's **`/etc/resolv.conf`** and explain in two or three plain sentences why one name lookup can become several queries.

### Storytelling (the DevOpsCube and iximiuz Labs way)

A tip is a short story about one running example. The model tip shows all of these:

1. **The hero:** a real app from the running example (**`payments-api`** in the model), named in the first story paragraph and followed to the end.
2. **The stakes:** what goes wrong for real users ("checkouts start to time out"), not only for the system.
3. **A scene:** one short moment that makes the problem real ("After a busy week of deploys, though, three of the four replicas sit in zone-a.").
4. **The turn:** the italic question that the feature answers, and one line that names the feature as the answer.
5. **The walk-through:** each diagram is followed like a guided walk, in the diagram's order, as one flowing story with no "step 1, step 2".
6. **A twist, when there is one:** the moment that surprises people, said plainly ("There's a catch, though…", "Best of all, your Pods need no change.").
7. **The proof:** the hands-on ends with an output that shows the feature working, read out in plain words with the real numbers ("Two Pods run on zone-a nodes, and two run on zone-b nodes.").
8. **The ending:** one or two sentences that return to the hero and the promise ("So the next time a zone goes down, payments-api keeps half its replicas…").

### Story flow

- **One running example** goes through the whole tip, called by its exact name (for example, "the `web` Deployment").
- **Every paragraph leads into the next one.** Use cause and effect: what happens, why it happens, what follows.
- **A linking word must be true.** "So", "That's why", "Because of this" and "As a result" say the sentence is a result of the one before. Use them only when it really is. A wrong linking word is worse than none: pick up the last sentence's subject instead ("This cache…", "Each copy…").
  - Wrong: "A DNS cache is a store of recent answers. So it works like a phone number you write down." (the analogy isn't a result of the definition)
  - Right: "A DNS cache is a store of recent answers. It works like a phone number you write down instead of calling reception again."
- **Vary the linking words.** No single linking word may start more than 3 sentences in the whole tip ("So…" ten times reads like a machine). Mix "So", "Because of this", "That's why", "Then", "This means", "As a result", or pick up the last sentence's subject instead. The check script warns when a word starts more than 3 sentences.
- **The first sentence of every paragraph links to the paragraph before it.** Use a linking word ("So", "But", "Because of this", "Then", "That's why", "Now"), or pick up the idea the last paragraph ended on. A paragraph that starts with a new subject and no link reads like a list of facts.
  - Wrong: three paragraphs that start "If the cache has no answer…", "To reach CoreDNS…", "Names outside the cluster…".
  - Right: "But what if the cache doesn't have the answer yet? Then it asks CoreDNS. Because the **`kube-dns`** IP now points to the cache itself, it uses a second Service, **`kube-dns-upstream`**, to reach CoreDNS…"
- **End a section with the question the next section answers** sometimes, not in every section. For example: "So how does Argo CD know which resource to apply first?"
- **One question per section.** Each section answers one question, the one the section before it raised, and nothing else. Side facts go where the reader needs them, not in the middle of an explanation. For example, how long cached answers live, or why TCP clears conntrack faster, belong in "Important behavior" or a ⚠️ callout, not between "what it is" and "how Pods reach it".
- **Connect sections** with short transitions. For example: "Now that we know how the waves work, let's test them."
- **Start from the problem, not a definition.**
  - Avoid: "Readiness probes are mechanisms used to determine…"
  - Use: "Let's say you deploy a Java application. The container starts, but the app needs another 20 seconds to connect to the database…"
- **For each concept:** 1. ask the question, 2. name the real mechanism, 3. explain it point by point, 4. add one short "Think of it like…" analogy if it helps, and carry the same analogy through the tip.
- **Name the reader's likely confusion** and answer it. For example: "You might ask: I created the rule, so why doesn't traffic reach the Pod?"
- **Show the impact on users,** not only the technical state. For example: "Requests to this Pod keep timing out."
- **End a decision with a rule of thumb** when it fits.
- **Every paragraph is at most 3 lines:** at most 3 short sentences and about 40 words. Split a longer paragraph into two, or cut words. Vary the length within this limit.
- **Bold only key terms or key points.** Never bold a few words in the middle of a sentence.
- Use paragraphs for connected explanations. Use lists only for steps, options, checks or real comparisons.
- **When you use a list, it must still read as one story.** Each item is a full sentence, and each item follows from the one before it, with linking words like "First", "Then", "Because of this", "Finally". Introduce the list with a full sentence, not a fragment ending in a colon after a robot-style line.
  - Wrong: "The agent can answer on the kube-dns IP because of three things it sets up:" followed by three unrelated bullets.
  - Right: "To catch these queries, the agent first adds a small network interface with a link-local IP. Then it listens on that IP and on the **`kube-dns`** IP, so Pods don't need any change. Finally, it adds iptables rules that let these packets skip conntrack, so they reach the agent instead of a CoreDNS Pod."
- **Inline code is always bold:** write `**`kube-dns`**` so it renders as **`kube-dns`**. This applies to every command name, field, file, IP and resource name in the text (not to code blocks).
- **Questions to the reader are in italics:** write `*So can the node answer repeated lookups itself?*`.
- **Voice:** talk to the reader as "you". Use "we" and "let's" around snippets. Be calm and confident, with no hype.

### Walk-through phrases

Use these where they fit. Never use the same phrase twice in one tip, and don't force them.

| When | Phrase |
|---|---|
| Start a situation | "Let's say you have…", "Imagine you're running…" |
| Why a feature exists | "This becomes a problem when…" |
| Connect a problem to a feature | "This is where [feature] helps." (once per tip at most) |
| Behind the scenes | "Here's what happens when…" |
| Follow a request through a diagram | "First, …", "From there, …", "On its way, …", "Once …", "By the time …", "That's when …" (never "In step 1") |
| Point at output or YAML | "Notice that…" |
| A limitation | "But there's a catch.", "This works fine until…" |
| An edge case | "Now suppose…", "Now, what happens if…" |
| Theory to practice | "In a real cluster…", "You can test this yourself." |
| Verification | "Here's how you can verify this." |
| A setting | "In this example, `periodSeconds: 5` means…" |

### Full sentences only

- **Every line is a proper sentence**, even a short one. This includes the line before a code block, the line after an output, callouts and list items that explain something.
  - Wrong: "Output trimmed." / "Lab only: noisy, remove later."
  - Right: "The output below is trimmed." / "Remove the log plugin before you use this in production, because it writes a line for every query."
- Short list items that only name things (like option names) are fine.

### Never use these words and phrases

- "In today's…", "In the world of…", "rapidly evolving landscape"
- "delve", "dive deep", "the intricacies of"
- "It is important to note", "It should be noted", "It is worth mentioning", "It's essential to understand"
- "crucial", "pivotal", "plays a crucial role"
- "seamless", "seamlessly", "leverage", "robust", "unlock", "powerful mechanism", "game-changer"
- "This feature enables…", "This provides enhanced control…"
- "Let's explore…", "This comprehensive guide…"
- "By understanding these concepts, you can…"
- "In conclusion", "Overall, this shows"
- AI-sounding or vague words: "noisy", "chatty", "magic", "effortless", "streamline", "supercharge", "harness", "empower", "elevate", "cutting-edge", "game-changing", "myriad", "plethora", "realm", "landscape", "journey", "embark", "boasts", "a breeze", "out of the box". Say the plain fact instead, for example "it writes one log line for every query".
- **Test words:** "lab", "lab only", "test cluster", "throwaway cluster", "sandbox", "playground", "demo cluster", and "kind" for kind-tested tips.

**Also avoid these AI patterns:**

- "This is where X comes in" more than once
- rule-of-three lists written for rhythm
- stacked adjectives
- more than one em dash per section
- every section ending with a summary
- headings for every small idea
- a section only because other sites have one
- an "Important things to know" section of disconnected facts (put each caveat where it belongs)
- fake personal stories or fake test results

### Originality (no plagiarism)

- Write every sentence from scratch, in our own words and in our own order.
- Never copy or closely paraphrase sentences, paragraphs, headings, examples or structure from any source: official docs, blogs, forums or AI-written pages.
- Official terms, field names, commands and short error messages may be used as they are.
- When a definition must be exact, explain it in our own words and link the official page.
- **Check before saving:** take 3 to 5 distinctive sentences from the draft and search the web for each one in quotes. If any of them appears elsewhere, rewrite that part.

## 5. Accuracy

- Use the official names and spelling: Kubernetes, kubelet, kube-proxy, containerd, etcd, ConfigMap, LoadBalancer, NodePort, CoreDNS, Argo CD.
- Don't simplify so much that it becomes wrong.
- **Name the real actor.** A controller writes rules or config; the kernel or the data plane does the work. For example, write "iptables rules that kube-proxy writes send the packet to a CoreDNS Pod", not "kube-proxy rewrites the packet".
- **Separate different jobs clearly.** For example, scheduling vs allocation vs runtime injection, sync vs health, or signing vs verification. For CDI: the device plugin or DRA decides which device a Pod gets. CDI describes how that device is injected into the container.
- **No absolute claims the docs don't make.** Avoid "can't", "never", "always" and "guaranteed" unless the official docs say it. For example, not "it can't clash with Pod or Service IPs", but "it's outside the usual Pod and Service ranges, so pick an IP nothing else on the node uses".
- **Separate default behavior from optional configuration.** Don't say something "always" happens if it depends on the setup.
- **Never write as if the covered options are the only ones.** If more exist, say so first.
- **Pod states:** write "not ready" (READY shows 0/1); "NotReady" is for nodes. Write "after 4 failed checks in a row", not "more than 4 times".
- Check every YAML field and API version against the current API reference. Don't use deprecated fields.
- Every fact is checked against an official source. A fact from a forum or community post is used only if the official docs or our lab confirm it.
- Never invent production experience, benchmarks, outputs or DevOpsCube URLs.

## 6. Check scripts

The draft check script measures the rules a model easily misses by eye: words and sentences per paragraph, bold inline code, italic questions, banned and test words, filler words, arrow chains, em dashes, code block languages, code blocks next to each other, IPs typed into variables, lab Pod names, H1 and heading levels, callouts, one canvas link, the word limit and the metadata lengths.

- The script ships with this skill, in `scripts/check_draft.py`.
- **In Claude Code,** run `python3 .claude/skills/skills-lab-writing/scripts/check_draft.py runs/<slug>/draft.md runs/<slug>/meta.json`.
- **In the desktop app,** this skill's folder (scripts included) is in the code execution sandbox. Save the draft as `draft.md` and the metadata as `meta.json`, then run `python3 <this skill's folder>/scripts/check_draft.py draft.md meta.json`. If you can't find the folder, search the sandbox for `check_draft.py`.
- Write `hands-on: yes` or `hands-on: no` in the HTML comment at the top of the draft, so the script uses the right word limit.
- Every FAIL line must be fixed. A WARN line must be looked at.
- The script doesn't check flow, simple English, accuracy or diagrams. The reviewer checks those by reading (Step 9).

## 7. Final checklist (Step 9, before `create_draft_post`)

**The master checklist `references/checklist.md` (in the skills-lab-writing skill) is the full list of every rule, with an ID for each.** The reviewer marks every ID PASS, FAIL or N/A. The items below repeat the most important ones; where they and the master checklist differ, the master checklist wins.

Each item points to a rule above. Check every item on the exact text you will send. Run the check script first (section 6); this list covers what the script can't check too.

**Tested**
- [ ] The topic ran on the right cluster, and `lab_finish` was called.
- [ ] Every command and output comes from the lab. Private names and IDs are replaced.
- [ ] Hands-on is there only if the reader needs it, and the reply says why.
- [ ] No "We tested this on…" line and no sentence about our own setup (node count, "the outputs below come from…", "this can't show…"). With hands-on, it starts with one prerequisites sentence.
- [ ] The test setup matches the official prerequisites. If it doesn't, the tip says nothing about our setup, and the reply tells the user.
- [ ] No unexplained test result is presented as general behaviour.
- [ ] It reads like the reference tips: one idea, 3 to 5 H2 sections, not a long lesson.
- [ ] Every code block and output is needed. The running example has only the objects the point needs (a DNS example needs a Service, not a backend Deployment), and the check is the simplest command that works.
- [ ] No hardcoded lab values (random Pod suffixes, node names, ClusterIPs) in commands: they are set with a command. No output contradicts the prerequisites.
- [ ] Resource names are clean, and resources are created with `kubectl apply -f - <<EOF` unless a separate file is really needed.

**Structure and format**
- [ ] The title is the only H1. Sections are H2, then H3 and H4, with no level skipped. No generic headings.
- [ ] The intro states a real problem before any heading, in beginner words. If it describes a flow, a diagram shows it right after.
- [ ] No separate "Production" section. No Key Takeaways, Conclusion or FAQ. It ends with a short closing.
- [ ] Every section starts by saying what we will do, and ends with a bridge.
- [ ] Every code block has the correct language. No two code blocks are next to each other.
- [ ] At least one 💡 or ⚠️ callout, each 1 to 3 sentences, as one-line callout HTML with blank lines around it.
- [ ] One 🖼️ callout per diagram, right after the text it explains, all with the same canvas link and the frame name. Every diagram agrees with the text (it may show more verified technical detail than the text).
- [ ] Examples are our own production use case, not copied from the docs and not a toy.
- [ ] 1 to 3 DevOpsCube links on keywords, each opened and loading, each used once. Or none.
- [ ] Facts are stated directly and linked to the exact section. No "The docs say…".

**Length**
- [ ] The trim pass is done: every paragraph, command and output supports one of the key points.
- [ ] The prose word count was counted (with a script in Claude Code) and is at most 1,000, or 1,100 with hands-on.

**Writing**
- [ ] Simple English: short sentences, clear "it", common words, no idioms, no filler words, no "I'll".
- [ ] One running example and one story. Each paragraph connects to the one before it and leads to the next.
- [ ] Read it as a beginner: no sentence over 25 words, no definition squeezed into a long sentence with "which is…", at most two new terms per paragraph, no invented nicknames, and every term explained before or right where it's used. The concept part says what the thing is and why it helps before how it's deployed.
- [ ] The intro follows the editor's order: what you will learn, "Let's start with a real-world problem.", the story, the sentence that introduces the diagram, the diagram, the italic question, the transition.
- [ ] The question chain in the top comment matches the sections, in order, and the closing ties back to the intro's promise.
- [ ] The intro is a simple use case (at most about 180 words, no rules, tables or packet paths), with a simple intro diagram and one or two plain sentences after it, including the cause in plain words.
- [ ] After every body diagram, the text walks through everything it shows, in its order, as a flowing story with no "step 1"-style phrases.
- [ ] Step numbers appear only on request-flow and sequence diagrams.
- [ ] With `hands-on: no`, there is no hands-on section and no lab output.
- [ ] The closing returns to the story: what changes for the hero app now (for example, its lookups stay on its node during the next sale).
- [ ] Inside every paragraph, each sentence links to the one before it. Every diagram is introduced by a sentence before it.
- [ ] One step per code block, with a sentence before it. No line over about 100 characters, except a URL.
- [ ] The first sentence of every paragraph links to the paragraph before it. No callout sits in the middle of an explanation or between steps.
- [ ] Each section answers one question. No side facts (cache times, protocol details, mode limits) in the intro or in the middle of an explanation. Options the tip doesn't cover are one sentence at the start of the "Using it" or hands-on section, or a 💡 callout.
- [ ] Every line is a proper sentence. No arrow chains. Every list reads as connected sentences.
- [ ] Every paragraph is at most 3 lines (3 short sentences, about 40 words).
- [ ] **Every** inline code item is bold (count them: none may be missing). Every question to the reader is in italics.
- [ ] No banned words or AI patterns, no test words, and no "kind" in kind-tested tips.
- [ ] Defaults and options are separated, and scope is not overstated. The real actor is named (rules written by kube-proxy, not kube-proxy itself).
- [ ] Original: the quoted-sentence web check found no copies.
- [ ] Read every paragraph once more, only for flow: does it connect to the one before it and lead to the next? Rewrite any that don't.
- [ ] Read it aloud. Rewrite anything that sounds like copied docs, disconnected facts or a template.

**Metadata**
- [ ] Tags are exactly `#tips` and `#template-no-img`.
- [ ] `slug`, `meta_title` (at most 60 characters) and `meta_description` (120 to 140 characters, counted) are filled, in simple English.
- [ ] No `custom_excerpt`. No feature image.

If any item fails, it goes on the issue list for the review loop in Step 9. Only call `create_draft_post` when the list is empty, or after round 3.

