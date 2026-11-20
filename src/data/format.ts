/** 사람이 읽는 표기. 순수 함수. */
import type { Rule } from './types';

/** 만 원 → "1억 2,000만", "6억", "9,000만" */
export function formatManWon(man: number): string {
  const eok = Math.floor(man / 10000);
  const rest = man % 10000;
  const parts: string[] = [];
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (rest > 0 || eok === 0) parts.push(`${rest.toLocaleString('ko-KR')}만`);
  return parts.join(' ');
}

/** 0.4 → "40%", 0.536 → "53.6%" */
export function formatRatio(ratio: number): string {
  const pct = Math.round(ratio * 1000) / 10;
  return `${pct}%`;
}

/** 'YYYY-MM-DD' → 'YYYY.MM.DD' */
export function formatDate(ymd: string): string {
  return ymd.replaceAll('-', '.');
}

/** ISO 시각 → 한국 시간 기준 'YYYY.MM.DD' */
export function formatIsoDateKst(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}.${get('month')}.${get('day')}`;
}

/** 오늘 날짜(한국 시간) 'YYYY-MM-DD' */
export function todayKst(now: Date = new Date()): string {
  return formatIsoDateKst(now.toISOString()).replaceAll('.', '-');
}

export function formatRuleValue(rule: Rule): string {
  if (rule.value === null) return '값 없음';
  switch (rule.unit) {
    case 'ratio':
      return formatRatio(rule.value.ratio);
    case 'pp':
      return `+${rule.value.pp.toFixed(1)}%p`;
    case 'man_won': {
      const bands = rule.value.bands;
      return bands
        .map((b, i) => {
          const prev = i > 0 ? bands[i - 1] : undefined;
          const range =
            b.max_price_man === null
              ? `${formatManWon(prev?.max_price_man ?? 0)} 초과`
              : `${formatManWon(b.max_price_man)} 이하`;
          return `${range} ${formatManWon(b.cap_man)}`;
        })
        .join(' · ');
    }
    case 'blocked':
      return `제한: ${rule.value.message}`;
    case 'assumption':
      return `${rule.value.term_months}개월 · 연 ${(rule.value.rate * 100).toFixed(1)}% · 원리금균등`;
    case 'region_codes': {
      const sido = rule.value.sido.map((c) => (c === '11' ? '서울(11)' : c)).join(', ');
      return `시도 ${sido || '없음'} · 추가 시군구 ${rule.value.sgg_extra.length}곳`;
    }
    case 'text':
      return rule.value.text;
    case 'years':
      return `${rule.value.years}년`;
    case 'meters':
      return `${rule.value.m}m`;
  }
}

export function formatPeriod(rule: Pick<Rule, 'effective_from' | 'effective_to'>): string {
  return `${formatDate(rule.effective_from)} ~ ${rule.effective_to ? formatDate(rule.effective_to) : '현재'}`;
}

/** 저장 시각 → "방금", "3분 전", "14:05" */
export function formatSavedAgo(updatedAt: number | null, now: number = Date.now()): string | null {
  if (updatedAt === null) return null;
  const diff = Math.max(0, now - updatedAt);
  if (diff < 60_000) return '방금';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}분 전`;
  const d = new Date(updatedAt);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
