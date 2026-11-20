/** P24 B-2 '내 돈' 세 개념 정의(작은 글씨 한 번, S09 도우미·S10 위쪽). 문장은 config/glossary.ts 한 곳 */
import { MONEY_CONCEPTS, MONEY_CONCEPT_ORDER } from '../config/glossary';
import TermText from './TermText';

export default function MoneyTermsNote({ testId = 'money-terms' }: { testId?: string }) {
  return (
    <p className="text-xs text-ink-muted" data-testid={testId}>
      {MONEY_CONCEPT_ORDER.map((k, i) => (
        <span key={k}>
          {i > 0 ? ' · ' : ''}
          <span className="font-medium text-ink">
            <TermText text={MONEY_CONCEPTS[k].name} />
          </span>
          :{' '}
          <TermText text={MONEY_CONCEPTS[k].definition} />
        </span>
      ))}
    </p>
  );
}
