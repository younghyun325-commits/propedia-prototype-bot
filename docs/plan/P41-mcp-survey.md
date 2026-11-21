# P41 고치기 전 조사(B절)

기준: P41 작업 지시(P41.md · P41R.md), docs/plan/V4_PLAN-excerpt.md, docs/plan/P40-conditions.md. 조사한 시점: 2026-11-21, 커밋 1849b34(P41-0) 위.

## 1. `#c=` v1 형식

- **v1은 화면 흐름이 없었다.** P31부터 있던 것은 직렬화 함수 `serializeForShare(profile) → { v: 1, fields: { 키: 값 } }`(engine/conditions/share.ts)와 테스트뿐이다.
  주소로 쓰는 코드·읽는 코드·미리보기 화면·상단 바 공유 동작은 없었다(P31 B-5 테스트가 "공유 단추는 아무것도 내보내지 않는다"로 고정, P38은 `#c=` 해시가 대시보드로 옮겨지는 것만 고정).
- 들어가는 것: 값만(출처 없음). 돈·대출 칸(sensitive)과 링크로 받지 않는 칸(allowLink false)은 늘 빠진다. 값이 null이 아닌 칸은 출처와 상관없이 모두 들어간다
  (선호 조건 15개의 `{selected:false}`도 들어가 길다).
- 인코딩: 정해진 것이 없었다. P38 테스트의 예시 해시 `eyJ2IjoxfQ`가 `{"v":1}`의 base64url이라, **v1 = `#c=` + base64url(UTF-8 JSON)** 으로 보고 읽기를 만들었다(D66).
- 버전 표시: JSON 안 `v: 1`(해시 앞에는 없음).
- 길이(운영 주소 `https://propedia-prototype.vercel.app/#c=…` 포함, v1 → v2):

| 시나리오 | v1 | v2 | v2 항목 |
|---|---:|---:|---|
| 1 기준 | 1,244자 | 67자 | regions.band |
| 2 한양7 전세 | 1,244자 | 153자 | listing.use · regions.band · pref.elementary · pref.academy |
| 3 오피스텔 월세 | 1,245자 | 123자 | listing.use · listing.assetTypes · regions.officetelBand |
| 4 경계값 | 1,244자 | 46자 | (없음) |

v2는 출처가 내가 고름·내가 말함·AI가 채움인 칸만 담고 짧은 키를 써서 크게 줄었다. 거의 모든 칸이 찬 링크(시험용, 21칸)도 1,500자 안이다(tests/p41-link-v2).

## 2. 링크 미리보기·적용 화면

- 없었다. P40 붙여넣기 입구(`lib/pasteFlow runPasteFlow`)는 함수뿐이고 화면 입구는 S01 '준비 중' 단추였다.
- 대시보드 흐름: 숨긴 주소(S01·S13)로 온 `#c=`는 `HiddenRedirect`가 해시째 `/`로 옮기고, `/`에 온 해시는 그대로 남는다(P38). 그 뒤 읽는 곳이 없었다.
- P41: 대시보드·설정 공용 상단 바 묶음의 `ConditionOverlays`가 처음 그릴 때와 `hashchange` 때 `#c=`를 읽어 미리보기(`LinkPreview`)를 연다. 적용·그만두기 뒤 `replaceState`로 해시를 지운다.

## 3. 브라우저 밖(Node)에서 돌릴 수 있는지

| 파일 | 막는 것 | 처리 |
|---|---|---|
| engine/fit.ts·matchCount.ts·regions.ts 등 엔진 | 없음(순수) | 그대로 |
| domain/conditionForm.ts·deriveConditions.ts | 없음 | 그대로 |
| engine/conditions/fields.ts·profile.ts | 없음(store는 type만 import, zod) | 그대로 |
| lib/regionsModel.ts·opportunityModel.ts | **store/analysis 값 import**(listingUse·LEGACY_RATE_SOURCE) — import하면 zustand 저장소(persist·localStorage)가 만들어진다 | 순수 도움 함수를 `store/sections.ts`로 옮기고 store/analysis는 다시 내보냄 |
| lib/conditionProfileModel.ts(matchCountDataOf) | React 훅(useState·useEffect)과 같은 파일, store 값 import | `domain/countData.ts`로 옮기고 lib는 다시 내보냄 |
| lib/fundingModel.ts·regulationImpact.ts·landPermit.ts·data/regulations.ts | 없음 | 그대로 |
| config/home.ts | `import.meta.env`(서버 경로에서는 import하지 않음) | 해당 없음 |

서버 함수 묶음(`npm run build:mcp`)은 묶은 파일 목록에 store/analysis·zustand·react·화면 코드가 있으면 실패한다(scripts/mcp/bundle.ts BROWSER_ONLY, tests/p41-domain-node).

**Vercel 실행 방식 때문에 묶음이 필요하다:** package.json `"type": "module"`이라 Vercel은 api/*.ts를 파일마다 ESM으로 바꿔 실행하고, 상대 import에 `.js`가 없으면 찾지 못한다(P27, tests/p27-api-functions).
src/의 코드는 확장자 없이 import하므로 그대로 import할 수 없다 → src/mcp/entry.ts를 esbuild로 한 파일(api/_lib/mcpBundle.js, 159.6KB, 묶은 파일 55개)로 묶어 저장소에 넣는다.
MCP SDK·zod는 묶지 않는다(node_modules). 묶음이 지금 코드와 다르면 테스트(p41-mcp-bundle)가 실패해 `npm run build:mcp`를 다시 돌리게 한다.

## 4. 서버 함수가 읽는 배포 자료

앱이 받는 `public/data`의 같은 파일이다(같은 권리 표기 — /sources 카드와 같음). 함수 안에서 한 번 읽고 메모리에 둔다(요청마다 다시 읽지 않음).

| 파일 | 크기 | gzip |
|---|---:|---:|
| rules.json | 30.6KB | 4.2KB |
| rates.json | 21.0KB | 1.9KB |
| products/mortgage.json | 102.4KB | 6.4KB |
| products/credit.json | 24.6KB | 2.9KB |
| indices.json | 2.8KB | 1.3KB |
| regulations.json | 4.7KB | 1.3KB |
| gangnam/complexes.json | 368.1KB | 34.1KB |
| gangnam/estimates.json | 849.0KB | 71.7KB |
| gangnam/rent-compare.json | 613.9KB | 54.6KB |
| gangnam/index.json | 12.2KB | 2.6KB |
| gangnam/gosi.json | 40.8KB | 8.5KB |
| gangnam/complex-education.json | 594.7KB | 44.6KB |
| gangnam/officetels-complexes.json | 91.2KB | 13.4KB |
| gangnam/officetel-estimates.json | 407.6KB | 27.5KB |
| gangnam/officetel-rent-compare.json | 197.2KB | 16.9KB |
| gangnam/complex-buildings.json | 1,215.6KB | 33.3KB |
| 합계 16개 | 4,576.4KB | 325.2KB |

Vercel 함수는 `public/` 폴더를 파일로 갖고 있지 않다(넣으려면 vercel.json `functions.includeFiles` — 설정 변경이라 하지 않음).
그래서 함수는 **자기 배포의 정적 파일 `/data/…`를 HTTP로 한 번 받는다**(src/mcp/data.ts httpDataLoader, 받는 주소의 origin은 허용 목록으로 고른 주소). 테스트·mcp:smoke는 같은 파일을 디스크에서 읽는다.

## 5. Vercel에서 api/ 함수가 정적 빌드와 같이 올라가는지

- 지금 vercel.json은 rewrite가 `/((?!data/|assets/|api/).*)`를 index.html로 보내 `/api/*`를 건드리지 않는다. 함수 설정(`functions`)은 없고 api/map-config.ts·parcel-at.ts가 zero-config로 올라가는 구조다(P26·P27).
- api/mcp.ts도 같은 방식(파일 하나, `export function POST/GET/DELETE/OPTIONS`, `config.runtime = 'nodejs'`, 상대 import `.js`)이라 **설정을 바꾸지 않아도 다음 배포 때 함께 올라간다.**
- 확인한 것(로컬): Vercel과 같은 방식으로 api/mcp.ts를 파일 하나만 바꿔 node가 가져와 initialize·tools/list·OPTIONS·GET에 답한다(tests/p41-mcp-bundle, 저장소 안 임시 폴더 — node_modules를 찾게). 실제 Vercel 배포로는 확인하지 않았다(push·배포 안 함).
- 남는 위험: 함수가 node_modules의 MCP SDK·zod를 실행 중에 찾는다. zod는 devDependencies에 있다(Vercel 빌드는 devDependencies도 설치하고 함수 파일 추적이 실제 import를 따라간다). 미리보기 배포 뒤 `/api/mcp`에 initialize 한 번으로 확인할 것.

## 6. MCP SDK

- `@modelcontextprotocol/sdk` **1.32.2**(2026-10-23 배포, 고정 버전, 압축 풀린 크기 4.5MB — node_modules 7.9MB). dependencies에 넣었다(서버 함수 실행용, 앱 묶음에는 들어가지 않음 — check:dist).
- 쓰는 것: `McpServer`(server/mcp.js) + `WebStandardStreamableHTTPServerTransport`(server/webStandardStreamableHttp.js — 웹 표준 Request/Response, Vercel 메서드 함수와 바로 맞음).
  상태 없이: `sessionIdGenerator: undefined`, `enableJsonResponse: true`, `maxRequestBodySize: 32KB`. 요청마다 서버·전송을 새로 만들고 세션을 저장하지 않는다.
- 클라이언트(`Client` + `StreamableHTTPClientTransport`의 `fetch` 옵션)는 mcp:smoke·테스트에서 포트 없이 서버를 부르는 데만 쓴다.
- npm audit: 새 경고 없음(남은 9건은 원래 있던 eslint 도구 쪽 minimatch).
