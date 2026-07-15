# server/AGENTS.md

## Module Context

Bun 런타임 위에서 동작하는 API 프록시 서버. Vite 프론트엔드(5173)와 별개 포트(3002)에서 실행되며, `/api/*` 요청을 받아 Anthropic/Google 생성 API로 프록시한다.

## Tech Stack & Constraints

- Express 등 프레임워크 없이 `Bun.serve` 하나로 라우팅한다. 새 프레임워크를 들여오지 않는다.
- HTTP 호출은 네이티브 `fetch`만 사용한다 (axios 등 추가 의존성 없음).
- CORS는 프레임워크 미들웨어가 아니라 `CORS_HEADERS` 상수를 응답마다 수동으로 붙이는 방식이다. 새 응답 분기를 추가할 때 이 헤더를 빠뜨리지 않는다.

## Implementation Patterns

- `generator.ts`: 부수효과 없는 순수 함수만 둔다 (`stripCodeFences`, `ensureRenderCall`). `Bun.serve`나 `fetch` 호출을 이 파일에 들이지 않는다 — 단위 테스트가 이 순수성에 의존한다.
- `fallback.ts`: `withModelFallback(models, fn)`으로 모델 우선순위 배열을 순서대로 시도하다 실패하면 다음으로 넘어가는 패턴. 새 provider의 폴백도 같은 헬퍼를 재사용한다.
- `index.ts`: 라우팅은 `if (req.method === ... && url.pathname === ...)` 순차 분기다. 새 엔드포인트를 추가할 때 이 스타일을 따르고, 마지막 404 분기 앞에 넣는다.
- AI 응답 코드 계약(`SYSTEM_PROMPT`): import 금지, TypeScript 문법 금지, 인라인 스타일만, `render(<X />)` 호출 필수. 이 프롬프트를 수정하면 `LivePreview.tsx`가 기대하는 `noInline` 실행 형식이 깨지지 않는지 확인한다.

## Testing Strategy

- `bun run test` (vitest, `server/**/*.test.ts`)
- `generator.test.ts`, `fallback.test.ts`처럼 순수 함수 위주로 테스트한다. `Bun.serve`가 얽힌 `index.ts` 자체는 직접 테스트하지 않고, 로직을 순수 함수로 뽑아 테스트하는 기존 패턴을 따른다.

## Local Golden Rules

- `resolveApiKey`: 클라이언트가 보낸 `apiKey`가 있으면 그것을 우선하고, 없으면 `.env`의 `ENV_KEYS`를 쓴다. 이 우선순위를 뒤집지 않는다.
- 사용자에게 노출되는 에러 메시지(503 과부하, 429 rate limit 등)는 한국어로 작성한다. 새 에러 분기를 추가할 때도 동일하게 한국어 메시지를 쓴다.
- `.env`에 실제 API 키가 들어갈 수 있는 파일이다. 로그나 에러 메시지에 키 값 자체를 출력하지 않는다.
