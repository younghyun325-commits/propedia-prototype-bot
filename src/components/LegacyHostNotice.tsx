/**
 * P63-2b 결정 A 옛 주소 안내 한 줄(lib/hostMeta). 알려진 옛 주소에서만 보이고, 닫기·자동 이동은 없다.
 */
import { useLocation } from 'react-router-dom';
import { LEGACY_NOTICE_LINK, LEGACY_NOTICE_TEXT, isLegacyHost, newAddressHref } from '../lib/hostMeta';

export default function LegacyHostNotice({ hostname = typeof window === 'undefined' ? '' : window.location.hostname }: { hostname?: string }) {
  const loc = useLocation();
  if (!isLegacyHost(hostname)) return null;
  return (
    <div role="status" className="flex items-center gap-3 border-b border-amber-200 bg-warn-bg px-4 py-2 text-sm text-warn-text" data-testid="legacy-host-notice">
      <span className="min-w-0 flex-1">{LEGACY_NOTICE_TEXT}</span>
      <a className="shrink-0 whitespace-nowrap font-medium underline" href={newAddressHref(loc)} data-testid="legacy-host-link">
        {LEGACY_NOTICE_LINK}
      </a>
    </div>
  );
}
