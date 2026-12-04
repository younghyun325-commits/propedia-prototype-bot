/**
 * DS12-B(D589) 목록의 눌러야 보이는 보기 — 빠진 단지 보기(`?view=excluded`)·동별 보기(`?group=dong`).
 * `/list` 첫 묶음을 줄이려고 따로 받는다(그 보기를 열 때만). 글·동작은 옮기기 전과 같다.
 */
import { useContext, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toFitColor } from '../../../engine/listup/color';
import type { ExcludedItem, ListupItem } from '../../../engine/listup/types';
import { plainList as L } from '../../../copy/plainList';
import Button from '../../../ui/Button';
import GlassCard from '../../../ui/GlassCard';
import Pager from './Pager';
import { PAGE_SIZE } from './pageRules';
import { FIT_HEX, FitMoneyContext } from './fitMapModel';
import { groupByDong, reasonText } from './listV2Model';

/** 빠진 단지 보기 — 처음 30줄, 더 보기 한 번에 30줄 */
const LIST_FIRST = 30;

export function ExcludedView({ excluded, backHref }: { excluded: readonly ExcludedItem[]; backHref: string }) {
  const [more, setMore] = useState(0);
  return (
    <div className="v2l-body" data-testid="v2l-excluded">
      <div className="v2l-head">
        <h1 className="v2l-title">{L.excludedTitle(excluded.length)}</h1>
        <Link to={backHref} className="v2l-link" data-testid="v2l-excluded-back">
          {L.excludedBack}
        </Link>
      </div>
      <ul className="v2l-cards">
        {excluded.slice(0, LIST_FIRST * (more + 1)).map((x) => (
          <li key={x.cx_id} className="v2l-xrow" data-testid="v2l-xrow" data-cx={x.cx_id} data-reason={x.reasons[0]?.code}>
            <GlassCard pad="sm" radius="small">
              <p className="v2l-xrow__name" data-copy="card-line" data-role="name">
                {x.name}
              </p>
              {x.reasons[0] && (
                <p className="v2l-xrow__why" data-copy="card-line">
                  {reasonText(x.reasons[0].code)}
                </p>
              )}
            </GlassCard>
          </li>
        ))}
      </ul>
      {excluded.length > LIST_FIRST * (more + 1) && (
        <Button variant="glass" size="sm" full onClick={() => setMore((n) => n + 1)}>
          {L.moreButton}
        </Button>
      )}
    </div>
  );
}

export function DongView({
  sorted,
  card,
  onDong,
  pageOf,
  setPage,
}: {
  sorted: readonly ListupItem[];
  card: (it: ListupItem) => ReactNode;
  onDong: (items: readonly ListupItem[]) => void;
  pageOf: (key: string) => number;
  setPage: (key: string, p: number) => void;
}) {
  const fitMoney = useContext(FitMoneyContext);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (bjd: string) =>
    setClosed((cur) => {
      const n = new Set(cur);
      if (n.has(bjd)) n.delete(bjd);
      else n.add(bjd);
      return n;
    });
  return (
    <div className="v2l-dongs" data-testid="v2l-dongs">
      {groupByDong(sorted).map((g) => {
        const open = !closed.has(g.bjd);
        // DS10 S2 동별 머리: 경로 "강남구 전체 › ○○동" + 색 점별 개수(지도 유리 상자와 같은 셈 — toFitColor)
        const cnt = { green: 0, blue: 0, yellow: 0 };
        for (const it of g.items) {
          const c = toFitColor(it, fitMoney);
          if (c === 'green' || c === 'blue' || c === 'yellow') cnt[c] += 1;
        }
        const key = `d${g.bjd}`;
        const p = pageOf(key);
        return (
          <section key={g.bjd} className="v2l-dong" data-testid="v2l-dong" data-bjd={g.bjd}>
            <div className="v2l-dong__head">
              <button type="button" className="v2l-dong__toggle" aria-expanded={open} data-copy-role="disclosure" onClick={() => toggle(g.bjd)} data-testid="v2l-dong-toggle">
                <span className="v2l-dong__path" data-copy="meta">
                  {L.dongPathRoot} ›
                </span>
                <span className="v2l-dong__name" data-role="name">
                  {g.dong}
                </span>
                <span className="v2l-dong__dots" role="img" aria-label={L.dongCountsLabel(cnt.green, cnt.blue, cnt.yellow)} data-testid="v2l-dong-dots">
                  {(['green', 'blue', 'yellow'] as const).map((c) => (
                    <span key={c} data-color={c} data-zero={cnt[c] === 0 ? '1' : undefined}>
                      <i style={{ background: FIT_HEX[c] }} aria-hidden="true" />
                      {cnt[c]}
                    </span>
                  ))}
                </span>
              </button>
              <button type="button" className="v2l-round v2l-dong__map" aria-label={L.dongMap(g.dong)} onClick={() => onDong(g.items)} data-testid="v2l-dong-map">
                <span aria-hidden="true">⌖</span>
              </button>
            </div>
            {open && (
              // DS12-B B1(D589) 동 안도 5개씩 + 페이지 단추(묶음 나누기는 단지별 탭만)
              <>
                <ul className="v2l-cards">{g.items.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE).map((it) => card(it))}</ul>
                <Pager count={g.items.length} page={p} onPage={(n) => setPage(key, n)} testId="v2l-dong-pager" />
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
