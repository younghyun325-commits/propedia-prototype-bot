# 추정가 다시 만들기 (DS14-C)

추정가는 이 PC에서 계산하고 **결과만** 커밋해요. 호 단위 공시가격·공시가격 ㎡당 값은 커밋하지 않아요(H-67).

## 순서

1. (공시가격을 새 해로 받을 때만) `npm run fetch:pubprice -- --year <연도>` — 키 이름 `VWORLD_API_KEY`(값은 .env.local, 출력하지 않음). 원본은 git 밖에 남아요.
2. `npm run build:pubprice` · `npm run build:pubprice-trend` — 평형 묶음 중위값만 만들어요.
3. `npm run build:estimates-recent` — data/rules/estimate.yaml을 읽고 아래 세 파일을 써요.
   - public/data/gangnam/complex-estimate.json(칩별 추정가·범위·방법 값 — 사이드바 자세히)
   - public/data/gangnam/complex-estimate-card.json(평형대별 추정가 — 카드·머리)
   - docs/pricing/BACKTEST.md(되돌려 맞추기 표)
4. `npm run build:estimates-recent -- --check`(verify에 들어 있음) — 결과가 자료와 다르거나 아파트 되돌려 맞추기 오차율 중위값이 10%를 넘으면 실패해요.

네트워크를 쓰는 단계는 1번뿐이에요. 2~4번은 저장소 안 파일만 읽어요. 실행 시각을 파일에 적지 않아 같은 자료면 같은 결과예요.

## 상수를 바꿀 때

data/rules/estimate.yaml만 고쳐요. 값마다 status·source·checked_on이 있어야 하고, status가 unverified인 상수에 기대는 방법은 꺼야 해요(빌드가 막음).
