import { useState, type ReactNode } from 'react';
import { useRadioKeys } from '../../components/form/useRadioKeys';
import { focusRing, idleBox, selectedBox } from '../../components/form/styles';
import { IconChevronDown, IconSliders } from '../../components/Icons';
import { PRODUCT_SORT_LABEL } from '../../engine/products';
import type { Product } from '../../data/types';
import { BankAvatar } from './parts';

const INITIAL_VISIBLE = 3;

interface Props<P extends Product> {
  label: string;
  products: readonly P[];
  selectedId: string | null | undefined;
  onSelect: (p: P) => void;
  /** 상품마다 아래 두 칸(금리 범위·한도) 등 */
  renderBody: (p: P, selected: boolean) => ReactNode;
  renderTags: (p: P) => string[];
  /** 상품명 아래 보조 문구 */
  renderSub?: (p: P) => string;
  testId?: string;
}

/** 금리 낮은 순 상품 카드 목록(단일 선택). 처음엔 3개, "n개 더 보기"로 펼친다. 가입·신청 버튼은 없다. */
export default function ProductList<P extends Product>({
  label,
  products,
  selectedId,
  onSelect,
  renderBody,
  renderTags,
  renderSub,
  testId,
}: Props<P>) {
  const [expanded, setExpanded] = useState(false);
  const selIdx = products.findIndex((p) => p.product_id === selectedId);
  // 고른 상품이 접힌 쪽에 있으면 거기까지 보여 준다
  const visibleCount = expanded ? products.length : Math.max(INITIAL_VISIBLE, selIdx + 1);
  const visible = products.slice(0, visibleCount);
  const items = visible.map((p) => ({ value: p.product_id }));
  const keys = useRadioKeys(items, selectedId ?? undefined, (id) => {
    const p = visible.find((x) => x.product_id === id);
    if (p) onSelect(p);
  });
  const rest = products.length - visibleCount;

  return (
    <div data-testid={testId}>
      <p className="mb-3 flex items-center gap-1.5 text-sm text-ink-muted" data-testid="sort-label">
        <IconSliders width={16} height={16} />
        {PRODUCT_SORT_LABEL} · {products.length}개
      </p>
      {products.length === 0 ? (
        <p className="rounded-card bg-surface px-5 py-4 text-sm text-ink-muted">
          조건에 맞는 공시 상품이 없어요.
        </p>
      ) : (
        <div role="radiogroup" aria-label={label} className="space-y-3">
          {visible.map((p, i) => {
            const on = p.product_id === selectedId;
            return (
              <button
                key={p.product_id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onSelect(p)}
                className={`block w-full rounded-card border px-5 py-4 text-left transition-colors ${focusRing} ${
                  on ? selectedBox : idleBox
                }`}
                data-product={p.product_id}
                {...keys(i)}
              >
                <span className="flex items-start gap-3">
                  <BankAvatar bank={p.bank} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-ink">{p.bank}</span>
                    <span className="block truncate text-sm text-ink-muted">
                      {p.name}
                      {renderSub ? ` · ${renderSub(p)}` : ''}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      on ? 'border-primary bg-primary-gradient' : 'border-ink-muted/40 bg-white'
                    }`}
                  >
                    {on && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                </span>
                <span className="mt-3 flex flex-wrap gap-1.5">
                  {renderTags(p).map((t) => (
                    <span
                      key={t}
                      className="rounded bg-surface px-2 py-0.5 text-xs text-ink-sub ring-1 ring-border"
                    >
                      {t}
                    </span>
                  ))}
                </span>
                <span className="mt-3 grid grid-cols-2 gap-4">{renderBody(p, on)}</span>
              </button>
            );
          })}
        </div>
      )}
      {rest > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={`mx-auto mt-4 flex items-center gap-1 rounded-control px-3 py-2 text-sm text-ink-sub hover:bg-surface ${focusRing}`}
          data-testid="more-products"
        >
          {rest}개 더 보기 <IconChevronDown width={16} height={16} />
        </button>
      )}
    </div>
  );
}

export function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <span className="block">
      <span className="block text-sm text-ink-muted">{label}</span>
      <span
        className={`mt-0.5 block text-lg ${strong ? 'font-semibold text-primary-ink' : 'font-medium text-ink'}`}
      >
        {value}
      </span>
    </span>
  );
}
