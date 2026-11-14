/**
 * 금감원 금융상품통합비교공시(finlife) → public/data/products/{mortgage,credit,deposit,savings}.json
 *   npm run fetch:products
 *
 * - 키는 .env.local의 FINLIFE_API_KEY(출력하지 않는다).
 * - 종류(정기예금·적금·주담대·신용대출) × 권역(은행 020000, 저축은행 030300)마다 max_page_no까지 받는다.
 * - 원본 응답은 data-src/raw/finlife/YYYYMMDD/에 저장한다(gitignore).
 * - 신용대출 장기카드대출(카드론)은 집 구입 자금 비교 대상이 아니라 뺀다(건수는 로그에 남긴다).
 * - 필드 확인·변환·검증이 하나라도 실패하면 products/ 파일을 하나도 바꾸지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PRODUCT_KINDS, type Product, type ProductKind } from '../src/data/types';
import { ROOT, getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import { commitOutputs } from './lib/atomic';
import {
  ENDPOINTS,
  FINLIFE_BASE,
  FIN_GROUPS,
  buildProductFiles,
  checkFields,
  mapProductsWithStats,
  parseFinlifePage,
  validateProductFile,
  type FinlifePage,
} from './finlife-map';

export const PRODUCTS_DIR = path.join(ROOT, 'public', 'data', 'products');
export const productFilePath = (kind: ProductKind) => path.join(PRODUCTS_DIR, `${kind}.json`);
const RAW_ROOT = path.join(ROOT, 'data-src', 'raw', 'finlife');

async function main(): Promise<void> {
  const key = getSecret('FINLIFE_API_KEY');
  if (!key) {
    console.error(
      'FINLIFE_API_KEY가 없어요. .env.local에 FINLIFE_API_KEY=발급받은키 를 넣은 뒤 다시 실행하세요. products/ 파일은 그대로 둡니다',
    );
    process.exit(1);
  }
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const rawDir = path.join(RAW_ROOT, day);
  fs.mkdirSync(rawDir, { recursive: true });

  const all: Product[] = [];
  const errors: string[] = [];
  const counts: string[] = [];
  let cardLoanExcluded = 0;
  for (const kind of PRODUCT_KINDS) {
    for (const g of FIN_GROUPS) {
      const label = `finlife ${ENDPOINTS[kind]} ${g.name}`;
      const pages: FinlifePage[] = [];
      for (let page = 1; ; page++) {
        const url = `${FINLIFE_BASE}/${ENDPOINTS[kind]}?auth=${encodeURIComponent(key)}&topFinGrpNo=${g.code}&pageNo=${page}`;
        const json = await fetchJson(url, { label: `${label} ${page}쪽`, secrets: [key] });
        fs.writeFileSync(
          path.join(rawDir, `${kind}-${g.code}-p${page}.json`),
          JSON.stringify(json, null, 2) + '\n',
          'utf8',
        );
        const p = parseFinlifePage(json, `${label} ${page}쪽`);
        pages.push(p);
        if (!(p.max_page_no > page)) break;
      }
      const fieldErrors = checkFields(kind, pages, label);
      errors.push(...fieldErrors);
      if (fieldErrors.length) continue;
      const { products: mapped, stats } = mapProductsWithStats(kind, g.tier, pages);
      cardLoanExcluded += stats.card_loan_excluded;
      const extra =
        kind === 'credit'
          ? `, 카드론 제외 ${stats.card_loan_excluded}개, 대출금리 없음 제외 ${stats.no_loan_rate}개`
          : '';
      counts.push(
        `${kind}·${g.name}: ${mapped.length}개 (원본 상품 ${pages[0]?.total_count ?? 0}개${extra})`,
      );
      all.push(...mapped);
    }
  }
  console.log(`원본 응답 저장: ${path.relative(ROOT, rawDir)}`);
  if (errors.length) {
    console.error(`finlife 응답 확인 실패 (${errors.length}건). products/ 파일을 쓰지 않았어요`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const files = buildProductFiles(all, new Date().toISOString());
  commitOutputs(
    PRODUCT_KINDS.map((kind) => ({
      file: productFilePath(kind),
      content: JSON.stringify(files[kind]) + '\n',
    })),
    (tmp) =>
      PRODUCT_KINDS.flatMap((kind) =>
        validateProductFile(
          kind,
          JSON.parse(fs.readFileSync(tmp.get(productFilePath(kind))!, 'utf8')),
        ),
      ),
  );
  for (const kind of PRODUCT_KINDS) {
    const f = productFilePath(kind);
    console.log(
      `products/${kind}.json: ${files[kind].products.length}개, ${fs.statSync(f).size.toLocaleString()} bytes`,
    );
  }
  console.log(`신용대출 카드론 제외 합계: ${cardLoanExcluded}개`);
  for (const c of counts) console.log(`  ${c}`);
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
