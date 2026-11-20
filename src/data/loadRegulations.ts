/**
 * P30 public/data/regulations.json 로더(같은 출처 정적 파일, 1회 캐시).
 * 첫 화면 묶음에 넣지 않는다: S13 지도·S12·/sources처럼 쓰는 화면 묶음에서만 import한다.
 */
import { createJsonLoader } from './loadJson';
import { RegulationsFileSchema, type RegulationsFile } from './regulations';

export const regulationsLoader = createJsonLoader<RegulationsFile>('/data/regulations.json', RegulationsFileSchema, 'regulations.json');
