# P41 내 AI로 조건 채우기 ①: 원격 MCP(읽기 전용) · 조건 링크 v2 · 붙여넣기 화면

기준: P41 작업 지시(P41.md · P41R.md), docs/plan/V4_PLAN-excerpt.md, docs/plan/P40-conditions.md. 고치기 전 조사: docs/plan/P41-mcp-survey.md. 결정 D62~D70(docs/review/DECISIONS.md).
판정(`engine/fit.ts`)·신호등·나이 기준·규칙 숫자는 바꾸지 않았다(tests/p41-counts-unchanged: 시나리오 4개 수가 P40과 같음).

## 1. 조건 링크 v2 형식(`src/domain/conditionLink.ts`, D65·D66)

- 모양: `https://<운영 주소>/#c=2.<payload>` — 해시라 서버로 가지 않는다. 대시보드(`/`)가 읽는다(숨긴 주소로 오면 해시째 `/`로, P38).
- payload = base64url(UTF-8 JSON). JSON = `{ 짧은 키: [값, 출처 글자] }` 또는 P42d `[값, 출처 글자, why]`(AI 추론 까닭 한 줄, 60자 이하 — 내가 고름에는 담지 않음).
  링크 전체가 1,500자를 넘으면 긴 why부터 뺀다(값은 빼지 않음, D83).
  - 출처 글자: `s` 내가 말함(said) · `l` AI가 추론(llm, P42d 이름 — 옛 'AI가 채움') · `u` 내가 고름(user). 답에서 정함·기본값은 담지 않는다.
  - 짧은 키(바꾸지 않음): `u` 활용 방식 · `m` 입주 시기 · `t` 집 종류 · `b` 평형대 · `o` 오피스텔 면적 · `d` 관심 동 · `p<선호 id>` 선호 조건(예 `pelementary`).
  - 선호 조건 값: `m` 꼭 · `n` 있으면 좋음 · `x` 고르지 않음. 그 밖은 conditionForm 선택지 값 그대로(여러 개는 배열). 관심 동은 법정동 코드.
  - 예: `{"u":["jeonse","s"],"b":[["20"],"l"]}`.
- 받는 항목 = conditionForm `aiFill`이고 링크로 받을 수 있는 칸(21개). 돈·대출 칸은 받지 않는다(`not_allowed`). 모르는 키 `unknown_key`, 틀린 값 `bad_value`, 틀린 출처 `bad_source`는 버리고 목록으로 돌려준다.
- v1(P31 `serializeForShare` 모양 `{v:1, fields}`): `#c=` + base64url(JSON). 출처가 없어 읽을 때 'AI가 추론'(D66), 미리보기 머리는 "공유받은 조건 링크예요".
- 길이(운영 주소 포함): 시나리오 1·2·3·4 = 67·153·123·46자, 거의 다 찬 시험 링크(21칸) 1,500자 이하.
- 쓰는 곳: 상단 바 '공유' 단추(지금 조건 → v2 링크를 클립보드에, `lib/shareLink.ts` — 누를 때만 받음), MCP `build_condition_link`.

## 2. 원격 MCP 도구 4개(`api/mcp` → `api/_lib/mcpBundle.js` ← `src/mcp/`, D67)

POST `/api/mcp`(Streamable HTTP, 상태 없음, JSON 응답). 요청마다 서버·전송을 새로 만든다.

| 도구 | 입력 | 출력 | 지키는 것 |
|---|---|---|---|
| `get_condition_form` | 없음 | toFormSchema() 결과(항목 21개 — 관심 동 선택지는 단지 자료의 14개 동) + `guide`(안내 7줄, P42d) | 안내(P42d D81): 직접 말한 값 basis "said" · 대화·기억에서 추론하면 basis "inferred" + why · 근거 없으면 비움 · 거의 없으면 세 가지 먼저 묻기 · 돈 정보 받지 않음 · 미리 보고 확인해야 들어감 |
| `build_condition_link` | `fields: { 키: { value, basis?, why?, said? } }` | `link`(v2 절대 주소) · `filled`(채운 항목 수) · `inferred`(AI가 추론한 수, P42d) · `dropped`(버린 항목·까닭) · `note`("AI가 추론한 항목 n개") | basis said → said, 그 밖 → llm(옛 said도 받음, basis와 said가 다르면 inferred). 앞부분 = 요청 host가 허용 목록에 있으면 그 host, 아니면 운영 주소 |
| `count_matching` | `fields`, `dong?`(법정동 코드 10자리) | `counts`(초록·노랑·빨강·회색) · `labels`(신호등 화면 말 그대로) · `becauseOfEmpty`(빈 칸 때문에 노랑·회색이 된 수) · `scope`·`scopeName`·`total` · `dropped` · `note` | 앱 countMatchingComplexes와 같은 결과. 점수·순위·단지 목록 없음 |
| `get_complex` | `id`(kapt:·aptseq:·OF-) | 이름·동(이름·코드)·집 종류·준공 연도(+근거)·세대수·동 수·출처 | 카드 기본 값만. 비교·순위·카드에 없는 숫자 없음 |

- 모든 입력 zod(SDK inputSchema), 본문 32KB 넘으면 413, JSON이 아니면 400, GET·DELETE는 405.
- 결과 글은 금지어 검사(앱 금지어 + 순위·인기·랭킹)를 테스트로 고정(tests/p41-mcp-tools·p41-banned-words).
- 같은 함수·같은 자료: 링크 항목 → 빈 섹션에 엔진 필드 write → 프로필(링크 출처) → 규칙표 → computeFunding → matchCountDataOf → classifyAll·countMatchingComplexes(`src/domain/linkCount.ts`).
  자료는 public/data 16개 파일(조사 4절), Vercel 함수는 자기 배포의 `/data/`를 HTTP로 한 번 받아 메모리에 둔다.

### 서버가 저장하지 않는 것

| 무엇 | 처리 |
|---|---|
| 세션·연결 코드 | 없음(`sessionIdGenerator: undefined`, 요청마다 새 서버) |
| 요청 본문·조건 값 | 메모리에서 처리만, 파일·DB·외부 저장소 없음 |
| 로그 | `mcp tool=<도구 이름> ms=<걸린 시간>` 한 줄만(조건 값 없음 — 테스트) |
| 쿠키·인증 정보 | 받지 않는다(CORS `Allow-Credentials` 없음) |
| 배포 자료 | 함수 메모리에 한 번(같은 날·같은 origin), 사용자 값과 섞지 않음 |

## 3. '내 AI로 채우기' 안내문 전문(`lib/aiFillGuide.ts buildAiGuide`, 지금 조건 값은 넣지 않음)

**2026-11-22 P42d(D81)에 바꿨다**: "짐작해서 채우지 마세요"를 없애고, 직접 말한 값 → 지금·이전 대화·AI가 기억하는 사용자 정보에서 추론한 값(basis "inferred" + why) →
근거가 없으면 비움. 돈 정보는 추론이어도 받지 않는다(D67 그대로). 답 형식은 v2 묶음(`basis`·`why`), 옛 v1(`said`) 묶음도 계속 읽는다.

~~~
아래는 프로피디아(강남구 아파트·오피스텔 조건 비교)에 넣을 조건 양식이에요.
지금까지 나눈 대화와 당신이 아는 나에 대한 정보로 내 조건을 이 양식에 최대한 채워 주세요.

지켜 주세요
- 내가 대화에서 직접 말한 값은 "basis": "said"로 채워 주세요.
- 직접 말하지 않았어도, 지금 대화나 이전 대화, 당신이 기억하는 나에 대한 정보(가족, 직장, 생활 방식, 성향 등)로 추론할 수 있으면 최대한 채워 주세요. 이때는 "basis": "inferred"와 추론한 까닭 "why"(한 줄)를 함께 적어 주세요.
- 근거가 전혀 없는 항목만 비워 두세요.
- 채울 수 있는 항목이 거의 없으면(활용 방식·관심 동·집 종류를 모두 모를 때) 빈 답을 바로 주지 말고, 나에게 이 세 가지를 짧게 먼저 물어봐 주세요. 내가 답하면 그 값은 "basis": "said"예요.
- 보유 자산·소득·대출 같은 돈 정보는 넣지 마세요. 앱에서 직접 넣어요.
- 값은 아래 선택지의 value만 써 주세요. 관심 동은 동 이름(예: 역삼동)으로 써도 돼요.

항목(key · 이름 · 고르는 수 · 선택지)
- listing.use · 활용 방식 · 하나 · live=매수 후 실거주, jeonse=매수 후 전세 놓기, wolse=매수 후 월세 놓기 — 사서 직접 살지, 전세나 월세를 줄지예요.
- conditions.moveIn · 입주 시기 · 하나 · within_3m=3개월 안, within_6m=6개월 안, within_1y=1년 안, after_1y=1년 뒤 — 언제쯤 들어가 살거나 사고 싶은지예요. 계산에는 쓰지 않아요.
- listing.assetTypes · 집 종류 · 여러 개면 목록 ["…","…"] · apartment=아파트, officetel=오피스텔 — 아파트와 오피스텔 중 하나 이상이에요.
- regions.band · 평형대 · 여러 개면 목록 ["…","…"] · 10=10평대, 20=20평대, 30=30평대, 40+=40평대+ — 아파트 전용면적으로 나눈 평형대예요. 여러 개를 고를 수 있어요.
- regions.officetelBand · 오피스텔 면적 · 여러 개면 목록 ["…","…"] · O1=전용 25㎡ 미만, O2=전용 25~40㎡, O3=전용 40~60㎡, O4=전용 60㎡ 이상 — 오피스텔 전용면적 구간이에요. 여러 개를 고를 수 있어요.
- conditions.dongs · 관심 동 · 여러 개면 목록 ["…","…"] — 강남구 안에서 보고 싶은 법정동이에요. 비우면 강남구 전체예요.
- pref.station_5min · 초역세권(5분) · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '초역세권(5분)'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.station_10min · 역세권(10분) · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '역세권(10분)'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.gtx · GTX 인접 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — 'GTX 인접'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.express_bus · 광역버스 정류장 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '광역버스 정류장'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.near_work · 직주근접 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '직주근접'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.highway · IC·고속도로 인접 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — 'IC·고속도로 인접'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.elementary · 초품아 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '초품아'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.elementary_walk · 초등학교 가까움 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '초등학교 가까움'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.middle_walk · 중학교 가까움 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '중학교 가까움'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.academy · 학원가 가까움 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '학원가 가까움'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.library · 도서관 가까움 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '도서관 가까움'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.childcare · 어린이집·유치원 가까움 · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '어린이집·유치원 가까움'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.new_5y · 신축(5년 이내) · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '신축(5년 이내)'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.semi_new_10y · 준신축(10년 이내) · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '준신축(10년 이내)'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.
- pref.large_complex · 대단지(1,000세대 이상) · 하나 · must=꼭, nice=있으면 좋음, off=고르지 않음 — '대단지(1,000세대 이상)'을 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.

답은 아래 형식의 코드 묶음 하나로만 주세요.
```propedia
{"v":2,"fields":{"listing.use":{"value":"live","basis":"inferred","why":"아이가 곧 초등학교에 간다고 해서 실거주로 봤어요"}}}
```
~~~

참고: 선호 조건 설명은 이름 뒤 조사를 '을'로 고정해 받침이 없는 이름(예: '초품아'을)에서 어색하다(P40 conditionForm llmHint 그대로 — 고치지 않음).

## 4. 붙여넣기 읽기 순서(`src/domain/aiAnswer.ts parseAiAnswer`, D69)

1. 글에 조건 링크(`c=`)가 있으면 링크로 읽는다(v1·v2). 못 읽으면 "링크를 읽지 못했어요…".
2. ```` ```propedia ```` 묶음 안의 JSON `{"v":2,"fields":{키:{value,basis,why}}}`(P42d) 또는 옛 `{"v":1,"fields":{키:{value,said}}}`(앞뒤 AI 설명 글은 무시).
3. 묶음이 없으면(또는 묶음 JSON이 깨졌으면) 글에서 맨 처음 나오는 `{` … 짝이 맞는 `}` JSON을 한 번 더.
4. 그래도 못 읽거나 받을 항목이 하나도 없으면 "조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요." + 버린 항목 목록.

받는 항목·값 검사는 MCP와 한 함수(P42d `domain/conditionEntry acceptAiField`). basis "said"(옛 said: true)면 내가 말함, 그 밖은 AI가 추론 + why(60자, 금지어·개인정보 꼴이면 why만 버림). 관심 동 이름은 지도가 이미 받은 동 목록으로 코드로 바꾼다(새로 받지 않음).
읽은 뒤 같은 미리보기(머리 "AI 답에서 읽은 조건이에요") → [빈 칸만 채우기] = `runPasteFlow`(said·llm, 덮어쓰기 표) → 규칙표 → 빈 칸 팝업 → "AI가 n개를 채웠어요 · 답에서 m개를 정했어요 · 남은 질문 k개" + 10초 되돌리기.
붙여 넣은 글은 시트 상태에만 있고 닫으면 사라진다(저장·전송 없음, 네트워크 요청 0 — 테스트).

시험 결과(tests/p41-ai-fill-sheet·p41-link-v2): 코드 묶음 → 읽음(fence) · 앞뒤 글 섞임 → 읽음(fence) · JSON만 → 읽음(json) · 링크 → 읽음(link) · 깨진 JSON → "조건 묶음을 찾지 못했어요…".

## 5. 링크 미리보기·적용(`components/conditions/LinkPreview.tsx`·`lib/linkApply.ts`, D68)

머리 "AI가 만든 조건 링크예요"(v2에 내가 말함·AI가 추론이 하나라도) / "공유받은 조건 링크예요"(P42d: 추론이 있으면 아래 "AI가 추론한 값이 n개 있어요. 맞는지 확인해 주세요.") → StatTile 새로 채움 · 바뀜 · 그대로 둠(내가 고른 값이라) · AI가 추론(P42d, 1000px 미만 2×2) → 목록(이름 · 지금 값 → 링크 값 · 출처 배지, 7줄 넘으면 [더 보기]) → 읽지 않은 항목(접힘) →
[빈 칸만 채우기](기본) · [링크 조건으로 바꾸기] · [그만두기]. 적용 뒤 규칙표 → 빈 칸 팝업(남으면) → 10초 [되돌리기]. `#c=`는 적용·그만두기 뒤 replace로 지움.

## 6. Vercel 확인 결과

- vercel.json·Vercel 설정은 바꾸지 않았다. 지금 rewrite가 `/api/`를 건드리지 않고 api/ 함수는 zero-config로 올라가는 구조라 **다음 push·배포 때 api/mcp가 함께 공개된다.**
- 로컬 확인: Vercel과 같은 방식(파일 하나씩 바꿈)으로 api/mcp.ts를 node가 가져와 initialize·tools/list·OPTIONS(204, `*`, 인증 정보 없음)·GET(405)에 답한다(tests/p41-mcp-bundle). `npm run mcp:smoke`는 SDK 클라이언트로 한 바퀴(포트 없음).
- 환경 변수(선택, 비밀 값 아님): 서버 `PUBLIC_ORIGIN`(운영 주소)·`ALLOWED_ORIGINS`(쉼표로 나눈 origin), 앱 `VITE_PUBLIC_ORIGIN`(설정 '내 AI 연결'의 MCP 주소, 없으면 지금 창의 origin). 넣지 않으면 운영 주소 기본값 — P42f부터 `api/_lib/origin.ts getPublicOrigin` 한 곳, 운영 주소 `https://propedia-prototype-mcp.vercel.app`(P41 당시 기본값은 원본 지도 배포 주소였다, P42e).
- 배포 뒤 확인할 것: `/api/mcp`에 initialize 한 번(MCP SDK·zod를 node_modules에서 찾는지), `/data/` 정적 파일을 함수가 받는지.
