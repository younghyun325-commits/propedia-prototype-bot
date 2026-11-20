import { useState, type ReactNode } from 'react';
import { TermNode } from '../TermText';
import {
  MONEY_INPUT_MAX_MAN,
  formatInputNumber,
  formatMan,
  formatManShort,
  parseMoneyInput,
} from '../../lib/money';
import { focusRing } from './styles';

interface Props {
  id: string;
  label: ReactNode;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  optional?: boolean;
  /** 입력 아래 안내(사람이 읽는 값 뒤에 붙는다) */
  hint?: ReactNode;
  placeholder?: string;
  /** 사람이 읽는 값("= 9천만 원")을 숨김 */
  hideHuman?: boolean;
}

/** 금액 입력(만 원). 숫자만, 천 단위 쉼표, 붙여넣기 시 쉼표 제거, 빈 값(null)과 0을 구분한다. */
export default function MoneyInput({
  id,
  label,
  value,
  onChange,
  optional,
  hint,
  placeholder = '0',
  hideHuman,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const text = value === undefined || value === null ? '' : formatInputNumber(value);
  const human =
    value === undefined || value === null || hideHuman ? null : `= ${formatManShort(value)}`;
  const descId = `${id}-desc`;

  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-center gap-2 text-sm font-medium text-ink">
        {/* P29 E: 이름표 글의 사전 용어는 쉬운 설명. 입력 칸 이름은 aria-label로 글만(? 버튼 이름이 섞이지 않게) */}
        <span>
          <TermNode inline>{label}</TermNode>
        </span>
        {optional && (
          <span className="rounded bg-surface px-1.5 py-0.5 text-xs font-normal text-ink-muted ring-1 ring-border">
            선택
          </span>
        )}
      </label>
      <div
        className={`flex h-14 items-center rounded-card border bg-white px-5 transition-colors focus-within:border-primary-border focus-within:ring-1 focus-within:ring-primary-border ${
          error ? 'border-warn-dot' : 'border-border'
        }`}
      >
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          aria-describedby={descId}
          aria-label={typeof label === 'string' ? label : undefined}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            const n = parseMoneyInput(e.target.value);
            if (n !== null && n > MONEY_INPUT_MAX_MAN) {
              setError(`${formatMan(MONEY_INPUT_MAX_MAN)}까지 넣을 수 있어요`);
              return;
            }
            setError(null);
            onChange(n);
          }}
          className={`min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-muted/60 ${focusRing} focus-visible:ring-0 focus-visible:ring-offset-0`}
        />
        <span className="ml-3 shrink-0 text-sm text-ink-muted" aria-hidden>
          만 원
        </span>
      </div>
      <p id={descId} className="mt-1.5 min-h-[20px] text-sm text-ink-muted">
        {error ? (
          <span className="text-warn-text" role="alert">
            {error}
          </span>
        ) : (
          <>
            <span className="sr-only">단위 만 원. </span>
            {human && <span data-testid={`${id}-human`}>{human}</span>}
            {human && hint ? ' · ' : ''}
            {hint}
          </>
        )}
      </p>
    </div>
  );
}
