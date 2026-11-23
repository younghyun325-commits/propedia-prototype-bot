/**
 * P44 평형 정보 표본 입력(6단지, 실제 파일을 읽지 않음). tests/p44-area-engine·p44-area-build-idempotent가 같이 쓴다.
 */
import type { BuildAreasInput, KaptBasisIn } from '../../src/engine/areaInfo';

const PERIOD = { from: '2023-12', to: '2026-11' };
const S = (id: string | null, m2: number, d: string, cancelled = false) => ({ complex_id: id, area_m2: m2, contract_date: d, cancelled });
const R = (id: string | null, m2: number, d: string) => ({ complex_id: id, area_m2: m2, contract_date: d });
const K = (a: number, b: number, c: number, d: number, hh: number) => ({ kaptdaCnt: hh, kaptMparea60: a, kaptMparea85: b, kaptMparea135: c, kaptMparea136: d });

export const P44_SAMPLE: BuildAreasInput = {
  complexIds: ['kapt:A', 'kapt:B', 'aptseq:C', 'kapt:D', 'kapt:E', 'aptseq:F'],
  period: PERIOD,
  sales: [
    S('kapt:A', 84.993, '2024-03-02'),
    S('kapt:A', 84.99, '2026-09-10'),
    S('kapt:A', 59.9818, '2025-01-01'),
    S('kapt:A', 84.99, '2026-10-01', true), // 해제(건수만)
    S('kapt:A', 84.99, '2023-11-30'), // 기간 밖
    S('aptseq:C', 49.5, '2025-05-05'),
    S('other', 70, '2025-05-05'), // complexes.json 밖
    S(null, 70, '2025-05-05'),
  ],
  rents: [R('kapt:A', 84.99, '2026-10-20'), R('kapt:A', 114.6, '2025-04-01'), R('aptseq:C', 49.49, '2026-11-13'), R('kapt:B', 82.5, '2026-02-01')],
  kapt: new Map<string, KaptBasisIn>([
    ['kapt:A', K(104, 156, 148, 0, 408)],
    ['kapt:B', K(10, 20, 0, 0, 31)], // 합 30 ≠ 31
    ['kapt:D', K(0, 0, 0, 0, 0)], // 거래 없음 · 네 칸 모두 0
    ['kapt:E', { kaptdaCnt: 5, kaptMparea60: 5, kaptMparea85: null }], // 칸이 비면 세대 구성 없음
  ]),
  sources: [{ title: 'a', url: 'u', fetched_at: '2026-11-14' }],
  supply: { status: 'unavailable', reason: '대장 없음' },
  cancelledBefore: { sale: 693, rent: 0 },
};
