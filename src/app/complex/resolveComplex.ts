/**
 * A07-1 B-1 `/complex/:urlId` 주소 처리(순수). 순서: ① 형식 오류 ② 옛 id(별칭) → 새 주소로 바꿔 이동(replace) ③ 마스터에 없음 ④ retired ⑤ 정상.
 * 개인 값은 주소에 없다 — 주소는 url_id와 보기 설정(`?area=`·`?section=`)뿐.
 */
import { fromUrlId, resolveComplexId, toUrlId } from '../../domain/complexId';
import type { MasterRow } from '../../data/complexMaster';
import { areaBand, officetelBand } from '../../engine/areaBand';

export type ComplexResolve =
  | { kind: 'bad' }
  | { kind: 'alias'; urlId: string }
  | { kind: 'not_found' }
  | { kind: 'retired'; row: MasterRow }
  | { kind: 'ok'; row: MasterRow };

/** 주소용 id 모양(영문·숫자·`-`·`_`·`.` — 콜론이 든 정식 id도 받는다) */
const URL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;

export function resolveComplex(urlId: string, rows: ReadonlyMap<string, MasterRow>, aliases: Readonly<Record<string, string>> | null): ComplexResolve {
  const cx = fromUrlId(urlId);
  if (!URL_ID_RE.test(cx) || toUrlId(cx) === null) return { kind: 'bad' };
  if (aliases && Object.prototype.hasOwnProperty.call(aliases, cx)) {
    const to = resolveComplexId(cx, aliases);
    const next = to !== cx && rows.has(to) ? toUrlId(to) : null;
    if (next) return { kind: 'alias', urlId: next };
  }
  const row = rows.get(cx);
  if (!row) return { kind: 'not_found' };
  return row.retired ? { kind: 'retired', row } : { kind: 'ok', row };
}

/** 상세 쿼리(보기 설정만): area = 평형대 코드(10·20·30·40p·O1~O4), section = 섹션 id */
export const COMPLEX_SECTIONS = ['summary', 'conds', 'price', 'afford', 'rules', 'edu', 'transit', 'info', 'gosi', 'brokers', 'location'] as const;
export type ComplexSection = (typeof COMPLEX_SECTIONS)[number];

export function parseComplexQuery(sp: URLSearchParams): { area: string | null; section: ComplexSection | null } {
  const area = sp.get('area');
  const section = sp.get('section');
  return {
    area: area && /^(10|20|30|40p|O[1-4]|\d{2,3}(\.\d{1,2})?)$/.test(area) ? area : null,
    section: section && (COMPLEX_SECTIONS as readonly string[]).includes(section) ? (section as ComplexSection) : null,
  };
}

/**
 * `?area=` → 평형대 코드. 평형대 코드(`30`·`O2`)는 그대로, 숫자는 전용면적(㎡ — `?area=84`)으로 보고 기존 평형대 함수(engine/areaBand)로 바꾼다.
 * 단지에 없는 평형대면 null(기본 평형대를 쓴다).
 */
export function areaFromQuery(raw: string | null, type: MasterRow['type'], bands: readonly string[]): string | null {
  if (!raw) return null;
  let band = raw;
  if (/^\d/.test(raw) && !/^(10|20|30)$/.test(raw)) {
    const m2 = Number(raw);
    band = type === 'officetel' ? officetelBand(m2) : areaBand(m2) === '40+' ? '40p' : areaBand(m2);
  }
  return bands.includes(band) ? band : null;
}
