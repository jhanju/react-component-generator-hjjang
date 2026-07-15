# src/AGENTS.md

## Module Context

Vite + React 19 프론트엔드. `/api/*`를 통해 백엔드(`server/`)와 통신하고, AI가 생성한 컴포넌트 코드를 `react-live`로 실시간 렌더링한다.

## Tech Stack & Constraints

- `LivePreview.tsx`는 `react-live`의 `LiveProvider`를 `noInline` 모드로 사용한다. 이 모드에서는 코드 안에 `render(...)` 호출이 있어야 화면이 그려진다 — 백엔드가 이 계약을 보장하므로 프론트에서 코드를 임의로 가공하지 않는다.
- 전역 상태 관리 라이브러리(Redux, Zustand 등)를 쓰지 않는다. 컴포넌트 생성 목록/로딩/에러 상태는 `useComponentGenerator` 훅 하나에 모은다.
- 스타일은 `App.css`/`index.css`의 클래스명 기반이다. CSS-in-JS나 CSS 모듈을 새로 들이지 않는다.

## Implementation Patterns

- 데이터 페칭·상태 로직은 컴포넌트가 아니라 `hooks/`로 뽑는다 (`useComponentGenerator.ts` 참고: `generate`/`removeComponent`/`clearAll`을 반환하는 형태).
- 타입은 `src/types/index.ts`에 모아두고 컴포넌트/훅에서 `import type`으로 가져온다.
- Provider(`anthropic`/`google`) 관련 UI 설정은 `App.tsx`의 `PROVIDER_CONFIG` 같은 객체 리터럴로 관리한다. 새 provider를 추가할 때 이 객체에 항목만 추가하면 되도록 유지한다.
- 컴포넌트 props는 인터페이스로 명시하고 (`interface XxxProps`), 컴포넌트 파일 상단에 둔다.

## Testing Strategy

- `bun run test` (vitest, jsdom, `src/**/*.test.{ts,tsx}`), 설정은 `src/test/setup.ts`.
- `@testing-library/react` + `@testing-library/user-event`로 사용자 행동 기준 테스트를 작성한다 (`PromptInput.test.tsx` 참고). 구현 세부사항(내부 state 등)이 아니라 화면에 보이는 동작을 검증한다.

## Local Golden Rules

- API 키를 다루는 input(`App.tsx`의 `api-key-input`)은 `type="password"`가 기본이며, 사용자가 직접 토글하지 않는 한 화면에 평문 노출하지 않는다. 이 기본값을 바꾸지 않는다.
- 에러 메시지, 버튼 라벨, 안내 문구는 한국어로 작성한다 (기존 코드베이스 전반의 관례).
- `/api`로 시작하는 경로 외에 백엔드 URL(`localhost:3002` 등)을 프론트 코드에 하드코딩하지 않는다 — 항상 Vite proxy를 통한 상대 경로(`/api/...`)를 쓴다.
