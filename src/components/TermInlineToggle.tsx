/**
 * P29 C-3 상단바 "쉬운 설명 항상 보기"(글자 크기 버튼 옆). 설정은 uiPrefs.termInline(기본 끔, localStorage propedia-ui).
 * 켜면 <Term inline> 자리(입력 카드 제목·요약 카드 이름)에서 한 줄 설명을 용어 밑에 작게 보여 준다.
 * 상단 바가 좁으면(@container 600px 미만) 글자를 숨기고 아이콘만 남긴다(이름은 aria-label).
 */
import { useUiPrefs } from '../store/uiPrefs';
import { TERM_INLINE_LABEL } from '../lib/termCopy';
import { IconHelp } from './Icons';

export default function TermInlineToggle() {
  const on = useUiPrefs((s) => s.termInline);
  const set = useUiPrefs((s) => s.setTermInline);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={TERM_INLINE_LABEL}
      title={TERM_INLINE_LABEL}
      data-testid="term-inline-toggle"
      onClick={() => set(!on)}
      className={`mr-2 flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-control border border-border px-1.5 ${
        on ? 'bg-primary-soft text-primary-ink' : 'text-ink-muted hover:bg-surface'
      }`}
    >
      <IconHelp width={16} height={16} />
      <span className="hidden @[600px]:inline" aria-hidden="true">
        쉬운 설명
      </span>
    </button>
  );
}
