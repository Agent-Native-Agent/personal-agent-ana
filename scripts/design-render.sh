#!/usr/bin/env bash
# Design 탭의 구조 그림을 다시 만든다: docs/personal-agent/design/diagrams.js → <이름>.svg, <이름>.dark.svg
# 그리는 키트는 ANA Skills 의 diagram-svg (https://github.com/Agent-Native-Agent/skills/tree/main/diagram-svg).
# 이 저장소에는 키트를 넣지 않고, 정해 둔 커밋을 캐시 폴더에 받아 쓴다.
# 필요: node 18+, git, Chrome(CHROME=/path/to/chrome) 또는 playwright 의 chromium.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKILLS_REPO="https://github.com/Agent-Native-Agent/skills.git"
SKILLS_REV="${DIAGRAM_SKILL_REV:-32387a34b82face873595734b666521d5dc86762}"
CACHE="${DIAGRAM_SKILL_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/ana/diagram-svg}"
# 다른 그림에도 쓴다: scripts/design-render.sh <diagrams.js> <출력 폴더>
SRC="${1:-$ROOT/docs/personal-agent/design/diagrams.js}"
OUT="${2:-$ROOT/docs/personal-agent/design}"
SRC="$(cd "$(dirname "$SRC")" && pwd)/$(basename "$SRC")"; mkdir -p "$OUT"

if [ ! -d "$CACHE/repo/.git" ]; then mkdir -p "$CACHE"; git clone -q "$SKILLS_REPO" "$CACHE/repo"; fi
git -C "$CACHE/repo" fetch -q origin && git -C "$CACHE/repo" checkout -q "$SKILLS_REV"
if [ ! -d "$CACHE/node_modules/playwright-core" ]; then (cd "$CACHE" && npm i --silent --no-save --prefix "$CACHE" playwright-core); fi
if [ -z "${CHROME:-}" ]; then
  for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" /usr/bin/google-chrome /usr/bin/chromium /usr/bin/chromium-browser; do [ -x "$c" ] && export CHROME="$c" && break; done
fi
KIT="$CACHE/repo/diagram-svg"
export NODE_PATH="$CACHE/node_modules" DIAGRAM_KIT="$KIT/assets/diagram-kit.js"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
node "$KIT/scripts/render.cjs" "$SRC" "$TMP/light" --no-png
node "$KIT/scripts/render.cjs" "$SRC" "$TMP/dark" --no-png --dark
# 검사에서 오류가 있으면 그림을 바꾸지 않는다
node -e 'for (const d of ["light","dark"]) { const c = require(process.argv[1] + "/" + d + "/check.json"); const bad = JSON.stringify(c).match(/"level":"error"/g); if (bad) { console.error(d + ": 배치 오류 " + bad.length + "건 — check.json 을 보세요"); process.exit(1); } }' "$TMP"
for f in "$TMP"/light/*.svg; do n="$(basename "$f" .svg)"; cp "$f" "$OUT/$n.svg"; cp "$TMP/dark/$n.svg" "$OUT/$n.dark.svg"; done
ls "$OUT"/*.svg
