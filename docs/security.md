# Security notes

- Images are public and contain **no secrets**. The Ghost key comes from the desktop install field or the
  macOS Keychain at run time and is passed to `docker run` by env **name** only (`-e GHOST_ADMIN_API_KEY`).
- The Ghost server can only browse/read posts, browse tags and add posts **as drafts**. There is no code for
  edit, publish, schedule, delete, members, newsletters, users, webhooks or settings (enforced by tests).
- Only `images/skills-lab/src/broker.js` touches the kubeconfig and cloud logins (mounted read-only; copied
  into the container's private temp dir so CLIs can write caches). A test fails if any other file does.
- Lab commands run in sibling `alpine/k8s` containers with one namespace-only kubeconfig (token valid for the
  lab TTL, 2 hours). Commands pass a guard: only `kubectl`/`helm`, no shell, no context/kubeconfig flags.
- The `skills-lab` container has the Docker socket (needed for kind and lab containers): keep the image small,
  pinned and reviewed.
- No approvals and no allow list inside the lab. Keep production clusters in a separate kubeconfig file.
- IAM roles: test account only, path `/skills-lab/`, permissions boundary `SkillsLabBoundary`, enforced by AWS IAM.
  Policies with `iam:*` (except `iam:CreateServiceLinkedRole`), `sts:*`, `organizations:*` or `"*"` are refused.
- In Claude Code, `workspace/.claude/settings.json` blocks direct `kubectl`, `helm`, `kind`, `aws`, `doctl`,
  `docker`, `security` and reads of `~/.kube`, `~/.aws`, `~/.skills-lab`, doctl config.
- Clusters are never created, resized or deleted by the lab. Labs only create `lab-<id>` namespaces
  (+ ServiceAccount, RoleBinding, quota), `lab-<id>` kind clusters, and `/skills-lab/` IAM roles.
