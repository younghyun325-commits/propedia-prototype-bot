/**
 * A02 질문·가져오기·프로필 엔진 함수(그리고 A02-2 화면)는 fetch·XMLHttpRequest·연결 코드 서버를 부르지 않는다(LLM·외부 API 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseAiAnswer } from '../../src/domain/aiAnswer';
import { parseProfileBlock } from '../../src/domain/intakeImport';
import { applyInference } from '../../src/domain/intakeInfer';
import { INTAKE_PRESETS } from '../../src/dev/presets';
import { confirmedProfile, copyLegacySharedOnce, sharedFieldsFrom } from '../../src/domain/intakeProfile';
import { deriveMaxPriceBand } from '../../src/lib/intakeMaxPrice';
import type { Rule } from '../../src/data/types';

const ROOT = path.resolve(__dirname, '..', '..');
/** 새 흐름 조건 프로필 코드(화면 포함 — A02-2에서 생기는 파일도 이 폴더들) */
export const INTAKE_CODE = ['src/domain/intakeStored.ts', 'src/domain/intakeProfile.ts', 'src/domain/intakeInfer.ts', 'src/domain/intakeImport.ts', 'src/lib/intakeMaxPrice.ts', 'src/lib/intakeStore.ts', 'src/app/intake', 'src/app/shell'];
const filesOf = (rel: string): string[] => {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return [p];
  return fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => filesOf(path.join(rel, e.name)));
};

afterEach(() => vi.unstubAllGlobals());

describe('A02 네트워크 0', () => {
  it('엔진 함수를 모두 불러도 fetch·XMLHttpRequest 호출 0', () => {
    const fetchSpy = vi.fn();
    const xhr = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    vi.stubGlobal('XMLHttpRequest', xhr);
    const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'rules.json'), 'utf8')) as { rules: Rule[] };
    for (const p of INTAKE_PRESETS) {
      const prof = applyInference(p.profile(), '2026-12-01T00:00:00.000Z');
      const v = Object.fromEntries(Object.entries(prof.fields).map(([k, f]) => [k, f!.value]));
      deriveMaxPriceBand(v, p.sections(), { rules: rules.rules, asOf: '2026-11-30', rates: null, products: [] });
      confirmedProfile(copyLegacySharedOnce(prof, sharedFieldsFrom({}), '2026-12-01T00:00:00.000Z')!.fields);
    }
    parseProfileBlock('```propedia-profile\nuse: live\ncash_eok: 4-5\n```');
    parseAiAnswer('```propedia-profile\nuse: live\n```');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
  });
  it('새 흐름 코드에 fetch·XMLHttpRequest·sendBeacon·WebSocket·연결 코드 클라이언트·loader 호출이 없다', () => {
    const bad = /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|connectClient|\/api\/|loadJson|createJsonLoader/;
    const hits = INTAKE_CODE.flatMap(filesOf)
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => bad.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
      .map((f) => path.relative(ROOT, f));
    expect(hits).toEqual([]);
  });
});
