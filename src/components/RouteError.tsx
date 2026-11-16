/**
 * P20 C-5 라우트 단위 오류 경계(React Router errorElement). 화면을 그리다 예외가 나도 하얀 화면 대신 안내와 다시 시도를 보인다.
 * 입력값은 이 브라우저에 그대로 남아 있다.
 */
import { Link, useRouteError } from 'react-router-dom';

export const ROUTE_ERROR_TITLE = '화면을 그리지 못했어요';

export default function RouteError() {
  const err = useRouteError();
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center bg-surface px-6 text-center font-sans text-ink" data-testid="route-error">
      <h1 className="text-title">{ROUTE_ERROR_TITLE}</h1>
      <p className="mt-2 text-ink-sub">입력하신 내용은 이 브라우저에 그대로 있어요. 다시 시도해 주세요.</p>
      {msg && <p className="mt-1 text-xs text-ink-muted">({msg})</p>}
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          className="rounded-control bg-primary-gradient px-5 py-3 text-[15px] font-medium text-white"
          onClick={() => window.location.reload()}
        >
          다시 시도
        </button>
        <Link to="/analyze/conditions" className="rounded-control border border-border px-5 py-3 text-[15px]">
          처음으로
        </Link>
      </div>
    </div>
  );
}
