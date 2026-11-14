import StepHeader from '../../components/StepHeader';
import { getScreen, type ScreenId } from '../../screens';

/** P0 단계의 빈 화면. 화면 정의(screens.ts)에서 제목·설명을 읽는다. */
export default function ScreenPlaceholder({ id }: { id: ScreenId }) {
  const s = getScreen(id);
  return (
    <div className="max-w-[1220px]">
      <StepHeader step={s.step} badge={s.badge} title={s.title} description={s.description} />
      <section className="flex min-h-[320px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface text-center">
        <p className="text-base font-medium text-ink-sub">이 화면은 P4에서 만듭니다</p>
        <p className="mt-1 text-sm text-ink-muted">
          {s.id} · {s.navLabel}
        </p>
      </section>
    </div>
  );
}
