# 문장 다듬기 (DS5-1 G, 2026-12-03)

기준: 문장은 **주어·서술어가 있는 해요체 완결 문장**, 명사로 끝나는 문장 금지(`필요`·`가능`·`확인 중` → `받아야 해요`·`할 수 있어요`·`확인하고 있어요`).
제목·버튼·배지·칩은 짧은 이름꼴 허용(단, 반쯤 문장인 제목 금지). 한 줄이 길어지면 문법을 깎지 않고 내용을 덜어냄. 금지어·'확인 불가 ?'·'확인 전' 규칙 그대로.

## 1. 조사 범위와 방법

- 범위(D464): **새 디자인 화면 문구 전부** — `src/copy/plain*.ts`(plain·plainHome·plainLogin·plainImport·plainList·plainDetail·plainCheck·plainZoning) + 새 화면 코드에 직접 쓴 글(`src/app/v2/**`·`src/ui/**`).
  옛 `/pro` 화면(`src/pages`·`src/features`·`src/components`)은 DS8에서 내리는 화면이라 이번 범위 밖.
- 방법: ① 문구 파일의 따옴표 글 **704개**를 뽑아 끝 말(필요·가능·예정·에서·하면·중·전·후·기준·함·됨·임·음)로 거른 **30개**를 한 줄씩 판정
  ② 새 화면 코드의 한글 글자 줄을 훑음(직접 쓴 글 1곳) ③ 새 검사 `copy:sentence`(아래 4절)로 새 디자인 화면 47개 × 모바일·데스크톱을 그려 문장 자리를 봄.

## 2. 고친 문구 (30줄 — 같은 글을 두 자리가 쓰는 줄 포함 32자리)

| 위치 | 지금 문구 | 고친 문구 | 이유 |
|---|---|---|---|
| plainList `regBadge` | 살 때 구청 허가 필요 | 살 때 구청 허가를 받아야 해요 | 명사 끝(영현 예시) |
| plainList `permitCaution`·`cond.outside_land_permit.no` | 살 때 구청 허가가 필요해요 | 살 때 구청 허가를 받아야 해요 | 같은 뜻 세 가지 → 한 글(`PERMIT_SENTENCE`) |
| plainList `more.reg` | (3줄) …·사기 전에 구청 허가를 받아야 해요·… | (2줄) 같은 문장 줄 뺌 | 제목과 같은 뜻 두 번 |
| plainList `whyRest` | 나머지는 자세히 보기에서 | 나머지는 '자세히 보기'에서 볼 수 있어요 | 서술어 없음(영현 예시) |
| plainList `lensNote` | 목록은 그대로예요 | 보는 기준만 바뀌고 목록 순서는 그대로예요 | 맥락 없이 뜻이 안 통함(영현 예시) |
| plainList `more.lens` | 보는 관점만 바뀌어요, 목록은 그대로예요 | 고른 사람에게 중요한 점을 앞에 보여 줘요 | 제목과 같은 뜻 두 번 → 더보기는 다른 내용 |
| plainList `lensTitle` | 누구 기준? | 누구 기준으로 볼까요? | 반쯤 문장인 제목 |
| plainList `legendReg` | 빨간 테두리 = 허가가 필요한 곳 | 빨간 테두리는 살 때 허가가 필요한 곳이에요 | 기호(=)로 이은 명사 끝 |
| plainList `loading` | 단지를 찾는 중 | 단지를 찾고 있어요 | 명사 끝 |
| plainList `heartFull` | 찜은 30곳까지예요 | 찜은 30곳까지 할 수 있어요 | 뜻이 모자람 |
| plainList `layersOpen`·`layersTitle` | 지도에 보기 | 지도에 같이 보기 | 상세 박스 이름과 한 가지로 |
| plainList `builtAgo`(F) | 지은 지 18년 | 18년 됐어요 | D456 건물 나이 한 함수 |
| plainDetail `info.built`(F) | 지은 지 8년 | 2018년에 지었어요 · 8년 됐어요 | D456(영현 지시) |
| plainDetail `checkTitle` | 확인을 요청하면 | 확인을 요청하면 이런 걸 알려 드려요 | 반쯤 문장(영현 예시) |
| plainDetail `summaryNone` | 조건을 넣으면 내 조건과 견줘 봐요 | 조건을 넣으면 내 조건과 견줘 볼 수 있어요 | 명령처럼 읽힘 |
| plainDetail `watch.noCond` | 조건 넣기 전 | 조건을 넣기 전이에요 | 명사 끝 |
| plainDetail `watch.loading` | 찜한 단지를 불러오는 중 | 찜한 단지를 불러오고 있어요 | 명사 끝 |
| plainDetail 옛 `priceNone`·`stationNone`·`near.*`(F) | 가격 자료가 아직 없어요 · 가까운 역 확인 불가 ? · … | (지움) | 정보 박스·가격 구역으로 옮김 |
| plain `detail.more.regulation.title` | 살 때 구청 허가가 필요한 곳 | 살 때 구청 허가를 받아야 하는 곳이에요 | 명사 끝 |
| plain `detail.more.regulation.bullets[0]` | 정식 이름: 토지거래허가구역 | 정식 이름은 토지거래허가구역이에요 | 기호(:)로 이은 명사 |
| plain `detail.more.price.bullets[0]` | 국토교통부 실거래가 기준 | 국토교통부 실거래가를 기준으로 해요 | 명사 끝 |
| plain `devSample.more.bullets[1]` | 예산 위쪽까지 여유 있음 | 예산 위쪽까지 여유가 있어요 | 명사 끝(-음) |
| plain `home.countWait` | 맞는 단지를 세는 중 | 맞는 단지를 세고 있어요 | 명사 끝(copy:sentence가 잡음) |
| plainCheck `sending` | 보내는 중 | 보내고 있어요 | 명사 끝 |
| plainCheck `me.via.other` | 로그인함 | 로그인했어요 | 명사 끝(-함) |
| plainCheck `detail.steps[1]` | 확인 중 | 확인 | 단계 이름표는 짧은 이름꼴로(접수 · 확인 · 결과) |
| plainCheck `detail.item.queued` | 확인 기다리는 중 | 확인을 기다리고 있어요 | 명사 끝(copy:sentence가 잡음) |
| plainLogin `emailMore` | 카카오 계정이 없으면 | 카카오 계정이 없나요? | 반쯤 문장 |
| QuestionsV2 진행 표시(읽기 프로그램) | 답함 · 지금 질문 · 아직 | 답했어요 · 지금 질문이에요 · 아직이에요 | 명사 끝 |
| plainZoning `info.built`(F 초안) | (지은 지 8년) | builtText로 합침 | 같은 뜻 두 곳 |

## 3. 그대로 둔 문구 (판정)

| 위치 | 문구 | 까닭 |
|---|---|---|
| plainList `reasons.REG` | 살 때 구청 허가가 필요한 곳이에요 | 완결 문장 + DS4 지시 이유 표 그대로(시험이 고정) |
| plainHome·plainLogin `title` | 조건만 말하면 / 강남 아파트를 찾아드려요 | 두 줄로 나눈 한 문장(제목) |
| plain `chips.new_5y`·`semi_new_10y` | 지은 지 5년 안 · 지은 지 10년 안 | 조건 칩 이름(칩은 짧은 이름꼴 허용) |
| plain 선택지 | 학교 가기 전 · 상관없음 · 집 쓰임 | 선택지 이름표(칩) |
| plainImport | 찾음 · 못 찾음 · 추측 | 상태 배지 |
| plainCheck `detail.title`·`requested` | 확인 요청 · 요청 | 제목·이름표 |
| 상태 글 | 확인 불가 · 확인 전 | 서비스 규칙의 고정 표시(배지) |
| plainZoning `sourceLine` | … · 2026년 10월 기준 | 출처 이름표(ⓘ 안 짧은 꼴) |
| 설명 문장 틀 T09·T24 | {year}년 준공, 준공 후 {age}년이에요. | D311이 정한 문장(완결 문장, 시험이 고정) |

## 4. 새 검사 `npm run copy:sentence` (verify 마지막 단계, D462)

- 화면 = copy:plain·copy:budget과 같은 새 디자인 화면 목록(`V2_SCREENS`, 47개 × 모바일·데스크톱).
- 문장 자리 = p·li·설명·카드 줄·보조 줄·정보 줄. 제목(h1~h3·박스 제목)·버튼·배지·칩·메뉴·데이터 이름은 보지 않음.
- 끝이 `필요`·`가능`·`예정`·`에서`·`하면`·`중`이면 실패(" · "로 이은 줄은 마지막 조각, 물음표·마침표는 뗌). 예외는 `src/copy/sentence.ts SENTENCE_EXCEPTIONS` 한 곳(글 + 까닭) — 지금 0개.
- 처음 돌렸을 때 걸린 글 4개("맞는 단지를 세는 중"·"확인 기다리는 중"·단계 "확인 중" 두 꼴) → 2절대로 고침.

## 5. 글자 한도

더보기 줄 한도(25자)는 **올리지 않았다**(D463) — 고친 문장이 모두 25자 안(가장 긴 더보기 줄 "국토교통부 실거래가를 기준으로 해요" 16자, 공백 제외).
