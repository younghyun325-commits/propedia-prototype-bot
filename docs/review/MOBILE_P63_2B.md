# P63-2b 모바일(결정 B) — 가로 스크롤·핵심 동작

`npm run build:review && REVIEW_ONLY=p632b npm run review:screens`. 시나리오 1(기준), 실제 미래 사업 자료(검사 키), `mobile: true` 흉내. 캡처 docs/screens/p63/mobile-*.png.
가로 스크롤 = 문서 폭(`scrollWidth`·`innerWidth` 중 큰 값) > 기기 폭(`screen.width`) — `mobile: true`에서는 내용이 넓으면 창이 넓어지고 화면이 축소돼 보여서. 44px 미만 누름 칸은 정보(보이는 것만 셈, 바꾸지 않은 카드 안 칸·지도 위 배지 포함).
캡처 파일은 390×844 전 장면과 다른 폭의 첫 화면만 남긴다(나머지 장면은 재기만).

| 캡처 | 장면 | 결과 | 잰 값 |
|---|---|---|---|
| p63/mobile-390x844-01-first.png | 390x844 첫 화면(구 전체) | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 18개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-390x844-02-conditions.png | 390x844 내 조건 패널 | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 31개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-390x844-03-eunma.png | 390x844 대치동 · 은마 카드 | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 12개(sheet-handle 388×24, flow-card-1-toggle 338×23, favorite-star 32×32, dash-sec-transit-head 338×36, dash-sec-purpose-head 338×36 …) |
| p63/mobile-390x844-04-3d.png | 390x844 3D | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 12개(sheet-handle 388×24, flow-card-1-toggle 338×23, favorite-star 32×32, dash-sec-transit-head 338×36, dash-sec-purpose-head 338×36 …) |
| p63/mobile-390x844-05-plan.png | 390x844 계획대로 지어지면 | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 14개(future-label 93×21, future-label 93×21, sheet-handle 388×24, flow-card-1-toggle 338×23, favorite-star 32×32 …) |
| p63/mobile-390x844-06-layers.png | 390x844 레이어 탭 | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 11개(sheet-handle 388×24, overlap-switch 356×39, interest-only-switch 356×39, auto-layers-switch 332×23, layer-app-zones-toggle 13×13 …) |
| p63/mobile-390x844-07-disclaimer.png | 390x844 면책 더 알아보기 | 통과 | 문서 폭 390/390px · 44px 미만 누름 칸 16개(sheet-handle 388×24, overlap-switch 356×39, interest-only-switch 356×39, auto-layers-switch 332×23, layer-app-zones-toggle 13×13 …) |
| p63/mobile-844x390-01-first.png | 844x390 첫 화면(구 전체) | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 26개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-844x390-02-conditions.png | 844x390 내 조건 패널 | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 38개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-844x390-03-eunma.png | 844x390 대치동 · 은마 카드 | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 10개(rail-dong 36×36, rail-favorites 36×36, rail-projects 36×36, rail-layers 36×36, flow-card-1-toggle 348×23 …) |
| p63/mobile-844x390-04-3d.png | 844x390 3D | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 10개(rail-dong 36×36, rail-favorites 36×36, rail-projects 36×36, rail-layers 36×36, flow-card-1-toggle 348×23 …) |
| p63/mobile-844x390-05-plan.png | 844x390 계획대로 지어지면 | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 12개(future-label 93×21, future-label 93×21, rail-dong 36×36, rail-favorites 36×36, rail-projects 36×36 …) |
| p63/mobile-844x390-06-layers.png | 844x390 레이어 탭 | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 9개(left-tab-dong 42×37, left-tab-favorites 42×37, left-tab-projects 72×37, left-tab-layers 55×37, left-collapse 28×28 …) |
| p63/mobile-844x390-07-disclaimer.png | 844x390 면책 더 알아보기 | 통과 | 문서 폭 844/844px · 44px 미만 누름 칸 10개(left-tab-dong 42×37, left-tab-favorites 42×37, left-tab-projects 72×37, left-tab-layers 55×37, left-collapse 28×28 …) |
| p63/mobile-430x932-01-first.png | 430x932 첫 화면(구 전체) | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 18개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-430x932-02-conditions.png | 430x932 내 조건 패널 | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 31개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-430x932-03-eunma.png | 430x932 대치동 · 은마 카드 | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 13개(sheet-handle 428×24, flow-card-1-toggle 378×23, favorite-star 32×32, dash-sec-transit-head 378×36, dash-sec-purpose-head 378×36 …) |
| p63/mobile-430x932-04-3d.png | 430x932 3D | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 13개(sheet-handle 428×24, flow-card-1-toggle 378×23, favorite-star 32×32, dash-sec-transit-head 378×36, dash-sec-purpose-head 378×36 …) |
| p63/mobile-430x932-05-plan.png | 430x932 계획대로 지어지면 | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 15개(future-label 93×21, future-label 93×21, sheet-handle 428×24, flow-card-1-toggle 378×23, favorite-star 32×32 …) |
| p63/mobile-430x932-06-layers.png | 430x932 레이어 탭 | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 15개(sheet-handle 428×24, overlap-switch 396×39, interest-only-switch 396×39, auto-layers-switch 372×23, layer-app-zones-toggle 13×13 …) |
| p63/mobile-430x932-07-disclaimer.png | 430x932 면책 더 알아보기 | 통과 | 문서 폭 430/430px · 44px 미만 누름 칸 17개(sheet-handle 428×24, overlap-switch 396×39, interest-only-switch 396×39, auto-layers-switch 372×23, layer-app-zones-toggle 13×13 …) |
| p63/mobile-932x430-01-first.png | 932x430 첫 화면(구 전체) | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 49개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-932x430-02-conditions.png | 932x430 내 조건 패널 | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 62개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-932x430-03-eunma.png | 932x430 대치동 · 은마 카드 | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 31개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-932x430-04-3d.png | 932x430 3D | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 32개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-932x430-05-plan.png | 932x430 계획대로 지어지면 | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 34개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-932x430-06-layers.png | 932x430 레이어 탭 | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 28개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-932x430-07-disclaimer.png | 932x430 면책 더 알아보기 | 통과 | 문서 폭 932/932px · 44px 미만 누름 칸 28개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-768x1024-01-first.png | 768x1024 첫 화면(구 전체) | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 55개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-768x1024-02-conditions.png | 768x1024 내 조건 패널 | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 69개(dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22, dong-badge 56×22 …) |
| p63/mobile-768x1024-03-eunma.png | 768x1024 대치동 · 은마 카드 | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 40개(area-badge 16×16, area-badge 16×16, area-badge 16×16, area-badge 16×16, area-badge 16×16 …) |
| p63/mobile-768x1024-04-3d.png | 768x1024 3D | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 21개(rail-dong 36×36, rail-favorites 36×36, rail-projects 36×36, rail-layers 36×36, flow-card-1-toggle 348×23 …) |
| p63/mobile-768x1024-05-plan.png | 768x1024 계획대로 지어지면 | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 23개(future-label 93×21, future-label 93×21, rail-dong 36×36, rail-favorites 36×36, rail-projects 36×36 …) |
| p63/mobile-768x1024-06-layers.png | 768x1024 레이어 탭 | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 21개(left-tab-dong 42×37, left-tab-favorites 42×37, left-tab-projects 72×37, left-tab-layers 55×37, left-collapse 28×28 …) |
| p63/mobile-768x1024-07-disclaimer.png | 768x1024 면책 더 알아보기 | 통과 | 문서 폭 768/768px · 44px 미만 누름 칸 22개(left-tab-dong 42×37, left-tab-favorites 42×37, left-tab-projects 72×37, left-tab-layers 55×37, left-collapse 28×28 …) |
| p63/mobile-1024x768-01-first.png | 1024x768 첫 화면(구 전체) | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 69개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-1024x768-02-conditions.png | 1024x768 내 조건 패널 | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 83개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-1024x768-03-eunma.png | 1024x768 대치동 · 은마 카드 | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 76개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-1024x768-04-3d.png | 1024x768 3D | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 40개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-1024x768-05-plan.png | 1024x768 계획대로 지어지면 | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 42개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-1024x768-06-layers.png | 1024x768 레이어 탭 | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 39개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |
| p63/mobile-1024x768-07-disclaimer.png | 1024x768 면책 더 알아보기 | 통과 | 문서 폭 1024/1024px · 44px 미만 누름 칸 40개(dash-logo 71×27, dash-search 64×30, top-regulation-chip 67×28, top-regulation-chip 67×28, top-regulation-chip 67×28 …) |

장면 42개 · 문제 0건.
