/**
 * A13-3 토스 결제위젯 SDK 받기 — 공식 npm 패키지(@tosspayments/tosspayments-sdk, 스크립트 https://js.tosspayments.com/v2/standard를 불러옴).
 * `/pay/:requestId` 화면이 열릴 때만 동적 import(첫 화면·다른 화면 묶음에 없음 — check:dist). 시험은 가짜로 바꿔 끼운다.
 */
export interface TossWidgets {
  setAmount(a: { currency: 'KRW'; value: number }): Promise<void>;
  renderPaymentMethods(o: { selector: string; variantKey?: string }): Promise<unknown>;
  renderAgreement(o: { selector: string; variantKey?: string }): Promise<unknown>;
  requestPayment(o: { orderId: string; orderName: string; successUrl: string; failUrl: string }): Promise<unknown>;
}
export interface TossPaymentsLike {
  widgets(o: { customerKey: string }): TossWidgets;
}
export type TossLoader = (clientKey: string) => Promise<TossPaymentsLike>;

let override: TossLoader | null = null;

export const loadToss: TossLoader = (clientKey) =>
  override ? override(clientKey) : import('@tosspayments/tosspayments-sdk').then((m) => m.loadTossPayments(clientKey) as unknown as Promise<TossPaymentsLike>);

/** 시험용: SDK를 가짜로 바꿔 끼움(null이면 원래대로) */
export function __setTossLoaderForTest(l: TossLoader | null): void {
  override = l;
}
