/**
 * DS5-1 F-3 "이 땅에 걸린 구역" 펼친 내용 — 따로 받는 묶음(상세에서 "구역 보기"를 누를 때만 받는다, D459).
 * 같은 출처 `/api/parcel-at?pnu=`(단지 대표 땅 번호 하나만 보냄 — P14 B-0)에서 토지이용계획 원자료를 받아 `zoningForBuyers` 허용 목록으로 거른다.
 * 줄 = 쉬운 이름(+ 경계에만 닿으면 작은 글씨 "(단지 경계에 걸쳐 있어요)") + 더보기(2~3문장 설명, 펼친 더보기 안). 원자료 괄호(포함·저촉·접함)는 보이지 않는다.
 * 받은 값은 이 화면 메모리에만(저장·기록 없음). 실패하면 한 줄 + [다시 시도].
 */
import { useEffect, useId, useState } from 'react';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { zoningForBuyers, type ZoneRaw, type ZoningRow } from '../../../domain/zoningForBuyers';

export const PARCEL_AT_URL = '/api/parcel-at';

type State = { kind: 'loading' } | { kind: 'ok'; rows: ZoningRow[] } | { kind: 'fail' };

const memo = new Map<string, ZoningRow[]>();

/** 응답 → 원자료 목록(모양이 다르면 null) */
export function zonesOf(json: unknown): ZoneRaw[] | null {
  const land = (json as { status?: unknown; land?: { zones?: unknown } } | null)?.land;
  if (!land || !Array.isArray(land.zones)) return null;
  return land.zones
    .filter((z): z is { name: string; relation?: unknown } => !!z && typeof (z as { name?: unknown }).name === 'string')
    .map((z) => ({ name: z.name, relation: typeof z.relation === 'string' ? z.relation : null }));
}

function ZoneItem({ row }: { row: ZoningRow }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="v2d-zone" data-testid="v2d-zone" data-key={row.key} data-copy="fact-line">
      <div className="v2d-zone__head">
        {/* 공식 구역 이름(고유 이름 — 쉬운 뜻은 더보기 안, D459) */}
        <span className="v2d-zone__name" data-role="name">
          {row.label}
        </span>
        {row.edge && (
          <span className="v2d-zone__edge" data-copy="meta" data-testid="v2d-zone-edge">
            {Z.zoning.edge}
          </span>
        )}
        <button type="button" className="v2d-zone__more" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)}>
          {open ? Z.close : Z.more}
          <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
        </button>
      </div>
      <div id={id} data-more="body" hidden={!open}>
        {open && <p className="v2d-zone__text">{Z.zoningExplain[row.key]}</p>}
      </div>
    </li>
  );
}

export default function ZoningBody({ pnu }: { pnu: string | null }) {
  const [state, setState] = useState<State>(() => (pnu && memo.has(pnu) ? { kind: 'ok', rows: memo.get(pnu)! } : { kind: 'loading' }));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!pnu || memo.has(pnu)) return;
    let alive = true;
    fetch(`${PARCEL_AT_URL}?pnu=${encodeURIComponent(pnu)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (j: unknown) => {
          const zones = zonesOf(j);
          if (!alive) return;
          if (!zones) return setState({ kind: 'fail' });
          const rows = zoningForBuyers(zones);
          memo.set(pnu, rows);
          setState({ kind: 'ok', rows });
        },
        () => alive && setState({ kind: 'fail' }),
      );
    return () => {
      alive = false;
    };
  }, [pnu, tick]);

  if (!pnu) return <p className="v2d-note" data-copy="meta">{Z.zoning.noPnu}</p>;
  if (state.kind === 'loading')
    return (
      <p className="v2d-note" data-copy="meta" role="status" data-testid="v2d-zoning-loading">
        {Z.zoning.loading}
      </p>
    );
  if (state.kind === 'fail')
    return (
      <div className="v2d-zoning__fail" data-testid="v2d-zoning-fail">
        <p className="v2d-note" data-copy="meta">
          {Z.zoning.failed} · {Z.unknown}
        </p>
        <button type="button" className="v2d-linkbtn" onClick={() => {
            setState({ kind: 'loading' });
            setTick((t) => t + 1);
          }}
        >
          {Z.zoning.retry}
        </button>
      </div>
    );
  if (!state.rows.length)
    return (
      <p className="v2d-note" data-copy="meta" data-testid="v2d-zoning-empty">
        {Z.zoning.empty}
      </p>
    );
  return (
    <ul className="v2d-zones" data-testid="v2d-zones">
      {state.rows.map((r) => (
        <ZoneItem key={r.label} row={r} />
      ))}
    </ul>
  );
}
