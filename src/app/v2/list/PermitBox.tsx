/**
 * DS12-B B4(D592) 토지거래허가구역 펼친 내용 — 개조식(지정 범위 · 지정 기간 · 사기 전에 받아야 할 것 · 내야 할 서류 · 허가 뒤 지켜야 할 것 · 원문 ↗).
 * 글·출처는 domain/landPermitFacts 한 곳(공식 원문에서 확인한 것만). 빨간 테두리 없음(빨강은 비교 줄의 결과 글에만).
 */
import StatusBadge from '../../../ui/StatusBadge';
import { plainDetail as D } from '../../../copy/plainDetail';
import { LAND_PERMIT_COPY as P, LAND_PERMIT_SOURCES as S, permitPeriodNote } from '../../../domain/landPermitFacts';
import { plainGroups as G } from '../../../copy/plainGroups';
import { landPermitDocsFor } from '../../../domain/officialDocs';
import OfficialLink from './OfficialLink';

export default function PermitBox({ today, extra, unverified, cxId }: { today: string; extra?: string; unverified: boolean; cxId: string }) {
  return (
    <div className="v2d-permit" data-testid="v2d-permit">
      <h3 className="v2d-permit__title" data-copy="box-title">
        {G.permitTitle}
      </h3>
      <ul className="v2d-permit__list">
        <li data-testid="v2d-permit-scope">
          <strong>{P.scopeTitle}</strong> {P.scope}
        </li>
        <li data-testid="v2d-permit-period">
          <strong>{P.periodTitle}</strong> {P.period}
          {permitPeriodNote(today) && (
            <span className="v2d-permit__note" data-testid="v2d-permit-period-note">
              {P.periodNote}
            </span>
          )}
        </li>
        <li data-testid="v2d-permit-before">
          <strong>{P.beforeTitle}</strong> {P.before}
        </li>
        <li data-testid="v2d-permit-docs">
          <strong>{P.docsTitle}</strong>
          <ul>
            {P.docs.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
          <span className="v2d-permit__note">
            {P.docsNote}
          </span>
        </li>
        <li data-testid="v2d-permit-after">
          <strong>{P.afterTitle}</strong> {P.after}{' '}
          <StatusBadge kind="unknown">{D.permitBadge}</StatusBadge>
        </li>
        {extra && <li>{extra}</li>}
      </ul>
      <p className="v2d-permit__links">
        {/* DS12-C C0-2(D597) 지정 공고 줄: "강남구 전체 아파트 · 원문 ↗" + 압구정동 아파트지구에 속한 단지만 "압구정동 아파트지구 · 원문 ↗"(MCP와 같은 규칙). 공고 이름은 읽기 프로그램·마우스 올림에 */}
        {landPermitDocsFor(cxId).map((d) => (
          <span key={d.label} className="v2d-permit__link" data-testid={`v2d-permit-doc-${d.label}`}>
            {d.label === 'all' ? P.docAll : P.docApgujeong} · {P.original}
            <OfficialLink url={d.doc.url} testId={d.label === 'all' ? 'v2d-permit-official' : 'v2d-permit-official-apgujeong'} label={d.doc.title} />
          </span>
        ))}
        <OfficialLink url={S.law.url} testId="v2d-permit-law" label={S.law.title} text={S.law.title} />
        <OfficialLink url={S.rule.url} testId="v2d-permit-rule" label={S.rule.title} text={S.rule.title} />
      </p>
      {unverified && (
        <span className="v2d-permit__badge" data-testid="v2d-unverified">
          <StatusBadge kind="unknown">{D.permitBadge}</StatusBadge>
        </span>
      )}
    </div>
  );
}
