/**
 * P14 C·D S13 즐겨찾기: 좌측 '즐겨찾기' 탭(이 동만 / 전체), 다른 동 즐겨찾기로 바로 이동(C-3), 지도 아래 "다음 · 즐겨찾기 정리 (n개)" 바(D-1, P15 A-1).
 * 즐겨찾기는 앱 store(localStorage)에만 있다. 지도 조회로 나가는 값은 필지번호뿐이다.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FavoriteStar from '../../components/FavoriteStar';
import { addressFromPnu } from '../../engine/placeAddress';
import { anyBandLabel } from '../../engine/areaBand';
import { lookupParcelByPnu } from '../../features/map/parcel/useParcelLookup';
import { selectionFor, useAppLayer, type AppPoint } from '../../features/map/state/appLayer';
import { useMapStore } from '../../features/map/state/useMapStore';
import { getScreen, nextButtonLabel } from '../../screens';
import { usePrefetchScreen } from '../../components/usePrefetchScreen';
import { useAnalysisStore, type Favorite } from '../../store/analysis';

export const FAV_KIND_TEXT = { complex: '아파트', officetel: '오피스텔', parcel: '필지' } as const;
export const S13_NEXT_EMPTY = '단지를 하나 이상 별표해 주세요';
/** P15 A-1 CLAUDE.md 다음 버튼 규칙 + 개수: "다음 · 즐겨찾기 정리 (n개)" */
export const s13NextLabel = (n: number) => `${nextButtonLabel(getScreen('S14'))} (${n}개)`;

/** 즐겨찾기 이름(단지명·오피스텔 이름·지번). 모르면 id */
export function favoriteName(f: Favorite, names: ReadonlyMap<string, string>, dongName: (bjd: string) => string | null): string {
  if (f.kind === 'parcel') {
    const d = dongName(f.bjd_code);
    return (d ? addressFromPnu(f.id, d).address?.replace(/^서울특별시 강남구 /, '') : null) ?? f.id;
  }
  return names.get(f.id) ?? f.id;
}

/** 즐겨찾기로 가기: 다른 동이면 확인 없이 그 동으로 바꾸고, 지도 연결(appLayer.bjd)이 바뀌면 고른다(C-3) */
export function goToFavorite(f: Favorite, points: readonly AppPoint[], setBjd: (bjd: string) => void): void {
  const pick = () => {
    if (f.kind === 'parcel') return void lookupParcelByPnu(f.id);
    const p = points.find((x) => x.complexId === f.id);
    const map = useMapStore.getState();
    map.select(p ? selectionFor(p) : { kind: 'cx', id: f.id });
    if (p) {
      const d = 0.0015;
      map.requestView({ type: 'bbox', bbox: [p.lon - d, p.lat - d, p.lon + d, p.lat + d] });
    }
  };
  if (useAppLayer.getState().bjd === f.bjd_code) return pick();
  const unsub = useAppLayer.subscribe((s) => {
    if (s.bjd !== f.bjd_code) return;
    unsub();
    // 동 강조·이동 범위가 바뀐 다음 고른다
    setTimeout(pick, 0);
  });
  setBjd(f.bjd_code);
}

export function FavoritesPanel({
  favorites,
  bjd,
  names,
  points,
  dongName,
  setBjd,
}: {
  favorites: readonly Favorite[];
  bjd: string;
  names: ReadonlyMap<string, string>;
  points: readonly AppPoint[];
  dongName: (bjd: string) => string | null;
  setBjd: (bjd: string) => void;
}) {
  const [scope, setScope] = useState<'dong' | 'all'>('dong');
  const list = [...favorites].sort((a, b) => a.order - b.order).filter((f) => scope === 'all' || f.bjd_code === bjd);
  return (
    <div className="space-y-3 text-xs" data-testid="favorites-panel">
      <div role="radiogroup" aria-label="즐겨찾기 범위" className="inline-flex rounded-full bg-white/70 p-0.5">
        {(
          [
            ['dong', '이 동만'],
            ['all', '전체'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={scope === k}
            data-testid={`fav-scope-${k}`}
            onClick={() => setScope(k)}
            className={`rounded-full px-3 py-1 ${scope === k ? 'bg-brand-indigo font-semibold text-white' : 'text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="text-ink-muted" data-testid="favorites-empty">
          {scope === 'dong' ? '이 동에 별표한 곳이 없어요' : '아직 별표한 단지가 없어요'}. 단지를 누르고 인스펙터 맨 위 별을 눌러 보세요
        </p>
      ) : (
        <ul className="space-y-1" data-testid="favorites-list">
          {list.map((f) => {
            const name = favoriteName(f, names, dongName);
            const other = f.bjd_code !== bjd;
            return (
              <li key={f.key} className="flex items-center gap-1 rounded-control bg-white/60 px-2 py-1.5" data-testid="favorite-row" data-key={f.key}>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  data-testid="favorite-go"
                  onClick={() => goToFavorite(f, points, setBjd)}
                >
                  <span className="block truncate font-semibold">{name}</span>
                  <span className="block text-ink-muted">
                    {FAV_KIND_TEXT[f.kind]} · {dongName(f.bjd_code) ?? f.bjd_code}
                    {f.area_band ? ` · ${anyBandLabel(f.area_band as never)}` : ''}
                    {other ? ' · 다른 동' : ''}
                  </span>
                </button>
                <FavoriteStar input={{ kind: f.kind, id: f.id, bjd_code: f.bjd_code }} name={name} size="sm" />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** 지도 아래 고지 줄 위 고정 바(D-1). 0개면 비활성 + 안내 */
export function S13NextBar() {
  const n = useAnalysisStore((s) => s.favorites.length);
  const navigate = useNavigate();
  const next = getScreen('S14');
  // P18 A: 바가 보이면 S14 묶음을 미리 받는다
  const { attach: prefetchRef, onMouseEnter: prefetchHover } = usePrefetchScreen<HTMLButtonElement>(n > 0 ? 'S14' : undefined);
  return (
    <div className="flex items-center justify-end gap-3 border-t border-border bg-white px-4 py-2" data-testid="s13-next-bar">
      {n === 0 && (
        <p className="text-xs text-ink-muted" data-testid="s13-next-hint">
          {S13_NEXT_EMPTY}
        </p>
      )}
      <button
        type="button"
        disabled={n === 0}
        data-testid="s13-next"
        ref={prefetchRef}
        onMouseEnter={prefetchHover}
        aria-label={`${s13NextLabel(n)}${n === 0 ? `: ${S13_NEXT_EMPTY}` : ''}`}
        onClick={() => navigate(next.path)}
        className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-border disabled:text-ink-muted"
      >
        {s13NextLabel(n)}
      </button>
    </div>
  );
}
