/** P5 파서: 실거래 XML 5종, K-apt, 브이월드, PNU, 공시가격 파일 (픽스처는 2026-11-14 실제 응답에서 자름) */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PermissionDeniedError, parseRtmsXml } from '../scripts/gangnam/xml';
import {
  bjdCodeOf,
  cleanAmount,
  contractDate,
  isCancelled,
  makeBjdLookup,
  missingFields,
  normalizeAptTrades,
  normalizeOfficetelTrades,
  normalizePresale,
  normalizeRents,
  presaleKind,
  recentMonths,
  stableId,
  dedupeIds,
} from '../scripts/gangnam/molit';
import { formatJibun, jibunsFromAddress, makePnu, parseJibun, pnuOf } from '../scripts/gangnam/pnu';
import { checkGateway, kaptBody, mapBasis, mapListItem } from '../scripts/gangnam/kapt';
import { VworldKeyError, outsideGangnam, parseGeocode } from '../scripts/gangnam/vworld';
import {
  areaBucket,
  findColumns,
  floorFromHo,
  parseOfficialCsv,
  summarizeOfficial,
} from '../scripts/gangnam/official';

const FIX = path.resolve(__dirname, 'fixtures');
const xml = (f: string) => parseRtmsXml(fs.readFileSync(path.join(FIX, 'molit', f), 'utf8'), f);
const json = (f: string) => JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8')) as unknown;
const BJD = [
  { code: '1168010100', name: '역삼동' },
  { code: '1168010300', name: '개포동' },
  { code: '1168010400', name: '청담동' },
  { code: '1168010500', name: '삼성동' },
  { code: '1168010600', name: '대치동' },
  { code: '1168010700', name: '신사동' },
  { code: '1168010800', name: '논현동' },
  { code: '1168011000', name: '압구정동' },
  { code: '1168011100', name: '세곡동' },
  { code: '1168011200', name: '자곡동' },
  { code: '1168011300', name: '율현동' },
  { code: '1168011400', name: '일원동' },
  { code: '1168011500', name: '수서동' },
  { code: '1168011800', name: '도곡동' },
];
const lookup = makeBjdLookup(BJD);

describe('값 변환', () => {
  it('금액: 쉼표·공백 제거, 빈 값은 null', () => {
    expect(cleanAmount('335,000')).toBe(335000);
    expect(cleanAmount(' 1,200 ')).toBe(1200);
    expect(cleanAmount('0')).toBe(0);
    expect(cleanAmount(' ')).toBeNull();
    expect(cleanAmount(undefined)).toBeNull();
    expect(cleanAmount('12만')).toBeNull();
  });

  it('계약일 조합(YYYY-MM-DD)과 잘못된 날짜', () => {
    expect(contractDate('2026', '9', '5')).toBe('2026-09-05');
    expect(contractDate('2026', '12', '31')).toBe('2026-12-31');
    expect(contractDate('2026', '13', '1')).toBeNull();
    expect(contractDate('', '9', '5')).toBeNull();
  });

  it('bjd_code 10자리 = sggCd 5자리 + umdCd 5자리', () => {
    expect(bjdCodeOf('11680', '10600')).toBe('1168010600');
    expect(bjdCodeOf('11680', '10600')).toHaveLength(10);
    expect(bjdCodeOf('11680', '106')).toBeNull();
  });

  it('해제: 해제사유발생일(cdealDay)이 있으면 true', () => {
    expect(isCancelled({ cdealDay: '26.09.21', cdealType: 'O' })).toBe(true);
    expect(isCancelled({ cdealDay: ' ', cdealType: ' ' })).toBe(false);
    expect(isCancelled({})).toBe(false);
  });

  it('기간: 오늘 기준 최근 36개월(이번 달 포함)', () => {
    const m = recentMonths('2026-11-14', 36);
    expect(m).toHaveLength(36);
    expect(m[0]).toBe('2023-12');
    expect(m[35]).toBe('2026-11');
    expect(recentMonths('2026-01-10', 2)).toEqual(['2025-12', '2026-01']);
  });

  it('trade_id: 같은 입력이면 같은 해시, 겹치면 -2', () => {
    expect(stableId(['a', 1, null])).toBe(stableId(['a', 1, null]));
    expect(stableId(['a', 1])).not.toBe(stableId(['a', 2]));
    const rows = [{ trade_id: 'x' }, { trade_id: 'x' }, { trade_id: 'y' }];
    expect(dedupeIds(rows)).toBe(1);
    expect(rows.map((r) => r.trade_id)).toEqual(['x', 'x-2', 'y']);
  });
});

describe('PNU', () => {
  it('부번 있음 / 부번 없음 / 산 지번 / "894-"', () => {
    expect(pnuOf('1168010600', '1014-3')).toBe('1168010600110140003');
    expect(pnuOf('1168010600', '506')).toBe('1168010600105060000');
    expect(pnuOf('1168011500', '산12-1')).toBe('1168011500200120001');
    expect(pnuOf('1168011500', '산 12')).toBe('1168011500200120000');
    expect(pnuOf('1168010600', '894-')).toBe('1168010600108940000');
    expect(pnuOf('1168010600', '')).toBeNull();
    expect(parseJibun('12블럭')).toBeNull();
    expect(makePnu('1168010100', { san: false, main: 795, sub: 41 })).toHaveLength(19);
    expect(formatJibun({ san: true, main: 12, sub: 0 })).toBe('산12');
  });

  it('K-apt 주소의 지번: 대표 + 보조(쉼표), 단지명 속 숫자는 읽지 않는다', () => {
    expect(
      jibunsFromAddress('서울특별시 강남구 역삼동 795-41 역삼동월드메르디앙아파트', '역삼동').map(
        formatJibun,
      ),
    ).toEqual(['795-41']);
    expect(
      jibunsFromAddress('서울특별시 강남구 개포동 12, 13-2 개포자이 2차', '개포동').map(
        formatJibun,
      ),
    ).toEqual(['12', '13-2']);
    expect(
      jibunsFromAddress('서울특별시 강남구 대치동 894- 현대썬앤빌테헤란', '대치동').map(
        formatJibun,
      ),
    ).toEqual(['894']);
    expect(
      jibunsFromAddress('서울특별시 강남구 수서동 산 5 외 2필지', '수서동').map(formatJibun),
    ).toEqual(['산5']);
  });
});

describe('실거래 XML', () => {
  it('아파트 매매(상세): 필드 확인, 정규화, 해제·직거래', () => {
    const p = xml('apt-trade-202609.xml');
    expect(p.resultCode).toBe('000');
    expect(missingFields('apt-trade', p.items)).toEqual([]);
    const n = normalizeAptTrades(p.items);
    expect(n.skipped).toEqual([]);
    expect(n.rows).toHaveLength(p.items.length);
    const r = n.rows[0]!;
    expect(r.trade_kind).toBe('sale');
    expect(r.property_type).toBe('apt');
    expect(r.bjd_code).toMatch(/^11680\d{5}$/);
    expect(r.pnu).toMatch(/^\d{19}$/);
    expect(r.contract_date).toMatch(/^2026-09-\d\d$/);
    expect(n.rows.filter((x) => x.cancelled)).toHaveLength(1);
    expect(n.rows.some((x) => x.deal_type === '직거래')).toBe(true);
    // 원문 "335,000" 같은 금액이 숫자가 된다
    expect(n.rows.every((x) => Number.isInteger(x.price_man) && x.price_man > 0)).toBe(true);
  });

  it('두 달치 매매를 같은 방식으로 읽는다(해제 3건)', () => {
    const n = normalizeAptTrades(xml('apt-trade-202608.xml').items);
    expect(n.rows.filter((x) => x.cancelled)).toHaveLength(3);
  });

  it('아파트 전월세: umdNm → 법정동 코드, 신규/갱신 원문', () => {
    const p = xml('apt-rent-202609.xml');
    expect(missingFields('apt-rent', p.items)).toEqual([]);
    const n = normalizeRents(p.items, 'apt', lookup);
    expect(n.skipped).toEqual([]);
    expect(n.rows.every((r) => r.apt_seq && /^11680\d{5}$/.test(r.bjd_code))).toBe(true);
    expect(n.rows.filter((r) => r.contract_kind === '갱신')).toHaveLength(2);
    expect(n.rows.some((r) => r.contract_kind === null)).toBe(true);
    expect(n.rows.every((r) => r.deposit_man > 0 && r.monthly_man >= 0)).toBe(true);
  });

  it('오피스텔 매매·전월세 정규화', () => {
    const t = normalizeOfficetelTrades(xml('offi-trade-202609.xml').items, lookup);
    expect(missingFields('offi-trade', xml('offi-trade-202609.xml').items)).toEqual([]);
    expect(t.rows.every((r) => r.property_type === 'officetel' && r.trade_kind === 'sale')).toBe(
      true,
    );
    expect(t.rows.every((r) => r.building_name && r.umd_cd === r.bjd_code.slice(5))).toBe(true);
    expect(t.rows.filter((r) => r.cancelled)).toHaveLength(2);
    const rent = normalizeRents(xml('offi-rent-202609.xml').items, 'officetel', lookup);
    expect(
      rent.rows.every((r) => r.property_type === 'officetel' && r.apt_seq === null && r.name),
    ).toBe(true);
  });

  it('분양권/입주권 구분 → trade_kind ("입" → 입주권, 빈 값·"분" → 분양권)', () => {
    expect(presaleKind('입')).toBe('occupancy_right');
    expect(presaleKind('분')).toBe('presale_right');
    expect(presaleKind(' ')).toBe('presale_right');
    const n = normalizePresale(xml('presale-202601.xml').items, lookup);
    expect(n.noKindField).toBe(false);
    expect(n.rows.some((r) => r.trade_kind === 'occupancy_right')).toBe(true);
    expect(n.rows.some((r) => r.ownership_raw === '' && r.trade_kind === 'presale_right')).toBe(
      true,
    );
    expect(normalizePresale(xml('presale-202609.xml').items, lookup).rows.length).toBeGreaterThan(
      0,
    );
  });

  it('구분 필드가 응답에 없으면 모두 presale_right, noKindField로 알린다', () => {
    const items = xml('presale-202601.xml').items.map(
      ({ ownershipGbn: _o, ...rest }) => (void _o, rest),
    );
    const n = normalizePresale(items, lookup);
    expect(n.noKindField).toBe(true);
    expect(n.rows.every((r) => r.trade_kind === 'presale_right' && r.ownership_raw === null)).toBe(
      true,
    );
  });

  it('파일 분리: 아파트 매매 정규화 결과에 sale이 아닌 거래·오피스텔이 0건', () => {
    const rows = [
      ...normalizeAptTrades(xml('apt-trade-202609.xml').items).rows,
      ...normalizeAptTrades(xml('apt-trade-202608.xml').items).rows,
    ];
    expect(rows.filter((r) => r.trade_kind !== 'sale')).toHaveLength(0);
    expect(rows.filter((r) => (r.property_type as string) === 'officetel')).toHaveLength(0);
  });

  it('필드가 없으면 missingFields가 알린다', () => {
    const items = xml('apt-trade-202609.xml').items.map(
      ({ aptSeq: _a, ...rest }) => (void _a, rest),
    );
    expect(missingFields('apt-trade', items)).toEqual(['aptSeq']);
  });

  it('resultCode 오류·권한 오류', () => {
    expect(() =>
      parseRtmsXml(
        '<response><header><resultCode>03</resultCode><resultMsg>NO DATA</resultMsg></header></response>',
        'x',
      ),
    ).toThrow('resultCode 03');
    expect(() =>
      parseRtmsXml(
        '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>',
        'x',
      ),
    ).toThrow(PermissionDeniedError);
    expect(() => parseRtmsXml('Unauthorized', 'x')).toThrow(PermissionDeniedError);
  });
});

describe('K-apt', () => {
  it('목록·기본 정보 → 단지 레코드(PNU, 세대수, 사용승인일)', () => {
    const list = kaptBody(json('kapt/list.json'), 'list').items.map(mapListItem);
    expect(list).toHaveLength(2);
    const b = kaptBody(json('kapt/basis-A10019883.json'), 'b');
    const c = mapBasis(
      b.item!,
      list.find((x) => x.kapt_code === 'A10019883')!,
    );
    expect(c).toMatchObject({
      name: '역삼동월드메르디앙아파트',
      kapt_type: '아파트',
      bjd_code: '1168010100',
      dong_name: '역삼동',
      jibun_address: '서울특별시 강남구 역삼동 795-41',
      road_address: '서울특별시 강남구 도곡로21길 15',
      pnu: '1168010100107950041',
      pnu_alt: [],
      households: 93,
      buildings: 1,
      approved_on: '2005-11-08',
      heating: '개별난방',
      hallway: '계단식',
    });
    const c2 = mapBasis(
      kaptBody(json('kapt/basis-A10020281.json'), 'b').item!,
      list.find((x) => x.kapt_code === 'A10020281')!,
    );
    expect(c2.pnu).toBe('1168010600108940000');
  });

  it('게이트웨이 오류 응답은 재시도 대상(checkGateway가 던진다)', () => {
    expect(() => checkGateway(json('kapt/gateway-error.json'))).toThrow('게이트웨이 오류');
    expect(() => checkGateway(json('kapt/list.json'))).not.toThrow();
  });
});

describe('브이월드', () => {
  it('지오코더 OK 응답 → 위도·경도, 강남구 박스 안', () => {
    const r = parseGeocode(json('vworld/geocode-road-ok.json'));
    expect(r.status).toBe('ok');
    expect(r.lat).toBeCloseTo(37.4927, 3);
    expect(r.lon).toBeCloseTo(127.0387, 3);
    expect(outsideGangnam(r.lat, r.lon)).toBe(false);
    expect(outsideGangnam(37.6, 127.0)).toBe(true);
  });

  it('NOT_FOUND와 키 거절(문서 형식)', () => {
    expect(parseGeocode({ response: { status: 'NOT_FOUND' } }).status).toBe('not_found');
    expect(() =>
      parseGeocode({
        response: {
          status: 'ERROR',
          error: { code: 'INCORRECT_KEY', text: '인증키 정보가 올바르지 않습니다.' },
        },
      }),
    ).toThrow(VworldKeyError);
  });

  it('공동주택가격속성조회 시험 응답(실제): INCORRECT_KEY', () => {
    const r = json('vworld/price-incorrect-key.json') as {
      apartHousingPrices: { resultCode: string };
    };
    expect(r.apartHousingPrices.resultCode).toBe('INCORRECT_KEY');
  });
});

describe('공시가격 파일(수동)', () => {
  const csv = [
    '고유번호,기준연도,동명,호명,전용면적,공시가격',
    '1168010100107950041,2026,101,1203,84.9,"1,250,000,000"',
    '1168010100107950041,2026,101,1103,84.5,1200000000',
    '1168010100107950041,2026,101,B101,84.5,900000000',
    '1111010100100010000,2026,1,101,59,500000000',
    '1168010100107950041,2026,101,1204,0,1',
  ].join('\n');

  it('강남구만 걸러 읽고, 호에서 층을 꺼내고, 만 원으로 반올림', () => {
    const r = parseOfficialCsv(csv, new Map([['1168010100107950041', 'kapt:A10019883']]));
    expect(r.missingColumns).toEqual([]);
    expect(r.units).toHaveLength(3);
    expect(r.skipped).toBe(1);
    expect(r.units[0]).toMatchObject({
      floor: 12,
      price_man: 125000,
      complex_id: 'kapt:A10019883',
    });
    expect(r.units[2]!.floor).toBe(-1);
    expect(floorFromHo('101')).toBe(1);
    expect(floorFromHo('관리실')).toBeNull();
  });

  it('±1.5㎡ 묶음별·층별 중앙값', () => {
    const r = parseOfficialCsv(csv, new Map([['1168010100107950041', 'kapt:A10019883']]));
    expect(areaBucket(84.9)).toBe(84);
    expect(areaBucket(83.4)).toBe(84);
    const s = summarizeOfficial(r.units);
    expect(s.map((x) => [x.area_bucket_m2, x.floor, x.units])).toEqual([
      [84, -1, 1],
      [84, 11, 1],
      [84, 12, 1],
    ]);
  });

  it('열을 못 찾으면 빠진 열을 알려 준다', () => {
    expect(findColumns(['PNU', '연도']).missing).toEqual(['year', 'ho', 'area', 'price_won']);
  });
});
