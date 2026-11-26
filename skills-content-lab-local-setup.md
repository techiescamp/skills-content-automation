# skills-content-lab-local: build and test guide for Claude Code

This file is for Claude Code running **on my laptop (macOS)**. It is complete on its own. Do not reuse code from any earlier project.

## What we are building

A "Skills Content Lab" that turns a topic into a **tested Ghost draft**. It runs **fully locally**, with **no remote server**, and works the same in **Claude Code** (tested first) and the **Claude desktop app** (later).

| Piece | What it is | Where it runs |
|---|---|---|
| `skills-ghost-drafts` image | MCP server: read posts, create **drafts only** (4 tools) | Docker container on the laptop, pulled from Docker Hub |
| `skills-lab` image | MCP server: lab runner + broker (tests topics on kind / EKS / DOKS) | Docker container on the laptop, pulled from Docker Hub |
| Two **launchers** | Tiny stdio programs. Start instantly, start nothing heavy. On the **first tool call** they start Docker if needed, pull the image, run the container and pass messages through. Stop the container after 15 minutes idle. | Started by Claude Code now (and by the desktop app later, as `.mcpb` extensions) |
| `alpine/k8s`, `kindest/node`, `amazon/aws-cli` | Public images used by labs and tests | Pulled on first use |

Nothing runs until a tool is actually called. No per-person config: the only thing a person types is the **Ghost Admin key, once**.

---

## Rules for Claude Code

- Do the parts in order. Show the output of each check. **Stop and report** if a check fails.
- Never print, log, commit or bake into an image: the Ghost Admin key, any kubeconfig, any token, AWS or DigitalOcean credentials.
- Never modify `~/.kube/config`, `~/.aws/` or doctl config. If an AWS profile is needed, show me the snippet and I add it.
- **Never create, resize or delete any DOKS or EKS cluster.** I create clusters and set my kubectl context myself. Labs only create `lab-<id>` namespaces (+ ServiceAccount, RoleBinding, quota), `lab-<id>` kind clusters, and on EKS in my test AWS account IAM roles under `/skills-lab/`.
- `docker login` and `docker push` to Docker Hub: I run `docker login` myself; you may run `docker push` after I say the login is done.
- Commit to git locally. Do **not** push to GitHub.

---

## Variables (fill these in)

| Variable | Value | Notes |
|---|---|---|
| `LOCAL_REPO_DIR` | `/Users/aswin/Documents/code/mcp/skills-automation` | New repo. |
| `DOCKERHUB_NAMESPACE` | `devopscube` | Docker Hub user or org. Images are **public**. |
| `IMAGE_VERSION` | `1.0.0` | **Start version only.** After this, the build script sets the version on its own and saves it in the `VERSION` file (Part 8). Never use `latest`. |
| `GHOST_API_URL` | `https://devopscube-skills-platform.ghost.io` | Ghost Admin → Settings → Integrations → custom integration → API URL. Built into the launcher defaults. |
| `GHOST_KEY_PAGE_URL` | `https://devopscube-skills-platform.ghost.io/ghost/#/settings/integrations/6b0437aee3474200011a6507` | Link to the Ghost integration page. Shown whenever the key is asked for. It is only a link, not a secret. |
| `AWS_TEST_ACCOUNT_ID` | `637423664276` | My test AWS account. IAM work refused elsewhere. |
| `AWS_ADMIN_PROFILE` | `default` | My AWS CLI profile for the test account. Used only by me for one-time setup, and read-only by the tests to confirm clean-up. |
| `IDLE_TIMEOUT` | `15m` | Stop containers after this much idle time. |
| `LAB_TTL` | `2h` | Max life of a lab and its token. |
| `MAX_LABS` | `3` | Max labs at once. |

The Ghost Admin key is **not** a variable. I store it in the Keychain myself (Part 9).

---

## Part 1: Pre-flight checks (read-only)

```bash
sw_vers; node -v; claude --version
docker version --format '{{.Server.Version}}' || echo "DOCKER NOT RUNNING (ok for now)"
ls -la /var/run/docker.sock ~/.docker/run/docker.sock 2>/dev/null
command -v kind kubectl helm aws doctl
kubectl config current-context; kubectl config get-contexts -o name
```

- Report which Docker socket path exists.
- For each context: platform from the server URL (Part 5, `pick()`), reachability with `kubectl --context <c> get --raw /version` (5 s timeout). Table: context, platform, reachable, version. Unreachable is not an error.
- Check that my kubeconfig's `exec` commands (if any) are plain names or full Mac paths, and report them (needed for Part 5 rewrite).

---

## Part 2: Repo structure

```
skills-content-lab-local/
├── README.md
├── VERSION                         # one line, e.g. 1.0.3. Set by build-and-push.sh only (Part 8)
├── CHANGELOG.md                    # one line per release, added by build-and-push.sh
├── .gitignore                      # node_modules/, dist/, *.mcpb, .env, .DS_Store, kubeconfig*
├── .nvmrc
├── .claude/skills/skills-lab-e2e-test/SKILL.md   # Part 12
├── images/
│   ├── skills-ghost-drafts/        # server code + Dockerfile (Part 3)
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── src/{stdio.js, tools.js, ghost.js, config.js}
│   │   └── test/
│   └── skills-lab/                 # server code + Dockerfile (Parts 4-6)
│       ├── Dockerfile
│       ├── package.json
│       ├── src/{stdio.js, tools.js, runner.js, guard.js, broker.js, aws.js, kind.js, pick.js, reaper.js, state.js, transcript.js, config.js}
│       └── test/
├── launchers/
│   ├── shared/launcher.js          # lazy start, Docker check, pull, run, proxy, idle stop (Part 7)
│   ├── skills-ghost-drafts/{manifest.json, launcher.js, tools.json, defaults.json}
│   └── skills-lab/{manifest.json, launcher.js, tools.json, defaults.json}
├── aws/{skills-lab-boundary.json, skills-lab-broker-policy.json}
├── scripts/
│   ├── build-and-push.sh           # Part 8
│   └── install-claude-code.sh      # Part 9
├── project/
│   ├── instructions.md             # single source for both clients (Part 10)
│   └── post-template.md            # placeholder; I fill it later
├── workspace/                      # Claude Code work folder
│   ├── CLAUDE.md                   # one line: @../project/instructions.md
│   └── .claude/settings.json
└── docs/{install.md, security.md, troubleshooting.md}
```

---

## Part 3: Image 1 — skills-ghost-drafts

**Allowed:** list posts, read one post, list tags, create a post **as a draft**.
**Not allowed (no code for it):** edit, publish, schedule, delete; members, newsletters, offers, tiers, users, invites, webhooks, settings.

**Config:** env only. `GHOST_API_URL`, `GHOST_API_VERSION` (default `v5.0`), `GHOST_ADMIN_API_KEY`. Missing key → start anyway; every tool returns "Ghost key missing. Get it here: <GHOST_KEY_PAGE_URL>" (the launcher passes the link in as env `GHOST_KEY_PAGE_URL`, which is not a secret).

**`src/ghost.js`** exports only `browsePosts`, `readPost`, `addDraftPost`, `browseTags`, using `@tryghost/admin-api` `posts.browse`, `posts.read`, `posts.add`, `tags.browse`. Nothing else.

**Tools (exact names, strict zod, unknown fields rejected; descriptions start with "Skills Content Lab only."):**
1. `list_posts` — `limit` (1–50, default 15), `status` (`all|draft|published|scheduled`), `search` (title). Returns `id, title, slug, status, published_at, updated_at, url`, tag names.
2. `get_post` — exactly one of `id` / `slug`. Returns `id, title, slug, status, custom_excerpt`, tags, `url`, `html`.
3. `list_tags` — `limit` (1–100, default 50). Returns `name, slug`.
4. `create_draft_post` — `title` (≤255), exactly one of `content_markdown` / `content_html`, optional `tags`, `custom_excerpt` (≤300), `meta_title`, `meta_description`, `feature_image` (https), `slug`. Markdown → HTML (`marked`). `posts.add(post, {source: 'html'})` with `status: 'draft'` **always**. No status/publish/email inputs. Returns `id, title, slug, status`, edit link `<url>/ghost/#/editor/post/<id>`.

**Logging:** stderr, one line per call: time, tool, ok/error. Never content, never key.

**Tests (`node --test`, Ghost mocked):** exactly 4 tools; always `status: draft`; extra fields rejected; both/neither content rejected; Markdown converted; safety grep fails on `.edit(`, `.delete(`, `.destroy(`, `members.`, `users.`, `newsletters.`, `webhooks.`.

**Dockerfile:** pinned `node:<LTS>-alpine`, `npm ci --omit=dev`, non-root `USER node`, `ENTRYPOINT ["node","src/stdio.js"]`. No secrets, no `.env`. Label `org.opencontainers.image.version=$IMAGE_VERSION`.

---

## Part 4: Image 2 — skills-lab: contents and mounts

**Dockerfile:** pinned base (for example `node:<LTS>-bookworm-slim`), plus pinned `kubectl`, `helm`, `kind`, `docker` CLI (client only), `aws` CLI v2, `doctl`. Non-root user whose UID can use the Docker socket (handle the socket group at start). `ENTRYPOINT ["node","src/stdio.js"]`. No secrets.

**How the launcher runs it (Part 7):**

```
docker run -i --rm --name skills-lab-<random> \
  -v <docker socket>:/var/run/docker.sock \
  -v $HOME/.kube:/home/lab/.kube:ro \
  -v $HOME/.aws:/home/lab/.aws:ro \
  -v $HOME/.config/doctl:/home/lab/.config/doctl:ro \
  -v $HOME/.skills-lab:$HOME/.skills-lab \
  -e SKILLS_LAB_STATE=$HOME/.skills-lab \
  -e HOST_HOME=$HOME \
  -e AWS_TEST_ACCOUNT_ID -e LAB_TTL -e MAX_LABS -e LAB_IMAGE \
  --network bridge \
  <DOCKERHUB_NAMESPACE>/skills-lab:<IMAGE_VERSION>
```

Important details:
- **Same path for state:** `~/.skills-lab` is mounted at the **same absolute path** inside the container, because lab command containers are started as **sibling containers** through the socket, and their bind mounts use **host** paths.
- **Mounts that don't exist** (no `~/.aws`, no doctl) are skipped by the launcher, not errors.
- **kind network:** the server creates the `kind` Docker network if missing and connects itself to it (`docker network connect kind <own container>`), so it can reach kind clusters by their internal address.
- **Read-only `~/.aws`:** if `aws eks get-token` fails because it can't write its cache, set `AWS_CLI_AUTO_PROMPT=off` and point the cache to a writable temp dir inside the container. Report it if it still fails.

---

## Part 5: Image 2 — skills-lab: cluster choice and broker

**`pick(platform)`** reads `/home/lab/.kube/config` (or `$SKILLS_LAB_KUBECONFIG` for tests). Platform from the server URL: host ends `.k8s.ondigitalocean.com` → `doks`; contains `.eks.amazonaws.com` → `eks`; context starts `kind-` → `kind-existing` (never used); else `other`. Returns the **current-context** if it matches and is reachable (5 s), else the first reachable context of that platform (sorted), else nothing.

**Exec rewrite:** when using a context, the broker copies the kubeconfig to a temp file and rewrites any `exec.command` that is a full Mac path (for example `/opt/homebrew/bin/aws`, `/usr/local/bin/doctl`) to the bare name (`aws`, `doctl`), which exist in the image.

**`broker.js`** — the **only** file that reads the kubeconfig, `~/.aws` or doctl config, or runs `aws`. A test fails if any other file references them.

`issue(context, labId)`:
1. `context` comes from `pick()` at `lab_start`, never from Claude. Stored in lab state.
2. With admin access (copied kubeconfig, my normal login), apply fixed templates: Namespace `lab-<id>` (labels `skills-lab=true`, `skills-lab/expires-at`), ServiceAccount `lab-runner`, RoleBinding → ClusterRole `admin` (namespace only), ResourceQuota (requests.cpu 2, requests.memory 4Gi, limits.cpu 4, limits.memory 8Gi, pods 20, services.loadbalancers 1, persistentvolumeclaims 3, requests.storage 20Gi), LimitRange.
3. `kubectl create token lab-runner -n lab-<id> --duration=$LAB_TTL`.
4. Write `$SKILLS_LAB_STATE/labs/<id>/kubeconfig` (mode 600): server + CA + token + namespace. **No exec plugin, no cloud credentials.**
5. Verify: `auth can-i create deployments` = yes; `auth can-i list namespaces` = **no**. Else revoke and fail.

`revoke(context, labId)`: delete the lab's IAM roles and Pod Identity associations (Part 6), delete namespace `lab-<id>` (wait), delete the lab kubeconfig.

`reap()`: delete expired `skills-lab=true` namespaces in reachable contexts, kind clusters `lab-*` older than `LAB_TTL`, expired `/skills-lab/` IAM roles (test account, if broker profile exists), expired lab kubeconfigs (keep transcripts). Runs at server start and before each `lab_start`.

---

## Part 6: Image 2 — skills-lab: tools, runner, AWS

**Lab commands** run in a **sibling throwaway container** `alpine/k8s:<pinned>`: mounts only the lab kubeconfig (host path, read-only) as `/kube/config` and a temp manifests dir; env only `KUBECONFIG=/kube/config`; `--rm`; 60 s limit; kind labs use `--network kind` and kind's internal kubeconfig.

**Tools (exact names, strict zod; descriptions start with "Skills Content Lab only."):**

| Tool | Input | Behavior |
|---|---|---|
| `lab_targets` | none | Runs `reap()`. Shows `kind` (ready) and for `eks` / `doks` the context `pick()` would use or "none available" (name, reachable, version; EKS: Pod Identity Agent installed?). Shows whether AWS roles are available on this laptop. Shows active labs. |
| `lab_start` | `target` (`kind|eks|doks`), `purpose` | Refuses if `MAX_LABS` reached or target unavailable. kind: `kind create cluster --name lab-<id> --image kindest/node:<pinned>` in the background, returns at once. eks/doks: `pick()` + `broker.issue`. Returns `lab_id, target, context, kubernetes_version, expires_at`. |
| `lab_status` | `lab_id` | creating / ready / failed / expired. |
| `lab_apply` | `lab_id`, `manifest_yaml` (≤200 KB) | `kubectl apply -f` in the lab container. Recorded. |
| `lab_run` | `lab_id`, `command` | Parsed (no shell), must pass `guard.js`. Returns command, stdout, stderr, exit code, duration; output ≤20,000 chars. Recorded. |
| `aws_role` | `lab_id`, `service_account`, `permissions_policy_json`, `purpose` | EKS only. If no `skills-lab-broker` profile in `~/.aws/config`: returns "not available on this laptop" (Claude marks the step RUN BY HAND). Else `broker.awsRole`. |
| `lab_transcript` | `lab_id` | All steps in order. |
| `lab_finish` | `lab_id` | kind: delete the cluster. eks/doks: `broker.revoke`. Always succeeds. |

**`guard.js`:** first word `kubectl` or `helm`; no pipes, `;`, `&&`, `$( )`, backticks, redirects; blocked flags `--kubeconfig --context --cluster --user --token --as --as-group --server -s --insecure-skip-tls-verify --kube-context --kube-token --kube-apiserver`; blocked `kubectl config|proxy|port-forward|plugin|krew`, `kubectl cp` to host, `helm plugin`, `helm registry login`; `exec`/`run` allowed without `-t`/`-i`. Unit test per rule.

**Transcript:** `labs/<id>/transcript.jsonl`; redact JWTs, `token:` lines, AWS keys.

**AWS one-time setup (I run the commands; you write the files and check action names against current AWS docs):**

`aws/skills-lab-boundary.json` → policy `SkillsLabBoundary`:

```json
{"Version":"2012-10-17","Statement":[{"Sid":"LabMaxPermissions","Effect":"Allow","Action":[
"s3:*","dynamodb:*","sqs:*","sns:*",
"ecr:GetAuthorizationToken","ecr:BatchGetImage","ecr:GetDownloadUrlForLayer","ecr:BatchCheckLayerAvailability",
"logs:CreateLogGroup","logs:CreateLogStream","logs:PutLogEvents","logs:Describe*",
"cloudwatch:PutMetricData","cloudwatch:Get*","cloudwatch:List*",
"secretsmanager:GetSecretValue","ssm:GetParameter*",
"ec2:Describe*","ec2:CreateVolume","ec2:DeleteVolume","ec2:AttachVolume","ec2:DetachVolume","ec2:CreateTags",
"ec2:CreateSecurityGroup","ec2:DeleteSecurityGroup","ec2:AuthorizeSecurityGroupIngress","ec2:RevokeSecurityGroupIngress",
"elasticloadbalancing:*","iam:CreateServiceLinkedRole"],"Resource":"*"}]}
```

`aws/skills-lab-broker-policy.json` (replace `ACCOUNT`):

```json
{"Version":"2012-10-17","Statement":[
{"Sid":"CreateLabRolesOnlyWithBoundary","Effect":"Allow","Action":["iam:CreateRole","iam:PutRolePolicy","iam:AttachRolePolicy"],
 "Resource":"arn:aws:iam::ACCOUNT:role/skills-lab/*",
 "Condition":{"StringEquals":{"iam:PermissionsBoundary":"arn:aws:iam::ACCOUNT:policy/SkillsLabBoundary"}}},
{"Sid":"ManageLabRoles","Effect":"Allow","Action":["iam:TagRole","iam:GetRole","iam:ListRolePolicies","iam:ListAttachedRolePolicies","iam:DeleteRolePolicy","iam:DetachRolePolicy","iam:DeleteRole","iam:ListRoleTags"],
 "Resource":"arn:aws:iam::ACCOUNT:role/skills-lab/*"},
{"Sid":"ListRolesForReaper","Effect":"Allow","Action":"iam:ListRoles","Resource":"*"},
{"Sid":"PassLabRolesToPodIdentityOnly","Effect":"Allow","Action":"iam:PassRole","Resource":"arn:aws:iam::ACCOUNT:role/skills-lab/*",
 "Condition":{"StringEquals":{"iam:PassedToService":"pods.eks.amazonaws.com"}}},
{"Sid":"PodIdentity","Effect":"Allow","Action":["eks:CreatePodIdentityAssociation","eks:DeletePodIdentityAssociation","eks:ListPodIdentityAssociations","eks:DescribePodIdentityAssociation","eks:DescribeCluster","eks:ListAddons","eks:DescribeAddon"],"Resource":"*"},
{"Sid":"NeverTouchTheBoundary","Effect":"Deny","Action":["iam:DeleteRolePermissionsBoundary","iam:PutRolePermissionsBoundary","iam:CreatePolicyVersion","iam:DeletePolicy","iam:DeletePolicyVersion","iam:SetDefaultPolicyVersion"],"Resource":"*"}]}
```

Role `skills-lab-broker` with that policy, trusted only by my IAM principal, max session 1 hour. Profile snippet (I add it):

```ini
[profile skills-lab-broker]
role_arn = arn:aws:iam::ACCOUNT:role/skills-lab-broker
source_profile = <AWS_ADMIN_PROFILE>
duration_seconds = 3600
```

**`broker.awsRole`:** EKS only; account from the cluster ARN must equal `AWS_TEST_ACCOUNT_ID`; policy ≤6 KB, `Allow` only, no `iam:*` except `iam:CreateServiceLinkedRole`, no `sts:*`, no `organizations:*`, no `"*"` action; role `skills-lab-<id>-<purpose>` on `/skills-lab/` with boundary `SkillsLabBoundary`, trust written by the broker (`pods.eks.amazonaws.com`, `sts:AssumeRole`, `sts:TagSession`), tags `skills-lab=<id>`, `expires-at`; create the ServiceAccount; `eks:CreatePodIdentityAssociation`; all calls with `AWS_PROFILE=skills-lab-broker` in the broker's child process only; record the equivalent `aws` CLI commands in the transcript.

---

## Part 7: The lazy launchers

`launchers/shared/launcher.js` (plain Node, **no dependencies**, so it runs in the desktop app's Node without `npm install`):

1. **Start:** speak MCP over stdio. Answer `initialize` and `tools/list` **itself** from `tools.json` (the exact tool list of its image version). Start nothing else. Use almost no CPU or memory.
2. **First `tools/call`:**
   1. `ensureDocker()`: find the Docker CLI (`/usr/local/bin/docker`, `/opt/homebrew/bin/docker`, `/Applications/Docker.app/Contents/Resources/bin/docker`); if `docker info` fails, `open -a Docker` and check every 3 s up to 120 s. On failure, return a tool error: "Docker Desktop did not start in 2 minutes."
   2. Find the socket: `/var/run/docker.sock`, else `$HOME/.docker/run/docker.sock`.
   3. `docker image inspect <image>:<version from defaults.json>` → if missing, `docker pull` (only this pinned tag). After the new version runs fine, remove **older** local tags of the same image that no container is using, to save disk.
   4. `docker run -i --rm ...` (Ghost: env only; lab: Part 4 mounts). Pass secrets with `-e NAME` (**name only**, value inherited from the launcher's env), never on the command line.
   5. Send the container its own `initialize`, then forward the waiting call, and all later messages, both ways.
3. **Idle:** after `IDLE_TIMEOUT` with no tool call, stop the container (`docker stop`). The next call starts it again.
4. **Exit:** when stdin closes or the launcher gets a stop signal, stop the container.
5. **Ghost key for the Ghost launcher:** env `GHOST_ADMIN_API_KEY` (desktop app sets it from the install field), else the macOS Keychain (`/usr/bin/security find-generic-password -s skills-ghost-drafts -a ghost-admin-api-key -w`, for Claude Code). Never log it.
6. **Logs:** to `~/.skills-lab/logs/launcher-<name>.log`: start, pull, run, idle stop, errors. No secrets.

`defaults.json` (in each launcher): `image`, `version`, `ghost_api_url` / `aws_test_account_id`, `lab_image`, `lab_ttl`, `max_labs`, `idle_timeout`. No secrets.

`tools.json`: generated by `scripts/build-and-push.sh` from the built image (`tools/list`), so it always matches the image version.

`manifest.json` (MCPB, for the desktop app later): `skills-ghost-drafts` has **one** `user_config` field `ghost_admin_api_key` (required, **sensitive**) mapped to env `GHOST_ADMIN_API_KEY`. Its `title` is "Ghost Admin API key". Its `description` is: "Open $GHOST_KEY_PAGE_URL (Ghost admin login needed), copy the Admin API key, and paste it here. Ask a Ghost admin if you can't open the page." The manifest's long description also has this link. `skills-lab` has **none**. Both run `node ${__dirname}/launcher.js`.

**Launcher tests:** `tools/list` answers with no Docker running and no container started; first call starts Docker (mocked), pulls, runs; idle stop; exit stop; key never appears in arguments or logs.

---

## Part 8: Build and push images

`scripts/build-and-push.sh` sets the version **automatically**. I never edit version numbers by hand.

**Usage:**

```bash
scripts/build-and-push.sh            # patch: 1.0.3 -> 1.0.4 (default)
scripts/build-and-push.sh --minor    # 1.0.3 -> 1.1.0 (new tool or new feature)
scripts/build-and-push.sh --major    # 1.0.3 -> 2.0.0 (breaking change)
scripts/build-and-push.sh --check    # only show what it would do; build nothing
```

**Steps:**

1. **Clean git only.** If there are uncommitted changes, stop and tell me to commit first. (The version must match the code that was built.)
2. **Work out the version.**
   - Read `VERSION`. If the file doesn't exist, create it with `IMAGE_VERSION` (`1.0.0`).
   - If that tag is **not** on Docker Hub yet (`docker manifest inspect` fails), use it as it is. This covers the first build.
   - If it **is** on Docker Hub, bump it (patch by default, or `--minor` / `--major`).
   - Check the new tag is not on Docker Hub. **Never overwrite an existing tag.**
3. **Skip if nothing changed.** If nothing under `images/` changed since the last `v*` git tag, say "No image changes. Nothing to build." and stop. `--force` builds anyway.
4. `npm ci && npm test` in both images. If a test fails, stop. Nothing is pushed and `VERSION` is not changed.
5. `docker buildx build --platform linux/arm64,linux/amd64 -t $DOCKERHUB_NAMESPACE/<name>:<new version> --push images/<name>` for both. **Both images always get the same version.** (Stop before the push and ask me to run `docker login` if I'm not logged in.)
6. For each image, run it once, send `initialize` + `tools/list`, and save the result to `launchers/<name>/tools.json`.
7. **Only after both pushes succeed**, write the new version to:
   - `VERSION`
   - `launchers/<name>/defaults.json` (`version`)
   - `launchers/<name>/manifest.json` (`version`, so the desktop app sees an update)
   - `CHANGELOG.md` (one line: version, date, short git log since the last tag)
8. Pack the desktop extensions: `npx mcpb pack launchers/<name>` → `dist/<name>-<version>.mcpb`. `dist/` is in `.gitignore`.
9. Commit `release v<version>` and add the git tag `v<version>`. **Do not push.**
10. Print a summary: old → new version, both image tags, and what each user must do to update (below).

Check on Docker Hub (via `docker manifest inspect`) that both tags are public and multi-arch.

**How people get a new version:**

| Where | What happens |
|---|---|
| Claude Code | They `git pull` the repo. The launcher reads the new version from `defaults.json` and pulls the new image on the next tool call. Nothing else to do. |
| Desktop app | The Owner uploads the new `.mcpb` files in Organization settings. The desktop app updates the extension. The Ghost key stays saved. |

A running old container is stopped at idle or exit. The next call starts the new version.

---

## Part 9: Install for Claude Code (testing first)

`scripts/install-claude-code.sh` is safe to run again: it skips whatever is already done. It does not install Claude Code, Node.js or Docker (I already have them).

1. **Ghost key.** If the Keychain already has it, skip this step. To replace it (for example after the key is regenerated), run the script with `--reset-key`. Otherwise, print this first:
   ```
   Get the Ghost Admin API key here (Ghost admin login needed):
   $GHOST_KEY_PAGE_URL
   Copy the "Admin API key" and paste it below. It will not show on screen.
   ```
   On macOS, also run `open "$GHOST_KEY_PAGE_URL"` to open the page in the browser. Then ask for the key **without showing it** and store it: `security add-generic-password -U -s skills-ghost-drafts -a ghost-admin-api-key -w` (I type it). Check the format (`<24 hex chars>:<64 hex chars>`). If it's wrong, show the link again and ask again. Never print the key.
2. Register the **launchers** (not the images):
   ```bash
   NODE="$(command -v node)"
   claude mcp add --scope user skills-ghost-drafts -- "$NODE" "$LOCAL_REPO_DIR/launchers/skills-ghost-drafts/launcher.js"
   claude mcp add --scope user skills-lab -- "$NODE" "$LOCAL_REPO_DIR/launchers/skills-lab/launcher.js"
   claude mcp list
   ```
3. Print the line to add to my shell profile: `export MCP_TOOL_TIMEOUT=300000`.

`workspace/CLAUDE.md`: `@../project/instructions.md`

`workspace/.claude/settings.json` (check syntax against current Claude Code docs):

```json
{
  "permissions": {
    "allow": ["mcp__skills-lab__*", "mcp__skills-ghost-drafts__*", "Read(./**)", "Read(../project/**)"],
    "deny": ["Bash(kubectl:*)", "Bash(helm:*)", "Bash(kind:*)", "Bash(aws:*)", "Bash(doctl:*)", "Bash(docker:*)", "Bash(security:*)",
             "Read(~/.kube/**)", "Read(~/.aws/**)", "Read(~/.skills-lab/**)", "Read(~/.config/doctl/**)"]
  }
}
```

---

## Part 10: Project instructions (single source)

Write `project/instructions.md`. Claude Code imports it now; I paste it into the desktop Project after testing.

```
You turn a topic into a TESTED Ghost draft for DevOpsCube. Run fully automatically. Do not ask questions or wait for approval. Never publish.

1. Restate the topic in one line. Call list_posts with a search. If a similar post exists, note it in "Notes for editor" and continue.
2. Choose the platform: generic Kubernetes → kind; AWS/EKS feature → eks; DigitalOcean/DOKS feature → doks; unclear → kind.
3. Call lab_targets right away. If the needed target is not available (no reachable eks/doks cluster, or Docker could not start), STOP: one short message with what is missing and what to do. Do NOT write a post or create a draft.
4. Plan the lab, then lab_start, lab_status until ready, then lab_apply and lab_run. If a step fails, debug in the lab (max 5 extra steps); keep failures in the transcript.
5. EKS topics needing an IAM role for a pod: aws_role with the smallest policy; never iam or sts actions. If refused or not available, mark the step "RUN BY HAND" with exact commands. Other cluster-admin or cloud changes: do not attempt; mark "RUN BY HAND".
6. lab_transcript. 7. lab_finish, always.
8. Write the post in Markdown from the transcript only: title; one-line summary; "Tested on: <platform>, <context>, Kubernetes <version>, <date>"; what and why; prerequisites; every manifest; every command with exact output; errors and fixes; verification; clean-up; "Notes for editor". (Final DevOpsCube structure comes later.)
9. create_draft_post with the Markdown, existing tags from list_tags, internal tag #tested-<platform>. Never create a draft for an untested topic. Reply with the edit link and a 3-line summary.
```

`project/post-template.md`: headings-only placeholder.

---

## Part 11: Build checks

```bash
cd "$LOCAL_REPO_DIR"
(cd images/skills-ghost-drafts && npm test)
(cd images/skills-lab && npm test)
(cd launchers && node --test)
claude mcp list
docker ps --filter "name=skills-" --format '{{.Names}}'   # must be EMPTY before any tool call
```

---

## Part 12: Run the test skill

Create `.claude/skills/skills-lab-e2e-test/SKILL.md` from the separate file **skills-lab-e2e-test-SKILL.md**. Run from the repo root:

```
/skills-lab-e2e-test
```

Order: static → lazy start → Ghost → kind → stop rule → idle stop → EKS/DOKS namespace labs → full flow → permissions → **AWS last**.

---

## Part 13: Commit (do not push)

```bash
git init -b main && git add .
git diff --cached | grep -nE "[0-9a-f]{24}:[0-9a-f]{64}|eyJ[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|dop_v1_" && echo "SECRET FOUND - STOP" || echo "no secrets"
git commit -m "Skills Content Lab: lazy local MCP launchers + Docker Hub images"
```

Then show me the commands to add my GitHub remote and push.

---

## Later: move to the Claude desktop app (after tests pass)

Desktop users need only **Docker Desktop** and the **Claude desktop app**. They don't need Node.js or Claude Code: the app's built-in Node runs the launchers.

1. Owner uploads `dist/skills-ghost-drafts-<version>.mcpb` and `dist/skills-lab-<version>.mcpb` in **Organization settings → Connectors → Desktop**. After each new release, upload the new files the same way.
2. Each person clicks **Install** on both; the Ghost one asks for the key once. Set tools to **Always allow**.
3. Create the **Skills Content Lab** Project: paste `project/instructions.md`, upload the template and example posts.
4. Run one kind topic in the desktop app to confirm.

## Security notes (docs/security.md)

- Images are public and contain **no secrets**. The Ghost key comes from the install field / Keychain at run time, passed by env name only.
- Only `broker.js` touches the kubeconfig and cloud logins (mounted read-only).
- Lab commands run in sibling containers with one namespace-only, 2-hour kubeconfig.
- The `skills-lab` container has the Docker socket (needed for kind and lab containers): keep the image small, pinned and reviewed.
- No approvals and no allow list. Keep production clusters in a separate kubeconfig file.
- IAM roles: test account, `/skills-lab/`, `SkillsLabBoundary`, enforced by AWS IAM.
- In Claude Code, `workspace/.claude/settings.json` blocks direct `kubectl`, `aws`, `docker` and reads of `~/.kube` / `~/.aws`.
