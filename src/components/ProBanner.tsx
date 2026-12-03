/**
 * A01 D-4 `/pro`(기존 투자 지도) 위 얇은 띠. DS5-5 D(D509): "예전 화면이에요 · [새 지도에서 보기 →]" → `/list`.
 * 새 화면에는 `/pro`로 가는 링크가 없고(시험·check:dist), 주소로 직접 들어온 사람만 이 띠를 본다. `/pro` 밖(옛 흐름 검사 주소 등)에서는 그리지 않는다.
 * 문구는 이 파일 안 — 공용 문구 파일(src/app/copy.ts)은 첫 화면 묶음이라 `/pro` 전용 글을 두지 않는다(D509, 첫 화면 크기).
 */
import { Link, useLocation } from 'react-router-dom';
import { PRO_PREFIX } from '../config/home';

const PRO_BANNER_TEXT = '예전 화면이에요 ·';
const PRO_BANNER_LINK = '새 지도에서 보기 →';
const PRO_BANNER_TO = '/list';

export default function ProBanner() {
  const { pathname } = useLocation();
  if (pathname !== PRO_PREFIX && !pathname.startsWith(`${PRO_PREFIX}/`)) return null;
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border bg-surface px-4 py-1 text-xs text-ink-sub" data-testid="pro-banner">
      <span className="min-w-0 truncate">{PRO_BANNER_TEXT}</span>
      {/* 누름 칸 44px(위아래 안쪽 여백 12px) — 바깥 여백을 같은 만큼 빼서 띠 높이는 그대로 */}
      <Link to={PRO_BANNER_TO} className="-my-3 shrink-0 py-3 font-medium text-primary-ink underline" data-testid="pro-banner-home">
        {PRO_BANNER_LINK}
      </Link>
    </div>
  );
}
