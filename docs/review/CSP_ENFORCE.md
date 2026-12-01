# 막는 CSP로 바꾸기 — 준비만(P63-2 §3, 결정 C)

**지금**: 루트 `vercel.json` 모든 경로에 `Content-Security-Policy-Report-Only`(보고만, P63-1 D254).
**P63-2d 영현 결정(2026-11-30, D263): 이번 공개는 보고 전용으로 공개한다.** 공개 조건 5(막는 CSP 미리보기 시험)는 뺐다. 막는 CSP는 **P64-1**에서 — 운영의 보고 전용 위반 0을 **7일** 확인한 뒤 아래 "바꾸는 방법"으로 바꾸고, 되돌리기("되돌리는 방법")를 준비해 둔다.
(옛 계획: P63-3 공개 단계에서 막는 관문 0 확인 → `check:release` 운영 통과 → 이 전환 → 공개 → 1시간 점검. 아래 미리보기 시험 기록은 그때의 것.)
vercel.json은 바꾸지 않았다.

## 위반을 없앤 것

- P63-1에서 찾은 앱 위반은 한 종류였다: "Evaluating a string as JavaScript violates … 'unsafe-eval' …"(전체 화면 검사 2,575건, 같은 글 1개). 범인은 zod 4.6.7 — 검사할 때 빠른 검사기를 `new Function`으로 만들거나, 그것이 되는지 `new Function("")`로 시험한다.
- 고침: 앱 엔트리 맨 처음(`src/main.tsx` 첫 줄)에 `src/lib/zodJitless.ts` — zod 설정 객체 `globalThis.__zod_globalConfig`에 `jitless: true`만 켠다(zod를 첫 화면 묶음에 넣지 않음).
  zod 4.6.7은 jitless면 시험도 하지 않는다(zod/v4/core/util.js `allowsEval`). 확인: jitless 없이 같은 검사 3번 `Function` 생성 → 켜면 0번(tests/p63-2-zod-jitless), 테스트 전체가 같은 설정으로 돌아 검증 결과가 같다(tests/setup.ts).
- 서버 함수(MCP 등)는 CSP와 상관없어 그대로다.

화면 검사 위반 수: [CSP_P63_1.md](CSP_P63_1.md)(review:screens가 문서 응답에 같은 헤더를 붙여 모음). 이번 숫자는 [REPORT_P63-2](../screens/review/REPORT_P63-2.md) §5.

## 미리보기 시험(P63-2b §2-3)

**하지 못함(2026-11-29)**: `npx vercel whoami` → Logged out(Vercel 로그인 없음). 임시 브랜치 `csp-enforce-rehearsal`은 만들지 않았다(이 시험은 미리보기 배포를 열어 확인해야 의미가 있어, 로그인 없이 브랜치만 push하지 않음).
영현이 Vercel CLI 로그인(`npx vercel login`)과 이 폴더 연결(`npx vercel link`, 프로젝트 `propedia-prototype-mcp`)을 해 두면 다음 지시에서 시험한다. 공개 진행서 [RELEASE_RUNBOOK.md](RELEASE_RUNBOOK.md) 3-c.

### P63-2c 다시 시도(2026-11-29) — 미리보기를 열 수 없어 끝냄

- 로그인·연결 확인: 계정 `younghyun325-6842`, 연결 프로젝트 `propedia-prototype-mcp`(`.vercel/repo.json`).
- 임시 브랜치 `csp-enforce-rehearsal`(2f35cdd + `vercel.json` 키 이름 한 줄만 `Content-Security-Policy`)을 push → Vercel이 **미리보기로 자동 배포**, 상태 **Ready**(`propedia-prototype-400qy4p0r-klowyh.vercel.app`, 빌드 2분) — 막는 헤더로도 빌드·배포는 된다.
- **열 수 없음**: 배포 주소·브랜치 주소(`propedia-prototype-mcp-git-csp-enforce-rehearsal-klowyh.vercel.app`) 모두 Vercel 로그인 보호(302 → vercel.com/sso-api). 지시대로 보호는 끄지 않았고, 우회 토큰도 만들지 않았다 → 장면·차단 수 없음.
- 열 수 있었더라도: 운영 프로젝트의 환경 변수(브이월드 키 등)는 **Production에만** 있어 미리보기에서는 배경 타일·WMS·필지가 원래 동작하지 않는다(그 셋이 막는 CSP에 막히는지는 미리보기로 볼 수 없음).
- 임시 브랜치는 원격·로컬에서 지웠다(미리보기 배포 기록은 Vercel에 남음 — `remove`는 금지 명령이라 두었다).
- **로컬 보충(미리보기 시험을 대신하지 않음)**: `REVIEW_CSP_ENFORCE=1`이면 화면 검사 실행기가 같은 값을 **막는** 헤더로 붙인다. 결과는 아래 "로컬 막는 CSP 시험".

### 로컬 막는 CSP 시험(P63-2c 보충, 2026-11-29 — 미리보기 시험이 아님)

`REVIEW_CSP_ENFORCE=1 REVIEW_ONLY=p632`(기준 화면 묶음: 첫 화면·은마·도곡 카드·2D·3D·계획 보기·필지·레이어 WMS·면책 펼침·하단 시트, 1280·390·흑백): **68장면 · 단계 예외 0 · 검사 실패 0 · 차단 0건**.
한계: 로컬 미리보기 서버에는 서버 함수가 없어 WMS·필지·배경 타일은 실행기가 바꿔 끼운 응답이다(타일 180 · WMS 928 · 필지 6 — 브라우저 CSP 검사는 받지만 실제 브이월드 응답은 아님). 운영 응답 헤더·실제 브이월드 타일은 이 시험으로 확인되지 않는다.

조건 5("미리보기 시험 통과")를 채우려면 영현이 둘 중 하나를 정해야 한다(Claude는 설정을 바꾸지 않음):
1. Vercel → `propedia-prototype-mcp` → Settings → Deployment Protection → **Protection Bypass for Automation** 비밀값을 만들어 알려 주기(미리보기에만 쓰는 우회 값 — 브이월드 키가 없어 배경 3종은 여전히 못 봄), 또는
2. 미리보기 시험 대신 **공개 직후 운영에서 바로 확인 + 되돌리기 준비**(RELEASE_RUNBOOK 3-c·5)로 조건 5를 바꾸기로 정하기.

## 바꿀 헤더 값

키 이름만 `Content-Security-Policy-Report-Only` → **`Content-Security-Policy`**, 값은 지금과 같다(한 줄로 이어 씀):

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://api.vworld.kr; connect-src 'self' https://api.vworld.kr; font-src 'self' data:; worker-src 'self' blob:; child-src blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'
```

| 지시어 | 허용 | 까닭 |
|---|---|---|
| `default-src` | `'self'` | 같은 출처만(원칙 1 — 외부 분석·폰트 CDN·외부 API 없음) |
| `script-src` | `'self'` | Vite 묶음만. `'unsafe-eval'` 없음(zod jitless), 인라인 스크립트 없음(index.html에 인라인 스크립트 없음) |
| `style-src` | `'self' 'unsafe-inline'` | React 인라인 `style`·지도 라이브러리(MapLibre)가 넣는 style 요소 |
| `img-src` | `'self' data: blob: https://api.vworld.kr` | 배경 WMTS 타일(브라우저가 브이월드에서 직접 — 원칙 1 P13 예외), 코드로 만든 무늬·아이콘(data:/blob:). WMS 그림은 같은 출처 `/api/wms`(P51R) |
| `connect-src` | `'self' https://api.vworld.kr` (+ A13p `https://*.supabase.co wss://*.supabase.co` — 보고 전용 CSP에 먼저, D362) | 자료 JSON·`/api/*`(같은 출처), MapLibre가 타일을 fetch로 받음, 로그인·RLS 읽기(Supabase) |
| `font-src` | `'self' data:` | Pretendard 로컬 묶음, 지도 묶음의 data: 글꼴 |
| `worker-src` · `child-src` | `'self' blob:` · `blob:` | MapLibre 작업자(blob: 주소) |
| `object-src` | `'none'` | 플러그인 없음 |
| `base-uri` · `form-action` | `'self'` | 다른 곳으로 보내는 폼 없음 |
| `frame-ancestors` | `'none'` | 다른 사이트가 이 앱을 iframe에 넣지 못하게 |

`Referrer-Policy`는 바꾸지 않는다(브이월드 타일 요청이 Referer로 키 도메인을 확인 — D254).

## 바꾸는 방법(P63-3, Claude가 영현 지시로)

1. 바꾸기 전: 운영 1280·390에서 위반 0건 확인([POST_RELEASE_CHECK.md](POST_RELEASE_CHECK.md) "CSP 위반 수") + `npm run build:review && npm run review:screens` 전체에서 위반 0건.
2. 루트 `vercel.json`의 `"key": "Content-Security-Policy-Report-Only"` 한 줄을 `"key": "Content-Security-Policy"`로(값은 그대로, 편집 도구로). `scripts/review/screens.ts`의 `CSP_REPORT_ONLY`가 읽는 키 이름도 같이 바꾼다(화면 검사가 같은 헤더로 돌게).
3. `npm run verify` → 커밋 → `v3-mcp` → `main` fast-forward push → 배포.
4. 배포 뒤 바로: 운영 첫 화면·은마 카드·계획 보기 3D·레이어 탭(WMS 켬)·필지 누름을 1280·390에서 열어 화면이 그대로인지, 콘솔에 "Refused to …" 줄이 없는지. `npm run basemap:check -- <운영>`·`npm run mcp:check-remote -- <운영>` 통과.

## 되돌리는 방법

- 화면이 깨지면(지도 안 뜸·카드 안 열림): 2의 키 이름을 다시 `Content-Security-Policy-Report-Only`로 바꿔 커밋·배포(값은 그대로 — 막지 않고 보고만으로 돌아감).
- 배포를 기다릴 수 없으면 **영현이 직접**: Vercel `propedia-prototype-mcp` → Deployments → 바꾸기 전 배포 → "Promote to Production"(Instant Rollback) — [RELEASE_REHEARSAL.md](RELEASE_REHEARSAL.md) "되돌리는 방법".
- 위반 글이 새로 나오면 그 지시어·주소를 이 표에 더할지(정말 필요한 같은 출처·브이월드 주소인지) 보고 정한다 — `'unsafe-eval'`·와일드카드(`*`)는 더하지 않는다.
