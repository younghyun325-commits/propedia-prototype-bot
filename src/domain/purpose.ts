/**
 * P53 목적 고르기 기초(D169~D171·D176·D177). 순수 — 앱과 서버 함수(api/mcp)가 같은 정의를 쓴다(브라우저 전용 코드 없음).
 *
 * - 목적 4종: first_home(무주택 실수요자) · move_up(갈아타기 1주택자) · remote_investor(원정 투자자) · unset(아직 안 정함, 기본값).
 * - **목적은 신호등 판정을 바꾸지 않는다**(D171). 판정 입력(섹션·조건 프로필)에 들어가지 않고, 개수 세기 도구(count_matching)도 받지 않는다.
 * - 목적은 활용 방식(listing.use)을 **처음 한 번만** 미리 골라 준다(D176): 사용자가 활용 방식을 직접 바꾼 적이 없을 때만.
 *   first_home·move_up → 'live'(매수 후 실거주), remote_investor → 'jeonse'(매수 후 전세 놓기), unset → 바꾸지 않음.
 *   그 뒤 두 값은 따로 움직인다. 신호등이 달라지는 것은 활용 방식 때문이지 목적 때문이 아니다.
 * - 공유 링크·MCP 조건 링크: 해시 `#c=2.<payload>&purpose=<코드>`(해시라 서버로 가지 않음). unset은 넣지 않는다. 틀린 값은 버린다(받는 쪽 그대로).
 * - 화면 문구는 판단 말 없이 사실만(원칙 4·D170).
 */
import type { UseKind as UseMode } from '../store/analysis';

export const PURPOSES = ['first_home', 'move_up', 'remote_investor', 'unset'] as const;
export type Purpose = (typeof PURPOSES)[number];
/** 링크·MCP에 실을 수 있는 목적(unset 빼고) */
export const SET_PURPOSES = ['first_home', 'move_up', 'remote_investor'] as const satisfies readonly Purpose[];
export const DEFAULT_PURPOSE: Purpose = 'unset';

/** 카드 제목(D169) */
export const PURPOSE_LABEL: Readonly<Record<Purpose, string>> = {
  first_home: '무주택 실수요자',
  move_up: '갈아타기 1주택자',
  remote_investor: '원정 투자자',
  unset: '아직 안 정함',
};
/** 카드 한 줄 설명 */
export const PURPOSE_DESC: Readonly<Record<Purpose, string>> = {
  first_home: '지금 집이 없고 직접 살 집을 찾아요',
  move_up: '집이 1채 있고 옮기거나 넓히려 해요',
  remote_investor: '다른 지역에 살면서 투자 목적으로 봐요',
  unset: '나중에 정할게요',
};

export const isPurpose = (x: unknown): x is Purpose => typeof x === 'string' && (PURPOSES as readonly string[]).includes(x);
/** 저장값 읽기: 4종이 아니면 조용히 unset(경고 띠 없음 — P53 3-1) */
export const normalizePurpose = (x: unknown): Purpose => (isPurpose(x) ? x : DEFAULT_PURPOSE);

/** D176 목적 → 미리 고를 활용 방식(unset은 바꾸지 않음) */
export const PURPOSE_USE: Readonly<Record<Purpose, UseMode | null>> = {
  first_home: 'live',
  move_up: 'live',
  remote_investor: 'jeonse',
  unset: null,
};

/**
 * 목적을 고를 때 맞출 활용 방식(순수). 사용자가 활용 방식을 직접 고른 적이 있거나 unset이면 null(바꾸지 않음).
 * 값이 이미 같아도 돌려준다 — 부르는 쪽이 그 칸을 '답에서 정함'으로 표시한다(첫 방문 팝업이 활용 방식을 다시 묻지 않게).
 */
export function preselectUse(purpose: Purpose, pathTouchedByUser: boolean): UseMode | null {
  if (pathTouchedByUser) return null;
  return PURPOSE_USE[purpose];
}

// ── 링크(해시) ──────────────────────────────

/** 해시 안 매개변수 이름(바꾸지 않음) */
export const PURPOSE_PARAM = 'purpose';

/** 링크 뒤에 붙일 글(`&purpose=…`). unset·틀린 값이면 빈 글 */
export function purposeHashSuffix(p: unknown): string {
  return isPurpose(p) && p !== 'unset' ? `&${PURPOSE_PARAM}=${p}` : '';
}

/**
 * 주소·해시·붙여 넣은 글에서 목적 읽기. 유효한 3종만(unset·틀린 값·없음 → null = 받는 쪽 그대로).
 * `#c=…&purpose=…`·`?purpose=…`·`purpose=…` 모두 받는다.
 */
export function readPurposeParam(input: string | null | undefined): Exclude<Purpose, 'unset'> | null {
  if (!input) return null;
  const m = /(?:^|[#&?\s])purpose=([A-Za-z_]+)/.exec(input);
  const v = m?.[1];
  return v && (SET_PURPOSES as readonly string[]).includes(v) ? (v as Exclude<Purpose, 'unset'>) : null;
}
