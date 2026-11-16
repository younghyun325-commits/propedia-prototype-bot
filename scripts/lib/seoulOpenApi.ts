/**
 * P18 서울 열린데이터광장 OpenAPI(openapi.seoul.go.kr:8088) 전체 받기. 한 번에 1,000건, 요청 간격·재시도는 scripts/lib/http.
 * 키는 SEOUL_OPEN_DATA_KEY(.env.local, scripts 전용). 오류 메시지에서 키를 가린다.
 */
import { fetchJson } from './http';

export const SEOUL_API_BASE = 'http://openapi.seoul.go.kr:8088';
export const SEOUL_PAGE = 1000;

interface Body {
  list_total_count?: number;
  RESULT?: { CODE?: string; MESSAGE?: string };
  row?: Record<string, unknown>[];
}

export async function seoulFetchAll(
  service: string,
  key: string,
  onPage?: (got: number, total: number) => void,
): Promise<{ total: number; rows: Record<string, unknown>[] }> {
  const rows: Record<string, unknown>[] = [];
  let total = Infinity;
  for (let start = 1; start <= total; start += SEOUL_PAGE) {
    const end = start + SEOUL_PAGE - 1;
    const url = `${SEOUL_API_BASE}/${key}/json/${service}/${start}/${end}/`;
    const json = (await fetchJson(url, {
      label: `서울 열린데이터광장 ${service}`,
      secrets: [key],
      check: (b) => {
        const v = (b as Record<string, Body>)[service];
        if (!v) {
          const r = (b as { RESULT?: { CODE?: string; MESSAGE?: string } }).RESULT;
          throw new Error(`응답에 ${service}가 없어요: ${r?.CODE ?? ''} ${r?.MESSAGE ?? ''}`);
        }
        if (v.RESULT?.CODE !== 'INFO-000')
          throw new Error(`${v.RESULT?.CODE} ${v.RESULT?.MESSAGE ?? ''}`);
      },
    })) as Record<string, Body>;
    const v = json[service]!;
    total = v.list_total_count ?? 0;
    rows.push(...(v.row ?? []));
    onPage?.(rows.length, total);
  }
  if (rows.length !== total) throw new Error(`${service}: ${total}건 중 ${rows.length}건만 받았어요`);
  return { total, rows };
}
