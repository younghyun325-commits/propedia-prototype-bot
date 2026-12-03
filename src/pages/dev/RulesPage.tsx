import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRules } from '../../data/loadRules';
import { activeRules } from '../../engine/rules';
import {
  formatIsoDateKst,
  formatDate,
  formatPeriod,
  formatRuleValue,
  todayKst,
} from '../../data/format';
import SourceChip from '../../components/SourceChip';

const CATEGORY_LABEL: Record<string, string> = {
  ltv: 'LTV',
  cap: '가격 구간 한도',
  dsr: 'DSR',
  credit: '신용대출',
  region: '지역',
  realization: '현실화율',
  assumption: '계산 가정',
  tax: '세금',
  cost: '거래 비용',
  loan: '대출 조건',
  officetel: '오피스텔',
  stock: '주식(비교 기준)',
  building: '건물(나이·높이)',
};

/** 개발용: rules.json 확인 화면. 사이드바에 넣지 않는다. */
export default function RulesPage() {
  const rules = useRules();
  const [asOf, setAsOf] = useState(todayKst());

  const rows = useMemo(
    () => (rules.status === 'ready' && asOf ? activeRules(rules.data.rules, asOf) : []),
    [rules, asOf],
  );

  return (
    <div className="min-h-screen bg-surface px-10 py-8 font-sans text-ink">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">규제·비율 룰 테이블</h1>
          <span className="rounded bg-ink px-1.5 py-0.5 text-xs text-white">dev</span>
          <Link to="/analyze/conditions" className="ml-auto text-sm text-primary-ink underline">
            분석 화면으로
          </Link>
        </div>
        <p className="mt-1 text-sm text-ink-sub">
          원본은 data-src/rules.yaml, 이 표는 public/data/rules.json을 기준일로 걸러 보여 줍니다.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-card border border-border bg-white px-5 py-4">
          <label className="flex items-center gap-2 text-sm">
            <span className="font-medium">기준일</span>
            <input
              type="date"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
              className="rounded-control border border-border px-2 py-1"
              aria-label="기준일"
            />
          </label>
          {rules.status === 'ready' && (
            <p className="text-sm text-ink-sub">
              생성 {formatIsoDateKst(rules.data.generated_at)} · 전체 {rules.data.rule_count}개 ·
              확인 전 {rules.data.unverified_count}개 · 기준일 유효{' '}
              <strong data-testid="active-count">{rows.length}</strong>개
            </p>
          )}
        </div>

        {rules.status === 'loading' && <p className="mt-6 text-sm text-ink-muted">불러오는 중…</p>}
        {rules.status === 'error' && (
          <p role="alert" className="mt-6 text-sm text-warn-text">
            rules.json을 불러오지 못했어요: {rules.error}
          </p>
        )}

        {rules.status === 'ready' && (
          <div className="mt-4 overflow-x-auto rounded-card border border-border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">분류</th>
                  <th className="px-4 py-3 font-medium">이름</th>
                  <th className="px-4 py-3 font-medium">값</th>
                  <th className="px-4 py-3 font-medium">효력 기간</th>
                  <th className="px-4 py-3 font-medium">출처</th>
                  <th className="px-4 py-3 font-medium">확인일</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={`${r.rule_key}@${r.version}`}
                    className="border-b border-border last:border-0 align-top"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-ink-sub">
                      {CATEGORY_LABEL[r.category] ?? r.category}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium">{r.label}</span>
                        {!r.verified && (
                          <span className="rounded bg-yellow-100 px-1.5 py-0.5 text-xs font-medium text-yellow-800">
                            확인 전
                          </span>
                        )}
                      </div>
                      <code className="text-xs text-ink-muted">
                        {r.rule_key} · v{r.version}
                      </code>
                      {r.note && <p className="mt-0.5 text-xs text-ink-muted">{r.note}</p>}
                    </td>
                    <td
                      className={`px-4 py-3 ${r.value === null ? 'text-ink-muted' : 'font-medium'}`}
                    >
                      {formatRuleValue(r)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-sub">{formatPeriod(r)}</td>
                    <td className="px-4 py-3">
                      <SourceChip
                        title={r.source_title}
                        url={r.source_url}
                        checkedOn={r.checked_on}
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-sub">
                      {formatDate(r.checked_on)}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                      이 기준일에 효력이 있는 규칙이 없어요.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
