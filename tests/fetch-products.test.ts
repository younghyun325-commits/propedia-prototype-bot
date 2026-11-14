import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRODUCT_KINDS, productKindFileSchema, type Product } from '../src/data/types';
import {
  FIN_GROUPS,
  buildProductFiles,
  checkFields,
  creditTypeOf,
  findUrlValues,
  mapProducts,
  mapProductsWithStats,
  parseFinlifePage,
  sortProducts,
  stripUrls,
  validateProductFile,
  type FinlifePage,
} from '../scripts/finlife-map';

const FIX = path.resolve(__dirname, 'fixtures/finlife');

function pagesOf(kind: string, group: string): FinlifePage[] {
  return fs
    .readdirSync(FIX)
    .filter((f) => f.startsWith(`sample-${kind}-${group}-p`))
    .sort()
    .map((f) => parseFinlifePage(JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8')), f));
}

function allProducts(): Product[] {
  const out: Product[] = [];
  for (const kind of PRODUCT_KINDS) {
    for (const g of FIN_GROUPS) out.push(...mapProducts(kind, g.tier, pagesOf(kind, g.code)));
  }
  return out;
}

const TS = '2026-11-14T00:00:00.000Z';
const files = () => buildProductFiles(allProducts(), TS);
/** 네 파일의 상품을 종류 순서대로 이어 붙인 것 */
const file = () => ({ products: PRODUCT_KINDS.flatMap((k) => files()[k].products as Product[]) });

describe('finlife 픽스처 → products/{kind}.json', () => {
  it('종류별 4개 파일이 각각 zod를 통과하고 검증 오류가 없다(공통 머리 포함)', () => {
    const fs4 = files();
    for (const k of PRODUCT_KINDS) {
      const f = fs4[k];
      expect(productKindFileSchema(k).safeParse(f).success).toBe(true);
      expect(validateProductFile(k, f)).toEqual([]);
      expect(f.kind).toBe(k);
      expect(f.generated_at).toBe(TS);
      expect(f.source).toEqual({
        title: '금융감독원 금융상품통합비교공시',
        url: 'https://finlife.fss.or.kr',
      });
      expect(f.products.every((p) => p.kind === k)).toBe(true);
    }
  });

  it('다른 종류가 섞이거나 화면에서 쓰지 않는 필드가 있으면 실패한다', () => {
    const f = files();
    const mixed = { ...f.credit, products: [...f.credit.products, f.mortgage.products[0]!] };
    expect(validateProductFile('credit', mixed).length).toBeGreaterThan(0);
    const extra = {
      ...f.deposit,
      products: [{ ...f.deposit.products[0]!, note: '화면에서 쓰지 않는 설명' }],
    };
    expect(validateProductFile('deposit', extra).length).toBeGreaterThan(0);
  });

  it('신용 유형 정규화: 1 일반, 2 마이너스한도, 3 카드론, 그 밖은 이름으로 보고 기타', () => {
    expect(creditTypeOf('1', '일반신용대출')).toBe('general');
    expect(creditTypeOf('2', '마이너스한도대출')).toBe('overdraft');
    expect(creditTypeOf('3', '장기카드대출(카드론)')).toBe('card_loan');
    expect(creditTypeOf('9', '장기카드대출')).toBe('card_loan');
    expect(creditTypeOf('9', '마이너스통장')).toBe('overdraft');
    expect(creditTypeOf('9', '무엇')).toBe('other');
  });

  it('카드론은 수집 단계에서 빼고 건수를 센다', () => {
    const { products, stats } = mapProductsWithStats('credit', 1, pagesOf('credit', '020000'));
    expect(stats.card_loan_excluded).toBe(1);
    expect(products.some((p) => p.kind === 'credit' && p.product_id.endsWith('-3'))).toBe(false);
    const cardRow = {
      ...files().credit,
      products: [{ ...files().credit.products[0]!, credit_type: 'card_loan' }],
    };
    expect(validateProductFile('credit', cardRow).join(' ')).toMatch(/credit_type/);
  });

  it('필수 필드가 모두 응답에 있다', () => {
    for (const kind of PRODUCT_KINDS) {
      for (const g of FIN_GROUPS) {
        expect(checkFields(kind, pagesOf(kind, g.code), `${kind}-${g.code}`)).toEqual([]);
      }
    }
  });

  it('응답에 매핑 필드가 없으면 실패한다', () => {
    const pages = pagesOf('mortgage', '020000');
    const broken = pages.map((p) => ({
      ...p,
      optionList: p.optionList.map(({ lend_rate_min: _x, ...rest }) => (void _x, rest)),
    }));
    expect(checkFields('mortgage', broken, 'x')[0]).toContain('lend_rate_min');
  });

  // 픽스처는 2026-11 실제 응답(공시월 2026-10)에서 종류·권역마다 2~4개 상품만 자른 것이다.
  it('공통 필드와 tier·공시월', () => {
    const p = file().products.find((x) => x.product_id === '0010001-1054-A-D-F');
    expect(p).toMatchObject({
      bank: '우리은행',
      tier: 1,
      kind: 'mortgage',
      name: '우리아파트론',
      disclosed_month: '2026-10',
      join_way: '영업점,모집인',
      note: 'LTV 70%',
      collateral: '아파트',
      rate_type: 'fixed',
      repay_type: '분할상환방식',
      rate_min: 5.39,
      rate_max: 6.59,
      rate_avg: 6.03,
      max_amount_man: null,
    });
    const v = file().products.find((x) => x.product_id === '0010001-1054-A-S-C');
    expect(v).toMatchObject({
      rate_type: 'variable',
      repay_type: '만기일시상환방식',
      rate_avg: null,
    });
    expect(file().products.some((x) => x.tier === 2 && x.bank === 'OSB저축은행')).toBe(true);
  });

  it('대출 한도는 설명 문장에서 숫자를 뽑지 않는다(주담대·신용 max_amount_man null)', () => {
    const loans = file().products.filter((x) => x.kind === 'mortgage' || x.kind === 'credit');
    expect(loans.length).toBeGreaterThan(0);
    expect(loans.every((x) => x.max_amount_man === null)).toBe(true);
  });

  it('예적금 max_limit(원)이 숫자일 때만 만 원으로', () => {
    const ps = file().products;
    // 애큐온 "처음만난예금": max_limit 50,000,000원 = 상품 설명 "5천만원 이하"
    expect(ps.find((x) => x.product_id === '0010345-HK00012-M-12')?.max_amount_man).toBe(5000);
    expect(ps.find((x) => x.product_id === '0010001-WR0001B-S-12')?.max_amount_man).toBeNull();
  });

  it('신용: 대출금리(A) 행만, 점수 구간 묶기, 여러 쪽(max_page_no) 합치기', () => {
    const credit = file().products.filter((x) => x.kind === 'credit' && x.tier === 1);
    // 산업은행(0010030-2-2)은 대출금리(A) 행이 없어 빠진다. 2쪽에 있는 상품도 합쳐진다.
    expect(credit.map((x) => x.product_id).sort()).toEqual([
      '0010001-CR0001A-1',
      '0010002-SC001217-1',
      '0010016-WR0002F-2',
    ]);
    const c1 = credit.find((x) => x.product_id === '0010001-CR0001A-1');
    expect(c1?.kind === 'credit' && c1.rate_by_score).toEqual({
      '900+': 6.03,
      '800-899': 6.83,
      '700-799': 7.2,
      '<700': 7.45,
    });
    expect(c1?.kind === 'credit' && c1.rate_avg).toBe(6.62);
    const c2 = credit.find((x) => x.product_id === '0010002-SC001217-1');
    expect(c2?.kind === 'credit' && c2.rate_by_score['<700']).toBeNull();
  });

  it('신용: 같은 상품코드에 유형(crdt_prdt_type)이 다른 행은 서로 덮어쓰지 않는다', () => {
    // 실제 응답: 아이엠뱅크 WR0002F가 마이너스한도대출(2)·장기카드대출(3) 두 행으로 온다.
    // 카드론(3)은 빠지고, 마이너스한도대출(2)은 카드론 행에 덮어쓰이지 않는다.
    const im = file().products.filter((x) => x.product_id.startsWith('0010016-WR0002F-'));
    expect(im.map((x) => [x.product_id, x.name])).toEqual([
      ['0010016-WR0002F-2', '마이너스한도대출'],
    ]);
    const minus = im[0];
    expect(minus?.kind === 'credit' && minus.rate_avg).toBe(6.77);
    expect(minus?.kind === 'credit' && minus.credit_type).toBe('overdraft');
  });

  it('원칙 5: "http"로 시작하는 값이 없다(source.url 제외), 문장 속 링크도 지운다', () => {
    const f = file();
    expect(findUrlValues(f)).toEqual([]);
    const text = JSON.stringify(f.products);
    expect(text).not.toMatch(/https?:\/\/|www\./);
    expect(stripUrls('담보가의 70% (자세한 내용 https://example.com/loan)')).toBe(
      '담보가의 70% (자세한 내용',
    );
  });

  it('URL 값이 있으면 검증이 실패한다', () => {
    const f = files().mortgage;
    const bad = { ...f, products: [{ ...f.products[0]!, note: 'https://bank.example/apply' }] };
    expect(validateProductFile('mortgage', bad).join('\n')).toMatch(/링크/);
  });

  it('정렬: kind → tier → 금리 낮은 순 → bank. 같은 입력이면 같은 출력', () => {
    const a = file().products;
    const rev = buildProductFiles([...allProducts()].reverse(), TS);
    const b = PRODUCT_KINDS.flatMap((k) => rev[k].products as Product[]);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const kinds = a.map((x) => x.kind);
    expect([...new Set(kinds)]).toEqual(['mortgage', 'credit', 'deposit', 'savings']);
    const m1 = a.filter((x) => x.kind === 'mortgage' && x.tier === 1);
    const rates = m1.map((x) => (x.kind === 'mortgage' ? (x.rate_min ?? x.rate_avg) : 0));
    expect(rates).toEqual([...rates].sort((x, y) => (x ?? 0) - (y ?? 0)));
    expect(sortProducts(a)).toEqual(a);
  });

  it('finlife 오류 응답은 한국어 오류', () => {
    expect(() =>
      parseFinlifePage({ result: { err_cd: '010', err_msg: '미등록 인증키' } }, 'x'),
    ).toThrow('finlife 오류 010 미등록 인증키');
  });
});
