/**
 * DS13 홈 작은 규칙 모음(부품 파일은 부품만 내보내게 — 빠른 새로 고침 규칙).
 */
import pricing from '../../../data/pay/pricing.json';
import { plainHome } from '../../../copy/plainHome';
import { TOTAL } from '../steps';

const H = plainHome;

/**
 * 홈을 늘 보여 주는 주소(src/ui/navItems HOME_HREF와 같은 값 — tests/ds13/home이 대조). 홈 묶음이 navItems를 직접 가져오면
 * 그 모듈이 따로 떨어져 `/` 첫 묶음의 미리 받기 목록이 한 칸 늘어서(+12바이트) 여기 따로 둔다(D604).
 */
export const HOME_PATH = '/?home=1';

/** 시작 카드 둘(못 정함) — 카드 전체가 링크 */
export const HOME_WAYS = [
  { key: 'start', to: '/start' },
  { key: 'import', to: '/import' },
] as const;

/** "N가지 질문, 3분이면 끝나요" — N은 질문 화면의 실제 질문 수(steps.TOTAL, D612) */
export const questionsLine = (): string => H.questionsLine.replace('{n}', String(TOTAL));

/** "1곳 ○,○○○원" — 금액은 pricing.json */
export const homePriceText = (): string => `${H.priceUnit} ${pricing.unit_price_per_item.toLocaleString('ko-KR')}원`;

/** DS13-F F5(D615) 마이크 안내를 본 적 있는지(저장 v19 밖 별도 키 — 읽기·쓰기 실패면 안내를 다시 보여 줌) */
export const VOICE_NOTE_KEY = 'propedia-voice-note-seen';
export function voiceNoteSeen(): boolean {
  try {
    return globalThis.localStorage?.getItem(VOICE_NOTE_KEY) === '1';
  } catch {
    return false;
  }
}
export function markVoiceNoteSeen(): void {
  try {
    globalThis.localStorage?.setItem(VOICE_NOTE_KEY, '1');
  } catch {
    /* 저장소 없음 — 다음에 한 번 더 보임 */
  }
}

/** 기기 브라우저가 음성 인식을 지원하는지(지원하지 않으면 마이크를 숨김 — D609) */
export const hasVoice = (): boolean => typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
