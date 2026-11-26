/**
 * P53 첫 방문 팝업 1단계(목적)를 지나가는 도움 함수. 첫 방문 자동 팝업은 목적 → 예산(→ 활용 방식) 순서라
 * P40·P41·P46 첫 방문 테스트는 예산 문항을 보기 전에 이 단계를 지난다(기본 '아직 안 정함' — 활용 방식을 바꾸지 않아 옛 문항 그대로).
 */
import { fireEvent, screen } from '@testing-library/react';
import type { Purpose } from '../../src/domain/purpose';

export async function passPurposeStep(p: Purpose = 'unset'): Promise<void> {
  await screen.findByTestId('purpose-step', {}, { timeout: 10_000 });
  fireEvent.click(screen.getByTestId(`purpose-card-${p}`));
  fireEvent.click(screen.getByTestId('purpose-next'));
  await screen.findByTestId('question-title', {}, { timeout: 10_000 });
}
