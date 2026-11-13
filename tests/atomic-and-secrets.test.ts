import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OutputValidationError, commitOutputs } from '../scripts/lib/atomic';
import { collectSecrets, findSecretsInDir } from '../scripts/check-dist-secrets';
import { maskSecrets, parseEnv } from '../scripts/lib/env';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'propedia-p3-'));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('실패 시 기존 파일 보존(commitOutputs)', () => {
  it('검증이 실패하면 원래 파일이 그대로이고 임시 파일도 남지 않는다', () => {
    const a = path.join(dir, 'rates.json');
    const b = path.join(dir, 'products.json');
    fs.writeFileSync(a, 'OLD-A', 'utf8');
    fs.writeFileSync(b, 'OLD-B', 'utf8');
    expect(() =>
      commitOutputs(
        [
          { file: a, content: 'NEW-A' },
          { file: b, content: 'NEW-B' },
        ],
        () => ['발표치 대조 실패'],
      ),
    ).toThrow(OutputValidationError);
    expect(fs.readFileSync(a, 'utf8')).toBe('OLD-A');
    expect(fs.readFileSync(b, 'utf8')).toBe('OLD-B');
    expect(fs.readdirSync(dir).sort()).toEqual(['products.json', 'rates.json']);
  });

  it('검증 함수가 예외를 던져도 원래 파일이 그대로다', () => {
    const a = path.join(dir, 'rates.json');
    fs.writeFileSync(a, 'OLD', 'utf8');
    expect(() =>
      commitOutputs([{ file: a, content: 'NEW' }], () => {
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(fs.readFileSync(a, 'utf8')).toBe('OLD');
    expect(fs.readdirSync(dir)).toEqual(['rates.json']);
  });

  it('검증이 통과하면 교체하고, 검증은 임시 파일 내용을 본다', () => {
    const a = path.join(dir, 'sub', 'rates.json');
    let seen = '';
    commitOutputs([{ file: a, content: 'NEW' }], (tmp) => {
      seen = fs.readFileSync(tmp.get(a)!, 'utf8');
      return [];
    });
    expect(seen).toBe('NEW');
    expect(fs.readFileSync(a, 'utf8')).toBe('NEW');
  });
});

describe('check-dist-secrets', () => {
  const FAKE = 'FAKEKEY_1234567890abcdef';

  it('가짜 키를 넣은 dist 샘플에서 찾아낸다', () => {
    const dist = path.join(dir, 'dist');
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dist, 'index.html'), '<html></html>');
    fs.writeFileSync(path.join(dist, 'assets', 'index-abc.js'), `const k="${FAKE}";`);
    const hits = findSecretsInDir(dist, { ECOS_API_KEY: FAKE, FINLIFE_API_KEY: '' });
    expect(hits).toEqual([{ file: path.join('assets', 'index-abc.js'), key: 'ECOS_API_KEY' }]);
  });

  it('키가 없거나 dist에 없으면 통과', () => {
    const dist = path.join(dir, 'dist');
    fs.mkdirSync(dist);
    fs.writeFileSync(path.join(dist, 'index.html'), '<html></html>');
    expect(findSecretsInDir(dist, {})).toEqual([]);
    expect(findSecretsInDir(dist, { ECOS_API_KEY: FAKE })).toEqual([]);
  });

  it('.env.local 파일에서 키를 모은다(빈 값은 건너뜀)', () => {
    const env = path.join(dir, '.env.local');
    fs.writeFileSync(env, `# 주석\nECOS_API_KEY="${FAKE}"\nFINLIFE_API_KEY=\n`);
    const prevE = process.env.ECOS_API_KEY;
    const prevF = process.env.FINLIFE_API_KEY;
    delete process.env.ECOS_API_KEY;
    delete process.env.FINLIFE_API_KEY;
    try {
      expect(collectSecrets(env)).toEqual({ ECOS_API_KEY: FAKE });
    } finally {
      if (prevE !== undefined) process.env.ECOS_API_KEY = prevE;
      if (prevF !== undefined) process.env.FINLIFE_API_KEY = prevF;
    }
  });

  it('parseEnv·maskSecrets', () => {
    expect(parseEnv("A=1\r\n# x\nB='two'\n\nC")).toEqual({ A: '1', B: 'two' });
    expect(maskSecrets(`url/${FAKE}/json`, [FAKE, null])).toBe('url/****/json');
  });
});

describe('키가 앱 번들로 새지 않게', () => {
  it('src/에서 process.env·VITE_ 키·scripts/lib/env를 쓰지 않는다', () => {
    const walk = (d: string): string[] =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(d, e.name);
        return e.isDirectory() ? walk(p) : [p];
      });
    const src = path.resolve(__dirname, '../src');
    for (const f of walk(src).filter((x) => /\.(ts|tsx)$/.test(x) && !/\.test\./.test(x))) {
      if (f.endsWith('testRules.ts')) continue;
      const t = fs.readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(
        /process\.env|VITE_(ECOS|FINLIFE)|ECOS_API_KEY|FINLIFE_API_KEY|scripts\/lib/,
      );
    }
  });
});
