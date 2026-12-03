/** P34 건물 나이 점(색 + 단계 숫자, 색만으로 구분하지 않음). 색은 config/colors.ts ageStatus(lib/ageView ageStyle) */
import type { AgeClass } from '../../engine/age';
import { ageStyle } from '../../lib/ageView';

export default function AgeDot({ cls, size = 20 }: { cls: AgeClass; size?: number }) {
  const s = ageStyle(cls);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full text-xs font-bold leading-none ring-1 ring-ink/40"
      style={{ width: size, height: size, background: s.fill, color: s.ink }}
      data-testid="age-dot"
      data-age={cls}
    >
      {s.icon}
    </span>
  );
}
