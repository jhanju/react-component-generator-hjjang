// PostToolUse(Write|Edit) 훅: .ts/.tsx 파일을 생성·수정할 때 TDD 규칙(.claude/rules/tdd.md) 준수 여부를 상기시킨다.
// 테스트 파일 자체(.test.ts(x))와 타입 선언 파일(.d.ts)은 이미 RED 단계이거나 TDD 대상이 아니므로 제외한다.
const fs = require('fs');

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const filePath =
  (input.tool_input && input.tool_input.file_path) ||
  (input.tool_response && input.tool_response.filePath) ||
  '';

if (!filePath) process.exit(0);
if (/\.d\.ts$/.test(filePath)) process.exit(0);
if (/\.test\.tsx?$/.test(filePath)) process.exit(0);
if (!/\.tsx?$/.test(filePath)) process.exit(0);

const reminder = [
  `TDD 리마인더 (${filePath}):`,
  '- 이 변경 전에 실패하는 테스트(RED)를 먼저 작성하고 실행해서 실패를 확인했는가?',
  '- 실패 이유가 문법 오류가 아니라 "기능 미구현"이었는가?',
  '- 지금 작성한 코드가 그 테스트를 통과시키는 최소한의 코드(GREEN)인가?',
  '- 타입 정의/설정 파일처럼 TDD 예외 대상이라면 이 리마인더는 무시해도 된다.',
  '자세한 기준: .claude/rules/tdd.md',
].join('\n');

console.log(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: reminder,
    },
  })
);
