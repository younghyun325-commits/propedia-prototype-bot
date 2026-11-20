# P28 글자 배율·패널 너비 검사

`npm run review:screens`가 시나리오 1로 화면마다 폭 900·1280·1440 × 글자 배율 1·1.125·1.25 × 패널(기본·좁게·넓게, 지도는 인스펙터 접힘도)에서
문서 가로 넘침·창 밖으로 나간 요소(가로 스크롤 상자 안 제외)를, 지도(S13)에서는 탭 라벨이 한 줄인지(Range 줄 수·높이)를 본다. 지도는 단지를 하나 고른 상태(`?sel=cx:…`).

검사 468건 · 넘침 또는 넘는 요소 3건 · 두 줄 탭 0건 · 지도 탭 줄이 가로로 넘침(흐린 가장자리) 10/36건

## 문제 있는 조합

| 화면 | 폭 | 배율 | 패널 | 넘침 | 넘는 요소 | 두 줄 탭 |
| --- | ---: | ---: | --- | --- | --- | --- |
| S08 | 900 | 1.25 | wide | 예 | button · rounded-control p-2 hover:bg-surface · 34/902 | - |
| S12 | 900 | 1.125 | wide | 아니오 | fieldset · absolute z-20 mt-1 w-64 space-y-1 rounded-control border border-border bg-white  · 256/910 | - |
| S12 | 900 | 1.25 | wide | 아니오 | div · inline-flex rounded-control bg-surface p-1 ring-1 ring-border · 430/907<br>fieldset · absolute z-20 mt-1 w-64 space-y-1 rounded-control border border-border bg-white  · 256/920<br>label · flex items-center gap-2 · 230/907 | - |

## 지도(S13) 탭

"P27 모양이면 두 줄" = 같은 화면에서 좌측 패널 탭을 P27 모양(nowrap·shrink-0·가로 스크롤 없음)으로 잠깐 되돌려 잰 결과(원인 확인용).

| 폭 | 배율 | 패널 | 탭 수 | 두 줄 탭 | 탭 줄 가로 넘침 | P27 모양이면 두 줄 |
| ---: | ---: | --- | ---: | --- | --- | --- |
| 900 | 1 | default | 6 | - | 아니오 | - |
| 900 | 1.125 | default | 6 | - | 아니오 | - |
| 900 | 1.25 | default | 6 | - | 아니오 | - |
| 900 | 1 | narrow | 6 | - | 아니오 | - |
| 900 | 1.125 | narrow | 6 | - | 아니오 | - |
| 900 | 1.25 | narrow | 6 | - | 아니오 | - |
| 900 | 1 | wide | 6 | - | 아니오 | - |
| 900 | 1.125 | wide | 6 | - | 아니오 | - |
| 900 | 1.25 | wide | 6 | - | 아니오 | - |
| 900 | 1 | inspector_collapsed | 6 | - | 아니오 | - |
| 900 | 1.125 | inspector_collapsed | 6 | - | 아니오 | - |
| 900 | 1.25 | inspector_collapsed | 6 | - | 아니오 | - |
| 1280 | 1 | default | 5 | - | 아니오 | - |
| 1280 | 1.125 | default | 5 | - | 아니오 | - |
| 1280 | 1.25 | default | 5 | - | 예 | 이 동 |
| 1280 | 1 | narrow | 5 | - | 예 | 이 동 |
| 1280 | 1.125 | narrow | 5 | - | 예 | 이 동 |
| 1280 | 1.25 | narrow | 5 | - | 예 | 이 동 |
| 1280 | 1 | wide | 5 | - | 아니오 | - |
| 1280 | 1.125 | wide | 5 | - | 아니오 | - |
| 1280 | 1.25 | wide | 5 | - | 아니오 | - |
| 1280 | 1 | inspector_collapsed | 5 | - | 아니오 | - |
| 1280 | 1.125 | inspector_collapsed | 5 | - | 아니오 | - |
| 1280 | 1.25 | inspector_collapsed | 5 | - | 예 | 이 동 |
| 1440 | 1 | default | 5 | - | 아니오 | - |
| 1440 | 1.125 | default | 5 | - | 아니오 | - |
| 1440 | 1.25 | default | 5 | - | 예 | 이 동 |
| 1440 | 1 | narrow | 5 | - | 예 | 이 동 |
| 1440 | 1.125 | narrow | 5 | - | 예 | 이 동 |
| 1440 | 1.25 | narrow | 5 | - | 예 | 이 동 |
| 1440 | 1 | wide | 5 | - | 아니오 | - |
| 1440 | 1.125 | wide | 5 | - | 아니오 | - |
| 1440 | 1.25 | wide | 5 | - | 아니오 | - |
| 1440 | 1 | inspector_collapsed | 5 | - | 아니오 | - |
| 1440 | 1.125 | inspector_collapsed | 5 | - | 아니오 | - |
| 1440 | 1.25 | inspector_collapsed | 5 | - | 예 | 이 동 |
