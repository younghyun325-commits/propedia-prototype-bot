/**
 * P36 B-3 (선택 기능) 등록함 pdf_url 하나만 받기(D35). 원칙 5: 링크를 따라가거나 목록 페이지를 읽지 않는다.
 *  - 주소 하나에 요청 1번, 실패(네트워크·5xx)면 1초 이상 쉬고 1번만 다시. 다른 곳으로 넘기는 응답(3xx)은 따라가지 않는다.
 *  - 받은 것이 PDF가 아니면(Content-Type이 html·text 등이거나 파일 머리가 %PDF-가 아니면) 저장하지 않는다.
 *  - 요청에는 주소만 실린다(사용자 입력·개인 정보 없음, User-Agent는 일반 이름).
 */
export const FETCH_RETRY_WAIT_MS = 1000;
export const FETCH_USER_AGENT = 'propedia-gosi-fetch';
export const MANUAL_HINT = '직접 내려받아 등록함의 pdf_file 경로에 넣어 주세요';

export type FetchLike = (url: string, init: { redirect: 'manual'; headers: Record<string, string> }) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export type FetchPdfResult = { ok: true; bytes: Uint8Array } | { ok: false; reason: string };

export function looksLikePdf(bytes: Uint8Array, contentType: string | null): string | null {
  const ct = (contentType ?? '').toLowerCase();
  if (/text\/|html|json|xml/.test(ct)) return `PDF가 아니에요(Content-Type ${ct})`;
  const head = new TextDecoder().decode(bytes.subarray(0, 5));
  if (head !== '%PDF-') return 'PDF가 아니에요(파일 머리가 %PDF-가 아님)';
  return null;
}

export async function fetchGosiPdf(
  url: string,
  fetchImpl: FetchLike,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<FetchPdfResult> {
  let last = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await sleep(FETCH_RETRY_WAIT_MS);
    let res: Awaited<ReturnType<FetchLike>>;
    try {
      res = await fetchImpl(url, { redirect: 'manual', headers: { 'User-Agent': FETCH_USER_AGENT } });
    } catch (e) {
      last = `요청 실패(${e instanceof Error ? e.message : String(e)})`;
      continue;
    }
    if (res.status >= 300 && res.status < 400) return { ok: false, reason: `다른 주소로 넘어가요(HTTP ${res.status}) — 따라가지 않았어요` };
    if (res.status >= 500) {
      last = `서버 오류(HTTP ${res.status})`;
      continue;
    }
    if (res.status !== 200) return { ok: false, reason: `받지 못했어요(HTTP ${res.status})` };
    const bytes = new Uint8Array(await res.arrayBuffer());
    const why = looksLikePdf(bytes, res.headers.get('content-type'));
    return why ? { ok: false, reason: why } : { ok: true, bytes };
  }
  return { ok: false, reason: last };
}
