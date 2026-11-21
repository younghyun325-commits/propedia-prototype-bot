# data-src/future — 미래 사업 파일(P36)

- 사업 하나 = `<사업 id>.yaml` 하나(형식 scripts/future/schema.ts, 검사 `npm run future:check`). 구역·동 도형은 `geometry/<id>.geojson`.
- `<등록함 id>.extract.json` = `npm run gosi:extract`가 찾은 숫자 후보(고시 글자 일부와 숫자만). `<사업 id>.demolish-candidates.json` = `npm run future:build`가 찾은 철거 후보.
- 지금 등록된 사업은 0개다. 만드는 순서는 [docs/data/FUTURE_PIPELINE.md](../../docs/data/FUTURE_PIPELINE.md), 후보는 [docs/plan/P36-candidates.md](../../docs/plan/P36-candidates.md).
- 테스트용 가상 사업은 `tests/fixtures/future/`에만 있다. 이 폴더에 복사해 두지 않는다.
