/**
 * 국토교통부 실거래가 API(XML) 응답 파서. 응답 구조가 평평해서(response > header, body > items > item > 필드)
 * 의존성 없이 정규식으로 읽는다. 순수 함수.
 */

export interface RtmsPage {
  resultCode: string;
  resultMsg: string;
  totalCount: number;
  pageNo: number;
  numOfRows: number;
  items: Record<string, string>[];
}

/** 활용신청을 안 했거나 승인 전이라 거절된 응답. 그 서비스만 건너뛴다. */
export class PermissionDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermissionDeniedError';
  }
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
};

export function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)));
}

function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? decodeXml(m[1]!) : null;
}

/** 권한·키 오류 문구(data.go.kr 게이트웨이 응답) */
const PERMISSION_RE =
  /SERVICE_KEY_IS_NOT_REGISTERED|SERVICE ACCESS DENIED|UNREGISTERED|NOT_REGISTERED|Unauthorized|등록되지 않은|활용신청|승인/i;

export function parseRtmsXml(text: string, label: string): RtmsPage {
  const body = text.trim();
  if (!body.startsWith('<')) {
    if (PERMISSION_RE.test(body))
      throw new PermissionDeniedError(`${label}: ${body.slice(0, 120)}`);
    throw new Error(`${label}: XML이 아닌 응답: ${body.slice(0, 120)}`);
  }
  // 게이트웨이 오류: <OpenAPI_ServiceResponse><cmmMsgHeader>…<returnAuthMsg>…
  const authMsg = tag(body, 'returnAuthMsg') ?? tag(body, 'errMsg');
  if (authMsg !== null && tag(body, 'resultCode') === null) {
    const reason = tag(body, 'returnReasonCode') ?? '';
    const msg = `${label}: ${authMsg.trim()} ${reason}`.trim();
    if (PERMISSION_RE.test(authMsg) || reason === '20' || reason === '30') {
      throw new PermissionDeniedError(msg);
    }
    throw new Error(msg);
  }
  const resultCode = (tag(body, 'resultCode') ?? '').trim();
  const resultMsg = (tag(body, 'resultMsg') ?? '').trim();
  if (resultCode !== '000' && resultCode !== '00') {
    const msg = `${label}: resultCode ${resultCode} ${resultMsg}`.trim();
    if (PERMISSION_RE.test(resultMsg)) throw new PermissionDeniedError(msg);
    throw new Error(msg);
  }
  const items: Record<string, string>[] = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/g;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(body))) {
    const rec: Record<string, string> = {};
    const fieldRe = /<([A-Za-z][\w]*)>([\s\S]*?)<\/\1>|<([A-Za-z][\w]*)\s*\/>/g;
    let f: RegExpExecArray | null;
    while ((f = fieldRe.exec(m[1]!))) {
      if (f[1]) rec[f[1]] = decodeXml(f[2]!);
      else if (f[3]) rec[f[3]] = '';
    }
    items.push(rec);
  }
  return {
    resultCode,
    resultMsg,
    totalCount: Number(tag(body, 'totalCount') ?? items.length),
    pageNo: Number(tag(body, 'pageNo') ?? 1),
    numOfRows: Number(tag(body, 'numOfRows') ?? items.length),
    items,
  };
}
