#!/bin/bash
# PreToolUse(Bash) 훅: .env/credentials/개인키 등 민감 파일을 Bash로 우회 열람하는 것을 막는다.
# 정규 경로(Read 도구)는 .claude/settings.json의 permissions.deny로 이미 차단되어 있고,
# 이 훅은 cat/type/head 등 Bash를 통한 우회 경로를 막는 2차 방어선이다.
# 완벽한 차단은 아니다 (동적으로 조합된 경로 등은 문자열 매칭으로 잡을 수 없음).

command=$(node -e "
try {
  const data = JSON.parse(require('fs').readFileSync(0, 'utf8'));
  process.stdout.write(data.tool_input && data.tool_input.command ? data.tool_input.command : '');
} catch {}
")

if [ -z "$command" ]; then
  exit 0
fi

pattern='(^|[^a-zA-Z0-9_.])\.env([^a-zA-Z0-9_]|$)|(^|[^a-zA-Z0-9_.])\.env\.[a-zA-Z0-9_.-]+|credentials(\.json)?([^a-zA-Z0-9_]|$)|\.pem([^a-zA-Z0-9_]|$)|\.key([^a-zA-Z0-9_]|$)|id_rsa|id_ed25519|secrets\.[a-zA-Z0-9_.-]+'

if echo "$command" | grep -qiE "$pattern"; then
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"민감 파일(.env/credentials/개인키 등)로 추정되는 대상에 접근하는 Bash 명령이 차단되었습니다. 정말 필요하다면 사용자가 직접 실행해주세요."}}'
fi
