/** A01 E-4 `/complex/:cxId` 단지 상세(A07에서 채움). 지금은 받은 id를 보여 주기만 한다(자료를 읽지 않음 — id 체계는 영현 결정, docs/pivot/PLAN_DELTA.md) */
import { useParams } from 'react-router-dom';
import Placeholder from '../shell/Placeholder';
import { COMPLEX_ID_LABEL, PAGE_TITLES } from '../copy';

export default function ComplexPage() {
  const { cxId = '' } = useParams();
  return (
    <Placeholder title={PAGE_TITLES.complex}>
      <p className="break-all text-sm text-ink" data-testid="complex-id">
        {COMPLEX_ID_LABEL}: <code>{cxId}</code>
      </p>
    </Placeholder>
  );
}
