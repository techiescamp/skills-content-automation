#!/usr/bin/env bash
# Build, test, push both images with ONE automatically chosen version; update launchers; pack .mcpb; commit + tag (no push).
#   scripts/build-and-push.sh            # patch bump (default)
#   scripts/build-and-push.sh --minor    # new tool / feature
#   scripts/build-and-push.sh --major    # breaking change
#   scripts/build-and-push.sh --check    # only show what it would do
#   scripts/build-and-push.sh --force    # build even if nothing under images/ changed
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
NS="devopscube"
IMAGES=(skills-ghost-drafts skills-lab)
START_VERSION="1.0.0"
PLATFORMS="linux/arm64,linux/amd64"
BUILDER="skills-lab-builder"
MCPB="@anthropic-ai/mcpb@2.1.2"

BUMP=patch; CHECK=0; FORCE=0
for a in "$@"; do
  case "$a" in
    --minor) BUMP=minor ;; --major) BUMP=major ;; --patch) BUMP=patch ;;
    --check) CHECK=1 ;; --force) FORCE=1 ;;
    *) echo "Unknown option: $a"; exit 2 ;;
  esac
done

say() { printf '==> %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
on_hub() { docker manifest inspect "$NS/$1:$2" >/dev/null 2>&1; }
bump() {
  local IFS=.; read -r ma mi pa <<<"$1"
  case "$BUMP" in major) echo "$((ma+1)).0.0" ;; minor) echo "$ma.$((mi+1)).0" ;; *) echo "$ma.$mi.$((pa+1))" ;; esac
}
set_json_version() { node -e '
  const fs=require("fs"); const [f,v]=process.argv.slice(1);
  const j=JSON.parse(fs.readFileSync(f,"utf8")); j.version=v; fs.writeFileSync(f, JSON.stringify(j,null,2)+"\n");' "$1" "$2"; }

docker info >/dev/null 2>&1 || die "Docker is not running. Start Docker Desktop and try again."

# 1. Clean git only.
DIRTY="$(git status --porcelain)"
if [[ -n "$DIRTY" ]]; then
  [[ $CHECK == 1 ]] && say "WARNING: uncommitted changes (a real build would stop here)." || die "Uncommitted changes. Commit first, so the version matches the code that is built."
fi

# 2. Work out the version.
if [[ ! -f VERSION ]]; then
  [[ $CHECK == 1 ]] && CUR="$START_VERSION" || { echo "$START_VERSION" > VERSION; CUR="$START_VERSION"; }
else
  CUR="$(tr -d '[:space:]' < VERSION)"
fi
[[ "$CUR" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "VERSION '$CUR' is not x.y.z"
CUR_ON_HUB=0
for img in "${IMAGES[@]}"; do on_hub "$img" "$CUR" && CUR_ON_HUB=1; done
if [[ $CUR_ON_HUB == 0 ]]; then NEW="$CUR"; else NEW="$(bump "$CUR")"; fi
for img in "${IMAGES[@]}"; do
  on_hub "$img" "$NEW" && die "$NS/$img:$NEW already exists on Docker Hub. Never overwriting a tag. Fix VERSION."
done
say "Version: $CUR (on Docker Hub: $([[ $CUR_ON_HUB == 1 ]] && echo yes || echo no)) -> $NEW"

# 3. Skip if nothing changed under images/ since the last v* tag.
LAST_TAG="$(git describe --tags --match 'v*' --abbrev=0 2>/dev/null || true)"
if [[ -n "$LAST_TAG" && $FORCE == 0 ]] && git diff --quiet "$LAST_TAG" HEAD -- images/; then
  say "No image changes since $LAST_TAG. Nothing to build."
  exit 0
fi
say "Image changes since ${LAST_TAG:-the start}: yes"

if [[ $CHECK == 1 ]]; then
  say "--check: would test, build and push: $(printf "$NS/%s:$NEW " "${IMAGES[@]}")"
  say "--check: nothing built."
  exit 0
fi

# 4. Tests.
for img in "${IMAGES[@]}"; do
  say "npm ci && npm test: $img"
  (cd "images/$img" && npm ci --silent && npm test) || die "Tests failed in $img. Nothing pushed, VERSION unchanged."
done
(cd launchers && node --test) || die "Launcher tests failed. Nothing pushed."

# 5. Build + push (multi-arch). Stop if not logged in to Docker Hub.
if ! node -e 'const c=require(process.env.HOME+"/.docker/config.json");process.exit(Object.keys(c.auths||{}).some(k=>k.includes("index.docker.io"))?0:1)' 2>/dev/null; then
  die "Not logged in to Docker Hub. Run: docker login   (then run this script again)"
fi
docker buildx inspect "$BUILDER" >/dev/null 2>&1 || docker buildx create --name "$BUILDER" --driver docker-container >/dev/null
for img in "${IMAGES[@]}"; do
  say "build + push $NS/$img:$NEW ($PLATFORMS)"
  docker buildx build --builder "$BUILDER" --platform "$PLATFORMS" \
    --build-arg IMAGE_VERSION="$NEW" -t "$NS/$img:$NEW" --push "images/$img" \
    || die "Build/push failed for $img. VERSION unchanged."
done

# Check both tags on Docker Hub are public and multi-arch (anonymous manifest read).
for img in "${IMAGES[@]}"; do
  ARCHS="$(DOCKER_CONFIG="$(mktemp -d)" docker manifest inspect "$NS/$img:$NEW" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const m=JSON.parse(s);console.log((m.manifests||[]).map(x=>x.platform&&x.platform.architecture).filter(a=>a&&a!=="unknown").sort().join(","))})')"
  [[ "$ARCHS" == *amd64* && "$ARCHS" == *arm64* ]] || die "$NS/$img:$NEW is not public multi-arch (got: '$ARCHS')"
  say "$NS/$img:$NEW public, arch: $ARCHS"
done

# 6. tools.json from the built image.
for img in "${IMAGES[@]}"; do
  docker pull -q "$NS/$img:$NEW" >/dev/null
  node scripts/tools-list.mjs "launchers/$img/tools.json" -- docker run --rm -i "$NS/$img:$NEW"
done

# 7. Only now write the new version everywhere.
echo "$NEW" > VERSION
for img in "${IMAGES[@]}"; do
  set_json_version "launchers/$img/defaults.json" "$NEW"
  set_json_version "launchers/$img/manifest.json" "$NEW"
done
LOG="$(git log --oneline ${LAST_TAG:+$LAST_TAG..HEAD} | head -20 | sed 's/^[0-9a-f]* //' | paste -sd ';' - | sed 's/;/; /g')"
echo "- $NEW ($(date +%Y-%m-%d)): ${LOG:-initial release}" >> CHANGELOG.md

# 8. Pack the desktop extensions (shared launcher bundled as shared-launcher.js).
rm -rf dist/stage && mkdir -p dist/stage
for img in "${IMAGES[@]}"; do
  st="dist/stage/$img"; mkdir -p "$st"
  cp "launchers/$img/"{manifest.json,launcher.js,tools.json,defaults.json} "$st/"
  cp launchers/shared/launcher.js "$st/shared-launcher.js"
  npx -y "$MCPB" validate "$st/manifest.json"
  npx -y "$MCPB" pack "$st" "dist/$img-$NEW.mcpb"
done
rm -rf dist/stage

# 9. Commit + tag (no push).
git add VERSION CHANGELOG.md launchers/
git commit -q -m "release v$NEW"
git tag "v$NEW"

# 10. Summary.
cat <<EOF

Release v$NEW done (committed and tagged locally; NOT pushed).
  Version:  $CUR -> $NEW
  Images:   $NS/skills-ghost-drafts:$NEW
            $NS/skills-lab:$NEW
  Desktop:  dist/skills-ghost-drafts-$NEW.mcpb
            dist/skills-lab-$NEW.mcpb

How people update:
  Claude Code: git pull. The launcher pulls the new image on the next tool call.
  Desktop app: the Owner uploads the two new .mcpb files in Organization settings -> Connectors -> Desktop.
               The Ghost key stays saved.
EOF
