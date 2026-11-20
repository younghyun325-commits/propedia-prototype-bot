# v3 조사표 (P28 A, 2026-11-20)

> 기준 커밋: **b7cfa84 (P27, origin/main 최신 = P26 무렵)**. 처음 작성: P19(b7a2f26) 기준 → P28.1에서 바뀐 칸만 고침.
> 코드 수정 없이 읽기만 해서 만든 표. 경로는 저장소 루트 기준, `파일:줄`.
> "추정"이라고 적은 것은 코드를 읽고 짐작한 것이고 화면에서 확인하지 않았다.

## 0. 시작 상태

- P28(처음): 사본이 P19에서 멈춰 있었고 커밋 안 된 P20 진행 중 파일 4개(ruleSpy 없음) 때문에 기준선이 실패했다.
- P28.1: 진행 중 파일은 stash(`P19 WIP: …`)와 `%USERPROFILE%\propedia-backups\mcp-p19-wip-20261120`에 보관하고 `v3-mcp`를 origin/main(b7cfa84)으로 옮겼다. 최신 코드에는 `src/engine/ruleSpy.ts` 완성본이 있어 stash 내용이 모두 들어 있다.
- P19 → b7cfa84에서 이 조사표에 영향 있는 변화: 손상 복구 `src/store/recovery.ts`(P20 C-6), 참고 레이어 배포 꺼짐 `src/config/features.ts FEATURES.refLayers: false`(P26 H-06 판정, 필지 패널은 "참고 구역 레이어는 이번 배포에서 꺼 두어…"), S12 최대 매입가 규칙 `regionsModel.ts maxPurchaseRules`(P20 A-2), 테스트 `smoke-all-1~4`·`rule-badges`·`cross-screen-numbers`·`a11y`·`store-corruption` 모두 있음, HUMAN_TODO에 H-51. **지도 코드·지도 자료(public/data/map)·gosi.json·complexes.json은 바뀌지 않았다.**
- Windows 환경 차이: 셸 작업 위치가 소문자 드라이브(`c:\…`)이면 `vitest run <파일>`(파일 지정 실행, `verify:quick`)이 "failed to find the current suite"로 깨진다. 대문자(`C:\…`)에서는 통과. git 훅은 대문자 경로에서 돌아 영향 없음.

---

## A-1. 지도 요청 17개

### 1. 글자 크기
- **Tailwind 설정** `tailwind.config.js:78-82` `fontSize`는 extend로 3개만: `title` 30px/40px, `lead` 17px/26px, `badge` 13px/18px. xs·sm 등 기본 단계는 Tailwind 기본값 그대로(xs 12px, sm 14px, base 16px, lg 18px, xl 20px, 2xl 24px).
- **기본 단계 사용 수**(src 전체 / 지도만, P19 기준 — 최신: text-xs 492): text-xs 483 / 162, text-sm 348 / 16, text-base 27 / 1, text-lg 22, text-2xl 8, text-xl 5. 지도 바깥 틀 `MapScreen.tsx:111`이 text-sm이라 지정 없는 지도 글자는 14px.
- **임의 크기 `text-[Npx]` 115개**(최신, rem 0개): 15px 58 · **11px 37** · **10px 1**(`components/RuleMark.tsx:10`, P20 "확인 전" 표시) · 17px 9 · 13px 3 · 34px 3 · 26px 2 · 40px 1 · 20px 1. (P19 기준 109개: 11px 34·15px 56) 많은 파일: S09FundingResultPage 15, S11RequiredReturnPage 12, S12RegionsPage 10, Sidebar 7, S04NoLoanPage 6, FundingMixSection 6. 지도 안 2개(FeedTab:30, EvidenceModal:263 = 13px), `S13MapPage.tsx:260,274,281,292`의 11px는 지도 '이 동' 탭 안.
- **인라인 fontSize**: `features/map/inspector/AptChart.tsx:46,53,66,96` SVG `fontSize={9}`, `pages/dev/EstimatesPage.tsx:172,179` `"11"`(개발 전용).
- **CSS px 고정**: `features/map/map.css` :96 동 이름 12px, :105 고른 동 16px, :117 구역 라벨 12px, :146 인프라 이름 12px, :161 클러스터 개수 12px, :203 별 13px.
- **MapLibre `text-size`는 0개.** `map/layers.ts:8` "라벨은 HTML 마커로 그린다(스타일에 글꼴(glyphs)이 없고…)". 유일한 symbol 레이어(`infra/layers.ts:60`)는 아이콘만. 줌 보간식은 원 반지름에만(`MapView.tsx:278,286`).
- **13px 미만 현황**(최신): text-xs(12px) 492곳 + 11px 37곳 + 10px 1곳 + map.css 12px 5곳 + SVG 9px 4곳(AptChart).
- **가능 여부**: 지금 자료로 가능. **계획서 B-4(MapLibre text-size 배율)는 대상이 없음** → 지도 라벨 배율은 map.css의 px를 `calc(… * var(--font-scale))`로 바꾸는 일이 된다. AptChart SVG 9px는 viewBox 축소 비율 확인 필요.
- **예상 변경 범위**: tailwind.config.js fontSize(기본 단계 덮어쓰기), 임의 px 109곳, map.css 6곳, AptChart 4곳, 상단바 버튼 + 새 store.

### 2. 양쪽 사이드바
| 패널 | 컴포넌트 | 지금 너비 | 배치 | 접기 |
|---|---|---|---|---|
| ① 앱 왼쪽 사이드바(흐름) | `components/Sidebar.tsx` | `w-sidebar` 272px(:112), 접힘 `w-16` 64px(:92) | flex 나란히 | 있음. 상태는 `AppShell.tsx:16` useState(저장 안 됨) |
| 오른쪽 요약 패널(S13 외 화면) | `components/SummaryPanel.tsx:174`(SummaryPanelLazy `lazyScreens.tsx:74`) | `lg:w-summary` 380px, 1024 미만은 본문 아래로 | flex 나란히(`AppShell.tsx:37 lg:flex-row`) | 없음 |
| ② 지도 왼쪽 반투명 패널 | `features/map/panel/LeftPanel.tsx` (GlassPanel) | `LEFT_W = 320`(`MapScreen.tsx:30`) | **지도 위 absolute 겹침**(top 64, left 12, :119), `.glass` 0.62 + blur 18px | mid에서만(`collapsible={mid}`) → IconRail 52px |
| ③ 오른쪽 인스펙터 | `features/map/inspector/Inspector.tsx:370-` | `RIGHT_W = 400`(:31) | **지도 위 absolute 겹침**(right 12, :128) | **버튼 없음**(`useMapStore.ts:152 toggleRight`만 있음, X는 선택 해제) |
- 공통 레이아웃: `components/AppShell.tsx` — `flex h-screen min-w-[900px]`(:22), `fullBleed = current?.id === 'S13'`(:19)이면 본문 여백·요약 패널 없음.
- 넓이 단계 `features/map/ui/useViewport.ts:11-12` wide ≥ 1100 / mid ≥ 760 / narrow(하단 시트), 판정은 지도 영역 폭(`MapScreen.tsx:73-86` ResizeObserver). 패널이 가리는 부분은 insets(`MapScreen.tsx:98-106`) → fitBounds padding.
- `map.resize()` 호출은 앱 코드에 없지만 maplibre-gl 6.17.0이 컨테이너에 자체 ResizeObserver를 건다. 지도 위 겹침 패널의 폭이 바뀌어도 **지도 컨테이너 크기는 그대로**라 resize가 아니라 insets 갱신이 필요하다(앱 사이드바·S13 본문 폭이 바뀔 때만 컨테이너가 변함).
- **예상 변경 범위**: LEFT_W·RIGHT_W를 상태로, insets·viewport 경계 계산 연동, 인스펙터 접기 UI 새로, Sidebar·SummaryPanel에 손잡이.

### 3. 고시와 필지 패널
- `public/data/gangnam/gosi.json` 키: documents 10·items 16·projects 2·complex_links 1·pending_review 13·coverage 등.
  - documents: `doc_id, title, short_title, doc_kind, issuer, gosi_no, published_at, source_name, source_url, extracted_at`. **source_url 있는 문서 6개**(D2~D7, 예 D7 `https://law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000265026…`), D1·D8·D9·D10은 null(예 D1 `"강남구 공고 제2026-2347호"`, source_name "강남구 구보").
  - items: `item_key, doc_id, item_type, title, summary, tier, effective_from/to, target_note, pdf_page, evidence, scope_*, bjd_codes, review`. **본문 전문 없음**(summary·evidence 한 줄·pdf_page만). 쪽 이미지 `page_path`는 pending_review에만 있고 public/pages 폴더 없음.
  - `link_basis`·`map_reading`은 complex_links 1건뿐: `{"complex_id":"aptseq:11680-384","project_key":"apgujeong-6-1-hanyang7","link_basis":"map_reading","verified":false}`. 문구 `src/data/gosi.ts:243-252`.
- **필지 패널은 gosi.json을 읽지 않는다.** `public/data/map/parcel-context.json` → `features/map/parcel/compose.ts:284-343 composeParcelAt` → `inspector/ParcelView.tsx:35-79 LayerNotices`(층별 건수 → 항목 카드). 원문 모달 `ui/EvidenceModal.tsx:185-200`은 page_image 모두 null이라 "이미지 없음", source_url 표시 안 함(`compose.ts:171` docs_url null).
- S13 단지 카드 `S13MapPage.tsx:318,393-405 AppCard`는 `lib/gosiView.ts:5 complexGosiLines`로 사업명·단계만(근거·verified 안 씀).
- **가능**: 제목·요약·근거·쪽 번호·종류. **새로 필요**: 원문 링크 4건, 쉬운 설명 원고(사람 검토).

### 4. 상단 규제 박스
- **S13에는 지도 위 규제 박스가 없다.** 원본 TopBar를 쓰지 않고(`MapScreen.tsx:2`) 지도 위쪽은 동 칩(DongChips)뿐. 규제 목록은 **왼쪽 '고시' 탭**(`panel/NoticesTab.tsx:12-48`)에 3건: D6 "서울 전역 아파트 토지거래허가구역 지정", D7 "조정대상지역 지정 (서울 21개 구 신규)", D8 "투기과열지구 현황 (국토부 보도참고자료)". D5(압구정 토허)·D10(대치 개발행위제한)은 notices `regulations`에만 있어 목록에 없음.
- 문구 출처: 자료 파일 `public/data/map/notices.json` items(`short_title, kind_label, effective_label, …`). 틀 문구만 코드(`copy/ui.ts:17` "서울 전역·강남구 단위 고시", `:324` "인스펙터에서 보기").
- 클릭: 기본 탭이 'dong'(`useMapStore.ts:140`) → '고시' 탭 1번 + '인스펙터에서 보기' 1번 = **2번**. 인스펙터는 `inspector/RegulationView.tsx:49-125`(feature/regulation/Dn.json).
- **어디에 있나(P28.1 확인)**: ① 이 앱 상단바(`components/TopBar.tsx`) — 없음 ② S13 지도 위 — 없음(동 칩만) ③ **`vendor/map-origin/src/app/TopBar.tsx`(원본 지도 앱)에 있음**: 상단 바 고시 칩(`data-testid="notice-chip"`, :134-157) → 팝업(`notice-popover`, :89) → '인스펙터에서 보기'(`notice-open-inspector`, :109-116) = 2번 누름. 원본 배포본(propedia-prototype.vercel.app)이 이 화면이다. 이 앱은 P13에서 같은 목록을 '고시' 탭으로 옮겼다.
- **애매한 점**: 요청 4는 원본 지도 앱(상단 칩) 기준으로 보인다. 이 앱에서 "상단 박스"를 새로 만들지, '고시' 탭 목록을 1번 누름으로 바꿀지 결정 필요.

### 5·6. 참고 레이어와 지구단위계획구역
- `public/data/map/layers/ref_seoulplan.geojson` 109개(출처 "서울 열린데이터광장 OA-22712 서울시 도시계획사업 현황", license 공공누리 4유형, `_as_of` 2026-01-31). 속성 `ATRB_SE, DGM_AR, DGM_LT, DGM_NM, DRAWING_NO, GRP, LCLAS_CL, MLSFC_CL, NTFC_SN, PRESENT_SN, PROPEL_CD, SCLAS_CL, SIGNGU_SE, _as_of, _license, _source…`. 예 `SCLAS_CL BZ105 DGM_NM "은마아파트"`, `BZ202 "논현세광연립 가로주택정비사업"`, `BZ501 "세곡2"`.
- `ref_uije.geojson` 75개(서울특별시 의제처리구역 위치정보, `_as_of` 2026-08-26). 예 `UQ1240 "대치청실아파트 주택재건축 정비사업"`, `UQ5500 "수서역세권 공공주택지구"`, `UQ6300 "양재동 1-26 일원 역세권 청년주택 공급촉진지"`.
- **BZ·UQ 코드 → 한글 이름 표가 없다**(`compose.ts:181,233`의 kind_code는 화면에 안 씀). 두 파일에 이름에 '지구단위'가 든 도형 0건.
- **지구단위계획구역은 브이월드 WMS**(`map/reference.ts:35 'ref-district' lt_c_upisuq161, minZoom 14`), 타일 프록시 `/api/v1/map/wms/…`가 `api/`에 없고 manifest `status:"pending"`, tile_url·legend_url null → **지금 켤 수 없음**. 필지별로는 parcel-at `zones`에 "지구단위계획구역 | 포함"으로 나온다.
- H-06: 참고 레이어 공공누리 4유형. 최신(P26 판정): 미리보기 보류, **`FEATURES.refLayers: false`로 두 레이어를 꺼 둠**(레이어 목록·필지 패널 판정 안 함). 단 `check:release --preview`가 dist에 두 geojson이 남아 있다고 알린다(H-06 판정 뒤 빌드에서 뺄 일).
- **새로 필요**: 코드표(BZ·UQ), 쉬운 설명 원고, 지구단위계획 도형(정적 파일 또는 WMS 프록시), H-06 결론.

### 7. 필지 조회 API
- `api/parcel-at.ts` → `api/_lib/parcelAt.ts`: 쿼리 `lon,lat` 또는 `pnu`만(:29), PNU 19자리·11680 시작(:77-78). 캐시 `TtlCache` 10분·500건(:33-34,110-133), 제한 `RateLimiter` IP 1초 1회·1분 30회(:35,92-107), 전체 8초. 응답 `status, message, pnu, jibun_address, boundary, centroid, land, as_of, source`(:38-49).
- `api/_lib/vworld.ts`: 연속지적도 1회(:158-165) + NED 3종 동시(:369-373): `getLandUseAttr` → `zones[{name, relation, registered_on}]`(토지이용계획 포함), `getLandCharacteristics` → 지목·면적·용도지역 등, `getIndvdLandPriceAttr` → `official_price{won_per_m2, year, announced_on}`.
- **개별공시지가는 최신 1건만**(`byYear` :256-260 올해 → 작년, `prices[0]` :312). 연도별 이력 없음.
- **새로 필요**: 연도별 공시지가(stdrYear 반복 호출 또는 OA-1180), 호출 수 증가(H-07 한도), H-08 범위.

### 8. 사업·의제 색과 줌 문구
- 스타일: `map/reference.ts:50 REF_OPACITY {fill 0.08, line 0.9}`, `:53-58 refGeoLayers` 선 1.25·`line-dasharray [2,2]`. **두 레이어 같은 회색** `map/layers.ts:47 ref '#5b6270'`(= map.css:19 `--color-layer-ref`, tailwind `layer.ref`), 색을 나누지 않은 이유 주석 reference.ts:6. 라벨 `${DGM_NM} · 참고`(MapView.tsx:596-608), 최소 줌 15.
- 줌 문구(화면에 나오는 것): `copy/ui.ts:146 reference.zoomHint "줌 ${z} 이상에서 표시"`(WMS 3종만, 지금 pending이라 안 보임 — 추정), `:390 infra.zoomHint "줌 ${z} 이상에서 표시"`(버스정류장 켰을 때, InfraRows.tsx:176-185), `:404 "${n}곳 (누르면 확대)"`, `:240`·`:491` 조작 도움말.
- 문구 없는 줌 조건: 참고 라벨 15, 아파트 라벨 15, 규제 라벨 14, 필지 14, 인프라 이름 13·16·17.

### 9·12. 단지 그림과 사용승인일
- S13 단지 = **원(circle)** `MapView.tsx:277-286 app-cx-circle`(반지름 줌 12→16에서 4→8). **보라색** `MapView.tsx:104 APP_CX_COLOR = { match: '#5d34a9', other: '#b9a3e0', deposit_ge: '#ffffff' }`, 보증금≥시세 테두리 `#8b9099`. 범례는 `S13MapPage.tsx:233,235`에 같은 값을 따로 적음. `#5d34a9`는 사업 색(`layers.ts:47`)·브랜드 색(map.css:14-15)과도 같다.
- 원본 '아파트 단지' 레이어(기본 꺼짐) = 필지 경계 폴리곤 `layers.ts:280-288` `#e0567a`. 건물 외곽 레이어 없음.
- 사용승인일 채움률:

| 자료 | 필드 | 채움 |
|---|---|---|
| `public/data/map/layers/apartments.geojson` | approval_date | 0/685 |
| 같은 파일 | build_year | 685/685 |
| `public/data/gangnam/complexes.json` | **approved_on** | **224/713** (K-apt 227 중 224, 실거래만 486 모두 null) |
| 같은 파일 | build_year | 713/713 |

  예: `래미안 레벤투스 2026-10-26`, `역삼동월드메르디앙아파트 2005-11-08`, `채널리저브 2007-01-02`.
- **가능**: build_year(실거래 신고 건축연도)로 나이 계산은 지금도 가능. 사용승인일 기준이면 489곳 새 자료(건축물대장) 필요.

### 10. 버스 노선
- `public/data/map/layers/bus_routes.json` 288개 노선: `route_id, route_no, route_type, gangnam_stop_ids[], as_of`. 예 `{"route_id":"100000028","route_no":"새벽A741","route_type":"간선","gangnam_stop_ids":["22015","22013",…]}`. note: "정류장 순번만 담음. 노선 경로 선은 실제 도로 경로가 아니므로 만들지 않음. 기점·종점은 원자료에 없음".
- **seq 필드는 없고 배열 순서가 순번**(강남구 안 정류장만). 경로 좌표 없음.
- `bus_stops.geojson` 609개: `ars_no, stop_id, name, central_lane, route_count, route_ids, route_types, …`(예 "뱅뱅사거리" ars 22005, 노선 69).
- `features/map/flags.ts:9 busRoute: false` → 정류장 인스펙터(PoiView.tsx:66-86)의 노선 번호는 글자만, RouteChip 안 그림(MapView.tsx:1232). 켜면 `setRoute`(useMapStore.ts:211)가 강남구 정류장 강조. URL `route`는 원본만(`state/url.ts:142-143`), **S13 허용 키에 없음**(`url.ts:186`).
- **가능 여부**: 강남구 안 순서로 직선 잇기는 지금 자료로 가능(배열 순서가 원자료 순번인지는 확인 필요). 회차 지점·실제 경로는 OA-1095 필요.

### 11. 용도지역
- WMS 래스터 `lt_c_uq111`('도시지역', minZoom 14, `reference.ts:34,61-64`), manifest pending·legend_url null, 주석 :9 "GetLegendGraphic·LegendURL이 없어 범례 표시 안 함". **범례 없음, 지금 켤 수 없음**. 벡터 파일 없음. 필지별 용도지역은 parcel-at `land_use_zone` 글자.
- **새로 필요**: 세부 용도지역 레이어 코드·WMS 프록시(또는 벡터), 범례 색.

### 13. "21개 구"·"25개 구"
- **src 코드에는 0건.** 모두 자료 파일: gosi.json(21: 5, 25: 6), map/feature/regulation/D6(25: 1)·D7(21: 14, 25: 3)·D8(21: 3, 25: 2), map/feed.json(21: 2), map/notices.json(21: 4, 25: 3), map/parcel-context.json(21: 28, 25: 42), data-src/rules.yaml:251·rules.json:706(25: 1).
- 실제 문자열: `"조정대상지역 지정 (서울 21개 구 신규)"`(short_title), `"조정대상지역 지정: 서울 25개 구"`(title), `"신규 21개 구 + 기존 4개 구 = 서울 25…"`(scope_note).
- 변경 범위: 화면은 short_title·title을 섞어 쓴다. 자료를 고치면 map:export(원본 저장소)를 다시 돌려야 해서, 화면 쪽에서 `regulations.yaml` 문구로 덮는 편이 범위가 작다(추정).

### 14. 실선·점선
- **범례와 지도가 같은 상수를 쓰지 않는다.** 범례 `panel/LayerSwatch.tsx`: 영향권 `"4 3"`·1.5(:23), 필지 실선(:29), likely `"3 2"`(:35), 참고 `"3 3"`·1.25(:52). 지도: 영향권 `[3,2]`(layers.ts:144), likely `[2,1.5]`(:165), 참고 `[2,2]`(reference.ts:57), 통학구역 `[3,2]`(MapView.tsx:273). 색만 CSS 변수로 공유.
- 문구 `copy/ui.ts:88-89` "실선 = 포함·포함될 수 있음 (대표 지번)" / "점선 = 포함된 것으로 보임 (지도 대조, 사람 확인 전)", `:279-280` 같은 뜻.
- MapLibre dasharray는 선 굵기 배수라 실제 px 간격도 범례와 다르다(추정).

### 15. 왼쪽 탭 줄바꿈
- 탭 `state/url.ts:33 MAP_LEFT_TABS`, 라벨 `panel/LeftPanel.tsx:14 { dong:'이 동', favorites:'즐겨찾기', layers:'레이어', projects:'사업', notices:'고시' }`. (`copy/ui.ts:70`의 '사업 목록'·'고시 피드'는 안 쓰임 — 요청 문구는 원본/배포본 이름.)
- 탭 버튼 `LeftPanel.tsx:55 left-tab rounded-t-lg px-2 pb-2 text-sm`, **nowrap·shrink-0 없음**. mid에서는 접기 버튼(h-7 w-7, :67)이 같은 줄에 더 붙는다. 인스펙터 탭(Inspector.tsx:131)도 nowrap 없음, "영향권 안 단지"가 길다.
- **전역 `word-break: keep-all`은 이미 있다**(`src/index.css` html). 쪼개짐 원인(추정): 패널 안 폭 약 318px에 탭 5개가 꽉 차고 mid 접기 버튼까지 붙으면 flex 항목이 줄어든다. keep-all이어도 공백이 있는 "이 동"은 줄바꿈되고, 폭이 더 줄면 글자 단위로도 넘친다.
- 변경 범위: 탭 버튼 `whitespace-nowrap shrink-0`, 넘치면 줄 스크롤 또는 글자 한 단계 작게.

### 16. 토허제 적용 대상
- 문구 출처 두 곳: ① parcel-at `zones`(브이월드 토지이용계획) 그대로, 예 `"토지거래계약에관한허가구역(포함)"`(fixture `getLandUseAttr_1168011000105270000.json`, 이름+관계로 중복 제거 vworld.ts:286-298) ② parcel-context.json 법정동별 layer_items: city `D6-01 "토지거래허가구역 지정: 서울 전역 아파트"`(14개 동 모두), dong `D5-01`(압구정동). 모든 필지에 똑같이 붙는다.
- **적용 대상 판정 로직 없음.** D6 `target_note "대상: 아파트, 연립주택, 다세대주택…"`는 RegulationView.tsx:75에서 글자로만. 건축물대장은 parcel-context의 28개 필지만.
- **가능 여부**: 계획서 5-1 판정 순서 ②(단지 PNU 목록 → 아파트) ③(오피스텔 PNU → 해당 없음)은 지금 자료(complexes.json·officetels-complexes.json pnu)로 가능. 그 밖 필지는 "확인하지 못했어요".

### 17. 생활 인프라
- 패널 순서(manifest 순서 그대로): 앱이 더한 "초등학교 통학구역"(LayersTab.tsx:22-38) → 생활 인프라: 1 학교(기본 켬) · 2 지하철역(켬) · 3 버스정류장(min_zoom 15, 끔) · 4 편의시설(끔, 하위: 슈퍼마켓·편의점·병원·의원(병원·의원·치과·한방)·약국·카페·학원(교과·외국어·예체능·기타), `infra/poiSelect.ts:15-31`).
- 아이콘·색 `infra/icons.ts`: **색은 하나** `INK = '#1f2328'`(:11), 흰 원 + 잉크 테두리, 모양으로만 구분(lucide: School·TrainFront·Bus·ShoppingCart·Store·Hospital·Pill·Coffee·BookOpen, :15-18). 크기 `CHIPS`(:22-29) 26px(버스 18px). 범례 칩 `panel/InfraRows.tsx:15-31`.
- 학교 `public/data/map/layers/schools.geojson` 79개, **`level` 필드 있음**: "초등학교" 34 / "중학교" 24 / "고등학교" 21. 예 `{"name":"서울봉은초등학교","level":"초등학교","address":"서울특별시 강남구 학동로 610"}`. 지금은 호버 문구·반경 집계에만 쓰고 아이콘은 하나(`infra/layers.ts:93 chip-school`).
- 색을 넣을 항목 수: 학교를 셋으로 나누면 학교 3 + 역 + 버스 + 편의시설 6 = 11 → 계획서 "10개 넘으면 묶음" 규칙에 걸림. 결정 필요.

---

## A-2. 신호등 준비

### 단지별로 지금 쓸 수 있는 값
| 값 | 파일·필드 | 범위 |
|---|---|---|
| 추정 범위·등급 | `gangnam/estimates.json` rows: `complex_id, area_band('10'·'20'·'30'·'40+'), low_man, mid_man, high_man, grade` | 742행·단지 502, 추정 있음 460행·303곳. A 114·B 123·C 223·없음 282 |
| 오피스텔 | `officetel-estimates.json` 같은 필드, area_band O1~O4 | 281행·168곳, 추정 223행·144곳. B 57·C 166·없음 58 |
| 평형대별 존재 | 위 행의 유무 | 추정 있는 단지: 10평대 50·20평대 122·30평대 183·40평대+ 105 |
| 교육 | `complex-education.json` complexes: `elem{zone,nearest}`, `middle.nearest`, `academies{r500,r1000,r1000_fields}`, `library.nearest`, `childcare`(null) | 862곳(아파트 694·오피스텔 168), 위치 없음 69 |
| 전세 중앙값 | `rent-compare.json`: `jeonse_median_man, jeonse_p25/p75_man, jeonse_per_m2_*, deposit_ratio, flags` | 804행·단지 546, 전세 있음 606행 |

예: 추정 `{"complex_id":"kapt:A10019883","area_band":"30","low_man":154800,"mid_man":178200,"high_man":208000,"grade":"C"}` / 오피스텔 `{"complex_id":"OF-1168010100-c672ba7f","area_band":"O2","low_man":22300,"mid_man":27400,"high_man":30600,"grade":"C"}` / 교육 `{"id":"aptseq:11680-1","elem":{"zone":{"name":"서울신구초등학교","dist_m":584}},"academies":{"r500":84,"r1000":431}}` / 전세 `{"complex_id":"aptseq:11680-101","area_band":"30","jeonse_median_man":115000,"jeonse_n":2,"flags":["thin_data","area_mismatch"]}`.

주의: id 체계가 `kapt:`·`aptseq:`·`OF-` 섞여 있다(파일마다 같은 단지 id는 일치). 지역 계산의 전세 값은 `jeonse_median_man`이 아니라 ㎡당 × 대상 면적 보정값(`engine/rentAdjust.ts adjustedJeonse`).

### '가격·교육 모두 만족' 정의 (`src/engine/regions.ts`)
단지 행 `assetRows`(:1152-1187):
```ts
1157  const limit = dep ? (x.equityMan ?? null) : x.maxPriceMan;
1159    .filter((r) => r.area_band === x.band && r.mid_man !== null && cx.has(r.complex_id) && grades(r.grade, x.gradeABOnly))
1170      const basis = dep ? m.funds_needed : r.mid_man;
1171      const ge = isGeMatch(m);
1172      const eduOk = eduPass(m);          // :1062  !m.education || m.education.status === 'pass'
1176        matches: ge
1177          ? false
1178          : limit === null
1179            ? m.education && m.education.status === 'fail' ? false : null
1182            : basis !== null && basis <= limit && eduOk,
```
- 가격 판정은 **추정 중심(mid)** 기준 하나(동 단위 `computeRegions` :395-449는 mid_basis·low_basis 둘). 신호등은 하한·상한 양쪽을 봐야 해서 새 판정이 필요.
- `matches`는 true / false / null(기준 금액 없음). 교육 status는 pass / fail / unknown(AND, `engine/education.ts:111-132`).
- S13: `lib/s13Model.ts:95-112 complexStatuses` = deposit_ge > match > other(행 여러 개면 높은 쪽). "가격·교육 조건을 모두 만족한 단지"(`lib/s13Map.ts:10-17`) = `assetRows.matches === true`, "교육 조건만 만족"(`s13Model.ts:82-88`) = 같은 동·`education.status === 'pass'`.
- 신호등과의 관계(예상): 지금 '조건 맞음' ⊂ 신호등 초록 + 노랑(mid ≤ 기준이면 초록 또는 범위가 걸치는 노랑). 최신 코드에 `tests/cross-screen-numbers.test.tsx`가 있어 P32에서 여기에 관계를 고정하면 된다.

### 최대 매입가·검토 가격
| 값 | 위치 | 저장/계산 |
|---|---|---|
| 최대 매입가(S12·S13) | `lib/regionsModel.ts:64-70 maxPurchasePrice` | 계산. loanChoice 없으면 null, 대출 안 보면 equityMan, 보면 `maxPrice.withSelectedLoans.priceMan` |
| 오피스텔 기준 | `regionsModel.ts:212` | equityMan(대출 없음) |
| 검토 가격 | `lib/fundingMixModel.ts:67-83 reviewPrice` | 계산. `funding.mix.priceMan` → S06 `mortgage.priceMan` → S09 최대 |
| `funding.mix.priceMan`·`funding.chosen` | store(`analysis.ts:115-135`) | 저장 |

---

## A-3. 조건 입력 준비

### S01~S06 입력 필드 (`src/store/analysis.ts`, 기본값 `emptySections()` :359-372 — listing만 `{assetTypes:['apartment'], use:'live'}`, 나머지 `{}`)
| 화면 | store 키 | 타입 | 예시값(example.ts) | 읽는 곳 |
|---|---|---|---|---|
| S01 | listing.assetTypes | ('apartment'\|'officetel')[] | ['apartment'] | listingAssetTypes: 요약, S12, S13, Ctrl K |
| S01 | listing.use | 'live'\|'jeonse'\|'wolse' | 'live' | regionsModel, fundingMixModel, opportunityModel, S16 |
| S01 | conditions.sizeMode | 'size'\|'rooms' | 'size' | 요약, 필수값 |
| S01 | conditions.sizeBand | AreaBand | '30' | 요약·필수값·최근 분석 이름 **뿐(S12 계산에 안 씀)** |
| S01 | conditions.rooms | '1'\|'2'\|'3'\|'4+' | – | 요약 |
| S01 | conditions.regions | string[](시군구 5자리) | ['11680'] | 요약, 전월세 기준치 상자 |
| S01 | conditions.preferences | string[] | ['station_10min','near_work','new_5y'] | 요약 칩 |
| S01 | preferences.education | {key, threshold}[] | [{key:'elementary',threshold:300}] | S12·S13·S14 |
| S13·S16 | preferences.academyExclude | boolean | – | regionsModel, educationView |
| S02 | funding.cashMan / disposableAssetsMan / returningDepositMan | number\|null | 9000 / 3000 / null | fundingModel(equity) |
| S02·S04 | funding.loanChoice | 'use'\|'none' | 'use' | flow, regionsModel |
| S02 | funding.loanTypes | ('mortgage'\|'credit'\|'unknown')[] | ['mortgage','credit'] | fundingModel |
| S03 | loanCommon.annualIncomeMan / creditScoreBand | number\|null / ScoreBand | 5500 / '800-899' | fundingModel |
| S03 | loanCommon.existingMortgageMan / existingCreditLimitMan / existingOtherMan | number\|null | null / 3000 / 500 | fundingModel |
| S03 | loanCommon.monthlyOverrideOn / monthlyPaymentMan | boolean / number\|null | false | fundingModel |
| S04 | opportunity.compareWith | string[] | – | S04 |
| S05 | credit.job / tenure | enum | employee_general / gte1y | 저장만, 요약 |
| S06 | mortgage.priceMan / region / homes | number / enum / enum | 40000 / 'regulated' / 'none_or_disposal' | fundingModel |
| S06 | mortgage.selectedComplex / priceSource / unitFloor / youthUnder34 | 객체 / 객체 / number / boolean | – | regionsModel(평형대 기본값), estimateView |

- S12·S13 평형대 = `regions.band` → S06 고른 단지 평형대 → '30'(`regionsModel.ts:73-80`). **S01 sizeBand와 지역 계산 평형대가 연결돼 있지 않다** — 조건 프로필(P31)에서 하나로 합칠 곳.
- 쓰기는 모두 `setSection(section, patch)`(:622-626).

### persist
- localStorage 키 `propedia-analysis-v1`(:55), `ANALYSIS_STORE_VERSION = 8`(:424). migrate `migrateAnalysisState`(:503-515) + `migrateToV5/V7`·`migrateSectionsV2/V3/V5/V6`. 저장 항목(partialize :651-661): 섹션 12개 + analysisId·updatedAt·recent(5)·nav·favorites·contactPlan·callPrep·callLogs.
- **손상 복구(P20 C-6, 최신)**: `src/store/recovery.ts` `createRecoveringStorage`·`recoveringMerge` → `analysis.ts:577,654-655`(persist `storage`·`merge`). 깨진 JSON → 기본값, 모르는 필드 버림, 섹션별 형식 틀림 → 그 섹션만 기본값, 미래 버전 → 형식이 맞는 부분만 살림, 원본은 `propedia-backup-손상-<시각>` 키 하나에 보관, 화면 위 알림(`useRecoveryNotice`, components/RecoveryNotice). 테스트 `tests/store-corruption.test.tsx`. 조건 프로필(P31, v9)은 이 경로에 새 섹션 검사를 더하면 된다.
- 요약 패널(`components/SummaryPanel.tsx`, `lib/summary.ts`): 입력이 없으면 `EXAMPLE_SECTIONS` + "예시 값" 배지. 화면별로 S01 listing·conditions·preferences, S02 equity·loanChoice·loanTypes, S03 소득·기존 대출·DSR 여유, S05 job·tenure, S06 price·region·homes·LTV, S09 plan·최대 시세, S10·S11 computeOpportunity + funding.chosen.
- UI 설정 store는 없다. 지도 `features/map/state/useMapStore.ts`(persist 없음)와 `features/map/state/prefs.ts`(localStorage `propedia.map.reduceTransparency.v1`, try/catch) — P28 `uiPrefs`가 이 방식을 따르면 된다. 그 밖 localStorage: `propedia-dev-map-blur`·`propedia-goldset-review-v1`(개발), sessionStorage `propedia.map.recent.v1`.

---

## A-4. 요약 (최신 b7cfa84 기준)

| 지금 자료로 바로 가능 | 새 자료 필요 | 영현 결정 필요 |
|---|---|---|
| 1 글자 크기(지도 라벨은 MapLibre가 아니라 map.css·SVG) — P28.1에서 함 | 3 원문 링크 4건(D1·D8·D9·D10), 쉬운 설명 원고 | 4 "상단 박스": 원본 지도 앱 상단 칩 기준. 이 앱에 상단 박스를 새로 둘지, '고시' 탭을 1번 누름으로 바꿀지 |
| 2 사이드바 너비(지도 패널은 겹침 배치라 insets 갱신) — P28.1에서 함 | 5·6 BZ·UQ 코드표, 지구단위계획 도형 또는 WMS 프록시, 참고구역 요약 원고 | 9·12 나이 기준: build_year(713곳 모두, 실거래 신고)로 갈지, 사용승인일(224/713, 나머지 건축물대장)로 갈지 |
| 8 문구(줌 안내), 색 상수 정리 | 7 연도별 개별공시지가(OA-1180 또는 브이월드 반복 호출) | 17 학교를 초·중·고로 나누면 색 11개(10개 넘음) → 묶기 규칙 |
| 10 강남구 안 정류장 순서로 직선 잇기(bus_routes 배열 순서) | 9·12 사용승인일 489곳(건축물대장) | 5·6·8 H-06 결론(지금 refLayers 꺼짐 — 색을 바꿔도 배포에서 안 보임) |
| 13 문구 통일(화면 쪽에서 regulations 문구로) | 10 회차 지점·실제 경로(OA-1095) | 13 원천 자료(map:export)를 고칠지, 화면에서 덮을지 |
| 14 범례·지도 공통 상수 | 11 세부 용도지역 레이어·범례 색, WMS 프록시 | 신호등 가격 판정: 지금 '조건 맞음'은 중심값 기준 — 범위 기준과의 관계 |
| 15 탭 한 줄 — P28.1에서 함 | 16 단지·오피스텔 밖 필지 건물 용도(건축물대장) | S01 평형대(conditions.sizeBand)가 S12·S13 평형대(regions.band)와 따로 — P31에서 합칠지 |
| 16 단지·오피스텔 PNU로 토허제 판정 | | |
| 17 학교 초·중·고 분리(level 필드), 아이콘 색 | | |
| 신호등 입력값(추정 범위·등급·교육·전세), 손상 복구(recovery.ts) 위에 조건 프로필 | | |

예상과 달랐던 점: (1) MapLibre text-size가 없다 (2) 이 앱 지도 위에는 상단 규제 박스가 없다(원본 지도 앱에만) (3) "21개 구"는 코드가 아니라 자료에만 있다 (4) 전역 keep-all은 이미 있다 (5) 지도 패널은 나란히가 아니라 겹침이다 (6) 인스펙터 접기 버튼이 없다 (7) 버스 순번은 별도 필드 없이 배열 순서로 있다 (8) S01 평형대가 지역 계산에 연결돼 있지 않다(최신도 같음) (9) 손상 복구는 P20에서 들어왔다(P19 사본에는 없었음).
