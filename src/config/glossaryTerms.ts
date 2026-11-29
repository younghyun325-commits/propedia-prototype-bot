/**
 * P29 B 용어 사전 — 가벼운 목록(id·이름·다른 이름·분류·한 줄 설명·검토 상태). 쉬운 설명 버튼(<Term>)과 화면 글 검사가 쓴다.
 * 자세히·예시·나에게 왜 중요한가·관련 용어·출처는 설명 창을 열 때 받는 glossaryDetails.ts(지연 로드)에 둔다(B-8).
 *
 * 쉬운 말 규칙(CLAUDE.md "쉬운 말 규칙"): 한 문장 40자 안팎, 정의 → 예시 → 나에게 왜 중요한가, 약어는 풀어 쓰기,
 * 예시는 '예를 들어' + 가상 숫자(rules.yaml 규칙 값과 같은 숫자 금지), 날짜·지역 범위·기간은 쓰지 않음(P30 regulations.yaml).
 * 고칠 문장은 이 파일에서 고치고 검토가 끝나면 review를 'reviewed'로 바꾼다(검토표: npm run review:glossary).
 * '내 돈' 세 개념과 보유 자산(합계)의 이름·정의는 glossary.ts(P24~P26) 값을 그대로 가져온다(바꾸지 않음).
 */
import { ASSETS_TOTAL_LABEL, MONEY_CONCEPTS, type GlossaryIndexEntry } from './glossary';

export const GLOSSARY_INDEX: readonly GlossaryIndexEntry[] = [
  // ── 돈·대출 ─────────────────────────────────────────
  { id: 'ltv', term: 'LTV', aka: ['주택담보인정비율', '담보인정비율'], category: 'money', short: '집값 중에서 은행이 빌려줄 수 있는 몫의 비율이에요.', review: 'reviewed' },
  { id: 'dsr', term: 'DSR', aka: ['총부채원리금상환비율'], category: 'money', short: '한 해 소득 중에서 모든 대출의 원금과 이자로 나가는 돈의 비율이에요.', review: 'reviewed' },
  { id: 'stress-dsr', term: '스트레스 DSR', aka: ['스트레스 가산금리'], category: 'money', short: '금리가 오를 수 있다고 보고 금리를 더 높게 잡아 DSR을 계산하는 방식이에요.', review: 'reviewed' },
  { id: 'mortgage', term: '주택담보대출', aka: ['주담대'], category: 'money', short: '사려는 집을 담보로 맡기고 은행에서 빌리는 돈이에요.', review: 'reviewed' },
  { id: 'credit-loan', term: '신용대출', category: 'money', short: '담보 없이 내 소득과 신용만 보고 빌리는 돈이에요.', review: 'reviewed' },
  { id: 'overdraft', term: '마이너스통장', category: 'money', short: '정해 둔 한도 안에서 필요할 때 꺼내 쓰고, 쓴 만큼 이자를 내는 신용대출이에요.', review: 'reviewed' },
  { id: 'annuity', term: '원리금균등', aka: ['원리금균등상환'], category: 'money', short: '매달 갚는 원금과 이자를 합친 금액이 처음부터 끝까지 같은 방식이에요.', review: 'reviewed' },
  { id: 'equal-principal', term: '원금균등', aka: ['원금균등상환'], category: 'money', short: '매달 같은 금액의 원금에 남은 빚의 이자를 더해 갚는 방식이에요.', review: 'reviewed' },
  { id: 'bullet', term: '만기일시', aka: ['만기일시상환'], category: 'money', short: '빌리는 동안은 이자만 내고, 원금은 끝나는 날 한꺼번에 갚는 방식이에요.', review: 'reviewed' },
  { id: 'after-tax-rate', term: '세후 금리', category: 'money', short: '예금 이자에서 세금을 떼고 실제로 받는 이자의 비율이에요.', review: 'reviewed' },
  { id: 'opportunity-cost', term: '기회비용', category: 'money', short: '하나를 고르느라 포기한 다른 선택에서 얻을 수 있었던 이익이에요.', review: 'reviewed' },
  { id: 'required-growth', term: '필요 연 상승률', category: 'money', short: '팔았을 때 예금에 둔 것과 같아지려면 집값이 해마다 올라야 하는 비율이에요.', review: 'reviewed' },
  { id: 'breakeven-rent', term: '손익분기 임대료', aka: ['손익분기 월세'], category: 'money', short: '집값이 오르지 않아도 예금과 같아지려면 받아야 하는 월세예요.', review: 'reviewed' },
  { id: 'acquisition-costs', term: '부대비용', aka: ['취득 부대비용'], category: 'money', short: '집값 말고도 집을 살 때 함께 드는 세금과 수수료 같은 돈이에요.', review: 'reviewed' },
  { id: 'acquisition-tax', term: '취득세', category: 'money', short: '집이나 땅을 샀을 때 지방자치단체에 내는 세금이에요.', review: 'reviewed' },
  // P56 "더 알려 주기"·답 조건 문장(취득세 집 수를 세대 기준으로 셈). 숫자 없이, 검토 전
  { id: 'household', term: '세대', category: 'money', short: '주민등록에 함께 올라 같이 사는 가족 묶음이에요. 집 수를 셀 때 이 묶음을 함께 볼 수 있어요.', review: 'reviewed' },
  { id: 'brokerage-fee', term: '중개보수', aka: ['중개수수료'], category: 'money', short: '공인중개사가 거래를 도와준 대가로 내는 돈이에요.', review: 'reviewed' },
  { id: 'cash', term: MONEY_CONCEPTS.cash.name, category: 'money', short: MONEY_CONCEPTS.cash.definition, review: 'reviewed' },
  { id: 'equity', term: MONEY_CONCEPTS.equity.name, category: 'money', short: MONEY_CONCEPTS.equity.definition, review: 'reviewed' },
  { id: 'net-out-of-pocket', term: MONEY_CONCEPTS.netOutOfPocket.name, category: 'money', short: MONEY_CONCEPTS.netOutOfPocket.definition, review: 'reviewed' },
  { id: 'assets-total', term: ASSETS_TOTAL_LABEL, aka: ['보유 자산'], category: 'money', short: '보유 현금·예금, 처분할 자산, 돌려받을 보증금을 모두 더한 돈이에요.', review: 'reviewed' },
  // ── 집과 거래 ───────────────────────────────────────
  { id: 'area-band', term: '평형대', category: 'home', short: '전용면적을 평 단위로 묶어 10평대·20평대처럼 나눈 구간이에요.', review: 'reviewed' },
  { id: 'exclusive-area', term: '전용면적', category: 'home', short: '현관문 안쪽, 우리 집만 쓰는 공간의 넓이예요.', review: 'reviewed' },
  // P57 조감도·평면도(숫자 없이, 검토 전)
  { id: 'rendering', term: '조감도', aka: ['투시도'], category: 'planning', short: '지을 건물을 하늘에서 내려다본 것처럼 그린 그림이에요. 계획 초안이라 실제와 다를 수 있어요.', review: 'reviewed' },
  { id: 'floorplan', term: '평면도', category: 'home', short: '집 안의 방·거실·부엌 자리를 위에서 본 모양으로 그린 그림이에요.', review: 'reviewed' },
  { id: 'supply-area', term: '공급면적', category: 'home', short: '전용면적에 계단·복도처럼 함께 쓰는 공간을 나눠 더한 넓이예요.', review: 'reviewed' },
  { id: 'owner-occupy', term: '실거주', category: 'home', short: '산 집에 내가 직접 들어가 사는 것이에요.', review: 'reviewed' },
  { id: 'jeonse', term: '전세', category: 'home', short: '큰 보증금을 맡기고 월세 없이 집을 빌려 사는 방식이에요.', review: 'reviewed' },
  { id: 'wolse', term: '월세', category: 'home', short: '보증금을 맡기고 매달 정해진 돈을 내며 집을 빌려 사는 방식이에요.', review: 'reviewed' },
  { id: 'deposit', term: '보증금', category: 'home', short: '집을 빌릴 때 집주인에게 맡겼다가 계약이 끝나면 돌려받는 돈이에요.', review: 'reviewed' },
  { id: 'jeonse-ratio', term: '전세가율', category: 'home', short: '집값에서 전세 보증금이 차지하는 비율이에요.', review: 'reviewed' },
  { id: 'actual-price', term: '실거래가', aka: ['실거래'], category: 'home', short: '실제로 사고판 값으로, 나라에 신고된 거래 금액이에요.', review: 'reviewed' },
  { id: 'estimate-range', term: '추정 범위', category: 'home', short: '비슷한 거래들로 계산한 시세의 아래쪽·가운데·위쪽 값이에요.', review: 'reviewed' },
  { id: 'estimate-grade', term: '추정 등급', aka: ['신뢰도 등급'], category: 'home', short: '추정 시세를 얼마나 믿을 수 있는지 A·B·C로 나눈 표시예요.', review: 'reviewed' },
  { id: 'fit-status', term: '조건 비교 색', aka: ['신호등'], category: 'home', short: '단지를 내가 고른 조건과 비교해 초록·파랑·노랑·빨강·회색으로 나눈 표시예요.', review: 'reviewed' },
  { id: 'median', term: '중앙값', category: 'home', short: '값들을 크기 순서로 세웠을 때 한가운데 있는 값이에요.', review: 'reviewed' },
  { id: 'official-land-price', term: '공시지가', category: 'home', short: '나라가 해마다 정해 알리는 땅 1㎡의 가격이에요.', review: 'reviewed' },
  { id: 'individual-land-price', term: '개별공시지가', category: 'home', short: '필지 하나하나에 대해 시·군·구가 정해 알리는 땅 1㎡의 가격이에요.', review: 'reviewed' },
  { id: 'apt-official-price', term: '공동주택 공시가격', aka: ['공시가격'], category: 'home', short: '아파트 같은 공동주택 한 채마다 나라가 정해 알리는 가격이에요.', review: 'reviewed' },
  { id: 'building-register', term: '건축물대장', category: 'home', short: '건물의 위치·면적·용도·지은 날 같은 정보를 적어 둔 공식 장부예요.', review: 'reviewed' },
  { id: 'use-approval-date', term: '사용승인일', aka: ['준공일'], category: 'home', short: '다 지은 건물을 써도 된다고 구청 등이 승인한 날이에요.', review: 'reviewed' },
  { id: 'chopuma', term: '초품아', category: 'home', short: '단지 안이나 바로 옆에 초등학교가 있는 아파트를 부르는 말이에요.', review: 'reviewed' },
  { id: 'school-zone-map', term: '학구도', aka: ['통학구역'], category: 'home', short: '초등학교마다 다니는 아이들이 사는 범위를 그려 둔 지도예요.', review: 'reviewed' },
  // P53 목적 3종(D169). 세금·대출 숫자는 넣지 않는다
  { id: 'purpose-first-home', term: '무주택 실수요자', category: 'home', short: '지금 가진 집이 없고, 직접 들어가 살 집을 찾는 사람이에요.', review: 'reviewed' },
  { id: 'purpose-move-up', term: '갈아타기 1주택자', category: 'home', short: '집이 1채 있고, 다른 집으로 옮기거나 더 넓은 집으로 가려는 사람이에요.', review: 'reviewed' },
  { id: 'purpose-remote-investor', term: '원정 투자자', category: 'home', short: '다른 지역에 살면서, 직접 살기보다 투자 목적으로 집을 보는 사람이에요.', review: 'reviewed' },
  // ── 규제 ────────────────────────────────────────────
  { id: 'adjusted-area', term: '조정대상지역', category: 'regulation', short: '나라가 집값 흐름을 보고 대출·세금 규칙을 더 엄격하게 적용하는 지역이에요.', review: 'reviewed' },
  { id: 'speculation-zone', term: '투기과열지구', category: 'regulation', short: '투기가 몰릴 수 있다고 보고 조정대상지역보다 더 강한 규칙을 적용하는 지역이에요.', review: 'reviewed' },
  { id: 'land-permit-zone', term: '토지거래허가구역', aka: ['토허제', '토허구역'], category: 'regulation', short: '이 구역에서 아파트를 사려면 먼저 구청의 허가를 받아야 해요.', review: 'reviewed' },
  { id: 'residence-duty', term: '실거주 의무', category: 'regulation', short: '집을 산 뒤 정해진 기간 동안 그 집에 직접 살아야 하는 의무예요.', review: 'reviewed' },
  { id: 'regulated-area', term: '규제지역', category: 'regulation', short: '조정대상지역과 투기과열지구를 함께 부르는 말이에요.', review: 'reviewed' },
  // P55 유형 칩 이름(숫자 없음, 검토 전 — H-52)
  { id: 'outside-land-permit', term: '토지거래허가구역 밖', category: 'regulation', short: '토지거래허가구역에 들지 않아 사고팔 때 구청 허가가 필요 없는 곳이에요.', review: 'reviewed' },
  { id: 'in-redevelopment', term: '정비사업 진행 단지', category: 'planning', short: '재건축·재개발 같은 정비사업 구역 안에 있는 단지예요.', review: 'reviewed' },
  { id: 'auction', term: '경매', category: 'home', short: '법원이 집을 팔아 빚을 갚게 할 때, 가장 높은 값을 낸 사람에게 파는 방식이에요.', review: 'reviewed' },
  // ── 도시계획 ────────────────────────────────────────
  { id: 'zoning', term: '용도지역', category: 'planning', short: '땅마다 주거·상업·공업처럼 쓸 수 있는 용도와 지을 수 있는 크기를 정한 구분이에요.', review: 'reviewed' },
  { id: 'district-unit-plan', term: '지구단위계획구역', aka: ['지구단위계획'], category: 'planning', short: '동네를 계획적으로 가꾸려고 건물의 쓰임·높이·모양 규칙을 따로 정해 둔 구역이에요.', review: 'reviewed' },
  { id: 'urban-facility', term: '도시계획시설', category: 'planning', short: '도로·공원·학교처럼 도시에 꼭 필요한 시설을 두기로 정한 자리예요.', review: 'reviewed' },
  { id: 'deemed-zone', term: '의제처리구역', category: 'planning', short: '다른 큰 사업을 허가하면서 도시계획 결정도 함께 처리한 것으로 보는 구역이에요.', review: 'reviewed' },
  { id: 'maintenance-zone', term: '정비구역', category: 'planning', short: '낡은 동네를 재개발·재건축하려고 시·구가 범위를 정해 지정한 구역이에요.', review: 'reviewed' },
  { id: 'reconstruction', term: '재건축', category: 'planning', short: '낡은 아파트를 허물고 그 자리에 새 아파트를 짓는 사업이에요.', review: 'reviewed' },
  { id: 'remodeling', term: '리모델링', category: 'planning', short: '건물을 허물지 않고 뼈대를 남긴 채 넓히거나 층을 올려 고치는 일이에요.', review: 'reviewed' },
  { id: 'reconstruction-check', term: '재건축진단', category: 'planning', short: '재건축이 필요할 만큼 건물이 낡았는지 전문 기관이 조사하는 절차예요.', review: 'reviewed' },
  { id: 'gosi', term: '고시·공고', aka: ['고시', '공고'], category: 'planning', short: '나라나 시·구가 정한 계획과 결정을 모두가 알 수 있게 공식으로 알리는 글이에요.', review: 'reviewed' },
  // ── 지도 ────────────────────────────────────────────
  { id: 'legal-dong', term: '법정동', category: 'map', short: '법으로 정한 동 이름이에요. 주소와 토지 기록에 쓰여요.', review: 'reviewed' },
  { id: 'parcel', term: '필지', category: 'map', short: '토지 기록에서 하나의 번호를 가진 땅 한 덩어리예요.', review: 'reviewed' },
  { id: 'pnu', term: 'PNU', aka: ['필지번호'], category: 'map', short: '필지마다 붙은 19자리 고유 번호예요.', review: 'reviewed' },
  { id: 'cadastral-map', term: '지적도', aka: ['연속지적도'], category: 'map', short: '필지의 경계와 번호를 그려 둔 공식 지도예요.', review: 'reviewed' },
  { id: 'layer', term: '레이어', category: 'map', short: '지도 위에 겹쳐 그리는 정보 한 겹이에요. 켜고 끌 수 있어요.', review: 'reviewed' },
  { id: 'zoom', term: '줌', category: 'map', short: '지도를 얼마나 크게 확대해서 보는지 나타내는 정도예요.', review: 'reviewed' },
];
