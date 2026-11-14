/**
 * 금감원 금융상품통합비교공시(finlife) 응답 → public/data/products/{kind}.json 필드 매핑. 매핑은 이 파일 한 곳에만 둔다.
 * 순수 함수(네트워크·파일 없음). 표는 CLAUDE.md "finlife 매핑"에도 적는다.
 *
 * 근거: finlife 오픈API 가이드(정기예금·적금·주택담보대출·개인신용대출 API, 2026-11-14 확인).
 * 실제 응답에 아래 REQUIRED_FIELDS가 없으면 checkFields가 실패해 products/ 파일을 쓰지 않는다.
 *
 * 원칙 5: 가입·상담 링크를 저장하지 않는다. 문자열에서 URL을 지우고(stripUrls), zod가 한 번 더 막는다.
 * 대출 한도(loan_lmt)는 설명 문장이라 숫자를 뽑지 않는다(max_amount_man: null).
 */
import {
  PRODUCT_KINDS,
  productKindFileSchema,
  type CreditProduct,
  type CreditType,
  type DataSource,
  type DepositProduct,
  type MortgageProduct,
  type Product,
  type ProductKind,
  type ProductKindFile,
  type ProductOfKind,
} from '../src/data/types';

export const FINLIFE_SOURCE: DataSource = {
  title: '금융감독원 금융상품통합비교공시',
  url: 'https://finlife.fss.or.kr',
};

export const FINLIFE_BASE = 'https://finlife.fss.or.kr/finlifeapi';

export const ENDPOINTS: Record<ProductKind, string> = {
  deposit: 'depositProductsSearch.json',
  savings: 'savingProductsSearch.json',
  mortgage: 'mortgageLoanProductsSearch.json',
  credit: 'creditLoanProductsSearch.json',
};

/** 권역 코드(topFinGrpNo) → tier */
export const FIN_GROUPS = [
  { code: '020000', name: '은행', tier: 1 },
  { code: '030300', name: '저축은행', tier: 2 },
] as const;
export type FinGroup = (typeof FIN_GROUPS)[number];

/** 응답에 반드시 있어야 하는 필드(키 존재 여부. 값은 null일 수 있다) */
export const REQUIRED_FIELDS: Record<ProductKind, { base: string[]; option: string[] }> = {
  deposit: {
    base: ['dcls_month', 'fin_co_no', 'kor_co_nm', 'fin_prdt_cd', 'fin_prdt_nm', 'join_way'],
    option: ['fin_co_no', 'fin_prdt_cd', 'intr_rate_type', 'save_trm', 'intr_rate', 'intr_rate2'],
  },
  savings: {
    base: ['dcls_month', 'fin_co_no', 'kor_co_nm', 'fin_prdt_cd', 'fin_prdt_nm', 'join_way'],
    option: [
      'fin_co_no',
      'fin_prdt_cd',
      'intr_rate_type',
      'rsrv_type',
      'save_trm',
      'intr_rate',
      'intr_rate2',
    ],
  },
  mortgage: {
    base: ['dcls_month', 'fin_co_no', 'kor_co_nm', 'fin_prdt_cd', 'fin_prdt_nm', 'join_way'],
    option: [
      'fin_co_no',
      'fin_prdt_cd',
      'mrtg_type',
      'mrtg_type_nm',
      'rpay_type',
      'rpay_type_nm',
      'lend_rate_type',
      'lend_rate_type_nm',
      'lend_rate_min',
      'lend_rate_max',
      'lend_rate_avg',
    ],
  },
  credit: {
    base: [
      'dcls_month',
      'fin_co_no',
      'kor_co_nm',
      'fin_prdt_cd',
      'fin_prdt_nm',
      'join_way',
      'crdt_prdt_type',
      'crdt_prdt_type_nm',
    ],
    option: [
      'fin_co_no',
      'fin_prdt_cd',
      'crdt_prdt_type',
      'crdt_lend_rate_type',
      'crdt_grad_1',
      'crdt_grad_4',
      'crdt_grad_5',
      'crdt_grad_6',
      'crdt_grad_avg',
    ],
  },
};

/**
 * 신용점수 구간 묶음(finlife → 우리). 가장 가까운 구간 하나로 묶는다.
 *   900+    ← crdt_grad_1 (900점 초과)
 *   800-899 ← crdt_grad_4 (801~900점)
 *   700-799 ← crdt_grad_5 (701~800점)
 *   <700    ← crdt_grad_6 (601~700점). 600점 이하 구간(10~13)은 쓰지 않는다.
 * 경계 1점 차이(finlife는 "초과·이하", 우리는 "이상·미만")는 무시한다.
 */
export const SCORE_BAND_FIELDS = {
  '900+': 'crdt_grad_1',
  '800-899': 'crdt_grad_4',
  '700-799': 'crdt_grad_5',
  '<700': 'crdt_grad_6',
} as const;

/**
 * 신용대출 상품 유형 crdt_prdt_type → credit_type. 표에 없으면 유형 이름(crdt_prdt_type_nm)으로 한 번 더 본다.
 * 실제 응답(2026-11-13): 1 일반신용대출, 2 마이너스한도대출, 3 장기카드대출(카드론).
 */
export const CREDIT_TYPE_CODES: Record<string, CreditType> = {
  '1': 'general',
  '2': 'overdraft',
  '3': 'card_loan',
};

export function creditTypeOf(code: unknown, name: unknown): CreditType {
  const byCode = CREDIT_TYPE_CODES[String(code ?? '').trim()];
  if (byCode) return byCode;
  const n = String(name ?? '');
  if (/카드/.test(n)) return 'card_loan';
  if (/마이너스/.test(n)) return 'overdraft';
  if (/일반신용/.test(n)) return 'general';
  return 'other';
}

/** 신용대출 금리구분: A 대출금리만 쓴다(B 기준금리, C 가산금리, D 가감조정금리는 쓰지 않음) */
export const CREDIT_RATE_TYPE_LOAN = 'A';

/** 주담대 금리 유형 코드 → 우리 값. 표에 없으면 응답 원문(lend_rate_type_nm)을 쓴다. */
export const MORTGAGE_RATE_TYPE: Record<string, MortgageProduct['rate_type']> = {
  F: 'fixed',
  C: 'variable',
};

// ── 응답 파싱 ────────────────────────────────────────────────

export type Rec = Record<string, unknown>;

export interface FinlifePage {
  max_page_no: number;
  now_page_no: number;
  total_count: number;
  baseList: Rec[];
  optionList: Rec[];
}

export function parseFinlifePage(json: unknown, label: string): FinlifePage {
  const r = (json as { result?: Rec } | null)?.result;
  if (!r) throw new Error(`${label}: finlife 응답에 result가 없어요`);
  if (String(r.err_cd) !== '000') {
    throw new Error(`${label}: finlife 오류 ${String(r.err_cd)} ${String(r.err_msg ?? '')}`.trim());
  }
  if (!Array.isArray(r.baseList) || !Array.isArray(r.optionList)) {
    throw new Error(`${label}: finlife 응답에 baseList·optionList가 없어요`);
  }
  return {
    max_page_no: Number(r.max_page_no),
    now_page_no: Number(r.now_page_no),
    total_count: Number(r.total_count),
    baseList: r.baseList as Rec[],
    optionList: r.optionList as Rec[],
  };
}

/** 실제 응답에 매핑에 쓰는 필드가 모두 있는지(첫 행 기준이 아니라 모든 행). */
export function checkFields(kind: ProductKind, pages: readonly FinlifePage[], label: string) {
  const errors: string[] = [];
  const req = REQUIRED_FIELDS[kind];
  const missing = (rows: Rec[], fields: string[]) =>
    fields.filter((f) => rows.some((row) => !(f in row)));
  const base = pages.flatMap((p) => p.baseList);
  const opt = pages.flatMap((p) => p.optionList);
  const mb = missing(base, req.base);
  const mo = missing(opt, req.option);
  if (mb.length) errors.push(`${label}: baseList에 필드가 없어요: ${mb.join(', ')}`);
  if (mo.length) errors.push(`${label}: optionList에 필드가 없어요: ${mo.join(', ')}`);
  return errors;
}

// ── 값 변환 ──────────────────────────────────────────────────

const URL_RE = /(https?:\/\/|www\.)\S*/gi;

/** 문자열에서 URL을 지운다(원칙 5). 줄바꿈은 공백 하나로. */
export function stripUrls(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).replace(URL_RE, '').replace(/\s+/g, ' ').trim();
}

/** 숫자 필드만 숫자로. 문자열·빈 값은 null(문장에서 숫자를 뽑지 않는다). */
export function numOrNull(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return null;
}

/** 금리 필드: 숫자 또는 숫자 문자열("4.50")만 허용 */
export function rateOrNull(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v.trim());
  return null;
}

/** "202610" → "2026-10" */
export function finlifeMonth(v: unknown): string {
  const s = String(v ?? '');
  if (!/^\d{6}$/.test(s)) throw new Error(`공시월 형식이 YYYYMM이 아닙니다: ${s}`);
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const baseKey = (r: Rec) => `${s(r.fin_co_no)}|${s(r.fin_prdt_cd)}`;

function common(base: Rec, tier: 1 | 2, idParts: unknown[]) {
  return {
    product_id: [s(base.fin_co_no), s(base.fin_prdt_cd), ...idParts.map(s)].join('-'),
    bank: stripUrls(base.kor_co_nm),
    tier,
    name: stripUrls(base.fin_prdt_nm),
    disclosed_month: finlifeMonth(base.dcls_month),
    join_way: stripUrls(base.join_way),
  };
}

// ── 매핑 ─────────────────────────────────────────────────────

export interface MapStats {
  /** 장기카드대출(카드론): 집 구입 자금 비교 대상이 아니라 뺀 건수 */
  card_loan_excluded: number;
  /** 대출금리(A) 행이 없어 뺀 신용대출 건수 */
  no_loan_rate: number;
}

/** 한 종류·한 권역의 모든 페이지 → 상품 목록(카드론 제외). */
export function mapProducts(
  kind: ProductKind,
  tier: 1 | 2,
  pages: readonly FinlifePage[],
): Product[] {
  return mapProductsWithStats(kind, tier, pages).products;
}

/** 한 종류·한 권역의 모든 페이지 → 상품 목록(옵션 하나 = 상품 하나, 신용은 상품당 하나)과 제외 건수. */
export function mapProductsWithStats(
  kind: ProductKind,
  tier: 1 | 2,
  pages: readonly FinlifePage[],
): { products: Product[]; stats: MapStats } {
  const stats: MapStats = { card_loan_excluded: 0, no_loan_rate: 0 };
  const bases = new Map<string, Rec>();
  for (const p of pages) for (const b of p.baseList) bases.set(baseKey(b), b);
  const options = pages.flatMap((p) => p.optionList);
  const out: Product[] = [];

  if (kind === 'credit') {
    // 신용대출은 같은 상품코드에 신용대출 유형(crdt_prdt_type)이 다른 행이 따로 온다(실제 응답 확인).
    // 금융회사코드|상품코드|유형으로 묶어야 한 행이 다른 행을 덮어쓰지 않는다.
    const creditKey = (r: Rec) => `${baseKey(r)}|${s(r.crdt_prdt_type)}`;
    const creditBases = new Map<string, Rec>();
    for (const p of pages) for (const b of p.baseList) creditBases.set(creditKey(b), b);
    for (const [k, b] of creditBases) {
      const creditType = creditTypeOf(b.crdt_prdt_type, b.crdt_prdt_type_nm);
      if (creditType === 'card_loan') {
        stats.card_loan_excluded++; // 집 구입 자금 비교 대상이 아니다
        continue;
      }
      const opt = options.find(
        (o) => creditKey(o) === k && s(o.crdt_lend_rate_type) === CREDIT_RATE_TYPE_LOAN,
      );
      if (!opt) {
        stats.no_loan_rate++; // 대출금리(A) 행이 없으면 비교할 금리가 없어 넣지 않는다
        continue;
      }
      const p: CreditProduct = {
        ...common(b, tier, [b.crdt_prdt_type]),
        kind: 'credit',
        note: stripUrls(b.crdt_prdt_type_nm),
        credit_type: creditType,
        max_amount_man: null,
        rate_by_score: {
          '900+': rateOrNull(opt[SCORE_BAND_FIELDS['900+']]),
          '800-899': rateOrNull(opt[SCORE_BAND_FIELDS['800-899']]),
          '700-799': rateOrNull(opt[SCORE_BAND_FIELDS['700-799']]),
          '<700': rateOrNull(opt[SCORE_BAND_FIELDS['<700']]),
        },
        rate_avg: rateOrNull(opt.crdt_grad_avg),
      };
      out.push(p);
    }
    return { products: out, stats };
  }

  for (const o of options) {
    const b = bases.get(baseKey(o));
    if (!b) continue;
    if (kind === 'mortgage') {
      const code = s(o.lend_rate_type);
      const p: MortgageProduct = {
        ...common(b, tier, [o.mrtg_type, o.rpay_type, o.lend_rate_type]),
        kind: 'mortgage',
        // 대출 한도는 설명 문장(loan_lmt)이라 숫자로 쓰지 않고 note에 원문만 둔다
        note: stripUrls(b.loan_lmt),
        max_amount_man: null,
        collateral: stripUrls(o.mrtg_type_nm),
        rate_type: MORTGAGE_RATE_TYPE[code] ?? (stripUrls(o.lend_rate_type_nm) || code),
        repay_type: stripUrls(o.rpay_type_nm),
        rate_min: rateOrNull(o.lend_rate_min),
        rate_max: rateOrNull(o.lend_rate_max),
        rate_avg: rateOrNull(o.lend_rate_avg),
      };
      out.push(p);
    } else {
      const term = Number(o.save_trm);
      if (!Number.isInteger(term) || term <= 0) continue;
      const maxLimit = numOrNull(b.max_limit);
      const p: DepositProduct = {
        ...common(
          b,
          tier,
          kind === 'savings'
            ? [o.intr_rate_type, o.rsrv_type, o.save_trm]
            : [o.intr_rate_type, o.save_trm],
        ),
        kind,
        // etc_note(긴 설명)는 화면에서 쓰지 않아 저장하지 않는다(원본은 data-src/raw/finlife/)
        // max_limit(원)이 숫자일 때만 만 원으로
        max_amount_man: maxLimit === null ? null : maxLimit / 10000,
        term_months: term,
        rate_base: rateOrNull(o.intr_rate),
        rate_max: rateOrNull(o.intr_rate2),
      };
      out.push(p);
    }
  }
  return { products: out, stats };
}

// ── 정렬·파일 ────────────────────────────────────────────────

/** 정렬 기준 금리: rate_min → rate_avg → rate_base. 없으면 맨 뒤. */
export function sortRate(p: Product): number | null {
  if (p.kind === 'mortgage') return p.rate_min ?? p.rate_avg;
  if (p.kind === 'credit') return p.rate_avg;
  return p.rate_base;
}

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** kind(고정 순서) → tier → 금리 오름차순(없으면 뒤) → bank → product_id. 같은 입력이면 같은 출력. */
export function sortProducts(list: readonly Product[]): Product[] {
  return [...list].sort((a, b) => {
    const k = PRODUCT_KINDS.indexOf(a.kind) - PRODUCT_KINDS.indexOf(b.kind);
    if (k) return k;
    if (a.tier !== b.tier) return a.tier - b.tier;
    const ra = sortRate(a);
    const rb = sortRate(b);
    if (ra !== rb) {
      if (ra === null) return 1;
      if (rb === null) return -1;
      return ra - rb;
    }
    return cmpStr(a.bank, b.bank) || cmpStr(a.product_id, b.product_id);
  });
}

/** 종류별 파일 하나(정렬 고정). */
export function buildProductFile<K extends ProductKind>(
  kind: K,
  products: readonly Product[],
  generatedAt: string,
): ProductKindFile<K> {
  return {
    generated_at: generatedAt,
    source: FINLIFE_SOURCE,
    kind,
    products: sortProducts(products.filter((p) => p.kind === kind)) as ProductOfKind<K>[],
  };
}

/** 네 종류 파일 전부 */
export function buildProductFiles(
  products: readonly Product[],
  generatedAt: string,
): { [K in ProductKind]: ProductKindFile<K> } {
  return {
    mortgage: buildProductFile('mortgage', products, generatedAt),
    credit: buildProductFile('credit', products, generatedAt),
    deposit: buildProductFile('deposit', products, generatedAt),
    savings: buildProductFile('savings', products, generatedAt),
  };
}

/** 값 전체를 훑어 "http"로 시작하는 문자열이 있는지(source.url 제외). 원칙 5 검사. */
export function findUrlValues(file: unknown): string[] {
  const hits: string[] = [];
  const visit = (v: unknown, p: string) => {
    if (typeof v === 'string') {
      if (/^https?:/i.test(v) && p !== 'source.url') hits.push(p);
    } else if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${p}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) visit(x, p ? `${p}.${k}` : k);
    }
  };
  visit(file, '');
  return hits;
}

/** products/{kind}.json 검증(zod + 원칙 5 + 권역별로 하나 이상 + 신용 카드론 없음) */
export function validateProductFile(kind: ProductKind, json: unknown): string[] {
  const name = `products/${kind}.json`;
  const parsed = productKindFileSchema(kind).safeParse(json);
  if (!parsed.success) {
    return parsed.error.issues.slice(0, 20).map((i) => `${name} ${i.path.join('.')}: ${i.message}`);
  }
  const errors = findUrlValues(json).map((p) => `${name} ${p}: 링크를 저장하지 않습니다(원칙 5)`);
  for (const g of FIN_GROUPS) {
    if (!parsed.data.products.some((p) => p.tier === g.tier)) {
      errors.push(`${name}에 ${g.name}(tier ${g.tier}) 상품이 하나도 없어요`);
    }
  }
  return errors;
}
