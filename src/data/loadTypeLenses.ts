/**
 * P55 public/data/type-lenses.json 로더(같은 출처 정적 파일, 1회 캐시). 조건 패널 "왜 다른가요?"·경매 안내 카드를 펼칠 때 받는다.
 */
import { createJsonLoader } from './loadJson';
import { TypeLensesFileSchema, type TypeLensesFile } from './typeLenses';

export const typeLensesLoader = createJsonLoader<TypeLensesFile>('/data/type-lenses.json', TypeLensesFileSchema, 'type-lenses.json');
