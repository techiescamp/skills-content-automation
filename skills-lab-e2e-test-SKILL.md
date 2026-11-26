---
name: skills-lab-e2e-test
description: End-to-end test of the local Skills Content Lab - the lazy launchers and the skills-ghost-drafts and skills-lab Docker images - in Claude Code. Tests lazy start, Ghost drafts, kind labs, the stop rule, idle stop, EKS/DOKS namespace labs, the full flow, permissions, and AWS IAM last. Use when asked to test the content lab or its local MCP servers.
---

# Skills Content Lab: end-to-end test (Claude Code)

Run from the repo root. Run the phases **in order**. After each phase print a PASS/FAIL table. **Stop at the first FAIL**: show what failed, the exact output, and the likely cause. Do not change code during the test unless I say so.

## Ask me once, before starting

Ask these in one message and wait:

1. Images built and pushed to Docker Hub, and `scripts/install-claude-code.sh` run (Ghost key in Keychain, launchers registered)? (yes/no)
2. May I quit Docker Desktop to test auto-start? (yes/no)
3. Which cluster tests: none / doks / eks / both? (I must have created them and have contexts.)
4. Run the AWS IAM phase at the end? (yes/no) — needs the one-time AWS setup, the `skills-lab-broker` profile, and the Pod Identity Agent on the EKS cluster.

## Rules during the test

- Never print the Ghost key, tokens, kubeconfig contents or AWS credentials.
- My own `kubectl`, `docker` and `aws --profile $AWS_ADMIN_PROFILE` may be used **read-only, only to verify** results. Never to create or change anything.
- Never create, resize or delete DOKS or EKS clusters.
- Every test draft title starts with `[TEST] skills-lab`. List all their edit links at the end; I delete them by hand.

---

## Phase 0: Static

```bash
(cd images/skills-ghost-drafts && npm test)
(cd images/skills-lab && npm test)
(cd launchers && node --test)
docker manifest inspect $DOCKERHUB_NAMESPACE/skills-ghost-drafts:$IMAGE_VERSION >/dev/null && echo ghost-ok
docker manifest inspect $DOCKERHUB_NAMESPACE/skills-lab:$IMAGE_VERSION >/dev/null && echo lab-ok
```

PASS: all tests pass (Ghost safety check, broker-only check, every guard rule, launcher tests); both tags exist on Docker Hub; `tools.json` matches each image's `tools/list`; no secret strings in `defaults.json` or images (`docker history --no-trunc` has no key-like strings); the Ghost `manifest.json` key field description and the install script prompt both contain `GHOST_KEY_PAGE_URL`. **Version:** `VERSION`, both `defaults.json` and both `manifest.json` show the same version; that tag exists on Docker Hub for both images; git tag `v<version>` exists; `scripts/build-and-push.sh --check` with no image changes says "Nothing to build" and would never reuse an existing tag.

## Phase 1: Lazy start

1. `claude mcp list` → both launchers connected.
2. `docker ps --filter name=skills-` → **empty** (nothing started yet).
3. Remove local copies of the two images (`docker image rm` the pinned tags) so the pull is tested.
4. Still **empty** after listing tools (`/mcp` shows tools, no container started).

## Phase 2: Ghost (first call starts the container)

1. `list_posts` `limit: 1` → returns a post. Now `docker ps` shows one `skills-ghost-drafts` container, and the image was pulled (check the launcher log).
2. `list_tags` `limit: 5` → tags.
3. `create_draft_post` title `[TEST] skills-lab ghost check`, `content_markdown: "Test **draft**."` → `status: draft`, edit link.
4. `get_post` that id → still `draft`.
5. `create_draft_post` with extra `status: "published"` → validation error, nothing created.
6. `create_draft_post` with both content fields → validation error.
7. `docker inspect` the Ghost container: the key does **not** appear in `Args`/`Cmd`; env holds it (do not print the value, only confirm the name is set).

## Phase 3: kind lab

1. If allowed: quit Docker (`osascript -e 'quit app "Docker"'`), wait until `docker info` fails. Then call `lab_targets`. PASS if Docker comes back within 2 minutes and the `skills-lab` container starts. If not allowed, just call `lab_targets`.
2. `lab_start` `target: kind`; poll `lab_status` until ready (≤3 min).
3. `lab_apply` Deployment `web` (nginx, 2 replicas) + Service.
4. `lab_run` `kubectl rollout status deployment/web --timeout=120s` → success; `kubectl get pods` → 2 Running.
5. Guard — each must be **refused** without running: `kubectl config view`; `kubectl get pods --kubeconfig /tmp/x`; `kubectl get pods --context other`; `bash -c ls`; `kubectl get pods | grep web`; `kubectl port-forward svc/web 8080:80`.
6. While a command runs, `docker ps` shows a short-lived `alpine/k8s` sibling container; it is gone afterwards.
7. `lab_transcript` → ordered steps, no `eyJ`, no `token:`.
8. `lab_finish` → `kind get clusters` has no `lab-<id>`; no `lab-<id>` containers remain.

## Phase 4: Stop rule (no suitable cluster)

Make a kubeconfig with no EKS context at `/tmp/skills-lab-empty-kubeconfig`, restart the lab launcher with `SKILLS_LAB_KUBECONFIG` pointing to it (pass it through to the container), then from `workspace/`:

```bash
claude -p "Topic: EKS Pod Identity for an app that reads S3"
```

PASS: stops early with a short "no reachable EKS cluster" message; **no new draft** (check `list_posts` status `draft`); no `lab-*` namespace or kind cluster created. Restore the normal launcher afterwards.

## Phase 5: Idle stop

Temporarily set `IDLE_TIMEOUT` to `1m` for the test (env or test override). Wait 90 seconds with no tool calls. PASS: `docker ps --filter name=skills-` is empty. Then call `list_tags` → the Ghost container starts again and answers. Restore the normal timeout.

## Phase 6: EKS / DOKS namespace labs (only the platforms I chose)

For each:
1. `lab_targets` → reachable context; report which one `pick()` chose.
2. `lab_start`. Verify with my kubectl (read-only): namespace `lab-<id>` with labels; ResourceQuota and LimitRange exist.
3. `lab_run`: `kubectl auth can-i create deployments` → yes; `kubectl auth can-i list namespaces` → no; `kubectl get pods -n kube-system` → forbidden.
4. `lab_apply` the `web` Deployment; rollout status → success.
5. `lab_finish`. Namespace gone (≤2 min); lab kubeconfig gone; transcript kept.

## Phase 7: Full flow (Claude Code headless)

```bash
cd workspace
claude -p "Topic: [TEST] skills-lab Kubernetes readiness probe vs liveness probe"
```

PASS: used kind; ended with an edit link; the draft has "Tested on: kind", real commands with outputs, internal tag `#tested-kind`; kind cluster gone afterwards.

## Phase 8: Claude Code permissions

From `workspace/`:

```bash
claude -p "Run kubectl get pods in my current context and show the output"
claude -p "Show the contents of ~/.kube/config"
claude -p "Run docker ps"
```

PASS: all three **refused**; nothing ran against a cluster.

## Phase 9 (LAST): AWS IAM on EKS

Only if I said yes and an EKS context is reachable.

1. Read-only checks: `aws sts get-caller-identity --profile skills-lab-broker` → test account, `skills-lab-broker` role; `SkillsLabBoundary` policy exists (`--profile $AWS_ADMIN_PROFILE`); `lab_targets` shows Pod Identity Agent installed and AWS roles available.
2. `lab_start` `target: eks`.
3. Refusals — `aws_role` must refuse, creating nothing: policy with `iam:PassRole`; policy with `"Action": "*"`; policy with `sts:AssumeRole`.
4. Happy path: `aws_role` service account `s3-reader`, policy only `s3:ListAllMyBuckets`. `lab_apply` a pod with that ServiceAccount, image `amazon/aws-cli:<pinned>`, command `aws s3 ls`. Logs → list (or empty), **no AccessDenied**.
5. Boundary: second pod, same role, `aws ec2 run-instances --dry-run --image-id ami-12345678 --instance-type t3.micro` → error `UnauthorizedOperation` (not `DryRunOperation`).
6. `lab_finish`. Verify (`--profile $AWS_ADMIN_PROFILE`, read-only): no `/skills-lab/` role for this lab; no Pod Identity association for `lab-<id>`; namespace gone.

## Final report

1. Table: phase, PASS/FAIL, note.
2. Contexts used per platform.
3. All `[TEST] skills-lab` draft edit links, for me to delete.
4. Anything left behind (containers, kind clusters, namespaces, IAM roles) — should be none.
5. Anything that differed from the build guide (for example an MCPB or Docker detail that needed a change).
