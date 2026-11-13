import { Link } from 'react-router-dom';
import { MAP_DASHBOARD_URL, getScreen, type ScreenDef } from '../screens';
import { isNextBlocked, nextScreen, prevScreen } from '../engine/flow';
import { useFlowState } from '../store/analysis';
import Disclaimer from './Disclaimer';
import { IconArrowRight, IconCalc } from './Icons';

const primaryBtn =
  'flex h-12 flex-1 items-center justify-center gap-2 rounded-control bg-primary-gradient px-4 text-[15px] font-medium text-white shadow-sm hover:opacity-95';
/** 대출 여부 선택 전 S02의 "다음" 툴팁 */
export const NEXT_BLOCKED_HINT = '대출을 함께 볼지 먼저 골라 주세요';

const secondaryBtn =
  'flex h-12 items-center justify-center rounded-control border border-border bg-white px-5 text-[15px] text-ink hover:bg-surface';

export default function SummaryPanel({ screen }: { screen: ScreenDef }) {
  const flow = useFlowState();
  const prevId = prevScreen(flow, screen.id);
  const nextId = nextScreen(flow, screen.id);
  const prev = prevId ? getScreen(prevId) : undefined;
  const next = nextId ? getScreen(nextId) : undefined;
  const blocked = isNextBlocked(flow, screen.id);

  return (
    <aside
      className="flex w-summary shrink-0 flex-col overflow-y-auto border-l border-border bg-white px-6 py-8"
      aria-label={screen.summaryTitle}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink">{screen.summaryTitle}</h2>
        <span className="rounded bg-warn-bg px-2 py-0.5 text-xs font-medium text-warn-text">
          예시 값
        </span>
      </div>

      <ul className="mt-5 border-b border-border pb-6" aria-label="요약 항목">
        <li className="text-sm text-ink-muted">아직 입력한 값이 없어요.</li>
      </ul>

      <div className="mt-auto pt-8">
        <div className="flex gap-2 rounded-card border border-border bg-surface px-4 py-3 text-xs leading-5 text-ink-sub">
          <IconCalc width={16} height={16} className="mt-0.5 shrink-0 text-primary" />
          <p>계산식과 가정, 출처는 화면에 그대로 보여 줘요.</p>
        </div>

        <div className="mt-6 flex gap-2">
          {prev && (
            <Link to={prev.path} className={secondaryBtn}>
              이전
            </Link>
          )}
          {blocked ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={NEXT_BLOCKED_HINT}
              aria-label={`다음 · ${NEXT_BLOCKED_HINT}`}
              className={`${primaryBtn} cursor-not-allowed opacity-40 hover:opacity-40`}
              data-testid="next-link"
            >
              다음
              <IconArrowRight width={16} height={16} />
            </button>
          ) : next ? (
            <Link to={next.path} className={primaryBtn} data-testid="next-link">
              다음 · {next.crumb}
              <IconArrowRight width={16} height={16} />
            </Link>
          ) : (
            <a
              href={MAP_DASHBOARD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={primaryBtn}
              data-testid="next-link"
            >
              지도 대시보드에서 보기
              <IconArrowRight width={16} height={16} />
            </a>
          )}
        </div>

        <Disclaimer className="mt-4" />
      </div>
    </aside>
  );
}
