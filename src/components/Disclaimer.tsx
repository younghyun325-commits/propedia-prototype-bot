export const DISCLAIMER_TEXT =
  '공공데이터와 입력하신 값으로 계산한 참고용 정보입니다. 실제 대출 한도·금리는 금융회사 심사로, 거래 가격은 시장에서 정해집니다. 투자·법률 판단의 근거가 아니며, 특정 상품·지역의 가입이나 매수를 권하지 않습니다.';

export default function Disclaimer({ className = '' }: { className?: string }) {
  return (
    <p role="note" className={`text-xs leading-5 text-ink-muted ${className}`}>
      {DISCLAIMER_TEXT}
    </p>
  );
}
