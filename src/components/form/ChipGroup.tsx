import { IconCheck } from '../Icons';
import { useRadioKeys } from './useRadioKeys';
import { toggleMulti } from './utils';
import { disabledBox, focusRing, idleBox, readyBadge, selectedBox } from './styles';

export interface ChipItem<V extends string> {
  value: V;
  label: string;
  disabled?: boolean;
  /** 칩 옆 작은 표시(예: "판정 준비 중") */
  note?: string;
  /** multi에서 이 값을 고르면 나머지를 해제한다('아직 모르겠어요') */
  exclusive?: boolean;
}

interface Common<V extends string> {
  label: string;
  labelledBy?: string;
  options: readonly ChipItem<V>[];
  columns?: 2 | 3 | 4 | 5;
  testId?: string;
}

type Props<V extends string> =
  | (Common<V> & { mode: 'single'; value: V | undefined; onChange: (v: V) => void })
  | (Common<V> & { mode: 'multi'; value: readonly V[]; onChange: (v: V[]) => void });

const COLS = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 min-[1400px]:grid-cols-3',
  4: 'grid-cols-2 min-[1400px]:grid-cols-4',
  5: 'grid-cols-3 min-[1400px]:grid-cols-5',
};

/** 칩 묶음. single = radiogroup, multi = 체크박스 묶음 */
export default function ChipGroup<V extends string>(props: Props<V>) {
  const { label, labelledBy, options, columns = 4, testId } = props;
  const single = props.mode === 'single';
  const keys = useRadioKeys(
    options,
    single ? props.value : undefined,
    single ? props.onChange : () => undefined,
  );
  const isOn = (v: V) => (props.mode === 'single' ? props.value === v : props.value.includes(v));

  return (
    <div
      role={single ? 'radiogroup' : 'group'}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={`grid gap-2.5 ${COLS[columns]}`}
      data-testid={testId}
    >
      {options.map((o, i) => {
        const on = isOn(o.value);
        const click = () => {
          if (o.disabled) return;
          if (props.mode === 'single') props.onChange(o.value);
          else props.onChange(toggleMulti(options, props.value, o.value));
        };
        return (
          <button
            key={o.value}
            type="button"
            role={single ? 'radio' : 'checkbox'}
            aria-checked={on}
            aria-disabled={o.disabled || undefined}
            disabled={o.disabled}
            onClick={click}
            className={`flex min-h-[48px] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-control border px-3 py-2 text-[15px] transition-colors ${focusRing} ${
              o.disabled
                ? disabledBox
                : on
                  ? `${selectedBox} font-medium text-primary-ink`
                  : `${idleBox} text-ink`
            }`}
            {...(single ? keys(i) : {})}
          >
            {on && <IconCheck width={15} height={15} strokeWidth={2.4} />}
            <span>{o.label}</span>
            {o.note && <span className={readyBadge}>{o.note}</span>}
          </button>
        );
      })}
    </div>
  );
}
