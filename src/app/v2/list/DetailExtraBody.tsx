/**
 * DS10 S12 상세 아래쪽 "펼칠 때만" 받는 작은 묶음들(아래쪽 덩어리 11KB 상한 밖):
 *  - LandHistoryBody(D545): 공시지가 연도별 값(대표 필지만 — P58 landPriceViewOf 그대로, 최근 10해) + 전년 대비 한 마디. 원/㎡만, 평·시세 비교 없음.
 *  - AcademyBody(D546): 1km 안 학원 분야별 수 + "독서실·직업기술 빼고 세기"(이 화면 보기만 — 조건·판정·저장 칸을 바꾸지 않음, D523).
 *  - WhereBody(D547): 미니 지도(A07 MiniMap — 이 단지 점 하나) + 로드뷰 새 창 링크(카카오맵 주소, 키·저장 없음).
 * 자료는 같은 출처 정적 파일 로더(createJsonLoader — 세션 메모리)로 펼칠 때 한 번.
 */
import { lazy, Suspense, useState } from 'react';
import { landPriceLoader } from '../../../data/loadLandPrice';
import { floorplansLoader } from '../../../data/loadFloorplans';
import { z } from 'zod';
import { createJsonLoader } from '../../../data/loadJson';
import { gangnamLoaders } from '../../../data/loadGangnam';
import { landPriceViewOf } from '../../../lib/landPriceCopy';
import { ACADEMY_EXCLUDABLE_FIELDS } from '../../../engine/education';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { plainDetail as D } from '../../../copy/plainDetail';
import { roadviewUrl } from '../../complex/roadview';
import type { ListupColor } from '../../../engine/listup/color';
import { wonFull } from './priceView';

const MiniMap = lazy(() => import('../../complex/MiniMap'));

/** 순수: 연도별 줄(최근 n해, 새 해가 위) + 전년 대비 % (소수 첫째 자리) */
export function landHistoryRows(points: readonly { year: number; price_per_m2: number }[], max = 10): { year: number; perM2: number; pct: number | null }[] {
  const out = points.map((p, i) => {
    const prev = points[i - 1];
    const pct = prev && prev.year === p.year - 1 ? Math.round(((p.price_per_m2 - prev.price_per_m2) / prev.price_per_m2) * 1000) / 10 : null;
    return { year: p.year, perM2: p.price_per_m2, pct };
  });
  return out.slice(-max).reverse();
}

export function LandHistoryBody({ cxId }: { cxId: string }) {
  const s = landPriceLoader.useData();
  if (s.status === 'loading') return <p className="v2d-note" data-copy="meta">{Z.official.loading}</p>;
  if (s.status === 'error') return <p className="v2d-note" data-copy="meta">{Z.official.failed}</p>;
  const v = landPriceViewOf(s.data, cxId);
  if (v.status !== 'ok') return <p className="v2d-note" data-copy="meta" data-testid="v2d-land-none">{Z.official.noLand}</p>;
  return (
    <div data-testid="v2d-land-history">
      {/* 해마다 한 줄(표 — 더보기 3줄 규칙은 개조식 글에만, 숫자 표는 표로) */}
      <table className="v2d-landtable">
        <caption className="pb-sr">{Z.official.history}</caption>
        <tbody>
          {landHistoryRows(v.points).map((r) => (
            <tr key={r.year} data-testid="v2d-land-row">
              <th scope="row">{Z.official.year(r.year)}</th>
              <td>{wonFull(r.perM2 / 10000)}</td>
              <td className="v2d-note">{r.pct !== null ? Z.official.change(r.pct) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="v2d-box__foot" data-copy="meta">
        {Z.official.landNote}
      </p>
    </div>
  );
}

/** 순수: 분야별 줄(많은 순) + 합계(빼고 세기면 독서실·직업기술 뺌) */
export function academyRows(fields: Record<string, number>, exclude: boolean): { rows: { name: string; n: number; out: boolean }[]; total: number } {
  const rows = Object.entries(fields)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, n]) => ({ name, n, out: exclude && (ACADEMY_EXCLUDABLE_FIELDS as readonly string[]).includes(name) }));
  return { rows, total: rows.reduce((t, r) => t + (r.out ? 0 : r.n), 0) };
}

export function AcademyBody({ cxId }: { cxId: string }) {
  const s = gangnamLoaders.complexEducation.useData();
  const [exclude, setExclude] = useState(false);
  if (s.status === 'loading') return <p className="v2d-note" data-copy="meta">{D.academy.loading}</p>;
  if (s.status === 'error') return <p className="v2d-note" data-copy="meta">{D.academy.failed}</p>;
  const e = s.data.complexes.find((c) => c.id === cxId);
  const fields = e?.academies.basis !== 'dong_count' ? e?.academies.r1000_fields : undefined;
  if (!fields) return <p className="v2d-note" data-copy="meta" data-testid="v2d-academy-none">{D.academy.none}</p>;
  const { rows, total } = academyRows(fields, exclude);
  return (
    <div data-testid="v2d-academy-body">
      <p className="v2d-fact" data-copy="fact-line">
        <span className="v2d-fact__label">{D.academy.total}</span>
        <strong className="v2d-fact__value" data-testid="v2d-academy-total">
          {D.academy.count(total)}
        </strong>
      </p>
      <p className="v2d-academy" data-copy="meta-list">
        {rows.map((r) => (
          <span key={r.name} data-out={r.out ? '1' : undefined} data-field={r.name}>
            {r.name} {r.n.toLocaleString('ko-KR')}
          </span>
        ))}
      </p>
      <label className="v2d-switch">
        <input type="checkbox" role="switch" checked={exclude} aria-checked={exclude} onChange={(ev) => setExclude(ev.target.checked)} data-testid="v2d-academy-exclude" />
        {D.academy.exclude}
      </label>
    </div>
  );
}

/**
 * DS10 S12(D548) 평면도 출처 카드 — 기록(complex-floorplans.json)이 있는 평형만: 기관 · 제목 · 날짜(없으면 "날짜 미상") · 전용면적 · `원문 ↗`(새 창).
 * 그림은 가져오지 않고 링크만(권리 3단계 중 가장 보수적인 쪽). 영현 님 확인 전이면 '확인 전'. 기록이 없으면 아무것도 그리지 않는다(지금 0건).
 */
export function FloorplanLinks({ cxId }: { cxId: string }) {
  const s = floorplansLoader.useData();
  const list = s.status === 'ready' ? (s.data.complexes[cxId] ?? []) : [];
  if (!list.length) return null;
  return (
    <ul className="v2d-facts" data-testid="v2d-floorplans">
      {list.map((f) => (
        <li key={`${f.exclusive_m2}-${f.source_url}`} className="v2d-fact" data-copy="fact-line" data-testid="v2d-floorplan">
          <span className="v2d-fact__label">{D.floorplan.label(f.exclusive_m2)}</span>
          <span className="v2d-note">{[f.source_org, f.source_title, f.source_date ?? D.floorplan.noDate].join(' · ')}</span>
          <a className="v2d-linkbtn" href={f.source_url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-label={`${D.floorplan.open} ${f.source_title}`}>
            {D.floorplan.open}
            <span aria-hidden="true"> ↗</span>
          </a>
          {!f.confirmed && <span className="v2d-note">{D.floorplan.unverified}</span>}
        </li>
      ))}
    </ul>
  );
}

/** DS10 S12(D550) 같은 자리 이전 단지 기록(build:points가 쓰는 작은 파일) */
export const PREVIOUS_URL = '/data/gangnam/complex-previous.json';
const previousLoader = createJsonLoader(
  PREVIOUS_URL,
  z.object({ version: z.literal(1), basis: z.string(), complexes: z.record(z.string(), z.object({ name: z.string(), year: z.number().int() })) }),
  'complex-previous.json',
);

/** 같은 자리에 재건축 전 단지 기록이 있으면 접힌 한 줄(그 기록은 이 단지 숫자가 아니라는 말 — 숫자는 쓰지 않음). 없으면 아무것도 안 그림 */
export function PreviousRecord({ cxId }: { cxId: string }) {
  const s = previousLoader.useData();
  const p = s.status === 'ready' ? s.data.complexes[cxId] : undefined;
  if (!p) return null;
  return (
    <details className="v2d-prev" data-testid="v2d-previous">
      <summary data-copy-role="disclosure">{D.previous.head(p.name, p.year)}</summary>
      <p className="v2d-note" data-copy="meta">
        {D.previous.note}
      </p>
    </details>
  );
}

export function WhereBody({ urlId, name, center, color }: { urlId: string; name: string; center: { lat: number; lng: number }; color: ListupColor }) {
  const rv = roadviewUrl(center);
  return (
    <div data-testid="v2d-where-body">
      <div className="v2d-minimap">
        <Suspense fallback={<p className="v2d-note" data-copy="meta">{D.where.loading}</p>}>
          <MiniMap points={[{ urlId, name, lng: center.lng, lat: center.lat, color, self: true }]} onPick={() => {}} label={D.where.mapLabel(name)} />
        </Suspense>
      </div>
      {rv && (
        <a className="v2d-linkbtn" href={rv} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="v2d-roadview">
          {D.where.roadview}
          <span aria-hidden="true"> ↗</span>
        </a>
      )}
    </div>
  );
}
