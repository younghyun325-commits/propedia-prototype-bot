/**
 * P13 "지도에서 보기": 이 앱의 S13 동네 지도로 이동한다(외부 링크 없음). URL에는 bjd·sel만(s13Url).
 */
import { Link } from 'react-router-dom';
import { MAP_LINK_LABEL, s13Url } from '../lib/s13Model';
import { useAnalysisStore } from '../store/analysis';
import { IconMap } from './Icons';

export default function MapLink({
  bjd,
  complexId,
  label = MAP_LINK_LABEL,
  size = 'sm',
  onNavigate,
}: {
  bjd: string;
  complexId?: string;
  label?: string;
  size?: 'sm' | 'md';
  onNavigate?: () => void;
}) {
  const set = useAnalysisStore((s) => s.setSection);
  const cls =
    size === 'md'
      ? 'inline-flex items-center gap-2 rounded-control border px-3 py-2 text-sm'
      : 'inline-flex items-center gap-1 rounded-control border px-2 py-1 text-xs';
  return (
    <Link
      to={s13Url({ bjd, complexId })}
      onClick={() => {
        set('map', { bjd });
        onNavigate?.();
      }}
      className={`${cls} border-primary/40 bg-white text-primary-ink hover:bg-primary-soft`}
      data-testid="map-link"
    >
      <IconMap width={14} height={14} /> {label}
    </Link>
  );
}
