/**
 * P28 상단바 '글자 크기'(요청 1): 보통 1 · 크게 1.125 · 아주 크게 1.25. 설정은 src/store/uiPrefs.ts(localStorage propedia-ui).
 * 버튼 글자는 '가'를 세 크기로, 이름은 aria-label·title로 알린다(900px 상단바에 자리가 좁다).
 */
import { FONT_SCALES, useUiPrefs } from '../store/uiPrefs';

const GLYPH_CLASS = ['text-xs', 'text-sm', 'text-base'] as const;

export default function FontScaleControl() {
  const scale = useUiPrefs((s) => s.fontScale);
  const setScale = useUiPrefs((s) => s.setFontScale);
  return (
    <div role="group" aria-label="글자 크기" className="mr-2 flex shrink-0 items-center rounded-control border border-border" data-testid="font-scale">
      {FONT_SCALES.map((f, i) => (
        <button
          key={f.value}
          type="button"
          aria-pressed={scale === f.value}
          aria-label={`글자 크기 ${f.label}`}
          title={`글자 크기 ${f.label}`}
          data-scale={f.value}
          onClick={() => setScale(f.value)}
          className={`flex h-8 w-8 items-center justify-center whitespace-nowrap font-semibold leading-none ${GLYPH_CLASS[i]} ${
            scale === f.value ? 'bg-primary-soft text-primary-ink' : 'text-ink-muted hover:bg-surface'
          } ${i === 0 ? 'rounded-l-control' : ''} ${i === FONT_SCALES.length - 1 ? 'rounded-r-control' : 'border-r border-border'}`}
        >
          가
        </button>
      ))}
    </div>
  );
}
