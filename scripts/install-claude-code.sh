#!/usr/bin/env bash
# Install the Skills Content Lab for Claude Code. Safe to run again (skips what is done).
#   scripts/install-claude-code.sh               # first install
#   scripts/install-claude-code.sh --reset-key   # replace the Ghost Admin API key
set -euo pipefail

LOCAL_REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GHOST_KEY_PAGE_URL="https://devopscube-skills-platform.ghost.io/ghost/#/settings/integrations/6b0437aee3474200011a6507"
SVC="skills-ghost-drafts"; ACCT="ghost-admin-api-key"

RESET=0
[[ "${1:-}" == "--reset-key" ]] && RESET=1

command -v claude >/dev/null || { echo "Claude Code (claude) not found on PATH."; exit 1; }
command -v node >/dev/null || { echo "Node.js not found on PATH."; exit 1; }

# 1. Ghost key in the macOS Keychain (never printed, never on a command line).
key_ok() {
  # Reads the key into a variable only to check its format. Never printed.
  local k
  k="$(security find-generic-password -s "$SVC" -a "$ACCT" -w 2>/dev/null || true)"
  [[ "$k" =~ ^[0-9a-f]{24}:[0-9a-f]{64}$ ]]
}
if security find-generic-password -s "$SVC" -a "$ACCT" >/dev/null 2>&1 && [[ $RESET == 0 ]]; then
  echo "Ghost key: already in the Keychain (skipped). Use --reset-key to replace it."
else
  cat <<EOF
Get the Ghost Admin API key here (Ghost admin login needed):
$GHOST_KEY_PAGE_URL
Copy the "Admin API key" and paste it below. It will not show on screen.
EOF
  open "$GHOST_KEY_PAGE_URL" 2>/dev/null || true
  while true; do
    echo "(macOS asks twice: paste the key, press Enter, paste again, press Enter.)"
    # `security` prompts for the value itself, hidden; the key never appears in argv.
    security add-generic-password -U -s "$SVC" -a "$ACCT" -w
    if key_ok; then echo "Ghost key: saved in the Keychain."; break; fi
    echo "That doesn't look like a Ghost Admin API key (<24 hex chars>:<64 hex chars>)."
    echo "Get it here: $GHOST_KEY_PAGE_URL"
  done
fi

# 2. Register the launchers (not the images).
NODE="$(command -v node)"
for n in skills-ghost-drafts skills-lab; do
  if claude mcp get "$n" >/dev/null 2>&1; then
    echo "MCP server $n: already registered (skipped)."
  else
    claude mcp add --scope user "$n" -- "$NODE" "$LOCAL_REPO_DIR/launchers/$n/launcher.js"
  fi
done
claude mcp list

# 3. Tool timeout (labs can take minutes).
cat <<'EOF'

Add this line to your shell profile (~/.zshrc), then open a new terminal:
  export MCP_TOOL_TIMEOUT=300000
EOF
