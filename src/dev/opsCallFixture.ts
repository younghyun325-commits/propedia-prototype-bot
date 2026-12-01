/**
 * A11a-2 H `/dev/ops-call` 개발 픽스처(개발 전용 — 운영 빌드에 없음, check:dist가 `OPS_CALL_FIXTURE_MARKER`를 막는다).
 * 요청 1개: 프리셋 N2c(N2 갈아타기 + 모든 칸 확인됨) · 은마 + 강남자곡힐스테이트 30평대 · 사무소는 A09a selectForCheck 결과(단지당 최대 4곳).
 * 결제·동의·승인 대본은 화면 스위치로 가정한다(서버가 없어 실제 값이 없음).
 */
import { INTAKE_PRESETS } from './presets';
import { confirmedProfile } from '../domain/intakeProfile';
import type { IntakeField, IntakeFields } from '../domain/intakeStored';

export const OPS_CALL_FIXTURE_MARKER = 'propedia-dev-ops-call-fixture';

export const OPS_CALL_FIXTURE = {
  preset: 'N2c',
  items: [
    { cx_id: 'kapt:A13583507', name: '은마', area: '30' },
    { cx_id: 'kapt:A10027985', name: '강남자곡힐스테이트', area: '30' },
  ],
  /** 화면 시각 기본값(서울, 평일 오후) */
  defaultNow: '2026-12-02T14:00',
} as const;

/** N2 프리셋 프로필의 모든 칸을 확인됨으로(scripts/review/intakePreset `N2c`와 같은 규칙) */
export function opsFixtureProfile() {
  const base = INTAKE_PRESETS.find((p) => p.id === 'N2')!.profile();
  const fields = Object.fromEntries(Object.entries(base.fields).map(([k, f]) => [k, { ...(f as IntakeField), confirmed: true }])) as IntakeFields;
  return confirmedProfile(fields);
}
