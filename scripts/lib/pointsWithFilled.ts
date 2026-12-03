/**
 * DS5-4 P0-1(D490) 새 흐름 빌드(사실 묶음·생활·2km 안 역)가 읽는 단지 점 = complex-points.json + complex-points-filled.json.
 * DS8(D521): complex-points.json에 채운 점이 이미 합쳐져 있어 결과는 그 파일과 같다(MCP·신호등·build:station도 같은 점).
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
