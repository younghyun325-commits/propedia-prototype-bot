/**
 * P44 D-1 단지 카드 접힌 섹션 '평형 정보'(D102). 머리 요약은 complexes.json에 이미 있는 값(area_bands·K-apt 여부)만으로 만든다 —
 * 자료 파일(complex-areas.json)은 처음 펼칠 때 펼친 내용 묶음(AreaInfoBody, 지연)이 한 번 받는다.
 * '내 평형대'(D103)는 조건 프로필 평형대 칸(사람·AI가 채운 값, 집 종류에 아파트가 있을 때)만. 펼침 상태는 저장하지 않는다.
 */
import { lazy, Suspense } from 'react';
import Accordion from '../dash/Accordion';
import { useAnalysisStore } from '../../store/analysis';
import { listingAssetTypes } from '../../store/sections';
import { AREA_INFO_COPY, areaSummary, myAreaBands } from '../../lib/areaInfoCopy';

const AreaInfoBody = lazy(() => import('./AreaInfoBody'));

export interface AreaHead {
  /** complexes.json area_bands(매매가 있었던 평형대) */
  bands: readonly string[];
  /** K-apt 단지인지 */
  kapt: boolean;
}

/** hideSummary: P58 D216 카드 글자 예산(200자) 줄이기 6단계 — 머리 요약만 숨김(펼친 내용은 그대로) */
export default function AreaInfoSection({ complexId, head, hideSummary = false }: { complexId: string; head: AreaHead | null; hideSummary?: boolean }) {
  const bandField = useAnalysisStore((s) => s.conditionProfile?.fields['regions.band']);
  const listing = useAnalysisStore((s) => s.listing);
  const myBands = myAreaBands(bandField, listingAssetTypes({ listing }));
  return (
    <Accordion title={AREA_INFO_COPY.title} summary={hideSummary ? undefined : areaSummary(head)} testId="dash-sec-area" promote>
      <Suspense
        fallback={
          <p className="text-ink-muted" role="status">
            {AREA_INFO_COPY.loading}
          </p>
        }
      >
        <AreaInfoBody complexId={complexId} myBands={myBands} />
      </Suspense>
    </Accordion>
  );
}
