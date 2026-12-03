/** 화면끼리 같이 쓰는 작은 조각 */
import TermText, { TermNode } from '../../components/TermText';
import { useState, type ReactNode } from 'react';
import { FEATURES } from '../../config/features';
import { bankLogoFit, bankLogoUrl } from '../../config/bankLogos';
import type { TraceAssumption, TraceWarning } from '../../engine/types';
import { Link } from 'react-router-dom';
import { IconAlert } from '../../components/Icons';
import { InfoNote } from '../../components/form';
import { getScreen } from '../../screens';

/** 계산에 쓴 가정 칩: "기존 신용대출(한도 전액) · 5년·6% 원리금균등" */
export function AssumptionChips({ assumptions }: { assumptions: readonly TraceAssumption[] }) {
  if (assumptions.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1.5" data-testid="assumption-chips">
      {assumptions.map((a) => (
        <span
          key={a.key}
          className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-ink-sub"
          title={a.key}
        >
          가정 · <TermText text={a.label} /> <TermText text={a.value} />
        </span>
      ))}
    </span>
  );
}

/** 카드 하단 경고 모음 */
export function WarningsList({
  warnings,
  testId = 'warnings',
}: {
  warnings: readonly TraceWarning[];
  testId?: string;
}) {
  if (warnings.length === 0) return null;
  return (
    <ul className="mt-4 space-y-1.5 border-t border-border pt-3" data-testid={testId}>
      {warnings.map((w) => (
        <li key={w.code} className="flex gap-2 text-sm leading-6 text-warn-text" data-code={w.code}>
          <IconAlert width={16} height={16} className="mt-1 shrink-0" />
          <span>
            <TermText text={w.message} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 원 크기 기본값(px) — 글자 원·로고 원 모두 h-10 w-10 */
const BANK_AVATAR_SIZE = 40;

/**
 * 상품 카드의 은행 원(P22). 매핑된 로고가 있으면(config/bankLogos.ts, 정규화 후 완전 일치) 흰 원 + 얇은 테두리 + 안쪽 여백 15%에
 * 같은 출처 정적 로고를 넣고, 없거나 불러오기에 실패하거나 스위치(config/features.ts bankLogos)가 꺼져 있으면 은행명 첫 글자 원.
 * 옆에 같은 은행명 글자가 늘 있어 원 전체가 장식(aria-hidden, img alt="")이다. 원 크기·위치는 글자 원과 같다.
 */
export function BankAvatar({ name, size = BANK_AVATAR_SIZE }: { name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const url = FEATURES.bankLogos && !failed ? bankLogoUrl(name) : null;
  const sizeClass = size === BANK_AVATAR_SIZE ? 'h-10 w-10' : '';
  const sizeStyle = size === BANK_AVATAR_SIZE ? undefined : { width: size, height: size };
  if (url && bankLogoFit(name) === 'cover') {
    // P23 cover: 로고 배경색이 원을 꽉 채운다(테두리·여백 없음, 원 크기는 그대로)
    return (
      <span
        aria-hidden
        className={`flex ${sizeClass} shrink-0 overflow-hidden rounded-full`}
        style={sizeStyle}
        data-testid="bank-avatar"
        data-bank-logo={url}
        data-logo-fit="cover"
      >
        <img
          src={url}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }
  if (url) {
    const pad = Math.round(size * 0.15);
    const inner = size - pad * 2;
    return (
      <span
        aria-hidden
        className={`flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-white`}
        style={{ ...sizeStyle, padding: pad }}
        data-testid="bank-avatar"
        data-bank-logo={url}
        data-logo-fit="contain"
      >
        <img
          src={url}
          alt=""
          width={inner}
          height={inner}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }
  const first =
    name
      .replace(/^\(주\)|^㈜|^주식회사\s*/, '')
      .trim()
      .charAt(0) || '?';
  return (
    <span
      aria-hidden
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary-ink`}
      style={sizeStyle}
      data-testid="bank-avatar"
    >
      {first}
    </span>
  );
}

/** 라벨·값 한 줄(표 모양 카드) */
export function KV({
  label,
  value,
  sub,
  testId,
  tone,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  testId?: string;
  tone?: 'warn' | 'primary';
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-3.5 last:border-b-0">
      <div className="min-w-0">
        <p className={`text-sm ${tone === 'warn' ? 'text-warn-dot' : 'text-ink-sub'}`}>
          <TermNode inline>{label}</TermNode>
        </p>
        {sub && (
          <p className="mt-0.5 text-sm text-ink-muted">
            <TermNode>{sub}</TermNode>
          </p>
        )}
      </div>
      <p
        className={`shrink-0 text-right text-sm font-medium ${
          tone === 'warn' ? 'text-warn-dot' : tone === 'primary' ? 'text-primary-ink' : 'text-ink'
        }`}
        data-testid={testId}
      >
        <TermNode>{value}</TermNode>
      </p>
    </div>
  );
}

export function KVBox({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <div className="overflow-hidden rounded-card ring-1 ring-border" data-testid={testId}>
      {children}
    </div>
  );
}

/** 기본 금리 출처 칩: 한국은행 최신 평균 / 직접 입력 / 금리 수집 전 예시 */
export function RateSourceChip({
  source,
  month,
}: {
  source: 'override' | 'latest' | 'assumption';
  /** YYYY-MM */
  month?: string | null;
}) {
  const text =
    source === 'override'
      ? '직접 입력'
      : source === 'latest' && month
        ? `한국은행 · ${month.slice(0, 4)}년 ${Number(month.slice(5, 7))}월 신규취급 평균`
        : '예시 값 · 금리 수집 전';
  return (
    <span
      className={`rounded border px-2 py-0.5 text-xs ${
        source === 'latest'
          ? 'border-border bg-surface text-ink-sub'
          : 'border-warn-border bg-warn-bg text-warn-text'
      }`}
      data-testid="rate-source"
    >
      {text}
    </span>
  );
}

/** S09 계산이 끝나지 않았을 때 */
export function FundingFirstNote({ missing }: { missing: string[] }) {
  const s09 = getScreen('S09');
  return (
    <InfoNote testId="funding-first">
      기회비용은 S09에서 정한 매입가와 대출로 계산해요. 먼저 {missing.join(', ')}을(를) 채워 주세요.{' '}
      <Link to={s09.path} className="text-primary-ink underline">
        {s09.navLabel}로 가기
      </Link>
    </InfoNote>
  );
}
