/**
 * A13-3 토스 결제위젯 v2 순수 규칙(테스트 키만 — H-73). 공식 문서 확인은 docs/pivot/TOSS_NOTES.md.
 * - customerKey = 'cu_' + SHA-256(사용자 id) 앞 32자(원래 id·이메일을 결제사에 보내지 않음, 문서 22~255자·허용 문자 안)
 * - 클라이언트 키가 `test_`로 시작하지 않으면 위젯을 띄우지 않는다(S7 — 화면도 한 번 더 막음)
 * - 성공 주소 쿼리(paymentKey·orderId·amount)는 읽은 뒤 화면이 바로 지운다(주소창·방문 기록에 결제 키가 남지 않게)
 */
export const PAY_PATHS = { pay: '/pay/:requestId', success: '/pay/success', fail: '/pay/fail' } as const;

/** 실패·취소 화면이 돌아갈 요청 id를 잠시 둠(id만 — 금액·키 없음, 탭이 닫히면 사라짐) */
export const PAY_RID_KEY = 'propedia-pay-rid';

export const isTestClientKey = (k: unknown): k is string => typeof k === 'string' && k.startsWith('test_');

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function customerKeyOf(userId: string): Promise<string> {
  const d = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId));
  return `cu_${hex(d).slice(0, 32)}`;
}

const ORDER_ID = /^pb_[A-Za-z0-9]{32}$/;
const PAYMENT_KEY = /^[A-Za-z0-9_-]{1,200}$/;

/** 순수: 성공 주소 쿼리 → 확인에 보낼 값(모양이 틀리면 null) */
export function successParams(search: string): { paymentKey: string; orderId: string; amount: number } | null {
  const p = new URLSearchParams(search);
  const paymentKey = p.get('paymentKey') ?? '';
  const orderId = p.get('orderId') ?? '';
  const amount = Number(p.get('amount'));
  if (!PAYMENT_KEY.test(paymentKey) || !ORDER_ID.test(orderId) || !Number.isInteger(amount) || amount <= 0) return null;
  return { paymentKey, orderId, amount };
}

/** 순수: 실패 주소 쿼리 → 코드(영대문자·숫자·밑줄만, 아니면 UNKNOWN)와 짧은 메시지(100자, 글자만) */
export function failParams(search: string): { code: string; message: string } {
  const p = new URLSearchParams(search);
  const raw = p.get('code') ?? '';
  const code = /^[A-Z0-9_]{1,64}$/.test(raw) ? raw : 'UNKNOWN';
  const message = [...(p.get('message') ?? '')]
    .filter((ch) => ch.charCodeAt(0) >= 0x20 && ch !== '<' && ch !== '>')
    .join('')
    .slice(0, 100);
  return { code, message };
}

export const TOSS_COPY = {
  title: '테스트 결제',
  notice: '테스트 결제예요. 실제 돈은 나가지 않아요.',
  pay: '테스트 결제하기',
  loading: '결제 화면을 준비하고 있어요…',
  notReady: '결제 준비 중이에요.',
  failed: '결제 화면을 열지 못했어요. 잠시 뒤 다시 해 주세요.',
  confirming: '결제를 확인하고 있어요…',
  confirmFailed: '결제를 확인하지 못했어요. 내 확인 요청에서 다시 시도해 주세요.',
  failTitle: '결제가 끝나지 않았어요',
  back: '내 확인 요청으로',
} as const;
