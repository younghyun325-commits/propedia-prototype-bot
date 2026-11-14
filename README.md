# Propedia Front — 투자 분석 플로우

서버 없는 정적 사이트(Vite + React + TypeScript). 사용자가 입력한 값은 브라우저 localStorage에만 저장된다.

## 실행

Node 20 이상이 필요하다.

```bash
npm install
npm run dev       # 개발 서버 (먼저 rules.yaml을 검증해 rules.json을 만든다)
npm test          # Vitest
npm run build     # 타입 검사 + 빌드 → dist/
npm run preview   # 빌드 결과 미리보기
npm run lint
```

- 분석 화면: http://localhost:5173/analyze/conditions
- 룰 확인(개발용): http://localhost:5173/dev/rules

## 규제·비율 값(rules.yaml) 고치는 방법

1. `data-src/rules.yaml`을 연다. 이 파일이 유일한 원본이다. 코드에 비율을 직접 쓰지 않는다.
2. 각 행의 필드:
   - `rule_key`, `version`, `category`, `label`, `condition`(객체), `value`(객체 또는 null), `unit`
   - `effective_from`, `effective_to`(없으면 null) — `YYYY-MM-DD`
   - `source_title`, `source_url`(없으면 null), `checked_on`, `verified`, `note`
3. `unit`과 `value` 형식:

   | unit           | value                                                                                                                                                     |
   | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `ratio`        | `{ ratio: 0.40 }`                                                                                                                                         |
   | `pp`           | `{ pp: 3.0 }`                                                                                                                                             |
   | `man_won`      | `{ bands: [{ max_price_man: 150000, cap_man: 60000 }, ..., { max_price_man: null, cap_man: 20000 }] }` — 만 원, 경계 "이하" 포함, 오름차순, 마지막만 null |
   | `blocked`      | `{ blocked: true, message: "..." }`                                                                                                                       |
   | `assumption`   | `{ term_months: 60, rate: 0.06, repay: annuity }`                                                                                                         |
   | `region_codes` | `{ sido: ['11'], sgg_extra: [] }`                                                                                                                         |

4. 원문으로 값을 확인했으면 `value`를 넣고 `verified: true`, `checked_on`을 확인한 날로, `source_url`을 채운다.
   확인 전이면 `verified: false`. 값을 모르면 `value: null`, `note: 원문 확인 필요`.
5. 규제가 바뀌면 기존 행을 고치지 말고 같은 `rule_key`로 `version`을 올린 새 행을 추가하고,
   이전 행의 `effective_to`를 바뀌기 전날로 채운다.
6. `npm run build:rules`로 검증한다. 틀리면 "N번째 행(rule_key)의 '필드' 필드: 이유"가 출력된다.
   통과하면 `public/data/rules.json`이 다시 만들어진다. 이 파일도 함께 커밋한다.
7. `npm run dev` 후 `/dev/rules`에서 기준일을 바꿔 가며 결과를 확인한다.

## 아파트 추정 시세(P6)

```bash
npm run build:estimates        # 시점 지수 + 단지×평형대 추정 → public/data/gangnam/index.json·estimates.json
npm run backtest:estimates     # 최근 3개월 백테스트(공시가격 미사용) → evals/price_backtest.md·json
```

- 결과는 "추정 시세 범위(하한·중심·상한)"와 "신뢰도 A/B/C"다. 확인 화면: http://localhost:5173/dev/estimates
- `npm run fetch:gangnam` 끝에 build:estimates가 붙어 있다.
- 공시가격 열 배치 확정(직접 대조): `npm run confirm:official -- --make`로 `data-src/manual/official-apt-check.yaml` 양식을 만들고,
  부동산공시가격알리미 값을 채운 뒤 아래를 한 번에 실행한다.

```bash
npm run confirm:official && npm run load:official && npm run build:estimates && npm run backtest:estimates -- --official=on
```

## 문서

- `CLAUDE.md` — 원칙, 구조, 작업 단위와 작업 기록
- `HUMAN_TODO.md` — 사람이 해야 할 일(원문 대조, 저장소·배포 연결)
