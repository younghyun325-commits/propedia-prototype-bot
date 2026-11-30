/** A01 D-4 `/pro`(기존 투자 지도) 위 얇은 띠: "기존 투자 지도예요. 새 집찾기는 [처음으로]" → `/`. `/pro` 밖(옛 흐름 검사 주소 등)에서는 그리지 않는다 */
import { Link, useLocation } from 'react-router-dom';
import { PRO_PREFIX } from '../config/home';
import { PRO_BANNER_LINK, PRO_BANNER_TEXT } from '../app/copy';

export default function ProBanner() {
  const { pathname } = useLocation();
  if (pathname !== PRO_PREFIX && !pathname.startsWith(`${PRO_PREFIX}/`)) return null;  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border bg-surface px-4 py-1 text-xs text-ink-sub" data-testid="pro-banner">
      <span className="min-w-0 truncate">{PRO_BANNER_TEXT}</span>
      <Link to="/" className="shrink-0 font-medium text-primary-ink underline" data-testid="pro-banner-home">
        {PRO_BANNER_LINK}
      </Link>
    </div>
  );
}
