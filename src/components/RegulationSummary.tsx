/**
 * P30 규제 한 건의 짧은 표시(고시 탭·고시 피드·필지 패널·S12). 문구는 모두 regulationText(regulations.yaml)에서 온다.
 * 확인 전(verified false)이면 노란 "확인 전" 배지(data-regulation-mark), 기간이 지났으면 상태 문구.
 * data-regulation(규제 id)·data-testid="regulation-scope"는 tests/p30-regulation-consistency가 범위 문구를 대조하는 표식이다.
 * pressable: 누르는 요소(버튼) 안에 그릴 때 — 쉬운 설명(<Term>)을 넣지 않는다(버튼 안 버튼, P29 E).
 */
import type { Regulation } from '../data/regulations';
import { regulationText, type RegulationVariant } from '../lib/regulationText';
import TermText from './TermText';

export function RegulationBadge({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <span className="ml-1 rounded bg-warn-bg px-1 text-xs font-medium whitespace-nowrap text-warn-text" data-regulation-mark="unverified">
      {text}
    </span>
  );
}

export default function RegulationSummary({
  reg,
  variant = 'panel',
  today,
  pressable = false,
  className = '',
}: {
  reg: Regulation;
  variant?: Exclude<RegulationVariant, 'inspector'>;
  today: string;
  pressable?: boolean;
  className?: string;
}) {
  const t = regulationText(reg, variant, today);
  return (
    <div className={`text-xs ${className}`} data-regulation={reg.id} data-variant={variant} data-status={t.status} data-testid="regulation-summary">
      <p className="font-semibold" data-testid="regulation-title">
        {pressable ? t.title : <TermText text={t.title} />}
        <RegulationBadge text={t.badge} />
      </p>
      <p data-testid="regulation-scope">{t.scope}</p>
      {t.period && <p className="text-ink-muted" data-testid="regulation-period">기간 {t.period}</p>}
      {t.statusText && (
        <p className="font-medium text-warn-text" data-testid="regulation-status">
          {t.statusText}
        </p>
      )}
    </div>
  );
}
