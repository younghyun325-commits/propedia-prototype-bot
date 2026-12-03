import type { ReactNode } from 'react';
import { TermNode } from '../TermText';

export interface LimitRow {
  key: string;
  label: ReactNode;
  value: ReactNode;
  /** 내 조건 행(강조 + "내 조건" 배지) */
  mine?: boolean;
  /** 실제로 적용된 행(강조 + "적용" 배지) */
  applied?: boolean;
}

/** LTV 표, 가격 구간 표, 한도 후보 3개 */
export default function LimitTable({
  rows,
  caption,
  testId,
}: {
  rows: readonly LimitRow[];
  caption: string;
  testId?: string;
}) {
  return (
    <table
      className="w-full overflow-hidden rounded-card text-sm ring-1 ring-border"
      data-testid={testId}
    >
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {rows.map((r) => {
          const hl = r.mine || r.applied;
          return (
            <tr
              key={r.key}
              className={`border-b border-border last:border-b-0 ${hl ? 'bg-primary-soft-gradient' : 'bg-white'}`}
              data-row={r.key}
              data-mine={r.mine || undefined}
              data-applied={r.applied || undefined}
            >
              <th
                scope="row"
                className={`px-5 py-3.5 text-left font-normal ${hl ? 'text-primary-ink' : 'text-ink-sub'}`}
              >
                <TermNode>{r.label}</TermNode>
              </th>
              <td className="px-5 py-3.5 text-right">
                <span className="inline-flex items-center gap-3">
                  {r.mine && <span className="text-sm text-primary-ink">내 조건</span>}
                  {r.applied && <span className="text-sm text-primary-ink">적용</span>}
                  <span className={`font-medium ${hl ? 'text-primary-ink' : 'text-ink'}`}>
                    {r.value}
                  </span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
