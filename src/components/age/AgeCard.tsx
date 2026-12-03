/**
 * P34 E-4 단지 인스펙터 "건물 나이" 칸: 대표 사용승인일·준공 n년·동별 날짜 범위·나이 구분 문장(+ 연한 규칙 "확인 전" 배지)·출처·
 * 동별 높이·층수 작은 표(접힘, P35 미리보기)·평형대별 세대수 한 줄(자세한 표는 P38). 사실만 쓰고 사업 가능 여부를 판단하지 않는다.
 */
import type { ComplexBuildings, ComplexUnits } from '../../data/buildings';
import { DATE_BASIS_LABEL } from '../../data/buildings';
import { anyBandLabel } from '../../engine/areaBand';
import { ageSentence } from '../../engine/age';
import type { ComplexAge, ComplexAges } from '../../lib/ageStore';
import {
  AGE_LEGEND_NOTE,
  AGE_MISMATCH_NOTE,
  ageLabel,
  ageSourceLine,
  approvedRangeText,
  approvedText,
  unitsSummary,
} from '../../lib/ageView';
import RuleMark from '../RuleMark';
import TermText from '../TermText';
import AgeDot from './AgeDot';

export const UNITS_PENDING_NOTE = '평형 구성(평형대별 세대수)은 건축물대장을 받은 뒤에 보여요';

export default function AgeCard({
  building,
  age,
  ages,
  units,
}: {
  building: ComplexBuildings | undefined;
  age: ComplexAge | undefined;
  ages: ComplexAges | null;
  units: ComplexUnits | undefined;
}) {
  if (!building) return null;
  const th = ages?.thresholds ?? null;
  const cls = age?.cls ?? 'unknown';
  const sentence =
    th && age ? ageSentence({ cls, years: age.years, yearOnly: age.yearOnly, thresholds: th }) : '사용승인일 자료가 없어요';
  const range = approvedRangeText(building.approvedRange);
  const unitLine = units ? unitsSummary(units.bands, (b) => anyBandLabel(b as never)) : null;
  const rows = building.buildings;
  return (
    <section className="space-y-1" data-testid="age-card" aria-labelledby="age-card-title">
      <h3 id="age-card-title" className="font-semibold">
        건물 나이
      </h3>
      <p className="flex flex-wrap items-center gap-1.5" data-testid="age-card-date">
        <AgeDot cls={cls} size={18} />
        <span className="font-semibold text-ink">
          <TermText text={`대표 사용승인일 ${approvedText(building)}`} />
        </span>
      </p>
      {range && (
        <p className="text-ink-sub" data-testid="age-card-range">
          <TermText text={range} />
        </p>
      )}
      <p className="flex flex-wrap items-center text-ink" data-testid="age-card-sentence" data-age={cls}>
        <TermText text={sentence} />
        {th && <RuleMark rules={ages?.rules} testId="age-card-rule-mark" />}
      </p>
      {th && (
        <p className="sr-only" data-testid="age-card-class">
          {ageLabel(cls, th)}
        </p>
      )}
      {building.otherDate && (
        <p className="text-warn" data-testid="age-card-mismatch">
          <TermText text={`${AGE_MISMATCH_NOTE}: ${DATE_BASIS_LABEL[building.otherDate.basis]} ${building.otherDate.date}`} />
        </p>
      )}
      <p className="text-ink-muted" data-testid="age-card-note">
        <TermText text={AGE_LEGEND_NOTE} />
      </p>
      <p className="text-ink-muted" data-testid="age-card-source">
        <TermText text={ageSourceLine(building.dateBasis, building.source.asOf)} />
      </p>
      {rows.length > 0 && (
        <details data-testid="age-card-dongs">
          <summary className="cursor-pointer text-ink-sub">동별 높이·층수({rows.length}개 동)</summary>
          <table className="mt-1 w-full text-left">
            <caption className="sr-only">동별 사용승인일·높이·지상층수</caption>
            <thead>
              <tr className="text-ink-muted">
                <th scope="col" className="font-normal">동</th>
                <th scope="col" className="font-normal">사용승인일</th>
                <th scope="col" className="text-right font-normal">높이(m)</th>
                <th scope="col" className="text-right font-normal">지상(층)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b, i) => (
                <tr key={`${b.pnu}-${b.dongName}-${i}`}>
                  <td>{b.dongName || '(이름 없음)'}</td>
                  <td>{b.approvedDate ?? '—'}</td>
                  <td className="text-right">{b.heightM && b.heightM > 0 ? b.heightM : '—'}</td>
                  <td className="text-right">{b.groundFloors && b.groundFloors > 0 ? b.groundFloors : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      <p className="text-ink-muted" data-testid="age-card-units">
        <TermText text={unitLine ?? UNITS_PENDING_NOTE} />
      </p>
    </section>
  );
}
