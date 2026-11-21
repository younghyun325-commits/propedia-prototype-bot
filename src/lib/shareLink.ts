/**
 * P41 C-2 상단 바 '공유' 단추: 지금 조건을 조건 링크 v2로 클립보드에 복사한다(누를 때만 이 파일을 받는다 — 첫 화면 묶음에 엔진을 넣지 않음).
 * 담는 것: 링크로 받을 수 있는 칸(돈·대출 빼고) 중 출처가 내가 고름·내가 말함·AI가 추론인 값만(P42d: 추론 까닭 why도 함께)(domain/conditionLink profileToLinkEntries).
 * 주소창·네트워크로 보내지 않는다(클립보드 쓰기만). 링크는 대시보드 주소(`/#c=2.…`).
 */
import { conditionLinkUrl, profileToLinkEntries } from '../domain/conditionLink';
import { ensureProfile } from './conditionProfileStore';

export const SHARE_COPIED_TEXT = '조건 링크를 복사했어요(돈·대출 정보는 넣지 않아요)';
export const SHARE_FAILED_TEXT = '복사하지 못했어요';

/** 지금 조건의 링크(복사하지 않고 주소만) */
export function currentConditionLink(origin: string = window.location.origin): string {
  return conditionLinkUrl(origin, profileToLinkEntries(ensureProfile()));
}

export async function copyConditionLink(): Promise<{ ok: boolean; url: string; text: string }> {
  const url = currentConditionLink();
  try {
    await navigator.clipboard.writeText(url);
    return { ok: true, url, text: SHARE_COPIED_TEXT };
  } catch {
    return { ok: false, url, text: SHARE_FAILED_TEXT };
  }
}
