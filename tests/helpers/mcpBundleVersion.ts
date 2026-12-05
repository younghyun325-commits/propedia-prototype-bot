/**
 * MCP 묶음 버전(api/_lib/mcpBundle.js 원본 해시 앞 12자리) 한 곳. P45는 0788dbc6edd0.
 * P46에서 묶음이 의도적으로 바뀌었다(대출 질문 없앰·파랑·countWithLoan) — 59bf43facc98.
 * P47에서 다시 바뀌었다(역 가까움·신축·대단지 판정, 옛 역 id 받기, complex-station.json) — 9ba3b5fdc18f.
 * P48에서 다시 바뀌었다(D129 역 기준(m)을 링크·get_condition_form·build_condition_link·count_matching·send_conditions에 싣기).
 * P49에서 다시 바뀌었다(D139 get_complex facts_for_ai — 좋은 점·아쉬운 점 규칙표·계획대로 되면·평형 정보 요약, 자료 2개 더 읽음).
 * P50에서 다시 바뀌었다(D146 get_complex 단지 대표점을 complex-points.json에서 — 앱 지도와 같은 점, 자료 1개 더 읽음).
 * src/domain·engine·lib를 고치면 build:mcp 뒤 이 값을 갱신한다. → DS10 S4부터 맨 아래 MCP_BUNDLE_VERSION은 묶음 머리에서 계산(고치지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { bundleVersionFromCode } from '../../scripts/mcp/bundle';
export const MCP_BUNDLE_VERSION_P47 = '9ba3b5fdc18f';
export const MCP_BUNDLE_VERSION_P48 = '67a9aa633a23';
export const MCP_BUNDLE_VERSION_P49 = 'cdc799871f56';
/** P50a 커밋 상태(대표점만). P50c에서 묶음에 들어가는 src/config/mapStyles.ts(미래 모델이 가져옴)에 영역 상수가 더해져 원본 해시만 다시 바뀜(동작 같음) */
export const MCP_BUNDLE_VERSION_P50A = '99fe8523a0c6';
/** P50~P52 묶음(P51·P51R·P51S·P52는 묶음을 바꾸지 않음) */
export const MCP_BUNDLE_VERSION_P50 = '291fc360ba07';
/** P53에서 다시 바뀌었다(build_condition_link 입력 purpose·도구 설명, 링크 해시 &purpose=, persona 규칙 ID 목록) */
export const MCP_BUNDLE_VERSION_P53 = 'b65de527d087';
/** P54에서 다시 바뀌었다(get_complex 입력 purpose·facts_for_ai.purpose_view·도구 설명 두 문장, persona-rules.json 읽음) */
export const MCP_BUNDLE_VERSION_P54 = 'b3347061eeb5';
/** P55에서 다시 바뀌었다(유형 칩 3개 판정·조건 칸, 도구 설명 유형 줄·업무용·주거용 문장) */
export const MCP_BUNDLE_VERSION_P55 = '4eb41c6bc7a2';
/** P56 커밋 1(D191 2문장째·D192 이 동에 걸린 고시 규칙 — get_complex purpose_view가 gosi.json을 읽음) */
export const MCP_BUNDLE_VERSION_P56A = '11de6810fafc';
/** P56 커밋 2(get_complex answers·variant_applied·my_case_variants) */
export const MCP_BUNDLE_VERSION_P56 = 'dcd454667e81';
/** P57(get_complex facts_for_ai.media — 평면도·주변 사업 조감도 출처 링크, complex-floorplans.json 읽음 · 동 단위 고시 근거 링크 보충) */
export const MCP_BUNDLE_VERSION_P57 = 'a9bbaac87095';
/** P58 커밋 1(금지어 기회·차익·오를 + 단어 경계 규칙 — MCP 결과 문장 검사가 같은 wording.ts를 씀) */
export const MCP_BUNDLE_VERSION_P58A = '6ad5ec2098bb';
/** P58 커밋 2(get_complex facts_for_ai.land_price — 유무·연도·출처·확인 상태, 값 없음 · 도구 설명 문장 · complex-land-price.json 읽음) */
export const MCP_BUNDLE_VERSION_P58 = '9fc67727eaab';
/** P59F(D223 금지어 예외를 사유·승인 있는 영구 예외 목록으로 — MCP 결과 문장 검사가 같은 wording.ts를 씀, 동작 같음) */
export const MCP_BUNDLE_VERSION_P59F = 'ccf3bc0b3863';
/** P60 커밋 ①(묶음에 들어가는 future/model.ts에 계획 모형 화면 규칙이 더해져 원본 해시만 바뀜 — 도구 동작 같음, 묶음 크기 265.5KB 그대로) */
export const MCP_BUNDLE_VERSION_P60A = '29815912a72c';
/** P60 커밋 ②(get_complex facts_for_ai.plan_massing — 계획 모형 유무·단계·동 수·최고층·출처, 좌표 없음 · massing/index.json 읽음 · 카드 문구 한 줄) */
export const MCP_BUNDLE_VERSION_P60B = 'd5098d2e921d';
/** P61-1 커밋 ①(plan_massing.plan_stage · 도구 설명에 계획 단계 · 카드 계획 단계 문구) */
export const MCP_BUNDLE_VERSION_P61A = 'ffe3129dba9b';
/** P61-1 커밋 ②(묶음에 들어가는 future/model.ts에 동 이름 규칙 — 도구 동작 같음) */
export const MCP_BUNDLE_VERSION_P61B = '9a22b6752c37';
/** P62 커밋 ②(get_complex facts_for_ai.transit — 가까운 역 2곳·직선 m·걷는 분 · 도구 설명 한 문장 · complex-transit.json 읽음) */
export const MCP_BUNDLE_VERSION_P62B = 'd127f9eccea1';
/** P62 커밋 ③(묶음에 들어가는 config/station.ts에 카드 줄임 문구 한 줄 — 도구 동작 같음) */
export const MCP_BUNDLE_VERSION_P62 = '03c6a0459475';
/** P61-2 커밋 ①(D240 층수 출처 site_plan '배치도 표기' — plan_massing.floors_by_source에 칸 하나) */
export const MCP_BUNDLE_VERSION_P612 = 'a25cafda9e0d';
/** P63-2 커밋 ①(묶음에 들어가는 purposeViewCopy.ts가 면책 문장을 가져옴 — 카드 문구만, 도구 동작·purpose_view.note 같음) */
export const MCP_BUNDLE_VERSION_P632 = 'e31d2cb79e10';
/** A01-1(D269 사이트 주소 PUBLIC_SITE_URL 한 곳 — 링크·연결 코드·자료 받기 기본값이 원본 운영 주소 대신 로컬 개발 주소(D270 포트), 도구 동작 같음) */
export const MCP_BUNDLE_VERSION_A011 = 'd04e18cbcdfe';
/** A01-2(D268 조건 링크가 여는 경로 `/` → `/pro` — domain/conditionLink.ts LINK_PATH, 도구 결과는 링크 앞부분만 다름. 묶음에 들어가는 api/_lib/ports.ts의 화면 검사 포트 범위 4200~4209도 포함) */
export const MCP_BUNDLE_VERSION_A012 = 'bdd1c813f24e';
/** A02-2(묶음에 들어가는 engine/conditions/types.ts의 이력 출처 Via에 'intake' 하나 — 타입만, 묶은 코드·도구 동작 같음) */
export const MCP_BUNDLE_VERSION_A022 = 'aa53c513ad81';
/** A03-2(D283 기본 사실·가까운 역·공시지가 유무·조감도·계획 모형 요약을 사실 묶음 한 곳 engine/facts/records.ts에서 — 옮기기만, get_complex 출력은 골든 6곳 글자 단위로 같음) */
export const MCP_BUNDLE_VERSION_A032 = '85ce48902385';
/** A03b-3(D290 관리비 안내 한 줄 facts_for_ai.fees + 도구 설명 한 줄 — 값은 담지 않음, 골든 차이는 그 줄뿐 tests/mcp/golden-diff) */
export const MCP_BUNDLE_VERSION_A03B3 = '5f0d09e33318';
/** A05-1(묶음에 들어가는 lib/money.ts에 어림 표기 함수 formatEokApprox 하나 더함 — MCP 도구는 쓰지 않음, 도구 동작 같음) */
export const MCP_BUNDLE_VERSION_A051 = '8490b9545bf5';
/** A07b B-3(D321 domain/countData의 regulationOfFor 몸통을 domain/regulationOf로 옮김 — 내용 그대로, countData가 다시 내보냄, 도구 동작 같음) */
export const MCP_BUNDLE_VERSION_A07B = '5a66141c27ea';
/** DS8 ③(D520 묶음에 들어가는 features/map/api/map.ts 형식 파일에서 옛 화면 React Query 훅을 지움 — 원본 해시만, 묶은 코드·도구 동작 같음) */
export const MCP_BUNDLE_VERSION_DS8C = '7353efc3f903';
/** DS8 ④(D521 complex-points.json에 채운 필지 도형 중심 60곳 — 점 출처 area_center, get_complex point_basis에 값 하나 · D522 조건 링크 경로 `/pro` → `/import`) */
export const MCP_BUNDLE_VERSION_DS8D = 'ad629e65e386';
/** DS9 P0(D526 DS8 ③ 되돌림 — 묶음에 들어가는 features/map/api/map.ts에 옛 화면 React Query 훅이 돌아옴, 원본 해시만, 도구 동작 같음) */
export const MCP_BUNDLE_VERSION_DS9P0 = 'dfe10e2dbd6e';
/** DS10 S3(D530 src/mcp/protocol.ts — 2026-07-28 규격·server/discover·Origin 확인·도구 8초. 도구 결과 같음) */
export const MCP_BUNDLE_VERSION_DS10S3 = 'd3564fd5d6da';
/**
 * DS10 S4(D531)부터 고정값이 아니라 **저장소 묶음 머리(원본 해시 + 사실 자료 해시)에서 계산**한다 — 사실 자료(단지 마스터)가 바뀌어도
 * 이 파일을 고치지 않는다(build:mcp가 다시 묶으면 맞음). 묶음이 오래됐는지는 verify 첫 단계 build:mcp --check가 본다.
 */
/**
 * DS14-B B-pre(D628) **고정값** — 지금 운영 MCP 묶음 버전(DS12-C0 D597에서 올린 값). 계산값(MCP_BUNDLE_VERSION)이 이것과 다르면
 * tests/ds14/b-mcp-pin이 실패한다(코드든 단지 마스터든 묶음 입력이 바뀌면 버전이 바뀜). 바꿀 때는 DECISIONS에 D번호를 적고 이 값을 고친다.
 * 주의: `/api/health`의 `bundleVersion`은 **서버 묶음**(api/_lib/serverBundle.js) 버전이라 이 값과 다르다.
 */
export const MCP_BUNDLE_VERSION_PINNED = 'c157ec181f17';
export const MCP_BUNDLE_VERSION: string = bundleVersionFromCode(fs.readFileSync(path.resolve(__dirname, '../../api/_lib/mcpBundle.js'), 'utf8')) ?? 'unknown';
