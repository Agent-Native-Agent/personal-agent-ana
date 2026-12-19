#!/usr/bin/env bash
# Rebuild demo.mp4 and demo.en.mp4 with skills/submission-kit.
# Needs: AZURE_RESOURCE, AZURE_API_KEY (speech and chat), AZURE_DEPLOYMENT (chat model), DEMO_DATA_DIR (see demo-server.cjs),
#        Chrome, ffmpeg, python3 with Pillow. LANGS="ko" builds one language. Work files go to local/video-work (not committed).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; SUB="$HERE/../.."; ROOT="$SUB/../.."; KIT="$ROOT/skills/submission-kit/scripts"
export VIDEO_WORK="${VIDEO_WORK:-$ROOT/local/video-work}"; mkdir -p "$VIDEO_WORK"
for L in ${LANGS:-ko en}; do
  node "$KIT/tts.cjs" "$HERE/narration.json" "$L" "$VIDEO_WORK/tts"
  VDELAY="${VDELAY:-150}" node "$HERE/demo-server.cjs"
  VL=$L node "$KIT/cdp.cjs" "$HERE/scene.cjs" || true
  kill "$(cat "$VIDEO_WORK/server.pid")" 2>/dev/null || true; sleep 2
  python3 "$KIT/compose.py" "$VIDEO_WORK/$L"
  OUT="$SUB/demo.mp4"; [ "$L" = en ] && OUT="$SUB/demo.en.mp4"
  node "$KIT/mux.cjs" "$VIDEO_WORK/$L" "$VIDEO_WORK/tts" "$L" "$OUT" "$VIDEO_WORK/demo-hq.$L.mp4"
  node "$KIT/check.cjs" "$OUT"
done
