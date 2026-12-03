/** P39 A-3 설정 안에서는 설명 문단을 "어떻게 계산했나요?" 접힌 섹션으로 옮기고(portal), 그 밖에서는 제자리에 그린다 */
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useHowCalcTarget } from '../lib/settingsEmbed';

export default function HowCalcSlot({ children }: { children: ReactNode }) {
  const target = useHowCalcTarget();
  if (!target) return <>{children}</>;
  return createPortal(<div data-embed-note="1">{children}</div>, target);
}
