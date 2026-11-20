# P30 지도 규제 칩 줄·인스펙터 규제 화면

`npm run review:screens`(또는 `REVIEW_ONLY=p30`)가 시나리오 1 지도(단지 하나 고름)에서 잰다. 캡처는 docs/screens/review/p30-*.png(git에 넣지 않음).
검사: 칩 3개·칩 높이 32px 이하(한 줄), 칩 줄이 좌측 패널·인스펙터·동 칩 줄·인스펙터 접기 버튼·지도 버튼과 겹치지 않음, 문서 가로 넘침 없음,
칩이 가려지면 흐린 가장자리, 칩을 누르면 그 규제의 인스펙터 화면.

| 캡처 | 창 | 배율 | 칩 줄(좌·우) | 칩 높이 | 가려진 칩 | 흐린 가장자리 | 인스펙터 | 문제 |
| --- | ---: | ---: | --- | --- | --- | --- | --- | --- |
| p30-reg-chips-1280-x1.png | 1280 | 1 | 284–1268 | 28 · 28 · 28 | 없음 | 없음 | - | - |
| p30-reg-chips-900-x1.25.png | 900 | 1.25 | 284–888 | 28 · 28 · 28 | adjusted-area, overheated-district | 오 | - | - |
| p30-inspector-land-permit-seoul-apt-1440.png | 1440 | 1 | 284–1428 | 28 · 28 · 28 | 없음 | 없음 | land-permit-seoul-apt | - |
| p30-inspector-adjusted-area-1440.png | 1440 | 1 | 284–1428 | 28 · 28 · 28 | 없음 | 없음 | adjusted-area | - |
| p30-inspector-overheated-district-1440.png | 1440 | 1 | 284–1428 | 28 · 28 · 28 | 없음 | 없음 | overheated-district | - |
