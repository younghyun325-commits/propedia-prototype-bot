/**
 * DS5-4 P0-1(D490) 새 흐름 빌드(사실 묶음·생활·2km 안 역)가 읽는 단지 점 = complex-points.json + complex-points-filled.json.
 * /pro 지도·MCP·신호등·build:station(역 가까움 판정 자료)은 지금처럼 complex-points.json만 읽는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ComplexPointsFileSchema } from '../../src/data/complexPoints';
import { ComplexPointsFilledSchema, withFilledPoints, type ComplexPointsFilled, type PointsWithFilled } from '../../src/data/complexPointsFilled';

export function readFilledPoints(root: string): ComplexPointsFilled | null {
  const f = path.join(root, 'public', 'data', 'gangnam', 'complex-points-filled.json');
  return fs.existsSync(f) ? ComplexPointsFilledSchema.parse(JSON.parse(fs.readFileSync(f, 'utf8'))) : null;
}

export function readPointsWithFilled(root: string): PointsWithFilled {
  const base = ComplexPointsFileSchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'gangnam', 'complex-points.json'), 'utf8')));
  return withFilledPoints(base, readFilledPoints(root));
}
