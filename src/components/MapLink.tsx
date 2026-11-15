/**
 * P11 B-4 "지도에서 보기" 링크. 지번 주소 1개만 넘긴다(dashboardUrl). 새 탭, opener·referrer를 넘기지 않는다.
 * 주소를 만들 수 없으면 비활성 버튼과 사유 툴팁.
 */
import { dashboardUrl } from '../config/dashboard';
import { ADDRESS_FAIL_TEXT, type Place } from '../engine/placeAddress';
import { IconMap } from './Icons';

export const MAP_LINK_LABEL = '지도에서 보기';

export default function MapLink({
  place,
  label = MAP_LINK_LABEL,
  size = 'sm',
}: {
  place: Place;
  label?: string;
  size?: 'sm' | 'md';
}) {
  const cls =
    size === 'md'
      ? 'inline-flex items-center gap-2 rounded-control border px-3 py-2 text-sm'
      : 'inline-flex items-center gap-1 rounded-control border px-2 py-1 text-xs';
  if (place.address === null) {
    const why = ADDRESS_FAIL_TEXT[place.reason];
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        title={why}
        aria-label={`${label} · ${why}`}
        className={`${cls} cursor-not-allowed border-border bg-white text-ink-muted`}
        data-testid="map-link-disabled"
      >
        <IconMap width={14} height={14} /> {label}
      </button>
    );
  }
  return (
    <a
      href={dashboardUrl({ address: place.address })}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      title={`새 탭에서 열려요 · 넘기는 정보: ${place.address}`}
      className={`${cls} border-primary/40 bg-white text-primary-ink hover:bg-primary-soft`}
      data-testid="map-link"
    >
      <IconMap width={14} height={14} /> {label}
    </a>
  );
}
