/**
 * P19 A-3 학원 수 구성 보기(S13 카드·S16 참고 정보). 접으면 "학원·교습소 n곳", 펼치면 1km 안 분야별 건수(독서실·직업기술 포함).
 * "독서실·직업기술 제외" 스위치는 store preferences.academyExclude(기본 꺼짐 = P17·P18 숫자). 켜면 학원 조건 판정과 지도 단지 색(P32 신호등)에 반영된다.
 * 숫자는 complex-education.json 값을 그대로 더하고 빼기만 한다(새 계산 없음).
 */
import type { ComplexEducation } from '../data/education';
import { ACADEMY_EXCLUDABLE_FIELDS } from '../engine/education';
import { ACADEMY_EXCLUDE_LABEL, academyFoldText } from '../lib/educationView';
import { useAnalysisStore } from '../store/analysis';

export function AcademyExcludeSwitch({ testId = 'academy-exclude' }: { testId?: string }) {
  const on = useAnalysisStore((s) => s.preferences.academyExclude === true);
  const setSection = useAnalysisStore((s) => s.setSection);
  return (
    <label className="inline-flex items-center gap-1.5 text-xs">
      <input
        type="checkbox"
        role="switch"
        aria-checked={on}
        checked={on}
        onChange={(e) => setSection('preferences', { academyExclude: e.target.checked })}
        data-testid={testId}
      />
      {ACADEMY_EXCLUDE_LABEL}
    </label>
  );
}

export default function AcademyBreakdown({ e, testId = 'academy-breakdown' }: { e: ComplexEducation; testId?: string }) {
  const exclude = useAnalysisStore((s) => s.preferences.academyExclude === true);
  const fields = e.academies.r1000_fields;
  if (e.academies.basis === 'dong_count' || !fields) return null;
  const rows = Object.entries(fields).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return (
    <div className="mt-0.5 text-xs" data-testid={testId}>
      <details>
        <summary className="cursor-pointer text-ink-sub" data-testid={`${testId}-summary`}>
          {academyFoldText(e, exclude)} · 1km 구성 보기
        </summary>
        <ul className="mt-1 grid grid-cols-2 gap-x-3 pl-3" data-testid={`${testId}-fields`}>
          {rows.map(([k, n]) => (
            <li key={k} data-field={k} className={exclude && (ACADEMY_EXCLUDABLE_FIELDS as readonly string[]).includes(k) ? 'text-ink-muted line-through' : ''}>
              {k} {n.toLocaleString('ko-KR')}곳
            </li>
          ))}
        </ul>
      </details>
      <AcademyExcludeSwitch testId={`${testId}-switch`} />
    </div>
  );
}
