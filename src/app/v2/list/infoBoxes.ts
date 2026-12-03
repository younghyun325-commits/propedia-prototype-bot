/**
 * DS5-1 F 상세 정보 박스 순수 규칙 — 단지 사실 파일(complex-facts/<url_id>.json)을 **읽기만** 한다(숫자를 다시 계산하지 않음, D283).
 *  - 한 줄 = 항목 이름(없을 수 있음) + 결과. 값이 없으면 그 줄은 '확인 불가 ?'(줄을 숨기지 않음). 박스 전체에 값이 하나도 없으면 박스를 만들지 않는다.
 *  - "있을 때만" 줄(주차 세대당·자주 가는 곳까지)은 값이 없으면 줄을 만들지 않는다.
 *  - 생활(마트·병원·공원)·버스 정류장은 단지 사실 자료가 없어 박스·줄을 만들지 않는다(D457 — DS5-2 이후 후보).
 */
import type { ComplexFactsFile, FactValue } from '../../../engine/facts/types';
import { plainZoning as Z, sourceLine, type SourceKey } from '../../../copy/plainZoning';
import { builtText } from '../../../copy/plainList';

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

const placeDist = (name: string | null, m: number | null): string | null => (name && m !== null ? `${name} ${m.toLocaleString('ko-KR')}m` : null);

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
  const push = (key: SourceKey, title: string, lines: InfoLine[], straight: boolean) => {
    if (lines.some((l) => l.value !== null)) out.push({ key, title, lines, straight, source: sourceLine(key, asOf) });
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
  const transit: InfoLine[] = [{ key: 'subway', label: Z.transit.subway, value: st && stM !== null ? Z.transit.station(st, stM, stLine) : null }];
  if (commuteMin !== null) transit.push({ key: 'commute', label: Z.transit.commute, value: Z.transit.minutes(commuteMin) });
  push('transit', Z.box.transit, transit, true);

  const hh = households ?? num(get(facts, 'complex.households'));
  const perHh = num(get(facts, 'complex.parking_per_household'));
  const info: InfoLine[] = [
    { key: 'built', label: null, value: built ? builtText(built.year, built.age) : null },
    { key: 'households', label: null, value: hh ? Z.info.households(hh) : null },
  ];
  if (perHh !== null) info.push({ key: 'parking', label: Z.info.parking, value: Z.info.parkingPer(perHh) });
  push('info', Z.box.info, info, false);
  return out;
}

/** 값 없는 줄 글 */
export const lineText = (l: InfoLine): string => l.value ?? (l.label ? Z.unknown : l.key === 'built' ? Z.info.builtNone : Z.info.householdsNone);
