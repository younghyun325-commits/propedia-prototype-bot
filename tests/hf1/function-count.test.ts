// @vitest-environment node
/**
 * HF1 함수 수 검사(`npm run check:functions`, D417) — Vercel Hobby 12개 한도, 검사 상한 10. prebuild 맨 앞·check:deploy에서 돈다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FUNCTION_COUNT_GUARD, FUNCTION_COUNT_MESSAGE, HOBBY_FUNCTION_LIMIT, apiFunctionFiles, checkFunctionCount } from '../../scripts/check-function-count';

const ROOT = path.resolve(__dirname, '../..');

describe('HF1 함수 수 검사(check:functions)', () => {
  it('지금 api/ 함수는 정확히 8개(옛 7 + gateway)', () => {
    expect(apiFunctionFiles()).toEqual([
      'api/connect/index.ts',
      'api/connect/status.ts',
      'api/connect/take.ts',
      'api/gateway.ts',
      'api/map-config.ts',
      'api/mcp.ts',
      'api/parcel-at.ts',
      'api/wms.ts',
    ]);
    const r = checkFunctionCount();
    expect(r.ok).toBe(true);
    expect(r.count).toBe(8);
    expect(HOBBY_FUNCTION_LIMIT).toBe(12);
    expect(FUNCTION_COUNT_GUARD).toBe(10);
  });

  it('밑줄·점 폴더와 .d.ts는 세지 않고, 10개를 넘으면 한국어 이유로 실패', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'propedia-fn-'));
    try {
      const put = (rel: string) => {
        fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
        fs.writeFileSync(path.join(dir, rel), '');
      };
      for (const f of ['api/_lib/a.ts', 'api/_routes/b.ts', 'api/.x/c.ts', 'api/_d.ts', 'api/e.d.ts', 'api/readme.md']) put(f);
      for (let i = 0; i < 10; i++) put(`api/f${i}.${['ts', 'js', 'mjs'][i % 3]}`);
      expect(checkFunctionCount(dir)).toMatchObject({ ok: true, count: 10 });
      put('api/sub/g.ts');
      const r = checkFunctionCount(dir);
      expect(r).toMatchObject({ ok: false, count: 11 });
      expect(r.line).toContain(FUNCTION_COUNT_MESSAGE);
      expect(FUNCTION_COUNT_MESSAGE).toBe('Vercel Hobby는 서버 함수 12개까지입니다. 새 API는 api/_routes에 추가하고 api/gateway.ts 표에 한 줄만 넣으세요.');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('prebuild 맨 앞(기존 9단계 순서 그대로)과 check:deploy에서 돈다', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const steps = pkg.scripts.prebuild!.split(' && ');
    expect(steps[0]).toBe('npm run check:functions');
    expect(steps.slice(1)).toEqual([
      'npm run build:rules',
      'npm run build:pnu-overrides',
      'npm run build:regulations',
      'npm run build:gosi-plain',
      'npm run build:points',
      'npm run build:station',
      'npm run build:persona-rules',
      'npm run build:floorplans',
      'npm run build:land-price',
    ]);
    expect(pkg.scripts['check:functions']).toBe('tsx scripts/check-function-count.ts');
    expect(fs.readFileSync(path.join(ROOT, 'scripts/check-deploy.ts'), 'utf8')).toContain('checkFunctionCount()');
  });
});
