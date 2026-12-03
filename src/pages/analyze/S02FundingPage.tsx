import {
  Card,
  ChipGroup,
  FieldLabel,
  InfoNote,
  MoneyInput,
  OptionCardGroup,
} from '../../components/form';
import { IconBank, IconListCheck, IconPiggy, IconWallet } from '../../components/Icons';
import { buildPath, skippedScreens } from '../../engine/flow';
import type { LoanType } from '../../engine/flow';
import { STEP_INFO } from '../../config/stepInfo';
import { formatMan } from '../../lib/money';
import { useAnalysisStore, type FundingInput } from '../../store/analysis';
import { assetsTotalOf } from '../../engine/conditions/fields';
import { fundingDetailPatch } from '../../lib/conditionProfileStore';
import ScreenLayout from './ScreenLayout';
import { ASSETS_TOTAL_LABEL } from '../../config/glossary';
import TermText from '../../components/TermText';
import { LOAN_MAP_NOTE } from '../../lib/conditionCopy';

const LOAN_TYPES: { value: LoanType; label: string; exclusive?: boolean }[] = [
  { value: 'mortgage', label: '주택담보대출' },
  { value: 'credit', label: '신용대출' },
  { value: 'unknown', label: '아직 모르겠어요', exclusive: true },
];

export default function S02FundingPage() {
  const f = useAnalysisStore((s) => s.funding);
  const set = useAnalysisStore((s) => s.setSection);
  // P31 세부를 고치면 질문 3개에서 고른 합계(고정 안 함)는 지우고 세부의 합을 쓴다
  const setF = (patch: Partial<FundingInput>) => set('funding', fundingDetailPatch(patch));
  // 계산에 쓰는 보유 자산(합계): 합계 직접 값(질문 3개·조건 칩) → 세부의 합
  const equity = assetsTotalOf({ funding: f }) ?? 0;

  const flow = { loanChoice: f.loanChoice, loanTypes: f.loanTypes };
  const path = buildPath(flow);
  const after = path.screens.slice(path.screens.indexOf('S02') + 1).filter((id) => {
    const n = Number(id.slice(1));
    return n <= 9;
  });
  const skipped = skippedScreens(flow).filter((id) => Number(id.slice(1)) <= 9);

  const assets = (
    <Card icon={<IconWallet />} title="투자 가능 재산" subtitle="만 원 단위로 적어요">
      <div className="space-y-5">
        <MoneyInput
          id="cash"
          label="보유 현금·예금"
          value={f.cashMan}
          onChange={(v) => setF({ cashMan: v })}
        />
        <MoneyInput
          id="disposable"
          label="처분할 자산"
          optional
          value={f.disposableAssetsMan}
          onChange={(v) => setF({ disposableAssetsMan: v })}
          hint="주식·펀드·코인처럼 팔아서 쓸 금액"
        />
        <MoneyInput
          id="returning"
          label="기존 집을 팔거나 보증금을 돌려받을 금액"
          optional
          value={f.returningDepositMan}
          onChange={(v) => setF({ returningDepositMan: v })}
          hint="들어오는 날짜가 정해져 있을 때만 적어요"
        />
        <div className="flex items-center justify-between rounded-card bg-primary-soft-gradient px-6 py-5">
          <span className="text-sm font-medium text-primary-ink">
            <TermText text={ASSETS_TOTAL_LABEL} inline />
          </span>
          <strong className="text-2xl font-bold text-primary-ink" data-testid="equity-total">
            {formatMan(equity)}
          </strong>
        </div>
      </div>
    </Card>
  );

  const loan = (
    <Card
      icon={<IconBank />}
      title="대출을 함께 쓸까요?"
      subtitle="고르는 쪽에 따라 다음 단계가 달라져요"
    >
      <OptionCardGroup
        label="대출을 함께 볼지"
        columns={2}
        value={f.loanChoice}
        onChange={(v) => setF({ loanChoice: v })}
        options={[
          {
            value: 'use',
            label: '대출도 함께 볼래요',
            description: '자기자본 + 대출금',
            icon: <IconBank />,
          },
          {
            value: 'none',
            label: '대출 없이 할래요',
            description: '자기자본만으로 계산해요',
            icon: <IconPiggy />,
          },
        ]}
      />
      {/* P46 D112: 대출은 지도에서 늘 계산해 파랑으로 보인다(이 선택은 이 계산 화면에만 쓰임) */}
      <p className="mt-2 text-xs text-ink-muted" data-testid="s02-loan-map-note">
        {LOAN_MAP_NOTE}
      </p>
      {f.loanChoice === 'use' && (
        <div className="mt-5">
          <FieldLabel id="loan-types-label">어떤 대출을 생각하세요? (여러 개 가능)</FieldLabel>
          <ChipGroup
            mode="multi"
            label="대출 종류"
            labelledBy="loan-types-label"
            columns={3}
            options={LOAN_TYPES}
            value={f.loanTypes ?? []}
            onChange={(v) => setF({ loanTypes: v })}
          />
          <InfoNote className="mt-3">
            둘 다 고르면 대출 종류마다 필요한 정보를 따로 묻고, 한도를 나눠서 보여 줘요
          </InfoNote>
        </div>
      )}
    </Card>
  );

  const nextSteps =
    f.loanChoice === 'none' ? (
      <Card
        icon={<IconListCheck />}
        title="건너뛰는 단계"
        subtitle="대출을 고르지 않아서 나오지 않아요"
        testId="next-steps"
      >
        <ol className="space-y-3">
          {skipped.map((id) => (
            <li key={id} className="flex items-center gap-3 text-sm text-ink-muted">
              <span className="h-2 w-2 rounded-full bg-ink-muted/30" />
              <TermText text={STEP_INFO[id]?.label ?? ''} />
              <span className="ml-auto rounded bg-surface px-1.5 py-0.5 text-xs ring-1 ring-border">
                건너뜀
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ink-muted">
          이어서: <TermText text={after.map((id) => STEP_INFO[id]?.label).join(' → ')} />
        </p>
      </Card>
    ) : (
      <Card
        icon={<IconListCheck />}
        title="이어서 입력할 것"
        subtitle={
          f.loanChoice === 'use' ? '대출을 함께 볼 때 나와요' : '대출을 함께 볼지 고르면 정해져요'
        }
        testId="next-steps"
      >
        {path.pendingAfter ? (
          <p className="text-sm text-ink-muted">
            대출을 함께 볼지 고르면 이어서 입력할 단계가 정해져요.
          </p>
        ) : (
          <ol className="space-y-4">
            {after.map((id, i) => (
              <li key={id} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-xs text-ink-sub ring-1 ring-border">
                  {i + 1}
                </span>
                <span>
                  <span className="block text-sm font-medium text-ink">
                    <TermText text={STEP_INFO[id]?.label ?? ''} />
                  </span>
                  <span className="block text-sm text-ink-muted">
                    <TermText text={STEP_INFO[id]?.detail ?? ''} />
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    );

  return (
    <ScreenLayout
      id="S02"
      left={assets}
      right={
        <>
          {loan}
          {nextSteps}
        </>
      }
    />
  );
}
