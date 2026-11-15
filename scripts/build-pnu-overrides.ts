/**
 * P14 A-3 data-src/complex-pnu-overrides.yaml 검증 → public/data/gangnam/complex-pnu-overrides.json(결정된 것만).
 * 네트워크 없음. predev·prebuild에서 build:rules 다음에 돈다. 결정이 하나도 없으면 overrides: [].
 * 형식이 틀리면 한국어 오류 + exit 1(기존 파일은 그대로).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { parsePnuOverrides, resolvePnuOverrides, type PnuOverrideEntry } from '../src/lib/pnuOverrides';

export const PNU_OVERRIDES_SRC = path.join('data-src', 'complex-pnu-overrides.yaml');
export const PNU_OVERRIDES_OUT = path.join('public', 'data', 'gangnam', 'complex-pnu-overrides.json');

export function readPnuOverrides(root = process.cwd()): PnuOverrideEntry[] {
  return parsePnuOverrides(YAML.parse(fs.readFileSync(path.join(root, PNU_OVERRIDES_SRC), 'utf8')));
}

function main() {
  const entries = readPnuOverrides();
  const overrides = resolvePnuOverrides(entries);
  const body = { source: 'data-src/complex-pnu-overrides.yaml', entries: entries.length, overrides };
  const out = path.join(process.cwd(), PNU_OVERRIDES_OUT);
  const text = `${JSON.stringify(body, null, 2)}\n`;
  // 내용이 같으면 쓰지 않는다(dev·build마다 git 변경이 생기지 않게)
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text) fs.writeFileSync(out, text);
  process.stdout.write(`build:pnu-overrides: 항목 ${entries.length}개, 결정 ${overrides.length}개\n`);
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
