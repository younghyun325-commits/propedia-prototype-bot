# 5초 테스트 — 홈 · 질문 · AI 결과 (DS3)

영현 님이 팀원 3명에게 한 장씩 **5초만** 보여 주고 바로 가린 뒤 묻는다. 부동산을 모르는 사람이 "여기서 뭘 하면 되는지" 아는지 본다.

## 질문(한 장마다 같은 질문 하나)

> **"이 화면에서 무엇을 할 수 있나요?"**

답을 그대로 적는다(고쳐 주거나 설명하지 않는다). 세 사람 중 둘 이상이 아래 "기대하는 답"과 같은 뜻이면 통과.

## 보여 줄 장면

캡처는 `npm run build:review` 뒤 `REVIEW_ONLY=ds3-home|ds3-start|ds3-import npm run review:screens`가 찍은 그림(docs/screens/ds3/). 휴대폰은 402, 컴퓨터는 1440.

| # | 장면 | 휴대폰 그림 | 컴퓨터 그림 | 기대하는 답 |
|---|---|---|---|---|
| 1 | 홈(첫 방문) | `docs/screens/ds3/home-first-402.png` | `docs/screens/ds3/home-first-1440.png` | "강남 아파트를 찾는다 · 질문에 답하거나 AI 대화를 가져오거나 직접 고른다" |
| 2 | 질문(쓸 수 있는 돈) | `docs/screens/ds3/start-q2-cash-402.png` | `docs/screens/ds3/start-q2-cash-1440.png` | "가진 돈을 고른다 · 다음으로 넘어간다(또는 건너뛴다)" |
| 3 | AI 대화 결과 | `docs/screens/ds3/import-understood-402.png` | `docs/screens/ds3/import-understood-1440.png` | "AI가 알아낸 조건을 확인한다 · 틀리면 고치고 맞으면 단지를 본다" |
| 4 | 지도 + 목록(DS4) | `docs/screens/ds4/list-selected-402.png` | `docs/screens/ds4/list-selected-1440.png` | "내 조건에 맞는 단지들이 지도와 목록에 있다 · 하나를 고르면 그 단지 가격·맞는 정도를 보고 담거나 자세히 본다" |

## 기록 칸

| 장면 | 팀원 1 | 팀원 2 | 팀원 3 | 통과? |
|---|---|---|---|---|
| 1 홈 | | | | |
| 2 질문 | | | | |
| 3 AI 결과 | | | | |
| 4 지도 + 목록 | | | | |

통과하지 못한 장면은 답을 그대로 붙여 주시면 다음 단계(DS4)에서 문구·배치를 고친다.
