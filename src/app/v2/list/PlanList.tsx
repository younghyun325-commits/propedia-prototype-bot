/**
 * DS10 S12(D567) 목록 "사업·고시" 보기(옛 `/pro` 사업·고시 탭) — 늦게 받는 덩어리. 이름 · 종류 · 단계 또는 기간 · `원문 ↗`(공식 주소만) · [지도에서 보기].
 * 자료 = 지도 개발 계획 레이어와 같은 정적 파일(정비사업 추진현황 + 고시 도면 정합 구역). 평가·앞날 말 없음, 순서는 가나다.
 */
import { useEffect, useState } from 'react';
import { plainList as L } from '../../../copy/plainList';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { REDEV_GEOJSON_PATH } from '../../../domain/redevelopmentStages';
import { GOSI_FILES, gosiFeatures } from './gosiCard';
import OfficialLink from './OfficialLink';
import { openPlan } from './planOpen';
import Pager from './Pager';
import { PAGE_SIZE, pageCount } from './pageRules';

export interface PlanRow {
  key: string;
  name: string;
  kind: string;
  line: string;
  url: string | null;
  center: [number, number] | null;
  /** 정비사업(개발 계획 패널을 여는 줄) */
  project: boolean;
}

/** 순수: 도형 → 상자 가운데 */
export function centerOf(g: unknown): [number, number] | null {
  const pts: number[][] = [];
  const walk = (c: unknown) => {
    if (Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number') pts.push(c as number[]);
    else if (Array.isArray(c)) c.forEach(walk);
  };
  walk((g as { coordinates?: unknown } | null)?.coordinates);
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]!);
  const ys = pts.map((p) => p[1]!);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** 순수: 두 자료 → 줄(정비사업 먼저, 그다음 고시 구역 — 각각 가나다) */
export function planRows(redev: { features?: { geometry: unknown; properties: Record<string, unknown> }[] } | null, gosi: ReturnType<typeof gosiFeatures>): PlanRow[] {
  const ko = (a: PlanRow, b: PlanRow) => a.name.localeCompare(b.name, 'ko');
  const r: PlanRow[] = (redev?.features ?? []).map((f) => {
    const p = f.properties;
    return { key: String(p.id ?? p.name), name: String(p.name ?? ''), kind: String(p.kind ?? ''), line: [p.stage, p.date].filter(Boolean).join(' · ') || L.plan.noStage, url: typeof p.url === 'string' ? p.url : null, center: centerOf(f.geometry), project: typeof p.id === 'string' };
  });
  const g: PlanRow[] = gosi.features.map((f, i) => {
    const p = f.properties as { kind: string; name: string; from: string | null; to: string | null };
    // 사업 구역은 알린 날, 알림 구역은 기간(쉬운 말 규칙 — '고시' 글자 없이)
    return { key: `g${i}`, name: p.name, kind: p.kind === 'project' ? L.plan.project : L.plan.notice, line: p.kind === 'project' ? (p.from ? p.from.slice(0, 10).replaceAll('-', '.') : L.plan.noStage) : Z.gosi.period(p.from, p.to), url: null, center: centerOf(f.geometry), project: false };
  });
  return [...r.sort(ko), ...g.sort(ko)];
}

const getJson = (u: string) =>
  fetch(u)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

export default function PlanList({ onFocus }: { onFocus: (center: [number, number]) => void }) {
  const [rows, setRows] = useState<PlanRow[] | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    let alive = true;
    void Promise.all([getJson(REDEV_GEOJSON_PATH), ...GOSI_FILES.map(getJson)]).then(([redev, ...gosi]) => {
      if (alive) setRows(planRows(redev, gosiFeatures(gosi)));
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!rows) return <p className="v2l-state" data-copy="meta">{L.plan.loading}</p>;
  if (!rows.length) return <p className="v2l-state" data-copy="meta">{L.plan.none}</p>;
  // DS12-B B1(D589) 5개씩 + 페이지 단추(목록 묶음과 같은 부품, 저장하지 않음)
  const cur = Math.min(page, pageCount(rows.length));
  return (
    <>
    <ul className="v2l-plan" data-testid="v2l-plan">
      {rows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE).map((r) => (
        <li key={r.key} className="v2l-plan__row" data-copy="fact-line" data-testid="v2l-plan-row">
          {/* DS12-C C1(D598) 정비사업 줄은 이름을 누르면 개발 계획 패널(고시 구역 줄은 그대로) */}
          {r.project ? (
            <button type="button" className="v2l-plan__name v2l-plan__open" data-role="name" data-copy-role="text-link" onClick={() => openPlan(r.key)} data-testid="v2l-plan-open">
              {r.name}
            </button>
          ) : (
            <span className="v2l-plan__name" data-role="name">
              {r.name}
            </span>
          )}
          {r.kind && <span className="v2l-plan__kind">{r.kind}</span>}
          <span className="v2l-plan__line" data-copy="meta">
            {r.line}
          </span>
          <span className="v2l-plan__acts">
            <OfficialLink url={r.url} testId="v2l-plan-official" label={r.name} />
            {r.center && (
              <button type="button" className="v2l-link" onClick={() => onFocus(r.center!)} data-testid="v2l-plan-map">
                {L.plan.map}
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
    <Pager count={rows.length} page={cur} onPage={setPage} testId="v2l-plan-pager" />
    </>
  );
}
