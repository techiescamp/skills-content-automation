---
name: skills-lab-writing
description: Writing, format and final-check rules for Skills Content Lab tip drafts (skills.devopscube.com/tips). Use only inside the Skills Content Lab flow, at Step 5 (accuracy and examples), Step 8 (writing the tip) and Step 9 (final checklist before create_draft_post).
---

# Skills Content Lab: Writing rules

These rules turn the research and lab results into a tip. They go with the project instructions (the flow, the top rules and the reply). When rules clash, the priority is: 1. simple English, 2. story flow, 3. everything else.

## 1. Shape of a tip

### Match the real DevOpsCube tips

- **Before writing, open one or two existing tips** at https://skills.devopscube.com/tips/ and match their shape. Good references: "ArgoCD Sync Waves" (about 850 words, 3 H2s), "Kubernetes Container Device Interface (CDI) Explained" (about 550 words, 4 H2s), "Kubernetes Client-side Vs Server-side Apply" and "Keyless Container Image Signing in CI/CD Pipelines". Don't use the first (latest) tip on the page, or the "Detailed List" post, as a style reference.
- These tips explain **one idea** with a scenario, a diagram and short snippets. They are a 2 to 4 minute read. Tips that set something up, like "Kubernetes Gang Scheduling with PodGroup", add a short hands-on part and run a little longer.

### When to add hands-on

- **Add a hands-on section** when the reader must set up, turn on or check something to get the value of the tip. For example: enabling NodeLocal DNSCache, creating a PodGroup for gang scheduling, or setting up keyless image signing.
- **Skip it** when the tip explains a concept or a difference and a snippet is enough. For example: what CDI is, or client-side vs server-side apply.
- **If you're not sure,** ask: *Can the reader use this tip without running the steps?* If yes, use snippets only. If no, add the hands-on section.
- Say in the Step 10 reply which one you chose and why, in one line.

### Structure (problem first)

A tip has **3 or 4 H2 sections** (at most 5). The usual shape is below, but pick headings that fit the topic.

1. **Intro.** No heading. Follow this order (it is the editor's own intro style):
   1. **One sentence on what the reader will learn**, naming the 2 or 3 things the tip delivers, in the order the sections deliver them. For example: "In this guide, you will learn what NodeLocal DNSCache is, how it works in Kubernetes, and how to test it on a Kubernetes cluster."
   2. **A one-line bridge into the scenario:** "Let's start with a real-world problem."
   3. **The real problem, told as a short story** in 2 to 4 short paragraphs, with a linking word in almost every sentence ("So", "Because of this", "As a result", "This becomes a problem when…").
   4. **One sentence that introduces the diagram** ("The diagram below shows how a lookup from **`checkout-api`** leaves its node to reach a CoreDNS Pod on another node."), then the diagram callout.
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
   - **If the problem is a flow or a scenario** (for example, a DNS query crossing nodes and conntrack), add a diagram right after the problem paragraphs that shows that scenario. The reader should see the problem, not only read it. This counts as one of the tip's diagrams.
   - Use only words a beginner knows in the intro. Leave out options and details that need extra background (for example, `ndots:5`). If such a detail matters, explain it later in plain words, or leave it out.
2. **Concept** (`##`): what it is, in 1 to 3 short paragraphs. Use this pattern:
   1. **What it is, in plain words:** what kind of thing it is and what it does for the reader. Not how it's deployed.
   2. **Why that helps,** tied back to the problem in the intro.
   3. **What it is made of,** only after 1 and 2.
   - Wrong: "NodeLocal DNSCache is a DNS cache that runs on every node. It is a DaemonSet, so each node gets one node-local-dns Pod."
   - Right: "NodeLocal DNSCache puts a small DNS cache on every node. A cache keeps recent answers, so when a Pod asks for the same name again, the answer comes back from the same node, without a trip to CoreDNS. Behind the scenes, it's a DaemonSet that runs one **`node-local-dns`** Pod on each node."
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

**Introduce every diagram before it**, with one sentence that says what it shows: "The diagram below shows how…". After the callout, go straight on with the explanation, walking through the diagram's numbered steps in order ("In step 1…", "Then…"), or with the italic question that leads to the next part.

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

The tips mix the DevOpsCube rules in this skill with the hands-on, guided feel of the tutorials at https://labs.iximiuz.com (for example, "How Container Networking Works: Building a Bridge Network From Scratch"). Before writing, open one of those tutorials once and notice how it keeps the reader with it. Take the **feel**, never the words or the structure of a specific article. When this section and simple English disagree, simple English wins.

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

### Story flow

- **One running example** goes through the whole tip, called by its exact name (for example, "the `web` Deployment").
- **Every paragraph leads into the next one.** Use cause and effect: what happens, why it happens, what follows.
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
- **Separate default behavior from optional configuration.** Don't say something "always" happens if it depends on the setup.
- **Never write as if the covered options are the only ones.** If more exist, say so first.
- **Pod states:** write "not ready" (READY shows 0/1); "NotReady" is for nodes. Write "after 4 failed checks in a row", not "more than 4 times".
- Check every YAML field and API version against the current API reference. Don't use deprecated fields.
- Every fact is checked against an official source. A fact from a forum or community post is used only if the official docs or our lab confirm it.
- Never invent production experience, benchmarks, outputs or DevOpsCube URLs.

## 6. Check scripts

The draft check script measures the rules a model easily misses by eye: words and sentences per paragraph, bold inline code, italic questions, banned and test words, filler words, arrow chains, em dashes, code block languages, code blocks next to each other, IPs typed into variables, lab Pod names, H1 and heading levels, callouts, one canvas link, the word limit and the metadata lengths.

- **In Claude Code,** the script is `.claude/skills/skills-lab-writing/check_draft.py`. Run `python3 .claude/skills/skills-lab-writing/check_draft.py runs/<slug>/draft.md runs/<slug>/meta.json`.
- **In the desktop app,** save the code in Appendix A as `check_draft.py` (once per chat), save the draft as `draft.md` and the metadata as `meta.json`, and run `python3 check_draft.py draft.md meta.json`.
- Write `hands-on: yes` or `hands-on: no` in the HTML comment at the top of the draft, so the script uses the right word limit.
- Every FAIL line must be fixed. A WARN line must be looked at.
- The script doesn't check flow, simple English, accuracy or diagrams. The reviewer checks those by reading (Step 9).

## 7. Final checklist (Step 9, before `create_draft_post`)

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

## Appendix A: check_draft.py

Save this code exactly as it is. It uses a four-backtick fence because the code itself contains three backticks.

````python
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
section_dashes = 0

for kind, content, n in blocks:
    # ---- code blocks ---------------------------------------------------
    if kind == "code":
        lang, body = content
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
    paras_in_section += 1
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

# ---- whole-draft checks --------------------------------------------------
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
````
