/**
 * DS5-1 F 상세 정보 박스 순수 규칙 — 단지 사실 파일(complex-facts/<url_id>.json)을 **읽기만** 한다(숫자를 다시 계산하지 않음, D283).
 *  - 한 줄 = 항목 이름(없을 수 있음) + 결과. 값이 없으면 그 줄은 '확인 불가 ?'(줄을 숨기지 않음). 박스 전체에 값이 하나도 없으면 박스를 만들지 않는다.
 *  - "있을 때만" 줄(주차 세대당·자주 가는 곳까지)은 값이 없으면 줄을 만들지 않는다.
 *  - DS5-3(D482~D485): 교통에 두 번째 역·버스 정류장(+ 자세히: 300m 안 정류장 수·2km 안 역 최대 6곳), 생활 박스(대형마트·병원 1km 안 수·종합병원·공원). 모두 직선거리.
 *  - 거리 표기는 plainZoning.dist 한 곳(1km 미만 정수 m, 그 위 "1.2km").
 */
import type { ComplexFactsFile, FactValue } from '../../../engine/facts/types';
import { plainZoning as Z, sourceLine, type SourceKey } from '../../../copy/plainZoning';
import { builtText } from '../../../copy/plainList';
import { bandName } from '../../../engine/shared/bandNames';
import { wonFull, wonShort } from './priceView';

export interface InfoLine {
  key: string;
  /** 항목 이름(없으면 결과만 — "2018년에 지었어요"처럼 결과가 문장일 때) */
  label: string | null;
  /** 결과(굵게). null이면 '확인 불가 ?' */
  value: string | null;
}

export interface InfoBox {
  key: SourceKey;
  title: string;
  lines: InfoLine[];
  /** DS5-3 `자세히 ⌄`를 눌러야 보이는 줄(교통의 300m 안 정류장 수·2km 안 역 목록) */
  more?: InfoLine[];
  /** 거리 줄이 있으면 박스 맨 아래 "거리는 직선거리예요" 한 번 */
  straight: boolean;
  source: string;
}

/** 박스 기본 줄 수 — 넘치면 `자세히 ⌄` */
export const INFO_BOX_MAX_LINES = 4;

type Facts = Pick<ComplexFactsFile, 'facts' | 'data_as_of'>;

const get = (f: Facts | null, id: string): FactValue | undefined => f?.facts.find((x) => x.id === id)?.value;
const num = (v: FactValue | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: FactValue | undefined): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** "서울대곡초등학교" → "대곡초", "단국대학교사범대학부속중학교" → "단국대학교사범대학부속중" */
export function shortSchool(name: string): string {
  return name
    .replace(/^서울(특별시)?/, '')
    .replace(/초등학교$/, '초')
    .replace(/중학교$/, '중')
    .replace(/고등학교$/, '고');
}

const placeDist = (name: string | null, m: number | null): string | null => (name && m !== null ? `${name} ${Z.dist(m)}` : null);

/** 사실 값 {name, m} → "이름 거리" (형식이 틀리면 null) */
const namedDist = (v: FactValue | undefined): string | null => {
  const o = v as { name?: unknown; m?: unknown } | null | undefined;
  return o && typeof o.name === 'string' && o.name && typeof o.m === 'number' ? placeDist(o.name, o.m) : null;
};

interface NearStationV {
  name: string;
  lines: string[];
  m: number;
}
const stationsOf = (v: FactValue | undefined): NearStationV[] =>
  Array.isArray(v) ? (v as unknown[]).filter((s): s is NearStationV => !!s && typeof (s as NearStationV).name === 'string' && typeof (s as NearStationV).m === 'number' && Array.isArray((s as NearStationV).lines)) : [];
const stationText = (s: NearStationV) => Z.transit.station(s.name, s.m, s.lines[0] ?? null);

export interface InfoInput {
  facts: Facts | null;
  /** 지은 해·지은 지 n년(카드와 같은 값 — listV2Model builtYears, 마스터 줄) */
  built: { year: number; age: number } | null;
  /** 세대 수(마스터 줄 — 사실 파일보다 먼저 있음) */
  households: number | null;
  /** 엔진이 계산한 자주 가는 곳까지 분(있을 때만) */
  commuteMin: number | null;
}

/** 박스 목록(교육 → 교통 → 단지 정보) — 값이 하나도 없는 박스는 빠진다 */
export function infoBoxes({ facts, built, households, commuteMin }: InfoInput): InfoBox[] {
  const asOf = facts?.data_as_of ?? null;
  const out: InfoBox[] = [];
  // 생활 사실의 받은 날(파일 머리 data_as_of에는 칸이 없음) — 가장 이른 날
  const lifeAt = (facts?.facts ?? []).filter((x) => x.id.startsWith('life.') && typeof x.as_of === 'string').map((x) => x.as_of as string).sort()[0] ?? null;
  const asOfAll = asOf ? { ...asOf, life: lifeAt } : lifeAt ? { life: lifeAt } : null;
  const push = (key: SourceKey, title: string, lines: InfoLine[], straight: boolean, more?: InfoLine[]) => {
    if (lines.some((l) => l.value !== null)) out.push({ key, title, lines, straight, source: sourceLine(key, asOfAll), ...(more?.length ? { more } : {}) });
  };

  const school = str(get(facts, 'edu.school.assigned'));
  const middle = str(get(facts, 'edu.middle.nearest'));
  const lib = str(get(facts, 'edu.library.nearest'));
  const r500 = num(get(facts, 'edu.academy.r500m'));
  const r1k = num(get(facts, 'edu.academy.r1km'));
  push(
    'edu',
    Z.box.edu,
    [
      { key: 'elementary', label: Z.edu.elementary, value: placeDist(school ? shortSchool(school) : null, num(get(facts, 'edu.school.dist_m'))) },
      { key: 'middle', label: Z.edu.middle, value: placeDist(middle ? shortSchool(middle) : null, num(get(facts, 'edu.middle.dist_m'))) },
      { key: 'academy', label: Z.edu.academy, value: r500 === null && r1k === null ? null : Z.edu.academyCount(r500, r1k) },
      { key: 'library', label: Z.edu.library, value: placeDist(lib, num(get(facts, 'edu.library.dist_m'))) },
    ],
    true,
  );

  const st = str(get(facts, 'transit.station.nearest'));
  const stM = num(get(facts, 'transit.station.dist_m'));
  const stLine = str(get(facts, 'transit.station.line'));
  // DS5-3 C: 첫 역 = 리스트 조건 '역 가까움'과 같은 값(transit.station.*), 두 번째 역 = 2km 안 역 목록(역사마스터)에서 첫 역과 이름이 다른 가장 가까운 역
  const near = stationsOf(get(facts, 'transit.stations.r2km'));
  const second = st ? near.find((s) => s.name !== st.replace(/역$/, '')) : near[1];
  const bus = get(facts, 'life.bus.nearest');
  const busN = num(get(facts, 'life.bus.r300.count'));
  const hasLife = (facts?.facts ?? []).some((x) => x.id.startsWith('life.'));
  const transit: InfoLine[] = [{ key: 'subway', label: Z.transit.subway, value: st && stM !== null ? Z.transit.station(st, stM, stLine) : null }];
  if (near.length) transit.push({ key: 'subway2', label: Z.transit.second, value: second ? stationText(second) : null });
  if (hasLife) transit.push({ key: 'bus', label: Z.transit.bus, value: namedDist(bus) });
  if (commuteMin !== null) transit.push({ key: 'commute', label: Z.transit.commute, value: Z.transit.minutes(commuteMin) });
  const transitMore: InfoLine[] = [];
  if (busN !== null) transitMore.push({ key: 'bus300', label: Z.transit.busNear, value: Z.transit.count(busN) });
  if (near.length) {
    transitMore.push({ key: 'near2km', label: Z.transit.near2km, value: Z.transit.count(near.length) });
    near.forEach((s, i) => transitMore.push({ key: `near-${i}`, label: null, value: stationText(s) }));
  }
  push('transit', Z.box.transit, transit, true, transitMore);

  // DS5-3 C 생활(교육 다음 — 화면 순서는 ListDetail DETAIL_SECTIONS). 값이 하나도 없으면 박스를 만들지 않는다
  if (hasLife) {
    const hosp = num(get(facts, 'life.hospital.r1km.count'));
    push(
      'life',
      Z.box.life,
      [
        { key: 'mart', label: Z.life.mart, value: namedDist(get(facts, 'life.mart.nearest')) },
        { key: 'hospital', label: Z.life.hospital, value: hosp === null ? null : Z.life.hospitalCount(hosp) },
        { key: 'general', label: Z.life.general, value: namedDist(get(facts, 'life.hospital.general_nearest')) },
        { key: 'park', label: Z.life.park, value: namedDist(get(facts, 'life.park.nearest')) },
      ],
      true,
    );
  }

  const hh = households ?? num(get(facts, 'complex.households'));
  const perHh = num(get(facts, 'complex.parking_per_household'));
  const info: InfoLine[] = [
    { key: 'built', label: null, value: built ? builtText(built.year, built.age) : null },
    { key: 'households', label: null, value: hh ? Z.info.households(hh) : null },
  ];
  if (perHh !== null) info.push({ key: 'parking', label: Z.info.parking, value: Z.info.parkingPer(perHh) });
  push('info', Z.box.info, info, false);

  // DS10 S12(D545) 공시 가격 — 공시가격(호 수가 가장 많은 평형대의 가운데값, 나머지 평형대는 자세히)·공시지가(대표 필지 최근 값)·관리비
  const pubs = (facts?.facts ?? [])
    .filter((x) => /^pub_price\.\d+$/.test(x.id) && x.status === 'ok' && typeof x.value === 'number')
    .map((x) => ({ band: x.id.slice('pub_price.'.length), won: x.value as number, n: x.n ?? 0, asOf: x.as_of }))
    .sort((a, b) => b.n - a.n || Number(a.band) - Number(b.band));
  const land = get(facts, 'land_price.latest') as { year?: unknown; price_per_m2?: unknown } | undefined;
  const landV = land && typeof land.year === 'number' && typeof land.price_per_m2 === 'number' ? { year: land.year, perM2: land.price_per_m2 } : null;
  const feeHh = num(get(facts, 'fee.per_household'));
  const pubLine = (p: (typeof pubs)[number]) => Z.official.pubPriceValue(wonShort(p.won / 10000) || wonFull(p.won / 10000), bandName(p.band));
  const official: InfoLine[] = [
    { key: 'pub', label: Z.official.pubPrice, value: pubs[0] ? pubLine(pubs[0]) : null },
    { key: 'land', label: Z.official.landPrice, value: landV ? Z.official.landPriceValue(wonFull(landV.perM2 / 10000), landV.year) : null },
    { key: 'fee', label: Z.official.fee, value: feeHh !== null ? Z.official.feeValue(wonFull(feeHh / 10000)) : (facts?.facts ?? []).some((x) => x.id.startsWith('fee.')) ? Z.official.feeNone : null },
  ];
  const officialMore: InfoLine[] = pubs.slice(1).map((p) => ({ key: `pub-${p.band}`, label: Z.official.pubPrice, value: pubLine(p) }));
  if (pubs[0] || landV) {
    const at = pubs[0]?.asOf ?? (landV ? `${landV.year}-01-01` : null);
    out.push({ key: 'official', title: Z.box.official, lines: official, straight: false, source: sourceLine('official', at ? { official: at } : null), ...(officialMore.length ? { more: officialMore } : {}) });
  }
  return out;
}

/** 값 없는 줄 글 */
export const lineText = (l: InfoLine): string => l.value ?? (l.label ? Z.unknown : l.key === 'built' ? Z.info.builtNone : Z.info.householdsNone);
