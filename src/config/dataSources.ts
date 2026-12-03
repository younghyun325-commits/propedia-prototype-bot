/**
 * P19 F 자료 출처 화면(/sources) 카드 목록 한 곳. 공개 화면이라 확인된 이용 조건만 적고, 확인하지 못한 자료는 "이용 조건 확인 중"이라고 쓴다(추측 금지).
 * - `ids`: 데이터셋 식별자(공공데이터포털 번호·서울 열린데이터광장 OA 번호·ECOS 통계표 코드). tests/p19-sources.test.tsx가 data-src 문서와
 *   public/data 머리(sources)에 나오는 식별자가 모두 이 화면에 있는지 검사한다(출처 목록에 있는데 화면에 없으면 실패).
 * - `asOf`: 화면에 쓰는 기준일. `asOfCheck`가 있으면 테스트가 그 파일·필드 값과 같은지 검사한다(자료를 갱신하면 여기도 고쳐야 테스트가 통과).
 */
export const TERMS_PENDING = '이용 조건 확인 중';
export const KOGL_TYPE1 = '공공누리 1유형: 출처 표시 + 이용 가능(상업적 이용·변경 가능)';
export const SOURCES_DISCLAIMER = '이 서비스의 추정은 참고용이며 거래·투자의 근거가 아닙니다';
/** P22 상품 목록 은행 로고 안내(HUMAN_TODO H-14) */
export const BANK_LOGO_NOTE = '금융회사 로고는 각 회사의 상표이며 상품 구분 목적으로만 표시합니다';

export interface DataSourceCard {
  id: string;
  name: string;
  provider: string;
  /** 데이터셋 식별자(화면에 그대로 보임) */
  ids: string[];
  /** 이 앱에서 쓴 항목 */
  used: string;
  asOf: string;
  /** 테스트용: public/data 파일과 필드 경로(점 구분) */
  asOfCheck?: { file: string; field: string };
  /** 확인된 이용 조건 요지. 확인 못 했으면 TERMS_PENDING */
  terms: string;
  /** 원 사이트(검색어 없이 페이지만) */
  url: string;
  /** 이 앱에서 한 가공 */
  processing: string[];
  /** P30 근거 링크(여러 건일 때, 검색어 없는 주소만) */
  links?: { title: string; url: string }[];
}

export const DATA_SOURCE_CARDS: readonly DataSourceCard[] = [
  {
    id: 'molit-rtms',
    name: '국토교통부 실거래가(아파트·오피스텔 매매·전월세, 분양권전매)',
    provider: '국토교통부(공공데이터포털)',
    ids: ['15126468', '15126474', '15126464', '15126475', '15126471'],
    used: '계약일·전용면적·층·거래금액·보증금·월세·계약 구분(신규·갱신)·지번·건축연도',
    asOf: '2023-12 ~ 2026-11 계약분(최근 36개월)',
    asOfCheck: { file: 'gangnam/trades.json', field: 'period.to' },
    terms: '아파트 매매: 이용허락범위 제한 없음(데이터셋 페이지 표기). 나머지 4종: ' + TERMS_PENDING,
    url: 'https://www.data.go.kr/data/15126468/openapi.do',
    processing: [
      '강남구(시군구 코드 11680)만 받음, 해제 거래는 빼고 건수만 남김, 분양권·입주권·직거래는 비교 사례에서 뺌',
      '전용면적으로 평형대(아파트)·오피스텔 면적을 나눔, 단지 이름·지번으로 단지를 묶음',
      '시점 지수로 과거 거래를 기준월로 보정해 추정 범위를 냄(참고용)',
      '실거래가는 신고 기준이며 해제·정정될 수 있음',
    ],
  },
  {
    id: 'molit-kapt',
    name: '공동주택 단지 목록·기본 정보',
    provider: '국토교통부(공공데이터포털)',
    ids: ['15057332', '15058453'],
    used: '단지 코드·이름·법정동·지번 주소·세대수·사용승인일·최고층',
    asOf: '2026-11-14 수집',
    terms: TERMS_PENDING,
    url: 'https://www.data.go.kr/data/15057332/openapi.do',
    processing: ['실거래 단지와 지번(PNU)·이름으로 연결, 분류가 아파트·주상복합인 단지만'],
  },
  {
    id: 'molit-gis-building',
    name: 'GIS건물통합정보(건물 위치)',
    provider: '국토교통부(공공데이터포털)',
    ids: ['15052097'],
    used: '건물 도형·필지번호(PNU), (P34) 사용승인일·높이·지상층수·건물동명·용도(건물 나이 대체 근거·3D 준비)',
    asOf: '2026-11-09 파일',
    asOfCheck: { file: 'gangnam/complexes.json', field: 'coord.base_date' },
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    url: 'https://www.data.go.kr/data/15052097/fileData.do',
    processing: [
      '강남구 건물만, 필지마다 건물 면적 가중 중심점을 구해 좌표계(EPSG:5186)를 WGS84로 바꿈',
      '지오코더로 좌표를 만들지 않음',
      '(P34) 건축물대장을 받기 전에는 단지 필지 건물의 사용승인일로 단지 준공 날짜를 채움. 다른 자료의 준공 연도보다 1년 넘게 이른 건물(철거 전 건물로 보임)은 뺌',
      '(P34) 동별 건물 바닥 모양(1m 단순화)은 만들되 배포하지 않음(이용 조건 확인 전)',
    ],
  },
  {
    id: 'molit-building-register',
    name: '건축HUB 건축물대장정보(표제부·총괄표제부·전유공용면적)',
    provider: '국토교통부(공공데이터포털)',
    ids: ['15134735'],
    used: '동별 사용승인일·높이·지상층수·세대수, 호별 전용·공용면적(건물 나이·평형 구성)',
    asOf: '아직 받지 못함(서비스키 활용 신청 전, 2026-11-21 확인)',
    terms: TERMS_PENDING,
    url: 'https://www.data.go.kr/data/15134735/openapi.do',
    processing: [
      '단지 필지번호(PNU)만 보내 단지마다 한 번 받음(사용자 입력은 보내지 않음)',
      '단지 대표 사용승인일 = 세대수가 가장 많은 날짜(같으면 이른 날짜), 동마다 다르면 범위도 보임',
      '받기 전에는 GIS건물통합정보 → 공동주택 단지 정보 → 실거래 건축연도 순서로 날짜를 채움',
    ],
  },
  {
    id: 'bok-ecos',
    name: '한국은행 경제통계시스템(ECOS): 금리·KOSPI·원/달러',
    provider: '한국은행(KOSPI 작성기관 한국거래소)',
    ids: ['121Y002', '121Y006', '901Y014', '731Y004', '802Y001', '731Y001'],
    used: '예금은행 수신·대출 금리(신규취급액), KOSPI 월말 종가, 원/달러 말일 매매기준율(802Y001·731Y001은 값 대조에만)',
    asOf: '금리 2026-09, KOSPI 2026-09',
    asOfCheck: { file: 'indices.json', field: 'base_month' },
    terms: TERMS_PENDING,
    url: 'https://ecos.bok.or.kr',
    processing: [
      'KOSPI는 월별 값을 내보내지 않고 3·5·10년 연평균·최대 하락폭·이동 5년 연평균 범위만 계산해 보여 줌',
      '가격 지수(배당 제외), 과거 기록이며 앞으로의 수익을 뜻하지 않음',
    ],
  },
  {
    id: 'fss-finlife',
    name: '금융상품통합비교공시(대출·예적금 상품)',
    provider: '금융감독원',
    ids: [],
    used: '주택담보대출·신용대출 금리, 정기예금·적금 금리',
    asOf: '2026-11-14 수집(공시월 2026-10)',
    terms: TERMS_PENDING,
    url: 'https://finlife.fss.or.kr',
    processing: ['상품 비교 정보만 보여 줌(가입·신청 링크 없음), 카드론 제외, 은행권 정기예금 12개월 중앙값·상위 5개 계산'],
  },
  {
    id: 'seoul-brokers',
    name: '서울시 부동산 중개업소 정보',
    provider: '서울특별시(서울 열린데이터광장)',
    ids: ['OA-23037'],
    used: '등록번호·사무소명(사업자 상호)·대표자(중개업자명)·주소·전화·상태·좌표',
    asOf: '2026-11-16',
    asOfCheck: { file: 'gangnam/brokers.json', field: 'source_as_of' },
    terms: KOGL_TYPE1,
    url: 'https://data.seoul.go.kr/dataList/OA-23037/S/1/datasetView.do',
    processing: [
      '강남구 영업중만 보여 줌(휴업·업무정지는 빼고 건수만). 행정처분 이력 필드는 자료에 없음',
      '좌표: 원자료 X·Y를 UTM-K(EPSG:5179)로 보고 WGS84로 변환. 같은 필지 건물 중심점과 비교해 중앙값 10.7m 차이(검증)',
      '전화는 하이픈만 정리, 메모가 섞인 원문은 그대로 보여 주고 전화 연결은 첫 번호',
      '중개사무소에 점수·평점·순위를 매기지 않음',
    ],
  },
  {
    id: 'seoul-land-price',
    name: '서울시 개별공시지가 정보',
    provider: '서울특별시(서울 열린데이터광장)',
    ids: ['OA-1180'],
    used: '단지 필지(PNU)의 연도별 개별공시지가(원/㎡)·기준년월(1990~2026년 파일)',
    asOf: '2026-11-27',
    asOfCheck: { file: 'gangnam/complex-land-price.json', field: 'source.fetched_on' },
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    url: 'https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do',
    processing: [
      '연도별 파일을 사람이 한 번 받아(npm run fetch:land-price) 이 앱 단지 필지로만 거름 — 서울 전체 원본은 저장소에 넣지 않음, 화면·빌드는 외부에 요청하지 않음(원칙 5 예외, 확인 전 H-60)',
      '단지 카드는 대표 필지 값만 보여 줌(필지 여러 개를 평균 내지 않음). 원/㎡만, 평 환산·시세와 비교하지 않음',
      '같은 필지·같은 해가 두 줄이면 1월 1일 기준 줄 하나만',
    ],
  },
  {
    id: 'seoul-academies',
    name: '서울시 학원 교습소정보',
    provider: '서울특별시(서울 열린데이터광장)',
    ids: ['OA-23036'],
    used: '운영 중 학원·교습소 이름·분야·좌표',
    asOf: '2026-11-15',
    asOfCheck: { file: 'gangnam/complex-education.json', field: 'sources.academies.as_of' },
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    url: 'https://data.seoul.go.kr/dataList/OA-23036/S/1/datasetView.do',
    processing: [
      '원자료 X·Y(UTM-K)를 WGS84로 바꿔 단지에서 500m·1km 안 학원 수를 셈(직선거리)',
      '단지 1km 원이 서울 밖(성남 등)에 걸치면 그 부분은 서울 자료가 없어 상가(상권)정보 학원 점을 더함',
      '분야(독서실·직업기술 포함)를 펼쳐 볼 수 있고, "독서실·직업기술 제외"를 켜면 그 수로 판정함(기본 꺼짐)',
    ],
  },
  {
    id: 'sbiz-stores',
    name: '상가(상권)정보',
    provider: '소상공인시장진흥공단(공공데이터포털)',
    ids: ['15012005'],
    used: '학원 6개 소분류(서울 밖 학원 수), 지도 편의시설',
    asOf: '2026-09',
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    url: 'https://www.data.go.kr/data/15012005/fileData.do',
    processing: ['원자료 위도·경도 그대로, 조사 범위(강남구 + 경계 1.5km)만'],
  },
  {
    id: 'schools-zones',
    name: '학교 위치·초등학교 통학구역(학구도)',
    provider: '한국교육시설안전원(공공데이터포털)',
    ids: ['15021148', '15159265', '15159266'],
    used: '운영 중 초·중학교 위치, 초등학교 통학구역 도형과 학교 연계',
    asOf: '학교 2026-10-01, 통학구역 2026-09-20',
    asOfCheck: { file: 'gangnam/complex-education.json', field: 'sources.schools.as_of' },
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    url: 'https://www.data.go.kr/data/15021148/standard.do',
    processing: [
      '통학구역 도형(EPSG:5186)을 WGS84로 바꿔 단지 위치가 든 구역을 찾음(참고용, 실제 배정은 교육지원청 확인)',
      '거리는 단지 위치에서의 직선거리(걸어서 재는 거리가 아님)',
    ],
  },
  {
    id: 'libraries',
    name: '전국도서관표준데이터',
    provider: '공공데이터포털',
    ids: ['15013109'],
    used: '도서관 이름·위치(작은도서관·어린이도서관 포함)',
    asOf: '2026-10-14',
    asOfCheck: { file: 'gangnam/complex-education.json', field: 'sources.libraries.as_of' },
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    url: 'https://www.data.go.kr/data/15013109/standard.do',
    processing: ['좌표 없는 행 제외, 가장 가까운 도서관까지 직선거리'],
  },
  {
    id: 'vworld',
    name: '브이월드 배경 지도·필지 정보',
    provider: '국토교통부(브이월드)',
    ids: [],
    used: '배경 지도 타일(WMTS), 연속지적도·토지이용계획·토지특성·개별공시지가(필지 조회), 법정동·필지 경계',
    asOf: '조회할 때(필지 조회), 경계는 지도 스냅샷 기준일',
    terms: '배경 지도·2D 데이터: 공공누리 1유형(원본 지도 기록). 토지 정보 API: ' + TERMS_PENDING,
    url: 'https://www.vworld.kr',
    processing: [
      '필지 조회는 누른 위치 하나(필지번호 또는 좌표)만 서버 함수로 보내고 응답을 저장하지 않음',
      '지오코더(주소 → 좌표)를 쓰지 않음',
    ],
  },
  {
    id: 'gosi',
    name: '계획·사업 고시(정비·도시계획 고시·공고)',
    provider: '강남구청·서울특별시·국토교통부(원문 고시·공고)',
    ids: [],
    used: '고시 문서 10건의 적용 항목·사업 단계·공람 기한',
    asOf: '2026-10-26 추출',
    terms: TERMS_PENDING,
    url: 'https://www.gangnam.go.kr',
    processing: [
      '원출처: 강남구 구보·강남구청 고시공고, 서울도시공간포털·서울시 도시계획 소식, 국가법령정보센터 행정규칙, 국토교통부 보도자료',
      'Propedia 프로토타입 DB가 원문에서 추출·검증한 결과를 옮김(검수 전 항목은 건수만)',
      '고시는 근거로만 보여 주고 가격·정렬 값에 섞지 않음',
    ],
  },
  {
    id: 'seoul-map-layers',
    name: '지도 레이어(지하철역·버스 정류장·노선)',
    provider: '서울특별시(서울 열린데이터광장)',
    ids: ['OA-21232', 'OA-21231', 'OA-21230', 'OA-21233'],
    used: '역·정류장 위치, 버스 노선',
    asOf: '지도 스냅샷 기준일',
    terms: KOGL_TYPE1,
    url: 'https://data.seoul.go.kr',
    processing: ['원자료 좌표 그대로, 원본 지도에서 정적 파일로 옮김'],
  },
  {
    id: 'seoul-life',
    name: '생활 시설(버스 정류장·대형마트·병원)',
    provider: '서울특별시(서울 열린데이터광장)',
    ids: ['OA-15067', 'OA-16096', 'OA-16479'],
    used: '단지에서 가장 가까운 버스 정류장·대형마트·종합병원, 300m 안 정류장 수, 1km 안 병원 수(모두 직선거리)',
    asOf: '2026-12-03',
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기, 2026-12-03 확인)',
    url: 'https://data.seoul.go.kr',
    processing: [
      '영업 중인 곳만(폐업·휴업은 뺌). 대형마트는 기업형 슈퍼를 빼고, 병원은 종합병원·병원·치과병원·한방병원만',
      '좌표: 인허가 자료의 X·Y를 중부원점(EPSG:5174)으로 보고 변환. 같은 이름 병원 점과 비교해 중앙값 4m 차이(검증)',
      '서울 자료라 성남 등 서울 밖 시설은 없음',
    ],
  },
  {
    id: 'seoul-redev',
    name: '정비사업 추진현황(재건축·재개발)',
    provider: '서울특별시(서울 열린데이터광장)',
    ids: ['OA-22856'],
    used: '단지 상세 "개발 계획" — 이 단지의 정비사업과 지금 단계·날짜, 직선거리 1km 안 정비사업(최대 3개), 목록 카드 배지, 지도 "개발 계획" 레이어',
    asOf: '2026-06-30',
    terms: '이용허락범위 제한 없음(데이터셋 페이지 표기, 2026-12-03 확인)',
    url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do',
    processing: [
      '강남구 줄만. 단계는 원자료 "사업추진단계"를 쉬운 이름으로 바꾸고, 날짜는 그 단계 최초 날짜(없으면 단계 확인 불가)',
      '단지와 잇기: 고시 구역 경계 안(경계가 있을 때) 또는 지번 일치만 — 이름이 비슷한 것만으로는 잇지 않음',
      '사업 영향·끝나는 때는 쓰지 않음. 조감도는 공식 기관 페이지 링크만',
    ],
  },
  {
    id: 'parks',
    name: '전국도시공원정보표준데이터',
    provider: '공공데이터포털',
    ids: ['15012890'],
    used: '단지에서 가장 가까운 공원(근린공원 이상, 직선거리)',
    asOf: '2026-12-03',
    terms: '이용허락범위 제한 없음',
    url: 'https://www.data.go.kr/data/15012890/standard.do',
    processing: ['근린·체육·수변·역사·문화·도시농업 공원만(소공원·어린이공원은 뺌)'],
  },
  {
    id: 'reference-layers',
    name: '참고 레이어(도시계획사업·의제처리구역)',
    provider: '서울특별시(서울 열린데이터광장)·공공데이터포털',
    ids: ['OA-22712', '15082965'],
    used: '참고용 구역 도형(필지 조회 참고 정보). 지금 배포에서는 꺼 두어 보이지 않아요',
    asOf: '지도 스냅샷 기준일',
    terms: '공공누리 4유형: 출처 표시, 상업적 이용 금지, 변경 금지(참고·비상업 표시)',
    url: 'https://data.seoul.go.kr/dataList/OA-22712/S/1/datasetView.do',
    processing: [
      '좌표계 변환(EPSG:5174 → WGS84)·소수 6자리 반올림, 도형 자르기·단순화 없음',
      '강남구에 걸친 도형만 고르고 완전히 같은 행은 하나만 남김, 출처 표시용 필드를 덧붙임',
    ],
  },
  {
    // P30 I-1 data-src/regulations.yaml(출처는 계획서 v3 부록, 원문 대조는 관문 H-53)
    id: 'regulations',
    name: '규제 지정 정보(조정대상지역·투기과열지구·서울 전역 아파트 토지거래허가구역)',
    provider: '언론 보도 4건(주간경향·데일리안·이코노미스트·뉴스핌) — 원문은 국토교통부·서울특별시 공고',
    ids: [],
    used: '규제 이름·적용 범위·대상·기간·예정된 결정(지도 규제 칩·인스펙터·필지 패널·지역 목록)',
    asOf: '2026-11-20 확인',
    asOfCheck: { file: 'regulations.json', field: 'regulations.0.asOf' },
    terms: '기사 본문을 옮기지 않고 사실(범위·대상·기간)만 적음. 원문(국토교통부 보도자료·관보·서울시 공고) 대조 전',
    url: 'https://www.molit.go.kr',
    links: [
      { title: '주간경향 — 서울 전체 토지거래허가구역 지정', url: 'https://weekly.khan.co.kr/article/202510151031001' },
      { title: '데일리안 — 10·15 대책 Q&A', url: 'https://www.dailian.co.kr/news/view/1559585/' },
      { title: '이코노미스트 — 오피스텔 제외, 단지 안 연립·다세대 포함', url: 'https://economist.co.kr/article/view/ecn202510180019' },
      { title: '뉴스핌 — 국토교통부 "지정 연장 12월 결론"', url: 'https://www.newspim.com/news/view/20261113001166' },
    ],
    processing: [
      '확인 상태: 3건 모두 원문 대조 전이라 화면에 "확인 전" 배지를 붙임',
      '끝나는 날이 지나면 "지정 기간이 지났어요. 연장 여부 확인 전"으로 바꿈(자동)',
      '2026년 12월 정부 결정이 나오면 이 자료만 고치면 지도·필지 패널·지역 목록 문구가 함께 바뀜',
    ],
  },
];

/** 검토했지만 지금은 쓰지 않는 자료(이유와 함께) */
export const UNUSED_SOURCES: readonly { name: string; ids: string[]; reason: string }[] = [
  {
    name: '서울시 어린이집 정보 · 전국어린이집표준데이터',
    ids: ['OA-20300', '15013108'],
    reason: '지금은 쓰지 않아요. 공공누리 4유형이거나 2019년 기준·좌표가 없어서예요',
  },
  {
    name: '국제 주요국 주가지수(OECD) · S&P500',
    ids: ['902Y002'],
    reason: '지금은 쓰지 않아요. S&P500 이름의 지수가 아니거나 재배포를 허락하는 출처를 확인하지 못했어요',
  },
  {
    name: '공동주택 공시가격',
    ids: ['3073746'],
    reason: '지금은 쓰지 않아요. 받은 파일의 열 배치를 확인하지 못했어요',
  },
];
