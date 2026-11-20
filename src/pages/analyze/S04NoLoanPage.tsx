import { Link, useNavigate } from 'react-router-dom';
import { Card, ChipGroup, InfoNote } from '../../components/form';
import { IconArrowRight, IconDoc, IconEyeOff, IconScale, IconWallet } from '../../components/Icons';
import { COMPARE_WITH } from '../../config/options';
import { buildPath } from '../../engine/flow';
import { formatMan } from '../../lib/money';
import { useAnalysisStore } from '../../store/analysis';
import { assetsTotalOf } from '../../engine/conditions/fields';
import ScreenLayout from './ScreenLayout';
import { ASSETS_TOTAL_LABEL } from '../../config/glossary';
import TermText from '../../components/TermText';

/** 대출 함께 보기 경로에서만 나오는 단계를 목업처럼 3개 묶음으로 보여 준다(대출 없음이면 건너뜀) */
const SKIP_GROUPS = [
  { key: 'common', label: '대출 공통 정보 (연 소득·기존 대출·신용점수)', screens: ['S03'] },
  { key: 'detail', label: '대출 종류별 정보 (주택담보대출·신용대출)', screens: ['S05', 'S06'] },
  { key: 'products', label: '대출 상품 옵션 비교', screens: ['S07', 'S08'] },
] as const;

export default function S04NoLoanPage() {
  const f = useAnalysisStore((s) => s.funding);
  const opp = useAnalysisStore((s) => s.opportunity);
  const set = useAnalysisStore((s) => s.setSection);
  const navigate = useNavigate();
  const cash = f.cashMan ?? 0;
  const disp = f.disposableAssetsMan ?? 0;
  const ret = f.returningDepositMan ?? 0;
  // P31 계산에 쓰는 보유 자산(합계)(질문 3개 합계가 있으면 그 값)
  const equity = assetsTotalOf({ funding: f }) ?? cash + disp + ret;
  const path = buildPath({ loanChoice: f.loanChoice, loanTypes: f.loanTypes });
  const skipped = SKIP_GROUPS.filter((g) => g.screens.every((id) => !path.screens.includes(id)));

  const money = (
    <Card icon={<IconWallet />} title="쓸 수 있는 돈" subtitle="앞 단계에서 입력한 값이에요">
      <p className="text-4xl font-bold leading-tight text-ink" data-testid="equity-big">
        {formatMan(equity)}
      </p>
      <p className="mt-1 text-sm text-ink-muted">
        <TermText text={ASSETS_TOTAL_LABEL} /> · 대출 0원
      </p>
      <table className="mt-5 w-full overflow-hidden rounded-card text-sm ring-1 ring-border">
        <caption className="sr-only">보유 자산 구성</caption>
        <tbody>
          {[
            ['보유 현금·예금', cash],
            ['처분할 자산', disp],
            ['기존 집·보증금 회수', ret],
          ].map(([label, v]) => (
            <tr key={label as string} className="border-b border-border last:border-b-0">
              <th scope="row" className="px-5 py-3.5 text-left font-normal text-ink-sub">
                <TermText text={label as string} />
              </th>
              <td className="px-5 py-3.5 text-right font-medium text-ink">
                {formatMan(v as number)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link
        to="/analyze/funding"
        className="mt-4 inline-block rounded-control px-3 py-2 text-sm text-ink-sub hover:bg-surface"
      >
        금액 고치기
      </Link>
    </Card>
  );

  const costs = (
    <Card
      icon={<IconDoc />}
      title="다음 계산에서 따로 보여 줄 비용"
      subtitle="매입 금액과 섞지 않아요"
    >
      <ul className="space-y-2 text-sm text-ink-sub">
        {['취득세 등 세금', '중개보수', '등기·법무 비용'].map((x) => (
          <li key={x} className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 rounded-full border border-ink-muted/60" />
            <TermText text={x} />
          </li>
        ))}
      </ul>
      <InfoNote className="mt-3">
        비용마다 계산 기준과 출처를 함께 보여 줘요. 지금은 금액을 계산하지 않아요.
      </InfoNote>
    </Card>
  );

  const skipCard = (
    <Card icon={<IconEyeOff />} title="건너뛰는 단계" subtitle="대출을 고르지 않아서 나오지 않아요">
      <ul className="space-y-2">
        {skipped.map((g) => (
          <li
            key={g.key}
            data-testid="skip-group"
            className="flex items-center gap-3 rounded-control bg-surface px-4 py-3 text-sm text-ink-sub"
          >
            <span className="h-4 w-4 rounded-full border border-dashed border-ink-muted/60" />
            {g.label}
            <span className="ml-auto rounded bg-white px-1.5 py-0.5 text-xs text-ink-muted ring-1 ring-border">
              건너뜀
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          set('funding', { loanChoice: 'use' });
          navigate('/analyze/funding/common');
        }}
        className="mt-4 inline-flex items-center gap-2 rounded-control border border-border px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface"
      >
        대출도 함께 볼래요 <IconArrowRight width={16} height={16} />
      </button>
    </Card>
  );

  const compare = (
    <Card
      icon={<IconScale />}
      title="다음 단계에서 비교할 기준"
      subtitle="대출 이자가 없으니 예금·적금 같은 다른 선택지와만 비교해요"
    >
      <ChipGroup
        mode="multi"
        label="비교할 기준"
        columns={3}
        options={COMPARE_WITH}
        value={opp.compareWith ?? []}
        onChange={(v) => set('opportunity', { compareWith: v })}
      />
      <InfoNote className="mt-3">
        비교 금리는 출처와 기준일을 붙여 보여 주고, 주가지수는 과거 연평균(과거 기록)을 기회비용
        화면에서 보여 줘요.
      </InfoNote>
    </Card>
  );

  return (
    <ScreenLayout
      id="S04"
      left={
        <>
          {money}
          {costs}
        </>
      }
      right={
        <>
          {skipCard}
          {compare}
        </>
      }
    />
  );
}
