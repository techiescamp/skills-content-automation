# Troubleshooting

Logs: `~/.skills-lab/logs/launcher-skills-ghost-drafts.log`, `~/.skills-lab/logs/launcher-skills-lab.log`
(launcher events plus the container's own stderr lines; never secrets). Lab transcripts: `~/.skills-lab/labs/<id>/transcript.jsonl`.

| Symptom | Fix |
|---|---|
| "Docker Desktop did not start in 2 minutes." | Start Docker Desktop by hand, then retry. |
| "Ghost key missing. Get it here: ..." | `scripts/install-claude-code.sh --reset-key` (Claude Code) or re-enter it in the extension settings (desktop). |
| "No reachable EKS/DOKS cluster" | Create the cluster yourself and make sure `kubectl --context <ctx> get --raw /version` works. |
| EKS auth fails inside the lab container | `aws eks get-token` must work with your profile; SSO users run `aws sso login` first. |
| `aws_role` says "not available on this laptop" | Add the `skills-lab-broker` profile (docs/install.md). Until then the post marks IAM steps RUN BY HAND. |
| Tool calls time out | `export MCP_TOOL_TIMEOUT=300000` and restart Claude Code. |
| Need to see what is running | `docker ps --filter name=skills-` and `kind get clusters`. |
| Force a fresh container | `docker stop $(docker ps -q --filter name=skills-)`; the next tool call starts a new one. |
