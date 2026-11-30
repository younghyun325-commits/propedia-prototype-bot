/**
 * A02-2 상단 '내 조건' 칩 요약("실거주 · 현금 4~5억 · 강남역 40분"). 첫 화면 묶음에 들어가므로 작게 —
 * 저장 모양(domain/intakeStored)과 통근 목적지 이름(intakeData.json)만 읽고, 조건 프로필 엔진·출처 규칙은 가져오지 않는다.
 * 새 흐름 값이 없으면 `/pro`에서 사람이 고른 활용 방식만 쓴다(기본값은 세지 않음).
 */
import data from '../../data/intake/intakeData.json';
import { bandById, bandLabel, type IntakeField, type IntakeProfile, type IntakeUse } from '../../domain/intakeStored';

export const USE_SHORT: Record<IntakeUse, string> = { live: '실거주', later: '나중 입주', rent: '임대' };
const PRO_USE_SHORT: Record<string, string> = { live: '실거주', jeonse: '임대', wolse: '임대' };

interface CondLike {
  value: unknown;
  source: string;
}

export function chipSummaryOf(profile: IntakeProfile | null, cond: Readonly<Record<string, CondLike | undefined>> | null): { text: string; unconfirmed: boolean } | null {
  const f = profile?.fields ?? {};
  const parts: string[] = [];
  const proUse = cond?.['listing.use'];
  if (f.use) parts.push(USE_SHORT[f.use.value]);
  else if (proUse && proUse.source !== 'default' && typeof proUse.value === 'string' && PRO_USE_SHORT[proUse.value]) parts.push(PRO_USE_SHORT[proUse.value]!);
  if (f.cash_band) {
    const b = bandById('cash', f.cash_band.value);
    if (b) parts.push(`현금 ${bandLabel(b)}`);
  }
  const cm = f.commute?.value;
  if (cm && 'hubId' in cm) {
    const h = data.hubs.list.find((x) => x.id === cm.hubId);
    if (h) parts.push(`${h.name} ${cm.minutes}분`);
  }
  const all = Object.values(f).filter((x): x is IntakeField => !!x);
  if (!parts.length && !all.length) return null;
  if (!parts.length) parts.push(`조건 ${all.length}개`);
  return { text: parts.join(' · '), unconfirmed: all.some((x) => !x.confirmed) };
}
