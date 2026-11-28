/**
 * P63-2 결정 C(D258): zod 4가 `new Function`으로 빠른 검사기를 만들거나 그것이 되는지 시험하지 않게 한다(jitless) —
 * 막는 CSP(`script-src 'self'`, 'unsafe-eval' 없음)에서 위반이 나지 않게.
 * zod는 설정을 `globalThis.__zod_globalConfig` 한 객체에 두고(zod/v4/core/core.js), 처음 불릴 때 그 객체를 그대로 쓴다.
 * 그래서 zod를 첫 화면 묶음에 넣지 않고(지연 묶음에서만 받음) 엔트리 맨 처음에 이 값만 켠다. 객체를 바꾸지 않고 칸만 더한다(먼저 불렸어도 같은 객체).
 * 검사 결과는 같다(jitless는 같은 검사를 느린 길로 할 뿐 — 테스트 전체가 이 설정으로 돈다, tests/setup.ts).
 */
const g = globalThis as { __zod_globalConfig?: Record<string, unknown> };
(g.__zod_globalConfig ??= {}).jitless = true;

export const ZOD_JITLESS = true;
