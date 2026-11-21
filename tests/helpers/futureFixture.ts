/**
 * P36 테스트 도우미: tests/fixtures/future/(가상 사업)로 validateFuture 입력을 만든다. 큰 건물 파일·실제 PDF·네트워크를 쓰지 않는다.
 * 텍스트를 바꿔 실패 경우를 하나씩 만든다(edit).
 */
import fs from 'node:fs';
import path from 'node:path';
import { readGangnamBoundary } from '../../scripts/future/io';
import type { ValidateInput } from '../../scripts/future/validate';

export const FIXTURE_DIR = path.join(process.cwd(), 'tests', 'fixtures', 'future');
const read = (f: string) => fs.readFileSync(path.join(FIXTURE_DIR, f), 'utf8');
const GANGNAM = readGangnamBoundary(path.join(process.cwd(), 'public', 'data', 'map', 'base', 'gangnam.geojson'));

export function fixtureText(file: string): string {
  return read(file);
}

export function fixtureInput(over: Partial<ValidateInput> & { edit?: Record<string, (t: string) => string> } = {}): ValidateInput {
  const { edit = {}, ...rest } = over;
  const files = ['fixture-dongs.yaml', 'fixture-sample.yaml'];
  return {
    projects: files.map((file) => ({ file, text: (edit[file] ?? ((t) => t))(read(file)) })),
    inboxText: (edit['gosi-inbox.yaml'] ?? ((t) => t))(read('gosi-inbox.yaml')),
    renderingsText: (edit['renderings.yaml'] ?? ((t) => t))(read('renderings.yaml')),
    readGeometry: (rel) => {
      const f = path.join(FIXTURE_DIR, ...rel.split('/'));
      return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as unknown) : undefined;
    },
    gangnam: GANGNAM,
    buildingIds: null,
    renderingFiles: [],
    today: '2026-11-21',
    ...rest,
  };
}
