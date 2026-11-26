# Install

## Claude Code (laptop, macOS)

Needs: Docker Desktop, Node.js, Claude Code.

1. `git clone` this repo (or `git pull` to update).
2. `scripts/install-claude-code.sh`
   - Asks for the Ghost Admin API key once (opens the Ghost integration page) and stores it in the Keychain
     (service `skills-ghost-drafts`, account `ghost-admin-api-key`). `--reset-key` replaces it.
   - Registers the two launchers with `claude mcp add --scope user`.
3. Add `export MCP_TOOL_TIMEOUT=300000` to `~/.zshrc`.
4. Work from `workspace/` (`cd workspace && claude`).

Updating: `git pull`. The launcher reads the new version from `defaults.json` and pulls the new image on the next tool call.

## Claude desktop app

Needs only Docker Desktop and the Claude desktop app (its built-in Node runs the launchers).

1. Owner uploads `dist/skills-ghost-drafts-<version>.mcpb` and `dist/skills-lab-<version>.mcpb` in
   Organization settings → Connectors → Desktop (again after each release).
2. Each person clicks Install on both. The Ghost one asks for the key once. Set tools to Always allow.
3. Create the "Skills Content Lab" Project: paste `project/instructions.md`, upload the template and example posts.

## AWS (optional, EKS IAM roles for pods)

One-time, by the account admin, in the test account `637423664276` only:

```bash
aws iam create-policy --policy-name SkillsLabBoundary --policy-document file://aws/skills-lab-boundary.json
# put your own IAM principal ARN (aws sts get-caller-identity) into aws/skills-lab-broker-trust.json first
aws iam create-role --role-name skills-lab-broker --max-session-duration 3600 \
  --assume-role-policy-document file://aws/skills-lab-broker-trust.json
aws iam put-role-policy --role-name skills-lab-broker --policy-name skills-lab-broker \
  --policy-document file://aws/skills-lab-broker-policy.json
```

Then add to `~/.aws/config`:

```ini
[profile skills-lab-broker]
role_arn = arn:aws:iam::637423664276:role/skills-lab-broker
source_profile = default
duration_seconds = 3600
```

The EKS cluster also needs the `eks-pod-identity-agent` add-on.
