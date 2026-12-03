/**
 * P17 B-4 S12 지역 목록의 교육 조건 부분: 조건 줄 칩, 단지 목록 교육 열(열 선택), 동 펼침의 빠진 단지·이 동 교육 시설, 빈 상태.
 * 판정은 engine/regions.ts(education) 한 곳. 숫자와 이름만 쓴다(판단 문구 없음).
 */
import ChangeConditionsLink from '../../components/ChangeConditionsLink';
import {
  STRAIGHT_LINE_NOTE,
  ZONE_REF_NOTE,
  eduItem,
  prefChipText,
  thresholdLabel,
  widerThreshold,
  type EduPref,
} from '../../config/education';
import type { ComplexEducation, ComplexEducationFile } from '../../data/education';
import {
  dongEducationExcluded,
  educationOn,
  type RegionRow,
  type RegionsInput,
} from '../../engine/regions';
import {
  EDU_COLUMN_IDS,
  EDU_COLUMN_LABEL,
  dongEducationLines,
  eduCellText,
  excludedByKeyText,
  visibleEduColumns,
  type EduColumnId,
} from '../../lib/educationView';
import { useAnalysisStore } from '../../store/analysis';

export const EDU_EMPTY_TEXT = '교육 조건을 만족하는 단지가 없어요';

/** 표 위 조건 줄 아래 교육 조건 칩 */
export function EduConditionLine({
  prefs,
  status,
}: {
  prefs: readonly EduPref[];
  status: 'loading' | 'ready' | 'error';
}) {
  if (!prefs.length) return null;
  return (
    <div
      className="mb-3 rounded-control bg-surface px-4 py-3 text-sm"
      data-testid="s12-edu-conditions"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-muted">교육 조건(모두 만족)</span>
        {prefs.map((p) => (
          <span
            key={p.key}
            className="rounded-full border border-primary/40 bg-white px-2 py-0.5 text-primary-ink"
            data-testid="s12-edu-chip"
          >
            {prefChipText(p)}
          </span>
        ))}
        <ChangeConditionsLink from="S12" label="조건 바꾸기" />
      </div>
      <p className="mt-1 text-xs text-ink-muted">
        {STRAIGHT_LINE_NOTE}(단지 위치에서 잰 직선거리, 걸어서 재는 거리가 아니에요).
        {prefs.some((p) => p.key === 'elementary')
          ? ` 초품아 통학구역 판정은 참고용 — ${ZONE_REF_NOTE}.`
          : ''}{' '}
        위치·자료가 없는 단지는 가격·교육 조건 맞음에 넣지 않고 따로 세요.
      </p>
      {status === 'error' && (
        <p className="mt-1 text-xs text-warn-text" data-testid="s12-edu-error">
          교육 자료를 불러오지 못해 교육 조건을 적용하지 않았어요
        </p>
      )}
    </div>
  );
}

/** 단지 목록 교육 열 선택(고른 교육 항목의 열은 기본 보임) */
export function EduColumnPicker({ prefs }: { prefs: readonly EduPref[] }) {
  const saved = useAnalysisStore((s) => s.regions.eduColumns as EduColumnId[] | undefined);
  const set = useAnalysisStore((s) => s.setSection);
  const cols = visibleEduColumns(saved, prefs);
  return (
    <details className="text-xs" data-testid="edu-column-picker">
      <summary className="cursor-pointer text-ink-sub">교육 열 고르기({cols.length})</summary>
      <div className="mt-1 flex flex-wrap gap-3">
        {EDU_COLUMN_IDS.map((c) => (
          <label key={c} className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={cols.includes(c)}
              onChange={(e) =>
                set('regions', {
                  eduColumns: e.target.checked ? [...cols, c] : cols.filter((x) => x !== c),
                })
              }
              data-testid={`edu-col-${c}`}
            />
            {EDU_COLUMN_LABEL[c]}
          </label>
        ))}
      </div>
    </details>
  );
}

/** 단지 한 줄의 교육 칸들 */
export function EduCells({
  id,
  byId,
  cols,
}: {
  id: string;
  byId: ReadonlyMap<string, ComplexEducation> | null;
  cols: readonly EduColumnId[];
}) {
  if (!byId || !cols.length) return null;
  const e = byId.get(id);
  return (
    <span
      className="flex basis-full flex-wrap gap-x-3 text-xs text-ink-sub"
      data-testid="edu-cells"
    >
      {cols.map((c) => (
        <span key={c} data-testid={`edu-cell-${c}`}>
          <span className="text-ink-muted">{EDU_COLUMN_LABEL[c]}</span> {eduCellText(c, e)}
        </span>
      ))}
    </span>
  );
}

/** 동 펼침: 이 동 교육 시설 요약 + 교육 조건으로 빠진 단지 */
export function DongEducationSection({
  r,
  input,
  file,
}: {
  r: RegionRow;
  input: RegionsInput;
  file: ComplexEducationFile | null;
}) {
  const d = file?.dong_education.find((x) => x.bjd_code === r.bjd_code);
  const on = educationOn(input);
  const prefs = input.education?.prefs ?? [];
  const out = on ? dongEducationExcluded(input, r.bjd_code) : [];
  const failed = out.filter((m) => m.education?.status === 'fail');
  const unknown = out.filter((m) => m.education?.status === 'unknown');
  return (
    <section data-testid="dong-education">
      {on && (
        <div className="mb-2" data-testid="dong-edu-excluded">
          <h4 className="text-sm font-semibold text-ink">
            교육 조건으로 빠진 단지 {r.matches.education_excluded}곳
            {r.matches.education_excluded > 0 && (
              <span className="ml-1 font-normal text-ink-sub">
                (항목별: {excludedByKeyText(r.matches.education_by_key, prefs)})
              </span>
            )}
          </h4>
          {r.matches.education_unknown > 0 && (
            <p className="text-xs text-ink-muted" data-testid="dong-edu-unknown">
              위치·자료가 없어 판정하지 않은 단지 {r.matches.education_unknown}곳(가격·교육 조건 맞음에 넣지
              않음)
            </p>
          )}
          {failed.length + unknown.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-xs text-ink-sub">
              {[...failed, ...unknown].map((m) => (
                <li key={m.complex_id}>
                  {m.name} —{' '}
                  {m.education!.status === 'unknown'
                    ? '위치 없음(판정 안 함)'
                    : m.education!.failed.map((k) => eduItem(k).short).join('·') + ' 기준 밖'}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <h4 className="text-sm font-semibold text-ink">이 동 교육 시설</h4>
      <ul className="text-xs text-ink-sub" data-testid="dong-edu-summary">
        {dongEducationLines(d).map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="text-xs text-ink-muted">동 경계 안에 있는 시설 수예요</p>
    </section>
  );
}

/** 교육 조건 때문에 모든 단지가 빠졌을 때의 빈 상태 + 한 단계 넓히기 */
export function EducationEmpty({
  rows,
  prefs,
}: {
  rows: readonly RegionRow[];
  prefs: readonly EduPref[];
}) {
  const set = useAnalysisStore((s) => s.setSection);
  const byKey: Record<string, number> = {};
  let unknown = 0;
  for (const r of rows) {
    unknown += r.matches.education_unknown;
    for (const [k, n] of Object.entries(r.matches.education_by_key)) byKey[k] = (byKey[k] ?? 0) + n;
  }
  return (
    <div className="rounded-card border border-border bg-white p-5" data-testid="s12-edu-empty">
      <h3 className="text-base font-semibold text-ink">{EDU_EMPTY_TEXT}</h3>
      <p className="mt-1 text-sm text-ink-sub" data-testid="edu-empty-by-key">
        가격 조건은 맞지만 교육 조건으로 빠진 단지(항목별):{' '}
        {excludedByKeyText(byKey, prefs) || '없음'}
        {unknown > 0 ? ` · 위치·자료 없음 ${unknown}곳` : ''}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" data-testid="edu-widen">
        {prefs.map((p) => {
          const w = widerThreshold(p);
          if (w === null) return null;
          const def = eduItem(p.key);
          return (
            <button
              key={p.key}
              type="button"
              className="rounded-full border border-primary/40 bg-primary-soft px-3 py-1 text-sm text-primary-ink"
              data-testid={`edu-widen-${p.key}`}
              onClick={() =>
                set('preferences', {
                  education: prefs.map((x) => (x.key === p.key ? { ...x, threshold: w } : x)),
                })
              }
            >
              {def.short} {thresholdLabel(def, p.threshold)} → {thresholdLabel(def, w)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        기준을 바꾸면 매물 조건(S01)의 교육 기준도 같이 바뀌어요
      </p>
    </div>
  );
}

/** 모든 동에서 가격 조건은 맞았지만 교육 조건 때문에 0개가 됐는지 */
export function educationEmptied(rows: readonly RegionRow[], input: RegionsInput): boolean {
  return (
    educationOn(input) &&
    rows.length > 0 &&
    rows.every((r) => r.matches.mid_basis === 0) &&
    rows.some((r) => r.matches.education_excluded + r.matches.education_unknown > 0)
  );
}
