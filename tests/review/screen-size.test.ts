/** A07-0 A-4(D310) 화면 크기 세 값: 자기 몫 · 전체(지연 제외) · 늦게 불러오는 것까지 합친 크기(정한 지연 묶음만) */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { SCREEN_BUDGETS, screenSize, type ChunkInfo } from '../../scripts/check-dist';

const c = (file: string, imports: string[] = [], facade: string | null = null, dynamicImports: string[] = [], isEntry = false): ChunkInfo => ({ file, isEntry, imports, dynamicImports, facade, modules: [] });

describe('A07-0 screenSize', () => {
  it('지연 묶음은 정한 목록만 더하고, 공용 부품의 동적 import는 끌어오지 않음', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-'));
    const put = (f: string, bytes: number) => fs.writeFileSync(path.join(dir, f), Buffer.alloc(bytes, f));
    for (const [f, n] of [['entry.js', 10], ['page.js', 3000], ['shared.js', 2000], ['prof.js', 100], ['lazy.js', 4000], ['pro.js', 9000]] as const) put(f, n);
    const chunks = [
      c('entry.js', [], 'src/main.tsx', ['page.js', 'prof.js'], true),
      c('page.js', ['shared.js'], 'src/app/listup/ListPage.tsx', ['lazy.js', 'pro.js']),
      c('prof.js', ['shared.js'], 'src/app/intake/ProfilePage.tsx'),
      c('shared.js'),
      c('lazy.js', ['shared.js'], 'src/app/listup/explainRun.ts'),
      c('pro.js', [], 'src/pages/dashboard/DashboardPage.tsx'),
    ];
    const gz = (f: string) => zlib.gzipSync(fs.readFileSync(path.join(dir, f)), { level: 9 }).length;
    const s = screenSize(dir, chunks, 'src/app/listup/ListPage.tsx', ['src/app/listup/explainRun.ts'])!;
    expect(s.total).toBe(gz('page.js') + gz('shared.js'));
    expect(s.own).toBe(gz('page.js'));
    expect(s.withLazy).toBe(gz('page.js') + gz('shared.js') + gz('lazy.js'));
    expect(screenSize(dir, chunks, 'src/app/missing.tsx', [])).toBeNull();
  });
  it('상한: /list 60·140·160, /complex 80·160·585(D316 — 지도 묶음 포함 측정값 + 15%)', () => {
    expect(SCREEN_BUDGETS.list).toMatchObject({ own: 60, total: 140, withLazy: 160 });
    expect(SCREEN_BUDGETS.complex).toMatchObject({ own: 80, total: 160, withLazy: 585 });
    expect(SCREEN_BUDGETS.complex.lazy).toContain('src/app/complex/MiniMap.tsx');
  });
});
