/**
 * A01 E-4 → A12a K `/report/:id` 확인 결과 리포트.
 * 서버(A08)가 없어 실제 리포트는 아직 없다 — 운영 빌드는 늘 "아직 확인 결과가 없어요".
 * 개발 빌드(import.meta.env.DEV)에서만 `/report/dev-<픽스처 이름>`이 src/dev/reportFixtures.ts를 늦게 불러와 그린다(운영 빌드에서는 그 import가 빠짐 — check:dist).
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Placeholder from '../shell/Placeholder';
import { PAGE_TITLES } from '../copy';
import ReportView from './ReportView';
import { REPORT_COPY as C } from './reportCopy';
import type { ReportRequest } from './reportTypes';

function useDevFixture(id: string | undefined): ReportRequest | null | 'loading' {
  const want = import.meta.env.DEV && !!id && id.startsWith('dev-');
  const [state, setState] = useState<{ id: string; data: ReportRequest | null } | null>(null);
  useEffect(() => {
    if (!want || !id) return;
    let alive = true;
    void import('../../dev/reportFixtures').then((m) => alive && setState({ id, data: m.reportFixture(id) }));
    return () => {
      alive = false;
    };
  }, [want, id]);
  if (!want) return null;
  return state && state.id === id ? state.data : 'loading';
}

export default function ReportPage() {
  const { id } = useParams();
  const fixture = useDevFixture(id);
  if (fixture === 'loading') return <div className="h-24" aria-busy="true" data-testid="report-loading" />;
  if (fixture) return <ReportView request={fixture} />;
  return <Placeholder title={PAGE_TITLES.report} line={C.notFound} />;
}
