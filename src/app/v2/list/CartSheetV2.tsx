/**
 * DS6-2 담기 시트 — 아래 "담은 단지 n/5 · 확인 요청하기" 알약을 누르면 열린다(지연 묶음, D424 — 모바일 아래 시트 · 데스크톱 오른쪽 아래 카드, 같은 부품).
 * 담기 상태·저장·최대 5곳 규칙은 domain/checkCart 그대로(이 시트는 화면만). 빼면 3초 되돌리기. "확인 요청하기"는 지금 있는 요청 화면(`/check/new`)으로.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Purpose } from '../../../domain/purpose';
import { mcpUrl } from '../../../lib/mcpUrl';
import { askCompareText } from './askAiLink';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plain } from '../../../copy/plain';
import { CHECK_CART_MAX, type CheckCartItem } from '../../../domain/checkCart';
import type { ExcludedItem, ListupItem } from '../../../engine/listup/types';
import Button from '../../../ui/Button';
import StatusBadge from '../../../ui/StatusBadge';
import type { MasterRow } from '../../../data/complexMaster';
import { rowPyeongText } from './rowPyeong';
import './listDetail.css';

export interface CartSheetV2Props {
  cart: readonly CheckCartItem[];
  items: readonly ListupItem[];
  excluded: readonly ExcludedItem[];
  desktop: boolean;
  /** 방금 뺀 단지(되돌리기 알림) */
  removed: CheckCartItem | null;
  onRemove: (cxId: string) => void;
  onUndo: () => void;
  onDetail: (urlId: string) => void;
  onClose: () => void;
  /** DS10 S10(D539) AI 비교 글: 목적·조건 이름(돈 제외) */
  purpose?: Purpose;
  askConds?: readonly string[];
  /** DS12-C C0-1(D596) 평수(n/m 아래) — 단지 마스터 줄 */
  rows?: ReadonlyMap<string, MasterRow>;
}

/** DS10 S10(D539) 담은 단지 2곳 이상 → 내 AI에게 비교로 묻는 글 복사(compare_complexes, 돈 값 없음) — 상세 "내 AI에게 물어보기"와 같은 모양 */
function AskCompare({ cart, purpose, conds }: { cart: readonly CheckCartItem[]; purpose?: Purpose; conds?: readonly string[] }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const text = askCompareText({ items: cart.map((c) => ({ name: c.name, cxId: c.cx_id })), mcp: mcpUrl(), purpose, conds });
  const copy = () => {
    const w = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!w) return setState('failed');
    w.writeText(text).then(
      () => setState('copied'),
      () => setState('failed'),
    );
  };
  return (
    <div className="v2c-ai" data-testid="v2c-ai">
      <button type="button" className="v2c-ai__link" onClick={copy} data-copy-role="text-link" data-testid="v2c-ai-link">
        {D.cart.aiCompare}
      </button>
      {state !== 'idle' && (
        <p className="v2d-note" data-copy="card-line" role="status" data-testid="v2c-ai-status">
          {state === 'copied' ? D.ai.copied : D.ai.failed}
        </p>
      )}
      {state === 'failed' && <textarea className="v2c-ai__text" readOnly value={text} aria-label={D.cart.aiCompare} rows={4} data-testid="v2c-ai-text" />}
    </div>
  );
}

const typeName = (t: string | undefined) => (t === 'officetel' ? plain.profile.types.officetel : plain.profile.types.apartment);

export default function CartSheetV2({ cart, items, excluded, desktop, removed, onRemove, onUndo, onDetail, onClose, purpose, askConds, rows }: CartSheetV2Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  // Esc = 닫기, Tab은 시트 안에서만 돈다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !boxRef.current) return;
      const f = [...boxRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
      if (!f.length) return;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <>
      <div className="v2c-scrim" onClick={onClose} aria-hidden="true" data-testid="v2c-scrim" />
      <div ref={boxRef} className={`v2c ${desktop ? 'v2c--desk' : 'v2c--mob'}`} role="dialog" aria-modal="true" aria-label={D.cart.label} data-testid="v2-cart-sheet" data-count={cart.length}>
        <div className="v2c-head">
          <h2>{D.cart.title(cart.length)}</h2>
          <button ref={closeRef} type="button" className="v2c-x" aria-label={D.cart.close} onClick={onClose} data-testid="v2c-close">
            ✕
          </button>
        </div>
        {cart.length === 0 ? (
          <div className="v2c-empty" data-testid="v2c-empty">
            <p>{D.cart.empty}</p>
            <Button variant="glass" onClick={onClose} data-testid="v2c-pick">
              {D.cart.pick}
            </Button>
          </div>
        ) : (
          <ul className="v2c-list" data-testid="v2c-list">
            {cart.map((c) => {
              const it = items.find((x) => x.cx_id === c.cx_id);
              const ex = it ? undefined : excluded.find((x) => x.cx_id === c.cx_id);
              const judged = it ? it.metCount + it.unmetCount + it.unknownCount : 0;
              return (
                <li key={c.cx_id} className="v2c-row" data-testid="v2c-row" data-cx={c.cx_id}>
                  <div className="v2c-row__main">
                    <p className="v2c-row__name" data-copy="card-line">
                      <span data-role="name">{c.name}</span>
                    </p>
                    <p className="v2c-row__sub" data-copy="card-line">
                      {typeName(it?.type ?? ex?.type)}
                    </p>
                    {!it && (
                      <p className="v2c-row__gone" data-copy="card-line" data-testid="v2c-gone">
                        {D.cart.gone}
                      </p>
                    )}
                  </div>
                  {/* DS12-C C0-1(D596) n/m 아래 평수(카드와 같은 자리·같은 함수) */}
                  <div className="v2c-row__side">
                    {it && judged > 0 && <StatusBadge kind={it.unmetCount === 0 ? 'ok' : 'unknown'}>{D.cart.match(it.metCount, judged)}</StatusBadge>}
                    {rows && (
                      <span className="v2pc__area" data-role="name" data-first-text="result" data-testid="v2c-area">
                        {rowPyeongText(rows.get(c.cx_id))}
                      </span>
                    )}
                  </div>
                  <div className="v2c-row__btns">
                    <Button variant="glass" size="sm" onClick={() => onDetail(c.url_id)} data-testid="v2c-detail">
                      {D.cart.detail}
                    </Button>
                    <Button variant="glass" size="sm" onClick={() => onRemove(c.cx_id)} data-testid="v2c-remove">
                      {D.cart.remove}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {removed && (
          <div className="v2c-toast" role="status" data-testid="v2c-undo-toast">
            <p data-copy="card-line">{D.cart.removed}</p>
            <button type="button" onClick={onUndo} data-testid="v2c-undo">
              {D.cart.undo}
            </button>
          </div>
        )}
        {cart.length > 0 && (
          <div className="v2c-foot">
            {cart.length >= CHECK_CART_MAX && (
              <p data-copy="card-line" data-testid="v2c-full">
                {D.cart.full}
              </p>
            )}
            <Link to="/check/new" className="pb-button pb-button--primary pb-button--md pb-button--full" data-pb="button" data-testid="v2c-request">
              {D.cart.request} →
            </Link>
            {cart.length >= 2 && <AskCompare cart={cart} purpose={purpose} conds={askConds} />}
          </div>
        )}
      </div>
    </>
  );
}
