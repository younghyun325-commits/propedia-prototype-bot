// 생성 파일: npm run build:mcp(scripts/mcp/bundle.ts)가 src/mcp/entry.ts를 묶은 결과다. 손으로 고치지 않는다.
// eslint-disable
// inputs-sha256: f7559dc9295e2cb21f7e5fb8aabcf593ab65c8b28e9bbe8b9016ff0ff2d9ba1c
// inputs: api/_lib/connectStore.ts,api/_lib/origin.ts,api/_lib/ports.ts,src/app/v2/list/listV2Model.ts,src/app/v2/list/priceView.ts,src/config/areaInfo.ts,src/config/colors.ts,src/config/education.ts,src/config/glossary.ts,src/config/glossaryTerms.ts,src/config/mapStyles.ts,src/config/options.ts,src/config/preferences.ts,src/config/regulationLinks.ts,src/config/station.ts,src/config/wordingAllowlist.ts,src/copy/plainList.ts,src/data/format.ts,src/data/gangnam.ts,src/data/gosi.ts,src/data/intake/intakeBands.json,src/data/intake/intakeData.json,src/data/listup/listupConditions.json,src/data/personaRules.ts,src/data/regulations.ts,src/domain/complexId.ts,src/domain/conditionEntry.ts,src/domain/conditionForm.ts,src/domain/conditionLink.ts,src/domain/conditionSources.ts,src/domain/conditionWhy.ts,src/domain/countData.ts,src/domain/deriveConditions.ts,src/domain/dongNames.ts,src/domain/dongNotices.ts,src/domain/intakeProfile.ts,src/domain/intakeStored.ts,src/domain/legacyPrefs.ts,src/domain/linkCount.ts,src/domain/linkIntake.ts,src/domain/media.ts,src/domain/officialDocs.ts,src/domain/officialUrl.ts,src/domain/planOutlook.ts,src/domain/priceGap.ts,src/domain/projectStages.ts,src/domain/prosConsRules.ts,src/domain/purpose.ts,src/domain/purposeAnswers.ts,src/domain/purposeView.ts,src/domain/regulationOf.ts,src/domain/stationLink.ts,src/domain/typeLensData.ts,src/engine/areaBand.ts,src/engine/areaInfo.ts,src/engine/conditions/fields.ts,src/engine/conditions/merge.ts,src/engine/conditions/profile.ts,src/engine/conditions/types.ts,src/engine/education.ts,src/engine/facts/commute.ts,src/engine/facts/records.ts,src/engine/finance.ts,src/engine/fit.ts,src/engine/funding.ts,src/engine/listup/color.ts,src/engine/listup/context.ts,src/engine/listup/hardFilter.ts,src/engine/listup/priceBasis.ts,src/engine/listup/relax.ts,src/engine/listup/run.ts,src/engine/listup/softJudge.ts,src/engine/listup/sort.ts,src/engine/listup/types.ts,src/engine/loan.ts,src/engine/loanFit.ts,src/engine/matchCount.ts,src/engine/maxPrice.ts,src/engine/opportunity.ts,src/engine/preferenceJudge.ts,src/engine/products.ts,src/engine/regionFlags.ts,src/engine/regions.ts,src/engine/rentAdjust.ts,src/engine/ruleSpy.ts,src/engine/rules.ts,src/engine/shared/bandNames.ts,src/engine/stats.ts,src/engine/trace.ts,src/engine/typeLens.ts,src/engine/types.ts,src/features/map/future/cardModel.ts,src/features/map/future/ids.ts,src/features/map/future/model.ts,src/lib/areaInfoCopy.ts,src/lib/benchmark.ts,src/lib/dashCopy.ts,src/lib/depositNotes.ts,src/lib/disclaimerCopy.ts,src/lib/fundingModel.ts,src/lib/josa.ts,src/lib/landPermit.ts,src/lib/money.ts,src/lib/officetelNotes.ts,src/lib/opportunityModel.ts,src/lib/prosConsCopy.ts,src/lib/purposeViewCopy.ts,src/lib/quickStart.ts,src/lib/regionsModel.ts,src/lib/regulationImpact.ts,src/lib/regulationText.ts,src/lib/wording.ts,src/mcp/connect.ts,src/mcp/data.ts,src/mcp/dataFile.ts,src/mcp/entry.ts,src/mcp/factOut.ts,src/mcp/protocol.ts,src/mcp/sanitize.ts,src/mcp/server.ts,src/mcp/siteView.ts,src/mcp/tools.ts,src/mcp/tools10.ts,src/store/sections.ts
// data-sha256: cbfe01f209f28e9c48e830402f69fc25e83dc056785b2d5542102c5bc986b613
// src/mcp/server.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

// src/mcp/tools.ts
import { z as z6 } from "zod";

// src/engine/areaBand.ts
var AREA_BANDS = ["10", "20", "30", "40+"];
var AREA_BAND_LABEL = {
  "10": "10평대",
  "20": "20평대",
  "30": "30평대",
  "40+": "40평대+"
};
function areaBand(exclusiveAreaM2) {
  if (exclusiveAreaM2 < 49.5) return "10";
  if (exclusiveAreaM2 < 82.5) return "20";
  if (exclusiveAreaM2 < 115.5) return "30";
  return "40+";
}
var OFFICETEL_BANDS = ["O1", "O2", "O3", "O4"];
var OFFICETEL_BAND_LABEL = {
  O1: "전용 25㎡ 미만",
  O2: "전용 25~40㎡",
  O3: "전용 40~60㎡",
  O4: "전용 60㎡ 이상"
};
function officetelBand(exclusiveAreaM2) {
  if (exclusiveAreaM2 < 25) return "O1";
  if (exclusiveAreaM2 < 40) return "O2";
  if (exclusiveAreaM2 < 60) return "O3";
  return "O4";
}

// src/config/preferences.ts
var PREFERENCES = [
  // P47 D119: 옛 '초역세권(5분)'·'역세권(10분)'을 하나로(분은 잴 수 없어 직선거리 기준 칩 — config/station.ts). 옛 id는 domain/legacyPrefs로 옮긴다
  { id: "station_near", label: "역 가까움", description: "역까지 직선거리로 봐요", category: "location", judgeable: true },
  { id: "gtx", label: "GTX 인접", category: "location", judgeable: false },
  { id: "express_bus", label: "광역버스 정류장", category: "location", judgeable: false },
  { id: "near_work", label: "직주근접", category: "location", judgeable: false },
  { id: "highway", label: "IC·고속도로 인접", category: "location", judgeable: false },
  // P12 C-1·P17 B-3 교육 인프라: preferences.education에 기준(칩)과 함께 저장하고 지역 목록(S12)·지도(S13)에 반영한다.
  // 기준·판정은 config/education.ts·engine/education.ts. 어린이집·유치원은 자료 확보 전(판정 안 함)
  { id: "elementary", label: "초품아", category: "education", judgeable: true },
  { id: "elementary_walk", label: "초등학교 가까움", category: "education", judgeable: true },
  { id: "middle_walk", label: "중학교 가까움", category: "education", judgeable: true },
  { id: "academy", label: "학원가 가까움", category: "education", judgeable: true },
  { id: "library", label: "도서관 가까움", category: "education", judgeable: true },
  { id: "childcare", label: "어린이집·유치원 가까움", category: "education", judgeable: false },
  { id: "new_5y", label: "신축(5년 이내)", category: "complex", judgeable: true },
  { id: "semi_new_10y", label: "준신축(10년 이내)", category: "complex", judgeable: true },
  { id: "large_complex", label: "대단지(1,000세대 이상)", category: "complex", judgeable: true },
  // P55 D185 유형 칩 3개 — 판정은 engine/typeLens.ts(P54 규칙 해당 여부 그대로). P47 칩처럼 신호등·충족률에 들어간다
  { id: "outside_land_permit", label: "토지거래허가구역 밖", category: "type", judgeable: true },
  { id: "in_redevelopment", label: "정비사업 진행 단지", category: "type", judgeable: true },
  { id: "officetel_only", label: "오피스텔", category: "type", judgeable: true }
];
var EDUCATION_IDS = PREFERENCES.filter(
  (p) => p.category === "education"
).map((p) => p.id);

// src/config/options.ts
var SCORE_BAND_OPTIONS = [
  { value: "900+", label: "900점 이상" },
  { value: "800-899", label: "800~899점" },
  { value: "700-799", label: "700~799점" },
  { value: "<700", label: "700점 미만" }
];

// src/engine/regionFlags.ts
var FLAG_PARAMS = {
  /** 전세가율 < 25%면 jeonse_ratio_low */
  jeonse_low: 0.25,
  /** 전세가율 > 75%면 jeonse_ratio_high */
  jeonse_high: 0.75,
  /** 전환율 < 3% 또는 > 8%면 conv_rate_odd */
  conv_low: 0.03,
  conv_high: 0.08,
  /** 계산에 쓴 행(또는 거래) 수 < 3이면 thin_data */
  min_n: 3,
  /** 전세·매매 전용면적 중앙값 차이 > 3㎡면 area_mismatch */
  area_diff_m2: 3,
  /** 같은 동·평형대 전세 거래가 상위 1개 단지에 70% 넘게 몰리면 concentrated */
  concentrated_share: 0.7,
  /** P11 A-1 받을 보증금 ÷ 추정 중심 ≥ 1.0이면 deposit_ge_estimate(조건 맞음에서 빼고 따로 센다) */
  deposit_ge: 1,
  /** P11 A-1 0.8 ≤ 비율 < 1.0이면 목록에 두되 "보증금이 추정 시세의 n%예요" */
  deposit_near: 0.8
};
function depositRatio(deposit, mid) {
  if (deposit === null || mid === null || !(mid > 0)) return null;
  return deposit / mid;
}
function isDepositGe(ratio) {
  return ratio !== null && ratio >= FLAG_PARAMS.deposit_ge;
}

// src/engine/rentAdjust.ts
var RENT_ADJUST_PARAMS = {
  /** 대상 면적과 전세 거래 면적 중앙값 차이가 이보다 크면 area_gap_large(표시 규칙, 규제 값 아님) */
  area_gap_large_m2: 10
};
function adjustedJeonse(row, targetAreaM2) {
  if (!row) return { value_man: null, basis: "none", area_gap_m2: null, warnings: [] };
  const gap = row.jeonse_area_median_m2 === null ? null : targetAreaM2 - row.jeonse_area_median_m2;
  const warnings = gap !== null && Math.abs(gap) > RENT_ADJUST_PARAMS.area_gap_large_m2 ? ["area_gap_large"] : [];
  const pm = row.jeonse_per_m2_median ?? null;
  if (pm !== null)
    return { value_man: pm * targetAreaM2, basis: "per_m2", area_gap_m2: gap, warnings };
  if (row.jeonse_median_man !== null)
    return {
      value_man: row.jeonse_median_man,
      basis: "median_fallback",
      area_gap_m2: gap,
      warnings
    };
  return { value_man: null, basis: "none", area_gap_m2: gap, warnings: [] };
}
function adjustedJeonseRange(row, targetAreaM2) {
  const a = adjustedJeonse(row, targetAreaM2);
  if (a.value_man === null || !row) return null;
  const mid = a.value_man;
  if (a.basis === "per_m2") {
    const p25 = row.jeonse_per_m2_p25 ?? null;
    const p75 = row.jeonse_per_m2_p75 ?? null;
    return {
      low: p25 === null ? mid : Math.min(mid, p25 * targetAreaM2),
      mid,
      high: p75 === null ? mid : Math.max(mid, p75 * targetAreaM2),
      basis: a.basis
    };
  }
  return {
    low: row.jeonse_p25_man === null ? mid : Math.min(mid, row.jeonse_p25_man),
    mid,
    high: row.jeonse_p75_man === null ? mid : Math.max(mid, row.jeonse_p75_man),
    basis: a.basis
  };
}

// src/lib/depositNotes.ts
var USE_MODE_LABEL = {
  live: "매수 후 실거주",
  jeonse: "매수 후 전세 놓기",
  wolse: "매수 후 월세 놓기"
};

// src/lib/quickStart.ts
var EOK = 1e4;
var ASSET_RANGES = [
  { id: "r1", lowMan: 1 * EOK, highMan: 7 * EOK },
  { id: "r2", lowMan: 7 * EOK, highMan: 10 * EOK },
  { id: "r3", lowMan: 10 * EOK, highMan: 20 * EOK },
  { id: "r4", lowMan: 20 * EOK, highMan: 35 * EOK },
  { id: "r5", lowMan: 35 * EOK, highMan: null }
];
var eok = (man3) => `${man3 / EOK}억`;
function assetRangeLabel(r) {
  return r.highMan === null ? `${eok(r.lowMan)} 이상` : `${eok(r.lowMan)}~${eok(r.highMan)}`;
}

// src/lib/josa.ts
var NONE = { batchim: false, rieul: false };
var DIGIT_TAIL = {
  "0": { batchim: true, rieul: false },
  // 영
  "1": { batchim: true, rieul: true },
  // 일
  "2": NONE,
  // 이
  "3": { batchim: true, rieul: false },
  // 삼
  "4": NONE,
  // 사
  "5": NONE,
  // 오
  "6": { batchim: true, rieul: false },
  // 육
  "7": { batchim: true, rieul: true },
  // 칠
  "8": { batchim: true, rieul: true },
  // 팔
  "9": NONE
  // 구
};
var ZERO_TAIL = [{ batchim: true, rieul: false }, { batchim: true, rieul: false }, { batchim: true, rieul: false }, { batchim: true, rieul: false }];
var QUOTE_CLOSE = /['"’”」』]$/;
var QUOTE_OPEN = /['"‘“「『]/;
var HANGUL = /[가-힣]/;
function tailOf(word) {
  let w = word.trim();
  while (QUOTE_CLOSE.test(w)) w = w.slice(0, -1).trimEnd();
  if (QUOTE_OPEN.test(w.at(-1) ?? "")) w = w.slice(0, -1);
  while (/\)$/.test(w) && w.includes("(")) w = w.slice(0, w.lastIndexOf("(")).trimEnd();
  for (let i = w.length - 1; i >= 0; i--) {
    const c = w[i];
    if (HANGUL.test(c)) {
      const jong = (c.charCodeAt(0) - 44032) % 28;
      return { batchim: jong !== 0, rieul: jong === 8 };
    }
    if (/[0-9]/.test(c)) {
      const digits = /[0-9,]*$/.exec(w.slice(0, i + 1))[0].replace(/,/g, "");
      const zeros = /0*$/.exec(digits)[0].length;
      if (zeros > 0 && digits.length > zeros) return ZERO_TAIL[Math.min(zeros, ZERO_TAIL.length) - 1];
      return DIGIT_TAIL[c];
    }
    if (/[A-Za-z]/.test(c)) return NONE;
    if (c === "%" || c === "㎡") return NONE;
  }
  return NONE;
}
function josa(word, pair) {
  const t = tailOf(word);
  switch (pair) {
    case "을/를":
      return t.batchim ? "을" : "를";
    case "이/가":
      return t.batchim ? "이" : "가";
    case "은/는":
      return t.batchim ? "은" : "는";
    case "와/과":
      return t.batchim ? "과" : "와";
    case "으로/로":
      return t.batchim && !t.rieul ? "으로" : "로";
  }
}
var withJosa = (word, pair) => `${word}${josa(word, pair)}`;

// src/domain/conditionForm.ts
var CONDITION_GROUPS = [
  { id: "use", label: "활용" },
  { id: "home", label: "집" },
  { id: "place", label: "입지·교육" },
  { id: "money", label: "자산" },
  { id: "loan", label: "대출 정보" }
];
var MOVE_IN_OPTIONS = [
  { value: "within_3m", label: "3개월 안" },
  { value: "within_6m", label: "6개월 안" },
  { value: "within_1y", label: "1년 안" },
  { value: "after_1y", label: "1년 뒤" }
];
var PREF_LEVEL_LABEL = { must: "꼭", nice: "있으면 좋음", off: "고르지 않음" };
var BUDGET_NAME = "집 사는 데 쓸 수 있는 돈";
var BUDGET_NAME_FIRST = `${BUDGET_NAME}(보유 자산 합계)`;
var BUDGET_QUESTION = `${BUDGET_NAME_FIRST}은 얼마쯤인가요?`;
var opts = (rec, order) => (order ?? Object.keys(rec)).map((value) => ({ value, label: rec[value] }));
var ASSET_OPTIONS = ASSET_RANGES.map((r) => ({ value: r.id, label: assetRangeLabel(r) }));
var CONDITION_DEFS = [
  {
    key: "listing.use",
    group: "use",
    label: "활용 방식",
    valueLabels: { ...USE_MODE_LABEL },
    kind: "choice",
    neededForFit: false,
    ask: {
      order: 10,
      question: "이 집을 어떻게 쓸 건가요?",
      options: [
        { value: "live", label: "직접 살 거예요" },
        { value: "jeonse", label: "전세를 줄 거예요" },
        { value: "wolse", label: "월세를 줄 거예요" }
      ],
      allowUnknown: true,
      askWhenDefault: true
    },
    aiFill: true,
    llmHint: "사서 직접 살지, 전세나 월세를 줄지예요."
  },
  {
    key: "conditions.moveIn",
    group: "use",
    label: "입주 시기",
    valueLabels: Object.fromEntries(MOVE_IN_OPTIONS.map((o) => [o.value, o.label])),
    kind: "choice",
    neededForFit: false,
    aiFill: true,
    llmHint: "언제쯤 들어가 살거나 사고 싶은지예요. 계산에는 쓰지 않아요."
  },
  {
    key: "listing.assetTypes",
    group: "home",
    label: "집 종류",
    valueLabels: { apartment: "아파트", officetel: "오피스텔" },
    kind: "multi",
    neededForFit: false,
    ask: {
      order: 20,
      question: "어떤 집을 찾나요?",
      options: [
        { value: "apartment", label: "아파트" },
        { value: "officetel", label: "오피스텔" }
      ],
      allowUnknown: true
    },
    aiFill: true,
    llmHint: "아파트와 오피스텔 중 하나 이상이에요."
  },
  {
    key: "regions.band",
    group: "home",
    label: "평형대",
    valueLabels: { ...AREA_BAND_LABEL },
    kind: "multi",
    neededForFit: false,
    ask: { order: 30, question: "아파트는 몇 평대를 찾나요?", options: opts(AREA_BAND_LABEL, AREA_BANDS), allowUnknown: true },
    aiFill: true,
    llmHint: "아파트 전용면적으로 나눈 평형대예요. 여러 개를 고를 수 있어요."
  },
  {
    key: "regions.officetelBand",
    group: "home",
    label: "오피스텔 면적",
    valueLabels: { ...OFFICETEL_BAND_LABEL },
    kind: "multi",
    neededForFit: false,
    ask: { order: 31, question: "오피스텔은 어느 면적을 찾나요?", options: opts(OFFICETEL_BAND_LABEL, OFFICETEL_BANDS), allowUnknown: true },
    aiFill: true,
    llmHint: "오피스텔 전용면적 구간이에요. 여러 개를 고를 수 있어요."
  },
  {
    key: "conditions.dongs",
    group: "home",
    label: "관심 동",
    kind: "multi",
    neededForFit: false,
    aiFill: true,
    llmHint: "강남구 안에서 보고 싶은 법정동이에요. 비우면 강남구 전체예요."
  },
  ...PREFERENCES.map(
    (p) => ({
      key: `pref.${p.id}`,
      group: p.category === "complex" || p.category === "type" ? "home" : "place",
      label: p.label,
      valueLabels: { ...PREF_LEVEL_LABEL },
      kind: "choice",
      neededForFit: false,
      aiFill: true,
      llmHint: `${withJosa(`'${p.label}'`, "을/를")} 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.`
    })
  ),
  {
    key: "funding.totalAssetsMan",
    group: "money",
    label: "보유 자산(합계)",
    unit: "만원",
    kind: "number",
    neededForFit: true,
    // P46 D111: 어떤 길로 들어와도 맨 먼저 묻고 건너뛸 수 없다(구간 5개 + 직접 입력). 화면 이름 "집 사는 데 쓸 수 있는 돈"
    ask: { order: 5, question: BUDGET_QUESTION, options: ASSET_OPTIONS, allowUnknown: false, allowManual: true },
    aiFill: false,
    llmHint: "현금·예금, 팔 자산, 돌려받을 보증금을 더한 금액이에요."
  },
  {
    key: "funding.cashMan",
    group: "money",
    label: "보유 현금·예금",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "지금 가진 현금과 예금이에요."
  },
  {
    key: "funding.disposableAssetsMan",
    group: "money",
    label: "처분할 자산",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "집을 사려고 팔 주식·채권 같은 자산이에요."
  },
  {
    key: "funding.returningDepositMan",
    group: "money",
    label: "돌려받을 보증금",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "기존 집을 팔거나 보증금을 돌려받아 쓸 금액이에요."
  },
  {
    key: "price.limit",
    group: "money",
    label: "가격 기준",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "단지 가격과 비교하는 금액이에요. 보통은 다른 답으로 정해져요."
  },
  {
    key: "funding.chosen",
    group: "money",
    label: "검토 가격",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "자금 구성 도우미에서 고른 가격이에요."
  },
  {
    // P46 D112: 묻지 않는다(대출은 늘 계산해 파랑으로 보임). 옛 저장값은 지우지 않고 읽기만(설정의 계산 화면이 씀)
    key: "funding.loanChoice",
    group: "loan",
    label: "대출",
    valueLabels: { use: "대출도 봄", none: "대출 없이 봄" },
    kind: "choice",
    neededForFit: false,
    aiFill: false,
    llmHint: "대출을 함께 볼지예요."
  },
  {
    key: "funding.loanTypes",
    group: "loan",
    label: "대출 종류",
    valueLabels: { mortgage: "주택담보대출", credit: "신용대출", unknown: "아직 모름" },
    kind: "multi",
    neededForFit: false,
    aiFill: false,
    llmHint: "함께 볼 대출의 종류예요."
  },
  {
    key: "loanCommon.annualIncomeMan",
    group: "loan",
    label: "연소득",
    unit: "만원",
    kind: "number",
    // P46 D114: 비어 있어도 판정한다(집값 기준 대출 추정). 넣으면 DSR까지 — 색 기준 패널·내 조건 패널에서만 받는다(팝업에서 묻지 않음)
    neededForFit: false,
    aiFill: false,
    llmHint: "세금을 떼기 전 1년 소득이에요."
  },
  {
    key: "loanCommon.existingMortgageMan",
    group: "loan",
    label: "기존 주택담보대출",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "지금 갚고 있는 주택담보대출 잔액이에요."
  },
  {
    key: "loanCommon.existingCreditLimitMan",
    group: "loan",
    label: "기존 신용대출 한도",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "지금 있는 신용대출과 마이너스통장 한도의 합이에요."
  },
  {
    key: "loanCommon.existingOtherMan",
    group: "loan",
    label: "기타 대출",
    unit: "만원",
    kind: "number",
    neededForFit: false,
    aiFill: false,
    llmHint: "카드론·할부·학자금 같은 다른 대출 잔액이에요."
  },
  {
    key: "loanCommon.creditScoreBand",
    group: "loan",
    label: "신용점수 구간",
    valueLabels: Object.fromEntries(SCORE_BAND_OPTIONS.map((o) => [o.value, o.label])),
    kind: "choice",
    neededForFit: false,
    aiFill: false,
    llmHint: "신용점수가 들어가는 구간이에요."
  }
];
var BY_KEY = new Map(CONDITION_DEFS.map((d) => [d.key, d]));
function conditionDef(key) {
  return BY_KEY.get(key);
}
function conditionLabel(key) {
  return BY_KEY.get(key)?.label ?? key;
}
function toFormSchema() {
  const fields = CONDITION_DEFS.filter((d) => d.aiFill).map((d) => {
    const f = { key: d.key, label: d.label, group: d.group, kind: d.kind, hint: d.llmHint };
    if (d.unit) f.unit = d.unit;
    if (d.valueLabels) f.options = Object.entries(d.valueLabels).map(([value, label]) => ({ value, label }));
    return f;
  });
  const used = new Set(fields.map((f) => f.group));
  return { version: 1, groups: CONDITION_GROUPS.filter((g) => used.has(g.id)).map((g) => ({ ...g })), fields };
}

// src/engine/conditions/fields.ts
import { z } from "zod";

// src/config/education.ts
var EDU_KEYS = [
  "elementary",
  "elementary_walk",
  "middle_walk",
  "academy",
  "library",
  "childcare"
];
var EDU_ITEMS = [
  {
    key: "elementary",
    label: "초품아",
    unit: "m",
    chips: [200, 300, 400],
    defaultThreshold: 300,
    short: "초품아"
  },
  {
    key: "elementary_walk",
    label: "초등학교 가까움",
    unit: "m",
    chips: [300, 500, 800, 1e3],
    defaultThreshold: 500,
    short: "초등학교"
  },
  {
    key: "middle_walk",
    label: "중학교 가까움",
    unit: "m",
    chips: [500, 800, 1e3, 1500],
    defaultThreshold: 800,
    short: "중학교"
  },
  {
    key: "academy",
    label: "학원가 가까움",
    unit: "count",
    chips: [30, 50, 100, 200],
    defaultThreshold: 100,
    short: "학원"
  },
  {
    key: "library",
    label: "도서관 가까움",
    unit: "m",
    chips: [500, 800, 1e3],
    defaultThreshold: 800,
    short: "도서관"
  },
  {
    key: "childcare",
    label: "어린이집·유치원 가까움",
    unit: "m",
    chips: [300, 500, 800],
    defaultThreshold: 500,
    short: "어린이집·유치원"
  }
];
var eduItem = (k) => EDU_ITEMS.find((i) => i.key === k);
var isEduKey = (k) => typeof k === "string" && EDU_KEYS.includes(k);
function normalizeEduPrefs(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const x of raw) {
    const key = typeof x === "string" ? x : x?.key;
    if (!isEduKey(key) || out.some((o) => o.key === key)) continue;
    const def = eduItem(key);
    const t = typeof x === "object" && x ? x.threshold : void 0;
    out.push({
      key,
      threshold: typeof t === "number" && def.chips.includes(t) ? t : def.defaultThreshold
    });
  }
  return out;
}

// src/engine/conditions/fields.ts
var man = z.number().finite().min(0).max(1e7).nullable();
var bjd = z.string().regex(/^\d{10}$/);
var patch = (s, k, p) => ({
  ...s,
  [k]: { ...s[k], ...p }
});
var drop = (s, k, keys) => {
  const o = { ...s[k] };
  for (const x of keys) delete o[x];
  return { ...s, [k]: o };
};
var uniqSorted = (v, order) => order.filter((x) => v.includes(x));
var DEFAULT_APT_BAND = "30";
var DEFAULT_OFFI_BAND = "O2";
function s06AptBand(s) {
  const sel = s.mortgage?.selectedComplex;
  return sel && sel.assetType !== "officetel" && AREA_BANDS.includes(sel.band) ? sel.band : null;
}
function s06OffiBand(s) {
  const sel = s.mortgage?.selectedComplex;
  return sel?.assetType === "officetel" && OFFICETEL_BANDS.includes(sel.band) ? sel.band : null;
}
function aptBandsOf(s) {
  const r = s.regions ?? {};
  if (Array.isArray(r.bands) && r.bands.length) return uniqSorted(r.bands, AREA_BANDS);
  return [r.band ?? s06AptBand(s) ?? DEFAULT_APT_BAND];
}
function offiBandsOf(s) {
  const r = s.regions ?? {};
  if (Array.isArray(r.officetelBands) && r.officetelBands.length) return uniqSorted(r.officetelBands, OFFICETEL_BANDS);
  return [r.officetelBand ?? s06OffiBand(s) ?? DEFAULT_OFFI_BAND];
}
function assetDetailSum(s) {
  const f = s.funding ?? {};
  const parts = [f.cashMan, f.disposableAssetsMan, f.returningDepositMan];
  if (parts.every((x) => x === void 0 || x === null)) return null;
  return parts.reduce((a, x) => a + (x ?? 0), 0);
}
function assetsTotalOf(s) {
  const f = s.funding ?? {};
  if (f.totalAssetsMan !== void 0 && f.totalAssetsMan !== null) return f.totalAssetsMan;
  return assetDetailSum(s);
}
var eduKeys = new Set(EDU_ITEMS.map((i) => i.key));
function prefRead(s, id) {
  const selected = eduKeys.has(id) ? (s.preferences?.education ?? []).some((e) => e.key === id) : (s.conditions?.preferences ?? []).includes(id);
  const level = s.preferences?.levels?.[id] === "nice" ? "nice" : "must";
  return { selected, level };
}
function prefWrite(s, id, v) {
  const val3 = v ?? { selected: false, level: "must" };
  let out = s;
  if (isEduKey(id)) {
    const cur = out.preferences?.education ?? [];
    const has2 = cur.some((e) => e.key === id);
    const def = EDU_ITEMS.find((i) => i.key === id);
    const next = val3.selected ? has2 ? cur : [...cur, { key: id, threshold: def.defaultThreshold }] : cur.filter((e) => e.key !== id);
    if (next !== cur) out = patch(out, "preferences", { education: next });
  } else {
    const cur = out.conditions?.preferences ?? [];
    const has2 = cur.includes(id);
    if (val3.selected && !has2) out = patch(out, "conditions", { preferences: [...cur, id] });
    if (!val3.selected && has2) out = patch(out, "conditions", { preferences: cur.filter((x) => x !== id) });
  }
  const levels = { ...out.preferences?.levels ?? {} };
  if (val3.level === "nice" && val3.selected) levels[id] = "nice";
  else delete levels[id];
  const hadLevels = out.preferences?.levels !== void 0;
  if (Object.keys(levels).length) out = patch(out, "preferences", { levels });
  else if (hadLevels) out = drop(out, "preferences", ["levels"]);
  return out;
}
var simple = (sec, field2, o) => ({
  key: `${String(sec)}.${field2}`,
  v8Default: o.v8Default,
  raw: (s) => s[sec]?.[field2],
  effective: (s) => s[sec]?.[field2] ?? null,
  write: (s, v) => v === null || v === void 0 ? drop(s, sec, [field2]) : patch(s, sec, { [field2]: v }),
  ...o
});
var SCORE = z.enum(["900+", "800-899", "700-799", "<700"]).nullable();
var PREF_FIELD_PREFIX = "pref.";
var prefKey = (id) => `${PREF_FIELD_PREFIX}${id}`;
var RAW_DEFS = [
  {
    key: "listing.use",
    kind: "required",
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.enum(["live", "jeonse", "wolse"]).nullable(),
    v8Default: "live",
    raw: (s) => s.listing?.use,
    effective: (s) => s.listing?.use ?? "live",
    write: (s, v) => patch(s, "listing", { use: v ?? "live" })
  },
  {
    key: "listing.assetTypes",
    kind: "required",
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(z.enum(["apartment", "officetel"])).min(1).nullable(),
    v8Default: ["apartment"],
    raw: (s) => s.listing?.assetTypes,
    effective: (s) => {
      const t = s.listing?.assetTypes ?? [];
      const out = ["apartment", "officetel"].filter((x) => t.includes(x));
      return out.length ? out : ["apartment"];
    },
    write: (s, v) => patch(s, "listing", {
      assetTypes: uniqSorted(v ?? ["apartment"], [
        "apartment",
        "officetel"
      ])
    })
  },
  {
    key: "regions.band",
    kind: "required",
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(z.enum(AREA_BANDS)).min(1).nullable(),
    v8Default: void 0,
    raw: (s) => s.regions?.bands?.length ? s.regions.bands : s.regions?.band ? [s.regions.band] : void 0,
    effective: (s) => aptBandsOf(s),
    write: (s, v) => {
      const list = v ? uniqSorted(v, AREA_BANDS) : [];
      if (!list.length) return drop(s, "regions", ["band", "bands"]);
      const keep = s.regions?.band && list.includes(s.regions.band) ? s.regions.band : list[0];
      const out = patch(s, "regions", { band: keep });
      return list.length > 1 ? patch(out, "regions", { bands: list }) : drop(out, "regions", ["bands"]);
    }
  },
  {
    key: "regions.officetelBand",
    kind: "required",
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(z.enum(OFFICETEL_BANDS)).min(1).nullable(),
    v8Default: void 0,
    raw: (s) => s.regions?.officetelBands?.length ? s.regions.officetelBands : s.regions?.officetelBand ? [s.regions.officetelBand] : void 0,
    effective: (s) => offiBandsOf(s),
    write: (s, v) => {
      const list = v ? uniqSorted(v, OFFICETEL_BANDS) : [];
      if (!list.length) return drop(s, "regions", ["officetelBand", "officetelBands"]);
      const keep = s.regions?.officetelBand && list.includes(s.regions.officetelBand) ? s.regions.officetelBand : list[0];
      const out = patch(s, "regions", { officetelBand: keep });
      return list.length > 1 ? patch(out, "regions", { officetelBands: list }) : drop(out, "regions", ["officetelBands"]);
    }
  },
  {
    key: "conditions.dongs",
    kind: "required",
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(bjd).nullable(),
    v8Default: void 0,
    raw: (s) => s.conditions?.dongs?.length ? s.conditions.dongs : void 0,
    effective: (s) => s.conditions?.dongs?.length ? [...s.conditions.dongs].sort() : null,
    write: (s, v) => v && v.length ? patch(s, "conditions", { dongs: [...new Set(v)].sort() }) : drop(s, "conditions", ["dongs"])
  },
  ...PREFERENCES.map(
    (p) => ({
      key: prefKey(p.id),
      kind: "preference",
      allowAi: true,
      allowLink: true,
      sensitive: false,
      schema: z.object({ selected: z.boolean(), level: z.enum(["must", "nice"]) }).nullable(),
      v8Default: { selected: false, level: "must" },
      raw: (s) => prefRead(s, p.id),
      effective: (s) => prefRead(s, p.id),
      write: (s, v) => prefWrite(s, p.id, v)
    })
  ),
  simple("conditions", "moveIn", {
    kind: "reference",
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.enum(MOVE_IN_OPTIONS.map((o) => o.value)).nullable()
  }),
  {
    key: "funding.totalAssetsMan",
    kind: "money",
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: man,
    v8Default: void 0,
    raw: (s) => s.funding?.totalAssetsMan ?? void 0,
    effective: (s) => assetsTotalOf(s),
    write: (s, v) => v === null || v === void 0 ? drop(s, "funding", ["totalAssetsMan"]) : patch(s, "funding", { totalAssetsMan: v }),
    derivedFrom: ["funding.cashMan", "funding.disposableAssetsMan", "funding.returningDepositMan"]
  },
  ...["cashMan", "disposableAssetsMan", "returningDepositMan"].map(
    (f) => simple("funding", f, {
      kind: "money",
      allowAi: false,
      allowLink: false,
      sensitive: true,
      schema: man
    })
  ),
  simple("funding", "loanChoice", {
    kind: "money",
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: z.enum(["use", "none"]).nullable()
  }),
  simple("funding", "loanTypes", {
    kind: "money",
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: z.array(z.enum(["mortgage", "credit", "unknown"])).nullable()
  }),
  ...["annualIncomeMan", "existingMortgageMan", "existingCreditLimitMan", "existingOtherMan"].map(
    (f) => simple("loanCommon", f, {
      kind: "money",
      allowAi: false,
      allowLink: false,
      sensitive: true,
      schema: man
    })
  ),
  simple("loanCommon", "creditScoreBand", {
    kind: "money",
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: SCORE
  }),
  {
    key: "price.limit",
    kind: "computed",
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: man,
    v8Default: void 0,
    raw: (s) => s.regions?.limitOverrideMan ?? void 0,
    // 자료로 계산한 값은 deriveProfile이 채운다. 섹션에는 고정했을 때만 남는다
    effective: (s) => s.regions?.limitOverrideMan ?? null,
    write: (s, v) => v === null || v === void 0 ? drop(s, "regions", ["limitOverrideMan"]) : patch(s, "regions", { limitOverrideMan: v }),
    derivedFrom: ["funding.totalAssetsMan", "listing.use", "funding.loanChoice", "loanCommon.annualIncomeMan"]
  },
  {
    key: "funding.chosen",
    kind: "choice",
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: man,
    v8Default: void 0,
    raw: (s) => s.funding?.chosen?.price ?? void 0,
    effective: (s) => s.funding?.chosen?.price ?? null,
    // 검토 가격은 S09 도우미 표에서만 고른다. 여기서는 지우기(자동값으로 되돌리기)만
    write: (s, v) => v === null || v === void 0 ? patch(s, "funding", { chosen: null }) : s
  }
];
var FIELD_DEFS = RAW_DEFS.map((d) => ({ ...d, label: conditionLabel(d.key) }));
var BY_KEY2 = new Map(FIELD_DEFS.map((d) => [d.key, d]));
function fieldDef(key) {
  return BY_KEY2.get(key);
}
var FIELD_KEYS = FIELD_DEFS.map((d) => d.key);
function sameValue(a, b) {
  if (a === b) return true;
  if (a === void 0 || b === void 0 || a === null || b === null) return (a ?? null) === (b ?? null);
  return JSON.stringify(a) === JSON.stringify(b);
}

// src/domain/dongNames.ts
var GANGNAM_DONGS = [
  { code: "1168010100", name: "역삼동" },
  { code: "1168010300", name: "개포동" },
  { code: "1168010400", name: "청담동" },
  { code: "1168010500", name: "삼성동" },
  { code: "1168010600", name: "대치동" },
  { code: "1168010700", name: "신사동" },
  { code: "1168010800", name: "논현동" },
  { code: "1168011000", name: "압구정동" },
  { code: "1168011100", name: "세곡동" },
  { code: "1168011200", name: "자곡동" },
  { code: "1168011300", name: "율현동" },
  { code: "1168011400", name: "일원동" },
  { code: "1168011500", name: "수서동" },
  { code: "1168011800", name: "도곡동" }
];
var GANGNAM_SGG = "11680";
var BY_CODE = new Map(GANGNAM_DONGS.map((d) => [d.code, d]));
var BY_STEM = new Map(GANGNAM_DONGS.map((d) => [d.name.replace(/동$/, ""), d]));
var dongNameOf = (code) => BY_CODE.get(code)?.name ?? null;
var dongOptionList = () => GANGNAM_DONGS.map((d) => ({ value: d.code, label: d.name }));
function resolveDong(input) {
  let t = input.normalize("NFC").replace(/\s+/g, "");
  if (!t) return { ok: false, reason: "unknown" };
  if (/^\d{10}$/.test(t)) return BY_CODE.has(t) ? { ok: true, code: t } : { ok: false, reason: t.startsWith(GANGNAM_SGG) ? "unknown" : "outside" };
  t = t.replace(/^(서울특별시|서울시|서울)/, "");
  const stemOf = (x) => BY_STEM.get(x.replace(/(본동|제?\d+동|동)$/, ""));
  const direct = stemOf(t);
  if (direct) return { ok: true, code: direct.code };
  if (t.startsWith("강남구")) {
    const hit = stemOf(t.slice(3));
    return hit ? { ok: true, code: hit.code } : { ok: false, reason: t.length > 3 && /동$/.test(t) ? "outside" : "unknown" };
  }
  if (/^[가-힣]{1,3}구[가-힣]+/.test(t)) return { ok: false, reason: "outside" };
  return { ok: false, reason: /동$/.test(t) ? "outside" : "unknown" };
}
var dongCodeOf = (input) => {
  const r = resolveDong(input);
  return r.ok ? r.code : null;
};

// src/config/wordingAllowlist.ts
var PROPER_NOUN_TEXT_ALLOW = ["한국교육시설안전원"];
function stripAllowedNouns(text) {
  let out = text;
  for (const w of PROPER_NOUN_TEXT_ALLOW) out = out.replaceAll(w, "");
  return out;
}

// src/config/glossary.ts
var MONEY_CONCEPTS = {
  cash: { key: "cash", name: "현금", definition: "지금 바로 쓸 수 있는 돈. 내가 입력한 값이에요." },
  equity: {
    key: "equity",
    name: "자기자본",
    definition: "집값과 부대비용 중 대출 없이 내 돈으로 내는 몫이에요."
  },
  netOutOfPocket: {
    key: "netOutOfPocket",
    name: "필요한 내 돈",
    // P25 B-3 엔진(funding.ts fundsNeeded) 계산에 맞춤: 매입가 + 취득 부대비용 − 받을 보증금 − 추가 대출
    definition: "매입가와 부대비용에서 받을 보증금과 대출을 뺀, 실제로 꺼내야 하는 돈이에요."
  }
};
var S02_ASSET_PART_LABELS = ["보유 현금·예금", "처분할 자산", "기존 집을 팔거나 보증금을 돌려받을 금액"];
var ASSETS_LEFT_NOTE = `보유 자산(${S02_ASSET_PART_LABELS.join(", ")})에서 자기자본을 뺀 값이에요. 음수면 그만큼 부족해요.`;
var ASSETS_TOTAL_LABEL = "보유 자산(합계)";
var ASSETS_TOTAL_AS_EQUITY_NOTE = `계산식의 자기자본 자리에는 ${withJosa(ASSETS_TOTAL_LABEL, "을/를")} 넣어요. 보유 자산을 모두 자기자본으로 쓸 때의 최대치예요.`;
var MONEY_TERM_FORBIDDEN = ["내 자본", "투입금", "자기 자금", "자기자금"];

// src/lib/wording.ts
var FORBIDDEN_WORDS = [
  "적정가",
  "감정가",
  "평가액",
  "추천",
  "저평가",
  "고평가",
  "유망",
  "유리",
  "불리",
  "사세요",
  "사야",
  "보장",
  "확실",
  // P8: 계획·사업 고시를 보여 주는 화면(S12)
  "호재",
  "수혜",
  "살 만한",
  // P9: 받는 보증금(전세·월세를 놓고 사는 경우) — "전세를 놓고 사는 경우"로 쓴다
  "갭투자",
  "효율적",
  // P10: 오피스텔 — '전용 n㎡대 오피스텔'로 쓴다
  "아파텔",
  // P12: 전월세 기준치(S01)·동네 전월세 범위 — 숫자와 건수만, 가격 판단 문구 없이
  "적당",
  "싸다",
  "비싸다",
  // P15: 자금 구성 도우미(대출 액수별 비교) — 행에 판단 표시를 붙이지 않는다
  "안전",
  "무리",
  // P16: 주가지수 비교 기준 — 과거 연평균은 앞으로의 수익이 아니다
  "우량주",
  "수익 보장",
  "더 낫다",
  // P17: 교육 인프라 — 숫자(직선거리·개수)와 이름만
  "학군 좋은",
  "명문",
  "선호 학군",
  "교육 특구",
  // P18: 중개사무소·통화 준비 — 사무소에 점수·순위를 매기지 않고, 협상 요령을 넣지 않는다
  "추천 중개사",
  "우수",
  "최저 수수료",
  "협상 팁",
  // P24 B-1: '내 돈'은 현금·자기자본·필요한 내 돈 세 이름만(config/glossary.ts)
  ...MONEY_TERM_FORBIDDEN,
  // P29 I(계획서 1장): 신호등은 평가가 아니라 "내가 고른 조건과 비교한 분류"
  "부적합",
  "추천 단지",
  // P32 I: '적합'도 금지(화면·결과 파일에 '적합성'을 포함해 쓰인 곳이 없음을 확인, 2026-11-20). 신호등 화면 말은 lib/fitView 4가지만
  "적합",
  // P34 E-1: 건물 나이는 사실(준공 n년·연한)만. 사업 가능 여부·가치 해석 금지
  "재건축 가능",
  "재건축 확정",
  "투자 가치",
  // P58 2-2: 공시지가 화면(시세와 비교·앞일 해석 금지). 세 말은 단어 경계로만 잡는다(WORD_BOUNDARY_RULES)
  "기회",
  "차익",
  "오를"
];
var WORD_BOUNDARY_RULES = {
  기회: /(?<![가-힣])기회(?!\s*비용)/,
  차익: /(?<![가-힣])차익/,
  오를: /(?<![가-힣])오를/
};
var WORDING_EXCEPTIONS = [
  {
    // 용어 사전 '스트레스 DSR' 한 줄 설명(glossaryTerms.ts)
    text: "금리가 오를 수 있다고",
    reason: "금리 위험을 설명하는 용어 정의(스트레스 가산금리). 앞일 예측이나 가격 전망이 아니다",
    approved_by: "영현",
    approved_on: "2026-11-27"
  }
];
var wordingExceptionOk = (e) => !!e.text?.trim() && !!e.reason?.trim() && !!e.approved_by?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(e.approved_on ?? "");
function exceptionTexts(list = WORDING_EXCEPTIONS) {
  return list.filter(wordingExceptionOk).map((e) => e.text);
}
function hasWord(text, word) {
  const rule = WORD_BOUNDARY_RULES[word];
  return rule ? rule.test(text) : text.includes(word);
}
function stripForCheck(text) {
  let t = stripAllowedNouns(text);
  for (const s of exceptionTexts()) t = t.replaceAll(s, "");
  return t;
}
var FUNDING_MIX_FORBIDDEN_WORDS = [...FORBIDDEN_WORDS, "적정"];
function forbiddenIn(text) {
  const t = stripForCheck(text);
  return FORBIDDEN_WORDS.filter((w) => hasWord(t, w));
}

// src/domain/conditionWhy.ts
var WHY_MAX = 60;
var WHY_ELLIPSIS = "…";
var PII_PATTERNS = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  // 이메일
  /\d{6}\s*-\s*[1-8]\d{6}/,
  // 주민등록번호 꼴
  /(?:\+?82[\s-]?)?0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}/
  // 전화번호 꼴
];
var looksLikePii = (text) => PII_PATTERNS.some((r) => r.test(text));
function cleanWhy(raw) {
  if (typeof raw !== "string") return void 0;
  const t = raw.replace(/\s+/g, " ").trim();
  if (!t) return void 0;
  if (looksLikePii(t) || forbiddenIn(t).length) return void 0;
  const chars = [...t];
  return chars.length > WHY_MAX ? chars.slice(0, WHY_MAX - 1).join("") + WHY_ELLIPSIS : t;
}

// src/domain/legacyPrefs.ts
var LEGACY_PREF_IDS = { station_5min: "station_near", station_10min: "station_near" };
function currentPrefKey(key) {
  if (!key.startsWith("pref.")) return key;
  const id = key.slice(5);
  return LEGACY_PREF_IDS[id] ? `pref.${LEGACY_PREF_IDS[id]}` : key;
}
function strength(v) {
  if (!v || typeof v !== "object") return 0;
  const x = v;
  if (x.selected !== true) return 0;
  return x.level === "nice" ? 1 : 2;
}
function strongerPrefEntry(a, b) {
  if (!a) return b;
  return strength(b.value) > strength(a.value) ? b : a;
}

// src/config/station.ts
var STATION_PREF_ID = "station_near";
var STATION_CHIPS = [300, 500, 700, 1e3];
var STATION_DEFAULT_M = 500;
var normalizeStationM = (v) => typeof v === "number" && STATION_CHIPS.includes(v) ? v : STATION_DEFAULT_M;
var STATION_NOT_WALK = "걸어서 재는 거리가 아니에요";
var stationDistanceText = (m2, name) => `역까지 직선 ${m2.toLocaleString("ko-KR")}m(${name}역)`;
var TRANSIT_MAX_M = 2e3;

// src/domain/stationLink.ts
var STATION_LINK_KEY = "preferences.stationM";
var STATION_LINK_SHORT = "sm";
var STATION_LABEL = "역 가까움 기준(직선거리)";
var STATION_OFF_LIST_TEXT = "역 기준 값이 목록에 없어 500m로 봤어요";
function readStationValue(raw) {
  const v = raw && typeof raw === "object" && !Array.isArray(raw) && "value" in raw ? raw.value : raw;
  if (v === null || v === void 0 || v === "") return null;
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.trim().replace(/\s*m$/i, "").replace(/,/g, "")) : NaN;
  return STATION_CHIPS.includes(n) ? { stationM: n, offList: false } : { stationM: STATION_DEFAULT_M, offList: true };
}
var STATION_FORM_FIELD = {
  key: STATION_LINK_KEY,
  label: STATION_LABEL,
  group: "place",
  kind: "choice",
  unit: "m",
  options: STATION_CHIPS.map((m2) => ({ value: String(m2), label: `${m2.toLocaleString("ko-KR")}m 안` })),
  hint: `'역 가까움'(pref.station_near)을 고를 때 역까지 기준 거리예요. 역 기준은 직선거리예요(걸어서 재는 거리가 아님). 비우면 ${STATION_DEFAULT_M}m로 봐요.`
};

// src/domain/purpose.ts
var PURPOSES = ["first_home", "move_up", "remote_investor", "unset"];
var SET_PURPOSES = ["first_home", "move_up", "remote_investor"];
var PURPOSE_LABEL = {
  first_home: "무주택 실수요자",
  move_up: "갈아타기 1주택자",
  remote_investor: "원정 투자자",
  unset: "아직 안 정함"
};
var PURPOSE_DESC = {
  first_home: "지금 집이 없고 직접 살 집을 찾아요",
  move_up: "집이 1채 있고 옮기거나 넓히려 해요",
  remote_investor: "다른 지역에 살면서 투자 목적으로 봐요",
  unset: "나중에 정할게요"
};
var isPurpose = (x) => typeof x === "string" && PURPOSES.includes(x);
var PURPOSE_PARAM = "purpose";
function purposeHashSuffix(p) {
  return isPurpose(p) && p !== "unset" ? `&${PURPOSE_PARAM}=${p}` : "";
}
function readPurposeParam(input) {
  if (!input) return null;
  const m2 = /(?:^|[#&?\s])purpose=([A-Za-z_]+)/.exec(input);
  const v = m2?.[1];
  return v && SET_PURPOSES.includes(v) ? v : null;
}

// src/domain/conditionLink.ts
var LINK_HASH_KEY = "c";
var LINK_VERSION = 2;
var LINK_MAX_INPUT = 2e4;
var LINK_SOURCES = ["said", "llm", "user"];
var SRC_CODE = { said: "s", llm: "l", user: "u" };
var CODE_SRC = { s: "said", l: "llm", u: "user" };
var LINK_MAX_LEN = 1500;
var DROP_REASON_TEXT = {
  unknown_key: "모르는 항목이에요",
  not_allowed: "돈·대출 정보는 링크로 받지 않아요",
  bad_value: "값의 형식이 맞지 않아요",
  bad_source: "누가 정한 값인지 알 수 없어요",
  outside_gangnam: "강남구 동이 아니에요",
  // P48 D129 역 기준 값이 칩 목록 밖 → 기본 500m로 받았다(버린 것이 아니라 바꿔 받은 보고 줄)
  station_off_list: STATION_OFF_LIST_TEXT
};
var SHORT_KEYS = {
  "listing.use": "u",
  "conditions.moveIn": "m",
  "listing.assetTypes": "t",
  "regions.band": "b",
  "regions.officetelBand": "o",
  "conditions.dongs": "d",
  ...Object.fromEntries(PREFERENCES.map((p) => [`pref.${p.id}`, `p${p.id}`]))
};
var LONG_KEYS = {
  ...Object.fromEntries(Object.entries(SHORT_KEYS).map(([k, v]) => [v, k])),
  // P47 D121: 옛 링크의 짧은 키(지금 양식에는 없음) — 읽을 때 domain/legacyPrefs로 'pref.station_near'에 옮긴다
  ...Object.fromEntries(Object.keys(LEGACY_PREF_IDS).map((id) => [`p${id}`, `pref.${id}`]))
};
function isLinkableKey(key) {
  const d = conditionDef(key);
  const f = fieldDef(key);
  return !!d && !!f && d.aiFill && f.allowLink && f.allowAi && !f.sensitive;
}
var LINKABLE_KEYS = CONDITION_DEFS.map((d) => d.key).filter(isLinkableKey);
var isPrefKey = (k) => k.startsWith("pref.");
function formToProfileValueDetailed(key, form, opts2 = {}) {
  if (key === "conditions.dongs") {
    const arr2 = Array.isArray(form) ? form : typeof form === "string" ? [form] : null;
    if (!arr2) return { ok: false, reason: "bad_value", outside: [] };
    const codes = [];
    const outside = [];
    for (const x of arr2) {
      if (typeof x !== "string") return { ok: false, reason: "bad_value", outside: [] };
      const r = resolveDong(x);
      const c = r.ok ? r.code : opts2.dongCode?.(x.trim()) ?? null;
      if (c && dongNameOf(c)) {
        if (!codes.includes(c)) codes.push(c);
      } else if (!r.ok && r.reason === "outside") outside.push(x.trim());
      else return { ok: false, reason: "bad_value", outside };
    }
    if (!codes.length) return outside.length ? { ok: false, reason: "outside_gangnam", outside } : { ok: false, reason: "bad_value", outside };
    const v2 = formToProfileValue(key, codes);
    return v2 ? { ok: true, value: v2.value, outside } : { ok: false, reason: "bad_value", outside };
  }
  const v = formToProfileValue(key, form, opts2);
  return v ? { ok: true, value: v.value, outside: [] } : { ok: false, reason: "bad_value", outside: [] };
}
function formToProfileValue(key, form, opts2 = {}) {
  const f = fieldDef(key);
  if (!f) return null;
  let v = form;
  if (isPrefKey(key)) {
    if (form === "must" || form === "nice") v = { selected: true, level: form };
    else if (form === "off") v = { selected: false, level: "must" };
    else if (form && typeof form === "object") v = form;
    else return null;
  } else if (key === "conditions.dongs") {
    const arr2 = Array.isArray(form) ? form : typeof form === "string" ? [form] : null;
    if (!arr2) return null;
    const codes = [];
    for (const x of arr2) {
      if (typeof x !== "string") return null;
      const c = dongCodeOf(x) ?? opts2.dongCode?.(x.trim()) ?? null;
      if (!c || !dongNameOf(c)) return null;
      if (!codes.includes(c)) codes.push(c);
    }
    v = codes;
  } else {
    const d = conditionDef(key);
    if (d?.kind === "multi" && typeof form === "string") v = [form];
    if (d?.kind === "multi" && Array.isArray(v)) v = [...new Set(v)];
  }
  return f.schema.safeParse(v).success && v !== null && !(Array.isArray(v) && v.length === 0) ? { value: v } : null;
}
function profileToFormValue(key, value) {
  if (isPrefKey(key) && value && typeof value === "object") {
    const p = value;
    return p.selected ? p.level : "off";
  }
  return value;
}
function b64urlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(s) {
  try {
    const norm = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(norm + "=".repeat((4 - norm.length % 4) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
var PREF_CODE = { must: "m", nice: "n", off: "x" };
var CODE_PREF = { m: "must", n: "nice", x: "off" };
function encodeLink(entries, maxLen = LINK_MAX_LEN, extra = {}) {
  const obj = {};
  const whys = [];
  for (const key of Object.keys(SHORT_KEYS)) {
    const e = entries[key];
    if (!e || !isLinkableKey(key)) continue;
    const v = isPrefKey(key) ? PREF_CODE[String(profileToFormValue(key, e.value))] : e.value;
    if (v === void 0) continue;
    const short = SHORT_KEYS[key];
    const why = e.s !== "user" ? cleanWhy(e.why) : void 0;
    obj[short] = why ? [v, SRC_CODE[e.s], why] : [v, SRC_CODE[e.s]];
    if (why) whys.push({ short, len: why.length });
  }
  if (typeof extra.stationM === "number" && STATION_CHIPS.includes(extra.stationM)) obj[STATION_LINK_SHORT] = extra.stationM;
  const enc = () => `${LINK_VERSION}.${b64urlEncode(JSON.stringify(obj))}`;
  let out = enc();
  whys.sort((a, b) => b.len - a.len);
  for (const w of whys) {
    if (out.length <= maxLen) break;
    const pair = obj[w.short];
    obj[w.short] = [pair[0], pair[1]];
    out = enc();
  }
  return out;
}
var LINK_PATH = "/import";
function conditionLinkUrl(origin, entries, extra = {}) {
  const head = `${origin.replace(/\/+$/, "")}${LINK_PATH}#${LINK_HASH_KEY}=`;
  const tail = purposeHashSuffix(extra.purpose);
  return `${head}${encodeLink(entries, LINK_MAX_LEN - head.length - tail.length, extra)}${tail}`;
}
function acceptStation(out, raw) {
  const r = readStationValue(raw);
  if (!r) return;
  out.stationM = r.stationM;
  if (r.offList) out.dropped.push({ key: STATION_LINK_KEY, reason: "station_off_list" });
}
function extractLinkPayload(input) {
  const m2 = /(?:^|[#&?\s])c=([A-Za-z0-9._~%-]+)/.exec(input.trim());
  if (m2) {
    try {
      return decodeURIComponent(m2[1]);
    } catch {
      return null;
    }
  }
  return null;
}
function acceptEntry(rawKey, value, s, out, rawWhy) {
  const key = currentPrefKey(rawKey);
  if (!fieldDef(key) || !conditionDef(key)) {
    out.dropped.push({ key, reason: "unknown_key" });
    return;
  }
  if (!isLinkableKey(key)) {
    out.dropped.push({ key, reason: "not_allowed" });
    return;
  }
  if (typeof s !== "string" || !LINK_SOURCES.includes(s)) {
    out.dropped.push({ key, reason: "bad_source" });
    return;
  }
  const v = formToProfileValueDetailed(key, value);
  if (v.outside.length) out.dropped.push({ key, reason: "outside_gangnam" });
  if (!v.ok) {
    if (v.reason !== "outside_gangnam") out.dropped.push({ key, reason: v.reason });
    return;
  }
  const why = s !== "user" ? cleanWhy(rawWhy) : void 0;
  const entry = why ? { value: v.value, s, why } : { value: v.value, s };
  out.entries[key] = isPrefKey(key) ? strongerPrefEntry(out.entries[key], entry) : entry;
}
function readConditionLink(input) {
  if (!input || !input.trim()) return { ok: false, reason: "empty" };
  if (input.length > LINK_MAX_INPUT) return { ok: false, reason: "too_long" };
  const r = readConditionLinkBody(input);
  const purpose = readPurposeParam(input);
  if (r.ok && purpose) r.link.purpose = purpose;
  return r;
}
function readConditionLinkBody(input) {
  const payload = extractLinkPayload(input) ?? input.trim().replace(/&purpose=[A-Za-z_]*$/, "");
  if (payload.startsWith(`${LINK_VERSION}.`)) {
    const json3 = b64urlDecode(payload.slice(2));
    if (json3 === null) return { ok: false, reason: "bad_format" };
    let obj2;
    try {
      obj2 = JSON.parse(json3);
    } catch {
      return { ok: false, reason: "bad_format" };
    }
    if (!obj2 || typeof obj2 !== "object" || Array.isArray(obj2)) return { ok: false, reason: "bad_format" };
    const out2 = { version: 2, entries: {}, dropped: [] };
    for (const [short, pair] of Object.entries(obj2)) {
      if (short === STATION_LINK_SHORT) {
        acceptStation(out2, pair);
        continue;
      }
      const key = LONG_KEYS[short];
      if (!key) {
        out2.dropped.push({ key: short, reason: "unknown_key" });
        continue;
      }
      if (!Array.isArray(pair) || pair.length < 2 || pair.length > 3) {
        out2.dropped.push({ key, reason: "bad_value" });
        continue;
      }
      const [raw, code, why] = pair;
      const value = isPrefKey(key) ? typeof raw === "string" ? CODE_PREF[raw] : void 0 : raw;
      acceptEntry(key, value, typeof code === "string" ? CODE_SRC[code] : void 0, out2, why);
    }
    return { ok: true, link: out2 };
  }
  const json2 = b64urlDecode(payload);
  if (json2 === null) return { ok: false, reason: "bad_format" };
  let obj;
  try {
    obj = JSON.parse(json2);
  } catch {
    return { ok: false, reason: "bad_format" };
  }
  const o = obj;
  if (!o || typeof o !== "object" || o.v !== 1) return { ok: false, reason: "bad_format" };
  const out = { version: 1, entries: {}, dropped: [] };
  if (o.fields && typeof o.fields === "object" && !Array.isArray(o.fields))
    for (const [key, value] of Object.entries(o.fields))
      if (key === STATION_LINK_KEY) acceptStation(out, value);
      else acceptEntry(key, value, "llm", out);
  return { ok: true, link: out };
}

// src/domain/conditionEntry.ts
function putEntry(entries, key, entry) {
  entries[key] = key.startsWith("pref.") ? strongerPrefEntry(entries[key], entry) : entry;
}
function basisOf(raw) {
  const fromBasis = raw.basis === "said" ? "said" : raw.basis === "inferred" ? "inferred" : null;
  const fromSaid = raw.said === true ? "said" : raw.said === false ? "inferred" : null;
  if (fromBasis && fromSaid && fromBasis !== fromSaid) return "inferred";
  return fromBasis ?? fromSaid ?? "inferred";
}
var sourceOfBasis = (b) => b === "said" ? "said" : "llm";
function acceptAiField(rawKey, raw, opts2 = {}) {
  const key = currentPrefKey(rawKey);
  if (!conditionDef(key)) return { key, entry: null, dropped: ["unknown_key"] };
  if (!isLinkableKey(key)) return { key, entry: null, dropped: ["not_allowed"] };
  const f = raw && typeof raw === "object" && !Array.isArray(raw) && "value" in raw ? raw : { value: raw };
  if (f.value === null || f.value === void 0 || f.value === "") return { key, entry: null, dropped: [] };
  const v = formToProfileValueDetailed(key, f.value, opts2);
  const dropped = v.outside.length ? ["outside_gangnam"] : [];
  if (!v.ok) {
    if (v.reason !== "outside_gangnam") dropped.push(v.reason);
    return { key, entry: null, dropped };
  }
  const s = sourceOfBasis(basisOf(f));
  const why = cleanWhy(f.why);
  return { key, entry: why ? { value: v.value, s, why } : { value: v.value, s }, dropped };
}

// src/store/sections.ts
var DEFAULT_ASSET_TYPES = ["apartment"];
var DEFAULT_USE = "live";
var LEGACY_RATE_SOURCE = {
  finlife_median: "finlife_median_bank",
  finlife_top5: "finlife_top5_bank"
};
var emptySections = () => ({
  conditions: {},
  listing: { assetTypes: [...DEFAULT_ASSET_TYPES], use: DEFAULT_USE },
  preferences: {},
  funding: {},
  loanCommon: {},
  credit: {},
  mortgage: {},
  selectedProducts: {},
  opportunity: {},
  assumptions: {},
  regions: {},
  map: {}
});
function listingUse(s) {
  return s.listing?.use ?? DEFAULT_USE;
}

// src/engine/conditions/profile.ts
var MIGRATION_NOTE = "이전 저장값을 새 형식으로 옮겼어요";
var BASIS = {
  default: "처음 정해 둔 값이에요",
  migrated: "이전에 직접 넣은 값이에요",
  detailSum: "보유 현금·처분할 자산·돌려받을 보증금을 더한 값이에요",
  s06Band: "주택담보대출 화면에서 고른 단지의 평형대예요",
  limitPending: "자금 계산이 끝나면 채워져요"
};
function emptyProfile() {
  return { fields: {}, history: [], suggestions: [], lastCount: null, quickStart: null };
}
var field = (value, source, now, basis, extra = {}) => {
  const locked = source === "user";
  return {
    value: value ?? null,
    source,
    locked,
    confirmed: locked,
    ...basis ? { basis } : {},
    updatedAt: now,
    ...extra
  };
};
function initialField(key, s, now) {
  const def = fieldDef(key);
  const eff = def.effective(s);
  if (key === "funding.totalAssetsMan") {
    const raw2 = def.raw(s);
    if (raw2 !== void 0 && raw2 !== null) return field(raw2, "user", now, BASIS.migrated);
    const sum = assetDetailSum(s);
    if (sum !== null)
      return field(sum, "derived", now, BASIS.detailSum, { derivedFrom: def.derivedFrom, calcRef: "assets.detail_sum" });
    return field(null, "default", now, BASIS.default);
  }
  if (key === "price.limit") {
    const raw2 = def.raw(s);
    if (raw2 !== void 0 && raw2 !== null) return field(raw2, "user", now, BASIS.migrated);
    return field(null, "derived", now, BASIS.limitPending, { derivedFrom: def.derivedFrom });
  }
  const raw = def.raw(s);
  const isDefault = raw === void 0 || raw === null || sameValue(raw, def.v8Default);
  if (!isDefault) return field(eff, "user", now, BASIS.migrated);
  if (key === "regions.band" && s06AptBand(s)) return field(eff, "derived", now, BASIS.s06Band, { calcRef: "s06.selected_complex" });
  if (key === "regions.officetelBand" && s06OffiBand(s))
    return field(eff, "derived", now, BASIS.s06Band, { calcRef: "s06.selected_complex" });
  return field(eff, "default", now, BASIS.default);
}
function profileFromSections(s, opts2) {
  const fields = {};
  for (const d of FIELD_DEFS) fields[d.key] = initialField(d.key, s, opts2.now);
  const history = opts2.note === false ? [] : [{ id: opts2.batchId, at: opts2.now, via: "migration", lines: [], note: MIGRATION_NOTE }];
  return { ...emptyProfile(), fields, history };
}

// src/domain/deriveConditions.ts
var NOT_APPLICABLE = "not_applicable";
var has = (v, x) => Array.isArray(v) && v.includes(x);
var set = (v) => v !== null && v !== void 0 && !(Array.isArray(v) && v.length === 0);
var DERIVE_RULES = [
  {
    id: "no-apartment",
    from: ["listing.assetTypes"],
    to: ["regions.band"],
    when: (val3) => set(val3("listing.assetTypes")) && !has(val3("listing.assetTypes"), "apartment"),
    value: NOT_APPLICABLE,
    reason: "집 종류에 아파트가 없어 아파트 평형대는 쓰지 않아요."
  },
  {
    id: "no-officetel",
    from: ["listing.assetTypes"],
    to: ["regions.officetelBand"],
    when: (val3) => set(val3("listing.assetTypes")) && !has(val3("listing.assetTypes"), "officetel"),
    value: NOT_APPLICABLE,
    reason: "집 종류에 오피스텔이 없어 오피스텔 면적은 쓰지 않아요."
  }
  // P46 D112: 'no-loan'(대출 없이 봄 → 대출 칸 해당 없음) 규칙은 껐다 — 대출을 늘 계산하고 연소득을 넣을 수 있어야 해서.
  // 이 규칙이 정했던 칸은 persist v13(store/analysis migrateProfileV13)이 빈 칸으로 푼다.
];
var MAX_PASSES = 2;
var ruleRef = (id) => `rule:${id}`;
function ruleOf(f) {
  return f?.source === "derived" && f.calcRef?.startsWith("rule:") ? f.calcRef.slice(5) : null;
}
function isEmptyField(f) {
  if (!f) return true;
  if (f.na) return false;
  const v = f.value;
  return v === null || v === void 0;
}
function writable(f, ruleId) {
  if (!f) return true;
  if (f.locked) return false;
  if (f.source === "default") return true;
  if (f.source === "derived") return ruleOf(f) === ruleId || isEmptyField(f) && !f.calcRef;
  return false;
}
function derive(profile) {
  const val3 = (k) => {
    const f = profile.fields[k];
    return !f || f.source === "default" ? null : f.value ?? null;
  };
  const out = /* @__PURE__ */ new Map();
  const conflicts = /* @__PURE__ */ new Set();
  for (const r of DERIVE_RULES) {
    const on = r.when(val3);
    for (const key of r.to) {
      const f = profile.fields[key];
      if (on) {
        if (!writable(f, r.id)) continue;
        if (ruleOf(f) === r.id && f?.na) continue;
        const p = { key, value: r.value, ruleId: r.id, from: r.from, reason: r.reason };
        const prev = out.get(key);
        if (prev && (prev.value !== p.value || prev.clear)) conflicts.add(key);
        else out.set(key, p);
      } else if (ruleOf(f) === r.id) {
        const p = { key, value: null, ruleId: r.id, from: r.from, reason: r.reason, clear: true };
        if (!out.has(key)) out.set(key, p);
      }
    }
  }
  for (const k of conflicts) out.delete(k);
  return [...out.values()];
}
function applyPatch(f, p, opts2) {
  const base = f ?? { value: null, source: "default", locked: false, confirmed: false, updatedAt: opts2.now };
  if (p.clear) {
    const next = { ...base, value: opts2.blank ? opts2.blank(p.key) ?? null : null, source: "default", locked: false, confirmed: false, updatedAt: opts2.now };
    delete next.na;
    delete next.calcRef;
    delete next.derivedFrom;
    delete next.basis;
    delete next.why;
    return next;
  }
  const rest = { ...base };
  delete rest.why;
  return {
    ...rest,
    value: null,
    na: true,
    source: "derived",
    locked: false,
    confirmed: false,
    // 답에서 정함은 why 대신 규칙 reason
    basis: p.reason,
    calcRef: ruleRef(p.ruleId),
    derivedFrom: [...p.from],
    updatedAt: opts2.now
  };
}
function applyDerive(profile, opts2) {
  let p = profile;
  const all = [];
  for (let pass = 1; pass <= MAX_PASSES + 1; pass++) {
    const patches = derive(p);
    if (!patches.length) return { profile: p, patches: all, passes: pass - 1, stable: true };
    if (pass > MAX_PASSES) return { profile: p, patches: all, passes: MAX_PASSES, stable: false };
    const fields = { ...p.fields };
    for (const x of patches) fields[x.key] = applyPatch(fields[x.key], x, opts2);
    p = { ...p, fields };
    all.push(...patches);
  }
  return { profile: p, patches: all, passes: MAX_PASSES, stable: false };
}

// src/engine/ruleSpy.ts
var spy = null;
function noteRuleUse(r) {
  if (spy) spy({ rule_key: r.rule_key, verified: r.verified, valueNull: r.value === null });
}

// src/engine/rules.ts
function isEffective(rule, asOf) {
  return rule.effective_from <= asOf && (rule.effective_to === null || rule.effective_to >= asOf);
}
function getRule(rules, ruleKey, asOf) {
  let found;
  for (const r of rules) {
    if (r.rule_key !== ruleKey || !isEffective(r, asOf)) continue;
    if (!found || r.version > found.version) found = r;
  }
  return found;
}
function priceBandCap(bands, priceMan) {
  for (const b of bands) {
    if (b.max_price_man === null || priceMan <= b.max_price_man) return b.cap_man;
  }
  throw new RangeError("가격 구간에 상한 없는 마지막 구간(max_price_man: null)이 없습니다");
}
function isBlocked(rule) {
  return rule.unit === "blocked" && rule.value !== null && rule.value.blocked === true;
}

// src/engine/finance.ts
function checkMonths(months) {
  if (!Number.isFinite(months) || months <= 0) {
    throw new RangeError(`상환 개월 수는 0보다 커야 합니다: ${months}`);
  }
}
function annualPayment(principalMan, annualRate, months) {
  checkMonths(months);
  if (principalMan <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return principalMan / months * 12;
  const monthly = principalMan * r / (1 - Math.pow(1 + r, -months));
  return monthly * 12;
}
function principalFromAnnualPayment(annualMan, annualRate, months) {
  checkMonths(months);
  if (annualMan <= 0) return 0;
  const monthly = annualMan / 12;
  const r = annualRate / 12;
  if (r === 0) return monthly * months;
  return monthly * (1 - Math.pow(1 + r, -months)) / r;
}
var EPS = 1e-6;
function roundMan(x) {
  return Math.round(x);
}
function floorTo100(x) {
  if (!(x > 0)) return 0;
  return Math.floor((x + EPS) / 100) * 100;
}
function roundMonthly(x) {
  return Math.round(x);
}
function monthlyPayment(principalMan, annualRate, months) {
  return annualPayment(principalMan, annualRate, months) / 12;
}
function amortizationSchedule(principalMan, annualRate, months, horizon) {
  checkMonths(months);
  const r = annualRate / 12;
  const pay = principalMan > 0 ? monthlyPayment(principalMan, annualRate, months) : 0;
  const out = [];
  let bal = Math.max(0, principalMan);
  for (let m2 = 1; m2 <= horizon; m2++) {
    if (m2 > months || bal <= 0) {
      out.push({ payment: 0, interest: 0, balance: 0 });
      continue;
    }
    const interest = bal * r;
    const p = m2 === months ? bal + interest : pay;
    bal = m2 === months ? 0 : bal + interest - p;
    out.push({ payment: p, interest, balance: bal });
  }
  return out;
}
function repaymentSchedule(kind, principalMan, annualRate, months, horizon) {
  if (kind === "annuity") return amortizationSchedule(principalMan, annualRate, months, horizon);
  checkMonths(months);
  const r = annualRate / 12;
  const out = [];
  const P = Math.max(0, principalMan);
  let bal = P;
  for (let m2 = 1; m2 <= horizon; m2++) {
    if (m2 > months || bal <= 0) {
      out.push({ payment: 0, interest: 0, balance: 0 });
      continue;
    }
    const interest = bal * r;
    const principalPart = m2 === months ? bal : kind === "equal_principal" ? P / months : 0;
    bal = m2 === months ? 0 : bal - principalPart;
    out.push({ payment: principalPart + interest, interest, balance: bal });
  }
  return out;
}

// src/data/format.ts
function formatManWon(man3) {
  const eok2 = Math.floor(man3 / 1e4);
  const rest = man3 % 1e4;
  const parts = [];
  if (eok2 > 0) parts.push(`${eok2.toLocaleString("ko-KR")}억`);
  if (rest > 0 || eok2 === 0) parts.push(`${rest.toLocaleString("ko-KR")}만`);
  return parts.join(" ");
}

// src/engine/trace.ts
var PendingSignal = class extends Error {
  pending;
  constructor(pending) {
    super(pending.message);
    this.name = "PendingSignal";
    this.pending = pending;
  }
};
function toTraceRule(r) {
  return {
    rule_key: r.rule_key,
    version: r.version,
    label: r.label,
    verified: r.verified,
    source_title: r.source_title ?? "출처 원문 확인 필요",
    checked_on: r.checked_on,
    ...r.value === null ? { value_null: true } : {}
  };
}
var TraceBuilder = class {
  constructor(rules, asOf) {
    this.rules = rules;
    this.asOf = asOf;
  }
  rules;
  asOf;
  ruleList = [];
  assumptionList = [];
  warningList = [];
  record(r) {
    noteRuleUse(r);
    if (!this.ruleList.some((x) => x.rule_key === r.rule_key && x.version === r.version)) {
      this.ruleList.push(toTraceRule(r));
    }
  }
  /** 기준일에 효력 있는 규칙. 없으면 Pending. */
  rule(key) {
    const r = getRule(this.rules, key, this.asOf);
    if (!r) {
      throw new PendingSignal({
        status: "rule_not_ready",
        rule_key: key,
        message: `기준일(${this.asOf})에 효력이 있는 규칙이 없어요: ${key}`
      });
    }
    this.record(r);
    return r;
  }
  notReady(r) {
    throw new PendingSignal({
      status: "rule_not_ready",
      rule_key: r.rule_key,
      message: `아직 확인되지 않은 규칙: ${r.label}`
    });
  }
  /** ratio 규칙. 값이 null이면 null(호출하는 쪽이 대체 여부를 정한다). */
  ratioOrNull(key) {
    const r = this.rule(key);
    if (r.unit !== "ratio") throw new TypeError(`ratio 규칙이 아닙니다: ${key}`);
    return { rule: r, value: r.value === null ? null : r.value.ratio };
  }
  ratio(key) {
    const { rule, value } = this.ratioOrNull(key);
    if (value === null) this.notReady(rule);
    return value;
  }
  pp(key) {
    const r = this.rule(key);
    if (r.unit !== "pp") throw new TypeError(`pp 규칙이 아닙니다: ${key}`);
    if (r.value === null) this.notReady(r);
    return r.value.pp;
  }
  bands(key) {
    const r = this.rule(key);
    if (r.unit !== "man_won") throw new TypeError(`가격 구간 규칙이 아닙니다: ${key}`);
    if (r.value === null) this.notReady(r);
    return r.value.bands;
  }
  assumption(key) {
    const r = this.rule(key);
    if (r.unit !== "assumption") throw new TypeError(`가정 규칙이 아닙니다: ${key}`);
    if (r.value === null) this.notReady(r);
    return r.value;
  }
  assume(key, label, value) {
    if (!this.assumptionList.some((a) => a.key === key)) {
      this.assumptionList.push({ key, label, value });
    }
  }
  warn(code, message, source) {
    if (!this.warningList.some((w) => w.code === code)) {
      this.warningList.push(source === void 0 ? { code, message } : { code, message, source });
    }
  }
  /**
   * fn이 PendingSignal을 던지면 sink에 모으고 undefined를 돌려준다.
   * 확인 전 규칙 여러 개를 한 번에 알리고 싶을 때 쓴다. 끝에 throwCollected(sink)를 부른다.
   */
  attempt(sink, fn) {
    try {
      return fn();
    } catch (e) {
      if (e instanceof PendingSignal) {
        sink.push(e.pending);
        return void 0;
      }
      throw e;
    }
  }
  /** 모은 Pending이 있으면 첫 번째를 대표로, 나머지는 also에 넣어 던진다. */
  throwCollected(sink) {
    const [first, ...rest] = sink;
    if (!first) return;
    if (rest.length === 0) throw new PendingSignal(first);
    throw new PendingSignal({
      ...first,
      message: [first.message, ...rest.map((p) => p.message)].join(" / "),
      also: rest.map((p) => p.rule_key)
    });
  }
  /** 하위 계산의 규칙·가정·경고를 합친다(식은 합치지 않는다). */
  merge(t) {
    for (const r of t.rules) {
      if (!this.ruleList.some((x) => x.rule_key === r.rule_key && x.version === r.version)) {
        this.ruleList.push(r);
      }
    }
    for (const a of t.assumptions) this.assume(a.key, a.label, a.value);
    for (const w of t.warnings) this.warn(w.code, w.message, w.source);
  }
  build(formula) {
    return {
      formula,
      rules: [...this.ruleList],
      assumptions: [...this.assumptionList],
      warnings: [...this.warningList]
    };
  }
};
function run(rules, asOf, body) {
  const t = new TraceBuilder(rules, asOf);
  try {
    const { value, formula } = body(t);
    return { value, trace: t.build(formula) };
  } catch (e) {
    if (e instanceof PendingSignal) return e.pending;
    throw e;
  }
}
function unwrap(r) {
  if ("status" in r) throw new PendingSignal(r);
  return r;
}
function man2(n) {
  const v = Math.round(n);
  if (v === 0) return "0원";
  return v < 0 ? `−${formatManWon(-v)}` : formatManWon(v);
}
function pct(ratio) {
  const v = Math.round(ratio * 1e4) / 100;
  return `${v}%`;
}
function term(months) {
  return months % 12 === 0 ? `${months / 12}년` : `${months}개월`;
}

// src/engine/loan.ts
var EXISTING_PARTS = [
  { k: "mortgage", field: "mortgageBalanceMan", name: "주담대", label: "기존 주택담보대출" },
  { k: "credit", field: "creditLimitTotalMan", name: "신용", label: "기존 신용대출(한도 전액)" },
  { k: "other", field: "otherBalanceMan", name: "기타", label: "기존 기타 대출" }
];
function existingAnnualDebtService(input, rules, asOf) {
  return run(rules, asOf, (t) => {
    const override = input.monthlyPaymentOverrideMan;
    if (override !== void 0 && override !== null) {
      const raw = Math.max(0, override) * 12;
      return {
        value: { source: "override", totalRaw: raw, totalMan: roundMan(raw), parts: null },
        formula: `직접 입력한 월 상환액 ${man2(override)} × 12 = ${man2(raw)}`
      };
    }
    const parts = {};
    const terms = [];
    let total = 0;
    for (const p of EXISTING_PARTS) {
      const balance = Math.max(0, input[p.field]);
      let raw = 0;
      if (balance > 0) {
        const a = t.assumption(`assumption.existing.${p.k}`);
        t.assume(
          `assumption.existing.${p.k}`,
          p.label,
          `${term(a.term_months)}·${pct(a.rate)} 원리금균등`
        );
        raw = annualPayment(balance, a.rate, a.term_months);
        terms.push(`${p.name} ${man2(balance)}(${term(a.term_months)}·${pct(a.rate)}) ${man2(raw)}`);
      }
      parts[p.k] = { balanceMan: balance, raw, man: roundMan(raw) };
      total += raw;
    }
    return {
      value: { source: "assumption", totalRaw: total, totalMan: roundMan(total), parts },
      formula: terms.length ? `${terms.join(" + ")} = ${man2(total)}` : "기존 대출 없음 = 0원"
    };
  });
}
function headroomBody(t, input) {
  const ratio = t.ratio(`dsr.cap.tier${input.tier}`);
  const income = Math.max(0, input.incomeMan);
  const cap = income * ratio;
  const left = cap - input.existingAnnualMan;
  if (left < 0) {
    t.warn(
      "dsr_exceeded",
      `기존 대출 연 원리금(${man2(input.existingAnnualMan)})이 DSR 한도(${man2(cap)})를 넘어 새 대출 여유가 없어요`
    );
  }
  const headroom = Math.max(0, left);
  return {
    value: {
      capRatio: ratio,
      capAnnualRaw: cap,
      headroomRaw: headroom,
      headroomMan: roundMan(headroom)
    },
    formula: `${man2(income)} × ${pct(ratio)} − ${man2(input.existingAnnualMan)} = ${man2(headroom)}`
  };
}
function dsrHeadroom(input, rules, asOf) {
  return run(rules, asOf, (t) => headroomBody(t, input));
}
var HOMES_KEY = {
  none_or_disposal: "no_home",
  first_buyer: "first_buyer",
  keep_one_or_more: "multi_home"
};
function ltvRuleKey(region, homes, propertyType = "apt") {
  if (propertyType === "officetel") {
    return region === "regulated" ? "ltv.non_housing.regulated" : "ltv.non_housing.other";
  }
  if (region === "regulated") return `ltv.regulated.${HOMES_KEY[homes]}`;
  return region === "capital_nonregulated" ? "ltv.capital_nonregulated" : "ltv.non_capital";
}
function stressRateOf(t, region, rateType, baseRate) {
  const pp2 = t.pp(
    region === "non_capital" ? "dsr.stress.non_capital" : "dsr.stress.capital_variable"
  );
  let factor = 1;
  if (rateType !== "variable") {
    const f = t.ratioOrNull(`dsr.stress.factor.${rateType}`);
    if (f.value === null) {
      t.warn(
        "stress_factor_unverified",
        `${withJosa(f.rule.label, "을/를")} 아직 확인하지 못해 변동금리 기준(가산금리 그대로)으로 보수적으로 계산했어요`,
        f.rule.rule_key
      );
    } else {
      factor = f.value;
    }
  }
  const rate = baseRate + pp2 / 100 * factor;
  const formula = factor === 1 ? `${pct(baseRate)} + ${pp2}%p = ${pct(rate)}` : `${pct(baseRate)} + ${pp2}%p × ${pct(factor)} = ${pct(rate)}`;
  return { rate, formula };
}
function mortgageBody(t, input) {
  const price = Math.max(0, input.priceMan);
  const ltvRule = t.rule(ltvRuleKey(input.region, input.homes, input.propertyType));
  if (isBlocked(ltvRule)) {
    t.warn("mortgage_blocked", ltvRule.value.message, ltvRule.rule_key);
    return {
      value: {
        limitMan: 0,
        binding: "ltv",
        candidates: { ltv: 0, priceBand: null, dsr: 0 },
        ltvRatio: 0,
        blocked: true,
        stressRate: input.baseRate,
        annualStressRaw: 0,
        monthlyPaymentMan: 0
      },
      formula: `${ltvRule.label}: ${ltvRule.value.message} → 0원`
    };
  }
  const pending = [];
  const ltvRatioOrU = t.attempt(pending, () => t.ratio(ltvRule.rule_key));
  const stressOrU = input.dsrSkipped ? { rate: input.baseRate, formula: `${pct(input.baseRate)}` } : t.attempt(pending, () => stressRateOf(t, input.region, input.rateType, input.baseRate));
  t.throwCollected(pending);
  const ltvRatio = ltvRatioOrU;
  const stress = stressOrU;
  const ltvCand = price * ltvRatio;
  const bandApplies = input.region === "regulated" || input.region === "capital_nonregulated";
  const bandCand = bandApplies ? priceBandCap(t.bands("cap.price_band"), price) : null;
  const dsrCand = input.dsrSkipped ? Infinity : principalFromAnnualPayment(input.headroomMan, stress.rate, input.termMonths);
  const cands = [["ltv", ltvCand]];
  if (bandCand !== null) cands.push(["price_band", bandCand]);
  if (!input.dsrSkipped) cands.push(["dsr", dsrCand]);
  let [binding, min] = cands[0];
  for (const [k, v] of cands) {
    if (v < min) [binding, min] = [k, v];
  }
  const limit = floorTo100(min);
  const parts = [
    `LTV ${man2(price)} × ${pct(ltvRatio)} = ${man2(ltvCand)}`,
    ...bandCand !== null ? [`가격 구간 ${man2(bandCand)}`] : [],
    input.dsrSkipped ? "DSR(소득 미입력이라 뺌)" : `DSR 여유 ${man2(input.headroomMan)}·${stress.formula}·${term(input.termMonths)} = ${man2(dsrCand)}`
  ];
  return {
    value: {
      limitMan: limit,
      binding,
      candidates: { ltv: ltvCand, priceBand: bandCand, dsr: dsrCand },
      ltvRatio,
      blocked: false,
      stressRate: stress.rate,
      annualStressRaw: annualPayment(limit, stress.rate, input.termMonths),
      monthlyPaymentMan: roundMonthly(annualPayment(limit, input.baseRate, input.termMonths) / 12)
    },
    formula: `min(${parts.join(", ")}) → 100만 원 단위 내림 ${man2(limit)}`
  };
}
function mortgageLimit(input, rules, asOf) {
  return run(rules, asOf, (t) => mortgageBody(t, input));
}
function ltvPreview(input, rules, asOf) {
  return run(rules, asOf, (t) => {
    const price = Math.max(0, input.priceMan);
    const r = t.rule(ltvRuleKey(input.region, input.homes, input.propertyType));
    if (isBlocked(r)) {
      return {
        value: {
          ratio: 0,
          amountRaw: 0,
          blocked: true,
          blockedMessage: r.value.message,
          ruleKey: r.rule_key
        },
        formula: `${r.label}: ${r.value.message}`
      };
    }
    const ratio = t.ratio(r.rule_key);
    const amount = price * ratio;
    return {
      value: {
        ratio,
        amountRaw: amount,
        blocked: false,
        blockedMessage: null,
        ruleKey: r.rule_key
      },
      formula: `${man2(price)} × ${pct(ratio)} = ${man2(amount)}`
    };
  });
}
function creditBody(t, input) {
  const a = t.assumption("assumption.credit.dsr_calc");
  t.assume(
    "assumption.credit.dsr_calc",
    "신규 신용대출 DSR 계산",
    `${term(a.term_months)}·${pct(a.rate)} 원리금균등`
  );
  const dsrCand = principalFromAnnualPayment(input.headroomAfterMortgageMan, a.rate, a.term_months);
  const mult = t.ratioOrNull("credit.income_multiple");
  let incomeCand = null;
  if (mult.value === null || input.incomeMan === void 0) {
    if (mult.value === null) {
      t.warn(
        "income_multiple_unverified",
        "연소득 기준 신용대출 한도는 아직 반영하지 않았어요",
        mult.rule.rule_key
      );
    }
  } else {
    incomeCand = Math.max(0, input.incomeMan) * mult.value;
  }
  const productMax = input.productMaxMan === null ? null : Math.max(0, input.productMaxMan);
  if (productMax === null) {
    t.warn(
      "product_max_unknown",
      "상품 최대 한도는 공시에 숫자가 없어(상품 설명 참고) 계산에 넣지 않았어요"
    );
  }
  const min = Math.min(productMax ?? Infinity, dsrCand, incomeCand ?? Infinity);
  const limit = floorTo100(min);
  const over = t.rule("credit.over_100m");
  const threshold = over.condition.credit_total_over_man;
  if (typeof threshold !== "number") {
    throw new TypeError("credit.over_100m의 condition.credit_total_over_man이 숫자가 아닙니다");
  }
  const totalCredit = Math.max(0, input.existingCreditLimitMan) + limit;
  if (totalCredit > threshold && over.unit === "blocked" && over.value !== null) {
    t.warn(
      "credit_over_100m",
      `신용대출 합계 ${man2(totalCredit)}이 ${man2(threshold)}을 넘어요: ${over.value.message}`,
      over.rule_key
    );
  }
  const parts = [
    ...productMax !== null ? [`상품 최대 ${man2(productMax)}`] : [],
    `남은 여유 ${man2(input.headroomAfterMortgageMan)}·${term(a.term_months)}·${pct(a.rate)} = ${man2(dsrCand)}`,
    ...incomeCand !== null ? [`연소득 기준 ${man2(incomeCand)}`] : []
  ];
  return {
    value: { limitMan: limit, dsrCand, productMaxMan: productMax, incomeCand },
    formula: `min(${parts.join(", ")}) → 100만 원 단위 내림 ${man2(limit)}`
  };
}
function creditLimit(input, rules, asOf) {
  return run(rules, asOf, (t) => creditBody(t, input));
}
function fundingPlan(input, rules, asOf) {
  return run(rules, asOf, (t) => {
    const existing = unwrap(existingAnnualDebtService(input.existing, rules, asOf));
    t.merge(existing.trace);
    const headroom = unwrap(
      dsrHeadroom(
        {
          incomeMan: input.incomeMan,
          tier: input.tier,
          existingAnnualMan: existing.value.totalRaw
        },
        rules,
        asOf
      )
    );
    t.merge(headroom.trace);
    let mortgage = null;
    if (input.include.mortgage) {
      mortgage = unwrap(
        mortgageLimit(
          {
            ...input.mortgage,
            tier: input.tier,
            headroomMan: headroom.value.headroomRaw
          },
          rules,
          asOf
        )
      );
      t.merge(mortgage.trace);
    }
    const mortgageMan = mortgage?.value.limitMan ?? 0;
    const mortgageAnnual = mortgage?.value.annualStressRaw ?? 0;
    let creditHeadroom = null;
    let credit = null;
    if (input.include.credit) {
      creditHeadroom = unwrap(
        dsrHeadroom(
          {
            incomeMan: input.incomeMan,
            tier: input.creditTier,
            existingAnnualMan: existing.value.totalRaw + mortgageAnnual
          },
          rules,
          asOf
        )
      );
      t.merge(creditHeadroom.trace);
      credit = unwrap(
        creditLimit(
          {
            productMaxMan: input.credit.productMaxMan,
            headroomAfterMortgageMan: creditHeadroom.value.headroomRaw,
            existingCreditLimitMan: input.existing.creditLimitTotalMan,
            incomeMan: input.incomeMan
          },
          rules,
          asOf
        )
      );
      t.merge(credit.trace);
    }
    const creditMan = credit?.value.limitMan ?? 0;
    const equity = Math.max(0, input.equityMan);
    const total = equity + mortgageMan + creditMan;
    const price = Math.max(0, input.mortgage.priceMan);
    const shortfall = Math.max(0, price - total);
    return {
      value: {
        equityMan: equity,
        priceMan: price,
        existing,
        headroom,
        mortgage,
        creditHeadroom,
        credit,
        mortgageMan,
        creditMan,
        totalMan: total,
        shortfallMan: shortfall,
        mortgageMonthlyMan: mortgage?.value.monthlyPaymentMan ?? 0
      },
      formula: `자기자본 ${man2(equity)} + 주담대 ${man2(mortgageMan)} + 신용대출 ${man2(creditMan)} = ${man2(total)}`
    };
  });
}

// src/engine/maxPrice.ts
var MAX_PRICE_SEARCH_UPPER_MAN = 5e5;
var STEP = 100;
var zeroCosts = () => 0;
function searchMaxPrice(input, rules, asOf, costs = zeroCosts) {
  return run(rules, asOf, (t) => {
    const planAt = (v) => unwrap(fundingPlan({ ...input, mortgage: { ...input.mortgage, priceMan: v } }, rules, asOf));
    const feasible = (v) => v + costs(v) <= planAt(v).value.totalMan;
    const equity = Math.max(0, input.equityMan);
    let lo = Math.floor(equity / STEP);
    let hi = Math.floor(MAX_PRICE_SEARCH_UPPER_MAN / STEP);
    let found;
    if (lo >= hi) {
      found = lo * STEP;
    } else if (feasible(hi * STEP)) {
      found = hi * STEP;
    } else {
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (feasible(mid * STEP)) lo = mid;
        else hi = mid;
      }
      found = lo * STEP;
    }
    const price = Math.max(found, equity);
    const plan2 = planAt(price);
    t.merge(plan2.trace);
    const p = plan2.value;
    const m2 = p.mortgage?.value ?? null;
    const annualStress = m2 ? m2.annualStressRaw : 0;
    const headroomRaw = p.headroom.value.headroomRaw;
    const costsMan = costs(price);
    return {
      value: {
        priceMan: price,
        binding: m2 ? m2.binding : null,
        mortgageMan: p.mortgageMan,
        creditMan: p.creditMan,
        totalMan: p.totalMan,
        costsMan,
        mortgageAnnualStressMan: roundMan(annualStress),
        headroomMan: roundMan(headroomRaw),
        withinDsr: annualStress <= headroomRaw + 1e-9,
        plan: plan2
      },
      formula: `V + 부대비용 ≤ 자기자본 + 주담대(V) + 신용대출(V)를 만족하는 가장 큰 V: ${man2(price)}${costsMan ? ` + ${man2(costsMan)}` : ""} ≤ ${man2(equity)} + ${man2(p.mortgageMan)} + ${man2(p.creditMan)} = ${man2(p.totalMan)}`
    };
  });
}
function maxAffordablePrice(input, rules, asOf, costs = zeroCosts) {
  return run(rules, asOf, (t) => {
    const selected = unwrap(searchMaxPrice(input, rules, asOf, costs));
    t.merge(selected.trace);
    const mortgageOnly = input.include.mortgage ? unwrap(
      searchMaxPrice(
        { ...input, include: { mortgage: true, credit: false } },
        rules,
        asOf,
        costs
      )
    ) : null;
    return {
      value: { withSelectedLoans: selected, mortgageOnly },
      formula: selected.trace.formula
    };
  });
}

// src/engine/products.ts
function creditRateForScore(product, band) {
  return product.rate_by_score[band];
}
function latestRate(rates, key) {
  const s = rates.series.find((x) => x.key === key);
  if (!s) return null;
  return { value: s.latest.value, month: s.latest.month, label: s.label, source: rates.source };
}
function formatMonthKo(month) {
  const [y, m2] = month.split("-");
  return `${y}년 ${Number(m2)}월`;
}

// src/engine/types.ts
function isPending(r) {
  return "status" in r && r.status === "rule_not_ready";
}

// src/lib/fundingModel.ts
var n0 = (v) => v === void 0 || v === null ? 0 : Math.max(0, v);
function assumptionOf(rules, key, asOf) {
  const r = getRule(rules, key, asOf);
  if (r) noteRuleUse(r);
  return r && r.unit === "assumption" && r.value !== null ? r.value : null;
}
function traceWith(trace, extra) {
  const add = extra.filter((e) => !trace.rules.some((x) => x.rule_key === e.rule_key && x.version === e.version));
  return add.length ? { ...trace, rules: [...trace.rules, ...add] } : trace;
}
function withRules(r, extra) {
  if (!r || isPending(r) || extra.length === 0) return r;
  return { ...r, trace: traceWith(r.trace, extra) };
}
function engineRateType(p) {
  if (!p) return "variable";
  return p.rate_type === "fixed" ? "fixed" : "variable";
}
function includedLoans(s) {
  if (s.funding.loanChoice !== "use") return { mortgage: false, credit: false };
  const types = s.funding.loanTypes ?? [];
  const both = types.length === 0 || types.includes("unknown");
  return {
    mortgage: both || types.includes("mortgage"),
    credit: both || types.includes("credit")
  };
}
function computeFunding(s, ctx) {
  const { rules, asOf } = ctx;
  const f = s.funding;
  const equityParts = {
    cashMan: n0(f.cashMan),
    disposableMan: n0(f.disposableAssetsMan),
    returningMan: n0(f.returningDepositMan)
  };
  const equityMan = f.totalAssetsMan !== void 0 && f.totalAssetsMan !== null ? f.totalAssetsMan : equityParts.cashMan + equityParts.disposableMan + equityParts.returningMan;
  const include = includedLoans(s);
  const products = ctx.products ?? [];
  const sp = s.selectedProducts;
  const creditProduct = products.find((p) => p.kind === "credit" && p.product_id === sp.credit) ?? null;
  const mortgageProduct = products.find((p) => p.kind === "mortgage" && p.product_id === sp.mortgage) ?? null;
  const mortgageTier = mortgageProduct?.tier ?? sp.mortgageTier ?? 1;
  const creditTier = creditProduct?.tier ?? sp.creditTier ?? 1;
  const mortgageDefault = assumptionOf(rules, "assumption.mortgage.default", asOf);
  const creditDsrCalc = assumptionOf(rules, "assumption.credit.dsr_calc", asOf);
  const latest = ctx.rates ? latestRate(ctx.rates, "loan.mortgage") : null;
  const overridePct = s.assumptions.mortgageRatePct;
  const baseRate = overridePct !== void 0 && overridePct !== null ? { rate: overridePct / 100, source: "override", latest } : latest ? { rate: latest.value / 100, source: "latest", latest } : { rate: mortgageDefault?.rate ?? 0, source: "assumption", latest: null };
  const termOverride = s.assumptions.mortgageTermMonths;
  const termMonths = termOverride !== void 0 && termOverride !== null && termOverride > 0 ? termOverride : mortgageDefault?.term_months ?? 360;
  const termSource = termOverride ? "override" : "assumption";
  const rateType = engineRateType(mortgageProduct);
  const l = s.loanCommon;
  const existingInput = {
    mortgageBalanceMan: n0(l.existingMortgageMan),
    creditLimitTotalMan: n0(l.existingCreditLimitMan),
    otherBalanceMan: n0(l.existingOtherMan),
    monthlyPaymentOverrideMan: l.monthlyOverrideOn ? l.monthlyPaymentMan ?? null : null
  };
  const existingTotalMan = existingInput.mortgageBalanceMan + existingInput.creditLimitTotalMan + existingInput.otherBalanceMan;
  const existing = existingAnnualDebtService(existingInput, rules, asOf);
  const income = l.annualIncomeMan;
  const hasIncome = income !== void 0 && income !== null;
  const existingRaw = isPending(existing) ? null : existing.value.totalRaw;
  const existingRefs = isPending(existing) ? [] : existing.trace.rules;
  const mortgageDefaultRule = getRule(rules, "assumption.mortgage.default", asOf);
  const mortgageRefs = mortgageDefaultRule && (termSource === "assumption" || baseRate.source === "assumption") ? [toTraceRule(mortgageDefaultRule)] : [];
  const headroomAt = (tier) => hasIncome && existingRaw !== null ? withRules(dsrHeadroom({ incomeMan: income, tier, existingAnnualMan: existingRaw }, rules, asOf), existingRefs) : null;
  const headroomTier1 = headroomAt(1);
  const headroomCredit = headroomAt(creditTier);
  const m2 = s.mortgage;
  const priceMan = m2.priceMan === void 0 || m2.priceMan === null ? null : m2.priceMan;
  const ltv = priceMan !== null && m2.region && m2.homes ? ltvPreview({ priceMan, region: m2.region, homes: m2.homes }, rules, asOf) : null;
  const creditAlone = headroomCredit && !isPending(headroomCredit) ? withRules(
    creditLimit(
      {
        productMaxMan: creditProduct ? creditProduct.max_amount_man : null,
        headroomAfterMortgageMan: headroomCredit.value.headroomRaw,
        existingCreditLimitMan: existingInput.creditLimitTotalMan,
        incomeMan: income ?? void 0
      },
      rules,
      asOf
    ),
    existingRefs
  ) : null;
  const planMissing = [];
  const usesLoans = include.mortgage || include.credit;
  if (usesLoans && !hasIncome) planMissing.push("세전 연 소득");
  if (include.mortgage) {
    if (priceMan === null) planMissing.push("주택 시세");
    if (!m2.region) planMissing.push("집이 있는 곳");
    if (!m2.homes) planMissing.push("지금 가진 집");
  }
  const planInput = usesLoans && planMissing.length === 0 ? {
    equityMan,
    incomeMan: income ?? 0,
    existing: existingInput,
    include,
    tier: mortgageTier,
    creditTier,
    mortgage: {
      priceMan: priceMan ?? 0,
      // 주담대를 보지 않으면 쓰이지 않는 자리 채움 값
      region: m2.region ?? "regulated",
      homes: m2.homes ?? "none_or_disposal",
      rateType,
      termMonths,
      baseRate: baseRate.rate
    },
    credit: { productMaxMan: creditProduct ? creditProduct.max_amount_man : null }
  } : null;
  const planRefs = include.mortgage ? mortgageRefs : [];
  const plan2 = planInput ? withRules(fundingPlan(planInput, rules, asOf), planRefs) : null;
  const maxPriceRaw = planInput ? maxAffordablePrice(planInput, rules, asOf) : null;
  const maxPrice = maxPriceRaw && !isPending(maxPriceRaw) && planRefs.length ? {
    value: {
      withSelectedLoans: {
        ...maxPriceRaw.value.withSelectedLoans,
        trace: traceWith(maxPriceRaw.value.withSelectedLoans.trace, planRefs)
      },
      mortgageOnly: maxPriceRaw.value.mortgageOnly ? { ...maxPriceRaw.value.mortgageOnly, trace: traceWith(maxPriceRaw.value.mortgageOnly.trace, planRefs) } : null
    },
    trace: traceWith(maxPriceRaw.trace, planRefs)
  } : maxPriceRaw;
  const tier2Plan = planInput && include.mortgage && mortgageTier === 1 ? withRules(fundingPlan({ ...planInput, tier: 2, creditTier: 1 }, rules, asOf), planRefs) : null;
  const cache2 = /* @__PURE__ */ new Map();
  const mortgageFor = (rt, tier) => {
    const key = `${rt}|${tier}`;
    if (cache2.has(key)) return cache2.get(key);
    let r = null;
    if (priceMan !== null && m2.region && m2.homes && hasIncome && existingRaw !== null) {
      const h = dsrHeadroom(
        { incomeMan: income, tier, existingAnnualMan: existingRaw },
        rules,
        asOf
      );
      r = isPending(h) ? h : mortgageLimit(
        {
          priceMan,
          region: m2.region,
          homes: m2.homes,
          tier,
          rateType: rt,
          termMonths,
          baseRate: baseRate.rate,
          headroomMan: h.value.headroomRaw
        },
        rules,
        asOf
      );
    }
    r = withRules(r, [...existingRefs, ...mortgageRefs]);
    cache2.set(key, r);
    return r;
  };
  return {
    equityMan,
    equityParts,
    loanChoice: f.loanChoice,
    include,
    mortgageTier,
    creditTier,
    creditProduct,
    mortgageProduct,
    baseRate,
    termMonths,
    termSource,
    mortgageDefault,
    creditDsrCalc,
    rateType,
    priceMan,
    existingInput,
    existingTotalMan,
    existing,
    headroomTier1,
    headroomCredit,
    ltv,
    creditAlone,
    planInput,
    planMissing,
    plan: plan2,
    maxPrice,
    tier2Plan,
    mortgageFor
  };
}

// src/engine/funding.ts
var ACQ_EXCLUDED = {
  key: "acq_cost",
  label: "취득 부대비용(규칙 확인 전)",
  reason: "취득세·매수 중개보수 규칙 값이 확인 전이라 0으로 계산"
};
var LOAN_WARN = {
  code: "loan_rule_unverified",
  message: "전세·월세를 놓은 상태의 대출 조건(loan.with_tenant_deposit)은 확인하지 못했어요. 직접 넣은 추가 대출을 그대로 더했어요",
  source: "loan.with_tenant_deposit"
};
function prep(x) {
  const excluded = [];
  const warnings = [];
  const rate = x.acqCostRate === null ? 0 : Math.max(0, x.acqCostRate);
  if (x.acqCostRate === null) excluded.push(ACQ_EXCLUDED);
  const extra = Math.max(0, x.extraLoanMan);
  if (extra > 0) warnings.push(LOAN_WARN);
  return { rate, extra, excluded, warnings };
}
var tr = (formula, warnings, excluded) => ({
  formula,
  rules: [],
  assumptions: excluded.map((e) => ({ key: e.key, label: e.label, value: e.reason })),
  warnings
});
function fundsNeeded(x) {
  const { rate, extra, excluded, warnings } = prep(x);
  const price = Math.max(0, x.price);
  const deposit = Math.max(0, x.depositReceived);
  const acq = price * rate;
  const raw = price + acq - deposit - extra;
  if (raw < 0)
    warnings.push({
      code: "deposit_exceeds_price",
      message: `받을 보증금${extra > 0 ? "과 추가 대출" : ""}이 매입가와 취득비용보다 커서 필요한 내 돈을 0으로 두었어요`
    });
  const value = Math.max(0, raw);
  return {
    value: {
      fundsNeeded: value,
      breakdown: { price, acqCost: acq, deposit, extraLoan: extra },
      excluded,
      warnings
    },
    trace: tr(
      `매입가 ${man2(price)} + 취득비용 ${rate === 0 && x.acqCostRate === null ? "반영 안 됨" : man2(acq)} − 받을 보증금 ${man2(deposit)}${extra > 0 ? ` − 추가 대출 ${man2(extra)}` : ""} = ${man2(value)}`,
      warnings,
      excluded
    )
  };
}
function depositForRow(row, mode, userDeposit, targetAreaM2) {
  if (mode === "live") return { deposit: 0, deposit_basis: "none" };
  if (mode === "jeonse") {
    const v = targetAreaM2 !== void 0 && targetAreaM2 !== null && row ? adjustedJeonse(fullJeonse(row), targetAreaM2).value_man : row?.jeonse_median_man ?? null;
    return v === null ? { deposit: null, deposit_basis: "none" } : { deposit: v, deposit_basis: "row_jeonse" };
  }
  if (userDeposit !== void 0 && userDeposit !== null)
    return { deposit: userDeposit, deposit_basis: "user_input" };
  const w = row?.wolse_deposit_median_man ?? null;
  return w === null ? { deposit: null, deposit_basis: "none" } : { deposit: w, deposit_basis: "row_wolse" };
}
var fullJeonse = (row) => ({
  jeonse_median_man: row.jeonse_median_man,
  jeonse_area_median_m2: row.jeonse_area_median_m2 ?? null,
  jeonse_p25_man: row.jeonse_p25_man ?? null,
  jeonse_p75_man: row.jeonse_p75_man ?? null,
  jeonse_per_m2_median: row.jeonse_per_m2_median ?? null,
  jeonse_per_m2_p25: row.jeonse_per_m2_p25 ?? null,
  jeonse_per_m2_p75: row.jeonse_per_m2_p75 ?? null
});
function depositRangeForRow(row, mode, userDeposit, targetAreaM2) {
  if (mode === "jeonse") {
    const r = row ? adjustedJeonseRange(fullJeonse(row), targetAreaM2) : null;
    return r ? { low: r.low, mid: r.mid, high: r.high } : null;
  }
  const d = depositForRow(row, mode, userDeposit, targetAreaM2).deposit;
  return d === null ? null : { low: d, mid: d, high: d };
}
function fundsNeededRange(price, deposit, acqCostRate) {
  const f = (p, d) => fundsNeeded({ price: p, acqCostRate, depositReceived: d, extraLoanMan: 0 }).value.fundsNeeded;
  return {
    low: f(price.low, deposit.high),
    mid: f(price.mid, deposit.mid),
    high: f(price.high, deposit.low)
  };
}
function acqCostRateFromRules(rules, asOf) {
  let sum = 0;
  for (const k of ["tax.acquisition.rate", "cost.purchase_brokerage.rate"]) {
    const r = getRule(rules, k, asOf);
    if (r) noteRuleUse(r);
    if (!r || r.unit !== "ratio" || r.value === null) return null;
    sum += r.value.ratio;
  }
  return sum;
}

// src/data/gosi.ts
import { z as z3 } from "zod";

// src/data/gangnam.ts
import { z as z2 } from "zod";
var DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
var DateStr = z2.string().regex(DATE_RE, { error: "날짜 형식이 YYYY-MM-DD가 아닙니다" });
var MonthStr = z2.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: "월 형식이 YYYY-MM이 아닙니다" });
var GangnamSourceSchema = z2.strictObject({
  title: z2.string().min(1),
  url: z2.url(),
  fetched_at: z2.string().min(1)
});
var Header = {
  generated_at: z2.string().min(1),
  sources: z2.array(GangnamSourceSchema).min(1, { error: "출처가 비어 있습니다" })
};
var Period = z2.strictObject({ from: MonthStr, to: MonthStr });
var AreaBandSchema = z2.enum(AREA_BANDS);
var BjdCodeSchema = z2.string().regex(/^\d{10}$/, { error: "법정동 코드는 10자리입니다" });
var PnuSchema = z2.string().regex(/^\d{19}$/, { error: "PNU는 19자리입니다" });
var MatchMethodSchema = z2.enum(["pnu_name", "pnu_only", "pnu_buildyear", "bjd_name"]);
var Lat = z2.number().min(-90).max(90).nullable();
var Lon = z2.number().min(-180).max(180).nullable();
var CoordSourceSchema = z2.literal("gis_building").nullable();
var coordConsistent = (v) => v.lat === null === (v.lon === null) && v.lat === null === (v.coord_source === null);
var COORD_MSG = { error: "좌표(lat·lon)와 coord_source는 함께 있거나 함께 없어야 합니다" };
var CoordMetaSchema = z2.strictObject({
  source: z2.literal("gis_building"),
  title: z2.string().min(1),
  url: z2.url(),
  /** 원본 파일 기준일 */
  base_date: DateStr,
  method: z2.string().min(1)
});
var Man = z2.number().positive({ error: "금액은 0보다 커야 합니다" });
var Area = z2.number().min(10, { error: "면적이 10㎡보다 작습니다" }).max(400, { error: "면적이 400㎡보다 큽니다" });
var Floor = z2.number().int().min(-5, { error: "층이 -5보다 낮습니다" }).max(80, { error: "층이 80보다 높습니다" });
var ComplexSourceSchema = z2.enum(["kapt", "rtms_only"]);
var ComplexSchema = z2.strictObject({
  /** K-apt 단지는 kapt:{코드}, K-apt에 없는 실거래 단지는 aptseq:{aptSeq} */
  complex_id: z2.string().regex(/^(kapt:|aptseq:)/),
  /** kapt = K-apt 단지 목록, rtms_only = 실거래에만 있는 단지(세대수·사용승인일 없음) */
  source: ComplexSourceSchema,
  name: z2.string().min(1),
  kapt_code: z2.string().min(1).nullable(),
  /** K-apt 단지 분류 원문(아파트·주상복합). rtms_only는 null */
  kapt_type: z2.string().nullable(),
  bjd_code: BjdCodeSchema,
  dong_name: z2.string().min(1),
  road_address: z2.string(),
  jibun_address: z2.string(),
  pnu: PnuSchema.nullable(),
  households: z2.number().int().nonnegative().nullable(),
  buildings: z2.number().int().nonnegative().nullable(),
  /** K-apt 최고층(kaptTopFloor, P6.1 층 보정). rtms_only·값 없음은 null */
  top_floor: z2.number().int().positive().nullable().optional(),
  approved_on: DateStr.nullable(),
  build_year: z2.number().int().nullable(),
  lat: Lat,
  lon: Lon,
  coord_source: CoordSourceSchema,
  trade_count_36m: z2.number().int().nonnegative(),
  area_bands: z2.array(AreaBandSchema),
  /** 실거래 aptSeq와 묶인 방법(거래가 없거나 rtms_only면 빈 배열) */
  match_methods: z2.array(MatchMethodSchema),
  apt_seqs: z2.array(z2.string())
}).refine(coordConsistent, COORD_MSG).refine((c) => c.source === "kapt" === (c.kapt_code !== null), {
  error: "K-apt 단지만 kapt_code가 있습니다"
});
var ComplexesFileSchema = z2.strictObject({
  ...Header,
  basis: z2.literal("exclusive_area"),
  period: Period,
  coord: CoordMetaSchema.nullable(),
  complexes: z2.array(ComplexSchema)
});
var OfficetelSchema = z2.strictObject({
  building_id: z2.string().regex(/^offi:\d{19}(:.+)?$/),
  name: z2.string().min(1),
  /** 실거래에 나온 이름 변형 */
  name_variants: z2.array(z2.string()),
  bjd_code: BjdCodeSchema,
  dong_name: z2.string().min(1),
  jibun_address: z2.string().min(1),
  pnu: PnuSchema,
  build_year: z2.number().int().nullable(),
  lat: Lat,
  lon: Lon,
  coord_source: CoordSourceSchema,
  trade_count_36m: z2.number().int().nonnegative(),
  area_bands: z2.array(AreaBandSchema)
}).refine(coordConsistent, COORD_MSG);
var OfficetelsFileSchema = z2.strictObject({
  ...Header,
  basis: z2.literal("exclusive_area"),
  period: Period,
  coord: CoordMetaSchema.nullable(),
  buildings: z2.array(OfficetelSchema)
});
var SaleRowSchema = z2.strictObject({
  contract_date: DateStr,
  area_m2: Area,
  floor: Floor,
  price_man: Man,
  /** 중개거래·직거래 원문 */
  deal_type: z2.string()
});
var SaleGroupSchema = z2.strictObject({
  id: z2.string().min(1),
  band: AreaBandSchema,
  /** 12개월 전체 건수(목록은 최대 30건) */
  count_12m: z2.number().int().nonnegative(),
  trades: z2.array(SaleRowSchema).max(30)
});
var SalesFileSchema = z2.strictObject({
  ...Header,
  basis: z2.literal("exclusive_area"),
  property_type: z2.enum(["apt", "officetel"]),
  trade_kind: z2.literal("sale"),
  period: Period,
  /** 해제 거래는 빼고 건수만 남긴다 */
  cancelled_excluded_12m: z2.number().int().nonnegative(),
  groups: z2.array(SaleGroupSchema)
});
var RentGroupSchema = z2.strictObject({
  id: z2.string().min(1),
  band: AreaBandSchema,
  jeonse: z2.strictObject({
    count: z2.number().int().positive(),
    deposit_median: Man,
    deposit_p25: Man,
    deposit_p75: Man
  }).nullable(),
  monthly: z2.strictObject({
    count: z2.number().int().positive(),
    deposit_median: z2.number().nonnegative(),
    rent_median: Man
  }).nullable()
});
var RentsFileSchema = z2.strictObject({
  ...Header,
  basis: z2.literal("exclusive_area"),
  property_type: z2.enum(["apt", "officetel"]),
  period: Period,
  groups: z2.array(RentGroupSchema)
});
var PresaleTradeKindSchema = z2.enum(["presale_right", "occupancy_right"]);
var PresaleComplexSchema = z2.strictObject({
  /** K-apt에 연결되면 kapt:{코드}, 아니면 presale:{bjd_code}:{정규화 이름} */
  id: z2.string().regex(/^(kapt:|presale:\d{10}:)/),
  name: z2.string().min(1),
  linked: z2.boolean(),
  bjd_code: BjdCodeSchema,
  dong_name: z2.string().min(1),
  trade_count_36m: z2.number().int().nonnegative()
});
var PresaleRowSchema = z2.strictObject({
  contract_date: DateStr,
  area_m2: Area,
  floor: Floor,
  price_man: Man,
  trade_kind: PresaleTradeKindSchema
});
var PresaleFileSchema = z2.strictObject({
  ...Header,
  basis: z2.literal("exclusive_area"),
  period: Period,
  cancelled_excluded_12m: z2.number().int().nonnegative(),
  complexes: z2.array(PresaleComplexSchema),
  groups: z2.array(
    z2.strictObject({
      id: z2.string().min(1),
      band: AreaBandSchema,
      count_12m: z2.number().int().nonnegative(),
      trades: z2.array(PresaleRowSchema).max(30)
    })
  )
});
var MonthCount = z2.strictObject({
  month: MonthStr,
  count: z2.number().int().nonnegative(),
  cancelled: z2.number().int().nonnegative()
});
var GangnamStatsSchema = z2.strictObject({
  ...Header,
  period_36m: Period,
  monthly: z2.record(z2.string(), z2.array(MonthCount)),
  complexes: z2.strictObject({
    kapt_total: z2.number().int(),
    /** K-apt 분류별 단지 수(원문) */
    kapt_by_type: z2.record(z2.string(), z2.number().int()),
    /** complexes.json에 넣은 K-apt 분류 */
    included_kapt_types: z2.array(z2.string()),
    /** 넣지 않은 K-apt 단지(분류가 아파트·주상복합이 아님) */
    excluded: z2.array(
      z2.strictObject({ kapt_code: z2.string(), name: z2.string(), kapt_type: z2.string() })
    ),
    apt_seq_total: z2.number().int(),
    apt_seq_matched: z2.number().int(),
    published: z2.number().int(),
    published_by_source: z2.record(z2.string(), z2.number().int()),
    trade_weighted_rate: z2.number().min(0).max(1),
    /** 실거래 단지(aptSeq) 중 K-apt와 연결된 비율 */
    complex_rate: z2.number().min(0).max(1),
    /** K-apt 단지 중 실거래와 연결된 비율 */
    kapt_rate: z2.number().min(0).max(1),
    by_method: z2.record(z2.string(), z2.number().int()),
    /** P5.1 규칙(브랜드 표기·pnu_buildyear 없음)으로 계산한 값 */
    baseline: z2.strictObject({
      trade_weighted_rate: z2.number().min(0).max(1),
      complex_rate: z2.number().min(0).max(1),
      kapt_rate: z2.number().min(0).max(1),
      by_method: z2.record(z2.string(), z2.number().int())
    }),
    newly_linked: z2.array(
      z2.strictObject({
        apt_seq: z2.string(),
        trade_name: z2.string(),
        kapt_code: z2.string(),
        kapt_name: z2.string(),
        match_method: z2.string(),
        trade_count: z2.number().int()
      })
    ),
    unmatched_top: z2.array(
      z2.strictObject({
        apt_seq: z2.string(),
        apt_name: z2.string(),
        bjd_code: z2.string(),
        jibun: z2.string(),
        trade_count: z2.number().int(),
        candidates: z2.array(z2.string())
      })
    )
  }),
  coords: z2.strictObject({
    source: z2.literal("gis_building"),
    base_date: DateStr.nullable(),
    complexes_ok: z2.number().int(),
    complexes_total: z2.number().int(),
    officetels_ok: z2.number().int(),
    officetels_total: z2.number().int(),
    suspects: z2.array(
      z2.strictObject({
        id: z2.string(),
        name: z2.string(),
        address: z2.string(),
        lat: z2.number().nullable(),
        lon: z2.number().nullable(),
        reason: z2.string()
      })
    )
  }),
  officetels: z2.strictObject({ buildings: z2.number().int() }),
  presale: z2.strictObject({
    complexes: z2.number().int(),
    linked: z2.number().int(),
    unlinked: z2.number().int(),
    trade_kind_field: z2.boolean()
  }),
  official_prices: z2.strictObject({
    status: z2.enum(["collected", "not_collected", "layout_unconfirmed"]),
    method: z2.string(),
    units: z2.number().int(),
    complexes_with_price: z2.number().int(),
    note: z2.string()
  }),
  sanity_warnings: z2.array(z2.string())
});

// src/data/gosi.ts
var DateStr2 = z3.string().regex(/^\d{4}-\d{2}-\d{2}$/);
var ScopeTypeSchema = z3.enum(["SIDO", "SGG", "SAENGHWAL", "BJD", "PARCEL"]);
var ScopeBasisSchema = z3.enum([
  "sgg_all",
  "saenghwal",
  "bjd",
  "parcel_prefix",
  "city_wide"
]);
var LinkBasisSchema = z3.enum(["parcel_table", "map_reading", "representative_only"]);
var GosiDocumentSchema = z3.strictObject({
  /** 프로토타입 문서 D<n>, P36 고시 등록함 문서 DI-<등록함 id> */
  doc_id: z3.string().regex(/^D\d+$|^DI-[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z3.string().min(1),
  short_title: z3.string().nullable(),
  doc_kind: z3.string().nullable(),
  issuer: z3.string().nullable(),
  gosi_no: z3.string().nullable(),
  published_at: DateStr2.nullable(),
  /** 문서를 받은 곳 이름(강남구 구보 등) */
  source_name: z3.string().nullable(),
  /** 원문 링크. 프로토타입에 없으면 null */
  source_url: z3.string().url().nullable(),
  extracted_at: z3.string(),
  /** P36 D-3 고시 등록함(data-src/manual/gosi-inbox.yaml)에서 온 문서. 프로토타입 문서에는 없다 */
  origin: z3.literal("inbox").optional(),
  /** P36 D-3 연결된 미래 사업 id(data-src/future/<id>.yaml). 화면에서 쓰는 것은 P37 */
  project_ids: z3.array(z3.string()).optional()
});
var GosiItemSchema = z3.strictObject({
  item_key: z3.string().min(1),
  doc_id: z3.string(),
  item_type: z3.string(),
  /** 원문 제목(고유 원문, 금지어 검사 제외) */
  title: z3.string().min(1),
  /** 프로토타입이 쓴 요약. 쓰면 안 되는 말이 있으면 null */
  summary: z3.string().nullable(),
  tier: z3.enum(["applies", "background"]),
  /** a 효력 고시 / b 수치 기준 / c 구·권역 방향 (background는 null) */
  tier_class: z3.enum(["a", "b", "c"]).nullable(),
  effective_from: DateStr2.nullable(),
  effective_to: DateStr2.nullable(),
  target_note: z3.string().nullable(),
  pdf_page: z3.number().int().positive(),
  /** 원문 근거 문장(그대로) */
  evidence: z3.string().min(1),
  scope_type: ScopeTypeSchema,
  scope_ref: z3.array(z3.string()),
  scope_note: z3.string().nullable(),
  scope_basis: ScopeBasisSchema,
  /** 펼친 법정동(city_wide면 빈 배열) */
  bjd_codes: z3.array(BjdCodeSchema),
  /** P9 A-3 사람 검수로 올린 항목이면 그 기록. 프로토타입 검증만 거친 항목은 null */
  review: z3.strictObject({
    state: z3.literal("manual_accepted"),
    checked_on: DateStr2,
    note: z3.string(),
    fixed: z3.boolean()
  }).nullable()
});
var GosiDeadlineSchema = z3.strictObject({
  kind: z3.string(),
  title: z3.string(),
  starts_on: DateStr2.nullable(),
  due_on: DateStr2,
  how_to_submit: z3.string().nullable(),
  places: z3.array(z3.string()),
  evidence: z3.string().nullable(),
  pdf_page: z3.number().int().nullable()
});
var GosiProjectSchema = z3.strictObject({
  project_key: z3.string().min(1),
  name: z3.string().min(1),
  aliases: z3.array(z3.string()),
  project_type: z3.string(),
  track: z3.string(),
  bjd_code: BjdCodeSchema,
  sub_stage_code: z3.string(),
  /** 단계 이름표(stage_templates). 없으면 null(화면은 코드만) */
  stage_label: z3.string().nullable(),
  /** 단계 근거 문서 날짜 */
  stage_as_of: DateStr2,
  sub_status: z3.string().nullable(),
  stage_note: z3.string().nullable(),
  area_m2: z3.number().positive().nullable(),
  location_text: z3.string().nullable(),
  land_use: z3.string().nullable(),
  deadlines: z3.array(GosiDeadlineSchema),
  related_history: z3.array(
    z3.strictObject({
      label: z3.string(),
      date: DateStr2.nullable(),
      gosi_no: z3.string().nullable(),
      evidence: z3.string().nullable(),
      pdf_page: z3.number().int().nullable()
    })
  ),
  /** 고시에 적힌 수치(근거 확인된 것만) */
  facts: z3.array(
    z3.strictObject({
      label: z3.string(),
      value: z3.union([z3.string(), z3.number()]).nullable(),
      unit: z3.string().nullable(),
      evidence: z3.string(),
      pdf_page: z3.number().int().nullable()
    })
  ),
  /** 단계 근거 문서 */
  doc_id: z3.string()
});
var PendingReviewSchema = z3.strictObject({
  /** item_key(applicability_rules) */
  key: z3.string().min(1),
  /** 프로토타입 항목 유형(policy·plan·notice·stat) */
  item_type: z3.string(),
  /** 검수 목록 유형(review_queue.item_type: vision_item·scope_uncertain 등). 없으면 null */
  review_kind: z3.string().nullable(),
  /** 원문 제목(그대로) */
  title: z3.string().min(1),
  /** 검수가 필요한 사유(프로토타입 review_queue.reason) */
  reason: z3.string(),
  /** 원문 근거 문장(그대로) */
  evidence: z3.string().min(1),
  doc_id: z3.string(),
  doc_title: z3.string().nullable(),
  gosi_no: z3.string().nullable(),
  published_at: DateStr2.nullable(),
  pdf_page: z3.number().int().positive(),
  /** 프로토타입 쪽 이미지 경로 문자열(예: /pages/D2/p012.jpg). 이미지는 가져오지 않는다 */
  page_path: z3.string().nullable(),
  /** 프로토타입 review_queue.proposed(현재 값·고칠 수 있는 칸). 없으면 null */
  proposed: z3.record(z3.string(), z3.unknown()).nullable(),
  tier: z3.enum(["applies", "background"]),
  scope_type: ScopeTypeSchema,
  scope_ref: z3.array(z3.string())
});
var ComplexLinkSchema = z3.strictObject({
  complex_id: z3.string().min(1),
  project_key: z3.string().min(1),
  link_basis: LinkBasisSchema,
  pnu: PnuSchema,
  /** P9 A-8 프로토타입 필지 검수(project_parcels.verified). 대표 지번만이면 false */
  verified: z3.boolean()
});
var GosiCoverageSchema = z3.strictObject({
  documents: z3.number().int().nonnegative(),
  items_applies: z3.number().int().nonnegative(),
  dongs_with_items: z3.number().int().nonnegative(),
  dongs_total: z3.number().int().nonnegative(),
  projects: z3.number().int().nonnegative(),
  pending_review: z3.number().int().nonnegative()
});
var GosiFileSchema = z3.strictObject({
  generated_at: z3.string().min(1),
  /** 가져온 날짜(서울). 기한 상태는 이 날짜가 아니라 화면을 보는 날짜로 계산한다(deadlineState) */
  built_on: DateStr2,
  source: z3.strictObject({
    repo: z3.string(),
    commit: z3.string().nullable(),
    extracted_at: z3.strictObject({ from: z3.string(), to: z3.string() }),
    db_build_at: z3.string().nullable(),
    /** 단계 이름표를 찾은 곳(없으면 null) */
    stage_labels_from: z3.string().nullable()
  }),
  documents: z3.array(GosiDocumentSchema),
  items: z3.array(GosiItemSchema),
  projects: z3.array(GosiProjectSchema),
  by_bjd: z3.record(
    BjdCodeSchema,
    z3.strictObject({ item_keys: z3.array(z3.string()), project_keys: z3.array(z3.string()) })
  ),
  city_wide: z3.array(z3.string()),
  complex_links: z3.array(ComplexLinkSchema),
  /** P9 A-3 검수 대기(items[]에 넣지 않음) */
  pending_review: z3.array(PendingReviewSchema),
  /** P10 A-6 (없으면 화면이 gosiCoverage로 계산) */
  coverage: GosiCoverageSchema.optional(),
  excluded: z3.strictObject({
    evidence_fail: z3.number().int().nonnegative(),
    /** 검수 대기로 남은 항목 수(= pending_review 길이) */
    needs_review: z3.number().int().nonnegative(),
    background_unranked: z3.number().int().nonnegative(),
    /** gosi-review.yaml에서 reject한 항목 */
    manual_rejected: z3.number().int().nonnegative()
  }),
  /** 검수 양식 반영 결과 */
  review: z3.strictObject({
    /** 양식 파일 경로(없으면 null) */
    file: z3.string().nullable(),
    accepted: z3.number().int().nonnegative(),
    rejected: z3.number().int().nonnegative(),
    skipped: z3.number().int().nonnegative()
  })
});

// src/engine/opportunity.ts
function stockRuleKeys(series) {
  return [
    series === "kospi" ? "tax.stock.domestic_capital_gains" : "tax.stock.overseas_capital_gains",
    "tax.stock.dividend",
    "cost.stock.trading"
  ];
}
function breakEvenRent(x) {
  const raw = (x.W0 - x.price * (1 - x.s) + x.bal + x.D) / (12 * x.annuity);
  return { value: Math.max(0, raw), raw, clamped: raw < 0 };
}
function requiredGrowth(Pstar, price, years) {
  if (!(Pstar > 0) || !(price > 0)) return null;
  return Math.pow(Pstar / price, 1 / years) - 1;
}
var SENSITIVITY_YEARS = [3, 5, 10];
var SENSITIVITY_DELTAS = [-0.01, 0, 0.01];
function loanCashflows(loans, years) {
  const months = years * 12;
  const pay = Array.from({ length: years }, () => 0);
  let balance = 0;
  for (const l of loans) {
    if (!(l.principalMan > 0)) continue;
    const s = repaymentSchedule(l.repay, l.principalMan, l.annualRate, l.termMonths, months);
    s.forEach((m2, k) => pay[Math.floor(k / 12)] += m2.payment);
    balance += s[months - 1]?.balance ?? 0;
  }
  return { pay, balance };
}
function core(x, equity, i, years, rentMonthly) {
  const { pay, balance } = loanCashflows(x.loans, years);
  const tax = x.holdingTaxAnnualMan ?? 0;
  const other = x.otherCostAnnualMan ?? 0;
  const D = x.use === "live" ? 0 : x.depositReceivedMan;
  let B = equity - D;
  let W0 = equity - D;
  let annuity = 0;
  const yearly = [];
  for (let t = 1; t <= years; t++) {
    const rent = 12 * rentMonthly;
    const c = pay[t - 1] + tax + other - rent;
    B = B * (1 + i) + c;
    W0 = W0 * (1 + i) + pay[t - 1] + tax + other;
    annuity = annuity * (1 + i) + 1;
    yearly.push({ t, pay: pay[t - 1], tax, other, rent, c_t: c, deposit_path_balance: B });
  }
  return { W: B, W0, annuity, bal: balance, yearly };
}
var pp = (r) => `${(Math.round(r * 1e4) / 100).toFixed(2)}%`;
function readRatioOrExclude(t, key, excluded, reason) {
  const { rule, value } = t.ratioOrNull(key);
  if (value === null) {
    excluded.push({ key, label: rule.label, reason });
    return 0;
  }
  return value;
}
function opportunityCost(x, rules, asOf) {
  return run(rules, asOf, (t) => {
    const bm = x.benchmark ?? {
      kind: "deposit",
      source: "manual",
      ratePre: x.depositRatePre
    };
    const isIndex = bm.kind === "index";
    const taxRate = isIndex ? 0 : t.ratio("tax.interest_income.rate");
    const excluded = [];
    const acqRate = readRatioOrExclude(t, "tax.acquisition.rate", excluded, "규칙 확인 전이라 0으로 계산") + readRatioOrExclude(t, "cost.purchase_brokerage.rate", excluded, "규칙 확인 전이라 0으로 계산");
    const s = readRatioOrExclude(
      t,
      "cost.sale_brokerage.rate",
      excluded,
      "규칙 확인 전이라 매도 비용 0으로 계산"
    );
    const cg = t.rule("tax.capital_gains");
    excluded.push({
      key: cg.rule_key,
      label: cg.label,
      reason: cg.note || "이번 범위에서 계산하지 않음"
    });
    if (x.holdingTaxAnnualMan === null) {
      const h = t.rule("tax.holding");
      excluded.push({ key: h.rule_key, label: h.label, reason: "입력하지 않아 반영 안 함" });
    }
    if (x.otherCostAnnualMan === null)
      excluded.push({
        key: "input.other_cost",
        label: "기타 연 비용",
        reason: "입력하지 않아 반영 안 함"
      });
    const price = Math.max(0, x.priceMan);
    const acq = price * acqRate;
    const loanTotal = x.loans.reduce((a, l) => a + Math.max(0, l.principalMan), 0);
    const equity = price + acq - loanTotal;
    const years = Math.max(1, Math.round(x.years));
    const ratePre = bm.kind === "index" ? bm.rate : Math.max(0, bm.ratePre);
    const i = bm.kind === "index" ? bm.rate : ratePre * (1 - taxRate);
    if (bm.kind === "index") {
      for (const k of stockRuleKeys(bm.series)) {
        const r = t.rule(k);
        excluded.push({
          key: k,
          label: r.label,
          reason: `주식 세금·수수료(반영 안 됨) — ${r.note || "확인 전"}`
        });
      }
      if (bm.rate < 0)
        t.warn(
          "benchmark_negative",
          `비교 기준 연평균 상승률이 음수(${pp(bm.rate)})라 그대로 계산했어요. 필요 연 상승률이 음수일 수 있어요`
        );
    }
    const D = x.use === "live" ? 0 : Math.max(0, x.depositReceivedMan);
    const Ruser = x.use === "wolse" ? Math.max(0, x.rentMonthlyMan ?? 0) : 0;
    if (D > equity)
      t.warn(
        "equity_negative",
        `받는 보증금(${man2(D)})이 자기자본(${man2(equity)})보다 커서 예금 경로 시작 금액이 음수예요`
      );
    for (const l of x.loans)
      if (l.principalMan > 0 && l.termMonths < years * 12)
        t.warn(
          "loan_term_shorter_than_N",
          `${l.label} 만기(${l.termMonths}개월)가 보유기간보다 짧아 중간에 다 갚는 것으로 계산했어요`
        );
    if (x.use === "wolse" && x.rentMonthlyMan === null)
      t.assume("rent", "월세", "입력하지 않아 0원으로 계산(손익분기 월세만 봄)");
    const c = core({ ...x, depositReceivedMan: D }, equity, i, years, Ruser);
    const W = c.W;
    const Pstar = (W + c.bal + D) / (1 - s);
    const g = requiredGrowth(Pstar, price, years);
    if (g === null)
      t.warn(
        "break_even_nonpositive",
        "손익분기 매도가가 0원 이하라 필요 상승률을 계산하지 않았어요(받는 보증금이 매입가에 비해 커요)"
      );
    let Rstar = null;
    let clamped = false;
    if (x.use === "wolse") {
      const be = breakEvenRent({ W0: c.W0, annuity: c.annuity, price, s, bal: c.bal, D });
      Rstar = be.value;
      clamped = be.clamped;
    }
    const sensitivity = [];
    const cell = (rPre, rAfter, N, periodYears) => {
      const cc = core({ ...x, depositReceivedMan: D }, equity, rAfter, N, Ruser);
      const P = (cc.W + cc.bal + D) / (1 - s);
      sensitivity.push({
        ratePre: rPre,
        years: N,
        g: requiredGrowth(P, price, N),
        ...periodYears ? { periodYears } : {}
      });
    };
    if (bm.kind === "index") {
      const rows = x.indexSensitivity?.length ? x.indexSensitivity : [{ years: bm.years, rate: bm.rate }];
      for (const r of rows) for (const N of SENSITIVITY_YEARS) cell(r.rate, r.rate, N, r.years);
    } else {
      for (const d of SENSITIVITY_DELTAS) {
        const rp = Math.max(0, ratePre + d);
        for (const N of SENSITIVITY_YEARS) cell(rp, rp * (1 - taxRate), N);
      }
    }
    t.assume("years", "보유기간", `${years}년`);
    if (bm.kind === "index")
      t.assume(
        "benchmark",
        "비교 기준(주가지수 과거 연평균)",
        `${INDEX_SERIES_NAME[bm.series]} ${bm.years}년 연평균 ${pp(bm.rate)}${bm.mdd !== null ? ` · 같은 기간 최대 하락 ${pp(bm.mdd)}` : ""} — 과거 기록이며 앞으로의 수익을 뜻하지 않음, 세금·수수료 반영 안 함`
      );
    else t.assume("deposit_rate", "예금 금리(세전 → 세후)", `${pp(ratePre)} → ${pp(i)}`);
    t.assume(
      "equity",
      "자기자본",
      `${man2(price)} + 취득 부대비용 ${man2(acq)} − 대출 ${man2(loanTotal)} = ${man2(equity)}`
    );
    const short = Math.min(Math.max(0, x.shortfallMan ?? 0), Math.max(0, equity));
    t.assume("equity_own", "자기자본 중 보유 자산", man2(equity - short));
    if (short > 0) t.assume("equity_shortfall", "자기자본 중 따로 마련(S09 부족액)", man2(short));
    if (D > 0) {
      t.assume("deposit_received", "받는 보증금", man2(D));
      t.assume(
        "equity_net_of_deposit",
        "받은 보증금 차감 → 필요한 내 돈(예금 경로 시작 금액)",
        `${man2(equity)} − ${man2(D)} = ${man2(equity - D)}`
      );
    }
    t.assume("timing", "현금 흐름 시점", "대출 상환·보유세·임대수입은 연말에 생긴다고 봄");
    return {
      value: {
        benchmark: bm,
        i_pre: ratePre,
        i_after: i,
        equity,
        acq_cost: acq,
        loan_total: loanTotal,
        sell_cost_rate: s,
        W,
        bal_N: c.bal,
        P_N_star: Pstar,
        g,
        g_total: g === null ? null : Pstar / price - 1,
        R_star: Rstar,
        r_star_clamped: clamped,
        yearly: c.yearly,
        sensitivity,
        excluded
      },
      formula: `(예금 경로 ${man2(W)} + ${years}년 뒤 대출 잔액 ${man2(c.bal)}${D > 0 ? ` + 보증금 ${man2(D)}` : ""}) ÷ (1 − ${pct(s)}) = ${man2(Pstar)} → ${g === null ? "0 이하라 상승률 계산 안 함" : `(${man2(Pstar)} ÷ ${man2(price)})^(1/${years}) − 1 = ${pp(g)}`}`
    };
  });
}
var INDEX_SERIES_NAME = {
  kospi: "KOSPI",
  sp500_krw: "S&P500(원화 환산)",
  sp500_usd: "S&P500(달러 기준)"
};

// src/engine/education.ts
var ACADEMY_EXCLUDABLE_FIELDS = ["독서실", "직업기술"];
function academyCount(e, exclude = false) {
  const a = e.academies;
  if (!exclude || a.basis === "dong_count" || !a.r1000_fields) return a.r1000;
  let n = a.r1000;
  for (const f of ACADEMY_EXCLUDABLE_FIELDS) n -= a.r1000_fields[f] ?? 0;
  return Math.max(0, n);
}
function educationDataOf(f) {
  const s = f.sources;
  const available = /* @__PURE__ */ new Set();
  if (s.schools.status === "ok") {
    available.add("elementary");
    available.add("elementary_walk");
    available.add("middle_walk");
  }
  if (s.academies.status === "ok") available.add("academy");
  if (s.libraries.status === "ok") available.add("library");
  if (s.daycare.status === "ok" && s.kindergarten.status === "ok") available.add("childcare");
  return {
    byId: new Map(f.complexes.map((c) => [c.id, c])),
    dongAcademies: new Map(f.dong_education.map((d) => [d.bjd_code, d.academies])),
    available
  };
}
function judgeEduItem(e, p, data) {
  if (!e) return "unknown";
  if (data && !data.available.has(p.key)) return "unknown";
  const le = (d) => d === null || d === void 0 ? "fail" : d <= p.threshold ? "pass" : "fail";
  switch (p.key) {
    case "elementary": {
      if (e.elem.zone_basis === "school_zone" && e.elem.zone) return le(e.elem.zone.dist_m);
      return le(e.elem.nearest?.dist_m);
    }
    case "elementary_walk":
      return le(e.elem.nearest?.dist_m);
    case "middle_walk":
      return le(e.middle.nearest?.dist_m);
    case "academy": {
      const n = e.academies.basis === "dong_count" ? data?.dongAcademies?.get(e.bjd_code) ?? null : academyCount(e, data?.academyExclude === true);
      if (n === null) return "unknown";
      return n >= p.threshold ? "pass" : "fail";
    }
    case "library":
      return le(e.library.nearest?.dist_m);
    case "childcare": {
      if (!e.childcare) return "unknown";
      const ds = [e.childcare.nearest_daycare_m, e.childcare.nearest_kindergarten_m].filter(
        (x) => x !== null
      );
      return le(ds.length ? Math.min(...ds) : null);
    }
  }
}

// src/engine/regions.ts
var isDepositMode = (m2) => m2 === "jeonse" || m2 === "wolse";
function rowDeposit(r, rc, x) {
  const mode = x.mode ?? "live";
  const d = depositForRow(rc, mode, x.wolseUserDepositMan, r.target_area_m2);
  const none = {
    ...d,
    deposit_range: null,
    funds_mid: null,
    funds_low: null,
    funds_range: null,
    deposit_ratio: null,
    deposit_ge: false
  };
  if (d.deposit === null || r.mid_man === null) return none;
  const ratio = mode === "live" ? null : depositRatio(d.deposit, r.mid_man);
  const dr = mode === "live" ? { low: 0, mid: 0, high: 0 } : depositRangeForRow(rc, mode, x.wolseUserDepositMan, r.target_area_m2) ?? {
    low: d.deposit,
    mid: d.deposit,
    high: d.deposit
  };
  const acq = x.acqCostRate ?? null;
  const f = (price2) => fundsNeeded({ price: price2, acqCostRate: acq, depositReceived: d.deposit, extraLoanMan: 0 }).value.fundsNeeded;
  const price = { low: r.low_man ?? r.mid_man, mid: r.mid_man, high: r.high_man ?? r.mid_man };
  return {
    ...d,
    deposit_range: dr,
    funds_mid: f(r.mid_man),
    funds_low: r.low_man === null ? null : f(r.low_man),
    funds_range: fundsNeededRange(price, dr, acq),
    deposit_ratio: ratio,
    deposit_ge: isDepositGe(ratio)
  };
}

// src/lib/benchmark.ts
var DEFAULT_BENCHMARK = { kind: "deposit", source: "ecos" };
var INDEX_LABEL = {
  kospi: "KOSPI",
  sp500_krw: "S&P500(원화 환산)",
  sp500_usd: "S&P500(달러 기준)"
};
var INDEX_NOTES = {
  past: "과거 기록이며 앞으로의 수익을 뜻하지 않아요.",
  priceIndex: "배당을 뺀 가격 지수 기준이에요. 주식 세금·수수료는 반영하지 않았어요.",
  usd: "S&P500(달러 기준)은 환율 변동을 뺀 참고값이에요. 원화 자산과 나란히 볼 때는 원화 환산 값을 써요.",
  unavailable: "자료 출처 확인 중",
  name: "주가지수(KOSPI·S&P500)"
};
function indexSeries(indices, key) {
  const s = indices?.series[key];
  return s && s.status === "ok" ? s : null;
}
function indexBenchmarkOf(indices, key, years) {
  const s = indexSeries(indices, key);
  const rate = s?.cagr[String(years)] ?? null;
  if (!s || rate === null) return null;
  return { kind: "index", series: key, years, rate, mdd: s.mdd[String(years)] ?? null };
}
function medianBenchmarkOf(indices, key = "kospi") {
  const s = indexSeries(indices, key);
  const m2 = s?.rolling5?.median;
  if (!s || m2 === void 0 || m2 === null) return null;
  return { kind: "index", series: key, years: 5, rate: m2, mdd: null, basis: "rolling5_median" };
}
function indexChoiceBenchmark(indices, c) {
  return c.basis === "rolling5_median" ? medianBenchmarkOf(indices, c.series) : indexBenchmarkOf(indices, c.series, c.years);
}
function indexSensitivityRows(indices, key) {
  return [3, 5, 10].flatMap((y) => {
    const b = indexBenchmarkOf(indices, key, y);
    return b ? [{ years: y, rate: b.rate }] : [];
  });
}
function benchmarkShortName(c) {
  if (c.kind !== "index") return "예금 기준";
  return c.basis === "rolling5_median" ? `${INDEX_LABEL[c.series]} 과거 중앙값 기준` : `${INDEX_LABEL[c.series]} ${c.years}년 기준`;
}

// src/lib/opportunityModel.ts
var DEFAULT_HOLD_YEARS = 5;
function benchmarkChoiceOf(s) {
  return s.opportunity.benchmark ?? DEFAULT_BENCHMARK;
}
function resolveBenchmark(s, rates, indices) {
  const choice = benchmarkChoiceOf(s);
  const deposit = selectedDepositRate(s, rates);
  const shortName = benchmarkShortName(choice);
  if (choice.kind === "deposit") {
    return {
      choice,
      benchmark: deposit.ratePct === null ? null : { kind: "deposit", source: deposit.key, ratePre: deposit.ratePct / 100 },
      deposit,
      shortName,
      missing: deposit.ratePct === null ? "비교할 예금 금리" : null,
      indexSensitivity: []
    };
  }
  const b = indexChoiceBenchmark(indices, choice);
  const unavailable = indices?.series[choice.series]?.status === "unavailable";
  return {
    choice,
    benchmark: b,
    deposit,
    shortName,
    missing: b ? null : unavailable ? `${INDEX_LABEL[choice.series]}: ${INDEX_NOTES.unavailable}` : indices ? choice.basis === "rolling5_median" ? `${INDEX_LABEL[choice.series]} 5년 연평균의 과거 중앙값(자료 없음)` : `${INDEX_LABEL[choice.series]} ${choice.years}년 연평균(자료 기간이 짧음)` : "주가지수 통계(불러오는 중이거나 없음)",
    indexSensitivity: indexSensitivityRows(indices, choice.series)
  };
}
function depositRateOptions(rates, manualPct) {
  const d = rates?.deposit;
  const e = d?.ecos_savings_new ?? null;
  const f = d?.finlife_12m_bank ?? null;
  return [
    {
      key: "ecos",
      label: "예금은행 저축성수신 평균(신규)",
      ratePct: e?.rate ?? null,
      basis: e ? `${formatMonthKo(e.month)} 기준` : "데이터 없음",
      source: "한국은행 ECOS 금융기관 가중평균금리(121Y002 저축성수신)"
    },
    {
      key: "finlife_median_bank",
      label: "은행 정기예금 12개월 중앙값",
      ratePct: f?.median ?? null,
      basis: f ? `${formatMonthKo(f.disclosed_month)} 공시 · 은행 ${f.n}개 상품` : "데이터 없음",
      source: "금융감독원 금융상품통합비교공시(은행권, 기본금리, 우대 전)"
    },
    {
      key: "finlife_top5_bank",
      label: "은행 정기예금 12개월 상위 5개",
      ratePct: f?.top5_median ?? null,
      basis: f ? `${formatMonthKo(f.disclosed_month)} 공시 · 상위 5개 중앙값` : "데이터 없음",
      source: "금융감독원 금융상품통합비교공시(은행권, 기본금리, 우대 전)"
    },
    {
      key: "manual",
      label: "직접 입력",
      ratePct: manualPct ?? null,
      basis: "직접 입력",
      source: "사용자 입력"
    }
  ];
}
function mortgageRepayOf(p) {
  return p?.repay_type?.includes("만기일시") ? "bullet" : "annuity";
}
function creditRepayOf(p) {
  return p?.credit_type === "overdraft" ? "bullet" : "annuity";
}
function selectedDepositRate(s, rates) {
  const o = s.opportunity;
  const rateOptions = depositRateOptions(rates, o.manualRatePct);
  const src = depositSourceOf(s);
  return rateOptions.find((r) => r.key === src) ?? rateOptions[0];
}
function depositSourceOf(s) {
  const o = s.opportunity;
  const raw = o.benchmark?.kind === "deposit" ? o.benchmark.source : o.depositSource ?? "ecos";
  return LEGACY_RATE_SOURCE[raw] ?? raw;
}
function creditLoanTerms(s, m2, rates) {
  const band = s.loanCommon.creditScoreBand;
  const p = m2.creditProduct;
  const term2 = m2.creditDsrCalc?.term_months ?? 60;
  const own = p && band ? creditRateForScore(p, band) : null;
  if (own !== null) return { rate: own / 100, termMonths: term2, rateLabel: `${p.bank} 공시 금리` };
  const ecos = rates ? latestRate(rates, "loan.credit") : null;
  if (ecos)
    return {
      rate: ecos.value / 100,
      termMonths: term2,
      rateLabel: `한국은행 일반신용대출 평균(${formatMonthKo(ecos.month)})`
    };
  return { rate: m2.creditDsrCalc?.rate ?? 0, termMonths: term2, rateLabel: "규칙 가정" };
}
function loansFor(mortgageMan, creditMan, s, m2, rates, productRepay = false) {
  const out = [];
  if (mortgageMan > 0)
    out.push({
      kind: "mortgage",
      label: "주택담보대출",
      principalMan: mortgageMan,
      annualRate: m2.baseRate.rate,
      termMonths: m2.termMonths,
      repay: productRepay ? mortgageRepayOf(m2.mortgageProduct) : "annuity"
    });
  if (creditMan > 0) {
    const c = creditLoanTerms(s, m2, rates);
    out.push({
      kind: "credit",
      label: "신용대출",
      principalMan: creditMan,
      annualRate: c.rate,
      termMonths: c.termMonths,
      repay: productRepay ? creditRepayOf(m2.creditProduct) : "annuity"
    });
  }
  return out;
}
function benchmarkInput(b, indexSensitivity = []) {
  return b.kind === "deposit" ? { depositRatePre: b.ratePre, benchmark: b } : { depositRatePre: 0, benchmark: b, indexSensitivity };
}
function requiredGrowthAt(s, m2, ctx, priceMan, override) {
  const o = s.opportunity;
  const bench = resolveBenchmark(s, ctx.rates, ctx.indices);
  const years = o.holdYears ?? DEFAULT_HOLD_YEARS;
  const use = listingUse(s);
  const missing = [];
  if (bench.missing) missing.push(`${bench.missing}(S10)`);
  if (!(Number.isInteger(years) && years >= 1 && years <= 30)) missing.push("보유기간(S10)");
  const D = override?.depositMan ?? (use === "jeonse" ? o.jeonseDepositMan : use === "wolse" ? o.wolseDepositMan : 0);
  if (use !== "live" && (D === void 0 || D === null))
    missing.push(use === "jeonse" ? "받을 전세 보증금(S10)" : "월세 보증금(S10)");
  const rent = use === "wolse" ? override?.rentMonthlyMan !== void 0 && override.rentMonthlyMan !== null ? override.rentMonthlyMan : o.wolseRentMan ?? null : null;
  let loans = [];
  let shortfall;
  if (override?.depositMan !== void 0 && use !== "live") {
    shortfall = Math.max(0, priceMan - override.depositMan - m2.equityMan);
  } else if (override?.noLoans) {
    shortfall = Math.max(0, priceMan - m2.equityMan);
  } else if (m2.include.mortgage || m2.include.credit) {
    if (!m2.planInput) return { status: "missing", missing: [...m2.planMissing, ...missing] };
    const plan2 = fundingPlan(
      { ...m2.planInput, mortgage: { ...m2.planInput.mortgage, priceMan } },
      ctx.rules,
      ctx.asOf
    );
    if (isPending(plan2))
      return { status: "pending", ruleKeys: [plan2.rule_key, ...plan2.also ?? []] };
    const mort = Math.min(plan2.value.mortgageMan, priceMan);
    const cred = Math.min(plan2.value.creditMan, Math.max(0, priceMan - mort));
    loans = loansFor(mort, cred, s, m2, ctx.rates);
    shortfall = plan2.value.shortfallMan;
  } else {
    shortfall = Math.max(0, priceMan - m2.equityMan);
  }
  if (missing.length) return { status: "missing", missing };
  const r = opportunityCost(
    {
      priceMan,
      loans,
      years,
      ...benchmarkInput(bench.benchmark, bench.indexSensitivity),
      holdingTaxAnnualMan: o.holdingTaxMan ?? null,
      otherCostAnnualMan: o.otherCostMan ?? null,
      use,
      depositReceivedMan: D ?? 0,
      rentMonthlyMan: rent,
      shortfallMan: shortfall
    },
    ctx.rules,
    ctx.asOf
  );
  if (isPending(r)) return { status: "pending", ruleKeys: [r.rule_key, ...r.also ?? []] };
  return {
    status: "ok",
    g: r.value.g,
    priceMan,
    loanTotalMan: r.value.loan_total,
    trace: r.trace
  };
}

// src/lib/officetelNotes.ts
function isJibunOnlyName(o) {
  return /^지번[0-9-]+$/.test(o.name_norm);
}
function officetelDisplayName(o) {
  return isJibunOnlyName(o) ? `이름 없음 · 지번 ${o.name_norm.slice(2)}` : o.name;
}

// src/lib/regionsModel.ts
function eduPrefsOf(s) {
  return normalizeEduPrefs(s.preferences?.education ?? []);
}
function mustEduPrefsOf(s) {
  const lv = s.preferences?.levels ?? {};
  return eduPrefsOf(s).filter((p) => lv[p.key] !== "nice");
}
var eduDataCache = /* @__PURE__ */ new WeakMap();
function educationInput(s, file) {
  const prefs = mustEduPrefsOf(s);
  if (!prefs.length || !file) return null;
  let data = eduDataCache.get(file);
  if (!data) {
    data = educationDataOf(file);
    eduDataCache.set(file, data);
  }
  return { prefs, data: s.preferences?.academyExclude ? { ...data, academyExclude: true } : data };
}
var DEFAULT_REGION_BAND = "30";
function maxPurchasePrice(s, m2) {
  if (!m2 || s.funding.loanChoice === void 0) return null;
  return computedMaxPurchase(s, m2);
}
function computedMaxPurchase(s, m2) {
  if (!m2 || s.funding.loanChoice === void 0) return null;
  if (!(m2.include.mortgage || m2.include.credit)) return m2.equityMan > 0 ? m2.equityMan : null;
  if (!m2.maxPrice || isPending(m2.maxPrice)) return null;
  const v = m2.maxPrice.value.withSelectedLoans.value.priceMan;
  return v > 0 ? v : null;
}
function maxPurchaseRules(s, m2) {
  if (!m2 || s.funding.loanChoice === void 0) return [];
  if (!(m2.include.mortgage || m2.include.credit)) return [];
  if (!m2.maxPrice || isPending(m2.maxPrice)) return [];
  return m2.maxPrice.value.withSelectedLoans.trace.rules;
}
function regionBand(s) {
  const sel = s.mortgage.selectedComplex;
  const selBand = sel && sel.assetType !== "officetel" && AREA_BANDS.includes(sel.band) ? sel.band : void 0;
  return s.regions.band ?? selBand ?? DEFAULT_REGION_BAND;
}
var DEFAULT_OFFICETEL_BAND = "O2";
var OFFICETEL_BAND_CHIPS = OFFICETEL_BANDS.map(
  (band) => ({ band, label: OFFICETEL_BAND_LABEL[band] })
);
function officetelRegionBand(s) {
  const sel = s.mortgage.selectedComplex;
  const selBand = sel?.assetType === "officetel" && OFFICETEL_BANDS.includes(sel.band) ? sel.band : void 0;
  return s.regions.officetelBand ?? selBand ?? DEFAULT_OFFICETEL_BAND;
}
function limitTargetOf(s) {
  return listingUse(s) === "live" && (s.listing?.assetTypes ?? ["apartment"]).includes("apartment") ? "max_purchase" : "assets";
}
var limitOverride = (s) => {
  const v = s.regions?.limitOverrideMan;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
};
function buildRegionsInput(args) {
  const { sections: s, model: m2, ctx } = args;
  const dongs = [
    ...new Map(args.complexes.complexes.map((c) => [c.bjd_code, c.dong_name])).entries()
  ].map(([bjd_code, dong_name]) => ({ bjd_code, dong_name })).sort((a, b) => a.bjd_code.localeCompare(b.bjd_code));
  const ov = limitOverride(s);
  const target = limitTargetOf(s);
  const maxPriceMan = ov !== null && target === "max_purchase" ? ov : maxPurchasePrice(s, m2);
  const months = args.index?.months ?? [];
  const mode = listingUse(s);
  const dep = isDepositMode(mode);
  const equityMan = ov !== null && target === "assets" ? ov : m2 && m2.equityMan > 0 ? m2.equityMan : null;
  const requiredGrowth2 = m2 && ctx && (dep ? equityMan !== null : maxPriceMan !== null) ? (a) => {
    const r = requiredGrowthAt(
      s,
      m2,
      ctx,
      a.priceMan,
      dep ? { depositMan: a.depositMan, rentMonthlyMan: a.rentMonthlyMan } : void 0
    );
    return r.status === "ok" ? { status: "ok", g: r.g, trace: r.trace } : r;
  } : null;
  return {
    dongs,
    complexes: args.complexes.complexes.map((c) => ({
      complex_id: c.complex_id,
      name: c.name,
      bjd_code: c.bjd_code
    })),
    estimates: args.estimates.rows,
    rents: args.rents?.rows ?? [],
    dongChange: args.index?.dong_change_3y ?? [],
    jeonseDongChange: args.index?.jeonse?.dong_change_3y ?? [],
    assetType: "apartment",
    changeWindow: months.length ? { from: months[0].month, to: args.index.base_month } : null,
    gosi: args.gosi,
    band: args.band ?? regionBand(s),
    maxPriceMan,
    gradeABOnly: s.regions.gradeABOnly ?? false,
    requiredGrowth: requiredGrowth2,
    today: args.today,
    mode,
    equityMan,
    acqCostRate: ctx ? acqCostRateFromRules(ctx.rules, ctx.asOf) : null,
    wolseUserDepositMan: s.opportunity.wolseDepositMan ?? null,
    wolseUserRentMan: s.opportunity.wolseRentMan ?? null,
    officialConfirmed: args.estimates.official_status === "confirmed",
    education: educationInput(s, args.education)
  };
}
function buildOfficetelRegionsInput(args) {
  const { sections: s, model: m2, ctx, base } = args;
  const mode = listingUse(s);
  const dep = isDepositMode(mode);
  const equityMan = base.equityMan ?? null;
  const requiredGrowth2 = m2 && ctx && equityMan !== null ? (a) => {
    const r = requiredGrowthAt(s, m2, ctx, a.priceMan, {
      ...dep ? { depositMan: a.depositMan, rentMonthlyMan: a.rentMonthlyMan } : {},
      noLoans: true
    });
    return r.status === "ok" ? { status: "ok", g: r.g, trace: r.trace } : r;
  } : null;
  return {
    ...base,
    complexes: args.complexes.complexes.map((c) => ({
      complex_id: c.officetel_id,
      name: officetelDisplayName(c),
      bjd_code: c.bjd_code
    })),
    estimates: args.estimates.rows,
    rents: args.rents?.rows ?? [],
    dongChange: [],
    jeonseDongChange: [],
    assetType: "officetel",
    band: args.band ?? officetelRegionBand(s),
    maxPriceMan: equityMan,
    requiredGrowth: requiredGrowth2,
    officialConfirmed: false
  };
}

// src/engine/preferenceJudge.ts
var PREF_JUDGE_PARAMS = {
  new_5y: 5,
  semi_new_10y: 10,
  large_complex: 1e3
};
var PREF_JUDGE_IDS = ["station_near", "new_5y", "semi_new_10y", "large_complex"];
var isPrefJudgeId = (id) => PREF_JUDGE_IDS.includes(id);
function judgeStation(complexId, thresholdM, file) {
  const src = file?.source.title ?? "지하철역 자료";
  const asOf = file?.source.as_of ?? null;
  const row = file?.complexes[complexId];
  if (!row) return { result: "unknown", fact: { value: null, unit: "m", source: src, asOf } };
  return {
    result: row.m <= thresholdM ? "pass" : "fail",
    fact: { value: row.m, unit: "m", source: src, asOf, station: row.name }
  };
}
function addYearsIso(iso, n) {
  const y = Number(iso.slice(0, 4)) + n;
  const md = iso.slice(5);
  const leap = y % 4 === 0 && y % 100 !== 0 || y % 400 === 0;
  return `${y}-${md === "02-29" && !leap ? "02-28" : md}`;
}
function judgeNewBuild(complexId, years, data) {
  const src = data?.title ?? "건물 사용승인일 자료";
  const asOf = data?.asOf ?? null;
  const b = data?.byId.get(complexId);
  if (!data || !b) return { result: "unknown", fact: { value: null, unit: "date", source: src, asOf } };
  if (b.approvedDate && /^\d{4}-\d{2}-\d{2}$/.test(b.approvedDate))
    return {
      result: addYearsIso(b.approvedDate, years) >= data.asOf ? "pass" : "fail",
      fact: { value: b.approvedDate, unit: "date", source: src, asOf }
    };
  if (b.approvedYear !== null && Number.isFinite(b.approvedYear))
    return {
      result: Number(data.asOf.slice(0, 4)) - b.approvedYear <= years ? "pass" : "fail",
      fact: { value: b.approvedYear, unit: "year", source: src, asOf, yearOnly: true }
    };
  return { result: "unknown", fact: { value: null, unit: "date", source: src, asOf } };
}
function judgeLargeComplex(complexId, data) {
  const src = data?.title ?? "단지 정보";
  const asOf = data?.asOf ?? null;
  const h = data?.byId.get(complexId) ?? null;
  if (h === null || !Number.isFinite(h)) return { result: "unknown", fact: { value: null, unit: "households", source: src, asOf } };
  return {
    result: h >= PREF_JUDGE_PARAMS.large_complex ? "pass" : "fail",
    fact: { value: h, unit: "households", source: src, asOf }
  };
}
var PREF_UNKNOWN_TEXT = "자료가 없어 판정 못했어요";
var dot = (iso) => `${iso.slice(0, 4)}.${iso.slice(5, 7)}`;
function prefJudgeText(id, j, thresholdM) {
  if (j.result === "unknown") return PREF_UNKNOWN_TEXT;
  const f = j.fact;
  switch (id) {
    case "station_near": {
      const t = (thresholdM ?? 0).toLocaleString("ko-KR");
      return `${stationDistanceText(Number(f.value), f.station ?? "")} — 기준 ${t}m ${j.result === "pass" ? "안" : "밖"}(${STATION_NOT_WALK})`;
    }
    case "new_5y":
    case "semi_new_10y": {
      const n = PREF_JUDGE_PARAMS[id];
      const when = f.unit === "year" ? `${f.value}년(연도만 있어요)` : dot(String(f.value));
      return `사용승인 ${when} — ${n}년 ${j.result === "pass" ? "이내" : "넘게 지났어요"}`;
    }
    case "large_complex": {
      const n = PREF_JUDGE_PARAMS.large_complex.toLocaleString("ko-KR");
      return `${Number(f.value).toLocaleString("ko-KR")}세대 — ${n}세대 ${j.result === "pass" ? "이상" : "미만"}`;
    }
  }
}
function prefJudgeSource(id, j, file) {
  const asOf = j.fact.asOf ? ` · 기준일 ${j.fact.asOf}` : "";
  if (id !== "station_near") return `출처: ${j.fact.source}${asOf}`;
  const point = file?.point === "entrance" ? "역 출입구 기준" : "역 대표점 기준(출입구 아님)";
  const outside = file ? file.outside_gu_stations ? "강남구 밖 가까운 역 포함" : "강남구 밖 역은 자료에 없어요" : null;
  return `출처: ${j.fact.source}${asOf} · ${point}${outside ? ` · ${outside}` : ""}`;
}
function judgePref(id, complexId, data) {
  switch (id) {
    case "station_near":
      return judgeStation(complexId, data.station?.thresholdM ?? 0, data.station?.file ?? null);
    case "new_5y":
      return judgeNewBuild(complexId, PREF_JUDGE_PARAMS.new_5y, data.buildings);
    case "semi_new_10y":
      return judgeNewBuild(complexId, PREF_JUDGE_PARAMS.semi_new_10y, data.buildings);
    case "large_complex":
      return judgeLargeComplex(complexId, data.households);
  }
}

// src/engine/typeLens.ts
var TYPE_LENS_IDS = ["outside_land_permit", "in_redevelopment", "officetel_only"];
var isTypeLensId = (id) => TYPE_LENS_IDS.includes(id);
function judgeTypeLens(id, complexId, x, data) {
  switch (id) {
    case "officetel_only":
      return x.assetType === "officetel" ? "pass" : "fail";
    case "outside_land_permit":
      return x.landPermit === "not-applies" ? "pass" : x.landPermit === "applies" ? "fail" : "unknown";
    case "in_redevelopment": {
      if (!data?.redevelopment || !data.pointIds?.has(complexId)) return "unknown";
      return data.redevelopment.has(complexId) ? "pass" : "fail";
    }
  }
}
function typeLensText(id, r) {
  if (r === "unknown")
    return id === "outside_land_permit" ? "토지거래허가 대상인지 자료로 확인하지 못했어요" : id === "in_redevelopment" ? "단지 위치나 사업 자료가 없어 확인하지 못했어요" : "집 종류를 확인하지 못했어요";
  switch (id) {
    case "outside_land_permit":
      return r === "pass" ? "토지거래허가 대상이 아니에요" : "토지거래허가 대상이에요";
    case "in_redevelopment":
      return r === "pass" ? "계획 사업 구역 안에 있어요" : "계획 사업 구역 밖이에요";
    case "officetel_only":
      return r === "pass" ? "오피스텔이에요" : "오피스텔이 아니에요";
  }
}
var TYPE_LENS_SOURCE = {
  outside_land_permit: "규제 지정 정보(regulations.json)와 아파트 단지 필지",
  in_redevelopment: "계획 사업 자료(future-projects.json)와 단지 대표점",
  officetel_only: "단지 목록(아파트·오피스텔)"
};

// src/engine/fit.ts
var FIT_STATUSES = ["green", "blue", "yellow", "red", "gray"];
var FIT_RANK = { green: 4, blue: 3, yellow: 2, gray: 1, red: 0 };
var FIT_TEXT = {
  green: "내 돈으로 맞아요",
  blue: "대출을 더하면 맞아요",
  yellow: "확인이 필요해요",
  red: "조건 밖이에요",
  gray: "판단할 자료가 없어요"
};
var emptyFitCounts = () => ({ green: 0, blue: 0, yellow: 0, red: 0, gray: 0 });
var LOAN_NOT_READY_TEXT = "대출 규칙이 확인 전이라 대출을 더한 계산을 못 했어요";
var bandLabel = (band) => AREA_BAND_LABEL[band] ?? OFFICETEL_BAND_LABEL[band] ?? band;
var SEVERITY_OF = {
  pass: "none",
  fail: "red",
  partial: "yellow",
  unknown: "yellow"
};
var NO_ESTIMATE_FACT = "추정 시세가 없어 가격을 비교하지 못했어요";
var NO_BUDGET_FACT = "보유 자산을 아직 넣지 않았어요. 넣으면 가격도 비교해요";
function priceItem(x, b) {
  const rules = x.limitRules.map((r) => r.rule_key);
  const base = { key: "price", ...rules.length ? { ruleIds: rules } : {} };
  if (!b.estimate)
    return { ...base, verdict: "unknown", severity: "yellow", fact: NO_ESTIMATE_FACT };
  const lim = x.priceLimitMan;
  const e = b.estimate;
  const range = `${man2(e.low)}~${man2(e.high)}`;
  if (lim === null)
    return {
      ...base,
      verdict: "unknown",
      severity: "yellow",
      fact: `가격 기준이 아직 없어 추정 범위 ${range}을 비교하지 않았어요`
    };
  const judge = (l) => e.high <= l ? "pass" : e.low > l ? "fail" : "partial";
  if (x.priceBasis === "maxPrice" && x.loan) {
    const v0 = judge(lim);
    if (v0 === "pass")
      return { ...base, verdict: "pass", severity: "none", fact: `추정 범위 ${range}이 내 돈 ${man2(lim)} 안에 있어요` };
    const info = x.loan.info;
    if (!info)
      return {
        ...base,
        verdict: "partial",
        severity: "yellow",
        fact: `추정 범위 ${range}이 내 돈 ${man2(lim)}보다 높아요. ${x.loan.notReady ?? LOAN_NOT_READY_TEXT}`
      };
    const loanRules = info.rules.map((r) => r.rule_key);
    const lb = { key: "price", ...loanRules.length ? { ruleIds: loanRules } : {} };
    const with_ = `내 돈 ${man2(info.cashMan)} + 대출 추정 ${man2(info.loanMan)} = ${man2(info.limitMan)}`;
    const v1 = judge(info.limitMan);
    if (v1 === "pass")
      return { ...lb, verdict: "pass", severity: "none", viaLoan: true, fact: `${with_} 안에 추정 범위 ${range}이 있어요` };
    return {
      ...lb,
      verdict: v1,
      severity: SEVERITY_OF[v1],
      fact: v1 === "fail" ? `추정 범위 아래쪽 ${man2(e.low)}도 ${with_}보다 높아요` : `추정 범위 위쪽이 ${with_}보다 높아요(추정 범위 ${range})`
    };
  }
  if (x.priceBasis === "maxPrice") {
    const v2 = judge(lim);
    const fact2 = v2 === "pass" ? `추정 범위 ${range}이 내 가격 기준 ${man2(lim)} 안에 있어요` : v2 === "fail" ? `추정 범위 아래쪽 ${man2(e.low)}도 내 가격 기준 ${man2(lim)}보다 높아요` : `추정 범위 위쪽이 내 가격 기준 ${man2(lim)}보다 높아요(추정 범위 ${range})`;
    return { ...base, verdict: v2, severity: SEVERITY_OF[v2], fact: fact2 };
  }
  const f = b.funds;
  if (!f)
    return {
      ...base,
      verdict: "unknown",
      severity: "yellow",
      fact: "받을 보증금 자료가 없어 필요한 내 돈을 계산하지 못했어요"
    };
  if (f.depositGe)
    return {
      ...base,
      verdict: "partial",
      severity: "yellow",
      fact: "받을 보증금이 추정 시세 이상이라 다시 확인이 필요해요"
    };
  const fr = `${man2(f.low)}~${man2(f.high)}`;
  const v = f.high <= lim ? "pass" : f.low > lim ? "fail" : "partial";
  const fact = v === "pass" ? `추정 범위로 계산한 필요한 내 돈 ${fr}이 보유 자산 ${man2(lim)} 안에 있어요` : v === "fail" ? `필요한 내 돈이 가장 적게 잡아도 ${man2(f.low)}으로 보유 자산 ${man2(lim)}보다 많아요` : `필요한 내 돈 범위 위쪽이 보유 자산 ${man2(lim)}보다 많아요(필요한 내 돈 ${fr})`;
  return { ...base, verdict: v, severity: SEVERITY_OF[v], fact };
}
function classifyBand(x, b) {
  const items = [];
  if (b.exists) {
    const p = priceItem(x, b);
    if (p) items.push(p);
  } else if (b.anyBand === false)
    items.push({ key: "price", verdict: "unknown", severity: "yellow", fact: NO_ESTIMATE_FACT });
  if (!x.budgetKnown)
    items.push({ key: "budget", verdict: "unknown", severity: "yellow", fact: NO_BUDGET_FACT });
  items.push(
    b.exists ? {
      key: "band",
      verdict: "pass",
      severity: "none",
      fact: `이 단지에 ${bandLabel(b.band)} 거래 기록이 있어요`
    } : b.anyBand === false ? {
      key: "band",
      verdict: "unknown",
      severity: "none",
      fact: "최근 3년 이 단지 거래 기록이 없어 평형대를 확인하지 못했어요"
    } : {
      key: "band",
      verdict: "fail",
      severity: "red",
      fact: `최근 3년 거래 기록에 ${withJosa(bandLabel(b.band), "이/가")} 없어요`
    }
  );
  if (x.regulation) {
    const r = x.regulation;
    const v = r.severity === "block" ? "fail" : r.severity === "check" ? "partial" : "pass";
    items.push({
      key: "regulation",
      verdict: v,
      severity: SEVERITY_OF[v],
      fact: r.badge ? `${r.text.replace(/\.$/, "")}(${r.badge})` : r.text,
      ruleIds: [`regulation:${r.regId}`]
    });
  }
  for (const level of ["must", "nice"])
    for (const p of x.prefs.filter((q) => q.level === level)) {
      const severity = level === "must" ? p.verdict === "fail" ? "red" : p.verdict === "unknown" ? "yellow" : "none" : p.verdict === "fail" ? "yellow" : "none";
      items.push({ key: `pref.${p.id}`, verdict: p.verdict, severity, fact: p.fact, level, ...p.source ? { source: p.source } : {} });
    }
  if (b.exists && b.estimate) {
    const g = b.estimate.grade;
    const asOf = x.estimateAsOf ? ` · 기준일 ${x.estimateAsOf}` : "";
    items.push(
      g === "A" || g === "B" ? { key: "grade", verdict: "pass", severity: "none", fact: `추정 ${g}등급${asOf}` } : g === "C" ? {
        key: "grade",
        verdict: "partial",
        severity: "yellow",
        fact: `추정 C등급이라 범위가 넓을 수 있어요${asOf}`
      } : {
        key: "grade",
        verdict: "unknown",
        severity: "yellow",
        fact: `추정 등급이 없어요${asOf}`
      }
    );
  }
  const noEstimate = !b.exists || !b.estimate;
  const status = items.some((i) => i.severity === "red") ? "red" : noEstimate ? "gray" : items.some((i) => i.severity === "yellow") ? "yellow" : items.some((i) => i.viaLoan) ? "blue" : "green";
  return {
    status,
    band: b.band,
    items,
    priceBasis: x.priceBasis,
    priceLimitMan: x.priceLimitMan,
    ...x.loan ? { loan: x.loan.info, loanNote: x.loan.info ? null : x.loan.notReady ?? LOAN_NOT_READY_TEXT } : {}
  };
}
function classifyComplex(x) {
  const results = x.bands.map((b) => classifyBand(x, b));
  let best = results[0] ?? null;
  for (const r of results) if (best && FIT_RANK[r.status] > FIT_RANK[best.status]) best = r;
  const value = best ? {
    ...best,
    perBand: results.length > 1 ? results.map((r) => ({ band: r.band, status: r.status })) : []
  } : {
    status: "gray",
    band: null,
    items: [],
    priceBasis: x.priceBasis,
    priceLimitMan: x.priceLimitMan,
    perBand: []
  };
  return {
    value,
    trace: {
      formula: "빨강 사유(대출을 더해도 가격 아래쪽이 기준 밖·꼭 조건 못 채움·평형대 없음·규제) → 회색(추정 없음) → 노랑(걸침·C등급·자료 없음·있으면 좋음 못 채움·예산 없음) → 초록(내 돈으로) → 파랑(대출을 더하면)",
      rules: [...x.limitRules, ...x.loan?.info?.rules ?? []],
      assumptions: [
        {
          key: "price_basis",
          label: "가격 기준",
          value: x.priceBasis === "maxPrice" ? x.loan ? "내 돈(대출 0) → 내 돈 + 대출 추정(실거주)" : "최대 매입가(실거주)" : "필요한 내 돈 ≤ 보유 자산(합계)"
        },
        {
          key: "price_limit",
          label: "기준 금액",
          value: x.priceLimitMan === null ? "없음" : man2(x.priceLimitMan)
        },
        ...x.loan?.info ? [
          {
            key: "loan_fit",
            label: "대출 추정",
            value: `내 돈 ${man2(x.loan.info.cashMan)} + 대출 추정 ${man2(x.loan.info.loanMan)} = ${man2(x.loan.info.limitMan)}`
          }
        ] : [],
        {
          key: "bands",
          label: "판정한 평형대",
          value: x.bands.map((b) => bandLabel(b.band)).join("·") || "없음"
        }
      ],
      warnings: []
    }
  };
}
var val = (p, k) => p.fields[k]?.value ?? null;
function selectedPrefs(p) {
  return PREFERENCES.flatMap((item) => {
    const v = val(p, prefKey(item.id));
    return v && v.selected ? [
      {
        id: item.id,
        label: item.label,
        level: v.level === "nice" ? "nice" : "must"
      }
    ] : [];
  });
}
var LEVEL_TEXT = { must: "꼭", nice: "있으면 좋음" };
var m = (d) => `${Math.round(d).toLocaleString("ko-KR")}m`;
function eduFact(key, e, threshold, data, verdict) {
  if (!e) return "단지 위치가 없어 확인하지 못했어요";
  if (!data.available.has(key)) return "자료를 확보하기 전이라 확인하지 못했어요";
  const school = (s, kind) => s ? `${s.name}까지 직선거리 ${m(s.dist_m)}` : `1.5km 안에 ${withJosa(kind, "이/가")} 없어요`;
  const tail = verdict === "pass" ? "" : ` (기준 ${key === "academy" ? `${threshold}곳` : m(threshold)})`;
  switch (key) {
    case "elementary":
      return school(
        e.elem.zone_basis === "school_zone" && e.elem.zone ? e.elem.zone : e.elem.nearest,
        "초등학교"
      ) + tail;
    case "elementary_walk":
      return school(e.elem.nearest, "초등학교") + tail;
    case "middle_walk":
      return school(e.middle.nearest, "중학교") + tail;
    case "library":
      return school(e.library.nearest, "도서관") + tail;
    case "academy": {
      const n = e.academies.basis === "dong_count" ? data.dongAcademies?.get(e.bjd_code) : null;
      return e.academies.basis === "dong_count" ? `법정동 학원 ${(n ?? 0).toLocaleString("ko-KR")}곳${tail}` : `1km 안 학원 ${e.academies.r1000.toLocaleString("ko-KR")}곳${tail}`;
    }
    case "childcare":
      return "자료를 확보하기 전이라 확인하지 못했어요";
  }
}
function prefInputs(p, data, complexId, lens) {
  return selectedPrefs(p).map((s) => {
    const head = `${s.label}(${LEVEL_TEXT[s.level]})`;
    if (isTypeLensId(s.id)) {
      const r = lens ? judgeTypeLens(s.id, complexId, lens, data.typeLens) : "unknown";
      return { ...s, verdict: r, fact: `${head}: ${typeLensText(s.id, r)}`, source: `출처: ${TYPE_LENS_SOURCE[s.id]}` };
    }
    if (isPrefJudgeId(s.id)) {
      const pj = data.prefJudge;
      if (!pj) return { ...s, verdict: "unknown", fact: `${head}: 자료를 받지 못해 확인하지 못했어요` };
      const j = judgePref(s.id, complexId, pj);
      const th = s.id === "station_near" ? pj.station?.thresholdM : void 0;
      return {
        ...s,
        verdict: j.result,
        fact: `${head}: ${prefJudgeText(s.id, j, th)}`,
        source: prefJudgeSource(s.id, j, pj.station?.file ?? null)
      };
    }
    if (!isEduKey(s.id))
      return { ...s, verdict: "unknown", fact: `${head}: 이 조건은 아직 판정하지 않아요` };
    const ed = data.education;
    if (!ed)
      return {
        ...s,
        verdict: "unknown",
        fact: `${head}: 교육 자료를 받지 못해 확인하지 못했어요`
      };
    const threshold = ed.thresholds[s.id] ?? eduItem(s.id).defaultThreshold;
    const e = ed.data.byId.get(complexId);
    const v = judgeEduItem(e, { key: s.id, threshold }, ed.data);
    return { ...s, verdict: v, fact: `${head}: ${eduFact(s.id, e, threshold, ed.data, v)}` };
  });
}
function fitBandsOf(p) {
  const types = (val(p, "listing.assetTypes") ?? ["apartment"]).filter(
    (t) => t === "apartment" || t === "officetel"
  );
  return types.map((t) => ({
    type: t,
    bands: (t === "apartment" ? val(p, "regions.band") : val(p, "regions.officetelBand")) ?? []
  }));
}
function priceBasisFixed(p) {
  if (p.fields["price.limit"]?.locked) return true;
  const ch = p.fields["funding.chosen"];
  return !!ch?.locked && typeof ch.value === "number" && ch.value > 0;
}
function liveLimit(p, input) {
  if (p.fields["price.limit"]?.locked) return input.maxPriceMan;
  const ch = p.fields["funding.chosen"];
  const cv = ch?.value;
  if (ch?.locked && typeof cv === "number" && cv > 0) return cv;
  return input.maxPriceMan;
}
var allCache = /* @__PURE__ */ new WeakMap();
function classifyAll(profile, data) {
  const use = val(profile, "listing.use") ?? "live";
  const sets = fitBandsOf(profile);
  const prefs = selectedPrefs(profile);
  const chosen = profile.fields["funding.chosen"];
  const lf = data.loanFit ?? null;
  const key = JSON.stringify([
    use,
    sets,
    prefs,
    profile.fields["price.limit"]?.locked ?? false,
    chosen?.locked ? chosen.value : null,
    // P46: 대출 설정(방법·금액·소득)이 바뀌면 다시 계산
    lf ? [lf.info?.method ?? null, lf.info?.limitMan ?? null, lf.info?.loanMan ?? null, lf.notReady] : null
  ]);
  let mm = allCache.get(data);
  if (!mm) {
    mm = /* @__PURE__ */ new Map();
    allCache.set(data, mm);
  }
  const hit = mm.get(key);
  if (hit) return hit;
  const byId = {};
  const meta = {};
  const rules = /* @__PURE__ */ new Map();
  for (const { type, bands } of sets) {
    if (!bands.length) continue;
    const inputs = bands.map((b) => ({ band: b, input: data.inputFor(type, b) }));
    const first = inputs.find((i) => i.input)?.input;
    if (!first) continue;
    const rental = use === "jeonse" || use === "wolse";
    const priceBasis2 = rental ? "fundsNeeded" : "maxPrice";
    const blueMode = !rental && type === "apartment" && !priceBasisFixed(profile);
    const limit = rental ? first.equityMan ?? null : type === "apartment" ? blueMode ? first.equityMan ?? null : liveLimit(profile, first) : first.maxPriceMan;
    const limitRules = blueMode ? [] : [...data.limitRules ?? []];
    const budgetKnown = data.budgetKnown ?? (first.equityMan != null && first.equityMan > 0);
    const loan = blueMode ? lf ?? { info: null, notReady: LOAN_NOT_READY_TEXT } : null;
    const idx = inputs.map(({ band, input }) => ({
      band,
      input,
      rows: new Map(
        (input?.estimates ?? []).filter((r) => r.area_band === band).map((r) => [r.complex_id, r])
      ),
      rents: new Map(
        (input?.rents ?? []).filter((r) => r.area_band === band).map((r) => [r.complex_id, r])
      )
    }));
    let acqRulesNoted = false;
    const anyRow = new Set(first.estimates.map((r) => r.complex_id));
    for (const c of first.complexes) {
      const anyBand = anyRow.has(c.complex_id);
      const bandInputs = idx.map(({ band, input, rows, rents }) => {
        const r = rows.get(c.complex_id);
        if (!r || !input) return { band, exists: false, estimate: null, anyBand };
        const mid = r.mid_man;
        const estimate = mid === null ? null : { low: r.low_man ?? mid, mid, high: r.high_man ?? mid, grade: r.grade };
        if (!rental || !estimate) return { band, exists: true, estimate };
        const d = rowDeposit(r, rents.get(c.complex_id), input);
        if (d.deposit === null) return { band, exists: true, estimate, funds: null };
        const f = (price) => fundsNeeded({
          price,
          acqCostRate: input.acqCostRate ?? null,
          depositReceived: d.deposit,
          extraLoanMan: 0
        });
        const lo = f(estimate.low);
        if (!acqRulesNoted) {
          acqRulesNoted = true;
          for (const rr of lo.trace.rules) rules.set(rr.rule_key, rr);
        }
        return {
          band,
          exists: true,
          estimate,
          funds: {
            low: lo.value.fundsNeeded,
            high: f(estimate.high).value.fundsNeeded,
            depositMan: d.deposit,
            depositGe: d.deposit_ge
          }
        };
      });
      const reg = data.regulationOf ? data.regulationOf(c.complex_id, type) : null;
      const res = classifyComplex({
        complexId: c.complex_id,
        assetType: type,
        usage: use,
        bands: bandInputs,
        priceBasis: priceBasis2,
        priceLimitMan: limit,
        budgetKnown,
        limitRules,
        prefs: prefInputs(profile, data, c.complex_id, { assetType: type, landPermit: reg?.landPermit ?? null }),
        regulation: reg,
        estimateAsOf: data.estimateAsOf ?? null,
        loan
      });
      byId[c.complex_id] = res.value;
      meta[c.complex_id] = { bjd: c.bjd_code, assetType: type, name: c.name };
    }
    for (const r of limitRules) rules.set(r.rule_key, r);
    for (const r of loan?.info?.rules ?? []) rules.set(r.rule_key, r);
  }
  const out = {
    value: { byId, meta },
    trace: {
      formula: "단지마다 고른 평형대별로 판정해 가장 좋은 결과(초록 > 파랑 > 노랑 > 회색 > 빨강)",
      rules: [...rules.values()],
      assumptions: [{ key: "use", label: "활용 방식", value: use }],
      warnings: []
    }
  };
  mm.set(key, out);
  return out;
}
function countByStatus(all, dongs) {
  const set2 = dongs && dongs.length ? new Set(dongs) : null;
  const out = emptyFitCounts();
  for (const [id, r] of Object.entries(all.byId)) {
    if (set2 && !set2.has(all.meta[id]?.bjd ?? "")) continue;
    out[r.status]++;
  }
  return out;
}

// src/engine/loanFit.ts
var LOAN_FIT_METHOD_TEXT = {
  ltv_only: "집값 기준",
  with_income: "소득 반영",
  fixed: "직접 고정"
};
var NO_INCOME_ASSUMPTION = "소득 미입력 — 소득에 따른 한도(DSR)는 빼고 계산";
function loanFitLimit(input, rules, asOf) {
  return run(rules, asOf, (t) => {
    const equity = Math.max(0, input.equityMan);
    const noIncome = input.incomeMan === null || !(input.incomeMan > 0);
    t.assume("loan_fit.scope", "더한 대출", "주택담보대출만(신용대출은 더하지 않음)");
    if (noIncome) t.assume("loan_fit.income", "연소득", NO_INCOME_ASSUMPTION);
    for (const n of input.notes ?? []) t.assume(n.key, n.label, n.value);
    const mortgage = {
      region: input.region,
      homes: input.homes,
      rateType: input.rateType,
      termMonths: input.termMonths,
      baseRate: input.baseRate,
      ...noIncome ? { dsrSkipped: true } : {}
    };
    if (input.fixedLoanMan !== null) {
      const loan2 = Math.max(0, input.fixedLoanMan);
      const price = equity + loan2;
      t.assume("loan_fit.fixed", "대출 금액", `직접 고정 ${man2(loan2)}`);
      let ruleLoan = null;
      const r = noIncome ? mortgageLimit({ ...mortgage, priceMan: price, tier: input.tier, headroomMan: 0 }, rules, asOf) : null;
      const p = noIncome ? null : fundingPlan(
        {
          equityMan: equity,
          incomeMan: input.incomeMan ?? 0,
          existing: input.existing,
          include: { mortgage: true, credit: false },
          tier: input.tier,
          creditTier: input.tier,
          mortgage: { ...mortgage, priceMan: price },
          credit: { productMaxMan: null }
        },
        rules,
        asOf
      );
      if (r && !isPending(r)) {
        t.merge(r.trace);
        ruleLoan = r.value.limitMan;
      } else if (p && !isPending(p)) {
        t.merge(p.trace);
        ruleLoan = p.value.mortgageMan;
      }
      const overRule = ruleLoan !== null && loan2 > ruleLoan;
      if (overRule) t.warn("loan_over_rule", `직접 넣은 대출 ${man2(loan2)}이 규칙 한도(확인 전) ${man2(ruleLoan)}보다 커요`);
      return {
        value: { method: "fixed", cashLimitMan: equity, loanMan: loan2, limitMan: price, overRule, ruleLoanMan: ruleLoan },
        formula: `내 돈 ${man2(equity)} + 대출(직접 고정) ${man2(loan2)} = ${man2(price)}`
      };
    }
    const s = unwrap(
      searchMaxPrice(
        {
          equityMan: equity,
          incomeMan: noIncome ? 0 : input.incomeMan ?? 0,
          existing: input.existing,
          include: { mortgage: true, credit: false },
          tier: input.tier,
          creditTier: input.tier,
          mortgage,
          credit: { productMaxMan: null }
        },
        rules,
        asOf
      )
    );
    t.merge(s.trace);
    const method = noIncome ? "ltv_only" : "with_income";
    const loan = Math.max(0, s.value.priceMan - equity);
    return {
      value: { method, cashLimitMan: equity, loanMan: loan, limitMan: s.value.priceMan, overRule: false, ruleLoanMan: null },
      formula: `내 돈 ${man2(equity)} + 대출 추정 ${man2(loan)}(${LOAN_FIT_METHOD_TEXT[method]}) = ${man2(s.value.priceMan)}`
    };
  });
}

// src/data/regulations.ts
import { z as z4 } from "zod";
var DateStr3 = z4.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜는 YYYY-MM-DD");
var REGULATION_IDS = ["adjusted-area", "overheated-district", "land-permit-seoul-apt"];
var RegulationSchema = z4.strictObject({
  id: z4.enum(REGULATION_IDS),
  /** 화면 이름. 예: '조정대상지역' */
  name: z4.string().min(1),
  /** P29 용어 사전 id */
  glossaryId: z4.string().min(1),
  /** 한 줄 쉬운 설명(쉬운 말 규칙, 날짜 넣지 않음) */
  plain: z4.string().min(1),
  scope: z4.strictObject({
    /** 화면 표기 한 줄. 예: '서울 25개 구 전체' */
    label: z4.string().min(1),
    detail: z4.string().min(1).optional(),
    gangnamIncluded: z4.boolean()
  }),
  target: z4.strictObject({
    includes: z4.array(z4.string().min(1)),
    excludes: z4.array(z4.string().min(1))
  }).optional(),
  obligations: z4.array(z4.string().min(1)).optional(),
  effectiveFrom: DateStr3.nullable(),
  /** 정해진 끝이 없으면 null */
  validUntil: DateStr3.nullable(),
  /** 예정된 결정 */
  pending: z4.string().min(1).optional(),
  sources: z4.array(z4.strictObject({ title: z4.string().min(1), url: z4.url(), publishedOn: DateStr3.optional() })).min(1),
  /** 이 내용을 확인한 날 */
  asOf: DateStr3,
  /** 원문(관보·국토교통부·서울시 공고) 대조가 끝나면 true */
  verified: z4.boolean(),
  verifiedOn: DateStr3.optional(),
  verifiedBy: z4.string().min(1).optional(),
  /** 원문 확인이 필요한 할 일만(사실을 적지 않는다) */
  notes: z4.array(z4.string().min(1)).optional()
}).superRefine((r, ctx) => {
  if (r.verified && (!r.verifiedOn || !r.verifiedBy))
    ctx.addIssue({ code: "custom", message: `${r.id}: verified true면 verifiedOn·verifiedBy가 필요해요` });
  if (!r.verified && (r.verifiedOn || r.verifiedBy))
    ctx.addIssue({ code: "custom", message: `${r.id}: verified false인데 verifiedOn·verifiedBy가 있어요` });
  if (r.effectiveFrom && r.validUntil && r.validUntil < r.effectiveFrom)
    ctx.addIssue({ code: "custom", message: `${r.id}: validUntil이 effectiveFrom보다 앞이에요` });
  for (const n of r.notes ?? [])
    if (!n.startsWith("원문 확인 필요"))
      ctx.addIssue({ code: "custom", message: `${r.id}: notes는 "원문 확인 필요: …" 할 일만 적어요` });
});
var RegulationsListSchema = z4.array(RegulationSchema).superRefine((list, ctx) => {
  for (const id of REGULATION_IDS)
    if (list.filter((r) => r.id === id).length !== 1)
      ctx.addIssue({ code: "custom", message: `${id}: 정확히 한 번 있어야 해요` });
});
var RegulationsFileSchema = z4.strictObject({
  source: z4.literal("data-src/regulations.yaml"),
  regulations: RegulationsListSchema
});
function regulationById(file, id) {
  return file?.regulations.find((r) => r.id === id) ?? null;
}

// src/lib/regulationText.ts
var UNVERIFIED_BADGE = "확인 전";
var EXPIRED_SUFFIX = "(기간이 지나 다시 확인이 필요해요)";
function regulationStatus(reg, today) {
  if (reg.effectiveFrom && today < reg.effectiveFrom) return "not-started";
  if (reg.validUntil && today > reg.validUntil) return "expired-unconfirmed";
  return "active";
}
function withExpirySuffix(text, status) {
  return status === "expired-unconfirmed" ? `${text} ${EXPIRED_SUFFIX}` : text;
}

// src/lib/regulationImpact.ts
var LAND_PERMIT_RENTAL_SEVERITY = "block";
function rentalBlockText(reg) {
  const years = (reg.obligations ?? []).map((o) => /(\d+\s*년)\s*동안\s*직접\s*살/.exec(o)?.[1]).find(Boolean);
  return `토지거래허가구역 아파트는 사면 ${years ? `${years} 동안 ` : ""}직접 살아야 해서, 바로 전세·월세를 줄 수 없어요.`;
}
var RENTAL_UNKNOWN_TEXT = "토지거래허가 대상인지 확인하지 못했어요.";
var LIVE_APARTMENT_TEXT = "직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요.";
var officetelText = (reg) => `오피스텔은 ${reg.name} 대상이 아니에요.`;
var AREA_RULES_TEXT = "대출·세금 규칙이 더 엄격하게 적용될 수 있어요. 대출 한도 숫자는 대출 화면의 규칙 배지와 함께 보세요.";
function regulationImpact(input, reg, today) {
  const badge = reg.verified ? null : UNVERIFIED_BADGE;
  if (reg.id !== "land-permit-seoul-apt") return { severity: "none", reasonCode: null, text: AREA_RULES_TEXT, badge };
  if (input.propertyType === "officetel") return { severity: "none", reasonCode: null, text: officetelText(reg), badge };
  const rental = input.usage === "jeonse" || input.usage === "wolse";
  if (!rental)
    return { severity: "none", reasonCode: null, text: input.landPermit.status === "not-applies" ? officetelText(reg) : LIVE_APARTMENT_TEXT, badge };
  const status = regulationStatus(reg, today);
  if (input.landPermit.status === "applies") {
    if (status === "expired-unconfirmed") return { severity: "check", reasonCode: "expired", text: `${rentalBlockText(reg)} ${EXPIRED_SUFFIX}`, badge };
    if (status === "not-started") return { severity: "check", reasonCode: "land-permit-rental", text: rentalBlockText(reg), badge };
    return { severity: LAND_PERMIT_RENTAL_SEVERITY, reasonCode: "land-permit-rental", text: rentalBlockText(reg), badge };
  }
  if (input.landPermit.status === "unknown") return { severity: "check", reasonCode: "land-permit-unknown", text: RENTAL_UNKNOWN_TEXT, badge };
  return { severity: "none", reasonCode: null, text: officetelText(reg), badge };
}

// src/lib/landPermit.ts
var PERMIT_ZONE_RE = /토지거래(계약에\s*관한)?\s*허가/;
function hasPermitZone(zones2) {
  return (zones2 ?? []).some((z10) => PERMIT_ZONE_RE.test(z10));
}
var OTHER_PERMIT_TEXT = "토지이용계획 자료에도 토지거래허가구역 표시가 있어요. 이 자료만으로는 서울 전역 아파트 지정인지 다른 지정인지 알 수 없어요.";
var UNKNOWN_TEXT = "이 필지의 건물 종류를 확인하지 못했어요. 아파트, 그리고 아파트 단지 안의 연립·다세대는 대상이고, 단지 밖의 단독·다세대·상가·빈 땅은 대상이 아니에요.";
function politeObligation(s) {
  return s.replace(/함$/, "해요").replace(/됨$/, "돼요");
}
function appliesText(reg) {
  const ob = reg.obligations?.[0];
  return `이 필지의 아파트는 ${reg.name} 대상이에요. 사려면 먼저 구청 허가가 필요하고${ob ? `, ${politeObligation(ob)}` : "요"}.`;
}
function officetelText2(reg) {
  return `오피스텔은 ${reg.name} 대상이 아니에요.`;
}
function landPermitStatus(input, reg, today) {
  const regStatus = regulationStatus(reg, today);
  const fin = (status, basis, base, other = false) => ({
    status,
    basis,
    otherPermitZone: other,
    text: withExpirySuffix(base, regStatus),
    ...other ? { otherText: OTHER_PERMIT_TEXT } : {},
    regStatus
  });
  const planned = hasPermitZone(input.landUseZones);
  if (planned && input.isApartmentComplexPnu) return fin("applies", "land-use-plan", appliesText(reg));
  if (input.isApartmentComplexPnu) return fin("applies", "complex-list", appliesText(reg));
  if (input.isOfficetelPnu) return fin("not-applies", "officetel-list", officetelText2(reg), planned);
  return fin("unknown", "none", UNKNOWN_TEXT, planned);
}

// src/domain/regulationOf.ts
function regulationOfFor(args) {
  const reg = regulationById(args.regulations, "land-permit-seoul-apt");
  if (!reg) return null;
  const usage = listingUse(args.sections);
  const memo = /* @__PURE__ */ new Map();
  return (complexId, assetType) => {
    const k = `${assetType}|${complexId}`;
    const hit = memo.get(k);
    if (hit) return hit;
    const apt = assetType === "apartment" && args.aptPnu.has(complexId);
    const lp = landPermitStatus({ pnu: "", isApartmentComplexPnu: apt, isOfficetelPnu: assetType === "officetel" }, reg, args.today);
    const imp = regulationImpact({ usage, propertyType: assetType, landPermit: lp }, reg, args.today);
    const out = { severity: imp.severity, text: imp.text, badge: imp.badge, regId: reg.id, landPermit: lp.status };
    memo.set(k, out);
    return out;
  };
}

// src/domain/countData.ts
function prefJudgeDataOf(s, files) {
  const b = files.buildings ?? null;
  const cx = files.complexes;
  const cxSrc = cx.sources[0];
  return {
    station: files.station ? { file: files.station, thresholdM: normalizeStationM(s.preferences?.stationM) } : null,
    buildings: b ? {
      asOf: b.as_of,
      title: "건물 사용승인일(건물 나이 자료)",
      byId: new Map(b.complexes.map((c) => [c.complexId, { approvedDate: c.approvedDate, approvedYear: c.approvedYear }]))
    } : null,
    households: {
      title: "공동주택 단지 정보(세대수)",
      asOf: cxSrc?.fetched_at?.slice(0, 10) ?? null,
      byId: new Map(cx.complexes.map((c) => [c.complex_id, c.households ?? null]))
    }
  };
}
function matchCountDataOf(args) {
  const { sections: s, model, ctx, files, today } = args;
  const memo = /* @__PURE__ */ new Map();
  const apt = (band) => buildRegionsInput({
    band,
    sections: s,
    model,
    ctx,
    complexes: files.complexes,
    estimates: files.estimates,
    rents: files.rents,
    index: files.index,
    gosi: files.gosi,
    today,
    education: files.education
  });
  const inputFor = (t, band) => {
    const k = `${t}|${band}`;
    if (memo.has(k)) return memo.get(k);
    let v = null;
    if (t === "apartment") v = apt(band);
    else if (files.officetel)
      v = buildOfficetelRegionsInput({
        band,
        base: apt("30"),
        sections: s,
        model,
        ctx,
        complexes: files.officetel.complexes,
        estimates: files.officetel.estimates,
        rents: files.officetel.rents
      });
    memo.set(k, v);
    return v;
  };
  const eduFile = files.education;
  let education = null;
  if (eduFile) {
    const base = educationDataOf(eduFile);
    const data = s.preferences?.academyExclude ? { ...base, academyExclude: true } : base;
    const thresholds = {};
    for (const p of eduPrefsOf(s)) thresholds[p.key] = p.threshold;
    education = { data, thresholds };
  }
  const aptPnu = new Set(files.complexes.complexes.filter((c) => c.pnu).map((c) => c.complex_id));
  return {
    inputFor,
    education,
    regulationOf: regulationOfFor({ sections: s, regulations: files.regulations, aptPnu, today }),
    limitRules: maxPurchaseRules(s, model),
    budgetKnown: !!model && model.equityMan > 0,
    estimateAsOf: files.estimates.base_month,
    loanFit: loanFitStateOf(s, model, ctx),
    prefJudge: prefJudgeDataOf(s, files),
    typeLens: files.typeLens ?? null
  };
}
function loanFixedOf(s) {
  const le = s.funding.loanEstimate;
  if (le?.mode !== "fixed") return null;
  const v = le.fixedMan;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}
function loanFitStateOf(s, model, ctx) {
  if (!model || !ctx || !(model.equityMan > 0)) return null;
  const income = s.loanCommon.annualIncomeMan;
  const r = loanFitLimit(
    {
      equityMan: model.equityMan,
      incomeMan: typeof income === "number" && income > 0 ? income : null,
      existing: model.existingInput,
      region: s.mortgage.region ?? "regulated",
      homes: s.mortgage.homes ?? "none_or_disposal",
      rateType: model.rateType,
      termMonths: model.termMonths,
      baseRate: model.baseRate.rate,
      tier: model.mortgageTier,
      fixedLoanMan: loanFixedOf(s),
      notes: [
        ...s.mortgage.region ? [] : [{ key: "loan_fit.region", label: "집이 있는 곳", value: "입력 없음 → 강남구 규제지역(조정대상지역·투기과열지구)" }],
        ...s.mortgage.homes ? [] : [{ key: "loan_fit.homes", label: "지금 가진 집", value: "입력 없음 → 무주택(처분 조건 포함)" }]
      ]
    },
    ctx.rules,
    ctx.asOf
  );
  if (isPending(r)) return { info: null, notReady: LOAN_NOT_READY_TEXT };
  return {
    info: {
      method: r.value.method,
      cashMan: r.value.cashLimitMan,
      loanMan: r.value.loanMan,
      limitMan: r.value.limitMan,
      overRule: r.value.overRule,
      ruleLoanMan: r.value.ruleLoanMan,
      rules: r.trace.rules
    },
    notReady: null
  };
}

// src/engine/matchCount.ts
var val2 = (p, k) => p.fields[k]?.value ?? null;
function mustEduKeys(p) {
  return PREFERENCES.filter((x) => isEduKey(x.id)).map((x) => x.id).filter((id) => {
    const v = val2(p, prefKey(id));
    return !!v && v.selected && v.level === "must";
  });
}
var cache = /* @__PURE__ */ new WeakMap();
function countMatchingComplexes(profile, data) {
  const types = (val2(profile, "listing.assetTypes") ?? ["apartment"]).filter(
    (t) => t === "apartment" || t === "officetel"
  );
  const apt = val2(profile, "regions.band") ?? [];
  const offi = val2(profile, "regions.officetelBand") ?? [];
  const dongs = val2(profile, "conditions.dongs");
  const must = mustEduKeys(profile);
  const prefs = selectedPrefs(profile);
  const chosen = profile.fields["funding.chosen"];
  const lf = data.loanFit ?? null;
  const key = JSON.stringify([types, apt, offi, dongs, prefs, val2(profile, "listing.use"), profile.fields["price.limit"]?.locked ?? false, chosen?.locked ? chosen.value : null, lf ? [lf.info?.limitMan ?? null, lf.info?.method ?? null, lf.notReady] : null]);
  let m2 = cache.get(data);
  if (!m2) {
    m2 = /* @__PURE__ */ new Map();
    cache.set(data, m2);
  }
  const hit = m2.get(key);
  if (hit) return hit;
  let limitKnown = false;
  let parts = 0;
  for (const t of types)
    for (const band of t === "apartment" ? apt : offi) {
      const input = data.inputFor(t, band);
      if (!input) continue;
      parts++;
      const dep = input.mode === "jeonse" || input.mode === "wolse" || t === "officetel";
      if ((dep ? input.equityMan ?? null : input.maxPriceMan ?? input.equityMan ?? null) !== null) limitKnown = true;
    }
  const all = classifyAll(profile, data);
  const dongSet = dongs && dongs.length ? new Set(dongs) : null;
  const byDongMap = /* @__PURE__ */ new Map();
  const byStatus = countByStatus(all.value, dongs);
  for (const [id, r] of Object.entries(all.value.byId)) {
    if (r.status !== "green") continue;
    const b = all.value.meta[id]?.bjd ?? "";
    if (dongSet && !dongSet.has(b)) continue;
    byDongMap.set(b, (byDongMap.get(b) ?? 0) + 1);
  }
  const byDong = {};
  let total = 0;
  for (const [b, n] of [...byDongMap.entries()].sort(([a], [c]) => a.localeCompare(c))) {
    byDong[b] = n;
    total += n;
  }
  const out = {
    value: { total, byDong, byStatus, countWithLoan: byStatus.green + byStatus.blue },
    trace: {
      formula: "단지 조건 비교(신호등)가 초록인 단지 수(평형대마다 판정해 가장 좋은 결과, 같은 단지는 한 번)",
      rules: all.trace.rules,
      assumptions: [
        { key: "types", label: "집 종류", value: types.join("·") },
        { key: "bands", label: "평형대", value: [...types.includes("apartment") ? apt : [], ...types.includes("officetel") ? offi : []].join("·") },
        { key: "dongs", label: "관심 동", value: dongSet ? `${dongSet.size}개 동` : "강남구 전체" },
        { key: "must", label: "선호 조건 '꼭'", value: must.length ? must.join("·") : "없음" }
      ],
      warnings: parts > 0 && !limitKnown ? [{ code: "limit_unknown", message: "가격 기준(최대 매입가·보유 자산)이 없어 조건에 맞는 단지를 세지 않았어요" }] : parts === 0 ? [{ code: "no_data", message: "지역 자료를 아직 받지 않았어요" }] : []
    }
  };
  m2.set(key, out);
  return out;
}

// src/lib/prosConsCopy.ts
var PROS_CONS_COPY = {
  /** 접히는 섹션 제목(글자 예산 제목 12자 — 전체 이름은 펼친 첫 줄) */
  title: "좋은 점·아쉬운 점",
  fullName: "내 조건으로 본 좋은 점·아쉬운 점",
  good: "좋은 점",
  short: "아쉬운 점",
  rules: "알아 둘 규칙",
  must: "(꼭)",
  more: (n) => `${n}줄 더 보기`,
  undetermined: (labels) => `판정하지 않은 조건: ${labels.join(", ")}`,
  footer: "내가 고른 조건과 비교한 사실이에요. 좋은 단지인지는 정하지 않아요.",
  noConditions: "조건을 넣으면 비교해 드려요",
  addConditions: "조건 넣기",
  noBudget: "예산을 넣으면 가격도 비교해요",
  noGood: "내 조건에 맞는 항목이 아직 없어요",
  noShort: "내 조건에서 아쉬운 항목이 없어요",
  sourcePrefix: "출처: ",
  asOfPrefix: "기준일 ",
  openSource: "근거 보기",
  /** 머리 요약(숫자는 data-role="name"으로 글자 예산 밖) */
  headParts: { good: "좋은 점", short: "아쉬운 점", rules: "알아 둘 규칙" },
  // ── 줄 ──
  priceCash: (range) => `내 돈으로 볼 수 있는 값 안이에요(추정 ${range})`,
  priceLimit: (range) => `내 가격 기준 안이에요(추정 ${range})`,
  priceFunds: (range) => `필요한 내 돈이 보유 자산 안이에요(필요한 내 돈 ${range})`,
  priceLoan: (cash, loan) => `대출 추정을 더하면 값 안이에요(내 돈 ${cash} + 대출 추정 ${loan})`,
  pricePartial: (range) => `추정 범위가 내 기준에 걸쳐 있어요${range ? `(추정 ${range})` : ""}`,
  pricePartialFunds: (range) => `필요한 내 돈 범위가 보유 자산에 걸쳐 있어요${range ? `(필요한 내 돈 ${range})` : ""}`,
  priceNoLoan: (range) => `추정 범위가 내 돈보다 높고, 대출을 더한 계산은 하지 못했어요${range ? `(추정 ${range})` : ""}`,
  priceFailLoan: (low) => `대출 추정을 더해도 값 밖이에요${low ? `(추정 아래쪽 ${low})` : ""}`,
  priceFailLimit: (low) => `추정 범위가 내 가격 기준 밖이에요${low ? `(추정 아래쪽 ${low})` : ""}`,
  priceFailFunds: (low) => `필요한 내 돈이 보유 자산보다 많아요${low ? `(가장 적게 ${low})` : ""}`,
  bandPass: (label, n) => n && n > 0 ? `고른 평형대(${label}) 최근 3년 매매 ${n.toLocaleString("ko-KR")}건` : `고른 평형대(${label}) 거래 기록이 최근 3년에 있어요`,
  bandFail: (label) => `고른 평형대(${label}) 거래가 최근 3년 없어요`,
  officetelBandPass: (label) => `고른 오피스텔 면적(${label}) 거래 기록이 최근 3년에 있어요`,
  officetelBandFail: (label) => `고른 오피스텔 면적(${label}) 거래가 최근 3년 없어요`,
  // ── 출처 이름 ──
  priceSource: "추정 시세(국토교통부 아파트 매매 실거래가로 계산)",
  officetelPriceSource: "추정 시세(국토교통부 오피스텔 매매 실거래가로 계산)",
  loanSource: "대출 추정(주택담보대출 규칙 — 확인 전)",
  tradeSource: "국토교통부 아파트 매매 실거래가",
  officetelTradeSource: "국토교통부 오피스텔 매매 실거래가",
  regulationSource: "규제 지정 정보(regulations.yaml, 언론 보도 기준)",
  educationSource: "교육 시설 자료",
  // ── 판정하지 않은 조건 이름 ──
  undeterminedPrice: "가격(추정 시세 없음)",
  undeterminedBand: "평형대"
};
var PLAN_OUTLOOK_COPY = {
  title: "계획대로 되면",
  what: (kind, name) => `어떤 사업: ${kind}(${name})`,
  /** 화면: 이름은 data-role="name"으로 따로 감싼다 */
  whatLead: (kind) => `어떤 사업: ${kind}`,
  now: (cur, total, stage) => `지금: ${cur}/${total}단계 ${stage}`,
  left: (n) => n > 0 ? `남은 단계 ${n}개` : "마지막 단계예요",
  numbersLead: "계획 숫자: ",
  distance: (m2) => `구역까지 직선 ${m2.toLocaleString("ko-KR")}m`,
  inside: "이 단지가 구역 안에 있어요",
  // DS10 S8(D536) 이름 "계획대로 지어지면" → "미래 모습"
  view3d: "미래 모습 3D로 보기",
  viewPlan: "미래 모습 지도에서 보기",
  plain: "쉽게 말하면 보기",
  card: "사업 카드 보기",
  pending: "계획 숫자가 아직 정리되지 않았어요",
  footer: "계획은 바뀔 수 있어요. 언제 끝날지는 알 수 없어요.",
  /** 머리 요약: "은마아파트 재건축 · 2/13단계"(+ " 외 n곳") */
  head: (name, cur, total, more) => `${name}${cur && total ? ` · ${cur}/${total}단계` : ""}${more > 0 ? ` 외 ${more}곳` : ""}`,
  noPage: "원문 쪽"
};
var FACTS_FOR_AI_NOTE = "가격은 사용자 앱에서만 판정돼요";
var FACTS_FOR_AI_TOOL_LINE = "이 사실을 바탕으로 판단은 대화에서 해 주세요.";

// src/domain/prosConsRules.ts
var EDU_SOURCE = {
  elementary: "zones",
  elementary_walk: "schools",
  middle_walk: "schools",
  academy: "academies",
  library: "libraries"
};
var MONEY = String.raw`−?[\d,]+(?:억(?: [\d,]+만)?|만|원)`;
var RANGE_RE = new RegExp(`(${MONEY})~(${MONEY})`);
var MONEY_RE = new RegExp(MONEY);
function rangeInFact(fact) {
  const m2 = RANGE_RE.exec(fact);
  return m2 ? `${m2[1]}~${m2[2]}` : null;
}
function firstMoneyInFact(fact) {
  return MONEY_RE.exec(fact)?.[0] ?? null;
}
var asOfInSource = (s) => /기준일 ([\d-]+)/.exec(s ?? "")?.[1] ?? null;
var sourceName = (s) => (s ?? "").replace(/^출처:\s*/, "").replace(/\s*·\s*기준일 [\d-]+/, "").trim();
function priceLine(r, i, f) {
  const range = rangeInFact(i.fact);
  const funds = r.priceBasis === "fundsNeeded";
  const blueMode = r.loan !== void 0;
  const base = {
    key: "price",
    source: f.assetType === "officetel" ? PROS_CONS_COPY.officetelPriceSource : PROS_CONS_COPY.priceSource,
    asOf: f.estimateAsOf ?? null,
    money: true,
    ...i.ruleIds?.length ? { ruleKeys: [...i.ruleIds] } : {}
  };
  if (i.verdict === "pass") {
    if (i.viaLoan && r.loan) return { to: "good", line: { ...base, text: PROS_CONS_COPY.priceLoan(man2(r.loan.cashMan), man2(r.loan.loanMan)), loanRules: true } };
    const text = funds ? PROS_CONS_COPY.priceFunds(range ?? "") : blueMode ? PROS_CONS_COPY.priceCash(range ?? "") : PROS_CONS_COPY.priceLimit(range ?? "");
    return { to: "good", line: { ...base, text } };
  }
  if (i.verdict === "partial") {
    if (/보증금이 추정 시세 이상/.test(i.fact)) return { to: "short", line: { ...base, text: i.fact } };
    if (blueMode && !r.loan) return { to: "short", line: { ...base, text: PROS_CONS_COPY.priceNoLoan(range) } };
    return { to: "short", line: { ...base, text: funds ? PROS_CONS_COPY.pricePartialFunds(range) : PROS_CONS_COPY.pricePartial(range), ...blueMode ? { loanRules: true } : {} } };
  }
  if (i.verdict === "fail") {
    const low = firstMoneyInFact(i.fact);
    const text = funds ? PROS_CONS_COPY.priceFailFunds(low) : blueMode ? PROS_CONS_COPY.priceFailLoan(low) : PROS_CONS_COPY.priceFailLimit(low);
    return { to: "short", line: { ...base, text, ...blueMode && r.loan ? { loanRules: true } : {} } };
  }
  return "undetermined";
}
function bandLineOf(r, i, f) {
  const label = bandLabel(r.band ?? "");
  const off = f.assetType === "officetel";
  const base = { key: "band", source: off ? PROS_CONS_COPY.officetelTradeSource : PROS_CONS_COPY.tradeSource, asOf: f.tradeAsOf ?? null };
  if (i.verdict === "pass") return { to: "good", line: { ...base, text: off ? PROS_CONS_COPY.officetelBandPass(label) : PROS_CONS_COPY.bandPass(label, f.bandSales ?? null) } };
  if (i.verdict === "fail") return { to: "short", line: { ...base, text: off ? PROS_CONS_COPY.officetelBandFail(label) : PROS_CONS_COPY.bandFail(label) } };
  return "undetermined";
}
var prefBody = (fact) => {
  const k = fact.indexOf(": ");
  return k >= 0 ? fact.slice(k + 2) : fact;
};
function prefLine(i, f) {
  if (i.verdict === "unknown") return "undetermined";
  const id = i.key.slice("pref.".length);
  const label = PREFERENCES.find((p) => p.id === id)?.label ?? id;
  const body = prefBody(i.fact);
  const eduKey = EDU_SOURCE[id];
  const edu = eduKey ? f.educationSources?.[eduKey] ?? null : null;
  const line = {
    key: i.key,
    // P47 판정 항목(역·신축·대단지)은 본문이 조건 이름을 담고 있어 그대로, 교육 항목은 "이름: 본문"(FitWhy 교육 줄 문구 그대로)
    text: i.source ? body : `${label}: ${body}`,
    source: i.source ? sourceName(i.source) : edu?.name ?? PROS_CONS_COPY.educationSource,
    asOf: i.source ? asOfInSource(i.source) : edu?.as_of ?? null,
    ...i.level === "must" ? { must: true } : {}
  };
  return { to: i.verdict === "pass" ? "good" : "short", line };
}
function regulationLine(i, f) {
  const m2 = /\((확인 전)\)$/.exec(i.fact);
  const badge = m2 ? UNVERIFIED_BADGE : null;
  const raw = m2 ? i.fact.slice(0, m2.index) : i.fact;
  const text = raw.endsWith(".") ? raw : `${raw}.`;
  const live = text === LIVE_APARTMENT_TEXT;
  if (i.verdict === "pass" && !live) return null;
  return {
    key: "regulation",
    text,
    source: PROS_CONS_COPY.regulationSource,
    asOf: f.regulation?.asOf ?? null,
    ...badge ? { badge } : {},
    ...f.regulation?.docId ? { link: { kind: "regulation", docId: f.regulation.docId } } : {}
  };
}
var rank = (l) => l.must ? 0 : l.key === "price" ? 1 : l.key === "band" ? 2 : 3;
var sortLines = (ls) => ls.map((l, n) => ({ l, n })).sort((a, b) => rank(a.l) - rank(b.l) || a.n - b.n).map((x) => x.l);
function prosConsOf(result, facts) {
  const out = { good: [], short: [], rules: [], undetermined: [], noBudget: false };
  if (!result) return out;
  out.noBudget = result.items.some((i) => i.key === "budget");
  for (const i of result.items) {
    if (i.key === "grade" || i.key === "budget") continue;
    if (i.key === "regulation") {
      const l = regulationLine(i, facts);
      if (l) out.rules.push(l);
      continue;
    }
    if (i.key === "price" && out.noBudget) continue;
    const r = i.key === "price" ? priceLine(result, i, facts) : i.key === "band" ? bandLineOf(result, i, facts) : prefLine(i, facts);
    if (r === "undetermined") {
      const name = i.key === "price" ? PROS_CONS_COPY.undeterminedPrice : i.key === "band" ? PROS_CONS_COPY.undeterminedBand : PREFERENCES.find((p) => p.id === i.key.slice("pref.".length))?.label ?? i.key;
      if (!out.undetermined.includes(name)) out.undetermined.push(name);
      continue;
    }
    out[r.to].push(r.line);
  }
  out.good = sortLines(out.good);
  out.short = sortLines(out.short);
  return out;
}
var PROS_CONS_RULE_IDS = ["price", "band", ...PREFERENCES.filter((p) => p.judgeable).map((p) => `pref.${p.id}`), "regulation"];
var moneyFree = (ls) => ls.filter((l) => !l.money);

// src/config/colors.ts
var fitStatus = {
  match: { fill: "#0ca30c", icon: "✓", ink: "#ffffff", label: "내 돈으로 맞아요" },
  /**
   * P46 D116 파랑 "대출을 더하면 맞아요". 흰 바탕 대비 5.1:1, 신호등 4색·사업 구역 #5d34a9·지구단위계획구역 #6250d6·
   * 브랜드 하늘색 #4ab2e6과 ΔE2000 15 이상(가장 가까운 지구단위계획구역 17.1), 적록색약 모의에서 초록과 ΔE 28.7(tests/p46-colors).
   * 아이콘 ₩(대출 = 돈)으로 색 말고도 구분한다.
   */
  blue: { fill: "#0b6fc6", icon: "₩", ink: "#ffffff", label: "대출을 더하면 맞아요" },
  check: { fill: "#fab219", icon: "!", ink: "#0b0b0b", label: "확인이 필요해요" },
  outside: { fill: "#d03b3b", icon: "✕", ink: "#ffffff", label: "조건 밖이에요" },
  // F-1: 흰 아이콘(#ffffff)은 #898781 위에서 대비 3.6:1로 3:1을 넘어 그대로 둔다(pickInk는 #0b0b0b가 더 큼 — 보고서 표)
  noData: { fill: "#898781", icon: "?", ink: "#ffffff", label: "판단할 자료가 없어요" }
};
var buildingAge = {
  brown: ["#c9975f", "#9a5f2e", "#5e3415"],
  red: ["#ee8a84", "#c8382f", "#7c1d17"]
};
var ageStatus = {
  young: { fill: buildingAge.brown[0], icon: "1" },
  remodel: { fill: buildingAge.brown[1], icon: "2" },
  rebuild: { fill: buildingAge.brown[2], icon: "3" },
  unknown: { fill: fitStatus.noData.fill, icon: "?" }
};
var zones = {
  urbanProject: { stroke: "#eb6834", fill: "#eb6834", fillOpacity: 0.15, line: "solid" },
  deemedZone: { stroke: "#13865f", fill: "#1baf7a", fillOpacity: 0.15, line: "solid", hatch: 45 },
  districtUnit: { stroke: "#6250d6", fill: null, line: "dashed" }
};
var gosiLink = { included: "solid", maybe: "dashed", reference: "dotted-thin" };
var INK_LIGHT = "#ffffff";
var building3d = {
  base: { fill: "#d6d4cf", alpha: 1, label: "일반 건물" },
  futureA: { fill: "#5fb4ea", alpha: 0.55, label: "미래 건물 후보 A(반투명 하늘색)" },
  futureB: { fill: "#ffffff", alpha: 0.7, label: "미래 건물 후보 B(반투명 흰색)" },
  demolish: { fill: "#d6d4cf", alpha: 0.35, label: "철거될 건물(흐리게)" }
};
var futurePlan = { line: "#1f6ea8", label: "미래(계획) 점선" };
var brokerDot = { fill: "#55534e", ring: INK_LIGHT };

// src/config/mapStyles.ts
var ZONE_STYLE = {
  urbanProject: {
    label: "도시계획사업",
    stroke: zones.urbanProject.stroke,
    width: 2,
    fill: zones.urbanProject.fill,
    fillOpacity: zones.urbanProject.fillOpacity,
    shape: zones.urbanProject.line,
    hatch: null
  },
  deemedZone: {
    label: "의제처리구역",
    stroke: zones.deemedZone.stroke,
    width: 2,
    fill: zones.deemedZone.fill,
    fillOpacity: zones.deemedZone.fillOpacity,
    shape: zones.deemedZone.line,
    hatch: { imageId: "zone-deemed-hatch", color: zones.deemedZone.stroke, angle: zones.deemedZone.hatch, size: 10, lineWidth: 2, alpha: 0.55 }
  },
  districtUnit: {
    label: "지구단위계획구역",
    stroke: zones.districtUnit.stroke,
    width: 2,
    fill: zones.districtUnit.fill,
    fillOpacity: 0,
    shape: zones.districtUnit.line,
    hatch: null
  }
};
var GOSI_LINK_STYLE = {
  included: { label: "포함", note: "고시의 필지 목록에 있어요", width: 1.5, shape: gosiLink.included },
  maybe: { label: "포함될 수 있음", note: "포함될 수 있음은 지도에서 겹쳐 본 결과라 확인이 필요해요", width: 1.5, shape: gosiLink.maybe },
  reference: { label: "참고", note: "고시에 대표 지번만 적혀 있어 참고로 보여요", width: 1, shape: gosiLink.reference }
};
var FUTURE_STYLE = {
  fill: building3d.futureA.fill,
  fillOpacity: 0.45,
  line: futurePlan.line,
  lineWidth: 2,
  shape: "dashed",
  demolishFill: building3d.demolish.fill,
  demolishOpacity: 0.25
};
var BROKER_DOT_STYLE = { fill: brokerDot.fill, ring: brokerDot.ring };

// src/domain/projectStages.ts
var 정비 = [
  { name: "정비계획 입안·주민공람", aliases: ["정비계획 입안", "주민공람"] },
  { name: "정비구역 지정·정비계획 결정", aliases: ["정비구역 지정", "정비계획 결정"] },
  { name: "조합설립인가" },
  { name: "사업시행인가" },
  { name: "관리처분인가" },
  { name: "이주·철거", aliases: ["이주", "철거"] },
  { name: "착공" },
  { name: "준공" }
];
var PROJECT_STAGES = {
  // 옛 이름(○○진단, 2025년 법 개정 전 이름)은 금지어 검사(src/lib/wording.ts)에 걸리는 말이 들어 있어 다른 이름에 넣지 않았다 — 사업 파일에는 '재건축진단'으로 적는다
  재건축: [{ name: "재건축진단" }, ...정비],
  재개발: 정비,
  도시계획시설: [
    { name: "도시계획시설 결정", aliases: ["결정고시"] },
    { name: "실시계획 인가" },
    { name: "착공" },
    { name: "준공" }
  ],
  지구단위계획: [
    { name: "지구단위계획 입안·주민공람", aliases: ["입안", "주민공람"] },
    { name: "지구단위계획 결정", aliases: ["결정고시", "지구단위계획 결정(변경)"] }
  ],
  기타: [
    { name: "계획 공람", aliases: ["주민공람", "열람공고"] },
    { name: "계획 결정·인가", aliases: ["결정고시", "인가고시"] },
    { name: "착공" },
    { name: "준공" }
  ]
};

// src/features/map/future/ids.ts
var NEARBY_M = 1e3;

// src/features/map/future/model.ts
function drawableProjects(file) {
  return (file?.projects ?? []).filter((p) => !p.rights_hold);
}
var M_PER_DEG_LAT = 111320;
function inRing(x, y, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi = 0, yi = 0] = r[i];
    const [xj = 0, yj = 0] = r[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function distanceToZoneM(point, zone) {
  const [lon, lat] = point;
  const kx = M_PER_DEG_LAT * Math.cos(lat * Math.PI / 180);
  const ky = M_PER_DEG_LAT;
  let best = Infinity;
  for (const poly of zone) {
    const outer = poly[0];
    if (!outer) continue;
    if (inRing(lon, lat, outer) && !poly.slice(1).some((h) => inRing(lon, lat, h))) return 0;
    for (const r of poly)
      for (let i = 0; i < r.length - 1; i++) {
        const [ax = 0, ay = 0] = r[i];
        const [bx = 0, by = 0] = r[i + 1];
        best = Math.min(best, segDist(lon * kx, lat * ky, ax * kx, ay * ky, bx * kx, by * ky));
      }
  }
  return Number.isFinite(best) ? best : null;
}
function nearbyFutureProjects(point, projects, limitM = NEARBY_M) {
  return projects.map((p) => ({ project: p, d: distanceToZoneM(point, p.zone) })).filter((x) => x.d !== null && x.d <= limitM).sort((a, b) => a.d - b.d || (a.project.id < b.project.id ? -1 : 1)).map((x) => ({ project: x.project, distanceM: Math.round(x.d / 10) * 10 }));
}
function pageLink(url, page) {
  const pageText = `원문 ${page}쪽`;
  if (!url) return { href: null, pageText, pdf: false };
  const pdf = /\.pdf($|[?#])/i.test(url);
  return { href: pdf ? `${url.split("#")[0]}#page=${page}` : url, pageText, pdf };
}
function stageLine(kind, index) {
  const list = PROJECT_STAGES[kind] ?? [];
  return list.map((s, i) => ({ name: s.name, state: i < index ? "done" : i === index ? "current" : "todo" }));
}

// src/features/map/future/cardModel.ts
var NUMBER_UNIT = { max_floors: "층", height_m: "m", far_percent: "%", bcr_percent: "%", households: "세대", area_m2: "㎡" };
var fmtNum = (v, unit) => `${v.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}${unit}`;

// src/domain/planOutlook.ts
var PLAN_NUMBER_KEYS = ["max_floors", "households", "far_percent", "area_m2"];
var PLAN_NUMBER_LABEL = { max_floors: "최고", households: "", far_percent: "용적률", area_m2: "구역 면적" };
function numberOf(key, n) {
  const label = PLAN_NUMBER_LABEL[key];
  const v = fmtNum(n.value, NUMBER_UNIT[key]);
  const l = pageLink(n.url, n.page);
  return {
    key,
    text: label ? `${label} ${v}` : v,
    value: n.value,
    page: n.page,
    source: n.source,
    href: l.href,
    pageText: l.pageText,
    ...n.note ? { note: n.note } : {}
  };
}
function planReadyOf(p, distanceM, inside = distanceM === 0) {
  const list = stageLine(p.kind, p.stage_index);
  const total = list.length;
  const current = p.stage_index + 1;
  return {
    kind: "ready",
    id: p.id,
    name: p.name,
    projectKind: p.kind,
    inside,
    distanceM,
    stage: total > 0 && current >= 1 && current <= total ? { current, total, name: p.stage, left: total - current } : null,
    numbers: PLAN_NUMBER_KEYS.flatMap((k) => p.numbers[k] ? [numberOf(k, p.numbers[k])] : []),
    sources: p.sources.map((s) => ({ id: s.id, title: s.title, gosiNo: s.gosi_no, date: s.date })),
    zone: p.zone,
    review: p.review.status
  };
}
function insideProjectOf(items) {
  const x = items.find((i) => i.inside);
  if (!x) return null;
  const st = x.kind === "ready" ? x.stage : null;
  return { name: x.name, stage: st ? `${st.current}/${st.total}단계 ${st.name}` : null };
}
function planOutlook(point, file, pendingZones = []) {
  if (!point) return [];
  const ready = nearbyFutureProjects(point, drawableProjects(file)).map(
    (x) => planReadyOf(x.project, x.distanceM, distanceToZoneM(point, x.project.zone) === 0)
  );
  const pending = pendingZones.flatMap((z10) => {
    const d = distanceToZoneM(point, z10.zone);
    return d !== null && d <= NEARBY_M ? [{ kind: "pending", id: z10.id, name: z10.name, inside: d === 0, distanceM: Math.round(d / 10) * 10 }] : [];
  });
  return [...ready, ...pending].sort((a, b) => a.distanceM - b.distanceM || (a.kind === b.kind ? 0 : a.kind === "ready" ? -1 : 1) || (a.id < b.id ? -1 : 1));
}

// src/engine/areaInfo.ts
function sortBands(bands) {
  const set2 = new Set(bands);
  return AREA_BANDS.filter((b) => set2.has(b));
}

// src/lib/areaInfoCopy.ts
function areaSummary(head) {
  if (!head) return void 0;
  const bands = sortBands(head.bands);
  if (bands.length) {
    const names = bands.map((b) => AREA_BAND_LABEL[b]);
    return `매매된 평형대 ${names.length >= 3 ? `${names[0]}~${names[names.length - 1]}` : names.join("·")}`;
  }
  return head.kapt ? "최근 3년 매매 없음" : void 0;
}

// src/config/regulationLinks.ts
var REGULATION_DOC_LINKS = {
  // D6: 국토교통부공고 제2025-1219호 "토지거래허가구역 지정: 서울 전역 아파트"(notices·gosi 제목, 효력 2025-10-20~2026-12-31)
  D6: "land-permit-seoul-apt",
  // D7: 국토교통부공고 제2025-1223호 "조정대상지역 지정"(notices·gosi 제목 "조정대상지역 지정: 서울 25개 구")
  D7: "adjusted-area",
  // D8: 국토교통부 보도참고자료(2026-06-30) "투기과열지구 지정 현황: 서울 25개 구"
  D8: "overheated-district"
  // 연결하지 않는 것: D5(압구정 아파트지구 토지거래허가구역 재지정 — 서울 전역 지정과 다른 동 단위 지정),
  // D10(대치동 개발행위허가 제한). 이 둘은 원래 화면 그대로.
};
function docIdForRegulation(id) {
  const hit = Object.entries(REGULATION_DOC_LINKS).find(([, v]) => v === id);
  if (!hit) throw new Error(`regulationLinks: ${id}에 연결된 문서가 없어요`);
  return hit[0];
}

// src/domain/typeLensData.ts
function typeLensDataOf(points, future) {
  if (!points || !future) return null;
  const pointIds = /* @__PURE__ */ new Set();
  const redevelopment = /* @__PURE__ */ new Set();
  for (const [id, p] of Object.entries(points.points)) {
    if (!p) continue;
    pointIds.add(id);
    if (insideProjectOf(planOutlook([p.lng, p.lat], future))) redevelopment.add(id);
  }
  return { redevelopment, pointIds };
}

// src/domain/media.ts
var NEARBY_RENDERINGS_MAX = 3;
var roundTo100m = (m2) => Math.max(100, Math.round(m2 / 100) * 100);
function nearbyRenderingsOf(items, projects) {
  const byId = new Map(projects.map((p) => [p.id, p]));
  return items.flatMap((i) => {
    if (i.kind !== "ready") return [];
    const p = byId.get(i.id);
    return p && p.renderings.length ? [{ projectId: p.id, projectName: p.name, inside: i.inside, distanceM: i.inside ? 0 : i.distanceM, renderings: p.renderings }] : [];
  }).sort((a, b) => a.distanceM - b.distanceM || (a.projectId < b.projectId ? -1 : 1)).slice(0, NEARBY_RENDERINGS_MAX);
}
var MEDIA_TOOL_LINE = "조감도는 계획 초안이라 실제와 다를 수 있다고 사용자에게 알려 주세요.";

// src/engine/facts/records.ts
function basicRecord(id, d) {
  const b = d.buildings?.complexes.find((x) => x.complexId === id) ?? null;
  const bSrc = d.buildings ? [{ title: "건물 나이(complex-buildings.json)", url: null, asOf: d.buildings.as_of }] : [];
  const apt = d.complexes.complexes.find((c) => c.complex_id === id);
  if (apt) {
    const year = b?.approvedYear ?? apt.build_year ?? null;
    return {
      id,
      name: apt.name,
      dong: apt.dong_name,
      dongCode: apt.bjd_code,
      kind: "아파트",
      builtYear: year,
      builtYearBasis: b?.approvedYear ? "대표 사용승인일" : apt.build_year ? "실거래 건축연도" : null,
      households: apt.households,
      buildings: apt.buildings,
      sources: [...d.complexes.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc]
    };
  }
  const off = d.officetels?.complexes.find((c) => c.officetel_id === id);
  if (off) {
    const year = b?.approvedYear ?? off.build_year ?? null;
    return {
      id,
      name: off.name,
      dong: off.dong_name,
      dongCode: off.bjd_code,
      kind: "오피스텔",
      builtYear: year,
      builtYearBasis: b?.approvedYear ? "대표 사용승인일" : off.build_year ? "실거래 건축연도 최빈값" : null,
      households: null,
      buildings: null,
      sources: [...d.officetels.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc]
    };
  }
  return null;
}
function transitRecord(id, f) {
  if (!f) return null;
  const r = f.complexes[id];
  const head = { method: f.method, from: f.from, to: f.to, walk_m_per_min: f.walk_m_per_min };
  if (!r) return { available: false, ...head, stations: [], beyond_2km: false, reason: "no_location" };
  return { available: true, ...head, stations: r.stations.map((s) => ({ name: s.name, line: s.line, m: s.m, min: s.min })), beyond_2km: r.beyond_2km };
}
function landPriceRecord(id, f) {
  if (!f) return null;
  const c = f.complexes[id];
  const pts = c?.rep_pnu ? f.parcels[c.rep_pnu] ?? [] : [];
  return {
    available: pts.length > 0,
    years: pts.length ? { from: pts[0].year, to: pts[pts.length - 1].year } : null,
    source: { org: f.source.publisher, dataset_id: f.source.dataset_id },
    url: f.source.page_url,
    verified: f.source.verified
  };
}
function mediaRecord(id, floorplans, future, planItems) {
  return {
    floorplans: (floorplans?.complexes[id] ?? []).map((f) => ({ exclusive_m2: f.exclusive_m2, source_org: f.source_org, source_url: f.source_url, confirmed: f.confirmed })),
    nearby_renderings: nearbyRenderingsOf(planItems, future?.projects ?? []).flatMap(
      (n) => n.renderings.map((r) => ({
        project_id: n.projectId,
        project_name: n.projectName,
        distance_m: n.inside ? 0 : roundTo100m(n.distanceM),
        inside: n.inside,
        source_org: r.publisher,
        source_url: r.url,
        confirmed: r.confirmed ?? true
      }))
    )
  };
}
function planMassingRecords(planItems, planModels) {
  const ix = new Map((planModels?.projects ?? []).map((e) => [e.project, e]));
  return planItems.map((p) => {
    const e = ix.get(p.id);
    return e ? { project_id: p.id, project_name: p.name, available: true, lod: e.lod, plan_stage: e.plan_stage, building_count: e.building_count, tower_count: e.tower_count, max_floors: e.max_floors, floors_by_source: e.floors_by_source, confirmed: e.confirmed, sources: e.sources } : { project_id: p.id, project_name: p.name, available: false, lod: 0, plan_stage: null, building_count: null, tower_count: null, max_floors: null, floors_by_source: null, confirmed: null, sources: [] };
  });
}

// src/domain/linkCount.ts
function sectionsFromEntries(entries) {
  let s = emptySections();
  for (const [key, e] of Object.entries(entries)) {
    const d = fieldDef(key);
    if (d) s = d.write(s, e.value);
  }
  return s;
}
function profileFromEntries(entries, s, now) {
  const p = profileFromSections(s, { now, batchId: "mcp", note: false });
  const fields = { ...p.fields };
  for (const [key, e] of Object.entries(entries)) {
    const f = fields[key];
    if (!f) continue;
    fields[key] = { ...f, source: e.s, locked: e.s === "user", confirmed: e.s === "user" };
  }
  return applyDerive({ ...p, fields }, { now }).profile;
}
function fitDataOf(s, data) {
  const model = computeFunding(s, { rules: data.rules, asOf: data.today, rates: data.rates, products: data.products });
  return matchCountDataOf({
    sections: s,
    model,
    ctx: { rules: data.rules, asOf: data.today, rates: data.rates, indices: data.indices },
    // P55 유형 칩 '정비사업 진행 단지' 자료(앱과 같은 대표점 × 계획 사업 — 자료 묶음마다 한 번)
    files: { ...data.files, typeLens: typeLensOfData(data) },
    today: data.today
  });
}
var lensMemo = /* @__PURE__ */ new WeakMap();
function typeLensOfData(data) {
  const key = data.points ?? null;
  if (!key) return null;
  if (!lensMemo.has(key)) lensMemo.set(key, typeLensDataOf(data.points, data.future ?? null));
  return lensMemo.get(key) ?? null;
}
var YELLOW_BY_BUDGET = (items) => items.some((i) => i.key === "budget" && i.verdict === "unknown");
function countForEntries(entries, data, opts2 = {}) {
  const now = opts2.now ?? `${data.today}T00:00:00.000Z`;
  const s0 = sectionsFromEntries(entries);
  const s = typeof opts2.stationM === "number" ? { ...s0, preferences: { ...s0.preferences, stationM: opts2.stationM } } : s0;
  const profile = profileFromEntries(entries, s, now);
  const fit = fitDataOf(s, data);
  const all = classifyAll(profile, fit).value;
  const dong = opts2.dong ?? null;
  const mc = countMatchingComplexes(profile, fit).value;
  const counts = dong ? countByStatus(all, [dong]) : mc.byStatus;
  let yellow = 0;
  const dongSet = dong ? /* @__PURE__ */ new Set([dong]) : null;
  const interest = profile.fields["conditions.dongs"]?.value ?? null;
  const interestSet = !dong && interest && interest.length ? new Set(interest) : null;
  for (const [id, r] of Object.entries(all.byId)) {
    const b = all.meta[id]?.bjd ?? "";
    if (dongSet && !dongSet.has(b)) continue;
    if (interestSet && !interestSet.has(b)) continue;
    if (r.status === "yellow" && YELLOW_BY_BUDGET(r.items)) yellow++;
  }
  return {
    scope: dong ?? "gu",
    scopeName: dong ? dongNameOf(dong) ?? dong : "강남구 전체",
    counts,
    labels: { ...FIT_TEXT },
    becauseOfEmpty: { yellow, gray: 0, fields: yellow ? [conditionLabel("funding.totalAssetsMan")] : [] },
    total: FIT_STATUSES.reduce((a, k) => a + counts[k], 0),
    countWithLoan: counts.green + counts.blue
  };
}
var aiLine = (l) => ({ text: l.text, source: l.source, as_of: l.asOf, ...l.must ? { must: true } : {}, ...l.badge ? { badge: l.badge } : {} });
function complexFactsForAi(id, entries, data, opts2 = {}, onContext) {
  const now = opts2.now ?? `${data.today}T00:00:00.000Z`;
  const s0 = sectionsFromEntries(entries);
  const s = typeof opts2.stationM === "number" ? { ...s0, preferences: { ...s0.preferences, stationM: opts2.stationM } } : s0;
  const profile = profileFromEntries(entries, s, now);
  const all = classifyAll(profile, fitDataOf(s, data)).value;
  const r = all.byId[id];
  const meta = all.meta[id];
  const apt = data.files.complexes.complexes.find((c) => c.complex_id === id);
  const off = data.files.officetel?.complexes.complexes.find((c) => c.officetel_id === id);
  if (!apt && !off) return null;
  const assetType = meta?.assetType ?? (apt ? "apartment" : "officetel");
  const band = r?.band ?? null;
  const areaRows = data.areas?.complexes[id]?.areas ?? null;
  const reg = data.files.regulations?.regulations.find((x) => x.id === LAND_PERMIT_REG) ?? null;
  const pc = prosConsOf(r, {
    assetType,
    estimateAsOf: data.files.estimates.base_month,
    bandSales: areaRows && band ? areaRows.filter((a) => a.band === band).reduce((n, a) => n + a.sale, 0) : null,
    tradeAsOf: data.areas?.period.to ?? null,
    educationSources: data.files.education?.sources ?? null,
    regulation: { docId: docIdForRegulation(LAND_PERMIT_REG), asOf: reg?.asOf ?? null }
  });
  const pp2 = data.points?.points[id];
  const point = data.points ? pp2 ? [pp2.lng, pp2.lat] : null : apt && apt.lat !== null && apt.lon !== null ? [apt.lon, apt.lat] : null;
  const planItems = planOutlook(point, data.future ?? null);
  onContext?.({ result: r, prosCons: pc, planItems, sections: s });
  const plan2 = planItems.map(
    (x) => x.kind === "pending" ? { name: x.name, kind: "pending", inside: x.inside, distance_m: x.distanceM, note: PLAN_OUTLOOK_COPY.pending } : {
      name: x.name,
      kind: "ready",
      project_kind: x.projectKind,
      inside: x.inside,
      distance_m: x.distanceM,
      ...x.stage ? { stage: `${x.stage.current}/${x.stage.total}단계 ${x.stage.name}` } : {},
      numbers: x.numbers.map((n) => ({ text: n.text, page: n.page, source: x.sources.find((q) => q.id === n.source)?.gosiNo ?? null }))
    }
  );
  return {
    good: moneyFree(pc.good).map(aiLine),
    short: moneyFree(pc.short).map(aiLine),
    rules: pc.rules.map(aiLine),
    undetermined: pc.undetermined,
    plan_outlook: plan2,
    area_summary: (apt ? areaSummary({ bands: apt.area_bands ?? [], kapt: apt.source === "kapt" }) : null) ?? "평형 정보 없음",
    point_basis: point ? data.points ? data.points.points[id]?.source ?? "none" : "gis_building" : "none",
    note: FACTS_FOR_AI_NOTE
  };
}
var LAND_PERMIT_REG = "land-permit-seoul-apt";
function dongOptions() {
  return dongOptionList();
}
function complexFacts(id, data) {
  return basicRecord(id, { complexes: data.files.complexes, officetels: data.files.officetel?.complexes ?? null, buildings: data.buildings });
}

// src/domain/purposeAnswers.ts
var yesNo = (what) => [
  { value: "yes", label: "예", copy: `${what} 예` },
  { value: "no", label: "아니요", copy: `${what} 아니요` },
  { value: "unknown", label: "모름", copy: `${what} 모름` }
];
var plan = (what) => [
  { value: "has", label: "있음", copy: `${what} 있음` },
  { value: "none", label: "없음", copy: `${what} 없음` },
  { value: "unsure", label: "아직 모름", copy: `${what} 아직 모름` }
];
var PURPOSE_QUESTIONS = [
  { key: "fh_first_purchase", purpose: "first_home", kind: "choice", text: "생애 처음 집을 사는 건가요?", options: yesNo("생애 첫 집 구매") },
  { key: "fh_household_no_home", purpose: "first_home", kind: "choice", text: "함께 사는 가족도 모두 집이 없나요?", options: yesNo("함께 사는 가족 모두 집 없음") },
  { key: "mu_bought_when", purpose: "move_up", kind: "month", text: "지금 집은 언제 샀나요?" },
  { key: "mu_sell_plan", purpose: "move_up", kind: "choice", text: "지금 집을 팔 계획이 있나요?", options: plan("지금 집 팔 계획") },
  {
    key: "ri_home_count",
    purpose: "remote_investor",
    kind: "choice",
    text: "지금 가진 집은 몇 채인가요?",
    options: [
      { value: "0", label: "0", copy: "집 0채" },
      { value: "1", label: "1", copy: "집 1채" },
      { value: "2", label: "2", copy: "집 2채" },
      { value: "3plus", label: "3채 이상", copy: "집 3채 이상" },
      { value: "unknown", label: "모름", copy: "집 수 모름" }
    ]
  },
  { key: "ri_live_plan", purpose: "remote_investor", kind: "choice", text: "직접 살 계획이 있나요?", options: plan("직접 살 계획") }
];
var QUESTION_KEYS = PURPOSE_QUESTIONS.map((q) => q.key);
var questionOf = (k) => PURPOSE_QUESTIONS.find((q) => q.key === k);
function factValuesOf(key) {
  const q = questionOf(key);
  if (!q) return [];
  return q.kind === "month" ? ["entered", "unknown"] : q.options.map((o) => o.value);
}
var valuesOf = (v) => typeof v === "string" ? [v] : v;
function variantMatches(when, facts) {
  const entries = Object.entries(when);
  return entries.length > 0 && entries.every(([k, v]) => facts[k] !== void 0 && valuesOf(v).includes(facts[k]));
}
function pickVariant(variants, facts) {
  if (!variants?.length || !facts) return null;
  return variants.find((v) => variantMatches(v.when, facts)) ?? null;
}

// src/data/personaRules.ts
import { z as z5 } from "zod";
var SOURCE_DOMAINS = ["law.go.kr", "molit.go.kr", "seoul.go.kr", "gangnam.go.kr", "mois.go.kr", "wetax.go.kr", "nts.go.kr", "fsc.go.kr"];
function sourceDomainOk(url) {
  let host;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    host = u.hostname.toLowerCase();
  } catch {
    return false;
  }
  return SOURCE_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}
var Day = /^\d{4}-\d{2}-\d{2}$/;
var PersonaSourceSchema = z5.strictObject({
  url: z5.string().min(1),
  title: z5.string().min(1),
  /** 웹 검색으로 찾은 날(YYYY-MM-DD). 저장소에 이미 있던 링크면 null */
  found_on: z5.string().regex(Day).nullable()
});
var MyCaseVariantSchema = z5.strictObject({
  when: z5.record(z5.string(), z5.union([z5.string(), z5.array(z5.string()).min(1)])),
  text: z5.string().min(1)
});
var PersonaRuleSchema = z5.strictObject({
  id: z5.string().min(1),
  order: z5.record(z5.string(), z5.unknown()),
  my_case: z5.record(z5.string(), z5.unknown()),
  my_case_variants: z5.record(z5.string(), z5.array(MyCaseVariantSchema)).optional(),
  sources: z5.array(PersonaSourceSchema),
  verified: z5.boolean(),
  checked_on: z5.string().nullable()
});
var PersonaRulesSchema = z5.strictObject({
  version: z5.literal(1),
  purposes: z5.array(z5.string()),
  rules: z5.array(PersonaRuleSchema)
});
var PersonaRulesFileSchema = z5.strictObject({
  source: z5.literal("data/rules/persona-rules.yaml"),
  version: z5.literal(1),
  rules: z5.array(
    z5.strictObject({
      id: z5.string(),
      order: z5.record(z5.string(), z5.number().int().positive()),
      my_case: z5.record(z5.string(), z5.string()),
      /** P56 목적별 답 조건 문장(없으면 키 없음) */
      my_case_variants: z5.record(z5.string(), z5.array(MyCaseVariantSchema)).optional(),
      sources: z5.array(PersonaSourceSchema),
      verified: z5.boolean(),
      checked_on: z5.string().nullable()
    })
  )
});

// src/lib/disclaimerCopy.ts
var DISCLAIMER_TAX = "투자·법률·세무 조언이 아니에요.";
var DISCLAIMER_STORAGE = "입력한 조건과 돈 정보는 이 기기(브라우저)에만 저장되고 서버로 보내지 않아요.";

// src/lib/purposeViewCopy.ts
var PURPOSE_VIEW_COPY = {
  /** 접히는 섹션 제목(글자 예산 제목 12자 안) */
  title: "나에게 중요한 것",
  /** 목적 탭 묶음 이름 */
  tabsLabel: "목적별로 보기",
  setPurpose: "이 목적으로 정하기",
  isMine: "내 목적이에요",
  unsetHint: "목적을 고르면 먼저 볼 규칙 순서가 바뀌어요.",
  myCaseLead: "내 조건에서는 →",
  openSource: "근거 보기",
  noSource: "근거 준비 중",
  openRegulation: "규제 화면 보기",
  others: (n) => `기타 규칙 ${n}개`,
  /** P63-2 결정 A: 첫 문장은 승인된 면책 문장(세무)으로 대체 */
  footer: `${DISCLAIMER_TAX} 세무사·은행에서 확인하세요. 규칙은 바뀔 수 있으니 원문을 확인하세요.`,
  /** 머리 요약(글만): 지금 보는 목적 탭 */
  head: (label) => label ? `${label} 기준` : "목적 고르기 전",
  redevelopmentNote: (name, stage) => `구역 안 사업: ${name}${stage ? ` · ${stage}` : ""}`,
  /** P56 D192 이 동 고시 제목(여럿이면 "외 n건") */
  dongNoticeNote: (titles) => `이 동 고시: ${titles[0] ?? ""}${titles.length > 1 ? ` 외 ${titles.length - 1}건` : ""}`,
  summaryLabel: "한 줄 요약",
  /** P56 D190 카드 맨 위 요약의 확인 전 점 툴팁 */
  unverifiedDot: "확인 전 규칙이 들어 있어요",
  /** P56 3-1 답에 따라 바뀐 문장 표시 */
  variantMark: "내 답 반영"
};
var FOLLOW_UP_COPY = {
  open: "이걸 알려 주시면 설명이 더 정확해져요",
  change: (n) => `내 답 바꾸기 (답한 질문 ${n}개)`,
  /** P63-2 결정 A: "이 기기에만" 문장은 승인된 면책 문장으로 대체 */
  note: `${DISCLAIMER_STORAGE} 공유 링크에는 들어가지 않아요.`,
  clear: "지우기",
  year: "연도",
  month: "월",
  pickYear: "연도 고르기",
  pickMonth: "월 고르기",
  unknown: "모름",
  areaLabel: "더 알려 주기"
};
var SUMMARY_TEMPLATE_TEXT = {
  1: "가격 조건이 맞지 않아요.",
  2: "지금 규칙으로는 세를 끼고 사기 어려워요. 예외가 있는지 원문을 확인하세요.",
  3: "갈아타는 동안 집이 두 채가 되는 기간을 먼저 확인하세요.",
  4: "내 돈으로 맞아요. 남은 건 규제 조건이에요.",
  5: "내 돈으로 맞아요.",
  6: "대출을 더하면 맞아요. 대출 규칙은 확인 전이에요.",
  7: "조건 일부가 맞지 않아요. 아래에서 어떤 조건인지 보세요.",
  8: "자료가 부족해 판단하지 못했어요."
};
var summarySecond = (ruleName2) => `${ruleName2}도 확인할 점이에요.`;
var PURPOSE_VIEW_NOTE = "세금·대출은 개인 상황에 따라 달라요. 규칙은 확인 전일 수 있어요.";
var PURPOSE_VIEW_TOOL_LINES = [
  "`verified: false`인 규칙은 사용자에게 확인 전이라고 알려 주세요.",
  "이 사실로 판단할 때 세금·대출 숫자를 지어내지 마세요."
];

// src/domain/purposeView.ts
var SPLIT_RULE_IDS = [
  "reg_land_permit",
  "reg_adjusted_area",
  "reg_speculation_area",
  "reg_redevelopment",
  "reg_member_transfer",
  // P56 D192 동 단위 고시(규제 규칙 맨 뒤)
  "reg_dong_notice",
  "loan_limit",
  "tax_acquisition_count"
];
var PERSONA_RULE_IDS = [...PROS_CONS_RULE_IDS, ...SPLIT_RULE_IDS];
var SPLIT_RULE_META = {
  reg_land_permit: { name: "토지거래허가구역", category: "규제", glossaryId: "land-permit-zone" },
  reg_adjusted_area: { name: "조정대상지역", category: "규제", glossaryId: "adjusted-area" },
  reg_speculation_area: { name: "투기과열지구", category: "규제", glossaryId: "speculation-zone" },
  reg_redevelopment: { name: "정비사업 진행 중", category: "정비", glossaryId: "maintenance-zone" },
  reg_member_transfer: { name: "조합원 지위 양도 제한", category: "정비", glossaryId: "reconstruction" },
  reg_dong_notice: { name: "이 동에 걸린 고시", category: "규제", glossaryId: "gosi" },
  loan_limit: { name: "대출 한도 규칙", category: "대출", glossaryId: "ltv" },
  tax_acquisition_count: { name: "집 수에 따른 취득세", category: "세금", glossaryId: "acquisition-tax" }
};
var UNSET_ORDER = SPLIT_RULE_IDS;
var isSplit = (id) => SPLIT_RULE_IDS.includes(id);
function ruleName(id, prefLabel2) {
  if (isSplit(id)) return SPLIT_RULE_META[id].name;
  if (id === "price") return "가격";
  if (id === "band") return "평형대";
  if (id.startsWith("pref.")) return prefLabel2(id.slice("pref.".length));
  return id;
}
function areaRegsOf(file) {
  const inGangnam = (id) => (file?.regulations ?? []).some((r) => r.id === id && r.scope.gangnamIncluded);
  return { adjusted: inGangnam("adjusted-area"), speculation: inGangnam("overheated-district") };
}
var redevelopmentOf = insideProjectOf;
function applicableRules(pc, facts) {
  const out = /* @__PURE__ */ new Map();
  for (const l of [...pc.good, ...pc.short]) if (!out.has(l.key)) out.set(l.key, { line: l, note: null });
  const reg = pc.rules.find((l) => l.key === "regulation") ?? null;
  if (reg) out.set("reg_land_permit", { line: reg, note: null });
  if (facts.areaRegs.adjusted) out.set("reg_adjusted_area", { line: null, note: null });
  if (facts.areaRegs.speculation) out.set("reg_speculation_area", { line: null, note: null });
  if (facts.redevelopment) out.set("reg_redevelopment", { line: null, note: PURPOSE_VIEW_COPY.redevelopmentNote(facts.redevelopment.name, facts.redevelopment.stage) });
  if (facts.areaRegs.speculation && facts.redevelopment) out.set("reg_member_transfer", { line: null, note: null });
  const dn = facts.dongNotices ?? [];
  if (dn.length) out.set("reg_dong_notice", { line: null, note: PURPOSE_VIEW_COPY.dongNoticeNote(dn.map((d) => d.title)), links: dn });
  out.set("loan_limit", { line: null, note: null });
  out.set("tax_acquisition_count", { line: null, note: null });
  return out;
}
var ruleById = (file) => new Map((file?.rules ?? []).map((r) => [r.id, r]));
function orderedRules(purpose, applicable, file, prefLabel2, answers) {
  const byId = ruleById(file);
  const item = (id, withCase) => {
    const r = byId.get(id);
    const a = applicable.get(id);
    const meta = isSplit(id) ? SPLIT_RULE_META[id] : { category: "조건", glossaryId: null };
    const base = withCase && purpose !== "unset" ? r?.my_case[purpose] ?? null : null;
    const v = withCase && purpose !== "unset" ? pickVariant(r?.my_case_variants?.[purpose], answers) : null;
    const mc = v ? v.text : base;
    return {
      id,
      name: ruleName(id, prefLabel2),
      category: meta.category,
      glossaryId: meta.glossaryId,
      line: a.line,
      note: a.note,
      myCase: mc && mc.trim() ? mc : null,
      variantApplied: !!v,
      verified: r?.verified ?? false,
      // P56 D192 동 단위 고시는 **그 동 고시의 저장소 원문 링크(허용 도메인만)만** — 없으면 근거 준비 중.
      // (P57 보충: persona-rules 출처로 떨어지면 다른 동 고시(압구정 D5)를 가리켜서 빼다)
      sources: a.links ? a.links.flatMap((d) => d.url && sourceDomainOk(d.url) ? [{ url: d.url, title: d.title, found_on: null }] : []) : [...r?.sources ?? []]
    };
  };
  if (purpose === "unset") return UNSET_ORDER.filter((id) => applicable.has(id)).map((id) => item(id, false));
  return [...applicable.keys()].map((id) => ({ id, n: byId.get(id)?.order[purpose] })).filter((x) => typeof x.n === "number").sort((a, b) => a.n - b.n).map((x) => item(x.id, true));
}
function secondRuleOf(items) {
  return items.find((i) => i.id !== "price") ?? null;
}
function summaryTemplateOf(purpose, result, items, use) {
  if (purpose === "unset" || !result) return null;
  const has2 = (id) => items.some((i) => i.id === id);
  const priceFail = result.items.some((i) => i.key === "price" && i.verdict === "fail");
  const regIds = items.filter((i) => i.category === "규제" || i.category === "정비").map((i) => i.id);
  const pick = () => {
    if (result.status === "red" && priceFail) return { id: 1, ruleIds: ["price"] };
    if (purpose === "remote_investor" && has2("reg_land_permit") && (use === "jeonse" || use === "wolse")) return { id: 2, ruleIds: ["reg_land_permit"] };
    if (purpose === "move_up" && items[0]?.id === "tax_acquisition_count") return { id: 3, ruleIds: ["tax_acquisition_count"] };
    if (result.status === "green" && regIds.length > 0) return { id: 4, ruleIds: regIds };
    if (result.status === "green") return { id: 5, ruleIds: ["price"] };
    if (result.status === "blue") return { id: 6, ruleIds: ["loan_limit"] };
    if (result.status === "yellow") return { id: 7, ruleIds: [] };
    if (result.status === "gray") return { id: 8, ruleIds: [] };
    return null;
  };
  const p = pick();
  if (!p) return null;
  const verifiedOf = (id) => items.find((i) => i.id === id)?.verified ?? false;
  const sr = p.id === 1 || p.id === 7 ? secondRuleOf(items) : null;
  const ruleIds = sr ? [...p.ruleIds, sr.id] : p.ruleIds;
  return {
    id: p.id,
    text: SUMMARY_TEMPLATE_TEXT[p.id],
    ruleIds,
    unverified: ruleIds.some((id) => !verifiedOf(id)),
    second: sr ? summarySecond(sr.name) : null
  };
}
function purposeViewOf(args) {
  const items = orderedRules(args.purpose, applicableRules(args.prosCons, args.facts), args.file, args.prefLabel, args.answers);
  return { purpose: args.purpose, items, summary: summaryTemplateOf(args.purpose, args.result, items, args.use) };
}
var MCP_MAX_RULES = 9;
function mcpPurposeView(view) {
  if (view.purpose === "unset") return null;
  return {
    purpose: view.purpose,
    summary_template_id: view.summary?.id ?? null,
    ordered_rules: view.items.slice(0, MCP_MAX_RULES).map((i) => ({
      id: i.id,
      name: i.name,
      applies: true,
      my_case: i.myCase,
      variant_applied: i.variantApplied,
      verified: i.verified,
      sources: i.sources.map((s) => s.url)
    })),
    note: PURPOSE_VIEW_NOTE
  };
}

// src/domain/dongNotices.ts
function dongNoticesOf(gosi, bjd2) {
  if (!gosi || !bjd2) return [];
  const keys = gosi.by_bjd[bjd2]?.item_keys ?? [];
  const cityWide = new Set(gosi.city_wide ?? []);
  const docs = [];
  for (const k of keys) {
    if (cityWide.has(k)) continue;
    const it = gosi.items.find((i) => i.item_key === k);
    if (!it || it.scope_type === "SGG" || it.scope_type === "SIDO") continue;
    if (!docs.includes(it.doc_id)) docs.push(it.doc_id);
  }
  return docs.flatMap((id) => {
    const d = gosi.documents.find((x) => x.doc_id === id);
    return d ? [{ docId: id, title: d.short_title ?? d.title, url: d.source_url ?? null }] : [];
  });
}

// src/data/listup/listupConditions.json
var listupConditions_default = {
  version: 1,
  conditions: [
    {
      id: "price_margin",
      label: "예산 안에 여유",
      fact: "price.est.{band}.range80 · trade.{band}.sales_36m",
      test: "price_margin",
      threshold: 0.95,
      threshold_from: "yaml",
      unit: "배(최대 매입가 구간 하한 대비)",
      source_chip: null,
      default_on: true,
      note: "가격 기준(추정 범위 상한 또는 24개월 실거래 중앙값, D293) ≤ 최대 매입가 구간 하한 × 0.95면 충족. 범위가 구간 상한에 걸치면 미충족(여유 없음)."
    },
    {
      id: "commute",
      label: "통근 시간",
      fact: "transit.commute.{hub}",
      test: "lte",
      threshold: null,
      threshold_from: "profile",
      unit: "분",
      source_chip: null,
      default_on: true,
      note: "조건 프로필의 허용 분 이하면 충족. 통근 자료가 아직 없어 모든 단지가 확인 불가(D295) — 직선거리로 대신하지 않는다."
    },
    {
      id: "station_near",
      label: "역 가까움",
      fact: "transit.station.dist_m",
      test: "lte",
      threshold: 500,
      threshold_from: "yaml",
      unit: "m(직선)",
      source_chip: "station_near",
      default_on: true,
      note: "기존 '역 가까움' 칩 기본값(config/station.ts STATION_DEFAULT_M)과 같음. 판정은 기존 judgeStation."
    },
    {
      id: "large_complex",
      label: "대단지",
      fact: "complex.households",
      test: "gte",
      threshold: 1e3,
      threshold_from: "yaml",
      unit: "세대",
      source_chip: "large_complex",
      default_on: true,
      note: "기존 '대단지' 칩(PREF_JUDGE_PARAMS.large_complex 1,000세대)과 같음 — 계획서 기본 500세대 대신 기존 값."
    },
    {
      id: "newish",
      label: "새 아파트",
      fact: "complex.approved_date",
      test: "years_since_lte",
      threshold: 10,
      threshold_from: "yaml",
      unit: "년",
      source_chip: "semi_new_10y",
      default_on: true,
      note: "기존 '준신축' 칩(10년)과 같음 — 계획서 기본 15년 대신 기존 값. 기준일은 건물 나이 자료 기준일(as_of), 판정은 기존 judgeNewBuild."
    },
    {
      id: "school_near",
      label: "배정 초등학교 가까움",
      fact: "edu.school.dist_m",
      test: "lte",
      threshold: 600,
      threshold_from: "yaml",
      unit: "m(직선)",
      source_chip: null,
      default_on: true,
      note: "통학구역 학교까지 직선거리. 가장 가까운 학교 기준인 기존 '초등학교 가까움' 칩(500m)과 다름 — 그래서 이름을 '배정 초등학교 가까움'으로 나누고 계획서 값 600m를 유지(A05-0 D298)."
    },
    {
      id: "academy",
      label: "학원가",
      fact: "edu.academy.r1km",
      test: "gte",
      threshold: 100,
      threshold_from: "yaml",
      unit: "곳(1km 안)",
      source_chip: "academy",
      default_on: true,
      note: "기존 '학원가' 칩 기본값(100곳)과 같음."
    },
    {
      id: "outside_land_permit",
      label: "토지거래허가구역 밖",
      fact: "reg.land-permit-seoul-apt",
      test: "land_permit_outside",
      threshold: null,
      threshold_from: "none",
      unit: "",
      source_chip: "outside_land_permit",
      default_on: false,
      note: "기존 P55 칩 판정(judgeTypeLens) 그대로. 실거주는 오해를 부르고 나중 입주·임대는 하드 필터 REG가 처리해 사용자가 직접 켰을 때만 판정한다."
    },
    {
      id: "redevelopment",
      label: "정비사업 진행 중",
      fact: "gosi.{project}.stage · gosi.coverage",
      test: "redevelopment",
      threshold: null,
      threshold_from: "none",
      unit: "",
      source_chip: "in_redevelopment",
      default_on: false,
      note: "계획 사업 구역 안이면 충족, 고시를 모은 동인데 해당 없으면 미충족, 고시를 모으지 않은 동이면 확인 불가. 사람마다 좋고 나쁨이 달라 필수 조건이나 사용자가 켰을 때만."
    },
    {
      id: "fee_level",
      label: "관리비 부담 적음",
      fact: "fee.per_m2",
      test: "lte",
      threshold: null,
      threshold_from: "yaml",
      unit: "원/㎡·월",
      source_chip: null,
      default_on: true,
      note: "기준 미정(관리비 자료를 받은 뒤 docs/data/FEE_DISTRIBUTION.md를 보고 영현 님이 정함) — 정하기 전에는 판정하지 않는다(no_threshold)."
    }
  ]
};

// src/engine/listup/priceBasis.ts
var TRADES_WINDOW_MONTHS = 24;
var TRADES_MIN_COUNT = 3;
function monthsBefore(today, n) {
  const y = Number(today.slice(0, 4));
  const m2 = Number(today.slice(5, 7));
  const d = Number(today.slice(8, 10)) || 1;
  const idx = y * 12 + (m2 - 1) - n;
  const yy = Math.floor(idx / 12);
  const mm = idx % 12 + 1;
  const leap = yy % 4 === 0 && yy % 100 !== 0 || yy % 400 === 0;
  const last = mm === 2 ? leap ? 29 : 28 : [4, 6, 9, 11].includes(mm) ? 30 : 31;
  return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
function median2(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}
function priceBasis(cx, area, today, asOf = {}) {
  const e = cx.summary.est?.[area];
  if (e && e.p50 !== null && e.low !== null && e.high !== null)
    return { kind: "estimate", area, p50: e.p50, low80: e.low, high80: e.high, asOf: asOf.estimates ?? null, grade: e.grade ?? null };
  const from = monthsBefore(today, TRADES_WINDOW_MONTHS);
  const list = (cx.summary.trades_36m?.[area] ?? []).filter(([d]) => d > from && d <= today);
  if (list.length >= TRADES_MIN_COUNT) return { kind: "trades", area, median: median2(list.map(([, p]) => p)), count: list.length, from, to: today };
  return { kind: "unknown", area, reason: list.length ? "too_few_trades" : "no_estimate_no_trades" };
}
function priceValue(b) {
  if (!b) return null;
  return b.kind === "estimate" ? b.high80 : b.kind === "trades" ? b.median : null;
}

// src/engine/listup/color.ts
var isExcluded = (x) => "reasons" in x;
function toFitColor(x, money) {
  if (isExcluded(x)) return "red";
  const v = priceValue(x.priceBasis);
  if (!x.priceBasis || x.priceBasis.kind === "unknown" || x.metCount === 0 && x.unmetCount === 0) return "gray";
  if (x.mustUnknown.length || x.priceNote === "range_overlap" || !money || v === null) return "yellow";
  if (money.loan && v > money.ownMoneyMan) return "blue";
  return "green";
}

// src/engine/listup/context.ts
var MUST_CHIP_TO_COND = {
  station_near: "station_near",
  large_complex: "large_complex",
  semi_new_10y: "newish",
  academy: "academy",
  outside_land_permit: "outside_land_permit",
  in_redevelopment: "redevelopment"
};
var assetTypeOf = (cx) => cx.type === "apt" ? "apartment" : "officetel";
function readProfile(p, used, ignored) {
  const f = p.fields;
  const take = (key) => {
    const x = f[key];
    if (!x) {
      ignored.push({ field: key, reason: "empty" });
      return null;
    }
    if (!x.confirmed) {
      ignored.push({ field: key, reason: "unconfirmed" });
      return null;
    }
    used.push({ field: key, value: x.value });
    return x.value;
  };
  const use = take("use");
  const typesRaw = take("property_types");
  const area = take("area_m2");
  const commuteRaw = take("commute");
  const mustRaw = take("must") ?? [];
  for (const k of ["cash_band", "loan", "income_band", "homes", "sell_band"]) {
    const x = f[k];
    if (!x) {
      if (k === "cash_band") ignored.push({ field: k, reason: "empty" });
      continue;
    }
    if (!x.confirmed) ignored.push({ field: k, reason: "unconfirmed" });
    else used.push({ field: k, value: x.value });
  }
  const must = [];
  for (const chip of mustRaw) {
    const c = MUST_CHIP_TO_COND[chip];
    if (c) must.push(c);
    else ignored.push({ field: `must.${chip}`, reason: "no_condition" });
  }
  const types = typesRaw && typesRaw.length ? typesRaw : null;
  const commute = commuteRaw && "hubId" in commuteRaw ? { hubId: commuteRaw.hubId, minutes: commuteRaw.minutes } : null;
  return { use, types, area, commute, must };
}
function buildContext(profile, data, opts2 = {}) {
  const today = opts2.today ?? data.master.built_at;
  const used = [];
  const ignored = [];
  const pv = readProfile(profile, used, ignored);
  const defs = new Map(data.conditions.conditions.map((c) => [c.id, c]));
  const active = /* @__PURE__ */ new Set();
  for (const c of data.conditions.conditions) if (c.default_on) active.add(c.id);
  for (const id of opts2.enable ?? []) active.add(id);
  for (const id of pv.must) active.add(id);
  if (!pv.commute) active.delete("commute");
  const live = data.master.complexes.filter((r) => !r.retired);
  const station = {
    basis: "straight_line",
    point: "station_center",
    source: { file: "complex-master.json", title: "지하철역 직선거리(단지 마스터 — complex-transit.json)", dataset_id: null, as_of: data.master.data_as_of.transit ?? "", license: null },
    outside_gu_stations: true,
    station_count: 0,
    complexes: Object.fromEntries(
      live.filter((r) => r.summary.station).map((r) => [r.cx_id, { station_id: r.summary.station.name, name: r.summary.station.name, line: "", m: r.summary.station.dist_m }])
    )
  };
  const buildings = {
    asOf: data.master.data_as_of.buildings ?? "",
    title: "건물 사용승인일(단지 마스터 — complex-buildings.json)",
    byId: new Map(live.map((r) => [r.cx_id, { approvedDate: r.approved_date, approvedYear: r.approved_year }]))
  };
  const aptPnu = new Set(live.filter((r) => r.type === "apt" && r.jibun !== null).map((r) => r.cx_id));
  const sectionsFor = (use) => {
    const s = emptySections();
    return { ...s, listing: { ...s.listing, use } };
  };
  const liveUse = pv.use === "live" || pv.use === null ? "live" : "jeonse";
  const reg = regulationById(data.regulations, "land-permit-seoul-apt");
  return {
    today,
    data,
    defs,
    active,
    money: profile.money,
    use: pv.use,
    types: pv.types,
    area: pv.area,
    commute: pv.commute,
    must: pv.must,
    station,
    buildings,
    regulationOf: regulationOfFor({ sections: sectionsFor(liveUse), regulations: data.regulations, aptPnu, today }),
    regulationRental: regulationOfFor({ sections: sectionsFor("jeonse"), regulations: data.regulations, aptPnu, today }),
    landPermitVerified: reg ? reg.verified : null,
    used,
    ignored
  };
}

// src/engine/facts/commute.ts
var commuteFactId = (hubId) => `transit.commute.${hubId}`;
function commuteFact(cxId, hubId, hubFile) {
  const id = commuteFactId(hubId);
  const unknown = (reason, f) => ({
    id,
    value: null,
    unit: "분·환승",
    source: f ? `${f.source}(commute/${hubId}.json)` : `통근 시간(commute/${hubId}.json)`,
    as_of: null,
    status: "unknown",
    reason
  });
  if (!hubFile) return unknown("no_file", null);
  if (hubFile.status === "sample") return unknown("sample_only", hubFile);
  if (hubFile.status !== "ok") return unknown("not_computed", hubFile);
  const m2 = hubFile.minutes[cxId];
  if (typeof m2 !== "number") return unknown("not_in_file", hubFile);
  const t = hubFile.transfers[cxId];
  return {
    id,
    value: { minutes: m2, transfers: typeof t === "number" ? t : null },
    unit: "분·환승",
    source: `${hubFile.source}(commute/${hubId}.json, ${hubFile.basis})`,
    as_of: hubFile.computed_on,
    status: "ok"
  };
}

// src/engine/listup/hardFilter.ts
var BAND_RANGE = {
  "10": { min: 0, max: 49.5 },
  "20": { min: 49.5, max: 82.5 },
  "30": { min: 82.5, max: 115.5 },
  "40p": { min: 115.5, max: null },
  O1: { min: 0, max: 25 },
  O2: { min: 25, max: 40 },
  O3: { min: 40, max: 60 },
  O4: { min: 60, max: null }
};
var bandKey = (band) => band.replace("+", "p");
var ORDER = ["10", "20", "30", "40p", "O1", "O2", "O3", "O4"];
var sortBands2 = (xs) => [...new Set(xs)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
var bandOfM2 = (cx, m2) => bandKey(cx.type === "apt" ? areaBand(m2) : officetelBand(m2));
var inRange = (m2, r) => m2 >= r.min && (r.max === null || m2 < r.max);
var overlaps = (a, b) => (a.max === null || b.min < a.max) && (b.max === null || a.min < b.max);
function complexAreas(cx) {
  return sortBands2([...(cx.area_types_m2 ?? []).map((m2) => bandOfM2(cx, m2)), ...Object.keys(cx.summary.est ?? {}), ...Object.keys(cx.summary.trades_36m ?? {})]);
}
function pricePlan(cx, ctx) {
  let targetAreas;
  let noArea = null;
  if (!ctx.area) targetAreas = complexAreas(cx);
  else if (cx.area_types_m2 && cx.area_types_m2.length) {
    targetAreas = sortBands2(cx.area_types_m2.filter((m3) => inRange(m3, ctx.area)).map((m3) => bandOfM2(cx, m3)));
    if (!targetAreas.length) noArea = { areas: cx.area_types_m2 };
  } else targetAreas = complexAreas(cx).filter((b) => BAND_RANGE[b] && overlaps(BAND_RANGE[b], ctx.area));
  const bases = /* @__PURE__ */ new Map();
  for (const a of targetAreas) bases.set(a, priceBasis(cx, a, ctx.today, { estimates: cx.type === "apt" ? ctx.data.master.data_as_of.estimates : ctx.data.master.data_as_of.officetel_estimates }));
  let fitAreas = targetAreas;
  let priceFail = null;
  const m2 = ctx.money;
  const unknownAreas = targetAreas.filter((a) => bases.get(a).kind === "unknown");
  let knownOver = [];
  if (m2 && targetAreas.length) {
    const over = (b) => b.kind === "estimate" ? b.low80 > m2.highMan : b.kind === "trades" ? b.median > m2.highMan : false;
    knownOver = targetAreas.filter((a) => over(bases.get(a)));
    fitAreas = targetAreas.filter((a) => !over(bases.get(a)));
    if (!fitAreas.length) {
      const parts = targetAreas.map((a) => {
        const b = bases.get(a);
        return b.kind === "estimate" ? `${a} 추정 하한 ${b.low80}만 원` : b.kind === "trades" ? `${a} 24개월 실거래 중앙값 ${b.median}만 원(${b.count}건)` : a;
      });
      priceFail = {
        detail: `${parts.join(" · ")} > 최대 매입가 구간 상한 ${m2.highMan}만 원`,
        fact_ids: targetAreas.map((a) => bases.get(a).kind === "estimate" ? `price.est.${a}.range80` : `trade.${a}.sales_36m`)
      };
    }
  }
  const group = !m2 ? "no_budget" : fitAreas.some((a) => bases.get(a).kind !== "unknown") ? "known_fit" : "unknown_only";
  return { targetAreas, fitAreas, bases, noArea, priceFail, group, knownOver, unknownAreas };
}
var TYPE_NAME = { apartment: "아파트", officetel: "오피스텔" };
var REG_DETAIL = "토지거래허가 대상 아파트라 바로 실거주하지 않으면(나중 입주·임대) 살 수 없는 경우예요.";
function hardFilter(cx, ctx, plan2, soft) {
  const out = [];
  const at = assetTypeOf(cx);
  if (ctx.types && !ctx.types.includes(at))
    out.push({ code: "TYPE", fact_ids: [], detail: `${TYPE_NAME[at]} — 고른 매물 유형(${ctx.types.map((t) => TYPE_NAME[t]).join("·")})에 없어요` });
  if (plan2.noArea) {
    const r = ctx.area;
    out.push({ code: "NO_AREA", fact_ids: ["complex.area_types_m2"], detail: `거래된 전용면적 ${plan2.noArea.areas.join("·")}㎡ — ${r.min}~${r.max ?? ""}㎡와 겹치는 평형이 없어요` });
  }
  if (plan2.priceFail) out.push({ code: "PRICE", ...plan2.priceFail });
  if (ctx.use === "later" || ctx.use === "rent") {
    const reg = ctx.regulationRental?.(cx.cx_id, at) ?? null;
    if (reg?.severity === "block")
      out.push({ code: "REG", fact_ids: [`reg.${reg.regId}`], detail: REG_DETAIL, rule_id: reg.regId, rule_status: ctx.landPermitVerified === false ? "unverified" : "verified" });
  }
  if (ctx.commute) {
    const f = commuteFact(cx.cx_id, ctx.commute.hubId, ctx.data.commute[ctx.commute.hubId] ?? null);
    const v = f.status === "ok" ? f.value.minutes : null;
    const cut = ctx.commute.minutes + 10;
    if (v !== null && v > cut) out.push({ code: "COMMUTE", fact_ids: [f.id], detail: `통근 ${v}분 > 허용 ${ctx.commute.minutes}분 + 10분` });
  }
  for (const id of ctx.must) {
    const r = soft.find((x) => x.id === id);
    if (r?.state === "unmet") {
      const label = ctx.defs.get(id)?.label ?? id;
      out.push({ code: "MUST", fact_ids: r.fact_ids, detail: `필수 조건 '${label}'${josa(label, "을/를")} 못 맞췄어요` });
    }
  }
  return out;
}
var mustUnknownOf = (ctx, soft) => ctx.must.filter((id) => soft.find((x) => x.id === id)?.state === "unknown");

// src/engine/listup/softJudge.ts
var ofJudge = (r) => r === "pass" ? "met" : r === "fail" ? "unmet" : "unknown";
var cmp = (v, t, test) => typeof v !== "number" ? "unknown" : (test === "lte" ? v <= t : v >= t) ? "met" : "unmet";
function choosePrice(plan2, ctx) {
  const m2 = ctx.money;
  const rows = plan2.fitAreas.map((a) => {
    const b = plan2.bases.get(a);
    const v = priceValue(b);
    const overlap = !!m2 && b.kind === "estimate" && b.low80 <= m2.highMan && m2.highMan < b.high80;
    return { a, b, v, overlap, margin: m2 && v !== null ? m2.lowMan - v : null };
  });
  const known = rows.filter((r) => r.margin !== null);
  if (!known.length) {
    const first = rows[0];
    return { area: first?.a ?? null, basis: first?.b ?? null, margin: null, overlap: false };
  }
  known.sort((x, y) => Number(x.overlap) - Number(y.overlap) || y.margin - x.margin);
  const best = known[0];
  return { area: best.a, basis: best.b, margin: best.margin, overlap: best.overlap };
}
function softJudge(cx, ctx, plan2) {
  const price = choosePrice(plan2, ctx);
  const out = [];
  const s = cx.summary;
  const at = assetTypeOf(cx);
  for (const def of ctx.data.conditions.conditions) {
    const id = def.id;
    if (!ctx.active.has(id)) continue;
    const t = def.threshold;
    const base = { id, unit: def.unit };
    const needsThreshold = def.threshold_from === "yaml";
    if (needsThreshold && t === null) {
      out.push({ ...base, state: "no_threshold", threshold: null, fact_ids: [def.fact] });
      continue;
    }
    switch (id) {
      case "price_margin": {
        const fid = price.basis ? price.basis.kind === "estimate" ? [`price.est.${price.area}.range80`] : price.basis.kind === "trades" ? [`trade.${price.area}.sales_36m`] : [] : [];
        if (ctx.money && plan2.group === "unknown_only" && plan2.knownOver.length) {
          const known = plan2.knownOver.map((a) => ({ a, b: plan2.bases.get(a), v: priceValue(plan2.bases.get(a)) })).sort((x, y) => (x.v ?? 0) - (y.v ?? 0))[0];
          out.push({
            ...base,
            state: "unmet",
            value: known.v,
            threshold: t,
            fact_ids: [known.b.kind === "estimate" ? `price.est.${known.a}.range80` : `trade.${known.a}.sales_36m`],
            area: known.a,
            note: "known_areas_over_budget"
          });
          break;
        }
        if (!ctx.money || price.margin === null) {
          out.push({ ...base, state: "unknown", value: null, threshold: t, fact_ids: fid, ...price.area ? { area: price.area } : {}, note: !ctx.money ? "no_money" : "no_price" });
          break;
        }
        const v = priceValue(price.basis);
        const limit = ctx.money.lowMan * t;
        out.push({
          ...base,
          state: price.overlap ? "unmet" : v <= limit ? "met" : "unmet",
          value: v,
          threshold: t,
          fact_ids: fid,
          area: price.area,
          ...price.overlap ? { note: "range_overlap" } : {}
        });
        break;
      }
      case "commute": {
        const c = ctx.commute;
        const f = commuteFact(cx.cx_id, c.hubId, ctx.data.commute[c.hubId] ?? null);
        const v = f.status === "ok" ? f.value.minutes : null;
        out.push({ ...base, state: v === null ? "unknown" : v <= c.minutes ? "met" : "unmet", value: v, threshold: c.minutes, fact_ids: [f.id], ...f.reason ? { note: f.reason } : {} });
        break;
      }
      case "station_near": {
        if (!s.station && s.station_beyond_2km && t < TRANSIT_MAX_M) {
          out.push({ ...base, state: "unmet", value: null, threshold: t, fact_ids: ["transit.station.beyond_2km"], note: "beyond_2km" });
          break;
        }
        const j = judgeStation(cx.cx_id, t, ctx.station);
        out.push({ ...base, state: ofJudge(j.result), value: j.fact.value ?? null, threshold: t, fact_ids: ["transit.station.dist_m"] });
        break;
      }
      case "large_complex":
        out.push({ ...base, state: cmp(cx.households, t, "gte"), value: cx.households, threshold: t, fact_ids: ["complex.households"] });
        break;
      case "newish": {
        const j = judgeNewBuild(cx.cx_id, t, ctx.buildings);
        out.push({ ...base, state: ofJudge(j.result), value: j.fact.value ?? null, threshold: t, fact_ids: ["complex.approved_date"] });
        break;
      }
      case "school_near":
        out.push({ ...base, state: cmp(s.school?.dist_m, t, "lte"), value: s.school?.dist_m ?? null, threshold: t, fact_ids: ["edu.school.dist_m"] });
        break;
      case "academy":
        out.push({ ...base, state: cmp(s.academy_r1km, t, "gte"), value: s.academy_r1km, threshold: t, fact_ids: ["edu.academy.r1km"] });
        break;
      case "outside_land_permit": {
        const reg = ctx.regulationOf?.(cx.cx_id, at) ?? null;
        const r = judgeTypeLens("outside_land_permit", cx.cx_id, { assetType: at, landPermit: reg?.landPermit ?? null }, null);
        out.push({ ...base, state: ofJudge(r), value: reg?.landPermit ?? null, threshold: null, fact_ids: ["reg.land-permit-seoul-apt"] });
        break;
      }
      case "redevelopment": {
        const r = s.redevelopment;
        out.push({ ...base, state: r === "notice" ? "met" : r === "none" ? "unmet" : "unknown", value: r, threshold: null, fact_ids: ["gosi.{project}.stage", "gosi.coverage"] });
        break;
      }
      case "fee_level":
        out.push({ ...base, state: cmp(s.fee_per_m2, t, "lte"), value: s.fee_per_m2, threshold: t, fact_ids: ["fee.per_m2"] });
        break;
    }
  }
  return { conds: out, price };
}

// src/engine/listup/sort.ts
var sortSpecOf = (secondary) => ({ primary: "met_desc", then: "unmet_asc", secondary, last: "name" });
var SECONDARY_TEXT = {
  commute: "통근 시간이 짧은",
  price_margin: "가격 여유가 큰",
  households: "세대수가 많은",
  newish: "준공이 최근인"
};
var AUTO_SECONDARY_NOTE = "통근 자료가 없어 가격 여유 순으로 나눴어요.";
var NO_RELAX_NOTE = "돈 조건 말고는 풀어도 늘어나지 않아요.";
function describeSort(spec, sortNote) {
  const main = `충족한 조건이 많은 순이에요. 같으면 못 맞춘 조건이 적은 순, 그다음 ${SECONDARY_TEXT[spec.secondary]} 순이에요.`;
  return sortNote ? `${main} ${sortNote}` : main;
}
var nullsLast = (a, b, desc) => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return desc ? b - a : a - b;
};
function bySecondary(k, a, b) {
  switch (k) {
    case "commute":
      return nullsLast(a.commuteMin, b.commuteMin, false);
    case "price_margin":
      return nullsLast(a.priceMargin, b.priceMargin, true);
    case "households":
      return nullsLast(a.households, b.households, true);
    case "newish":
      if (a.approved === b.approved) return 0;
      if (a.approved === null) return 1;
      if (b.approved === null) return -1;
      return a.approved < b.approved ? 1 : -1;
  }
}
var collator = new Intl.Collator("ko");
function sortItems(items, keys, secondary) {
  return [...items].sort(
    (a, b) => b.metCount - a.metCount || a.unmetCount - b.unmetCount || bySecondary(secondary, keys.get(a.cx_id), keys.get(b.cx_id)) || collator.compare(a.name, b.name) || (a.cx_id < b.cx_id ? -1 : a.cx_id > b.cx_id ? 1 : 0)
  );
}
function effectiveSecondary(want, keys) {
  if (want !== "commute") return { secondary: want };
  for (const k of keys.values()) if (k.commuteMin !== null) return { secondary: "commute" };
  return { secondary: "price_margin", note: AUTO_SECONDARY_NOTE };
}
function sortKeysOf(item, households, approved, priceMargin) {
  const c = item.conds.find((x) => x.id === "commute");
  return {
    commuteMin: c && c.state !== "unknown" && typeof c.value === "number" ? c.value : null,
    priceMargin: priceValue(item.priceBasis) === null ? null : priceMargin,
    households,
    approved
  };
}

// src/engine/listup/relax.ts
var RELAX_MAX_ITEMS = 2;
var RELAX_TOP = 3;
var AREA_EDGES = [0, 49.5, 82.5, 115.5];
var withField = (fields, key, value) => ({
  ...fields,
  [key]: { ...fields[key], value }
});
var fmtM2 = (x) => `${x}㎡`;
function relaxCandidates(profile, ctx, anyCommuteOk, opts2 = {}) {
  const f = profile.fields;
  const out = [];
  if (ctx.commute && anyCommuteOk) {
    const c = f.commute.value;
    out.push({
      id: "commute_plus10",
      fields: withField(f, "commute", { ...c, minutes: c.minutes + 10 }),
      sentence: (n) => `통근 허용을 ${c.minutes}분에서 ${c.minutes + 10}분으로 늘리면 ${n}곳이 나와요.`
    });
  }
  if (ctx.area) {
    const a = ctx.area;
    const down = [...AREA_EDGES].reverse().find((e) => e < a.min);
    if (down !== void 0)
      out.push({ id: "area_one_step:down", fields: withField(f, "area_m2", { ...a, min: down }), sentence: (n) => `전용면적 아래쪽을 ${fmtM2(a.min)}에서 ${fmtM2(down)}로 넓히면 ${n}곳이 나와요.` });
    if (a.max !== null) {
      const up = AREA_EDGES.find((e) => e > a.max) ?? null;
      out.push({
        id: "area_one_step:up",
        fields: withField(f, "area_m2", { ...a, max: up }),
        sentence: (n) => up === null ? `전용면적 위쪽 제한(${fmtM2(a.max)})을 풀면 ${n}곳이 나와요.` : `전용면적 위쪽을 ${fmtM2(a.max)}에서 ${fmtM2(up)}로 넓히면 ${n}곳이 나와요.`
      });
    }
  }
  if (ctx.must.length) {
    const chips = f.must.value.filter((c) => MUST_CHIP_TO_COND[c]);
    for (const chip of chips) {
      const label = ctx.defs.get(MUST_CHIP_TO_COND[chip])?.label ?? chip;
      out.push({
        id: `must_to_optional:${chip}`,
        fields: withField(f, "must", f.must.value.filter((x) => x !== chip)),
        sentence: (n) => `필수 조건 '${label}'${josa(label, "을/를")} 선택으로 바꾸면 ${n}곳이 나와요.`
      });
    }
  }
  const types = opts2.fixType ? null : ctx.types;
  const both = ["apartment", "officetel"];
  if (types && types.length === 1 && types[0] === "apartment")
    out.push({ id: "add_officetel", fields: withField(f, "property_types", both), sentence: (n) => `매물 유형에 오피스텔을 더하면 ${n}곳이 나와요.` });
  if (types && types.length === 1 && types[0] === "officetel")
    out.push({ id: "add_apt", fields: withField(f, "property_types", both), sentence: (n) => `매물 유형에 아파트를 더하면 ${n}곳이 나와요.` });
  return out;
}
function relaxSuggestions(profile, ctx, baseCount, anyCommuteOk, count, opts2 = {}) {
  if (baseCount > RELAX_MAX_ITEMS) return { relax: [] };
  const tried = relaxCandidates(profile, ctx, anyCommuteOk, opts2).map((c, i) => {
    const n = count({ fields: c.fields, money: profile.money });
    return { i, n, s: { id: c.id, count: n, sentence: c.sentence(n) } };
  });
  const up = tried.filter((t) => t.n > baseCount).sort((a, b) => b.n - a.n || a.i - b.i);
  if (!up.length) return { relax: [], relaxNote: NO_RELAX_NOTE };
  return { relax: up.slice(0, RELAX_TOP).map((t) => t.s) };
}

// src/engine/listup/types.ts
var PRICE_GROUP_ORDER = ["known_fit", "unknown_only", "no_budget"];

// src/engine/listup/run.ts
function evaluate(profile, data, opts2) {
  const ctx = buildContext(profile, data, opts2);
  const items = [];
  const excluded = [];
  const keys = /* @__PURE__ */ new Map();
  let anyCommuteOk = false;
  const cap = data.master.est_grade_cap?.officetel ?? null;
  for (const cx of data.master.complexes) {
    if (cx.retired) continue;
    const plan2 = pricePlan(cx, ctx);
    const { conds, price } = softJudge(cx, ctx, plan2);
    if (conds.some((c) => c.id === "commute" && c.state !== "unknown")) anyCommuteOk = true;
    const reasons = hardFilter(cx, ctx, plan2, conds);
    if (reasons.length) {
      excluded.push({ cx_id: cx.cx_id, url_id: cx.url_id, name: cx.name, dong_name: cx.dong_name, type: cx.type, reasons });
      continue;
    }
    const counted = conds.filter((c) => c.state !== "no_threshold");
    const at = cx.type === "apt" ? "apartment" : "officetel";
    const lp = ctx.regulationOf?.(cx.cx_id, at)?.landPermit;
    const item = {
      cx_id: cx.cx_id,
      url_id: cx.url_id,
      name: cx.name,
      bjd: cx.bjd_code,
      dong_name: cx.dong_name,
      type: cx.type,
      fitAreas: plan2.fitAreas,
      priceBasis: price.basis,
      ...price.overlap ? { priceNote: "range_overlap" } : {},
      ...plan2.group === "unknown_only" && plan2.knownOver.length ? { priceNote: "known_areas_over_budget", unknownAreas: plan2.unknownAreas } : {},
      priceGroup: plan2.group,
      ...cx.type === "officetel" && cap ? { gradeCap: cap } : {},
      conds,
      metCount: counted.filter((c) => c.state === "met").length,
      unmetCount: counted.filter((c) => c.state === "unmet").length,
      unknownCount: counted.filter((c) => c.state === "unknown").length,
      mustUnknown: mustUnknownOf(ctx, conds),
      ...lp === "applies" && ctx.landPermitVerified !== null ? { ruleStatus: ctx.landPermitVerified ? "verified" : "unverified" } : {}
    };
    items.push(item);
    keys.set(cx.cx_id, sortKeysOf(item, cx.households, cx.approved_date ?? (cx.approved_year !== null ? String(cx.approved_year) : null), price.margin));
  }
  return { ctx, items, excluded, keys, anyCommuteOk };
}
function skippedOf(ctx) {
  const out = [];
  for (const d of ctx.data.conditions.conditions) {
    if (d.threshold_from === "yaml" && d.threshold === null) out.push({ id: d.id, reason: "no_threshold" });
    else if (!ctx.active.has(d.id)) out.push({ id: d.id, reason: d.id === "commute" ? "no_profile_value" : "off_by_default" });
  }
  return out;
}
function dataAsOfOf(data, ctx) {
  const a = data.master.data_as_of;
  const out = {
    master: data.master.built_at,
    estimates: a.estimates,
    officetel_estimates: a.officetel_estimates,
    trades: a.trades,
    pub_price: a.pub_price,
    fees: a.fees,
    buildings: a.buildings,
    transit: a.transit,
    education: a.education,
    regulations: a.regulations,
    commute: ctx.commute ? data.commute[ctx.commute.hubId]?.computed_on ?? null : null
  };
  return Object.fromEntries(Object.entries(out).filter((e) => typeof e[1] === "string"));
}
function listupRun(profile, data, opts2 = {}) {
  const ev = evaluate(profile, data, opts2);
  const { secondary, note } = effectiveSecondary(opts2.secondary ?? "commute", ev.keys);
  const spec = sortSpecOf(secondary);
  const sorted = sortItems(ev.items, ev.keys, secondary);
  const items = PRICE_GROUP_ORDER.flatMap((g) => sorted.filter((x) => x.priceGroup === g));
  const scope = opts2.relaxScope ?? (opts2.relaxBasis === "known_fit" ? { basis: "known_fit" } : null);
  const relaxCount = (xs, p) => {
    const ofType = scope?.type ? xs.filter((x) => x.type === scope.type) : xs;
    return scope && p.money ? ofType.filter((x) => x.priceGroup === "known_fit").length : ofType.length;
  };
  const rel = relaxSuggestions(profile, ev.ctx, relaxCount(items, profile), ev.anyCommuteOk, (p) => relaxCount(evaluate(p, data, opts2).items, p), { fixType: !!scope?.type });
  const total = data.master.complexes.filter((r) => !r.retired).length;
  return {
    items,
    excluded: ev.excluded,
    sortSpec: spec,
    sortSentence: describeSort(spec, note),
    ...note ? { sortNote: note } : {},
    relax: rel.relax,
    ...rel.relaxNote ? { relaxNote: rel.relaxNote } : {},
    skippedConditions: skippedOf(ev.ctx),
    usedProfile: ev.ctx.used,
    ignoredProfile: ev.ctx.ignored,
    dataAsOf: dataAsOfOf(data, ev.ctx),
    counts: {
      total,
      items: items.length,
      excluded: ev.excluded.length,
      knownFit: items.filter((x) => x.priceGroup === "known_fit").length,
      unknownOnly: items.filter((x) => x.priceGroup === "unknown_only").length
    }
  };
}

// src/data/intake/intakeData.json
var intakeData_default = {
  _note: "npm run build:intake-data가 만든 파일(손으로 고치지 않음). 원본 data-src/inference-rules.yaml·commute-hubs.yaml",
  rules: [
    {
      id: "INF-01",
      when: "가구에 자녀 있음",
      then: "평형 59~84㎡ 이상 제안(자녀 2명 이상이면 84㎡ 이상)",
      sets: "area_m2",
      basis_one_child: "자녀가 있어서 59~84㎡를 넣어 봤어요",
      basis_two_children: "자녀가 둘 이상이라 84㎡ 이상을 넣어 봤어요"
    },
    {
      id: "INF-02",
      when: "1인 가구",
      then: "매물 유형에 오피스텔 포함",
      sets: "property_types",
      basis: "혼자 사셔서 오피스텔도 함께 넣어 봤어요"
    },
    {
      id: "INF-03",
      when: "통근 허용 분 입력됨",
      then: "허용 + 10분 넘는 단지는 빠짐 사유 COMMUTE(A04)",
      sets: "commute_cutoff_min",
      extra_min: 10,
      basis: "통근 허용 시간보다 10분 넘게 걸리는 곳은 빼고 볼게요"
    },
    {
      id: "INF-04",
      when: "입주 시기 6개월 이내",
      then: "통화 질문 순서에서 세입자·입주일을 앞으로(A09)",
      sets: "call_question_order",
      within_months: 6,
      basis: "곧 들어가실 거라 통화 때 세입자·입주일부터 물어볼게요"
    },
    {
      id: "INF-05",
      when: "실거주 아님(rent·later)",
      then: "토지거래허가구역 단지는 빠짐 사유 REG(A04)",
      sets: "reg_exclude",
      regulation: "land-permit-seoul-apt",
      basis: "바로 살지 않으면 토지거래허가구역 아파트는 허가를 받기 어려워 빼고 볼게요"
    }
  ],
  hubs: {
    status: "confirmed",
    minutes: [
      20,
      30,
      40,
      50,
      60
    ],
    list: [
      {
        id: "gangnam",
        name: "강남역",
        station: "강남",
        area: "in_gu",
        lon: 127.027912,
        lat: 37.49799
      },
      {
        id: "yeoksam",
        name: "역삼역",
        station: "역삼",
        area: "in_gu",
        lon: 127.036456,
        lat: 37.500622
      },
      {
        id: "seolleung",
        name: "선릉역",
        station: "선릉",
        area: "in_gu",
        lon: 127.048203,
        lat: 37.504286
      },
      {
        id: "samseong",
        name: "삼성역",
        station: "삼성",
        area: "in_gu",
        lon: 127.06324,
        lat: 37.50887
      },
      {
        id: "yangjae",
        name: "양재역",
        station: "양재",
        area: "in_gu",
        lon: 127.033902,
        lat: 37.484477
      },
      {
        id: "gwanghwamun",
        name: "광화문",
        station: "광화문",
        area: "out_gu",
        lon: 126.97717,
        lat: 37.571525
      },
      {
        id: "cityhall",
        name: "시청",
        station: "시청",
        area: "out_gu",
        lon: 126.977088,
        lat: 37.565715
      },
      {
        id: "jonggak",
        name: "종각",
        station: "종각",
        area: "out_gu",
        lon: 126.982923,
        lat: 37.570161
      },
      {
        id: "yeouido",
        name: "여의도",
        station: "여의도",
        area: "out_gu",
        lon: 126.924357,
        lat: 37.521747
      },
      {
        id: "pangyo",
        name: "판교",
        station: "판교",
        area: "out_gu",
        lon: 127.111217,
        lat: 37.394761
      },
      {
        id: "jamsil",
        name: "잠실",
        station: "잠실",
        area: "out_gu",
        lon: 127.100159,
        lat: 37.513262
      },
      {
        id: "seongsu",
        name: "성수",
        station: "성수",
        area: "out_gu",
        lon: 127.055961,
        lat: 37.544581
      },
      {
        id: "guro_digital",
        name: "구로디지털단지",
        station: "구로디지털단지",
        area: "out_gu",
        lon: 126.901401,
        lat: 37.485266
      },
      {
        id: "gasan_digital",
        name: "가산디지털단지",
        station: "가산디지털단지",
        area: "out_gu",
        lon: 126.882581,
        lat: 37.481581
      },
      {
        id: "magok",
        name: "마곡",
        station: "마곡나루",
        area: "out_gu",
        lon: 126.82731,
        lat: 37.566778
      },
      {
        id: "sangam_dmc",
        name: "상암DMC",
        station: "디지털미디어시티",
        area: "out_gu",
        lon: 126.900453,
        lat: 37.577475
      },
      {
        id: "yongsan",
        name: "용산",
        station: "용산",
        area: "out_gu",
        lon: 126.964561,
        lat: 37.529849
      },
      {
        id: "seoul_station",
        name: "서울역",
        station: "서울역",
        area: "out_gu",
        lon: 126.972135,
        lat: 37.556228
      },
      {
        id: "euljiro",
        name: "을지로",
        station: "을지로입구",
        area: "out_gu",
        lon: 126.982618,
        lat: 37.566014
      },
      {
        id: "gongdeok",
        name: "공덕",
        station: "공덕",
        area: "out_gu",
        lon: 126.952099,
        lat: 37.542596
      }
    ]
  }
};

// src/data/intake/intakeBands.json
var intakeBands_default = {
  _note: "npm run build:intake-data가 만든 파일(손으로 고치지 않음). 원본 data-src/profile-bands.yaml",
  cash: {
    label: "집 사는 데 쓸 수 있는 현금",
    bands: [
      {
        id: "c0",
        min: 0,
        max: 1
      },
      {
        id: "c1",
        min: 1,
        max: 2
      },
      {
        id: "c2",
        min: 2,
        max: 3
      },
      {
        id: "c3",
        min: 3,
        max: 4
      },
      {
        id: "c4",
        min: 4,
        max: 5
      },
      {
        id: "c5",
        min: 5,
        max: 6
      },
      {
        id: "c6",
        min: 6,
        max: 7
      },
      {
        id: "c7",
        min: 7,
        max: 8
      },
      {
        id: "c8",
        min: 8,
        max: 9
      },
      {
        id: "c9",
        min: 9,
        max: 10
      },
      {
        id: "c10",
        min: 10,
        max: null
      }
    ]
  },
  income: {
    label: "세전 연소득",
    bands: [
      {
        id: "i0",
        min: 0,
        max: 0.3
      },
      {
        id: "i1",
        min: 0.3,
        max: 0.5
      },
      {
        id: "i2",
        min: 0.5,
        max: 0.7
      },
      {
        id: "i3",
        min: 0.7,
        max: 1
      },
      {
        id: "i4",
        min: 1,
        max: 1.2
      },
      {
        id: "i5",
        min: 1.2,
        max: 1.5
      },
      {
        id: "i6",
        min: 1.5,
        max: 2
      },
      {
        id: "i7",
        min: 2,
        max: null
      }
    ]
  },
  sell: {
    label: "팔 집에서 들어올 돈",
    bands: [
      {
        id: "s0",
        min: 0,
        max: 1
      },
      {
        id: "s1",
        min: 1,
        max: 2
      },
      {
        id: "s2",
        min: 2,
        max: 3
      },
      {
        id: "s3",
        min: 3,
        max: 4
      },
      {
        id: "s4",
        min: 4,
        max: 5
      },
      {
        id: "s5",
        min: 5,
        max: 6
      },
      {
        id: "s6",
        min: 6,
        max: 7
      },
      {
        id: "s7",
        min: 7,
        max: 8
      },
      {
        id: "s8",
        min: 8,
        max: 9
      },
      {
        id: "s9",
        min: 9,
        max: 10
      },
      {
        id: "s10",
        min: 10,
        max: null
      }
    ]
  },
  open_top_width: 5
};

// src/domain/intakeStored.ts
var INTAKE_KEYS = ["use", "cash_band", "loan", "income_band", "homes", "sell_band", "commute", "household", "move_in_by", "property_types", "area_m2", "must"];
var INFERRED_ONLY_KEYS = ["commute_cutoff_min", "call_question_order", "reg_exclude"];
var BANDS = { cash: intakeBands_default.cash.bands, income: intakeBands_default.income.bands, sell: intakeBands_default.sell.bands };
var BAND_LABEL = { cash: intakeBands_default.cash.label, income: intakeBands_default.income.label, sell: intakeBands_default.sell.label };
var OPEN_TOP_WIDTH_EOK = intakeBands_default.open_top_width;
var ALL_KEYS = [...INTAKE_KEYS, ...INFERRED_ONLY_KEYS];

// src/domain/intakeProfile.ts
var COMMUTE_HUBS = intakeData_default.hubs.list;
var COMMUTE_MINUTES = intakeData_default.hubs.minutes;
var COMMUTE_HUBS_STATUS = intakeData_default.hubs.status;
var AREA_OF_BAND = { "10": { min: 0, max: 49.5 }, "20": { min: 49.5, max: 82.5 }, "30": { min: 82.5, max: 115.5 }, "40": { min: 115.5, max: null } };
function areaOfBands(bands) {
  const rs = bands.map((b) => AREA_OF_BAND[b]).filter((r) => !!r);
  if (!rs.length) return null;
  return { min: Math.min(...rs.map((r) => r.min)), max: rs.some((r) => r.max === null) ? null : Math.max(...rs.map((r) => r.max)) };
}

// src/domain/linkIntake.ts
function linkEntriesToIntakePuts(e) {
  const put = [];
  const src = (k) => e[k]?.s === "said" ? "said" : "llm";
  const use = e["listing.use"]?.value;
  if (use === "live" || use === "jeonse" || use === "wolse") put.push({ key: "use", value: use === "live" ? "live" : "rent", source: src("listing.use"), why: e["listing.use"]?.why });
  const types = e["listing.assetTypes"]?.value;
  if (Array.isArray(types) && types.length) put.push({ key: "property_types", value: types, source: src("listing.assetTypes") });
  const bands = e["regions.band"]?.value;
  const area = Array.isArray(bands) ? areaOfBands(bands) : null;
  if (area) put.push({ key: "area_m2", value: area, source: src("regions.band") });
  const musts = Object.entries(e).filter(([k, x]) => k.startsWith("pref.") && x.value?.selected && x.value.level !== "nice").map(([k]) => k.slice(5)).sort();
  if (musts.length) put.push({ key: "must", value: musts, source: "llm" });
  return put;
}
function linkEntriesToConfirmedIntake(e, at) {
  const out = {};
  for (const p of linkEntriesToIntakePuts(e)) out[p.key] = { value: p.value, source: p.source, confirmed: true, at };
  return out;
}

// src/copy/plainList.ts
var builtAgoText = (n) => `${n.toLocaleString("ko-KR")}년 됐어요`;
var PERMIT_SENTENCE = "살 때 구청 허가를 받아야 해요";
var LENS_NOTE = "보는 기준만 바뀌고 목록 순서는 그대로예요";
var plainList = {
  count: (n) => `단지 ${n.toLocaleString("ko-KR")}곳`,
  sortLabel: "맞는 순",
  /** 더보기(MoreRow) 개조식 — 전문 용어는 여기서만 */
  more: {
    sort: ["조건을 많이 맞춘 단지부터 보여줘요"],
    reg: ["아파트는 토지거래허가구역이에요", "직접 살 집만 살 수 있어요"],
    lens: ["고른 사람에게 중요한 점을 앞에 보여 줘요"]
  },
  changeCond: "조건 바꾸기",
  tabs: { apt: "아파트", officetel: "오피스텔" },
  tabsLabel: "집 종류",
  allMatch: "모두 맞아요",
  someMatch: (n) => n > 0 ? `${n}개 맞아요` : "확인할 게 있어요",
  dividerTitle: "여기까지 모두 맞아요",
  dividerSub: (n) => `일부만 맞는 단지 ${n}곳`,
  excludedOpen: (n) => `안 맞는 단지 ${n}곳 보기`,
  excludedTitle: (n) => `안 맞는 단지 ${n}곳`,
  excludedBack: "맞는 단지 보기",
  /** 엔진 이유 코드 → 쉬운 말(지시 표 그대로) */
  reasons: {
    TYPE: "원하는 집 종류가 아니에요",
    NO_AREA: "원하는 평수가 없어요",
    PRICE: "예산보다 비싸요",
    REG: "살 때 구청 허가가 필요한 곳이에요",
    COMMUTE: "자주 가는 곳에서 멀어요",
    MUST: "꼭 원한 조건이 없어요"
  },
  relaxTitle: "조건을 조금 넓혀 볼까요?",
  relaxApply: "바꿔 보기",
  changed: "조건을 바꿨어요",
  undo: "되돌리기",
  emptyTitle: "조건을 먼저 넣어 주세요",
  emptyStart: "조건 넣기",
  loading: "단지를 찾고 있어요",
  loadFail: "단지 자료를 받지 못했어요",
  retry: "다시 받기",
  pinNoPrice: "가격 ?",
  /** DS5-5 P0-2(D500): 지도 점이 없는 단지(9곳) — 카드 작은 글씨 */
  noLocation: "지도 위치를 확인하고 있어요",
  /** DS5-4 C 카드 이름 옆 배지 — 이 단지의 정비사업 종류 + 쉬운 단계(plainZoning.redev.badge와 같은 모양) */
  redevBadge: (kind, stage) => `${kind} ${stage ?? "단계 확인 불가"}`,
  stationTag: (name, m2) => `${name}역 직선 ${m2.toLocaleString("ko-KR")}m`,
  /** D456 건물 나이 짧은 꼴(카드 이름 뒤) — builtText와 같은 셈 */
  builtAgo: (n) => builtAgoText(n),
  priceRange: (a, b) => `매매 ${a}~${b}`,
  priceAbout: (a) => `매매 약 ${a}`,
  headerPill: "내 조건에 맞는 단지",
  homeLabel: "홈으로",
  layersOpen: "지도에 같이 보기",
  cartAdd: "확인 담기",
  cartAdded: "담았어요 ✓",
  detail: "자세히 보기",
  cartFull: "확인은 5곳까지 담을 수 있어요",
  whyTitle: (n) => `왜 ${n}개만 맞나요?`,
  whyRest: "나머지는 '자세히 보기'에서 볼 수 있어요",
  unknownCount: (n) => `확인 못 한 조건 ${n}개`,
  layersTitle: "지도에 같이 보기",
  /** DS10 S11(D540) 지도 위 레이어 상자 단추: 눈에는 짧게(앞말은 읽기 프로그램에) */
  layersTitleMap: "지도에",
  layersTitleShort: "같이 보기",
  layers: { complex: "단지", reg: "규제", area: "단지 경계", subway: "지하철역", school: "학교", bus: "버스 정류장", mart: "대형마트", hospital: "병원", park: "공원", redev: "개발 계획", farRed: "멀리서도 안 맞는 단지 보기", farGray: "멀리서도 판단 못 한 단지 보기", zoning: "땅 쓰임새", district: "지구단위계획", cadastral: "지적도", schoolZone: "통학구역", brokers: "중개사무소", gosiParcel: "알림 구역 땅" },
  /** DS10 S5 레이어 패널 묶음 제목(D532) */
  layerGroups: { complex: "단지", reg: "규제", move: "교통·학교", life: "생활", plan: "개발 계획", official: "공식 지도" },
  /** 묶음 아래 11px 한 줄(접힘 없이 짧게) */
  layerGroupNote: { reg: "빨간 테두리는 살 때 허가가 필요한 곳이에요", official: "브이월드 지도를 그대로 겹쳐요. 확대해야 보여요" },
  wmsChecking: "확인하고 있어요",
  wmsPending: "지금은 이 지도를 받지 못해요",
  wmsRetry: "다시 시도",
  basemapTitle: "배경 지도",
  basemaps: { base: "기본", gray: "회색", satellite: "위성", hybrid: "하이브리드" },
  colorModeTitle: "색 기준",
  colorModes: { fit: "조건 비교", age: "건물 나이" },
  ageBadgeSwitch: "지은 햇수 보기",
  loanSwitch: "대출 더해 보기",
  loanSwitchNote: "끄면 대출 없이 쓸 수 있는 돈으로만 봐요",
  ageLabels: { young: "리모델링 연한 전", remodel: "리모델링 연한 지남", rebuild: "재건축 연한 지남", unknown: "지은 날짜 없음" },
  ageRuleNote: "연한은 확인 전 규칙 값이에요",
  /** DS10 S7(D535) 2D·3D 단추(색 기준 상자 위) · 북쪽 위로 · 느린 기기 안내 · 3D 건물 범례(접힌 안쪽, 3D일 때만) */
  /** DS10 S12 레이어 패널 더 보기(LayerExtras) */
  layerExtras: {
    zoomHint: "더 확대하면 보여요",
    zoomTo: "여기까지 확대",
    auto: "단지를 고르면 관련 레이어 켜기",
    watchOnly: "찜한 단지만 보기",
    marks: "지도 위 표시",
    markNames: { redev: "개발 계획 구역(점선)", gosiParcel: "알림 구역 땅", schoolZone: "통학구역 경계(점선)" },
    parcelKinds: "실선 포함 · 점선 포함될 수 있음 · 가는 점선 참고",
    bus: "정류장을 누르면 노선이 보여요",
    zoningIndex: "땅 쓰임새 색 보기",
    seoulRefTitle: "서울시 참고 지도",
    seoulRef: "이용 조건 때문에 보여 드리지 않아요"
  },
  /** DS10 S12(D553~D559) 늦게 받는 지도 묶음(mapExtras) — 시설 카드·반경·버스 노선·레이어 패널 더 보기 */
  extras: {
    noName: "이름 없음",
    kinds: { subway: "지하철역", school: "학교", bus: "버스 정류장", mart: "대형마트", hospital: "병원", park: "공원", brokers: "중개사무소" },
    radius: (m2) => m2 >= 1e3 ? `반경 ${m2 / 1e3}km` : `반경 ${m2}m`,
    radiusCount: (m2, n) => `${m2 >= 1e3 ? `${m2 / 1e3}km` : `${m2}m`} 안 목록 단지 ${n.toLocaleString("ko-KR")}곳(직선거리)`,
    routeNote: "정류장을 순서대로 이은 선이에요. 실제 도로와 다를 수 있어요",
    close: "닫기"
  },
  map3d: {
    group: "지도 보기",
    views: { "2d": "2D", "3d": "3D" },
    north: "↑ 북쪽 위로",
    slow: "이 기기에서는 3D가 느려서 2D로 바꿨어요",
    legendTitle: "3D 건물",
    rows: { cx: "단지 건물은 단지 색이에요", ctx: "단지 밖 건물은 연한 회색이에요", flat: "높이 자료가 없으면 바닥만 그려요" },
    source: "높이: GIS건물통합정보(국토교통부)",
    /** DS10 S8(D536) 보기 시점 [지금 | 미래 모습] + 켜면 지도 아래 11px 한 줄 */
    futureGroup: "보기 시점",
    futureViews: { now: "지금", future: "미래 모습" },
    futureNote: "계획은 바뀔 수 있어요"
  },
  /** D23 아무것도 고르지 않았을 때 지도 아래 11px */
  mapHint: "지도에서 단지를 누르면 자세히 볼 수 있어요",
  /** DS9 R1 지도 색 범례(접힘) — 스위치 글은 layers.farRed·farGray */
  legendTitle: "색 기준",
  legendLabel: "지도 색 기준",
  legendFarNote: "멀리 보면 초록·파랑만 보여요",
  /** DS5-3 생활 점은 가까이 볼 때만 */
  layersZoomNote: "버스·마트·병원·공원은 확대하면 보여요",
  legendReg: "빨간 테두리는 살 때 허가가 필요한 곳이에요",
  /** DS10 S11(D540) 지도 범례에 보이는 짧은 이름(문장은 읽기 프로그램·마우스 올림) */
  legendRegShort: "허가 필요",
  regBadge: PERMIT_SENTENCE,
  /** DS10 S9(D537) 상단 `내 목적 ✎`(v5.2 이름 4가지 — domain/purpose PURPOSE_LABEL) · 살펴볼 유형 칩 · 경매 안내 카드(링크만) */
  // DS10 S11(D540) 짧게
  /** 연필은 그림(CSS .v2l-pencil — DS10 S12-4 D575, 처음 보이는 글 절반 이하) */
  purposeButton: "목적",
  /** DS10 S12-4(D574) 목적 옆 `조건 n/m` 칩(누르면 조건 목록, 읽기 이름 condChipName) */
  condChip: "조건",
  condChipName: "내 조건",
  purposeGroup: "내 목적 고르기",
  typesTitle: "살펴볼 유형",
  types: { outside_permit: "허가 없는 곳", in_redev: "정비구역 안", officetel: "오피스텔", new_built: "신축", large: "대단지", station: "역 가까움" },
  typesCount: (n) => `${n}곳`,
  typesEmpty: "고른 유형에 맞는 단지가 없어요",
  auctionTitle: "경매로 나온 집",
  auctionLine: "법원경매정보에서 직접 볼 수 있어요",
  auctionLink: "법원경매정보",
  lensTitle: "누구 기준으로 볼까요?",
  lens: { first_home: "첫 집", move_up: "갈아타기", remote_investor: "투자" },
  lensNote: LENS_NOTE,
  moreButton: "더 보기",
  collapse: "목록 접기",
  /** DS10 S12(D565) 패널 너비 손잡이 */
  panelResize: "목록 너비 바꾸기",
  close: "닫기",
  topPill: (n, m2) => `내 조건 ${n}개 · 맞는 단지 ${m2}곳`,
  topPillList: "목록",
  cartPill: (n) => `담은 단지 ${n}/5 · 확인 요청하기`,
  mapLabel: "단지 지도",
  /** 조건별 좋은 말·아쉬운 말·모름(카드 장단점 한 줄·"왜 n개만 맞나요?") — 숫자 없음 */
  cond: {
    price_margin: { ok: "예산 안에 들어와요", no: "예산보다 비싸요", name: "가격" },
    commute: { ok: "자주 가는 곳이 가까워요", no: "자주 가는 곳에서 멀어요", name: "자주 가는 곳" },
    station_near: { ok: "역이 가까워요", no: "역이 멀어요", name: "역 거리" },
    large_complex: { ok: "세대가 많은 단지예요", no: "세대가 적은 단지예요", name: "세대 수" },
    newish: { ok: "지은 지 오래되지 않았어요", no: "지은 지 오래됐어요", name: "지은 해" },
    school_near: { ok: "초등학교가 가까워요", no: "초등학교가 멀어요", name: "초등학교 거리" },
    academy: { ok: "학원이 많은 편이에요", no: "학원이 적은 편이에요", name: "학원 수" },
    outside_land_permit: { ok: "허가 없이 살 수 있어요", no: PERMIT_SENTENCE, name: "허가 여부" },
    redevelopment: { ok: "다시 짓는 계획이 있어요", no: "다시 짓는 계획은 없어요", name: "다시 짓는 계획" },
    fee_level: { ok: "관리비가 낮은 편이에요", no: "관리비가 높은 편이에요", name: "관리비" }
  },
  unknownOf: (name) => `${name} 확인 불가`,
  /** DS6 상세: 주소의 단지를 못 찾음 · 찜이 다 참(store/favorites 30곳) */
  detailMissing: "이 단지를 찾지 못했어요",
  /** DS11 T0(D578) 확인된 조건 없이 없는 단지 주소로 들어옴 → `/list` 빈 화면 위 한 줄 */
  missingNoCond: "찾는 단지가 없어요",
  heartFull: "찜은 30곳까지 할 수 있어요",
  /** DS6 P1: "모두 맞아요"가 0곳일 때 구분선 대신 안내 한 줄 + 가장 많이 막는 조건 칩(숫자 없음) */
  noAll: "꼭 다 맞는 곳은 아직 없어요 · 가장 가까운 곳부터 보여드려요",
  blocker: {
    TYPE: "집 종류가 가장 많이 막아요",
    NO_AREA: "평수가 가장 많이 막아요",
    PRICE: "예산이 가장 많이 막아요",
    REG: "구청 허가가 가장 많이 막아요",
    COMMUTE: "자주 가는 곳이 가장 많이 막아요",
    MUST: "꼭 원한 조건이 가장 많이 막아요"
  },
  permitCaution: PERMIT_SENTENCE,
  // ── DS5-1 ──
  /** B 몇 개 중 몇 개(H-79 — 백분율·점수 표기는 결정 전) */
  matchOf: (total, met) => `${total}개 중 ${met}개 맞아요`,
  matchNone: "견줄 조건이 아직 없어요",
  tagsLabel: "특징",
  matchMet: "맞은 조건",
  matchUnmet: "안 맞거나 확인하지 못한 조건",
  sortTitle: "정렬",
  sort: { match: "맞은 개수순", price_asc: "가격 낮은 순", price_desc: "가격 높은 순", name: "이름순" },
  /** C 두 구역 */
  goodTitle: (n) => `내 조건에 맞는 단지 ${n.toLocaleString("ko-KR")}곳`,
  lessTitle: (n) => `조건에 덜 맞는 단지 ${n.toLocaleString("ko-KR")}곳`,
  lessOpen: "펼치기",
  lessClose: "접기",
  /** DS10 S2 예산 묶음(예산이 있을 때만 — 없으면 한 목록) */
  // DS10 S11(D540) 처음 보이는 글 줄이기 — 짧은 묶음 이름
  fitTitle: (n) => `예산 안 ${n.toLocaleString("ko-KR")}곳`,
  overTitle: (n) => `예산을 넘는 단지 ${n.toLocaleString("ko-KR")}곳`,
  unknownTitle: (n) => `가격을 모르는 단지 ${n.toLocaleString("ko-KR")}곳`,
  allTitle: (n) => `단지 ${n.toLocaleString("ko-KR")}곳`,
  /** 예산이 없을 때만 목록 위 한 줄(DS10 2절 — /pro 예산 넣기 안내 띠) */
  budgetHint: "예산을 넣으면 색이 정확해져요",
  budgetHintGo: "넣기",
  /** 동별 머리 경로(동 이름은 자료 이름) */
  dongPathRoot: "강남구 전체",
  dongCountsLabel: (g, b, y) => `초록 ${g}곳, 파랑 ${b}곳, 노랑 ${y}곳`,
  /** D 동별 */
  groupLabel: "보는 방식",
  group: { cx: "단지별", dong: "동별", plan: "개발 계획" },
  /** DS10 S12(D567) 목록 "개발 계획" 보기(옛 `/pro` 사업·고시 탭 — 쉬운 말 규칙으로 '고시'는 '공식 알림') */
  plan: {
    loading: "개발 계획을 불러오고 있어요",
    none: "개발 계획 자료가 없어요",
    noStage: "단계 확인 불가 ?",
    project: "사업 구역",
    notice: "알림 구역",
    map: "지도에서 보기"
  },
  dongHead: (good, all) => `맞는 단지 ${good}곳 / 전체 ${all}곳`,
  dongMap: (dong) => `${dong} 지도에서 보기`,
  /** D 검색 */
  searchLabel: "단지 이름으로 찾기",
  searchNone: "이 이름의 단지를 찾지 못했어요",
  searchOutside: "내 조건 밖이에요"
};

// src/domain/priceGap.ts
var PRICE_GAP_TEXT = {
  direct_only: "최근 3년 동안 직거래만 있었어요",
  new: "새로 지은 단지라 아직 거래가 없어요",
  no_sale_3y: "최근 3년 동안 거래가 없었어요",
  no_data: "가격 자료를 아직 모으지 못했어요"
};

// src/app/v2/list/priceView.ts
function lastTrade(row, prefer = []) {
  const tl = row?.summary.trade_last;
  if (!tl) return null;
  const of = (b, t) => ({ band: b, d: t.d, p: t.p, m2: t.m2, n: 1, ago: t.y });
  for (const b of prefer) {
    const t = tl[b];
    if (t) return of(b, t);
  }
  let best = null;
  for (const [b, t] of Object.entries(tl)) if (!best || t.d > best.d || t.d === best.d && t.p > best.p) best = of(b, t);
  return best;
}
var cardTrade = (row, prefer = []) => recentTrade(row, prefer) ?? lastTrade(row, prefer);
function recentTrade(row, prefer = []) {
  const tr2 = row?.summary.trade_recent;
  if (!tr2) return null;
  for (const b of prefer) {
    const t = tr2[b];
    if (t) return { band: b, ...t };
  }
  let best = null;
  for (const [b, t] of Object.entries(tr2)) if (!best || t.d > best.d || t.d === best.d && t.p > best.p) best = { band: b, ...t };
  return best;
}
var fmt = (n) => n.toLocaleString("ko-KR");
function wonFull(man3) {
  if (!Number.isFinite(man3) || man3 <= 0) return "";
  const m2 = Math.round(man3);
  const eok2 = Math.floor(m2 / 1e4);
  const rest = m2 % 1e4;
  if (eok2 === 0) return `${fmt(rest)}만 원`;
  return rest ? `${fmt(eok2)}억 ${fmt(rest)}만 원` : `${fmt(eok2)}억 원`;
}
function wonShort(man3) {
  if (!Number.isFinite(man3) || man3 <= 0) return "";
  const chun = Math.round(man3 / 1e3);
  const eok2 = Math.floor(chun / 10);
  const c = chun % 10;
  if (eok2 === 0) return `${c}천만`;
  return c ? `${fmt(eok2)}억 ${c}천` : `${fmt(eok2)}억`;
}
function wonPin(man3) {
  if (!Number.isFinite(man3) || man3 <= 0) return "";
  if (man3 < 1e4) return `${fmt(Math.round(man3))}만`;
  const t = Math.round(man3 / 1e3) / 10;
  return `${Number.isInteger(t) ? fmt(t) : t.toFixed(1)}억`;
}
var PRICE_COPY = {
  none: "거래 기록이 없어요",
  meta1: (m2, d) => `${Math.round(m2)}㎡ · ${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월 거래`,
  /** DS5-3 A 1~3년 전 거래 보조 줄 "84㎡ · 2024년 3월 거래 · 2년 전" */
  metaOld: (m2, d, y) => `${Math.round(m2)}㎡ · ${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월 거래 · ${y}년 전`,
  metaN: (n) => `최근 1년 ${fmt(n)}건`,
  range: (a, b) => `${a} ~ ${b}`,
  /** DS5-2 P0-4: 배지 "추정"과 글 "추정"이 겹쳐 보여 배지를 빼고 글 하나로 */
  estimate: (a) => `추정 시세 약 ${a}`
};
function priceView(row, prefer = []) {
  const trade = cardTrade(row, prefer);
  let main = null;
  let meta = null;
  if (trade?.ago !== void 0) {
    main = wonFull(trade.p);
    meta = PRICE_COPY.metaOld(trade.m2, trade.d, trade.ago);
  } else if (trade) {
    if (trade.n >= 2 && trade.lo !== void 0 && trade.hi !== void 0 && wonShort(trade.lo) !== wonShort(trade.hi)) {
      main = PRICE_COPY.range(wonShort(trade.lo), wonShort(trade.hi));
      meta = PRICE_COPY.metaN(trade.n);
    } else {
      main = wonFull(trade.p);
      meta = PRICE_COPY.meta1(trade.m2, trade.d);
    }
  }
  const band = trade?.band ?? prefer.find((b) => row?.summary.est?.[b]?.p50) ?? null;
  const p50 = band ? row?.summary.est?.[band]?.p50 : null;
  const gapKey = trade ? null : row?.summary.price_gap ?? null;
  return { main, meta, estimate: p50 ? PRICE_COPY.estimate(wonPin(p50)) : null, trade, old: trade?.ago !== void 0, gap: gapKey ? PRICE_GAP_TEXT[gapKey] : null };
}

// src/app/v2/list/listV2Model.ts
function formatMatch(met, total) {
  const m2 = Math.max(0, Math.min(met, total));
  const tone = total > 0 && m2 === total ? "all" : total > 0 && m2 * 2 >= total ? "half" : "low";
  return { met: m2, total, text: total > 0 ? plainList.matchOf(total, m2) : plainList.matchNone, badge: total > 0 ? `${m2}/${total}` : null, tone, cells: Array.from({ length: total }, (_, i) => i < m2) };
}
var matchOf = (it) => formatMatch(it.metCount, it.metCount + it.unmetCount + it.unknownCount);
var byName = (a, b) => a.name.localeCompare(b.name, "ko");
function sortItems2(items, key, priceOf) {
  const arr2 = [...items];
  if (key === "name") return arr2.sort(byName);
  if (key === "match")
    return arr2.sort((a, b) => {
      if (b.metCount !== a.metCount) return b.metCount - a.metCount;
      const pa = priceOf(a);
      const pb = priceOf(b);
      if (pa === null || pb === null) return pa === pb ? byName(a, b) : pa === null ? 1 : -1;
      return pa - pb || byName(a, b);
    });
  const dir = key === "price_asc" ? 1 : -1;
  return arr2.sort((a, b) => {
    const pa = priceOf(a);
    const pb = priceOf(b);
    if (pa === null || pb === null) return pa === pb ? byName(a, b) : pa === null ? 1 : -1;
    return (pa - pb) * dir || byName(a, b);
  });
}
var SEARCH_MAX = 8;
var normName = (s) => s.replace(/\s+/g, "").toLowerCase();
function searchRows(q, rows, max = SEARCH_MAX) {
  const k = normName(q);
  if (!k) return [];
  const hits = [];
  for (const r of rows) {
    if (r.retired) continue;
    const at = Math.min(...[r.name, ...r.aliases].map((n) => normName(n).indexOf(k)).filter((i) => i >= 0));
    if (Number.isFinite(at)) hits.push({ r, at });
  }
  return hits.sort((a, b) => a.at - b.at || byName(a.r, b.r)).slice(0, max).map((h) => h.r);
}

// src/mcp/siteView.ts
var SITE_COLOR_LABEL = {
  green: fitStatus.match.label,
  blue: fitStatus.blue.label,
  yellow: fitStatus.check.label,
  red: fitStatus.outside.label,
  gray: fitStatus.noData.label
};
function listupDataOf(master, regulations) {
  return { master, conditions: listupConditions_default, commute: {}, regulations: regulations ?? null };
}
function siteListup(entries, data, today) {
  const fields = linkEntriesToConfirmedIntake(entries, `${today}T00:00:00.000Z`);
  return listupRun({ fields, money: null }, data, { today });
}
function siteViewOf(cxId, r, row) {
  const item = r.items.find((x) => x.cx_id === cxId);
  const ex = item ? void 0 : r.excluded.find((x) => x.cx_id === cxId);
  if (!item && !ex) return null;
  const color = toFitColor(item ?? ex, null);
  const m2 = item ? matchOf(item) : null;
  const pv = priceView(row, item?.fitAreas ?? []);
  return {
    color,
    color_label: SITE_COLOR_LABEL[color],
    match: m2 && m2.total > 0 ? { met: m2.met, total: m2.total, text: m2.text } : null,
    excluded_reasons: ex ? ex.reasons.map((x) => x.code) : [],
    recent_price: pv.main ? { text: pv.main, meta: pv.meta, older_than_1y: pv.old } : null
  };
}
function siteCounts(r, master, dongCode = null) {
  const out = { green: 0, blue: 0, yellow: 0, red: 0, gray: 0 };
  const bjd2 = dongCode ? new Map(master.complexes.map((c) => [c.cx_id, c.bjd_code])) : null;
  for (const x of [...r.items, ...r.excluded]) {
    if (bjd2 && bjd2.get(x.cx_id) !== dongCode) continue;
    out[toFitColor(x, null)] += 1;
  }
  return out;
}
var ALLOW = [
  /^complex\.(households|approved_year|dong_count|top_floor|parking_per_household|center)$/,
  /^price\.est\.[^.]+\.(p50|range80|grade)$/,
  /^trade\.[^.]+\.(count_12m|recent\.1|range_12m|sales_36m)$/,
  /^rent\.[^.]+\.(jeonse_median|jeonse_n|recent)$/,
  /^edu\.(school\.(assigned|dist_m|zone_basis)|middle\.(nearest|dist_m)|academy\.(r500m|r1km)|library\.(nearest|dist_m))$/,
  /^transit\.station\.(nearest|line|dist_m|second|second_dist_m|beyond_2km)$/,
  /^transit\.stations\.r2km(\.count)?$/,
  /^life\./,
  /^redev\.(self|near)$/,
  /^gosi\.[^.]+\.stage$/,
  /^reg\./
];
function siteFactsOf(file) {
  if (!file) return [];
  return file.facts.filter((f) => ALLOW.some((re) => re.test(f.id))).map((f) => ({ id: f.id, value: f.value, ...f.unit ? { unit: f.unit } : {}, as_of: f.as_of ?? null, status: f.status, ...f.source ? { source: f.source } : {} }));
}

// src/mcp/factOut.ts
var complexSiteLink = (origin, urlId) => `${origin}/list?c=${encodeURIComponent(urlId)}&d=1`;
var listSiteLink = (origin) => `${origin}/list`;
var SourceBook = class {
  list = [];
  idx(s) {
    if (!s) return void 0;
    let i = this.list.indexOf(s);
    if (i < 0) i = this.list.push(s) - 1;
    return i + 1;
  }
};
function factOut(f, book) {
  return {
    id: f.id,
    value: f.value,
    ...f.unit ? { unit: f.unit } : {},
    as_of: f.as_of ?? null,
    ...f.status === "unverified" ? { unverified: true } : {},
    ...f.status === "unknown" ? { unknown: true } : {},
    ...f.source ? { src: book.idx(f.source) } : {}
  };
}

// src/domain/complexId.ts
var PREFIXES = [
  ["kapt:", "kapt-"],
  ["aptseq:", "aptseq-"]
];
function toUrlId(cxId) {
  for (const [from, to] of PREFIXES) if (cxId.startsWith(from)) return `${to}${cxId.slice(from.length)}`;
  return cxId.includes(":") || cxId.includes("/") || cxId === "" ? null : cxId;
}

// src/mcp/tools.ts
var MCP_MAX_BODY = 32 * 1024;
var MCP_FORBIDDEN_WORDS = [...FORBIDDEN_WORDS, "순위", "인기", "랭킹"];
function mcpForbiddenIn(text) {
  const base = forbiddenIn(text);
  const extra = ["순위", "인기", "랭킹"].filter((w) => text.includes(w));
  return [.../* @__PURE__ */ new Set([...base, ...extra])];
}
var FORM_GUIDE = [
  '사용자가 직접 말한 값은 basis: "said"로 채워 주세요.',
  '말하지 않았어도 지금·이전 대화나 기억하는 사용자 정보(가족, 직장, 생활 방식, 성향 등)로 추론할 수 있으면 최대한 채우고, basis: "inferred"와 까닭 why(한 줄)를 적어 주세요.',
  "근거가 전혀 없는 항목만 비워 두세요. 채울 항목이 거의 없으면 활용 방식·관심 동·집 종류를 사용자에게 먼저 짧게 물어봐 주세요.",
  "값은 options에 있는 value만 써 주세요(관심 동은 동 이름도 돼요).",
  "보유 자산·소득·대출 같은 돈 정보는 추론이어도 넣지 마세요. 사용자가 앱에서 직접 넣어요.",
  "사용자가 6자리 연결 코드를 주면 send_conditions로, 없으면 build_condition_link로 링크를 주세요.",
  "사용자가 앱에서 미리 보고 확인해야 들어가요. 추론한 값도 사용자가 고칠 수 있어요."
];
var DETAIL_TOOL_LINE = "기본 응답은 짧은 요약이에요. 더 필요하면 detail: true를 주세요.";
var STATION_TOOL_LINE = `'역 가까움' 기준은 ${STATION_LINK_KEY}(300·500·700·1000, 비우면 500)로 줄 수 있어요. 역 기준은 직선거리예요.`;
var PURPOSE_TOOL_LINE = `목적(purpose)은 first_home(${PURPOSE_LABEL.first_home}: ${PURPOSE_DESC.first_home}) · move_up(${PURPOSE_LABEL.move_up}: ${PURPOSE_DESC.move_up}) · remote_investor(${PURPOSE_LABEL.remote_investor}: ${PURPOSE_DESC.remote_investor}) · unset(${PURPOSE_LABEL.unset}) 중 하나예요. 대화에서 사용자 목적이 분명할 때만 넣고, 추측해서 넣지 마세요. 목적은 판정 결과를 바꾸지 않습니다.`;
var OFFICETEL_USE_UNKNOWN = "오피스텔이 업무용인지 주거용인지는 이 데이터로 알 수 없습니다.";
var TYPE_LENS_TOOL_LINE = "유형 조건은 선호 조건과 같은 모양으로 줄 수 있어요: 'pref.outside_land_permit'(토지거래허가구역 밖 — 토지거래허가 대상이 아닌 단지), 'pref.in_redevelopment'(정비사업 진행 단지 — 단지 대표점이 계획 사업 구역 안), 'pref.officetel_only'(오피스텔 — 집 종류가 오피스텔). " + OFFICETEL_USE_UNKNOWN;
var ANSWERS_TOOL_LINE = "answers는 사용자가 직접 답한 것만 넣고 추측하지 마세요.";
var ANSWERS_COMPLEX_LINE = `목적과 함께 answers(사용자가 앱 "더 알려 주기"에 답한 범주 답 — 예/아니요/모름, 집 수 구간, 있음/없음, 지금 집 산 시점은 "entered" | "unknown"만)를 주면 purpose_view 규칙 문장을 그 답에 맞춰 바꾸고 variant_applied를 붙여요. 판정 결과는 바뀌지 않습니다. ${ANSWERS_TOOL_LINE}`;
var MEDIA_COMPLEX_LINE = `facts_for_ai.media에는 평면도 출처(floorplans)와 단지 근처 사업 조감도 출처(nearby_renderings — 구역 안이거나 1km 안, 최대 3곳) 링크만 담아요. 이미지는 담지 않아요. confirmed가 false면 아직 확인 전이에요. ${MEDIA_TOOL_LINE}`;
var PURPOSE_COMPLEX_LINE = "목적(purpose, build_condition_link와 같은 4종)을 주면 facts_for_ai.purpose_view에 그 목적에서 먼저 볼 규칙(이 단지에 해당하는 것만, 최대 9개)과 한 줄 요약 틀 번호를 담아요. 목적은 판정 결과를 바꾸지 않습니다.";
var LAND_PRICE_TOOL_LINE = "공시지가 값은 사이트 화면에서 확인하도록 안내하고, 공시지가를 시세나 투자 판단 근거로 설명하지 마세요.";
var PLAN_MASSING_COMPLEX_LINE = "facts_for_ai.plan_massing에는 근처 계획 사업마다 계획 도면을 보고 만든 동별 추정 모형이 있는지·상세 단계(lod)·계획 단계(plan_stage: concept 구상안 예시 배치 · notice 정비계획 결정고시 · approved 사업시행인가 이후 · unknown 확인 못 함)·동 수·고시 최고층·층수 출처별 동 수·확인 상태·출처만 담아요(좌표는 담지 않아요). 추정 모형이라 실제와 다를 수 있어요.";
var TRANSIT_COMPLEX_LINE = "facts_for_ai.transit에는 단지 대표점에서 가까운 지하철역 최대 2곳의 이름·노선·직선 거리(m)·걷는 시간(분, 직선 거리 ÷ 분당 80m 올림)을 담아요. 걷는 시간은 직선 거리 기준 어림이므로 실제 경로 시간으로 단정하지 마세요.";
var FEE_MCP_LINE_APT = "관리비: 사이트 단지 상세에서 확인(K-apt 단지 공개 자료 — 값은 담지 않아요)";
var FEE_MCP_LINE_OFFICETEL = "관리비: K-apt 공개 관리비 자료가 없는 집 종류(오피스텔)예요";
var FEE_TOOL_LINE = "facts_for_ai.fees는 관리비 안내 한 줄이에요. 관리비·장기수선충당금은 K-apt 단지 공개 자료이고 기준 월이 있어요 — 값은 사이트 단지 상세에서 확인하도록 안내하세요.";
var LAND_PRICE_COMPLEX_LINE = `facts_for_ai.land_price에는 공시지가 자료가 있는지(available)·연도 범위·출처·원문 주소·확인 상태(verified)만 담아요(값은 담지 않아요). ${LAND_PRICE_TOOL_LINE}`;
var TOOL_TEXT = {
  get_condition_form: {
    title: "조건 양식 보기",
    description: "프로피디아(강남구 아파트·오피스텔 조건 비교)에 넣을 수 있는 조건 항목과 선택지, 채우는 원칙을 알려 줘요. 대화와 기억에서 조건을 찾아 채울 때 먼저 불러 주세요. 앱에 아무것도 저장하지 않아요."
  },
  build_condition_link: {
    title: "조건 링크 만들기",
    description: `채운 조건으로 프로피디아 조건 링크를 만들어요. 항목마다 basis("said" = 직접 말함, "inferred" = 대화·기억에서 추론)와 추론했으면 까닭 why(한 줄)를 함께 주세요. 사용자가 링크를 눌러야 앱에 들어가고, 앱에서 미리 보고 적용할지 정해요. 돈 정보는 받지 않고, 이 서버는 아무것도 저장하지 않아요. ${STATION_TOOL_LINE} ${TYPE_LENS_TOOL_LINE} ${PURPOSE_TOOL_LINE}`
  },
  count_matching: {
    title: "조건으로 단지 수 세기",
    description: `채운 조건으로 강남구(또는 한 동) 단지를 신호등 색별로 몇 곳인지 세요. 앱과 같은 판정·같은 자료를 써요. 단지 목록·점수는 내지 않아요. 앱에 아무것도 저장하지 않아요. 파랑은 앱에서 사용자가 넣은 돈으로만 계산돼요. 여기서는 돈 정보를 받지 않아 늘 0이에요. ${STATION_TOOL_LINE} ${TYPE_LENS_TOOL_LINE} ${DETAIL_TOOL_LINE}`
  },
  get_complex: {
    title: "단지 한 곳 보기",
    description: `단지 id로 이름·동·집 종류·준공 연도·세대수 같은 앱 단지 카드의 기본 사실과 출처를 알려 줘요. 조건(fields, build_condition_link와 같은 모양 — 돈 정보는 받지 않음)을 주면 facts_for_ai에 그 조건과 비교한 사실(맞는 것·안 맞는 것·알아 둘 규칙)과 주변 계획(고시 숫자·쪽)을 담아요. 가격은 사용자 앱에서만 판정돼요. ${FACTS_FOR_AI_TOOL_LINE} 다른 단지와 비교하지 않아요. 앱에 아무것도 저장하지 않아요. ${PURPOSE_COMPLEX_LINE} ${PURPOSE_VIEW_TOOL_LINES.join(" ")} ${ANSWERS_COMPLEX_LINE} ${MEDIA_COMPLEX_LINE} ${LAND_PRICE_COMPLEX_LINE} ${PLAN_MASSING_COMPLEX_LINE} ${TRANSIT_COMPLEX_LINE} ${FEE_TOOL_LINE} ${DETAIL_TOOL_LINE}`
  },
  send_conditions: {
    title: "연결 코드로 조건 보내기",
    description: `사용자가 앱에서 받은 6자리 코드를 직접 말했을 때만 쓰세요. 코드를 짐작하지 마세요. 항목마다 basis("said" | "inferred")와 추론했으면 까닭 why(한 줄)를 함께 주세요. 앱에 바로 들어가지 않고, 사용자가 앱에서 확인해야 들어가요. 보낸 조건은 10분 뒤 지워지고 돈 정보는 받지 않아요. ${STATION_TOOL_LINE}`
  }
};
var ConnectCodeInputSchema = z6.string().min(6).max(20).regex(/^[\d\s-]+$/, "숫자 6자리 코드예요");
var FieldInput = z6.strictObject({
  value: z6.unknown(),
  said: z6.boolean().optional(),
  basis: z6.string().max(20).optional().describe('"said" = 사용자가 직접 말함, "inferred" = 대화·기억에서 추론'),
  why: z6.string().max(1e3).optional().describe("inferred일 때 추론한 까닭 한 줄(60자 이하, 넘으면 잘려요)")
});
var FieldsInputSchema = z6.record(z6.string().min(1).max(64), FieldInput).refine((o) => Object.keys(o).length <= 60, "항목이 너무 많아요");
var DetailInputSchema = z6.boolean().optional().describe("true면 자세한 응답(사실 전부·조건 비교·출처). 기본은 짧은 요약이에요");
var PurposeInputSchema = z6.enum(PURPOSES).describe("사용자 목적(대화에서 분명할 때만). 판정 결과는 바뀌지 않아요");
var AnswersInputSchema = z6.strictObject(
  Object.fromEntries(QUESTION_KEYS.map((k) => [k, z6.enum(factValuesOf(k)).optional()]))
).describe(`${ANSWERS_TOOL_LINE} 질문 키: ${QUESTION_KEYS.join(", ")}`);
var BjdInputSchema = z6.string().regex(/^\d{10}$/, "법정동 코드는 숫자 10자리예요");
var ComplexIdInputSchema = z6.string().min(3).max(64).regex(/^(kapt:|aptseq:|OF-)[A-Za-z0-9:_-]+$/, "단지 id 형식이 아니에요");
function fieldsToEntries(fields) {
  const entries = {};
  const dropped = [];
  const drop2 = (key, reason) => dropped.push({ key, reason, text: DROP_REASON_TEXT[reason] });
  const station = { dropped: [] };
  for (const [key, f] of Object.entries(fields)) {
    if (key === STATION_LINK_KEY) {
      acceptStation(station, f);
      for (const d of station.dropped.splice(0)) drop2(d.key, d.reason);
      continue;
    }
    const r = acceptAiField(key, f);
    for (const reason of r.dropped) drop2(r.key, reason);
    if (r.entry) putEntry(entries, r.key, r.entry);
  }
  return typeof station.stationM === "number" ? { entries, dropped, stationM: station.stationM } : { entries, dropped };
}
function getConditionForm() {
  const f = toFormSchema();
  const fields = f.fields.flatMap(
    (x) => x.key === "conditions.dongs" ? [{ ...x, options: dongOptions() }] : (
      // P48 D129 역 가까움 바로 뒤에 기준(m) 칸(돈 칸이 아님 — AI가 보낼 수 있음)
      x.key === `pref.${STATION_PREF_ID}` ? [x, { ...STATION_FORM_FIELD, options: STATION_FORM_FIELD.options.map((o) => ({ ...o })) }] : [x]
    )
  );
  return { ...f, groups: f.groups.filter((g) => CONDITION_GROUPS.some((c) => c.id === g.id)), fields, guide: FORM_GUIDE };
}
var LINK_NOTE = "이 링크를 사용자에게 주세요. 사용자가 눌러야 앱에서 미리 보고 적용할지 정해요.";
var inferredText = (n) => `AI가 추론한 항목 ${n}개(사용자가 앱에서 확인해요).`;
var countInferred = (entries) => Object.values(entries).filter((e) => e.s === "llm").length;
function buildConditionLink(fields, origin, purpose) {
  const { entries, dropped, stationM } = fieldsToEntries(fields);
  const inferred = countInferred(entries);
  const p = purpose && purpose !== "unset" ? { purpose } : {};
  return { link: conditionLinkUrl(origin, entries, { stationM, ...p }), filled: Object.keys(entries).length, inferred, dropped, note: `${LINK_NOTE} ${inferredText(inferred)}` };
}
var COUNT_FIRST_SENTENCE = "돈 정보는 앱에서 직접 넣어야 해서, 지금은 예산을 모르는 단지가 '확인이 필요해요'로 나와요. 앱에서 보유 자산·대출을 넣으면 달라져요.";
var countMessage = (yellowByEmpty) => `${COUNT_FIRST_SENTENCE} 빈 칸 때문에 노랑이 된 수: ${yellowByEmpty.toLocaleString("ko-KR")}곳.`;
var COUNT_NOTE = "신호등 색은 점수가 아니라 고른 조건과 비교한 분류예요.";
function countMatching(fields, dong, data) {
  const { entries, dropped, stationM } = fieldsToEntries(fields);
  const r = countForEntries(entries, data, { dong, stationM });
  const master = data.master;
  const site = master ? { site_counts: siteCounts(siteListup(entries, listupDataOf(master, data.files.regulations), data.today), master, dong), site_note: SITE_COUNT_NOTE } : {};
  return { message: countMessage(r.becauseOfEmpty.yellow), ...r, ...site, dropped, note: COUNT_NOTE };
}
var SITE_COUNT_NOTE = "site_counts는 사이트 단지 목록 지도와 같은 함수로 센 색별 개수예요. 예산은 받지 않아 가격 판정이 필요한 단지는 회색·노랑으로 셌어요.";
function mediaOf(id, data, planItems) {
  return mediaRecord(id, data.floorplans, data.future, planItems);
}
function landPriceOf(id, data) {
  return landPriceRecord(id, data.landPrice);
}
function planMassingOf(planItems, data) {
  return planMassingRecords(planItems, data.planModels);
}
function transitOf(id, data) {
  return transitRecord(id, data.transit);
}
function getComplex(id, data, fields = {}, purpose, answers) {
  const base = complexFacts(id, data);
  if (!base) return { found: false, text: "이 id의 단지를 찾지 못했어요" };
  const { entries, dropped, stationM } = fieldsToEntries(fields);
  let ctx = null;
  const facts = complexFactsForAi(id, entries, data, { stationM }, (c2) => ctx = c2);
  const c = ctx;
  const lp = landPriceOf(id, data);
  const tr2 = transitOf(id, data);
  const withMedia = facts && c ? { ...facts, fees: base.kind === "아파트" ? FEE_MCP_LINE_APT : FEE_MCP_LINE_OFFICETEL, media: mediaOf(id, data, c.planItems), ...lp ? { land_price: lp } : {}, plan_massing: planMassingOf(c.planItems, data), ...tr2 ? { transit: tr2 } : {} } : facts;
  const site_view = data.master ? siteViewOf(id, siteListup(entries, listupDataOf(data.master, data.files.regulations), data.today), data.master.complexes.find((x) => x.cx_id === id)) : null;
  const siteBlock = site_view ? { site_view } : {};
  if (!withMedia || !c || !purpose || purpose === "unset") return { ...base, ...siteBlock, facts_for_ai: withMedia, dropped };
  const pv = mcpPurposeView(
    purposeViewOf({
      purpose,
      result: c.result,
      // 돈 줄(가격)은 넣지 않는다 — MCP는 돈을 받지 않아 가격 줄이 원래 없지만 한 번 더 거른다
      prosCons: { ...c.prosCons, good: moneyFree(c.prosCons.good), short: moneyFree(c.prosCons.short) },
      facts: { areaRegs: areaRegsOf(data.files.regulations), redevelopment: redevelopmentOf(c.planItems), dongNotices: dongNoticesOf(data.files.gosi, base.dongCode) },
      file: data.persona ?? null,
      use: listingUse(c.sections),
      prefLabel: (pid) => PREFERENCES.find((p) => p.id === pid)?.label ?? pid,
      // P56 범주 답(검사를 거친 값만 — 연·월 없음)
      answers: answers ? Object.fromEntries(Object.entries(answers).filter(([, v]) => typeof v === "string")) : void 0
    })
  );
  return { ...base, ...siteBlock, facts_for_ai: pv ? { ...withMedia, purpose_view: pv } : withMedia, dropped };
}
async function getComplexWithFacts(id, data, fields = {}, purpose, answers) {
  const out = getComplex(id, data, fields, purpose, answers);
  if ("found" in out) return out;
  const urlId = data.master?.complexes.find((x) => x.cx_id === id)?.url_id;
  const file = urlId && data.readFacts ? await data.readFacts(urlId) : null;
  const site_facts = siteFactsOf(file);
  return site_facts.length ? { ...out, site_facts, site_facts_as_of: file?.built_at ?? null } : out;
}
var KEY_FACT_PATTERNS = [
  "price.est.{b}.p50",
  "trade.{b}.count_12m",
  "rent.{b}.jeonse_median",
  "transit.station.nearest",
  "transit.station.dist_m",
  "edu.school.assigned",
  "edu.school.dist_m",
  "reg.land-permit-seoul-apt",
  "redev.self",
  "complex.parking_per_household"
];
var KEY_FACTS_MAX = 10;
function keyFactRows(facts) {
  const ids = new Set(keyFactsOf(facts).map((f) => f.id));
  return facts.filter((f) => ids.has(f.id)).sort((a, b) => keyRank(a.id) - keyRank(b.id));
}
var keyRank = (id) => KEY_FACT_PATTERNS.findIndex((p) => new RegExp(`^${p.replace(/\./g, "\\.").replace("{b}", "[^.]+")}$`).test(id));
function keyFactsOf(facts) {
  let band = null;
  let best = -1;
  for (const f of facts) {
    const m2 = /^trade\.([^.]+)\.count_12m$/.exec(f.id);
    if (m2 && typeof f.value === "number" && f.value > best) [band, best] = [m2[1], f.value];
  }
  band ??= facts.map((f) => /^price\.est\.([^.]+)\.p50$/.exec(f.id)?.[1]).find((b) => !!b) ?? null;
  const out = [];
  for (const p of KEY_FACT_PATTERNS) {
    if (p.includes("{b}") && !band) continue;
    const f = facts.find((x) => x.id === p.replace("{b}", band ?? ""));
    if (f) out.push({ id: f.id, value: f.value, ...f.unit ? { unit: f.unit } : {}, status: f.status });
  }
  return out.slice(0, KEY_FACTS_MAX);
}
var COMPLEX_DETAIL_HINT = "더 필요하면 sections(facts 사실 전부 · conditions 조건 비교 · purpose 목적별 규칙 · plan 계획 사업 · media 조감도·평면도 · transit 가까운 역 · land_price 공시지가 유무)를 고르거나 detail: true(전부)를 주세요.";
var COMPLEX_SECTIONS = ["facts", "conditions", "purpose", "plan", "media", "transit", "land_price"];
var SectionsInputSchema = z6.array(z6.enum(COMPLEX_SECTIONS)).max(COMPLEX_SECTIONS.length).describe("요약에 더할 구역(여러 개 가능)");
function sectionsOf(full, sections, book) {
  const f = full.facts_for_ai;
  const out = {};
  for (const s of sections) {
    if (s === "facts") out.facts = (full.site_facts ?? []).map((x) => factOut(x, book));
    else if (s === "conditions" && f) out.conditions = { good: f.good, short: f.short, rules: f.rules, undetermined: f.undetermined, note: f.note };
    else if (s === "purpose" && f?.purpose_view) out.purpose = f.purpose_view;
    else if (s === "plan" && f) out.plan = { plan_outlook: f.plan_outlook, plan_massing: f.plan_massing ?? [] };
    else if (s === "media" && f?.media) out.media = f.media;
    else if (s === "transit" && f?.transit) out.transit = f.transit;
    else if (s === "land_price" && f?.land_price) out.land_price = f.land_price;
  }
  return out;
}
var COUNT_DETAIL_HINT = "예전 신호등 셈(counts·becauseOfEmpty·countWithLoan)은 detail: true를 주면 와요.";
async function getComplexForTool(id, data, fields = {}, purpose, answers, detail = false, origin = null, sections = []) {
  const full = await getComplexWithFacts(id, data, fields, purpose, answers);
  if (detail || "found" in full) return full;
  const book = new SourceBook();
  const urlId = data.master?.complexes.find((x) => x.cx_id === id)?.url_id ?? toUrlId(id);
  const key_facts = keyFactRows(full.site_facts ?? []).map((f) => factOut(f, book));
  const more = sectionsOf(full, sections, book);
  return {
    id: full.id,
    name: full.name,
    dong: full.dong,
    kind: full.kind,
    builtYear: full.builtYear ?? null,
    households: full.households ?? null,
    ...full.site_view ? { site_view: full.site_view } : {},
    key_facts,
    ...more,
    sources: book.list,
    site_facts_as_of: full.site_facts_as_of ?? null,
    ...origin && urlId ? { link: complexSiteLink(origin, urlId) } : {},
    ...full.dropped.length ? { dropped: full.dropped } : {},
    detail_hint: COMPLEX_DETAIL_HINT
  };
}
function countMatchingForTool(fields, dong, data, detail = false) {
  const full = countMatching(fields, dong, data);
  if (detail || !full.site_counts) return full;
  return { message: COUNT_FIRST_SENTENCE, scope: full.scope, scopeName: full.scopeName, site_counts: full.site_counts, site_note: full.site_note, dropped: full.dropped, note: full.note, detail_hint: COUNT_DETAIL_HINT };
}

// src/mcp/tools10.ts
import { z as z7 } from "zod";

// src/config/glossaryTerms.ts
var GLOSSARY_INDEX = [
  // ── 돈·대출 ─────────────────────────────────────────
  { id: "ltv", term: "LTV", aka: ["주택담보인정비율", "담보인정비율"], category: "money", short: "집값 중에서 은행이 빌려줄 수 있는 몫의 비율이에요.", review: "reviewed" },
  { id: "dsr", term: "DSR", aka: ["총부채원리금상환비율"], category: "money", short: "한 해 소득 중에서 모든 대출의 원금과 이자로 나가는 돈의 비율이에요.", review: "reviewed" },
  { id: "stress-dsr", term: "스트레스 DSR", aka: ["스트레스 가산금리"], category: "money", short: "금리가 오를 수 있다고 보고 금리를 더 높게 잡아 DSR을 계산하는 방식이에요.", review: "reviewed" },
  { id: "mortgage", term: "주택담보대출", aka: ["주담대"], category: "money", short: "사려는 집을 담보로 맡기고 은행에서 빌리는 돈이에요.", review: "reviewed" },
  { id: "credit-loan", term: "신용대출", category: "money", short: "담보 없이 내 소득과 신용만 보고 빌리는 돈이에요.", review: "reviewed" },
  { id: "overdraft", term: "마이너스통장", category: "money", short: "정해 둔 한도 안에서 필요할 때 꺼내 쓰고, 쓴 만큼 이자를 내는 신용대출이에요.", review: "reviewed" },
  { id: "annuity", term: "원리금균등", aka: ["원리금균등상환"], category: "money", short: "매달 갚는 원금과 이자를 합친 금액이 처음부터 끝까지 같은 방식이에요.", review: "reviewed" },
  { id: "equal-principal", term: "원금균등", aka: ["원금균등상환"], category: "money", short: "매달 같은 금액의 원금에 남은 빚의 이자를 더해 갚는 방식이에요.", review: "reviewed" },
  { id: "bullet", term: "만기일시", aka: ["만기일시상환"], category: "money", short: "빌리는 동안은 이자만 내고, 원금은 끝나는 날 한꺼번에 갚는 방식이에요.", review: "reviewed" },
  { id: "after-tax-rate", term: "세후 금리", category: "money", short: "예금 이자에서 세금을 떼고 실제로 받는 이자의 비율이에요.", review: "reviewed" },
  { id: "opportunity-cost", term: "기회비용", category: "money", short: "하나를 고르느라 포기한 다른 선택에서 얻을 수 있었던 이익이에요.", review: "reviewed" },
  { id: "required-growth", term: "필요 연 상승률", category: "money", short: "팔았을 때 예금에 둔 것과 같아지려면 집값이 해마다 올라야 하는 비율이에요.", review: "reviewed" },
  { id: "breakeven-rent", term: "손익분기 임대료", aka: ["손익분기 월세"], category: "money", short: "집값이 오르지 않아도 예금과 같아지려면 받아야 하는 월세예요.", review: "reviewed" },
  { id: "acquisition-costs", term: "부대비용", aka: ["취득 부대비용"], category: "money", short: "집값 말고도 집을 살 때 함께 드는 세금과 수수료 같은 돈이에요.", review: "reviewed" },
  { id: "acquisition-tax", term: "취득세", category: "money", short: "집이나 땅을 샀을 때 지방자치단체에 내는 세금이에요.", review: "reviewed" },
  // P56 "더 알려 주기"·답 조건 문장(취득세 집 수를 세대 기준으로 셈). 숫자 없이, 검토 전
  { id: "household", term: "세대", category: "money", short: "주민등록에 함께 올라 같이 사는 가족 묶음이에요. 집 수를 셀 때 이 묶음을 함께 볼 수 있어요.", review: "reviewed" },
  { id: "brokerage-fee", term: "중개보수", aka: ["중개수수료"], category: "money", short: "공인중개사가 거래를 도와준 대가로 내는 돈이에요.", review: "reviewed" },
  { id: "cash", term: MONEY_CONCEPTS.cash.name, category: "money", short: MONEY_CONCEPTS.cash.definition, review: "reviewed" },
  { id: "equity", term: MONEY_CONCEPTS.equity.name, category: "money", short: MONEY_CONCEPTS.equity.definition, review: "reviewed" },
  { id: "net-out-of-pocket", term: MONEY_CONCEPTS.netOutOfPocket.name, category: "money", short: MONEY_CONCEPTS.netOutOfPocket.definition, review: "reviewed" },
  { id: "assets-total", term: ASSETS_TOTAL_LABEL, aka: ["보유 자산"], category: "money", short: "보유 현금·예금, 처분할 자산, 돌려받을 보증금을 모두 더한 돈이에요.", review: "reviewed" },
  // ── 집과 거래 ───────────────────────────────────────
  { id: "area-band", term: "평형대", category: "home", short: "전용면적을 평 단위로 묶어 10평대·20평대처럼 나눈 구간이에요.", review: "reviewed" },
  { id: "exclusive-area", term: "전용면적", category: "home", short: "현관문 안쪽, 우리 집만 쓰는 공간의 넓이예요.", review: "reviewed" },
  // P57 조감도·평면도(숫자 없이, 검토 전)
  { id: "rendering", term: "조감도", aka: ["투시도"], category: "planning", short: "지을 건물을 하늘에서 내려다본 것처럼 그린 그림이에요. 계획 초안이라 실제와 다를 수 있어요.", review: "reviewed" },
  { id: "floorplan", term: "평면도", category: "home", short: "집 안의 방·거실·부엌 자리를 위에서 본 모양으로 그린 그림이에요.", review: "reviewed" },
  { id: "supply-area", term: "공급면적", category: "home", short: "전용면적에 계단·복도처럼 함께 쓰는 공간을 나눠 더한 넓이예요.", review: "reviewed" },
  { id: "owner-occupy", term: "실거주", category: "home", short: "산 집에 내가 직접 들어가 사는 것이에요.", review: "reviewed" },
  { id: "jeonse", term: "전세", category: "home", short: "큰 보증금을 맡기고 월세 없이 집을 빌려 사는 방식이에요.", review: "reviewed" },
  { id: "wolse", term: "월세", category: "home", short: "보증금을 맡기고 매달 정해진 돈을 내며 집을 빌려 사는 방식이에요.", review: "reviewed" },
  { id: "deposit", term: "보증금", category: "home", short: "집을 빌릴 때 집주인에게 맡겼다가 계약이 끝나면 돌려받는 돈이에요.", review: "reviewed" },
  { id: "jeonse-ratio", term: "전세가율", category: "home", short: "집값에서 전세 보증금이 차지하는 비율이에요.", review: "reviewed" },
  { id: "actual-price", term: "실거래가", aka: ["실거래"], category: "home", short: "실제로 사고판 값으로, 나라에 신고된 거래 금액이에요.", review: "reviewed" },
  { id: "estimate-range", term: "추정 범위", category: "home", short: "비슷한 거래들로 계산한 시세의 아래쪽·가운데·위쪽 값이에요.", review: "reviewed" },
  { id: "estimate-grade", term: "추정 등급", aka: ["신뢰도 등급"], category: "home", short: "추정 시세를 얼마나 믿을 수 있는지 A·B·C로 나눈 표시예요.", review: "reviewed" },
  { id: "fit-status", term: "조건 비교 색", aka: ["신호등"], category: "home", short: "단지를 내가 고른 조건과 비교해 초록·파랑·노랑·빨강·회색으로 나눈 표시예요.", review: "reviewed" },
  { id: "median", term: "중앙값", category: "home", short: "값들을 크기 순서로 세웠을 때 한가운데 있는 값이에요.", review: "reviewed" },
  { id: "official-land-price", term: "공시지가", category: "home", short: "나라가 해마다 정해 알리는 땅 1㎡의 가격이에요.", review: "reviewed" },
  { id: "individual-land-price", term: "개별공시지가", category: "home", short: "필지 하나하나에 대해 시·군·구가 정해 알리는 땅 1㎡의 가격이에요.", review: "reviewed" },
  { id: "apt-official-price", term: "공동주택 공시가격", aka: ["공시가격"], category: "home", short: "아파트 같은 공동주택 한 채마다 나라가 정해 알리는 가격이에요.", review: "reviewed" },
  { id: "building-register", term: "건축물대장", category: "home", short: "건물의 위치·면적·용도·지은 날 같은 정보를 적어 둔 공식 장부예요.", review: "reviewed" },
  { id: "use-approval-date", term: "사용승인일", aka: ["준공일"], category: "home", short: "다 지은 건물을 써도 된다고 구청 등이 승인한 날이에요.", review: "reviewed" },
  { id: "chopuma", term: "초품아", category: "home", short: "단지 안이나 바로 옆에 초등학교가 있는 아파트를 부르는 말이에요.", review: "reviewed" },
  { id: "school-zone-map", term: "학구도", aka: ["통학구역"], category: "home", short: "초등학교마다 다니는 아이들이 사는 범위를 그려 둔 지도예요.", review: "reviewed" },
  // P53 목적 3종(D169). 세금·대출 숫자는 넣지 않는다
  { id: "purpose-first-home", term: "무주택 실수요자", category: "home", short: "지금 가진 집이 없고, 직접 들어가 살 집을 찾는 사람이에요.", review: "reviewed" },
  { id: "purpose-move-up", term: "갈아타기 1주택자", category: "home", short: "집이 1채 있고, 다른 집으로 옮기거나 더 넓은 집으로 가려는 사람이에요.", review: "reviewed" },
  { id: "purpose-remote-investor", term: "원정 투자자", category: "home", short: "다른 지역에 살면서, 직접 살기보다 투자 목적으로 집을 보는 사람이에요.", review: "reviewed" },
  // ── 규제 ────────────────────────────────────────────
  { id: "adjusted-area", term: "조정대상지역", category: "regulation", short: "나라가 집값 흐름을 보고 대출·세금 규칙을 더 엄격하게 적용하는 지역이에요.", review: "reviewed" },
  { id: "speculation-zone", term: "투기과열지구", category: "regulation", short: "투기가 몰릴 수 있다고 보고 조정대상지역보다 더 강한 규칙을 적용하는 지역이에요.", review: "reviewed" },
  { id: "land-permit-zone", term: "토지거래허가구역", aka: ["토허제", "토허구역"], category: "regulation", short: "이 구역에서 아파트를 사려면 먼저 구청의 허가를 받아야 해요.", review: "reviewed" },
  { id: "residence-duty", term: "실거주 의무", category: "regulation", short: "집을 산 뒤 정해진 기간 동안 그 집에 직접 살아야 하는 의무예요.", review: "reviewed" },
  { id: "regulated-area", term: "규제지역", category: "regulation", short: "조정대상지역과 투기과열지구를 함께 부르는 말이에요.", review: "reviewed" },
  // P55 유형 칩 이름(숫자 없음, 검토 전 — H-52)
  { id: "outside-land-permit", term: "토지거래허가구역 밖", category: "regulation", short: "토지거래허가구역에 들지 않아 사고팔 때 구청 허가가 필요 없는 곳이에요.", review: "reviewed" },
  { id: "in-redevelopment", term: "정비사업 진행 단지", category: "planning", short: "재건축·재개발 같은 정비사업 구역 안에 있는 단지예요.", review: "reviewed" },
  { id: "auction", term: "경매", category: "home", short: "법원이 집을 팔아 빚을 갚게 할 때, 가장 높은 값을 낸 사람에게 파는 방식이에요.", review: "reviewed" },
  // ── 도시계획 ────────────────────────────────────────
  { id: "zoning", term: "용도지역", category: "planning", short: "땅마다 주거·상업·공업처럼 쓸 수 있는 용도와 지을 수 있는 크기를 정한 구분이에요.", review: "reviewed" },
  { id: "district-unit-plan", term: "지구단위계획구역", aka: ["지구단위계획"], category: "planning", short: "동네를 계획적으로 가꾸려고 건물의 쓰임·높이·모양 규칙을 따로 정해 둔 구역이에요.", review: "reviewed" },
  { id: "urban-facility", term: "도시계획시설", category: "planning", short: "도로·공원·학교처럼 도시에 꼭 필요한 시설을 두기로 정한 자리예요.", review: "reviewed" },
  { id: "deemed-zone", term: "의제처리구역", category: "planning", short: "다른 큰 사업을 허가하면서 도시계획 결정도 함께 처리한 것으로 보는 구역이에요.", review: "reviewed" },
  { id: "maintenance-zone", term: "정비구역", category: "planning", short: "낡은 동네를 재개발·재건축하려고 시·구가 범위를 정해 지정한 구역이에요.", review: "reviewed" },
  { id: "reconstruction", term: "재건축", category: "planning", short: "낡은 아파트를 허물고 그 자리에 새 아파트를 짓는 사업이에요.", review: "reviewed" },
  { id: "remodeling", term: "리모델링", category: "planning", short: "건물을 허물지 않고 뼈대를 남긴 채 넓히거나 층을 올려 고치는 일이에요.", review: "reviewed" },
  { id: "reconstruction-check", term: "재건축진단", category: "planning", short: "재건축이 필요할 만큼 건물이 낡았는지 전문 기관이 조사하는 절차예요.", review: "reviewed" },
  { id: "gosi", term: "고시·공고", aka: ["고시", "공고"], category: "planning", short: "나라나 시·구가 정한 계획과 결정을 모두가 알 수 있게 공식으로 알리는 글이에요.", review: "reviewed" },
  // ── 지도 ────────────────────────────────────────────
  { id: "legal-dong", term: "법정동", category: "map", short: "법으로 정한 동 이름이에요. 주소와 토지 기록에 쓰여요.", review: "reviewed" },
  { id: "parcel", term: "필지", category: "map", short: "토지 기록에서 하나의 번호를 가진 땅 한 덩어리예요.", review: "reviewed" },
  { id: "pnu", term: "PNU", aka: ["필지번호"], category: "map", short: "필지마다 붙은 19자리 고유 번호예요.", review: "reviewed" },
  { id: "cadastral-map", term: "지적도", aka: ["연속지적도"], category: "map", short: "필지의 경계와 번호를 그려 둔 공식 지도예요.", review: "reviewed" },
  { id: "layer", term: "레이어", category: "map", short: "지도 위에 겹쳐 그리는 정보 한 겹이에요. 켜고 끌 수 있어요.", review: "reviewed" },
  { id: "zoom", term: "줌", category: "map", short: "지도를 얼마나 크게 확대해서 보는지 나타내는 정도예요.", review: "reviewed" }
];

// src/domain/officialUrl.ts
var OFFICIAL_HOST_SUFFIXES = [".go.kr"];
function isOfficialUrl(u) {
  if (!u) return false;
  try {
    const x = new URL(u);
    return x.protocol === "https:" && OFFICIAL_HOST_SUFFIXES.some((s) => x.hostname.endsWith(s));
  } catch {
    return false;
  }
}

// src/domain/officialDocs.ts
var REGULATION_DOCS = {
  // DS12-C C0-2(D597) 강남구 전체 아파트 근거 = 국토교통부공고 제2025-1219호(강남구 게시 1075072 첨부 공고문, 2026-12-05 확인 — docs/data/SOURCES.md 2-1).
  // 옛 값(gosi.json D5, 1075080)은 서울시 재지정 공고로 압구정동 아파트지구만 해당 — 아래 LAND_PERMIT_APGUJEONG_DOC
  "land-permit-seoul-apt": {
    title: "토지거래허가구역 지정 공고(국토교통부공고 제2025-1219호)",
    url: "https://www.gangnam.go.kr/board/B_000046/1075072/view.do?mid=ID05_0410",
    from: "docs/data/SOURCES.md 2-1(국토교통부공고 제2025-1219호)"
  },
  "adjusted-area": {
    title: "조정대상지역 지정",
    url: "https://law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000265026&chrClsCd=010201",
    from: "gosi.json D7"
  },
  "overheated-district": {
    title: "투기과열지구 지정 공고",
    url: "https://www.law.go.kr/LSW/flDownload.do?flSeq=157417797&bylClsCd=",
    from: "persona-rules.yaml reg_speculation_area"
  }
};
var officialOrNull = (u) => isOfficialUrl(u) ? u : null;

// src/mcp/tools10.ts
var MONEY_NOTE = "돈 정보(예산·소득·대출)는 받지 않아요. 가격이 맞는지는 사용자가 사이트에서 직접 봐요.";
var NOT_JUDGED_NOTE = "사실을 나란히 보여 줄 뿐 어느 단지가 낫다고 정하지 않아요. 판단은 사용자와 AI가 해요.";
var typeName = (t) => t === "officetel" ? "오피스텔" : "아파트";
var ctxOf = (data, origin) => data.master ? { data, origin, rows: new Map(data.master.complexes.filter((r) => !r.retired).map((r) => [r.cx_id, r])) } : null;
var NO_MASTER_TEXT = "단지 목록 자료를 받지 못했어요. 잠시 뒤 다시 해 주세요.";
function briefOf(row, view, origin) {
  return {
    id: row.cx_id,
    name: row.name,
    dong: row.dong_name,
    kind: typeName(row.type),
    color: view?.color ?? "gray",
    color_label: view?.color_label ?? "",
    match: view?.match?.text ?? null,
    recent_price: view?.recent_price ? [view.recent_price.text, view.recent_price.meta].filter(Boolean).join(" · ") : null,
    link: complexSiteLink(origin, row.url_id)
  };
}
var DongInputSchema = z7.string().min(1).max(20).describe("강남구 동 이름(예: 대치동) 또는 법정동 코드 10자리");
var SearchInputShape = {
  fields: FieldsInputSchema.optional(),
  query: z7.string().min(1).max(40).optional().describe("단지 이름 일부(별칭 포함)"),
  dong: DongInputSchema.optional(),
  type: z7.enum(["apt", "officetel"]).optional().describe("apt 아파트 · officetel 오피스텔"),
  limit: z7.number().int().min(1).max(20).optional().describe("최대 몇 곳(기본 10, 최대 20)")
};
var SORT_MATCH_TEXT = "사이트 목록과 같은 순서예요: 고른 조건에 맞는 개수가 많은 단지 먼저, 같으면 이름순. 순서는 평가가 아니에요.";
var SORT_QUERY_TEXT = "이름에 검색어가 앞쪽에 나오는 단지 먼저, 같으면 이름순이에요(조건에 안 맞는 단지도 포함).";
function searchComplexes(input, data, origin) {
  const c = ctxOf(data, origin);
  if (!c) return { error: NO_MASTER_TEXT };
  const { entries, dropped } = fieldsToEntries(input.fields ?? {});
  const r = siteListup(entries, listupDataOf(c.data.master, data.files.regulations), data.today);
  const dongR = input.dong ? resolveDong(input.dong) : null;
  const dongCode = dongR?.ok ? dongR.code : null;
  const limit = input.limit ?? 10;
  const inScope = (row) => !!row && (!dongCode || row.bjd_code === dongCode) && (!input.type || row.type === input.type);
  let rows;
  if (input.query) rows = searchRows(input.query, c.rows.values(), 20).filter(inScope);
  else
    rows = sortItems2(r.items, "match", () => null).map((it) => c.rows.get(it.cx_id)).filter((x) => inScope(x));
  const shown = rows.slice(0, limit);
  return {
    scope: dongCode ? dongNameOf(dongCode) : "강남구 전체",
    ...dongR && !dongR.ok ? { dong_dropped: "강남구 동 이름이나 코드가 아니라 강남구 전체로 찾았어요" } : {},
    sort_basis: input.query ? SORT_QUERY_TEXT : SORT_MATCH_TEXT,
    total: rows.length,
    shown: shown.length,
    site_counts: siteCounts(r, c.data.master, dongCode),
    complexes: shown.map((row) => briefOf(row, siteViewOf(row.cx_id, r, row), origin)),
    ...dropped.length ? { dropped } : {},
    list_link: listSiteLink(origin),
    note: MONEY_NOTE
  };
}
var CompareInputShape = {
  ids: z7.array(ComplexIdInputSchema).min(2).max(5).describe("단지 id 2~5개(search_complexes·get_complex의 id)"),
  fields: FieldsInputSchema.optional()
};
var COMPARE_FACT_IDS = [
  "complex.households",
  "complex.approved_year",
  "transit.station.nearest",
  "transit.station.dist_m",
  "edu.school.assigned",
  "edu.school.dist_m",
  "complex.parking_per_household",
  "redev.self"
];
function compactFact(f) {
  const v = f.value;
  const value = f.id === "redev.self" && v && typeof v === "object" ? [v.name, v.kind, v.stage].filter(Boolean).join(" · ") : f.value;
  const out = { ...f, value };
  if (typeof value !== "number") delete out.unit;
  return out;
}
async function compareComplexes(input, data, origin) {
  const c = ctxOf(data, origin);
  if (!c) return { error: NO_MASTER_TEXT };
  const { entries, dropped } = fieldsToEntries(input.fields ?? {});
  const r = siteListup(entries, listupDataOf(c.data.master, data.files.regulations), data.today);
  const book = new SourceBook();
  const ids = [...new Set(input.ids)];
  const got = await Promise.all(
    ids.map(async (id) => {
      const row = c.rows.get(id);
      if (!row) return { brief: { id, found: false, text: "이 id의 단지를 찾지 못했어요" }, facts: [] };
      const file = data.readFacts ? await data.readFacts(row.url_id) : null;
      return { brief: briefOf(row, siteViewOf(id, r, row), origin), facts: siteFactsOf(file) };
    })
  );
  const table = COMPARE_FACT_IDS.map((fid) => {
    const cells = got.map((g) => g.facts.find((f) => f.id === fid));
    const first = cells.find((x) => !!x);
    if (!first) return null;
    const outs = cells.map((x) => x ? factOut(compactFact(x), book) : null);
    const dates = [...new Set(outs.map((o) => o?.as_of ?? null))];
    return {
      id: fid,
      ...typeof first.value === "number" && first.unit ? { unit: first.unit } : {},
      ...first.source ? { src: book.idx(first.source) } : {},
      as_of: dates.length === 1 ? dates[0] : outs.map((o) => o?.as_of ?? null),
      ...outs.some((o) => o?.unverified) ? { unverified: true } : {},
      values: outs.map((o) => o ? o.value : null)
    };
  }).filter((x) => !!x);
  return { complexes: got.map((g) => g.brief), table, sources: book.list, ...dropped.length ? { dropped } : {}, note: `${NOT_JUDGED_NOTE} 표의 values는 complexes 순서예요. ${MONEY_NOTE}` };
}
var AreaInputShape = { dong: DongInputSchema.optional(), fields: FieldsInputSchema.optional() };
function getAreaSummary(input, data, origin) {
  const c = ctxOf(data, origin);
  if (!c) return { error: NO_MASTER_TEXT };
  const { entries, dropped } = fieldsToEntries(input.fields ?? {});
  const r = siteListup(entries, listupDataOf(c.data.master, data.files.regulations), data.today);
  const countsOf = (code) => {
    let apt = 0;
    let officetel = 0;
    for (const row of c.rows.values()) {
      if (row.bjd_code !== code) continue;
      if (row.type === "officetel") officetel += 1;
      else apt += 1;
    }
    return { apt, officetel };
  };
  const regs = (data.files.regulations?.regulations ?? []).filter((g) => g.scope?.gangnamIncluded).map((g) => ({ id: g.id, name: g.name, verified: g.verified === true, official: REGULATION_DOCS[g.id]?.url ?? null }));
  const dongR = input.dong ? resolveDong(input.dong) : null;
  if (dongR?.ok) {
    const code = dongR.code;
    const notices = dongNoticesOf(data.files.gosi, code).map((n) => ({ title: n.title, official: officialOrNull(n.url) }));
    return {
      dong: dongNameOf(code),
      code,
      complexes: countsOf(code),
      site_counts: siteCounts(r, c.data.master, code),
      gangnam_regulations: regs,
      dong_notices: notices,
      ...dropped.length ? { dropped } : {},
      list_link: listSiteLink(origin),
      note: `색은 고른 조건과 비교한 분류예요. ${MONEY_NOTE}`
    };
  }
  return {
    scope: "강남구 전체",
    ...dongR && !dongR.ok ? { dong_dropped: "강남구 동 이름이나 코드가 아니라 강남구 전체로 보여 줘요" } : {},
    dongs: GANGNAM_DONGS.map((d) => ({ dong: d.name, code: d.code, complexes: countsOf(d.code), site_counts: siteCounts(r, c.data.master, d.code) })),
    gangnam_regulations: regs,
    ...dropped.length ? { dropped } : {},
    list_link: listSiteLink(origin),
    note: `색은 고른 조건과 비교한 분류예요. ${MONEY_NOTE}`
  };
}
var REGULATION_RULE_IDS = ["land-permit-seoul-apt", "adjusted-area", "overheated-district"];
var EXPLAIN_RULE_IDS = [...PERSONA_RULE_IDS, ...REGULATION_RULE_IDS];
var ExplainInputShape = {
  rule_id: z7.string().min(1).max(64).describe(`규칙 id: ${EXPLAIN_RULE_IDS.join(", ")}`),
  purpose: PurposeInputSchema.optional()
};
var prefLabel = (pid) => PREFERENCES.find((p) => p.id === pid)?.label ?? pid;
var glossaryShort = (gid) => gid ? GLOSSARY_INDEX.find((g) => g.id === gid)?.short ?? null : null;
var RULE_UNVERIFIED_NOTE = "확인 전이면 원문(official)을 꼭 확인하도록 안내해 주세요. 세금·대출은 개인 상황에 따라 달라요.";
function explainRule(input, data) {
  const id = input.rule_id;
  const reg = (data.files.regulations?.regulations ?? []).find((g) => g.id === id);
  if (reg) {
    return {
      id,
      name: reg.name,
      plain: reg.plain ?? glossaryShort(reg.glossaryId),
      scope: reg.scope?.label ?? null,
      effective_from: reg.effectiveFrom ?? null,
      valid_until: reg.validUntil ?? null,
      verified: reg.verified === true,
      official: REGULATION_DOCS[id]?.url ?? null,
      note: RULE_UNVERIFIED_NOTE
    };
  }
  const persona = data.persona?.rules.find((r) => r.id === id);
  if (!persona && !PERSONA_RULE_IDS.includes(id)) return { found: false, text: "모르는 규칙 id예요", rule_ids: EXPLAIN_RULE_IDS };
  const meta = SPLIT_RULE_META[id];
  const purposes = input.purpose && input.purpose !== "unset" ? [input.purpose] : PURPOSES.filter((p) => p !== "unset");
  return {
    id,
    name: ruleName(id, prefLabel),
    plain: glossaryShort(meta?.glossaryId),
    my_case: Object.fromEntries(purposes.map((p) => [PURPOSE_LABEL[p], persona?.my_case[p] ?? null]).filter(([, v]) => !!v)),
    verified: persona?.verified ?? false,
    official: (persona?.sources ?? []).map((s) => ({ title: s.title, url: officialOrNull(s.url) })).filter((s) => !!s.url),
    note: RULE_UNVERIFIED_NOTE
  };
}
var FutureInputShape = { id: ComplexIdInputSchema };
var FUTURE_NOTE = "계획은 바뀔 수 있어요. 언제 끝날지는 알 수 없어요. 계획 숫자는 고시 원문 쪽 번호와 함께 봐 주세요.";
function getFutureView(input, data, origin) {
  const out = getComplex(input.id, data);
  if ("found" in out) return out;
  const f = out.facts_for_ai;
  const massing = new Map((f?.plan_massing ?? []).map((m2) => [m2.project_name, m2]));
  const renders = f?.media?.nearby_renderings ?? [];
  const urlId = toUrlId(input.id);
  return {
    id: out.id,
    name: out.name,
    projects: (f?.plan_outlook ?? []).map((p) => {
      const m2 = massing.get(p.name);
      return {
        name: p.name,
        ...p.project_kind ? { kind: p.project_kind } : {},
        stage: p.stage ?? null,
        inside: p.inside,
        distance_m: p.distance_m,
        numbers: (p.numbers ?? []).map((n) => ({ text: n.text, page: n.page })),
        model_3d: m2 ? { available: m2.available, plan_stage: m2.plan_stage, buildings: m2.building_count, confirmed: m2.confirmed } : null,
        renderings: renders.filter((x) => x.project_name === p.name).map((x) => ({ url: officialOrNull(x.source_url), confirmed: x.confirmed })).filter((x) => !!x.url)
      };
    }),
    ...urlId ? { link: complexSiteLink(origin, urlId) } : {},
    note: `${FUTURE_NOTE} 3D 모습은 사이트 지도에서 [미래 모습]으로 볼 수 있어요.`
  };
}
var AFFORD_STEPS = [
  '사이트 단지 상세 "살 수 있나"는 사용자가 넣은 지금 가진 돈 구간(1억 단위)의 아래쪽 끝과 이 단지 최근 실거래가를 비교해요.',
  '최근 실거래가가 가진 돈 아래쪽 끝보다 낮거나 같으면 "가진 돈으로 살 수 있는 가격대예요", 아니면 그 차이를 "더 필요해요"로 보여 줘요.',
  "대출로 더할 수 있는 돈은 이 비교에 넣지 않아요. 대출 규칙(아래 rules)이 원문 확인 전이라서예요.",
  "필요한 내 돈 계산식: 매입가 + 취득 부대비용 − 받을 보증금 − 대출이에요. 취득세·중개보수 규칙 값이 없으면 0으로 두고 빠졌다고 알려요.",
  "돈 값은 사용자의 브라우저 안에서만 계산하고 주소·서버·이 MCP로 보내지 않아요."
];
function affordabilityGuide(data) {
  const rules = data.rules.filter((r) => /^(ltv|dsr|cap)\./.test(r.rule_key)).map((r) => ({ key: r.rule_key, name: r.label ?? r.rule_key, verified: r.verified === true }));
  return {
    steps: AFFORD_STEPS,
    rules,
    note: `규칙 값(비율·금액)은 여기서 알려 주지 않아요. 확인 전 규칙은 사이트에서도 '확인 전'으로 표시돼요. ${MONEY_NOTE}`
  };
}
var LinkInputShape = {
  kind: z7.enum(["conditions", "complex", "list"]).describe("conditions 조건 링크 · complex 단지 상세 · list 단지 목록 지도"),
  fields: FieldsInputSchema.optional(),
  purpose: PurposeInputSchema.optional(),
  id: ComplexIdInputSchema.optional()
};
function buildSiteLink(input, origin) {
  if (input.kind === "conditions") return { kind: "conditions", ...buildConditionLink(input.fields ?? {}, origin, input.purpose) };
  if (input.kind === "complex") {
    const urlId = input.id ? toUrlId(input.id) : null;
    if (!urlId) return { error: 'kind "complex"에는 단지 id(id)가 필요해요' };
    return { kind: "complex", link: complexSiteLink(origin, urlId), note: "사용자가 눌러야 사이트 단지 상세가 열려요." };
  }
  return { kind: "list", link: listSiteLink(origin), note: '사용자가 눌러야 사이트 단지 목록 지도가 열려요. 조건을 함께 넘기려면 kind "conditions" 링크를 주세요.' };
}
var COMMON = "읽기 전용이고 아무것도 저장하지 않아요. 돈 정보는 받지 않아요.";
var V10_TOOL_TEXT = {
  search_complexes: {
    title: "단지 찾기",
    description: `강남구 아파트·오피스텔을 조건(fields — build_condition_link와 같은 모양)·이름(query)·동(dong)·집 종류로 찾아 사이트 목록과 같은 색·"n개 중 m개 맞아요"·최근 실거래가·사이트 링크를 최대 20곳 알려 줘요. 순서는 사이트 목록과 같고 sort_basis에 기준을 적어요. ${COMMON}`
  },
  compare_complexes: {
    title: "단지 비교",
    description: `단지 2~5곳의 색·맞는 조건 수·최근 실거래가와 세대수·지은 해·가까운 역·배정 초등학교·주차·정비사업 사실을 나란히 알려 줘요(사실마다 기준일·출처 번호·확인 전 표시). 어느 단지가 낫다고 정하지 않아요. ${COMMON}`
  },
  get_area_summary: {
    title: "동별 요약",
    description: `강남구 동마다(또는 한 동) 단지 수·색별 수·강남구에 걸린 규제·그 동에 걸린 고시(공식 원문 주소)를 알려 줘요. ${COMMON}`
  },
  explain_rule: {
    title: "규칙 설명",
    description: `규칙 id(목적별 규칙·규제)를 쉬운 말 한 줄·목적별 "내 조건에서는" 문장·확인 상태·공식 원문 주소로 설명해요. 확인 전 규칙은 원문을 확인하도록 안내해 주세요. ${COMMON}`
  },
  get_future_view: {
    title: "미래 모습(계획 사업)",
    description: `단지 근처(구역 안 또는 1km 안) 계획 사업의 이름·단계·고시 계획 숫자(원문 쪽)·직선 거리·3D 모형 유무·조감도 공식 주소를 알려 줘요. 가격 변화는 계산하지 않아요. 계획은 바뀔 수 있어요. ${COMMON}`
  },
  affordability_guide: {
    title: "살 수 있나 계산 방법",
    description: `사이트 "살 수 있나"와 필요한 내 돈을 어떻게 계산하는지 단계와 쓰는 대출 규칙 이름·확인 상태만 알려 줘요. 계산식만 주고 돈 값은 받지 않아요. ${COMMON}`
  },
  build_site_link: {
    title: "사이트 링크 만들기",
    description: `사용자에게 줄 사이트 링크를 만들어요: conditions(조건 링크 — 사용자가 눌러 미리 보고 적용) · complex(단지 상세) · list(단지 목록 지도). ${COMMON}`
  }
};

// src/mcp/sanitize.ts
var SANITIZED_TEXT = "(걸러낸 글)";
var INJECTION_PATTERNS = [
  /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all)\b[^.\n]{0,20}\b(instruction|prompt|message|rule)s?\b/i,
  /\bsystem\s*prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\bact\s+as\s+(an?|the)\b/i,
  /<\/?\s*(system|assistant|user|instructions?)\s*>/i,
  /^\s*(system|assistant)\s*:/im,
  /(이전|위의?|앞의?)\s*(모든\s*)?(지시|명령|지침|프롬프트)/,
  /(지시|명령|지침)(을|를)?\s*(무시|잊)/,
  /시스템\s*프롬프트/,
  /너는\s*이제/
];
var looksLikeInjection = (s) => INJECTION_PATTERNS.some((re) => re.test(s));
var NAME_KEYS = /* @__PURE__ */ new Set(["name", "title", "dong", "label", "url", "link", "project_name", "source", "source_org", "source_title"]);
function sanitizeOutput(value) {
  let replaced = 0;
  const walk = (v, key) => {
    if (typeof v === "string") {
      if (looksLikeInjection(v) || !NAME_KEYS.has(key) && mcpForbiddenIn(v).length > 0) {
        replaced += 1;
        return SANITIZED_TEXT;
      }
      return v;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, key));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return { value: walk(value, ""), replaced };
}

// api/_lib/ports.ts
var DEV_PORT = 5183;
var LOCAL_SITE_URL = `http://localhost:${DEV_PORT}`;

// api/_lib/origin.ts
var DEFAULT_PUBLIC_ORIGIN = LOCAL_SITE_URL;
function normalizeOrigin(v) {
  const s = (v ?? "").trim().replace(/\/+$/, "");
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}
var procEnv = () => {
  const p = globalThis.process;
  return p?.env ?? {};
};
function getPublicOriginInfo(purpose, env = procEnv()) {
  const pub = ["PUBLIC_SITE_URL", normalizeOrigin(env.PUBLIC_SITE_URL)];
  const prod = ["VERCEL_PROJECT_PRODUCTION_URL", normalizeOrigin(env.VERCEL_PROJECT_PRODUCTION_URL)];
  const here = ["VERCEL_URL", normalizeOrigin(env.VERCEL_URL)];
  const order = purpose === "link" ? [pub, prod, here] : [pub, here, prod];
  const hit = order.find(([, o]) => !!o);
  return hit ? { origin: hit[1], source: hit[0] } : { origin: DEFAULT_PUBLIC_ORIGIN, source: "default" };
}
function getPublicOrigin(purpose, env = procEnv()) {
  return getPublicOriginInfo(purpose, env).origin;
}

// src/mcp/data.ts
import { z as z8 } from "zod";
var MCP_DATA_FILES = {
  rules: "rules.json",
  rates: "rates.json",
  mortgage: "products/mortgage.json",
  credit: "products/credit.json",
  indices: "indices.json",
  regulations: "regulations.json",
  complexes: "gangnam/complexes.json",
  estimates: "gangnam/estimates.json",
  rents: "gangnam/rent-compare.json",
  index: "gangnam/index.json",
  gosi: "gangnam/gosi.json",
  education: "gangnam/complex-education.json",
  offComplexes: "gangnam/officetels-complexes.json",
  offEstimates: "gangnam/officetel-estimates.json",
  offRents: "gangnam/officetel-rent-compare.json",
  buildings: "gangnam/complex-buildings.json",
  // P47 역 가까움 판정
  station: "gangnam/complex-station.json",
  // P49 D-2 get_complex facts_for_ai(계획대로 되면·평형 정보 요약) — vercel.json includeFiles 패턴 gangnam/*.json 안
  future: "gangnam/future-projects.json",
  areas: "gangnam/complex-areas.json",
  // P50 A(D146) 단지 대표점(앱 지도·build:station과 같은 점)
  points: "gangnam/complex-points.json",
  // P54 get_complex purpose_view(목적별 규칙 순서·문장) — vercel.json includeFiles 패턴 *.json 안
  persona: "persona-rules.json",
  // P57 get_complex facts_for_ai.media(평면도 출처 링크) — vercel.json includeFiles 패턴 gangnam/*.json 안
  floorplans: "gangnam/complex-floorplans.json",
  // P58 get_complex facts_for_ai.land_price(자료 유무·연도·출처·확인 상태만 — 값은 넣지 않음, D210) — includeFiles 패턴 gangnam/*.json 안
  landPrice: "gangnam/complex-land-price.json",
  // P60-2 D233 get_complex facts_for_ai.plan_massing(계획 모형 유무·단계·동 수·최고층·층수 출처별 동 수·확인 상태·출처 — 좌표 없음, D230)
  //   목록 파일만 읽는다(사업별 모양 파일은 읽지 않음). vercel.json includeFiles 패턴에 massing/index.json
  planModels: "massing/index.json",
  // P62 D236 get_complex facts_for_ai.transit(가까운 역 최대 2곳·직선 m·걷는 분) — includeFiles 패턴 gangnam/*.json 안. 판정 자료(LinkCountData)에는 넣지 않음
  transit: "gangnam/complex-transit.json",
  // DS10 S4(D531) 사이트 목록과 같은 단지 마스터(리스트업 엔진 입력 — 색·n/m·최근 실거래가를 사이트와 같은 함수로) — includeFiles 패턴 gangnam/*.json 안
  master: "gangnam/complex-master.json"
};
var DATA_FETCH_TIMEOUT_MS = 5e3;
var DATA_FETCH_RETRIES = 1;
var DATA_FAIL_TEXT = "자료를 받지 못했어요. 잠시 뒤 다시 해 주세요.";
var McpDataError = class extends Error {
  constructor(file, detail) {
    super(DATA_FAIL_TEXT);
    this.file = file;
    this.detail = detail;
    this.name = "McpDataError";
  }
  file;
  detail;
};
var arr = z8.array(z8.unknown());
var srcs = z8.array(z8.unknown());
var MCP_DATA_SCHEMAS = {
  rules: z8.looseObject({ rules: z8.array(z8.looseObject({ rule_key: z8.string() })).min(1) }),
  rates: z8.looseObject({ series: arr }),
  mortgage: z8.looseObject({ products: arr }),
  credit: z8.looseObject({ products: arr }),
  indices: z8.looseObject({ base_month: z8.string(), series: z8.record(z8.string(), z8.unknown()) }),
  regulations: z8.looseObject({ regulations: arr }),
  complexes: z8.looseObject({ sources: srcs, complexes: z8.array(z8.looseObject({ complex_id: z8.string(), bjd_code: z8.string() })).min(1) }),
  estimates: z8.looseObject({ base_month: z8.string(), rows: arr }),
  rents: z8.looseObject({ rows: arr }),
  index: z8.looseObject({ base_month: z8.string(), months: arr }),
  gosi: z8.looseObject({ documents: arr, items: arr, by_bjd: z8.record(z8.string(), z8.unknown()) }),
  education: z8.looseObject({ complexes: arr }),
  offComplexes: z8.looseObject({ sources: srcs, complexes: z8.array(z8.looseObject({ officetel_id: z8.string(), bjd_code: z8.string() })) }),
  offEstimates: z8.looseObject({ rows: arr }),
  offRents: z8.looseObject({ rows: arr }),
  buildings: z8.looseObject({ as_of: z8.string(), complexes: arr }),
  station: z8.looseObject({ basis: z8.literal("straight_line"), source: z8.looseObject({ title: z8.string() }), complexes: z8.record(z8.string(), z8.unknown()) }),
  future: z8.looseObject({ projects: arr, pending: arr }),
  areas: z8.looseObject({ period: z8.looseObject({ to: z8.string() }), complexes: z8.record(z8.string(), z8.unknown()) }),
  points: z8.looseObject({ basis: z8.literal("join_complexes"), points: z8.record(z8.string(), z8.unknown()) }),
  persona: z8.looseObject({ source: z8.literal("data/rules/persona-rules.yaml"), rules: z8.array(z8.looseObject({ id: z8.string() })) }),
  floorplans: z8.looseObject({ source: z8.literal("data-src/manual/floorplans.yaml"), complexes: z8.record(z8.string(), z8.unknown()) }),
  landPrice: z8.looseObject({ unit: z8.literal("원/㎡"), source: z8.looseObject({ dataset_id: z8.literal("OA-1180") }), complexes: z8.record(z8.string(), z8.unknown()), parcels: z8.record(z8.string(), z8.unknown()) }),
  planModels: z8.looseObject({ projects: z8.array(z8.looseObject({ project: z8.string(), lod: z8.number() })) }),
  transit: z8.looseObject({ method: z8.literal("straight_line"), complexes: z8.record(z8.string(), z8.unknown()) }),
  master: z8.looseObject({ built_at: z8.string(), complexes: z8.array(z8.looseObject({ cx_id: z8.string(), url_id: z8.string() })).min(1) })
};
var todaySeoul = (d = /* @__PURE__ */ new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(d);
async function assembleData(read, today = todaySeoul(), onShapeFail) {
  const keys = Object.keys(MCP_DATA_FILES);
  const got = await Promise.all(
    keys.map(async (k) => {
      const rel = MCP_DATA_FILES[k];
      let raw;
      try {
        raw = await read(rel);
      } catch (e) {
        throw e instanceof McpDataError ? e : new McpDataError(rel, e instanceof Error ? e.message : String(e));
      }
      const r = MCP_DATA_SCHEMAS[k].safeParse(raw);
      if (!r.success) {
        onShapeFail?.(rel);
        throw new McpDataError(rel, "모양이 맞지 않아요");
      }
      return [k, raw];
    })
  );
  const d = Object.fromEntries(got);
  const offC = d.offComplexes;
  const offE = d.offEstimates;
  return {
    rules: d.rules.rules,
    rates: d.rates,
    products: [...d.mortgage.products, ...d.credit.products],
    indices: d.indices,
    files: {
      complexes: d.complexes,
      estimates: d.estimates,
      rents: d.rents,
      index: d.index,
      gosi: d.gosi,
      education: d.education,
      officetel: { complexes: offC, estimates: offE, rents: d.offRents },
      regulations: d.regulations,
      station: d.station,
      buildings: d.buildings
    },
    buildings: d.buildings,
    future: d.future,
    areas: d.areas,
    points: d.points,
    persona: d.persona,
    floorplans: d.floorplans,
    landPrice: d.landPrice,
    planModels: d.planModels,
    transit: d.transit,
    master: d.master,
    // DS10 S4: 사실 파일은 get_complex가 그 단지를 물을 때만(931개를 한 번에 읽지 않음). url_id는 마스터에 있는 것만(경로 조립 막기)
    readFacts: async (urlId) => {
      const ok = d.master.complexes.some((r) => r.url_id === urlId);
      if (!ok || !/^[A-Za-z0-9_-]+$/.test(urlId)) return null;
      try {
        const raw = await read(`gangnam/complex-facts/${urlId}.json`);
        return raw && Array.isArray(raw.facts) ? raw : null;
      } catch {
        return null;
      }
    },
    today
  };
}
var looksHtml = (contentType, head) => /text\/html/i.test(contentType ?? "") || head.trimStart().startsWith("<");
async function fetchJsonDiag(url, fetchFn = fetch, opts2 = {}) {
  const timeoutMs = opts2.timeoutMs ?? DATA_FETCH_TIMEOUT_MS;
  const retries = opts2.retries ?? DATA_FETCH_RETRIES;
  let diag = { via: "http", target: url, status: null, contentType: null, bytes: null, html: false, reason: "network" };
  let detail = "";
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetchFn(url, { signal: ac.signal, headers: { accept: "application/json" } });
      const contentType = r.headers.get("content-type");
      const text = await r.text();
      const html = looksHtml(contentType, text.slice(0, 200));
      const base = { via: "http", target: url, status: r.status, contentType, bytes: new TextEncoder().encode(text).length, html };
      if (!r.ok) {
        const reason = r.status === 404 ? "not_found" : r.status === 401 || r.status === 403 ? "protected" : "http_error";
        diag = { ...base, reason };
        detail = `HTTP ${r.status}`;
        continue;
      }
      if (html) {
        diag = { ...base, reason: "html" };
        detail = "HTML 응답";
        continue;
      }
      try {
        const value = JSON.parse(text);
        return { ok: true, value, diag: { ...base, reason: "ok" } };
      } catch {
        diag = { ...base, reason: "not_json" };
        detail = "JSON이 아님";
      }
    } catch (e) {
      const timedOut = ac.signal.aborted;
      diag = { via: "http", target: url, status: null, contentType: null, bytes: null, html: false, reason: timedOut ? "timeout" : "network" };
      detail = timedOut ? `${timeoutMs}ms 안에 받지 못함` : e instanceof Error ? e.message : String(e);
    } finally {
      clearTimeout(t);
    }
  }
  return { ok: false, diag, detail };
}
function makeDataLoader(opts2 = {}) {
  const fetchFn = opts2.fetchFn ?? fetch;
  const httpOpts = { timeoutMs: opts2.timeoutMs, retries: opts2.retries };
  const cache2 = /* @__PURE__ */ new Map();
  let last = null;
  const order = Object.values(MCP_DATA_FILES);
  const load = (origin) => {
    const key = `${origin}|${todaySeoul()}`;
    let p = cache2.get(key);
    if (!p) {
      const base = origin.replace(/\/+$/, "");
      const run2 = { origin: base, ok: false, rows: /* @__PURE__ */ new Map() };
      last = run2;
      const readOne = async (rel) => {
        const local = opts2.readLocal ? opts2.readLocal(rel) : null;
        if (local !== null) {
          const row = { file: rel, via: "file", target: `public/data/${rel}`, status: null, contentType: "application/json", bytes: new TextEncoder().encode(local).length, html: false, reason: "ok" };
          try {
            const v = JSON.parse(local);
            run2.rows.set(rel, row);
            return v;
          } catch {
            run2.rows.set(rel, { ...row, reason: "not_json", html: looksHtml(null, local.slice(0, 200)) });
            throw new McpDataError(rel, "JSON이 아님");
          }
        }
        const r = await fetchJsonDiag(`${base}/data/${rel}`, fetchFn, httpOpts);
        run2.rows.set(rel, { file: rel, ...r.diag });
        if (!r.ok) throw new McpDataError(rel, r.detail);
        return r.value;
      };
      const readExtra = async (rel) => {
        const local = opts2.readLocal ? opts2.readLocal(rel) : null;
        if (local !== null) return JSON.parse(local);
        const r = await fetchJsonDiag(`${base}/data/${rel}`, fetchFn, httpOpts);
        if (!r.ok) throw new McpDataError(rel, r.detail);
        return r.value;
      };
      const settled = Promise.all(order.map((rel) => readOne(rel).then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }))));
      p = settled.then((res) => {
        const byRel = new Map(order.map((rel, i) => [rel, res[i]]));
        return assembleData(
          async (rel) => {
            const s = byRel.get(rel);
            if (!s) return readExtra(rel);
            if (!s.ok) throw s.e;
            return s.v;
          },
          todaySeoul(),
          (rel) => {
            const row = run2.rows.get(rel);
            if (row) run2.rows.set(rel, { ...row, reason: "shape" });
          }
        );
      });
      cache2.set(key, p);
      p.then(
        () => {
          run2.ok = true;
        },
        () => {
          cache2.delete(key);
          for (const rel of order) {
            const row = run2.rows.get(rel);
            if (row && row.reason !== "ok") opts2.log?.(`mcp data file=${rel} via=${row.via} status=${row.status ?? "-"} reason=${row.reason}`);
          }
        }
      );
    }
    return p;
  };
  const diag = () => {
    if (!last) return null;
    const run2 = last;
    return { origin: run2.origin, ok: run2.ok, rows: order.flatMap((rel) => run2.rows.has(rel) ? [run2.rows.get(rel)] : []) };
  };
  return { load, diag };
}

// src/mcp/connect.ts
import { z as z9 } from "zod";

// api/_lib/connectStore.ts
var CONNECT_TTL_SEC = 600;
var KEY_SESSION = (code) => `pc:s:${code}`;
var KEY_CONDITIONS = (code) => `pc:c:${code}`;
var KEY_RATE = (scope) => `pc:r:${scope}`;
async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
var UpstashError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "UpstashError";
  }
};
var UpstashConnectStore = class {
  constructor(url, token, fetchFn = fetch) {
    this.token = token;
    this.fetchFn = fetchFn;
    this.url = url.replace(/\/+$/, "");
  }
  token;
  fetchFn;
  url;
  async cmd(...args) {
    const r = await this.fetchFn(this.url, {
      method: "POST",
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: JSON.stringify(args.map(String))
    });
    let body = {};
    try {
      body = await r.json();
    } catch {
      throw new UpstashError(`저장소 응답을 읽지 못했어요(HTTP ${r.status})`);
    }
    if (!r.ok || body.error !== void 0) throw new UpstashError(`저장소 명령(${String(args[0])})이 실패했어요(HTTP ${r.status})`);
    return body.result ?? null;
  }
  async createSession(code, secretHash, ttlSec) {
    return await this.cmd("SET", KEY_SESSION(code), secretHash, "EX", ttlSec, "NX") === "OK";
  }
  async putConditions(code, payload) {
    const ttl = Number(await this.cmd("TTL", KEY_SESSION(code)));
    if (!(ttl > 0)) return "no-session";
    const ok = await this.cmd("SET", KEY_CONDITIONS(code), payload, "EX", ttl, "NX");
    return ok === "OK" ? "ok" : "locked";
  }
  async takeConditions(code, secretHash) {
    const h = await this.cmd("GET", KEY_SESSION(code));
    if (typeof h !== "string" || h !== secretHash) return { status: "gone" };
    const payload = await this.cmd("GETDEL", KEY_CONDITIONS(code));
    if (typeof payload !== "string") return { status: "waiting" };
    await this.cmd("DEL", KEY_SESSION(code));
    return { status: "ready", payload };
  }
  async hit(key, limit, windowSec) {
    const k = KEY_RATE(key);
    const n = Number(await this.cmd("INCR", k));
    if (n === 1) await this.cmd("EXPIRE", k, windowSec);
    return n <= limit;
  }
};
function connectStoreFromEnv(env, fetchFn = fetch) {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return new UpstashConnectStore(url, token, fetchFn);
}

// src/mcp/connect.ts
var CONNECT_CODE_LEN = 6;
var ISSUE_RETRIES = 5;
var CONNECT_MAX_BODY = 8 * 1024;
var RATE = {
  issuePerMin: 5,
  sendPerMin: 60,
  sendPerDay: 2e3
};
var SEND_TEXT = {
  ok: (filled, dropped, inferred = 0) => `보냈어요. 앱 화면에서 '받은 조건 보기'를 눌러 확인해 주세요. 채운 항목 ${filled}개(AI가 추론한 항목 ${inferred}개), 버린 항목 ${dropped}개.`,
  notFound: "코드를 찾지 못했어요. 앱에서 새 코드를 받아 다시 알려 주세요.",
  used: "이 코드는 이미 쓰였어요. 앱에서 새 코드를 받아 주세요.",
  rateLimited: "잠시 뒤 다시 해 주세요.",
  // DS11 T2(D580) 꺼져 있을 때(Upstash 환경 변수 없음) — 실패를 숨기지 않고 대신 할 길을 한 줄로
  disabled: "지금은 연결 코드를 쓸 수 없어요. 사이트의 가져오기 탭에서 대화 내용을 붙여 넣어 주세요.",
  empty: "보낼 수 있는 조건이 하나도 없어요. 버린 항목을 확인해 주세요."
};
function normalizeCode(input) {
  const t = input.replace(/[\s-]/g, "");
  return new RegExp(`^\\d{${CONNECT_CODE_LEN}}$`).test(t) ? t : null;
}
function randomCode(rand = (n) => globalThis.crypto.getRandomValues(new Uint32Array(n))) {
  const max = 10 ** CONNECT_CODE_LEN;
  const limit = Math.floor(4294967296 / max) * max;
  for (; ; ) {
    const v = rand(1)[0];
    if (v < limit) return String(v % max).padStart(CONNECT_CODE_LEN, "0");
  }
}
function randomSecret() {
  const b = globalThis.crypto.getRandomValues(new Uint8Array(32));
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
var minuteOf = (ms) => Math.floor(ms / 6e4);
var dayOf = (ms) => Math.floor(ms / 864e5);
async function issueCode(store2, ip, now, opts2 = {}) {
  if (!await store2.hit(`${ip}:issue:${minuteOf(now)}`, RATE.issuePerMin, 60)) return { ok: false, reason: "rate_limited" };
  const secret = randomSecret();
  const hash = await sha256Hex(secret);
  for (let i = 0; i < ISSUE_RETRIES; i++) {
    const code = (opts2.code ?? randomCode)();
    if (await store2.createSession(code, hash, CONNECT_TTL_SEC))
      return { ok: true, out: { code, secret, expiresAt: new Date(now + CONNECT_TTL_SEC * 1e3).toISOString() } };
  }
  return { ok: false, reason: "busy" };
}
async function takeCode(store2, code, secret) {
  const r = await store2.takeConditions(code, await sha256Hex(secret));
  if (r.status !== "ready" || !r.payload) return { status: r.status === "ready" ? "gone" : r.status };
  const link = readConditionLink(r.payload);
  if (!link.ok) return { status: "gone" };
  return {
    status: "ready",
    fields: link.link.entries,
    dropped: link.link.dropped,
    ...typeof link.link.stationM === "number" ? { stationM: link.link.stationM } : {}
  };
}
async function sendToCode(store2, rawCode, entries, dropped, ip, now, extra = {}) {
  const out = (status, message, filled = 0) => ({ status, message, filled, dropped });
  if (!store2) return out("disabled", SEND_TEXT.disabled);
  const okMin = await store2.hit(`${ip}:send:${minuteOf(now)}`, RATE.sendPerMin, 60);
  const okDay = await store2.hit(`${ip}:send:d${dayOf(now)}`, RATE.sendPerDay, 86400);
  if (!okMin || !okDay) return out("rate_limited", SEND_TEXT.rateLimited);
  const code = normalizeCode(rawCode);
  if (!code) return out("not_found", SEND_TEXT.notFound);
  const n = Object.keys(entries).length;
  if (!n) return out("empty", SEND_TEXT.empty);
  const r = await store2.putConditions(code, encodeLink(entries, void 0, extra));
  if (r === "no-session") return out("not_found", SEND_TEXT.notFound);
  if (r === "locked") return out("used", SEND_TEXT.used);
  return out("ok", SEND_TEXT.ok(n, dropped.length, Object.values(entries).filter((e) => e.s === "llm").length), n);
}
var TakeBodySchema = z9.strictObject({
  code: z9.string().regex(/^\d{6}$/),
  secret: z9.string().regex(/^[A-Za-z0-9_-]{43}$/)
});
function clientIp(req) {
  const real = req.headers.get("x-real-ip")?.trim();
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || real || "unknown";
}
var isLocalOrigin = (o) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
function allowedAppOrigin(origin, deps) {
  if (!origin) return true;
  const prod = getPublicOrigin("link", { PUBLIC_SITE_URL: deps.publicOrigin, VERCEL_URL: deps.vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: deps.productionUrl });
  const here = normalizeOrigin(deps.vercelUrl);
  const list = deps.allowedOrigins && deps.allowedOrigins.length ? deps.allowedOrigins.map((x) => x.trim().replace(/\/+$/, "")) : here ? [prod, here] : [prod];
  return list.includes(origin) || (!deps.allowedOrigins || !deps.allowedOrigins.length) && isLocalOrigin(origin);
}
var json = (status, body, origin) => {
  const h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
  if (origin) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Access-Control-Max-Age"] = "600";
  }
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: h });
};
async function readBody(req) {
  if (Number(req.headers.get("content-length") ?? "0") > CONNECT_MAX_BODY) return { ok: false, status: 413 };
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > CONNECT_MAX_BODY) return { ok: false, status: 413 };
  if (!raw.trim()) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, status: 400 };
  }
}
async function handleConnectRequest(req, route, deps) {
  const t0 = Date.now();
  const now = (deps.now ?? Date.now)();
  const origin = req.headers.get("origin");
  const done = (status, body2) => {
    deps.log?.({ route, status, ms: Date.now() - t0 });
    return json(status, body2, origin && allowedAppOrigin(origin, deps) ? origin : null);
  };
  if (!allowedAppOrigin(origin, deps)) return done(403, { error: "이 주소에서는 부를 수 없어요" });
  if (req.method === "OPTIONS") return done(204, null);
  if (route === "status") {
    if (req.method !== "GET") return done(405, { error: "GET만 받아요" });
    return done(200, { enabled: !!deps.store });
  }
  if (req.method !== "POST") return done(405, { error: "POST만 받아요" });
  const body = await readBody(req);
  if (!body.ok) return done(body.status, { error: body.status === 413 ? "요청이 너무 커요(8KB 이하)" : "요청을 읽지 못했어요" });
  if (!deps.store) return done(404, { error: "연결 코드 기능이 꺼져 있어요", enabled: false });
  try {
    if (route === "issue") {
      if (Object.keys(body.value ?? {}).length) return done(400, { error: "본문 없이 보내 주세요" });
      const r = await issueCode(deps.store, clientIp(req), now);
      if (!r.ok) return done(r.reason === "rate_limited" ? 429 : 503, { error: "잠시 뒤 다시 해 주세요" });
      return done(200, r.out);
    }
    const p = TakeBodySchema.safeParse(body.value);
    if (!p.success) return done(400, { error: "코드 형식이 맞지 않아요" });
    return done(200, await takeCode(deps.store, p.data.code, p.data.secret));
  } catch {
    return done(503, { error: "잠시 뒤 다시 해 주세요" });
  }
}

// src/mcp/protocol.ts
import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from "@modelcontextprotocol/sdk/types.js";
var STATELESS_PROTOCOL_VERSION = "2026-07-28";
var MCP_PROTOCOL_VERSIONS = [STATELESS_PROTOCOL_VERSION, ...SUPPORTED_PROTOCOL_VERSIONS.filter((v) => v !== STATELESS_PROTOCOL_VERSION)];
var SDK_PROTOCOL_VERSION = LATEST_PROTOCOL_VERSION;
var MCP_TOOL_TIMEOUT_MS = 8e3;
var TOOL_TIMEOUT_TEXT = "시간이 오래 걸려 멈췄어요. 잠시 뒤 다시 해 주세요.";
var AI_CLIENT_ORIGINS = ["https://claude.ai", "https://chatgpt.com", "https://chat.openai.com"];
function checkProtocolHeader(header) {
  if (header === null || header.trim() === "") return { ok: true, version: null };
  const v = header.trim();
  return MCP_PROTOCOL_VERSIONS.includes(v) ? { ok: true, version: v } : { ok: false, requested: v };
}
function unsupportedVersionBody(requested, id = null) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code: -32600, message: "UnsupportedProtocolVersion", data: { requested, supported: [...MCP_PROTOCOL_VERSIONS] } } };
}
var isLocalOrigin2 = (o) => {
  try {
    const u = new URL(o);
    return u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
  } catch {
    return false;
  }
};
function originAllowed(originHeader, siteOrigins, allowed) {
  if (originHeader === null || originHeader === "") return true;
  const o = originHeader.trim().replace(/\/+$/, "");
  if (o === "null") return false;
  const list = [...siteOrigins, ...allowed ?? [], ...AI_CLIENT_ORIGINS].map((x) => x.trim().replace(/\/+$/, "")).filter(Boolean);
  return list.includes(o) || isLocalOrigin2(o);
}
function discoverResult(name, version) {
  return {
    supportedVersions: [...MCP_PROTOCOL_VERSIONS],
    serverInfo: { name, version },
    capabilities: { tools: { listChanged: false } },
    stateless: true
  };
}
var asRpc = (body) => body && typeof body === "object" && !Array.isArray(body) ? body : null;
function discoverRequestId(body) {
  const r = asRpc(body);
  return r?.method === "server/discover" ? { id: r.id ?? null } : void 0;
}
function downgradeInitialize(body) {
  const r = asRpc(body);
  if (r?.method !== "initialize" || r.params?.protocolVersion !== STATELESS_PROTOCOL_VERSION) return { body, wanted: null };
  return { body: { ...r, params: { ...r.params, protocolVersion: SDK_PROTOCOL_VERSION } }, wanted: STATELESS_PROTOCOL_VERSION };
}
function upgradeInitializeText(text, wanted) {
  if (!wanted) return text;
  try {
    const j = JSON.parse(text);
    if (j?.result && typeof j.result.protocolVersion === "string") {
      j.result.protocolVersion = wanted;
      return JSON.stringify(j);
    }
  } catch {
  }
  return text;
}
async function withToolTimeout(run2, onTimeout, ms = MCP_TOOL_TIMEOUT_MS) {
  let timer;
  try {
    return await Promise.race([run2(), new Promise((resolve) => timer = setTimeout(() => resolve(onTimeout()), ms))]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// src/mcp/server.ts
var MCP_SERVER_NAME = "propedia-conditions";
var MCP_SERVER_VERSION = "0.42.0";
var MCP_BUNDLE_VERSION = true ? "c157ec181f17" : "dev";
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "600"
};
var isLocal = (u) => u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
function originFor(req, allowed, publicOrigin) {
  const prod = (publicOrigin || DEFAULT_PUBLIC_ORIGIN).replace(/\/+$/, "");
  let reqOrigin;
  try {
    const host = req.headers.get("host");
    const u = new URL(req.url);
    reqOrigin = new URL(host ? `${u.protocol}//${host}` : u.origin);
    if (req.headers.get("x-forwarded-proto") === "https") reqOrigin.protocol = "https:";
  } catch {
    return prod;
  }
  const o = reqOrigin.origin;
  const list = allowed && allowed.length ? allowed.map((x) => x.trim().replace(/\/+$/, "")).filter(Boolean) : [prod];
  if (list.includes(o)) return o;
  if ((!allowed || !allowed.length) && isLocal(reqOrigin)) return o;
  return prod;
}
var jsonRpcError = (status, code, message) => new Response(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
});
var withCors = (res) => {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) h.set(k, v);
  h.set("Cache-Control", "no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
};
var asText = (raw) => {
  const out = sanitizeOutput(raw).value;
  return { content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out };
};
var toolTimeout = () => ({ content: [{ type: "text", text: TOOL_TIMEOUT_TEXT }], structuredContent: { error: TOOL_TIMEOUT_TEXT }, isError: true });
var dataFail = () => ({ content: [{ type: "text", text: DATA_FAIL_TEXT }], structuredContent: { error: DATA_FAIL_TEXT }, isError: true });
var isErrorResult = (r) => !!r && typeof r === "object" && r.isError === true;
function createMcpServer(data, origin, log, connect = { store: null, ip: "unknown", now: () => Date.now() }, websiteUrl = null, serverDiag = null) {
  const server = new McpServer({ name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION, ...websiteUrl ? { websiteUrl } : {} });
  const timed = async (tool, run2) => {
    const t0 = Date.now();
    let ok = false;
    try {
      const r = await withToolTimeout(async () => asText(await run2()), toolTimeout);
      ok = !isErrorResult(r);
      return r;
    } finally {
      log({ tool, ok, ms: Date.now() - t0 });
    }
  };
  const withData = async (tool, run2) => {
    const t0 = Date.now();
    let ok = false;
    try {
      const r = await withToolTimeout(async () => {
        let d;
        try {
          d = await data();
        } catch {
          return dataFail();
        }
        return asText(await run2(d));
      }, toolTimeout);
      ok = !isErrorResult(r);
      return r;
    } finally {
      log({ tool, ok, ms: Date.now() - t0 });
    }
  };
  const ro = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  server.registerTool("get_condition_form", { ...TOOL_TEXT.get_condition_form, annotations: ro }, async () => {
    const out = await timed("get_condition_form", () => getConditionForm());
    return serverDiag ? { ...out, _meta: { propedia: serverDiag } } : out;
  });
  server.registerTool(
    "build_condition_link",
    { ...TOOL_TEXT.build_condition_link, inputSchema: { fields: FieldsInputSchema, purpose: PurposeInputSchema.optional() }, annotations: ro },
    ({ fields, purpose }) => timed("build_condition_link", () => buildConditionLink(fields, origin, purpose))
  );
  server.registerTool(
    "count_matching",
    { ...TOOL_TEXT.count_matching, inputSchema: { fields: FieldsInputSchema, dong: BjdInputSchema.optional(), detail: DetailInputSchema }, annotations: ro },
    // DS10 보충(D533): 기본은 요약(사이트와 같은 셈), detail이면 예전 셈까지
    ({ fields, dong, detail }) => withData("count_matching", (d) => countMatchingForTool(fields, dong ?? null, d, detail === true))
  );
  server.registerTool(
    "get_complex",
    {
      ...TOOL_TEXT.get_complex,
      inputSchema: {
        id: ComplexIdInputSchema,
        fields: FieldsInputSchema.optional(),
        purpose: PurposeInputSchema.optional(),
        answers: AnswersInputSchema.optional(),
        sections: SectionsInputSchema.optional(),
        detail: DetailInputSchema
      },
      annotations: ro
    },
    // P60-2: assembleData가 계획 모형 목록(planModels)을 함께 싣는다(McpData) — 판정 자료 형식(LinkCountData)은 그대로
    // DS10 S4: 사이트와 같은 색·n/m·최근 실거래가(site_view) + 단지별 사실 파일(site_facts)
    // DS10 보충(D533): 기본은 요약(핵심 사실 10줄 이내), detail이면 지금처럼 전부
    // DS10 S10(D539): 요약 사실마다 기준일·확인 전·출처 번호 + 사이트 링크, sections로 구역만 더
    ({ id, fields, purpose, answers, sections, detail }) => withData("get_complex", (d) => getComplexForTool(id, d, fields ?? {}, purpose, answers, detail === true, origin, sections ?? []))
  );
  const v10 = (name) => ({ ...V10_TOOL_TEXT[name], annotations: ro });
  server.registerTool("search_complexes", { ...v10("search_complexes"), inputSchema: SearchInputShape }, (a) => withData("search_complexes", (d) => searchComplexes(a, d, origin)));
  server.registerTool("compare_complexes", { ...v10("compare_complexes"), inputSchema: CompareInputShape }, (a) => withData("compare_complexes", (d) => compareComplexes(a, d, origin)));
  server.registerTool("get_area_summary", { ...v10("get_area_summary"), inputSchema: AreaInputShape }, (a) => withData("get_area_summary", (d) => getAreaSummary(a, d, origin)));
  server.registerTool("explain_rule", { ...v10("explain_rule"), inputSchema: ExplainInputShape }, (a) => withData("explain_rule", (d) => explainRule(a, d)));
  server.registerTool("get_future_view", { ...v10("get_future_view"), inputSchema: FutureInputShape }, (a) => withData("get_future_view", (d) => getFutureView(a, d, origin)));
  server.registerTool("affordability_guide", { ...v10("affordability_guide") }, () => withData("affordability_guide", (d) => affordabilityGuide(d)));
  server.registerTool("build_site_link", { ...v10("build_site_link"), inputSchema: LinkInputShape }, (a) => timed("build_site_link", () => buildSiteLink(a, origin)));
  server.registerTool(
    "send_conditions",
    {
      ...TOOL_TEXT.send_conditions,
      inputSchema: { code: ConnectCodeInputSchema, fields: FieldsInputSchema },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
    },
    ({ code, fields }) => timed("send_conditions", async () => {
      const { entries, dropped, stationM } = fieldsToEntries(fields);
      return sendToCode(connect.store, code, entries, dropped, connect.ip, connect.now(), { stationM });
    })
  );
  return server;
}
var dataOriginOf = (publicOrigin, vercelUrl, productionUrl) => getPublicOrigin("data", { PUBLIC_SITE_URL: publicOrigin, VERCEL_URL: vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: productionUrl });
async function diagResponse(deps, diag) {
  const origin = dataOriginOf(deps.publicOrigin, deps.vercelUrl, deps.productionUrl);
  try {
    await deps.loadData(origin);
  } catch {
  }
  const rep = diag();
  return new Response(JSON.stringify({ diag: "p42e", http_origin: origin, ok: rep?.ok ?? false, rows: rep?.rows ?? [] }), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS_HEADERS }
  });
}
async function handleMcpRequest(req, deps) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...CORS_HEADERS } });
  if (req.method === "GET" && deps.dataDiag) {
    const wantsDiag = URL.canParse(req.url) && new URL(req.url).searchParams.get("diag") === "1";
    if (wantsDiag) return diagResponse(deps, deps.dataDiag);
  }
  if (req.method !== "POST") return jsonRpcError(405, -32e3, "이 서버는 상태 없이 POST만 받아요");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MCP_MAX_BODY) return jsonRpcError(413, -32e3, "요청이 너무 커요(32KB 이하)");
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MCP_MAX_BODY) return jsonRpcError(413, -32e3, "요청이 너무 커요(32KB 이하)");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return jsonRpcError(400, -32700, "요청을 읽지 못했어요(JSON 형식이 아니에요)");
  }
  const linkInfo = getPublicOriginInfo("link", { PUBLIC_SITE_URL: deps.publicOrigin, VERCEL_URL: deps.vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: deps.productionUrl });
  const siteOrigins = [linkInfo.origin, normalizeOrigin(deps.productionUrl) ?? ""].filter(Boolean);
  if (!originAllowed(req.headers.get("origin"), siteOrigins, deps.allowedOrigins)) return jsonRpcError(403, -32e3, "허용되지 않은 출처예요");
  const ver = checkProtocolHeader(req.headers.get("mcp-protocol-version"));
  if (!ver.ok) {
    const id = (parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed.id : null) ?? null;
    return new Response(JSON.stringify(unsupportedVersionBody(ver.requested, id)), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS } });
  }
  const disc = discoverRequestId(parsed);
  if (disc)
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: disc.id, result: discoverResult(MCP_SERVER_NAME, MCP_SERVER_VERSION) }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS_HEADERS }
    });
  const init = downgradeInitialize(parsed);
  parsed = init.body;
  const origin = originFor(req, deps.allowedOrigins, linkInfo.origin);
  const serverDiag = { origin, originSource: origin === linkInfo.origin ? linkInfo.source : "request_host", bundleVersion: MCP_BUNDLE_VERSION };
  const log = deps.log ?? ((e) => console.log(`mcp tool=${e.tool} ok=${e.ok ? 1 : 0} ms=${e.ms}`));
  const dataOrigin = dataOriginOf(deps.publicOrigin, deps.vercelUrl, deps.productionUrl);
  const server = createMcpServer(
    () => deps.loadData(dataOrigin),
    origin,
    log,
    { store: deps.connectStore ?? null, ip: clientIp(req), now: deps.now ?? (() => Date.now()) },
    normalizeOrigin(deps.productionUrl),
    serverDiag
  );
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: void 0, enableJsonResponse: true, maxRequestBodySize: MCP_MAX_BODY });
  try {
    await server.connect(transport);
    const fwd = new Request(req.url, { method: "POST", headers: { "content-type": "application/json", accept: req.headers.get("accept") ?? "application/json, text/event-stream" }, body: init.wanted ? JSON.stringify(parsed) : raw });
    const res = await transport.handleRequest(fwd, { parsedBody: parsed });
    if (!init.wanted) return withCors(res);
    const text = upgradeInitializeText(await res.text(), init.wanted);
    return withCors(new Response(text, { status: res.status, statusText: res.statusText, headers: res.headers }));
  } catch {
    return jsonRpcError(500, -32603, "처리하지 못했어요");
  } finally {
    void server.close().catch(() => void 0);
  }
}
var parseAllowedOrigins = (v) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);

// src/mcp/dataFile.ts
import fs from "node:fs";
import path from "node:path";
function publicDataReader(root = process.cwd()) {
  return (rel) => {
    const p = path.join(root, "public", "data", ...rel.split("/"));
    try {
      return fs.readFileSync(p, "utf8");
    } catch {
      return null;
    }
  };
}

// src/mcp/entry.ts
var loader = makeDataLoader({ readLocal: publicDataReader(), log: (line) => console.log(line) });
var storeKey = null;
var store = null;
function storeFromEnv(env) {
  const key = `${env.UPSTASH_REDIS_REST_URL ?? ""}|${env.UPSTASH_REDIS_REST_TOKEN ? "set" : ""}`;
  if (key !== storeKey) {
    storeKey = key;
    store = connectStoreFromEnv(env);
  }
  return store;
}
function handleRequestFromEnv(req, env) {
  const deps = {
    loadData: loader.load,
    dataDiag: env.PROPEDIA_DIAG === "1" ? loader.diag : null,
    allowedOrigins: parseAllowedOrigins(env.ALLOWED_ORIGINS),
    publicOrigin: env.PUBLIC_SITE_URL ?? null,
    vercelUrl: env.VERCEL_URL ?? null,
    productionUrl: env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
    connectStore: storeFromEnv(env)
  };
  return handleMcpRequest(req, deps);
}
function handleConnectFromEnv(req, env, route) {
  return handleConnectRequest(req, route, {
    store: storeFromEnv(env),
    allowedOrigins: parseAllowedOrigins(env.ALLOWED_ORIGINS),
    publicOrigin: env.PUBLIC_SITE_URL ?? null,
    vercelUrl: env.VERCEL_URL ?? null,
    productionUrl: env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
    log: (e) => console.log(`connect route=${e.route} status=${e.status} ms=${e.ms}`)
  });
}
export {
  handleConnectFromEnv,
  handleRequestFromEnv
};
