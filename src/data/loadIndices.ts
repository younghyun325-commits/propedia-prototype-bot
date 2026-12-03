/** P16 indices.json 1회 로드·캐시(같은 출처 /data/, 외부 요청 아님) */
import { createJsonLoader } from './loadJson';
import { IndicesFileSchema, type IndicesFile } from './indices';

export const indicesLoader = createJsonLoader<IndicesFile>(
  '/data/indices.json',
  IndicesFileSchema,
  'indices.json',
);
