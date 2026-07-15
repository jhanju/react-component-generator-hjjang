# AGENTS.md

## Operational Commands

- 패키지 매니저는 `bun`으로 고정한다. `bun.lock`이 존재하므로 npm/yarn/pnpm을 사용하지 않는다.
- `bun install` — 의존성 설치
- `bun run dev` — API 서버(3002) + Vite(5173) 동시 실행 (concurrently)
- `bun run server` — 백엔드만 실행 (`bun --watch run server/index.ts`)
- `bun run build` — `tsc -b && vite build`
- `bun run test` / `bun run test:watch` — vitest (jsdom 환경)
- `bun run lint` — eslint

## Golden Rules

- API 키는 서버(`server/index.ts`)에서만 `process.env`로 읽는다. 클라이언트 번들에 키를 노출하지 않는다. 사용자가 UI에서 직접 입력한 키는 요청 바디로 전달되며, 서버가 `.env` 값보다 우선한다 (`resolveApiKey`).
- 프론트엔드는 `/api/*`를 호출하고, Vite dev 서버가 `vite.config.ts`의 proxy 설정으로 `localhost:3002`로 전달한다. 두 프로세스가 별도로 떠 있다는 전제를 깨지 않는다.
- AI가 생성하는 컴포넌트 코드는 `server/index.ts`의 `SYSTEM_PROMPT`가 정의한 계약을 따른다: import 금지, TypeScript 문법 금지, 인라인 스타일만, 끝에 `render(<X />)` 호출 필수. 이 계약은 `server/generator.ts`(`stripCodeFences`, `ensureRenderCall`)와 `src/components/LivePreview.tsx`(`react-live`의 `noInline` 모드)가 서로 맞물려 있으므로, 한쪽을 바꾸면 다른 쪽도 확인한다.
- Provider는 `anthropic`/`google` 두 종류이며 각각 별도 API 호출 함수(`callAnthropic`/`callGoogle`)와 모델 폴백 체인(`server/fallback.ts`)을 가진다. 세 번째 provider를 추가할 때는 이 패턴을 따른다.
- 순수 로직(`generator.ts`, `fallback.ts`)과 부수효과가 있는 서버 코드(`index.ts`)를 분리한 이유는 테스트 용이성 때문이다. 새 로직을 추가할 때 가능하면 순수 함수로 분리해 테스트 가능하게 유지한다.
- **`.env`, credentials, 개인키(`*.pem`, `*.key`, `id_rsa`, `id_ed25519` 등) 파일은 어떤 방식으로도 읽거나 내용을 출력하지 않는다.** `.claude/settings.json`의 `permissions.deny`가 `Read`/`Grep` 도구를, `.claude/hooks/deny-sensitive-file-access.sh`(PreToolUse Bash 훅)가 `cat`/`type`/`head` 등 Bash 우회를 막는다. 이 두 겹의 차단은 완벽하지 않다(동적으로 조합된 경로는 문자열 매칭으로 못 잡는다) — 즉 이 기술적 장치가 있다는 이유로 안심하지 말고, 에이전트 스스로도 이 파일들을 열람·인용·요약하려 시도하지 않는다. API 키 등 값이 필요하면 사용자에게 직접 입력을 요청한다.

## Project Context

프롬프트를 입력하면 AI(Claude 또는 Gemini)가 React 컴포넌트를 즉시 생성하고, `react-live`로 실시간 미리보기와 코드를 함께 보여주는 도구.

**Tech Stack**: React 19, TypeScript, Vite, Bun(백엔드 런타임), react-live, Vitest, ESLint

## Standards & References

- 커밋 컨벤션과 절차는 `.claude/skills/commit/SKILL.md`를 따른다 (한국어, `type: 요약` 형식, 사용자 승인 후 커밋).
- Git: 새 커밋 생성을 기본으로 하고, `--amend`/`--no-verify`는 사용자가 명시적으로 요청한 경우에만 사용한다.
- 응답/에러 메시지, UI 텍스트는 한국어로 작성한다 (기존 코드베이스 전반의 관례).
- 규칙과 실제 코드가 어긋난 것을 발견하면, 조용히 무시하지 말고 이 문서의 업데이트를 제안한다.

## Context Map

- **[백엔드 API 프록시 서버 (Bun) 수정](./server/AGENTS.md)** — `server/` 하위 파일을 다루거나 새 provider/엔드포인트를 추가할 때.
- **[React 프론트엔드 (컴포넌트/훅) 수정](./src/AGENTS.md)** — `src/` 하위 컴포넌트, 훅, 상태 로직을 다룰 때.
