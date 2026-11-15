/**
 * P11 C-3 데이터 파일(/data/...json)을 못 읽었을 때 공통 오류 화면. "다시 시도"는 캐시를 비우고 새로 불러온다.
 */
import { resetAllDataCaches } from '../data/resetData';

export const DATA_ERROR_TEXT = '데이터를 불러오지 못했어요. 새로고침해 주세요';
export const RETRY_LABEL = '다시 시도';

export default function DataError({
  detail,
  onRetry,
}: {
  /** 개발 확인용 원인(작게) */
  detail?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-card border border-amber-200 bg-warn-bg px-5 py-4 text-sm text-warn-text"
      data-testid="data-error"
    >
      <p className="font-medium">{DATA_ERROR_TEXT}</p>
      {detail && <p className="mt-1 text-xs opacity-80">({detail})</p>}
      <button
        type="button"
        onClick={() => {
          resetAllDataCaches();
          if (onRetry) onRetry();
          else window.location.reload();
        }}
        className="mt-3 rounded-control border border-warn-text/40 bg-white px-3 py-1.5 text-sm font-medium text-warn-text"
        data-testid="data-retry"
      >
        {RETRY_LABEL}
      </button>
    </div>
  );
}
