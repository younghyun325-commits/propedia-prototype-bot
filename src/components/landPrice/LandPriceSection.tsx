/**
 * P58 단지 카드 접힌 섹션 '공시지가 추이'(아파트·오피스텔 카드, '평형 정보' 바로 아래). 머리는 제목 + H-60 확인 전 배지만(자료를 받지 않음),
 * 펼친 내용(LandPriceBody, 지연 묶음)이 처음 펼칠 때 complex-land-price.json을 한 번 받는다. 판정·충족률·목적과 상관없다(D209).
 */
import { lazy, Suspense } from 'react';
import Accordion from '../dash/Accordion';
import { LAND_PRICE_VERIFIED } from '../../config/landPrice';
import { LAND_PRICE_COPY as C } from '../../lib/landPriceCopy';
import TermText from '../TermText';

const LandPriceBody = lazy(() => import('./LandPriceBody'));

export function LandPriceBadge() {
  if (LAND_PRICE_VERIFIED) return null;
  return (
    <span className="rounded-chip bg-warn-bg px-1 text-warn-text" data-testid="land-price-unverified" aria-label={C.unverifiedLabel}>
      {C.unverified}
    </span>
  );
}

export default function LandPriceSection({ complexId, officetel }: { complexId: string; officetel: boolean }) {
  return (
    <Accordion title={C.title} summary={LAND_PRICE_VERIFIED ? undefined : <LandPriceBadge />} testId="dash-sec-landprice" promote>
      <Suspense
        fallback={
          // P63-1: 묶음을 받는 동안(느린 기기)의 글도 쉬운 설명 첫 등장 규칙을 따른다(P60에서 본 1/30 흔들림의 남은 자리)
          <p className="text-ink-muted" role="status">
            <TermText text={C.loading} />
          </p>
        }
      >
        <LandPriceBody complexId={complexId} officetel={officetel} />
      </Suspense>
    </Accordion>
  );
}
