/**
 * A13d-3c 1회용 초대 코드 — 서버·명령·화면 공용 규칙. 원문은 출력만 하고 저장하지 않는다(SHA-256 해시만 invites 표에).
 * 모양: 헷갈리는 글자(I·L·O·0·1)를 뺀 31글자 중 10자, 보여 줄 때 `ABCDE-FGHJK`. 입력은 대소문자·공백·하이픈을 무시한다.
 */
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_LEN = 10;
/** 만료(서울 2027-01-10 끝) — 테스트 기록 기간과 같다 */
export const INVITE_EXPIRES_AT = '2027-01-10T14:59:59.000Z';
export const INVITE_PER_HOUR = 5;

/** 순수: 입력 → 정규화(대문자, 공백·하이픈 제거). 모양이 아니면 null */
export function normalizeInvite(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.toUpperCase().replace(/[\s-]/g, '');
  if (s.length !== INVITE_LEN) return null;
  for (const c of s) if (!INVITE_ALPHABET.includes(c)) return null;
  return s;
}

/** 보여 줄 때 5-5 */
export const formatInvite = (code: string): string => `${code.slice(0, 5)}-${code.slice(5)}`;

export async function inviteHash(normalized: string): Promise<string> {
  const d = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(`propedia-invite:v1:${normalized}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** 무작위 코드(편향 없는 거부 표본) — 바깥에서 무작위 바이트 함수를 넣을 수 있음(시험) */
export function newInviteCode(randomBytes: (n: number) => Uint8Array = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))): string {
  const max = 256 - (256 % INVITE_ALPHABET.length);
  let out = '';
  while (out.length < INVITE_LEN) {
    for (const b of randomBytes(16)) {
      if (b >= max) continue;
      out += INVITE_ALPHABET[b % INVITE_ALPHABET.length];
      if (out.length === INVITE_LEN) break;
    }
  }
  return out;
}
