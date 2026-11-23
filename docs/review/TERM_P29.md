# P29 쉬운 설명 창 검사

`npm run review:screens`(또는 `REVIEW_ONLY=p29`)가 시나리오 1에서 본문(지도는 왼쪽 패널·인스펙터)의 첫 ? 버튼을 눌러 설명 창을 열고,
창이 화면 안에 다 들어오는지 잰다. 캡처는 docs/screens/review/p29-term-*.png(git에 넣지 않음), 용어 사전 화면은 p29-glossary-*.png.

| 화면 | 폭 | 배율 | 패널 | 연 용어 | 창 위치(왼·위~오른·아래) | 결과 |
| --- | ---: | ---: | --- | --- | --- | --- |
| S01 | 1440 | 1 | default | cash | 364,495~716,678 | 화면 안 |
| S01 | 900 | 1.25 | narrow | cash | 333,498~685,773 | 화면 안 |
| S06 | 1280 | 1 | default | mortgage | 443,466~795,673 | 화면 안 |
| S06 | 900 | 1.25 | narrow | mortgage | 492,496~844,771 | 화면 안 |
| S13 | 1440 | 1 | default | estimate-range | 1080,454~1432,685 | 화면 안 |
| S13 | 1280 | 1.25 | narrow | estimate-range | 920,445~1272,720 | 화면 안 |
