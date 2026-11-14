# 수동 내려받기 파일

공동주택 공시가격(2026년) 파일을 여기에 둔다(`*.csv`). `npm run fetch:official`이 강남구(PNU 앞 5자리 11680)만 걸러 읽는다.
열 이름은 `scripts/gangnam/official.ts`의 `COLUMN_CANDIDATES`와 맞아야 한다(다르면 실패하고 빠진 열을 알려 준다).
원본 파일은 크기가 커서 저장소에 넣지 않는다(.gitignore).
