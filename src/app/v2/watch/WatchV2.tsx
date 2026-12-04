/**
 * DS6-3 새 찜 화면 `/watch`(새 셸 full — 위 메뉴·아래 탭 '찜'). 찜한 단지를 작은 카드로, 하트로 빼면 3초 되돌리기, 카드를 누르면 새 상세(`/list?c=&d=1`).
 * 찜 저장은 store `favorites`(P14 — 이 기기에만, 저장 v19 그대로). 맞는지·가격은 리스트와 같은 엔진 결과를 읽기만(조건이 없으면 "조건 넣기 전").
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plain } from '../../../copy/plain';
import { plainList as L } from '../../../copy/plainList';
import PriceCard from '../list/PriceCard';
import { priceView } from '../list/priceView';
import GlassCard from '../../../ui/GlassCard';
import Button from '../../../ui/Button';
import { useAnalysisStore } from '../../../store/analysis';
import { restoreFavoriteIn, type Favorite } from '../../../store/favorites';
import type { ExcludedItem, ListupItem } from '../../../engine/listup/types';
import type { MasterRow } from '../../../data/complexMaster';
import { confirmCounts, useListupResult, useListupView } from '../../listup/useListup';
import { DETAIL_HREF, condLines, matchOf, reasonText } from '../list/listV2Model';
import { watchRows, type WatchRow } from './watchModel';
import { rowPyeongText } from '../list/rowPyeong';
import './watchV2.css';

/** DS5-1: 리스트에 남은 단지는 "4/7" 막대, 빠진 단지는 첫 이유, 판정 전은 "조건 넣기 전"을 태그로 */
function tagOf(r: WatchRow, judged: boolean): string | null {
  if (r.item) return null;
  const code = r.excluded?.reasons[0]?.code;
  if (code) return reasonText(code);
  return judged ? `${plain.common.unknown} ?` : D.watch.noCond;
}

export interface WatchV2ViewProps {
  favorites: readonly Favorite[];
  rows: ReadonlyMap<string, MasterRow> | null;
  items: readonly ListupItem[];
  excluded: readonly ExcludedItem[];
  today: string;
  judged: boolean;
}

export function WatchV2View({ favorites, rows, items, excluded, judged }: WatchV2ViewProps) {
  const list = useMemo(() => watchRows(favorites, rows, items, excluded), [favorites, rows, items, excluded]);
  const [removed, setRemoved] = useState<Favorite | null>(null);
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 3000);
    return () => clearTimeout(t);
  }, [removed]);
  const remove = (f: Favorite) => {
    useAnalysisStore.getState().removeFavorite(f.key);
    setRemoved(f);
  };
  const undo = () => {
    if (removed) useAnalysisStore.setState((s) => ({ favorites: restoreFavoriteIn(s.favorites, removed) }));
    setRemoved(null);
  };
  return (
    <div className="v2w" data-testid="watch-v2" data-copy-screen="watch">
      <h1 className="v2w-title">{D.watch.title}</h1>
      {list.length === 0 ? (
        <GlassCard pad="md" className="v2w-empty" data-testid="v2w-empty">
          <p>{D.watch.empty}</p>
          <Link to="/list" className="pb-button pb-button--primary pb-button--md" data-pb="button" data-testid="v2w-to-map">
            {D.watch.toMap}
          </Link>
        </GlassCard>
      ) : (
        <ul className="v2w-list" data-testid="v2w-list">
          {list.map((r) => (
            <li key={r.fav.key} className="v2w-row" data-testid="v2w-row" data-cx={r.fav.id} data-gone={r.gone ? '1' : undefined}>
              {r.gone ? (
                <GlassCard pad="sm" radius="small" className="v2w-gone">
                  <p data-copy="card-line">{D.watch.gone}</p>
                  <Button variant="glass" size="sm" onClick={() => remove(r.fav)} data-testid="v2w-gone-remove">
                    {D.watch.goneRemove}
                  </Button>
                </GlassCard>
              ) : r.row ? (
                <>
                  <Link to={DETAIL_HREF(r.row.url_id)} className="v2w-card" data-testid="v2w-card">
                    <PriceCard
                      name={r.row.name}
                      price={priceView(r.row, r.item?.fitAreas ?? [])}
                      match={r.item ? matchOf(r.item) : null}
                      matchDetail={r.item ? condLines(r.item).join('\n') : undefined}
                      tags={[tagOf(r, judged)].filter((t): t is string => !!t)}
                      // DS10 S11(D540) 찜 카드도 목록 카드처럼 이름 · n/m · 최근 실거래가만(추정 시세·면적은 상세에서)
                      compact
                      // DS12-C C0-1(D596) 단지 카드가 나오는 모든 곳에 평수(n/m 아래, "전용" 없이)
                      area={rowPyeongText(r.row)}
                    />
                  </Link>
                  <button type="button" className="v2w-heart" aria-pressed="true" aria-label={D.heartOn} onClick={() => remove(r.fav)} data-testid="v2w-heart">
                    {/* DS10 S11(D540) 하트는 그림(CSS ::after) — 이름은 aria-label */}
                  </button>
                </>
              ) : (
                <GlassCard pad="sm" radius="small" aria-busy="true">
                  <p className="pb-sr">{D.watch.loading}</p>
                </GlassCard>
              )}
            </li>
          ))}
        </ul>
      )}
      {removed && (
        <div className="v2w-toast" role="status" data-testid="v2w-undo-toast">
          <span>{D.watch.removed}</span>
          <button type="button" onClick={undo} data-testid="v2w-undo">
            {D.watch.undo}
          </button>
        </div>
      )}
    </div>
  );
}

export default function WatchV2() {
  const favorites = useAnalysisStore((s) => s.favorites);
  const { fields, load, money, retry } = useListupView();
  const counts = useMemo(() => confirmCounts(fields), [fields]);
  const data = load.status === 'ready' ? load.data : null;
  const result = useListupResult(fields, money, counts.confirmed ? data : null, null, []);
  const rows = useMemo(() => (data ? new Map(data.master.complexes.map((r) => [r.cx_id, r])) : null), [data]);
  // 자료를 못 받으면 찜을 "자료가 바뀌었어요"로 잘못 보이지 않게 — 다시 받기만
  if (load.status === 'error' && favorites.length > 0)
    return (
      <div className="v2w" data-testid="watch-v2-error" data-copy-screen="watch">
        <p role="alert">{L.loadFail}</p>
        <Button variant="glass" onClick={retry}>
          {L.retry}
        </Button>
      </div>
    );
  return (
    <WatchV2View
      favorites={favorites}
      rows={rows}
      items={result?.items ?? []}
      excluded={result?.excluded ?? []}
      today={data?.master.built_at ?? ''}
      judged={!!result}
    />
  );
}
