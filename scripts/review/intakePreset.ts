/**
 * A05-0 B 화면 검사 "채워진 상태"(`review:screens -- --preset N1c,N3c`): 새 흐름 프리셋(src/dev/presets INTAKE_PRESETS, A02 N1~N4)의 프로필을
 * **앱 저장 함수**(store persist의 partialize)로 저장 형식(localStorage propedia-analysis-v1, 같은 버전)으로 만든다 — 직접 만든 JSON이 아님.
 *  - `N1`~`N4`: A02 원래 판(추론 값은 확인 전) · `N1c`~`N4c`: 모든 칸을 확인됨으로 바꾼 판(A04 scripts/listup/presets.ts와 같은 규칙)
 * 없는 프리셋 이름은 거부한다(parsePresetArg가 오류). 네트워크 없음.
 */
import { INTAKE_PRESETS } from '../../src/dev/presets';
import { ANALYSIS_STORE_VERSION, useAnalysisStore } from '../../src/store/analysis';
import type { IntakeField, IntakeFields, IntakeProfile } from '../../src/domain/intakeStored';

export const INTAKE_PRESET_IDS: readonly string[] = INTAKE_PRESETS.flatMap((p) => [p.id, `${p.id}c`]);

/** `--preset a,b` → 프리셋 id 목록(없으면 null). 모르는 이름이면 오류 */
export function parsePresetArg(argv: readonly string[]): string[] | null {
  const i = argv.lastIndexOf('--preset'); // A07-0 A-5: 두 번 오면 마지막 값
  if (i < 0) return null;
  const raw = argv[i + 1] ?? '';
  const ids = raw.split(',').map((x) => x.trim()).filter(Boolean);
  if (!ids.length) throw new Error('--preset 뒤에 프리셋 이름이 없어요(예: --preset N1c,N3c)');
  const bad = ids.filter((x) => !INTAKE_PRESET_IDS.includes(x));
  if (bad.length) throw new Error(`모르는 프리셋이에요: ${bad.join(', ')} (쓸 수 있는 것: ${INTAKE_PRESET_IDS.join(', ')})`);
  return ids;
}

const allConfirmed = (fields: IntakeFields): IntakeFields =>
  Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, { ...(f as IntakeField), confirmed: true }])) as IntakeFields;

/** 프리셋 프로필(확인 판이면 모든 칸 확인됨) */
export function intakePresetProfile(id: string): { profile: IntakeProfile; sections: ReturnType<(typeof INTAKE_PRESETS)[number]['sections']> } {
  const base = INTAKE_PRESETS.find((p) => p.id === id.replace(/c$/, ''));
  if (!base || !INTAKE_PRESET_IDS.includes(id)) throw new Error(`모르는 프리셋이에요: ${id}`);
  const p = base.profile();
  return { profile: id.endsWith('c') ? { ...p, fields: allConfirmed(p.fields) } : p, sections: base.sections() };
}

/** localStorage에 넣을 저장 글(앱 store의 partialize로 만든 값 + 지금 저장 버전) */
export function intakePersistedJson(id: string): string {
  const { profile, sections } = intakePresetProfile(id);
  const st = useAnalysisStore.getState();
  const next = { ...st, ...sections, profile, profileHistory: [], analysisId: `review-${id}`, updatedAt: Date.parse('2026-12-01T00:00:00.000Z'), recent: [], conditionProfile: null };
  const partialize = useAnalysisStore.persist.getOptions().partialize!;
  return JSON.stringify({ state: partialize(next as typeof st), version: ANALYSIS_STORE_VERSION });
}
