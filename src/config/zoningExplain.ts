/**
 * P33 D 용도지역 색인(요청 11). 레이어 패널 '용도지역' 아래에 색 네모 + 이름 + 한 줄 설명을 보인다.
 *
 * - 색: 용도지역 지도는 브이월드 WMS 그림(lt_c_uq111 '도시지역', 색은 브이월드가 정함)이다. 브이월드 범례이미지 API(GetLegendGraphic)로 받은
 *   범례 그림의 색 칸 가운데 화소를 읽어 적었다(scripts/map/probe-zoning-legend.ts, 2026-11-20, 그림은 docs/plan/P33-zoning-legend/ — git 제외).
 *   지도와의 표본 비교는 scripts/map/probe-zoning-sample.ts(필지 5곳 WMS 화소).
 * - 종류: 강남구에 실제로 있는 것만(브이월드 데이터 API LT_C_UQ111, 강남구 393개 도형, scripts/map/probe-zoning-count.ts, 2026-11-20).
 *   제2종일반주거 155 · 제1종일반주거 105 · 일반상업 62 · 제3종일반주거 28 · 준주거 21 · 제1종전용주거 10 · 자연녹지 9 · 생산녹지 1 · 근린상업 1
 *   (이름 없는 도형 1개는 뺐다).
 * - 설명: 쉬운 말 규칙(한 줄 40자 안팎, 높이·용적률 같은 숫자 없음). 모두 검토 전(관문 H-52 '쉬운 설명 원고 검토' 범위).
 */
export const ZONING_LEGEND_SOURCE = {
  title: '브이월드 용도지역(도시지역) 범례',
  checkedOn: '2026-11-20',
} as const;

export type ZoningEntry = {
  /** 브이월드 속성 uname과 같은 이름 */
  name: string;
  /** 범례 색(브이월드 지도 색) */
  color: string;
  /** 한 줄 쉬운 설명 */
  explain: string;
  review: 'draft' | 'reviewed';
};

/** 주거 → 상업 → 녹지, 각 묶음 안은 지을 수 있는 크기가 작은 쪽부터 */
export const ZONING_LEGEND: readonly ZoningEntry[] = [
  { name: '제1종전용주거지역', color: '#feffa4', explain: '단독주택 위주의 조용한 주거지예요', review: 'reviewed' },
  { name: '제1종일반주거지역', color: '#ffffa3', explain: '낮은 주택 위주의 주거지예요', review: 'reviewed' },
  { name: '제2종일반주거지역', color: '#feff66', explain: '아파트·주택 위주, 중간 높이까지예요', review: 'reviewed' },
  { name: '제3종일반주거지역', color: '#fee066', explain: '아파트 위주, 비교적 높게 지을 수 있어요', review: 'reviewed' },
  { name: '준주거지역', color: '#ffff66', explain: '주택과 가게·사무실이 섞인 곳이에요', review: 'reviewed' },
  { name: '근린상업지역', color: '#fea3e0', explain: '동네 가게가 모인 작은 상업지예요', review: 'reviewed' },
  { name: '일반상업지역', color: '#fea3e0', explain: '가게·사무실이 모인 큰 상업지예요', review: 'reviewed' },
  { name: '자연녹지지역', color: '#e0fea3', explain: '자연을 지키며 조금만 개발하는 곳이에요', review: 'reviewed' },
  { name: '생산녹지지역', color: '#e0fea3', explain: '농사를 위해 남겨 둔 땅이에요', review: 'reviewed' },
];

/** 지도에서 거의 같은 색이라 눈으로 나누기 어려운 짝(ΔE 이 값 미만, src/lib/colorCheck.ts) */
export const ZONING_SAME_COLOR_DE = 3;
