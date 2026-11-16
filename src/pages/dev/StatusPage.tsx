/**
 * /dev/status — P19 E 데이터 현황(개발 전용, 운영 빌드에 없음). 개발·미리보기 서버 미들웨어가
 * /data/dev/data-status.json을 scripts/review/dataStatus.ts로 만들어 준다(같은 내용이 docs/DATA_ASOF.md, npm run report:data).
 * 이 화면은 JSON 값을 읽어 표로 보여 주기만 한다(새로 계산하지 않음).
 */
import { useEffect, useState } from 'react';
import type { DataStatus } from '../../../scripts/review/dataStatus';

export const DATA_STATUS_URL = '/data/dev/data-status.json';
const kb = (n: number) => `${(n / 1000).toFixed(1)}KB`;
const pct = (x: number | null) => (x === null ? '-' : `${(x * 100).toFixed(2)}%`);
const th = 'border-b border-border px-2 py-1 text-left font-semibold';
const td = 'border-b border-border px-2 py-1 align-top';

export default function StatusPage() {
  const [s, setS] = useState<DataStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch(DATA_STATUS_URL)
      .then((r) => (r.ok ? (r.json() as Promise<DataStatus>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setS)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);
  if (err) return <main className="p-8">불러오지 못했어요 ({err}) — 개발 서버(npm run dev)에서 열어 주세요</main>;
  if (!s) return <main className="p-8">불러오는 중</main>;
  return (
    <main className="space-y-8 p-8 text-sm">
      <h1 className="text-xl font-semibold">데이터 현황(개발 확인)</h1>
      <p className="text-ink-muted">만든 시각 {s.generated_at} · 같은 내용: docs/DATA_ASOF.md(npm run report:data)</p>

      <section>
        <h2 className="mb-2 text-base font-semibold">1. 자료 파일</h2>
        <table className="w-full border-collapse" data-testid="status-files">
          <thead>
            <tr>
              {['경로', '크기', 'gzip', 'generated_at', '기준일', '건수', '제외'].map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.files.map((f) => (
              <tr key={f.path}>
                <td className={td}>{f.path}</td>
                <td className={`${td} text-right`}>{kb(f.bytes)}</td>
                <td className={`${td} text-right`}>{kb(f.gzip)}</td>
                <td className={td}>{f.generated_at?.slice(0, 19) ?? '-'}</td>
                <td className={td}>
                  {f.source_as_of ?? '-'}
                  {f.as_of_field && <span className="block text-xs text-ink-muted">{f.as_of_field}</span>}
                </td>
                <td className={`${td} text-right`}>{f.count?.toLocaleString('ko-KR') ?? '-'}</td>
                <td className={td}>
                  {f.excluded !== null && <span className="font-medium">{f.excluded.toLocaleString('ko-KR')} </span>}
                  <span className="text-xs text-ink-muted">{f.excluded_detail ?? '-'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">2. 규칙</h2>
        <p className="mb-2 font-semibold" data-testid="status-rules-summary">
          검증된 규칙 {s.rules.verified} / 전체 {s.rules.total} · 미검증 값 있음 {s.rules.unverified_with_value}(HUMAN_TODO H-01) · 값 없음 {s.rules.null_value}(HUMAN_TODO H-15, 화면 "반영 안 됨")
        </p>
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {['rule_key', '분류', '이름', '검증', '값', '확인일', '보류'].map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.rules.rows.map((r) => (
              <tr key={r.rule_key}>
                <td className={td}>{r.rule_key}</td>
                <td className={td}>{r.category}</td>
                <td className={td}>{r.label}</td>
                <td className={td}>{r.verified ? '검증' : <span className="text-warn-text">미검증</span>}</td>
                <td className={td}>{r.value_null ? '없음(반영 안 됨)' : '있음'}</td>
                <td className={td}>{r.checked_on ?? '-'}</td>
                <td className={td} data-testid={r.parked ? 'status-rule-parked' : undefined}>
                  {r.parked ? `보류(${r.parked})` : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">3. 꺼 둔 기능과 이유</h2>
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {['기능', '화면', '이유', '켜는 조건', 'HUMAN_TODO'].map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.disabled.map((d) => (
              <tr key={d.feature}>
                <td className={td}>{d.feature}</td>
                <td className={td}>{d.where}</td>
                <td className={td}>{d.reason}</td>
                <td className={td}>{d.enable_when}</td>
                <td className={td}>{d.todo ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">4. 추정 현황</h2>
        <table className="border-collapse">
          <thead>
            <tr>
              {['유형', '기준월', 'A', 'B', 'C', '추정 없음', '전체'].map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['아파트', s.estimates.apartment],
                ['오피스텔', s.estimates.officetel],
              ] as const
            ).map(([n, g]) => (
              <tr key={n}>
                <td className={td}>{n}</td>
                <td className={td}>{g.base_month ?? '-'}</td>
                <td className={`${td} text-right`}>{g.A}</td>
                <td className={`${td} text-right`}>{g.B}</td>
                <td className={`${td} text-right`}>{g.C}</td>
                <td className={`${td} text-right`}>{g.none}</td>
                <td className={`${td} text-right`}>{g.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {s.estimates.rolling && (
          <p className="mt-2">
            아파트 롤링 백테스트({s.estimates.rolling.window}, {s.estimates.rolling.n}건): 전체 중앙 절대오차율 {pct(s.estimates.rolling.median_abs_error)} · A등급{' '}
            {pct(s.estimates.rolling.a_median_abs_error)} · 범위 안 비율 {pct(s.estimates.rolling.in_range)}
          </p>
        )}
        {s.estimates.officetel_rolling && (
          <p>
            오피스텔 롤링 백테스트({s.estimates.officetel_rolling.window}, {s.estimates.officetel_rolling.n}건): 중앙 절대오차율{' '}
            {pct(s.estimates.officetel_rolling.median_abs_error)} · 범위 안 비율 {pct(s.estimates.officetel_rolling.in_range)}
          </p>
        )}
      </section>
    </main>
  );
}
