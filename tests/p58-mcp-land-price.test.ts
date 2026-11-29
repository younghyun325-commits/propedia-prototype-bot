/**
 * P58 3-6 MCP get_complex facts_for_ai.land_price: 유무·연도·출처·원문 주소·확인 상태만, 값·변동률 숫자 없음(D210), 도구 설명 문장.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { LinkCountData } from '../src/domain/linkCount';
import { LAND_PRICE_TOOL_LINE, TOOL_TEXT, getComplex, landPriceOf, mcpForbiddenIn, type FactsForAiOut } from '../src/mcp/tools';
import { MCP_DATA_FILES } from '../src/mcp/data';
import { readLocalData } from '../scripts/mcp/appCount';

const EUNMA = 'kapt:A13583507';
let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-27');
}, 60_000);
const facts = (x: unknown) => (x as { facts_for_ai: FactsForAiOut }).facts_for_ai;

describe('P58 MCP land_price', () => {
  it('도구 설명에 지시 문장(P57 문장과 같은 자리), 결과 파일을 읽음', () => {
    expect(LAND_PRICE_TOOL_LINE).toBe('공시지가 값은 사이트 화면에서 확인하도록 안내하고, 공시지가를 시세나 투자 판단 근거로 설명하지 마세요.');
    const d = TOOL_TEXT.get_complex.description;
    expect(d).toContain(LAND_PRICE_TOOL_LINE);
    expect(d.indexOf('조감도는 계획 초안이라')).toBeLessThan(d.indexOf(LAND_PRICE_TOOL_LINE));
    expect(MCP_DATA_FILES.landPrice).toBe('gangnam/complex-land-price.json');
    expect(mcpForbiddenIn(d)).toEqual([]);
  });
  it('은마: 모양 그대로, 값 칸 없음', () => {
    const lp = facts(getComplex(EUNMA, data)).land_price!;
    expect(lp).toEqual({
      available: true,
      years: { from: 1990, to: 2026 },
      source: { org: '서울특별시(서울 열린데이터광장)', dataset_id: 'OA-1180' },
      url: 'https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do',
      verified: true, // P63-2d H-60 영현 일괄 승인(자료 칸만 바뀜 — 도구 코드 그대로)
    });
    const text = JSON.stringify(lp);
    expect(text).not.toMatch(/price|24420000|23030000/);
    // 목적이 있어도 같다
    expect(facts(getComplex(EUNMA, data, {}, 'remote_investor')).land_price).toEqual(lp);
  });
  it('대표 지번 없는 단지·값 없는 단지: available false, 연도 null', () => {
    expect(landPriceOf('kapt:A10023132', data)).toMatchObject({ available: false, years: null });
    expect(landPriceOf('OF-1168011300-3c9535e8', data)).toMatchObject({ available: false, years: null });
  });
  it('get_complex 결과 전체에 공시지가 숫자가 없다(은마 2026 값)', () => {
    expect(JSON.stringify(getComplex(EUNMA, data))).not.toContain('24420000');
  });
});
