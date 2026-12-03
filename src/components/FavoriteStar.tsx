/**
 * P14 C-2 즐겨찾기 별 버튼(S13 인스펙터·S12 단지 행·Ctrl K 단지 요약 공용). 누르면 넣고/빼기(aria-pressed),
 * 버튼이라 키보드(Enter·Space)로 누를 수 있다. 30개가 차면 넣지 않고 "즐겨찾기는 30개까지예요".
 * 즐겨찾기는 이 브라우저에만 저장한다(URL·네트워크로 보내지 않음).
 */
import { useState } from 'react';
import { FAVORITES_FULL_MESSAGE, favoriteKey, type FavoriteInput } from '../store/favorites';
import { useAnalysisStore } from '../store/analysis';

export default function FavoriteStar({
  input,
  name,
  className = '',
  size = 'md',
}: {
  input: FavoriteInput;
  /** 읽어 주는 이름(단지명·지번) */
  name: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const key = favoriteKey(input.kind, input.id);
  const on = useAnalysisStore((s) => s.favorites.some((f) => f.key === key));
  const toggle = useAnalysisStore((s) => s.toggleFavorite);
  const [full, setFull] = useState(false);
  const px = size === 'sm' ? 'h-6 w-6 text-sm' : 'h-8 w-8 text-lg';
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        aria-pressed={on}
        aria-label={on ? `${name} 즐겨찾기에서 빼기` : `${name} 즐겨찾기에 넣기`}
        title={on ? '즐겨찾기에서 빼기' : '즐겨찾기에 넣기'}
        data-testid="favorite-star"
        onClick={(e) => {
          e.stopPropagation();
          const r = toggle(input);
          setFull(r === 'full');
        }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full leading-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${px} ${
          on ? 'text-amber-500' : 'text-ink-muted hover:text-amber-500'
        }`}
      >
        <span aria-hidden="true">{on ? '★' : '☆'}</span>
      </button>
      {full && (
        <span role="status" className="text-xs text-warn-text" data-testid="favorite-full">
          {FAVORITES_FULL_MESSAGE}
        </span>
      )}
    </span>
  );
}
