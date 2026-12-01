/**
 * A05-2 H 빠진 단지 보기(`/list?view=excluded` — 같은 화면 안 보기 전환, 뒤로 가기로 돌아옴).
 * 맨 위 "조건에 맞지 않아 빠진 단지 m곳" + 이유별 개수 칩(한 단지에 이유가 여럿이면 각각 셈) → 칩을 누르면 그 이유만.
 * 정렬은 세대수 많은 순(문장으로 보임), 처음 20줄 · 더 보기 50줄씩, 줄을 누르면 단지 상세. 이유 문장은 listView excludeSentence.
 */
import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { MasterRow } from '../../data/complexMaster';
import type { Regulation } from '../../data/regulations';
import type { AreaRange } from '../../domain/intakeStored';
import type { ExcludeCode, ListupConditionDef, ListupMoney, ListupResult } from '../../engine/listup/types';
import { APP_PATHS } from '../copy';
import type { ListTab } from './defaultTab';
import { LIST_COPY as C } from './listCopy';
import { EXCLUDE_CODES, EXCLUDE_NAME, excludeSentence, type ListQuery } from './listView';

export const EXCLUDED_FIRST = 20;
export const EXCLUDED_STEP = 50;

export default function ExcludedTab({
  result,
  tab,
  rows,
  q,
  setQ,
  landPermit,
  money,
  area,
  conditions,
  today,
}: {
  result: ListupResult;
  tab: ListTab;
  rows: ReadonlyMap<string, MasterRow>;
  q: ListQuery;
  setQ: (p: Partial<ListQuery>, push?: boolean) => void;
  landPermit: Regulation | null;
  money: ListupMoney | null;
  area: AreaRange | null;
  conditions: readonly ListupConditionDef[];
  today: string;
}) {
  const listSearch = useLocation().search;
  const all = useMemo(() => result.excluded.filter((x) => x.type === tab), [result, tab]);
  const counts = useMemo(() => {
    const m = new Map<ExcludeCode, number>();
    for (const x of all) for (const code of new Set(x.reasons.map((r) => r.code))) m.set(code, (m.get(code) ?? 0) + 1);
    return EXCLUDE_CODES.filter((c) => m.has(c)).map((c) => ({ code: c, n: m.get(c)! }));
  }, [all]);
  const shown = useMemo(
    () =>
      all
        .filter((x) => !q.reason || x.reasons.some((r) => r.code === q.reason))
        .map((x) => ({ x, h: rows.get(x.cx_id)?.households ?? null }))
        .sort((a, b) => (b.h ?? -1) - (a.h ?? -1) || a.x.name.localeCompare(b.x.name, 'ko')),
    [all, q.reason, rows],
  );
  const n = EXCLUDED_FIRST + q.xmore * EXCLUDED_STEP;
  const mustLabel = (factId: string) => conditions.find((c) => c.fact === factId)?.label ?? null;
  return (
    <div className="space-y-4" data-testid="excluded-tab">
      <button type="button" onClick={() => setQ({ view: 'list', reason: null, xmore: 0 })} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="excluded-back">
        {C.excludedBack}
      </button>
      <h2 className="text-base font-semibold" data-testid="excluded-title">
        {C.excludedTitle(all.length)}
      </h2>
      <div className="space-y-1">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={C.excludedReasons} data-testid="excluded-reasons">
          <button
            type="button"
            aria-pressed={!q.reason}
            onClick={() => setQ({ reason: null, xmore: 0 })}
            className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${!q.reason ? 'border-primary-border bg-primary-soft text-primary-ink' : 'border-border'}`}
            data-testid="excluded-reason-all"
          >
            {C.excludedAll}
          </button>
          {counts.map((c) => (
            <button
              key={c.code}
              type="button"
              aria-pressed={q.reason === c.code}
              onClick={() => setQ({ reason: c.code, xmore: 0 })}
              className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${q.reason === c.code ? 'border-primary-border bg-primary-soft text-primary-ink' : 'border-border'}`}
              data-testid={`excluded-reason-${c.code}`}
            >
              {EXCLUDE_NAME[c.code]} {c.n.toLocaleString('ko-KR')}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-sub">{C.excludedMulti}</p>
      </div>
      <p className="text-sm" data-testid="excluded-sort">
        {C.excludedSort}
      </p>
      <ul className="divide-y divide-border rounded-card border border-border" data-testid="excluded-list">
        {shown.slice(0, n).map(({ x, h }) => (
          <li key={x.cx_id} data-testid="excluded-row" data-cx={x.cx_id}>
            <Link to={APP_PATHS.complex.replace(':cxId', x.url_id)} state={{ fromList: listSearch }} className="block min-h-11 space-y-0.5 px-3 py-2">
              <span className="block font-medium">
                {x.name} <span className="text-sm font-normal text-ink-sub">· {x.dong_name} · {h != null ? C.households(h) : `세대수 ${C.unknownMark}`}</span>
              </span>
              {x.reasons
                .filter((r) => !q.reason || r.code === q.reason)
                .map((r) => (
                  <span key={r.code} className="block text-sm text-ink-sub" data-testid={`excluded-why-${r.code}`}>
                    {excludeSentence(r, { row: rows.get(x.cx_id), money, area, today, mustLabel })}
                    {r.code === 'REG' && r.rule_status && (
                      <span className={`ml-1 rounded px-1.5 py-0.5 text-xs font-medium ${r.rule_status === 'verified' ? 'bg-surface text-ink-sub' : 'bg-warn-bg text-warn-text'}`} data-rule-mark={r.rule_status}>
                        {r.rule_status === 'verified' ? C.verified : C.unverified}
                      </span>
                    )}
                  </span>
                ))}
            </Link>
            {x.reasons.some((r) => r.code === 'REG') && landPermit?.sources[0] && (!q.reason || q.reason === 'REG') && (
              <a href={landPermit.sources[0].url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-3 text-xs underline" data-testid="excluded-rule-link">
                {C.regRule}
              </a>
            )}
          </li>
        ))}
      </ul>
      {shown.length > n && (
        <button type="button" onClick={() => setQ({ xmore: q.xmore + 1 })} className="inline-flex min-h-11 w-full items-center justify-center rounded-control border border-border text-sm font-medium" data-testid="excluded-more">
          {C.more(shown.length - n)}
        </button>
      )}
    </div>
  );
}
