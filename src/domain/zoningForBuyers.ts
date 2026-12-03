/**
 * DS5-1 F-3(D455) 용도지역·규제 목록 — **일반 매수자에게 영향이 있는 것만** 남기는 허용 목록 한 곳.
 * 입력 = 브이월드 토지이용계획 원자료(`/api/parcel-at` land.zones — {name, relation}: relation은 원자료의 포함·저촉·접함).
 * ① 허용 목록 밖(대공방어협조구역·상대보호구역·건축선·도로·공원·도시지역 등)은 버린다.
 * ② 원자료 이름 → 쉬운 이름(토지거래계약에관한허가구역 → 토지거래허가구역 등). 원자료 괄호(포함·저촉·접함)는 화면에 보이지 않는다.
 * ③ 용도지역은 단지가 **포함**(또는 저촉)된 것 하나만. 접함만 해당하는 용도지역·과밀억제권역·지구단위계획구역은 버린다.
 *    규제성 항목(토지거래허가·투기·조정·정비구역·최고높이)은 접함이어도 남기고 `edge: true`("단지 경계에 걸쳐 있어요").
 * 판정·숫자 없음(이름만 고르고 바꾼다). 설명 문장은 copy/plainZoning.ts.
 */
export interface ZoneRaw {
  name: string;
  relation: string | null;
}

export type ZoningKey = 'zone_residential' | 'zone_commercial' | 'zone_industrial' | 'zone_green' | 'overcrowd' | 'land_permit' | 'speculation' | 'redevelop' | 'height' | 'district_plan';

export interface ZoningRow {
  /** 화면 이름(쉬운 이름) */
  label: string;
  /** 설명 문장 열쇠(copy/plainZoning) */
  key: ZoningKey;
  /** 단지가 경계에만 닿음(원자료 접함) — 규제성 항목만 이 값으로 남는다 */
  edge: boolean;
}

interface Rule {
  key: ZoningKey;
  match: RegExp;
  /** 화면 이름(없으면 원자료 이름 그대로) */
  label?: string;
  /** 접함이어도 남김(규제성 항목) */
  edgeOk: boolean;
}

/** 용도지역(단지가 포함된 것 하나만) */
const ZONE_RULES: readonly Rule[] = [
  { key: 'zone_residential', match: /^(제[123]종(일반|전용)주거지역|준주거지역)$/, edgeOk: false },
  { key: 'zone_commercial', match: /^(중심|일반|근린|유통)상업지역$/, edgeOk: false },
  { key: 'zone_industrial', match: /^(전용|일반|준)공업지역$/, edgeOk: false },
  { key: 'zone_green', match: /^(보전|생산|자연)녹지지역$/, edgeOk: false },
];

/** 그 밖 매수자 영향 항목(화면 순서 = 이 순서) */
const OTHER_RULES: readonly Rule[] = [
  { key: 'overcrowd', match: /^과밀억제권역$/, edgeOk: false },
  { key: 'land_permit', match: /^토지거래(계약에관한)?허가구역$/, label: '토지거래허가구역', edgeOk: true },
  { key: 'speculation', match: /^(투기지역|투기과열지구|조정대상지역)$/, edgeOk: true },
  { key: 'redevelop', match: /^(정비구역|정비예정구역|재정비촉진지구|재정비촉진구역)$/, edgeOk: true },
  { key: 'height', match: /최고높이\s*제한지역$/, label: '최고높이 제한지역', edgeOk: true },
  { key: 'district_plan', match: /^지구단위계획구역$/, edgeOk: false },
];

/** 허용 목록 전체(보고·시험용) */
export const ZONING_ALLOWLIST: readonly { key: ZoningKey; pattern: string; label: string | null; edgeOk: boolean }[] = [...ZONE_RULES, ...OTHER_RULES].map((r) => ({
  key: r.key,
  pattern: r.match.source,
  label: r.label ?? null,
  edgeOk: r.edgeOk,
}));

const isEdge = (rel: string | null): boolean => !!rel && rel.includes('접함');
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** 원자료 목록 → 화면 목록(용도지역 하나 + 허용 항목, 이름이 같으면 한 번, 포함이 접함보다 먼저) */
export function zoningForBuyers(raw: readonly ZoneRaw[]): ZoningRow[] {
  const zones = raw.map((z) => ({ name: clean(z.name), edge: isEdge(z.relation) })).filter((z) => z.name);
  const out: ZoningRow[] = [];
  const zone = zones.find((z) => !z.edge && ZONE_RULES.some((r) => r.match.test(z.name)));
  if (zone) out.push({ label: zone.name, key: ZONE_RULES.find((r) => r.match.test(zone.name))!.key, edge: false });
  for (const r of OTHER_RULES) {
    const hits = zones.filter((z) => r.match.test(z.name) && (!z.edge || r.edgeOk));
    const seen = new Set<string>();
    // 같은 이름이 포함·접함으로 둘 다 오면 포함 하나만
    for (const h of [...hits].sort((a, b) => Number(a.edge) - Number(b.edge))) {
      const label = r.label ?? h.name;
      if (seen.has(label)) continue;
      seen.add(label);
      out.push({ label, key: r.key, edge: h.edge });
    }
  }
  return out;
}
