/**
 * P31 C-4 조건 칩 편집 창(role="dialog"). 칩 아래에 뜨고, 포커스를 안에 가두고, Esc·바깥 누르기로 닫으면 칩으로 포커스가 돌아간다.
 * 고치면 바로 저장(via 'chip', '내가 입력' + 고정)하고 다시 계산은 300ms 뒤(useConditionCalc). 금액은 [적용]으로.
 * "이 값은 어디서 왔나요?"(출처 문장 + 근거), "자동값으로 되돌리기"(잠금을 풀고 자동값으로).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AREA_BANDS, AREA_BAND_LABEL, OFFICETEL_BANDS, OFFICETEL_BAND_LABEL } from '../../engine/areaBand';
import { PREFERENCES } from '../../config/preferences';
import { MOVE_IN_OPTIONS, prefKey, type PrefValue } from '../../engine/conditions/fields';
import {
  applyConditionChanges,
  confirmField,
  resetFieldToAuto,
} from '../../lib/conditionProfileStore';
import {
  ASSET_LABEL,
  USE_LABEL,
  sourceSentence,
  type ChipItem,
} from '../../lib/conditionChips';
import SourceBadge from '../dash/SourceBadge';
import { ASSET_RANGES, assetRangeLabel } from '../../lib/quickStart';
import { bandM2Text, popoverPos } from '../../lib/conditionChips';
import type { ConditionCalc } from '../../lib/useConditionCalc';
import { formatMan } from '../../lib/money';
import { MoneyInput } from '../form';
import TermText from '../TermText';
import TraceButton from '../TraceButton';
import { getScreen } from '../../screens';
import { USE_OPTIONS } from '../../config/options';
import { gangnamLoaders } from '../../data/loadGangnam';

const btn = (on: boolean) =>
  `inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-control border px-3 text-sm ${
    on ? 'border-primary-border bg-primary-soft-gradient font-semibold text-primary-ink' : 'border-border bg-white text-ink hover:border-ink-muted/40'
  }`;

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])';

export default function ConditionEditor({
  chip,
  calc,
  anchor,
  onClose,
}: {
  chip: ChipItem;
  calc: ConditionCalc;
  anchor: HTMLElement | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  // 칩 아래(자리가 모자라면 위)에 띄운다. 열 때 한 번 잰다
  const [pos] = useState(() => popoverPos(anchor));
  const titleId = `cond-editor-${chip.key.replace(/\W/g, '-')}`;

  // 칩을 열면 확인한 것으로(점선 → 실선)
  useEffect(() => {
    for (const k of chip.fields) confirmField(k);
    // 열 때 한 번
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 포커스 가두기 + Esc
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const first = el.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i === -1 || i === list.length - 1 ? 0 : i + 1;
      e.preventDefault();
      list[next]!.focus();
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 관심 동 목록(요약 패널 칩은 개수를 세지 않아 자료를 따로 받는다)
  const cx = gangnamLoaders.complexes.useData(chip.key === 'conditions.dongs' && calc.dongs.length === 0);
  const dongList = calc.dongs.length
    ? calc.dongs
    : [...new Map((cx.data?.complexes ?? []).map((c) => [c.bjd_code, c.dong_name])).entries()]
        .map(([bjd_code, dong_name]) => ({ bjd_code, dong_name }))
        .sort((a, b) => a.bjd_code.localeCompare(b.bjd_code));
  const p = calc.profile;
  const val = <T,>(k: string): T | null => (p.fields[k]?.value ?? null) as T | null;
  const set = (key: string, value: unknown) => applyConditionChanges([{ key, value, source: 'user_edited' }], 'chip');
  const canAuto =
    chip.key !== 'prefs' &&
    chip.fields.some((k) => {
      const s = p.fields[k]?.source;
      return s === 'user_edited' || s === 'user_stated' || s === 'llm_inferred';
    });

  let body: ReactNode = null;
  switch (chip.key) {
    case 'listing.use':
      body = (
        <div className="flex flex-col gap-2" role="group" aria-label="활용 방식">
          {USE_OPTIONS.map((o) => (
            <button key={o.value} type="button" aria-pressed={val<string>('listing.use') === o.value} className={btn(val<string>('listing.use') === o.value)} onClick={() => set('listing.use', o.value)}>
              {USE_LABEL[o.value]}
            </button>
          ))}
        </div>
      );
      break;
    case 'listing.assetTypes': {
      const cur = val<string[]>('listing.assetTypes') ?? ['apartment'];
      body = (
        <div className="flex flex-wrap gap-2" role="group" aria-label="집 종류">
          {(['apartment', 'officetel'] as const).map((t) => {
            const on = cur.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                className={btn(on)}
                disabled={on && cur.length === 1}
                onClick={() => set('listing.assetTypes', on ? cur.filter((x) => x !== t) : [...cur, t])}
              >
                {ASSET_LABEL[t]}
              </button>
            );
          })}
          <p className="w-full text-xs text-ink-muted">하나 이상 골라요.</p>
        </div>
      );
      break;
    }
    case 'band': {
      const types = val<string[]>('listing.assetTypes') ?? ['apartment'];
      const apt = val<string[]>('regions.band') ?? [];
      const offi = val<string[]>('regions.officetelBand') ?? [];
      body = (
        <div className="space-y-3">
          {types.includes('apartment') && (
            <div role="group" aria-label="아파트 평형대" className="flex flex-col gap-2">
              {AREA_BANDS.map((b, i) => {
                const on = apt.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={on}
                    className={btn(on)}
                    disabled={on && apt.length === 1}
                    onClick={() => set('regions.band', on ? apt.filter((x) => x !== b) : [...apt, b])}
                  >
                    {AREA_BAND_LABEL[b]} <span className="ml-2 text-xs font-normal text-ink-muted">{bandM2Text(i)}</span>
                  </button>
                );
              })}
            </div>
          )}
          {types.includes('officetel') && (
            <div role="group" aria-label="오피스텔 면적 구간" className="flex flex-col gap-2">
              {OFFICETEL_BANDS.map((b) => {
                const on = offi.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={on}
                    className={btn(on)}
                    disabled={on && offi.length === 1}
                    onClick={() => set('regions.officetelBand', on ? offi.filter((x) => x !== b) : [...offi, b])}
                  >
                    {OFFICETEL_BAND_LABEL[b]}
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-xs text-ink-muted">
            <TermText text="평형대는 전용면적 기준이에요. 여러 개를 고르면 모두 함께 세요." />
          </p>
        </div>
      );
      break;
    }
    case 'conditions.dongs': {
      const cur = val<string[]>('conditions.dongs') ?? [];
      body = (
        <div className="flex flex-wrap gap-2" role="group" aria-label="관심 동">
          <button type="button" aria-pressed={cur.length === 0} className={btn(cur.length === 0)} onClick={() => set('conditions.dongs', null)}>
            강남구 전체
          </button>
          {dongList.map((d) => {
            const on = cur.includes(d.bjd_code);
            return (
              <button
                key={d.bjd_code}
                type="button"
                aria-pressed={on}
                className={btn(on)}
                onClick={() => set('conditions.dongs', on ? cur.filter((x) => x !== d.bjd_code) : [...cur, d.bjd_code])}
              >
                {d.dong_name}
              </button>
            );
          })}
        </div>
      );
      break;
    }
    case 'prefs':
      body = (
        <ul className="space-y-2">
          {PREFERENCES.filter((it) => it.judgeable).map((it) => {
            const k = prefKey(it.id);
            const v = val<PrefValue>(k) ?? { selected: false, level: 'must' };
            return (
              <li key={it.id} className="flex flex-wrap items-center gap-2">
                <button type="button" aria-pressed={v.selected} className={btn(v.selected)} onClick={() => set(k, { selected: !v.selected, level: v.level })}>
                  {it.label}
                </button>
                {v.selected && (
                  <span role="group" aria-label={`${it.label} 중요도`} className="inline-flex gap-1">
                    <button type="button" aria-pressed={v.level === 'must'} className={btn(v.level === 'must')} onClick={() => set(k, { selected: true, level: 'must' })}>
                      꼭
                    </button>
                    <button type="button" aria-pressed={v.level === 'nice'} className={btn(v.level === 'nice')} onClick={() => set(k, { selected: true, level: 'nice' })}>
                      있으면 좋음
                    </button>
                  </span>
                )}
              </li>
            );
          })}
          <li className="text-xs text-ink-muted">조건에 맞는 단지 수에는 &lsquo;꼭&rsquo;만 들어가요.</li>
        </ul>
      );
      break;
    case 'funding.totalAssetsMan':
      body = <MoneyEditor fieldKey="funding.totalAssetsMan" initial={val<number>('funding.totalAssetsMan')} ranges onClose={onClose} />;
      break;
    case 'loan': {
      const choice = val<string>('funding.loanChoice');
      body = (
        <div className="flex flex-col gap-2" role="group" aria-label="대출">
          <button type="button" aria-pressed={choice === 'none'} className={btn(choice === 'none')} onClick={() => set('funding.loanChoice', 'none')}>
            대출 없이 보기
          </button>
          <button
            type="button"
            aria-pressed={choice === 'use'}
            className={btn(choice === 'use')}
            onClick={() => {
              set('funding.loanChoice', 'use');
              onClose();
              navigate(getScreen('S03').path);
            }}
          >
            대출도 넣기(소득·기존 대출 입력)
          </button>
          <p className="text-xs text-ink-muted">
            <TermText text="대출을 넣으려면 연소득과 기존 대출이 필요해요. 이 값은 이 브라우저에만 저장돼요." />
          </p>
        </div>
      );
      break;
    }
    case 'price.limit':
      body = (
        <div className="space-y-3">
          {calc.limitTrace && calc.limitTarget === 'max_purchase' && <TraceButton trace={calc.limitTrace} label="근거 보기" testId="condition-limit-trace" />}
          <MoneyEditor fieldKey="price.limit" initial={val<number>('price.limit')} onClose={onClose} />
          <p className="text-xs text-ink-muted">
            <TermText text="값을 넣으면 그 값으로 고정해요. 보유 자산이 바뀌어도 고정한 값은 바꾸지 않고 '바꿀까요?'로 알려 줘요." />
          </p>
        </div>
      );
      break;
    case 'conditions.moveIn': {
      const cur = val<string>('conditions.moveIn');
      body = (
        <div className="flex flex-wrap gap-2" role="group" aria-label="입주 시기">
          {MOVE_IN_OPTIONS.map((o) => (
            <button key={o.value} type="button" aria-pressed={cur === o.value} className={btn(cur === o.value)} onClick={() => set('conditions.moveIn', o.value)}>
              {o.label}
            </button>
          ))}
        </div>
      );
      break;
    }
  }

  const basis = chip.fields.map((k) => p.fields[k]?.basis).find(Boolean);
  // 칩 바(backdrop-blur·스크롤 상자) 안에서 잘리지 않게 body로 띄운다
  return createPortal(
    <>
      <div className="fixed inset-0 z-40" aria-hidden="true" onClick={onClose} data-testid="condition-editor-backdrop" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="condition-editor"
        className="fixed z-50 overflow-y-auto rounded-card border border-border bg-white p-4 text-left shadow-xl"
        style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxH }}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <h2 id={titleId} className="text-base font-semibold text-ink">
            <TermText text={chip.label} />
          </h2>
          {/* P39 A-4 출처·잠금은 칩과 같은 SourceBadge */}
          <SourceBadge source={chip.source} label={chip.sourceText} solid={!chip.dashed} locked={chip.locked} testId="condition-editor-source" />
          <button type="button" onClick={onClose} className="shrink-0 rounded-control px-2 py-1 text-sm text-ink-muted hover:bg-surface" data-testid="condition-editor-close">
            닫기
          </button>
        </div>
        <p className="mb-3 text-sm text-ink-sub">
          지금 값: <strong className="text-ink">{chip.value}</strong>
        </p>
        {body}
        <details className="mt-4 rounded-control bg-surface px-3 py-2 text-sm" data-testid="condition-source">
          <summary className="cursor-pointer font-medium text-ink">이 값은 어디서 왔나요?</summary>
          <p className="mt-2 text-ink-sub">{sourceSentence(chip)}</p>
          {basis && <p className="mt-1 text-ink-sub">{basis}</p>}
        </details>
        {canAuto && (
          <button
            type="button"
            className="mt-3 text-sm font-medium text-primary-ink underline-offset-2 hover:underline"
            data-testid="condition-reset-auto"
            onClick={() => {
              for (const k of chip.fields) resetFieldToAuto(k);
              onClose();
            }}
          >
            자동값으로 되돌리기
          </button>
        )}
      </div>
    </>,
    document.body,
  );
}

function MoneyEditor({
  fieldKey,
  initial,
  ranges,
  onClose,
}: {
  fieldKey: string;
  initial: number | null;
  ranges?: boolean;
  onClose: () => void;
}) {
  const [v, setV] = useState<number | null>(initial);
  return (
    <div className="space-y-3">
      {ranges && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="구간으로 고르기">
          {ASSET_RANGES.map((r) => (
            <button key={r.id} type="button" className={btn(false)} onClick={() => setV(r.lowMan)}>
              {assetRangeLabel(r)}
            </button>
          ))}
        </div>
      )}
      <MoneyInput id={`cond-money-${fieldKey}`} label="금액" value={v} onChange={setV} hint={v !== null ? formatMan(v) : undefined} />
      <button
        type="button"
        className="rounded-control bg-primary-gradient px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        disabled={v === null}
        data-testid="condition-money-apply"
        onClick={() => {
          applyConditionChanges([{ key: fieldKey, value: v, source: 'user_edited' }], 'chip');
          onClose();
        }}
      >
        적용
      </button>
    </div>
  );
}
