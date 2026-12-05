/**
 * DS13 H3-5(D609) 마이크 — 브라우저가 음성 인식(한국어)을 지원할 때만. 인식한 글자를 검색창에 넣기만 한다.
 * 이 코드는 음성·글자를 어디로도 보내지 않는다(서버 호출 없음). 지원 여부 확인은 홈 묶음, 듣기 시작은 누를 때 이 묶음을 받는다.
 */
interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

export function recognitionCtor(w: unknown = typeof window !== 'undefined' ? window : undefined): RecognitionCtor | null {
  if (!w || typeof w !== 'object') return null;
  const o = w as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return o.SpeechRecognition ?? o.webkitSpeechRecognition ?? null;
}

/** 한 번 듣고 인식한 글자를 넘긴다(못 알아들으면 빈 글). 멈추는 함수를 돌려준다 */
export function listenOnce(onText: (text: string) => void, onDone: () => void): () => void {
  const C = recognitionCtor();
  if (!C) {
    onDone();
    return () => {};
  }
  const r = new C();
  r.lang = 'ko-KR';
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.onresult = (e) => {
    const t = e.results[0]?.[0]?.transcript ?? '';
    onText(t.trim());
  };
  r.onerror = () => onDone();
  r.onend = () => onDone();
  try {
    r.start();
  } catch {
    onDone();
  }
  return () => {
    try {
      r.stop();
    } catch {
      /* 이미 멈춤 */
    }
  };
}
