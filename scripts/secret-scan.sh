#!/usr/bin/env bash
# secret-scan — 공개 저장소에 개인 정보·비밀이 들어가지 않게 막는다.
# 기준(upstream 태그) 이후 '추가된 줄'과 새 파일 이름만 본다. 걸리면 1로 끝난다.
#   scripts/secret-scan.sh [기준 ref, 기본 v0.29.0] [대상 ref, 기본 HEAD]
set -u
BASE="${1:-v0.29.0}" HEAD_REF="${2:-HEAD}"
cd "$(git rev-parse --show-toplevel)" || exit 2
fail=0
added=$(git diff --unified=0 --no-color "$BASE" "$HEAD_REF" -- . ':(exclude)package-lock.json' | grep -E '^\+[^+]' || true)
check() { local name="$1" re="$2"; local hit; hit=$(printf '%s\n' "$added" | grep -nE -- "$re" | grep -vE 'secret-scan:allow' | head -5); [ -n "$hit" ] && { echo "✗ $name"; printf '%s\n' "$hit" | cut -c1-160; fail=1; }; }
check "Anthropic/OpenAI 키"      'sk-(ant-)?[A-Za-z0-9_-]{20,}'
check "GitHub 토큰"              '(ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}'
check "Slack 토큰"               'xox[abpors]-[A-Za-z0-9-]{10,}'
check "Google API 키"            'AIza[0-9A-Za-z_-]{30,}'
check "Telegram 봇 토큰"         '[0-9]{8,10}:[A-Za-z0-9_-]{35}'
check "개인 키"                  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
check "실제 이메일 주소"         '[A-Za-z0-9._%+-]+@(aifactory\.page|gmail\.com|naver\.com|kakao\.com|daum\.net)'
check "전화번호"                 '01[016789][- ]?[0-9]{3,4}[- ]?[0-9]{4}'
check "내부 주소"                '(20\.(214|196)\.[0-9]+\.[0-9]+|52\.231\.[0-9]+\.[0-9]+|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+)'
check "개인 홈 경로"             '/Users/(m1_4|tykimos|maxer|tidam|assi|macmini3)\b'
check "긴 비밀 값 대입"          '(api[_-]?key|secret|token|password|passwd)["'"'"' ]*[:=] *["'"'"'][A-Za-z0-9/+_=-]{24,}["'"'"']'
newfiles=$(git diff --name-only --diff-filter=A "$BASE" "$HEAD_REF")
bad=$(printf '%s\n' "$newfiles" | grep -E '(^|/)(\.env(\..*)?|.*\.pem|.*\.key|id_(rsa|ed25519)|credentials\.json|token\.json|secrets?\.json|.*\.sqlite3?|.*\.db|.*\.jsonl)$' || true)
[ -n "$bad" ] && { echo "✗ 올리면 안 되는 파일"; echo "$bad"; fail=1; }
big=$(git diff --name-only --diff-filter=AM "$BASE" "$HEAD_REF" | while read -r f; do [ -f "$f" ] && [ "$(wc -c <"$f")" -gt 2000000 ] && echo "$f"; done)
[ -n "$big" ] && { echo "✗ 2MB 넘는 파일(데이터일 수 있음)"; echo "$big"; fail=1; }
[ $fail = 0 ] && echo "✓ secret-scan 통과 ($BASE..$HEAD_REF)"
exit $fail
