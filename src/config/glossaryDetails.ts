/**
 * P29 B 용어 사전 — 자세히·예시·나에게 왜 중요한가·관련 용어·출처. 설명 창을 열 때(또는 /glossary 화면에서) 받는 묶음(B-8).
 * 쉬운 말 규칙은 glossaryTerms.ts 머리와 CLAUDE.md "쉬운 말 규칙". 예시는 '예를 들어' + 가상 숫자만(rules.yaml 규칙 값과 같은 숫자 금지,
 * tests/p29-glossary-shape.test.ts). 출처는 국가법령정보센터 조문 링크(사람이 원문을 확인할 곳), 모르면 비워 둔다.
 */
import type { GlossaryDetail } from './glossary';

const LAW = (name: string, article: string) => `https://www.law.go.kr/법령/${name}/${article}`;

export const GLOSSARY_DETAILS: Readonly<Record<string, GlossaryDetail>> = {
  // ── 돈·대출 ─────────────────────────────────────────
  ltv: {
    // P30 A: 예시 숫자는 규칙 값과 겹치지 않는 가상 숫자(70·5는 규칙 값과 같아 55%·20억·11억)
    whyItMatters: '비율이 낮을수록 내 돈이 더 필요해요. 예를 들어 비율이 55%라면 20억 원 집에 11억 원까지 빌릴 수 있어요.',
    long: 'LTV(집값 대비 대출 비율)는 집을 담보로 빌릴 수 있는 최대 몫을 정해요. 비율은 지역, 가진 집 수, 처음 사는지에 따라 달라질 수 있어요. 이 앱은 규칙 표에 있는 값으로만 계산해요.',
    related: ['dsr', 'mortgage', 'regulated-area'],
  },
  dsr: {
    whyItMatters: '이 비율에 한도가 있어서, 소득이 같아도 다른 대출이 많으면 새로 빌릴 수 있는 돈이 줄어요.',
    example: '예를 들어 연소득이 1억 원이고 한 해에 갚는 원금과 이자가 모두 3,500만 원이면 DSR은 35%예요.',
    long: 'DSR(총부채원리금상환비율)은 주택담보대출·신용대출 같은 모든 대출을 함께 봐요. 은행인지 저축은행인지에 따라 한도가 다를 수 있어요.',
    related: ['stress-dsr', 'ltv', 'credit-loan'],
  },
  'stress-dsr': {
    whyItMatters: '실제 금리보다 높게 계산하므로, 소득이 같아도 빌릴 수 있는 돈이 줄 수 있어요.',
    example: '예를 들어 실제 금리가 연 4.2%여도 1.2%p를 더한 연 5.4%로 갚을 돈을 계산하는 식이에요.',
    related: ['dsr', 'ltv'],
  },
  mortgage: {
    whyItMatters: '집값 기준(LTV)과 소득 기준(DSR) 같은 여러 한도 중 가장 작은 값까지만 빌릴 수 있어요.',
    related: ['ltv', 'dsr', 'annuity'],
  },
  'credit-loan': {
    whyItMatters: '보통 주택담보대출보다 금리가 높고, DSR에 함께 들어가 집 대출 한도를 줄일 수 있어요.',
    related: ['overdraft', 'dsr'],
  },
  overdraft: {
    whyItMatters: '이 앱은 쓰지 않은 한도까지 모두 빌린 돈으로 보고 계산해서, 한도가 크면 집 대출이 줄 수 있어요.',
    related: ['credit-loan', 'bullet'],
  },
  annuity: {
    whyItMatters: '매달 나가는 돈이 일정해서 생활비 계획을 세우기 쉬워요.',
    long: '처음에는 이자 비중이 크고, 갈수록 원금 비중이 커져요. 이 앱은 상품 공시가 상환 방식을 나누지 않으면 이 방식으로 계산해요.',
    related: ['equal-principal', 'bullet'],
  },
  'equal-principal': {
    whyItMatters: '처음 몇 해는 매달 갚는 돈이 크고, 갈수록 줄어들어요.',
    related: ['annuity', 'bullet'],
  },
  bullet: {
    whyItMatters: '매달 나가는 돈은 적지만, 끝날 때 큰돈을 한 번에 마련해야 해요.',
    example: '예를 들어 1억 원을 빌렸다면 매달 이자만 내다가 마지막 날 1억 원을 갚아요.',
    related: ['annuity', 'overdraft'],
  },
  'after-tax-rate': {
    whyItMatters: '이 앱은 집과 예금을 비교할 때 세금을 뗀 뒤의 이자로 비교해요.',
    example: '예를 들어 세전 금리가 연 3.2%이고 세금으로 이자의 10%를 뗀다면 세후 금리는 연 2.88%예요.',
    related: ['opportunity-cost'],
    sourceUrl: LAW('소득세법', '제129조'),
  },
  'opportunity-cost': {
    whyItMatters: '집에 돈을 묶으면 그 돈을 예금에 넣어 받을 이자를 포기하는 셈이라, 둘을 함께 따져 봐야 해요.',
    example: '예를 들어 1억 원을 집에 쓰면, 같은 돈을 예금에 넣어 받을 이자가 기회비용이에요.',
    related: ['required-growth', 'after-tax-rate'],
  },
  'required-growth': {
    whyItMatters: '이 비율이 높을수록 집값이 더 많이 올라야 예금과 같아져요.',
    example: '예를 들어 필요 연 상승률이 2.5%라면, 집값이 해마다 2.5%씩 올라야 예금에 둔 것과 같아요.',
    related: ['opportunity-cost', 'breakeven-rent'],
  },
  'breakeven-rent': {
    whyItMatters: '받을 수 있는 월세가 이보다 적으면, 그만큼 집값이 올라야 예금과 같아져요.',
    related: ['required-growth', 'wolse'],
  },
  'acquisition-costs': {
    whyItMatters: '집값만 준비하면 모자랄 수 있어서, 필요한 돈을 셀 때 함께 넣어야 해요.',
    long: '취득세, 중개보수, 등기 비용 등이 들어가요. 이 앱은 규칙 값이 확인되지 않은 비용은 0으로 두고 "반영 안 됨"으로 표시해요.',
    related: ['acquisition-tax', 'brokerage-fee'],
  },
  'acquisition-tax': {
    whyItMatters: '집값이 클수록 커지는 돈이라, 살 때 필요한 돈에 함께 넣어야 해요.',
    related: ['acquisition-costs'],
    sourceUrl: LAW('지방세법', '제11조'),
  },
  'brokerage-fee': {
    whyItMatters: '거래 금액에 따라 받을 수 있는 상한이 정해져 있어서, 계약 전에 중개사무소와 금액을 확인하면 좋아요.',
    related: ['acquisition-costs'],
    sourceUrl: LAW('공인중개사법', '제32조'),
  },
  cash: {
    whyItMatters: '대출 없이 바로 낼 수 있는 돈이라, 계약금처럼 먼저 필요한 돈을 맞춰 볼 때 써요.',
    related: ['assets-total', 'equity'],
  },
  equity: {
    whyItMatters: '자기자본이 클수록 빌려야 하는 돈과 매달 갚을 돈이 줄어요.',
    related: ['net-out-of-pocket', 'assets-total'],
  },
  'net-out-of-pocket': {
    whyItMatters: '전세나 월세를 놓고 사면 받는 보증금만큼 줄지만, 그 보증금은 나중에 돌려줘야 하는 돈이에요.',
    example: '예를 들어 17억 원 집을 사면서 보증금 10억 원을 받고 대출이 없다면, 부대비용을 빼고 7억 원이 필요해요.',
    related: ['equity', 'deposit'],
  },
  'assets-total': {
    whyItMatters: '이 앱은 이 돈을 모두 집값에 쓴다고 보고 최대 매입가를 계산해요.',
    related: ['cash', 'equity'],
  },
  // ── 집과 거래 ───────────────────────────────────────
  'area-band': {
    whyItMatters: '같은 단지라도 평형대가 다르면 가격이 크게 달라서, 같은 평형대끼리 비교해요.',
    long: '이 앱은 공급면적이 아니라 전용면적으로 나눠요. 그래서 광고에서 말하는 평수보다 작게 나올 수 있어요.',
    related: ['exclusive-area', 'supply-area'],
  },
  'exclusive-area': {
    whyItMatters: '실거래 자료와 이 앱의 평형대는 모두 전용면적을 기준으로 해요.',
    example: '예를 들어 전용 76㎡는 약 23평이에요(1평은 약 3.3㎡).',
    related: ['supply-area', 'area-band'],
  },
  'supply-area': {
    whyItMatters: '광고의 "평형"은 보통 공급면적이라, 전용면적 기준인 이 앱의 평형대와 다를 수 있어요.',
    related: ['exclusive-area', 'area-band'],
  },
  // P53 목적 3종 — 목적은 맞는지 판정을 바꾸지 않고, 먼저 볼 규칙의 순서만 바꿔요
  'purpose-first-home': {
    whyItMatters: '이 목적을 고르면 직접 살 때 걸리는 규칙을 먼저 보여 줄 수 있어요. 맞는지 판정은 바뀌지 않아요.',
    related: ['owner-occupy', 'residence-duty'],
  },
  'purpose-move-up': {
    whyItMatters: '이미 집이 있으면 새 집을 살 때 걸리는 규칙이 달라질 수 있어요. 맞는지 판정은 바뀌지 않아요.',
    related: ['owner-occupy', 'regulated-area'],
  },
  'outside-land-permit': {
    whyItMatters: '허가가 필요 없어도 대출·세금 규칙은 따로 적용될 수 있어요.',
    related: ['land-permit-zone'],
  },
  'in-redevelopment': {
    whyItMatters: '사업 단계에 따라 사고팔 수 있는 조건과 입주 시기가 달라질 수 있어요.',
    related: ['maintenance-zone', 'reconstruction'],
  },
  rendering: {
    whyItMatters: '앞으로 어떤 모습이 될지 짐작해 볼 수 있지만, 확정된 모습은 아니에요.',
    related: ['floorplan'],
  },
  floorplan: {
    whyItMatters: '같은 넓이라도 방 배치가 달라 사는 느낌이 달라질 수 있어요.',
    related: ['exclusive-area'],
  },
  household: {
    whyItMatters: '함께 사는 가족에게 집이 있으면 세금 규칙이 달라질 수 있어요.',
    related: ['acquisition-tax'],
  },
  auction: {
    whyItMatters: '일반 매매와 절차·위험이 달라 원문과 전문가 확인이 필요해요.',
    related: ['land-permit-zone'],
  },
  'purpose-remote-investor': {
    whyItMatters: '직접 살지 않으면 전세·월세를 놓을 때 걸리는 규칙을 먼저 보게 돼요. 맞는지 판정은 바뀌지 않아요.',
    related: ['jeonse', 'land-permit-zone'],
  },
  'owner-occupy': {
    whyItMatters: '전세나 월세를 놓을 때와 필요한 돈, 대출 조건, 세금이 달라질 수 있어요.',
    related: ['jeonse', 'wolse', 'residence-duty'],
  },
  jeonse: {
    whyItMatters: '집을 사면서 전세를 놓으면 받은 보증금으로 집값 일부를 낼 수 있지만, 끝나면 돌려줘야 해요.',
    related: ['deposit', 'jeonse-ratio', 'wolse'],
  },
  wolse: {
    whyItMatters: '집주인은 매달 들어오는 돈이 생기지만, 받는 보증금은 전세보다 적어요.',
    related: ['deposit', 'jeonse', 'breakeven-rent'],
  },
  deposit: {
    whyItMatters: '집을 사면서 받는 보증금은 집값에 보탤 수 있지만, 나중에 돌려줘야 하는 돈이에요.',
    related: ['jeonse', 'wolse', 'net-out-of-pocket'],
  },
  'jeonse-ratio': {
    whyItMatters: '전세가율이 높으면 전세를 놓고 살 때 필요한 내 돈이 줄지만, 집값이 내리면 보증금을 돌려주기 어려워질 수 있어요.',
    example: '예를 들어 10억 원 집의 전세 보증금이 5.5억 원이면 전세가율은 55%예요.',
    related: ['jeonse', 'deposit'],
  },
  'actual-price': {
    whyItMatters: '실제로 계약된 값이라 시세를 볼 때 출발점이 되지만, 신고가 늦거나 취소될 수 있어요.',
    related: ['estimate-range', 'median'],
    sourceUrl: LAW('부동산거래신고등에관한법률', '제3조'),
  },
  'estimate-range': {
    whyItMatters: '실제 거래값은 이 범위 안에서도 오르내릴 수 있어서, 한 숫자가 아니라 범위로 보여 줘요.',
    long: '이 앱은 같은 단지·평형대의 최근 거래를 시점에 맞게 고쳐 계산해요. 거래가 적으면 범위가 넓어지고 신뢰도 등급이 낮아져요. 공식 가격이 아니에요.',
    related: ['actual-price', 'median'],
  },
  'estimate-grade': {
    whyItMatters: 'C등급이면 범위가 넓을 수 있어서, 단지 색이 노랑으로 나와요.',
    long: '비슷한 거래가 많고 값이 고르면 A, 적거나 들쭉날쭉하면 C에 가까워요. 오피스텔은 공식 가격 자료가 없어 B까지만 나와요. 점수나 순위가 아니에요.',
    example: '예를 들어 같은 평형대 거래가 몇 건뿐이면 C등급이 나올 수 있어요.',
    related: ['estimate-range', 'fit-status'],
  },
  'fit-status': {
    whyItMatters: '지도에서 내 조건에 맞는 단지와 다시 볼 단지를 한눈에 나눠 볼 수 있어요.',
    long: '초록은 내 돈으로 맞는 곳, 파랑은 대출을 더하면 맞는 곳이에요. 노랑은 확인 필요, 빨강은 조건 밖, 회색은 자료 없음이에요. 점수나 순위가 아니고, 조건을 바꾸면 색도 바뀌어요.',
    example: '예를 들어 추정 범위 위쪽만 내 가격 기준을 넘으면 노랑이에요.',
    related: ['estimate-range', 'estimate-grade'],
  },
  median: {
    whyItMatters: '아주 크거나 작은 거래 하나에 덜 흔들려서, 흔한 값을 평균보다 잘 보여 줘요.',
    example: '예를 들어 7억·9억·20억 원이면 평균은 12억 원이지만 중앙값은 9억 원이에요.',
    related: ['estimate-range'],
  },
  'official-land-price': {
    whyItMatters: '세금과 부담금 계산에 쓰이고, 실제로 사고파는 값과는 다를 수 있어요.',
    related: ['individual-land-price', 'apt-official-price'],
    sourceUrl: LAW('부동산가격공시에관한법률', '제3조'),
  },
  'individual-land-price': {
    whyItMatters: '아파트 필지는 단지 전체 땅의 값이라, 집 한 채 값과는 달라요.',
    related: ['official-land-price', 'parcel'],
    sourceUrl: LAW('부동산가격공시에관한법률', '제10조'),
  },
  'apt-official-price': {
    whyItMatters: '보유세 같은 세금 계산에 쓰이고, 실제 거래값과는 다를 수 있어요.',
    related: ['official-land-price'],
    sourceUrl: LAW('부동산가격공시에관한법률', '제18조'),
  },
  'building-register': {
    whyItMatters: '서류상 용도가 주택인지 아닌지에 따라 대출·세금 규칙이 달라질 수 있어요.',
    related: ['use-approval-date'],
    sourceUrl: LAW('건축법', '제38조'),
  },
  'use-approval-date': {
    whyItMatters: '건물 나이를 셀 때 이 날을 기준으로 하고, 재건축·리모델링을 검토할 수 있는 때와 이어져요.',
    related: ['building-register', 'reconstruction', 'remodeling'],
    sourceUrl: LAW('건축법', '제22조'),
  },
  chopuma: {
    whyItMatters: '아이가 걸어서 학교에 갈 수 있는지 볼 때 쓰지만, 실제 배정은 교육지원청에 확인해야 해요.',
    long: '법으로 정한 기준이 있는 말은 아니에요. 이 앱은 단지에서 학교까지 직선거리로 판정하고, 기준 거리는 직접 고를 수 있어요.',
    related: ['school-zone-map'],
  },
  'school-zone-map': {
    whyItMatters: '집이 어느 통학구역에 있는지에 따라 배정되는 초등학교가 달라질 수 있어요.',
    long: '이 앱의 통학구역 판정은 참고용이에요. 실제 배정은 교육지원청에 확인해야 해요.',
    related: ['chopuma'],
  },
  // ── 규제 ────────────────────────────────────────────
  'adjusted-area': {
    whyItMatters: '이 지역에서 집을 사면 대출 한도가 줄거나 세금이 늘 수 있어요.',
    related: ['speculation-zone', 'regulated-area'],
    sourceUrl: LAW('주택법', '제63조의2'),
  },
  'speculation-zone': {
    whyItMatters: '대출 한도, 분양권 거래, 재건축 조합원 자격 넘기기 같은 일이 제한될 수 있어요.',
    related: ['adjusted-area', 'regulated-area'],
    sourceUrl: LAW('주택법', '제63조'),
  },
  'land-permit-zone': {
    // B-5 말투 기준 문장 그대로
    whyItMatters: '허가를 받아 사면 정해진 기간 동안 직접 살아야 해서, 사자마자 전세나 월세를 줄 수 없어요.',
    long: '허가 대상과 기간은 지정할 때마다 따로 정해요. 실제 범위와 기간은 지정 공고에서 확인해야 해요.',
    related: ['residence-duty', 'regulated-area'],
    sourceUrl: LAW('부동산거래신고등에관한법률', '제10조'),
  },
  'residence-duty': {
    whyItMatters: '이 의무가 있으면 사자마자 전세나 월세를 놓을 수 없어서, 보증금으로 집값을 보탤 수 없어요.',
    related: ['land-permit-zone', 'owner-occupy'],
  },
  'regulated-area': {
    whyItMatters: '규제지역인지에 따라 LTV 같은 대출 비율과 세금 규칙이 달라져요.',
    related: ['adjusted-area', 'speculation-zone', 'ltv'],
  },
  // ── 도시계획 ────────────────────────────────────────
  zoning: {
    whyItMatters: '같은 넓이의 땅이라도 용도지역에 따라 지을 수 있는 건물 크기가 달라져요.',
    example: '예를 들어 준주거지역은 주택과 가게·사무실이 섞여 있는 곳이에요.',
    related: ['district-unit-plan', 'urban-facility'],
    sourceUrl: LAW('국토의계획및이용에관한법률', '제36조'),
  },
  'district-unit-plan': {
    // B-5 말투 기준 문장 그대로
    whyItMatters: '이 안에서 새로 지으려면 그 규칙을 따라야 해서, 재건축·신축 규모가 달라질 수 있어요.',
    related: ['zoning', 'reconstruction'],
    sourceUrl: LAW('국토의계획및이용에관한법률', '제51조'),
  },
  'urban-facility': {
    whyItMatters: '이 자리로 정해진 땅에는 원칙적으로 다른 건물을 새로 짓기 어려워요.',
    related: ['zoning'],
    sourceUrl: LAW('국토의계획및이용에관한법률', '제2조'),
  },
  'deemed-zone': {
    whyItMatters: '따로 낸 도시계획 고시가 없어도 그 사업 허가에 결정이 들어 있을 수 있어서, 원문을 함께 봐야 해요.',
    related: ['gosi', 'urban-facility'],
  },
  'maintenance-zone': {
    whyItMatters: '정비구역으로 지정되면 그 안에서 새로 짓거나 고치는 일이 제한될 수 있어요.',
    related: ['reconstruction', 'gosi'],
    sourceUrl: LAW('도시및주거환경정비법', '제8조'),
  },
  reconstruction: {
    whyItMatters: '끝나기까지 오래 걸리고, 진단·주민 동의·구역 지정 같은 절차를 거쳐야 해요.',
    related: ['reconstruction-check', 'maintenance-zone', 'remodeling'],
    sourceUrl: LAW('도시및주거환경정비법', '제2조'),
  },
  remodeling: {
    whyItMatters: '재건축보다 건물 나이 기준이 짧지만, 늘릴 수 있는 크기에는 한도가 있어요.',
    related: ['reconstruction', 'use-approval-date'],
    sourceUrl: LAW('주택법', '제2조'),
  },
  'reconstruction-check': {
    whyItMatters: '이 진단 결과에 따라 재건축을 이어 갈 수 있는지가 갈릴 수 있어요.',
    related: ['reconstruction'],
    sourceUrl: LAW('도시및주거환경정비법', '제12조'),
  },
  gosi: {
    whyItMatters: '동네에 어떤 계획이 정해졌는지 원문으로 확인할 수 있는 근거예요.',
    related: ['district-unit-plan', 'maintenance-zone'],
  },
  // ── 지도 ────────────────────────────────────────────
  'legal-dong': {
    whyItMatters: '주민센터가 나누는 행정동과 경계가 다를 수 있어서, 이 앱은 법정동으로 지역을 나눠요.',
    related: ['parcel'],
  },
  parcel: {
    whyItMatters: '고시나 공시지가는 필지 단위로 정해져서, 지도에서 필지를 눌러 그 땅의 정보를 봐요.',
    related: ['pnu', 'cadastral-map', 'individual-land-price'],
    sourceUrl: LAW('공간정보의구축및관리등에관한법률', '제2조'),
  },
  pnu: {
    whyItMatters: '이 앱은 지도에서 땅을 조회할 때 이 번호(또는 누른 좌표)만 서버로 보내요.',
    related: ['parcel'],
  },
  'cadastral-map': {
    whyItMatters: '내가 보는 단지나 땅이 어디까지인지 경계를 확인할 때 써요.',
    related: ['parcel'],
    sourceUrl: LAW('공간정보의구축및관리등에관한법률', '제2조'),
  },
  layer: {
    whyItMatters: '필요한 레이어만 켜면 지도가 덜 복잡해져서 보고 싶은 정보가 잘 보여요.',
    related: ['zoom'],
  },
  zoom: {
    whyItMatters: '어떤 정보는 지도를 충분히 확대해야 보여요.',
    related: ['layer'],
  },
};
