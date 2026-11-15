/**
 * P17 B-3 S01 선호 조건 — 교육 항목과 기준 칩. 고른 항목·기준은 store preferences.education({key, threshold}[])에 저장한다.
 * 기본값은 화면 기본값(바꿀 수 있음). 거리는 단지 위치에서의 직선거리(걸어서 재는 거리가 아님).
 * '학군 좋은'·'명문' 같은 말을 쓰지 않는다(숫자와 이름만).
 */
import ChipGroup from '../../components/form/ChipGroup';
import {
  DEFAULT_EDU_NOTE,
  EDU_ITEMS,
  STRAIGHT_LINE_NOTE,
  ZONE_REF_NOTE,
  normalizeEduPrefs,
  thresholdLabel,
  type EduItemDef,
  type EduKey,
  type EduPref,
} from '../../config/education';
import { gangnamLoaders } from '../../data/loadGangnam';
import type { ComplexEducationFile } from '../../data/education';
import { useAnalysisStore } from '../../store/analysis';

/** 칩 아래 판정 문장 */
export function eduRuleText(def: EduItemDef, t: number, file: ComplexEducationFile | null): string {
  const m = `${t.toLocaleString('ko-KR')}m`;
  switch (def.key) {
    case 'elementary':
      return file?.sources.zones.status === 'ok'
        ? `판정 방식: 통학구역 — 단지가 어느 초등학교 통학구역 안에 있고 그 학교까지 직선 ${m} 이내. 통학구역을 찾지 못한 단지는 가장 가까운 초등학교 직선 ${m} 이내(근사). ${ZONE_REF_NOTE}.`
        : `판정 방식: 근사 — 가장 가까운 초등학교 직선 ${m} 이내(통학구역 자료 없음).`;
    case 'elementary_walk':
      return `가장 가까운 초등학교 직선 ${m} 이내`;
    case 'middle_walk':
      return `가장 가까운 중학교 직선 ${m} 이내`;
    case 'academy':
      return file?.complexes.some((c) => c.academies.basis === 'dong_count')
        ? `법정동 학원 ${t}곳 이상`
        : `반경 1km(직선) 안 학원 ${t}곳 이상`;
    case 'library':
      return `가장 가까운 도서관 직선 ${m} 이내`;
    case 'childcare':
      return `반경 ${m}(직선) 안 어린이집 또는 유치원 1곳 이상`;
  }
}

export default function EducationPrefs() {
  const raw = useAnalysisStore((s) => s.preferences.education);
  const edu = normalizeEduPrefs(raw ?? []);
  const set = useAnalysisStore((s) => s.setSection);
  const file = gangnamLoaders.complexEducation.useData();
  const data = file.data ?? null;
  const save = (next: EduPref[]) => set('preferences', { education: next });
  const chosen = (k: EduKey) => edu.find((p) => p.key === k) ?? null;
  const unavailable = (k: EduKey) =>
    k === 'childcare' &&
    (!data || data.sources.daycare.status !== 'ok' || data.sources.kindergarten.status !== 'ok');

  return (
    <div className="space-y-4" data-testid="education-prefs">
      <p className="text-xs text-ink-muted" data-testid="education-default-note">
        {DEFAULT_EDU_NOTE}. 거리는 단지 위치에서 잰 직선거리예요(걸어서 재는 거리가 아니에요).
      </p>
      {EDU_ITEMS.map((def) => {
        const cur = chosen(def.key);
        const off = unavailable(def.key);
        const t = cur?.threshold ?? def.defaultThreshold;
        const toggle = () =>
          cur
            ? save(edu.filter((p) => p.key !== def.key))
            : save([...edu, { key: def.key, threshold: t }]);
        return (
          <div
            key={def.key}
            className="rounded-control border border-border p-3"
            data-testid={`edu-item-${def.key}`}
            data-selected={cur ? 'true' : undefined}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={!!cur}
                disabled={off && !cur}
                onClick={toggle}
                className={`rounded-control border px-3 py-1.5 text-[15px] ${
                  cur
                    ? 'border-primary bg-primary-soft font-medium text-primary-ink'
                    : off
                      ? 'border-border bg-surface text-ink-muted'
                      : 'border-border bg-white text-ink'
                }`}
                data-testid={`edu-toggle-${def.key}`}
              >
                {cur ? '✓ ' : ''}
                {def.label}
              </button>
              {def.unit === 'm' && (
                <span className="text-[11px] text-ink-muted">{STRAIGHT_LINE_NOTE}</span>
              )}
              {off && (
                <span className="text-[11px] text-warn-text" data-testid="edu-unavailable">
                  자료 확보 전 — 판정하지 않아요
                </span>
              )}
            </div>
            {!off && (
              <div className="mt-2">
                <ChipGroup
                  mode="single"
                  label={`${def.label} 기준`}
                  columns={4}
                  testId={`edu-threshold-${def.key}`}
                  value={String(t)}
                  onChange={(v) => {
                    const n = Number(v);
                    save(
                      cur
                        ? edu.map((p) => (p.key === def.key ? { ...p, threshold: n } : p))
                        : [...edu, { key: def.key, threshold: n }],
                    );
                  }}
                  options={def.chips.map((c) => ({
                    value: String(c),
                    label: thresholdLabel(def, c),
                    ...(c === def.defaultThreshold ? { note: '기본' } : {}),
                  }))}
                />
                <p className="mt-1.5 text-xs text-ink-sub" data-testid={`edu-rule-${def.key}`}>
                  {eduRuleText(def, t, data)}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
