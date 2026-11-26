# Skills Content Lab (local)

Turns a topic into a **tested Ghost draft**. Runs fully on your laptop: two small MCP launchers start
Docker containers only when a tool is first called, and stop them after 15 minutes idle.

| Piece | What it does |
|---|---|
| `devopscube/skills-ghost-drafts` | MCP server: list/read posts, list tags, create **drafts only** |
| `devopscube/skills-lab` | MCP server: throwaway kind clusters, or namespace-only labs on your EKS/DOKS cluster |
| `launchers/` | Tiny stdio launchers (no dependencies). Used by Claude Code now and packed as `.mcpb` for the desktop app. |

## Quick start (Claude Code)

```bash
scripts/install-claude-code.sh      # Ghost key into the Keychain once, registers both launchers
cd workspace && claude              # instructions: workspace/CLAUDE.md (project/instructions.md links to it)
```

Then ask: `Topic: Kubernetes readiness probe vs liveness probe`.

## Release

```bash
scripts/build-and-push.sh --check   # what would happen
scripts/build-and-push.sh           # test, build multi-arch, push, update launchers, pack .mcpb, commit + tag
```

Never edit version numbers by hand. See `docs/install.md`, `docs/security.md`, `docs/troubleshooting.md`.
