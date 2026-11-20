/**
 * P30 data-src/regulations.yaml 검증 → public/data/regulations.json.
 * 네트워크 없음. predev·prebuild에서 build:rules 다음에 돈다(verify의 build에 포함).
 * 형식이 틀리면 한국어 오류 + exit 1(기존 파일은 그대로).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { RegulationsFileSchema, RegulationsListSchema, type RegulationsFile } from '../src/data/regulations';

export const REGULATIONS_SRC = path.join('data-src', 'regulations.yaml');
export const REGULATIONS_OUT = path.join('public', 'data', 'regulations.json');

/** YAML 본문 → 검증한 파일 내용. 틀리면 문제를 모두 적은 오류 */
export function buildRegulations(yamlText: string): RegulationsFile {
  const raw: unknown = YAML.parse(yamlText);
  const list = RegulationsListSchema.safeParse(raw);
  if (!list.success) {
    const lines = list.error.issues.map((i) => `  - ${i.path.join('.') || '(전체)'}: ${i.message}`);
    throw new Error(`build:regulations: ${REGULATIONS_SRC} 형식 오류 ${lines.length}건\n${lines.join('\n')}`);
  }
  return RegulationsFileSchema.parse({ source: 'data-src/regulations.yaml', regulations: list.data });
}

function main() {
  const body = buildRegulations(fs.readFileSync(path.join(process.cwd(), REGULATIONS_SRC), 'utf8'));
  const out = path.join(process.cwd(), REGULATIONS_OUT);
  const text = `${JSON.stringify(body, null, 2)}\n`;
  // 내용이 같으면 쓰지 않는다(dev·build마다 git 변경이 생기지 않게)
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text) fs.writeFileSync(out, text);
  const unverified = body.regulations.filter((r) => !r.verified).length;
  process.stdout.write(`build:regulations: 규제 ${body.regulations.length}건(확인 전 ${unverified}건)\n`);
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
