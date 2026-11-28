import { Link } from 'react-router-dom';
import { DISCLAIMER_MORE_LABEL, DISCLAIMER_MORE_LINES } from '../lib/disclaimerCopy';
import TermText from './TermText';

export const DISCLAIMER_TEXT =
  '공공데이터와 입력하신 값으로 계산한 참고용 정보입니다. 실제 대출 한도·금리는 금융회사 심사로, 거래 가격은 시장에서 정해집니다. 투자·법률 판단의 근거가 아니며, 특정 상품·지역의 가입이나 매수를 권하지 않습니다.';

/** P19 F 자료 출처 화면 링크 문구(푸터·사이드바 하단) */
export const SOURCES_LINK_TEXT = '자료 출처·이용 조건';

export default function Disclaimer({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <p role="note" className="text-xs leading-5 text-ink-muted">
        {DISCLAIMER_TEXT}
      </p>
      <details className="text-xs leading-5 text-ink-muted" data-testid="disclaimer-more">
        <summary className="cursor-pointer underline">{DISCLAIMER_MORE_LABEL}</summary>
        {DISCLAIMER_MORE_LINES.map((line) => (
          <p key={line}>
            <TermText text={line} />
          </p>
        ))}
      </details>
      <Link to="/sources" className="text-xs text-ink-muted underline" data-testid="footer-sources-link">
        {SOURCES_LINK_TEXT}
      </Link>
    </div>
  );
}
