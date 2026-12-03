/**
 * P53 2-2 목적 칩("내 목적: 원정 투자자 ✎", unset이면 "목적 정하기 ✎") — 내 조건 패널 맨 위(조건 칸들 앞).
 * 누르면 작은 팝오버(role="dialog")에 목적 카드 4개. 고르면 바로 적용(lib/purposeStore setPurposeWithPreselect)하고 닫는다.
 * 목적을 바꿨으면 3초 알림(PURPOSE_CHANGED_TOAST). 지도·목록·판정은 바뀌지 않는다(D171). 활용 방식을 미리 골랐으면 그 줄을 1.5초 강조
 * (움직임 줄이기면 강조 없음). Esc·바깥 누르기로 닫고 칩으로 포커스.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useAnalysisStore } from '../../store/analysis';
import { PURPOSE_LABEL, type Purpose } from '../../domain/purpose';
import { PURPOSE_CHIP_PREFIX, PURPOSE_COPY, purposeChipText } from '../../lib/purposeCopy';
import { applyPurposeChoice } from '../../lib/purposeStore';
import PurposeCards from './PurposeCards';

export default function PurposeChip({ testId = 'purpose-chip' }: { testId?: string }) {
  const purpose = useAnalysisStore((s) => s.purpose);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Purpose | null>(null);
  const chipRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const close = () => {
    setOpen(false);
    setTimeout(() => chipRef.current?.focus(), 0);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || chipRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div className="relative inline-block">
      <button
        ref={chipRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setSel(null);
          setOpen((o) => !o);
        }}
        className="whitespace-nowrap rounded-full border border-primary-border bg-white px-3 py-1 text-sm font-semibold text-primary-ink hover:bg-surface"
        data-testid={testId}
        data-purpose={purpose}
      >
        {purpose === 'unset' ? (
          purposeChipText('unset')
        ) : (
          <>
            {PURPOSE_CHIP_PREFIX} <span data-role="name">{PURPOSE_LABEL[purpose]}</span> ✎
          </>
        )}
      </button>
      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-labelledby={titleId}
          className="absolute left-0 top-full z-50 mt-1 w-[320px] max-w-[calc(100vw-2rem)] rounded-card border border-border bg-white p-3 shadow-lg"
          data-testid={`${testId}-popover`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <p id={titleId} className="text-sm font-semibold text-ink">
              {PURPOSE_COPY.popoverTitle}
            </p>
            <button type="button" aria-label={PURPOSE_COPY.close} className="rounded-control p-1 text-ink-muted hover:bg-surface" onClick={close} data-testid={`${testId}-close`}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <PurposeCards
            value={sel ?? purpose}
            autoFocus
            labelledBy={titleId}
            testId={`${testId}-cards`}
            // 방향키로 옮기는 동안은 표시만 옮기고(적용하지 않음), 누르기·스페이스·엔터로 적용하고 닫는다
            onChange={setSel}
            onCommit={(p) => {
              applyPurposeChoice(p, { toast: true });
              close();
            }}
          />
        </div>
      )}
    </div>
  );
}
