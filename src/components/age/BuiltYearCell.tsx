/**
 * P34 E-5 목록(S12·S14) "준공 연도" 칸: 단지 대표 사용승인일의 연도(complex-buildings.json). 정렬 기준은 바꾸지 않는다.
 * 연도만 보여 규칙 숫자가 없다(연한 판정은 지도·인스펙터에서).
 */
import { gangnamLoaders } from '../../data/loadGangnam';
import { builtYearText } from '../../lib/ageView';

export const BUILT_YEAR_HEAD = '준공 연도';

export default function BuiltYearCell({ complexId, prefix = false }: { complexId: string; prefix?: boolean }) {
  const f = gangnamLoaders.complexBuildings.useData();
  const c = f.data?.complexes.find((x) => x.complexId === complexId);
  const t = builtYearText(c);
  return (
    <span className="whitespace-nowrap text-ink-sub" data-testid="built-year" data-year={c?.approvedYear ?? ''}>
      {prefix ? `${BUILT_YEAR_HEAD} ${t}` : t}
    </span>
  );
}
