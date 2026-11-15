/**
 * P14 S15~S17 자리(준비 중). 흐름 엔진 NOT_READY_SCREENS라 다음 버튼으로 들어오지 않는다.
 * 주소로 직접 들어오면 "준비 중"만 보여 준다.
 */
import StepHeader from '../../components/StepHeader';
import { getScreen, type ScreenId } from '../../screens';

function NotReady({ id }: { id: ScreenId }) {
  const s = getScreen(id);
  return (
    <div className="max-w-[1220px]">
      <StepHeader step={s.step} badge={s.badge} title={s.title} description={s.description} />
      <section
        className="flex min-h-[240px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface text-center"
        data-testid="not-ready"
      >
        <p className="text-base font-medium text-ink-sub">준비 중이에요</p>
        <p className="mt-1 text-sm text-ink-muted">
          {s.id} · {s.navLabel}
        </p>
      </section>
    </div>
  );
}

export const S15NotReadyPage = () => <NotReady id="S15" />;
export const S16NotReadyPage = () => <NotReady id="S16" />;
export const S17NotReadyPage = () => <NotReady id="S17" />;
