/**
 * A09a-1 `npm run build:check-texts` — data-src/check-questions.yaml · check-script.yaml · consent-texts.yaml 검사 → src/data/check/checkTexts.json
 * (앱·엔진·테스트가 읽음, 손으로 고치지 않음). `-- --check`면 쓰지 않고 같은지만. 네트워크 없음.
 * 검사: 질문 id 목록 = QUESTION_IDS(순서 그대로) · 결과 칸 이름 = RESULT_FIELDS 안 · 매물 유무만 잠김 · 대본 첫 문장 있음 · 동의 문구 4항목 · 문구에 숫자 없음(질문·대본).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import { QUESTION_IDS, RESULT_FIELDS, type CheckTexts, type CheckQuestionDef, type ConsentItem } from '../../src/engine/check/types';

export const CHECK_TEXTS_JSON = (root: string) => path.join(root, 'src', 'data', 'check', 'checkTexts.json');
const yamlOf = (root: string, f: string) => YAML.parse(fs.readFileSync(path.join(root, 'data-src', f), 'utf8')) as Record<string, unknown>;
const CONSENT_IDS: ConsentItem['id'][] = ['server_store', 'call_proxy', 'contact_share', 'overseas_transfer'];

export function parseCheckTexts(q: Record<string, unknown>, s: Record<string, unknown>, c: Record<string, unknown>): { file: CheckTexts | null; problems: string[] } {
  const problems: string[] = [];
  const qs = (Array.isArray(q.questions) ? q.questions : []) as CheckQuestionDef[];
  const ids = qs.map((x) => x.id);
  if (JSON.stringify(ids) !== JSON.stringify(QUESTION_IDS)) problems.push(`질문 id·순서가 달라요: ${ids.join(',')}`);
  for (const x of qs) {
    for (const k of ['label', 'script'] as const) if (typeof x[k] !== 'string' || !x[k]) problems.push(`${x.id}: ${k}는 글자`);
    if (!Array.isArray(x.result_fields) || !x.result_fields.length || x.result_fields.some((f) => !(RESULT_FIELDS as readonly string[]).includes(f))) problems.push(`${x.id}: result_fields가 틀려요`);
    if (/\d/.test(x.script ?? '')) problems.push(`${x.id}: 질문 문장에 숫자를 넣지 않아요`);
    if (typeof x.default !== 'boolean' || typeof x.locked !== 'boolean') problems.push(`${x.id}: default·locked는 참/거짓`);
  }
  const locked = qs.filter((x) => x.locked).map((x) => x.id);
  if (JSON.stringify(locked) !== JSON.stringify(['listing_exists'])) problems.push('잠긴 질문은 매물 유무 하나뿐이어야 해요');
  const def = qs.filter((x) => x.default).map((x) => x.id);
  if (JSON.stringify(def) !== JSON.stringify(['listing_exists', 'asking_price', 'floor', 'move_in_date'])) problems.push('기본 질문 4개가 달라요');
  const op = s.opening as { human?: unknown; ai?: unknown } | undefined;
  if (typeof s.version !== 'string' || !s.version) problems.push('대본 version이 없어요');
  if (typeof op?.human !== 'string' || !op.human) problems.push('opening.human이 없어요');
  if (op?.ai !== null) problems.push('opening.ai는 A14 전까지 비워 둬요(null)');
  for (const k of ['place', 'place_no_band', 'lead_questions', 'closing'] as const) if (typeof s[k] !== 'string' || !s[k]) problems.push(`대본 ${k}가 없어요`);
  for (const k of ['place', 'lead_questions', 'closing'] as const) if (/\d/.test(String(s[k]))) problems.push(`대본 ${k}에 숫자를 넣지 않아요`);
  const items = (Array.isArray(c.items) ? c.items : []) as ConsentItem[];
  if (JSON.stringify(items.map((i) => i.id)) !== JSON.stringify(CONSENT_IDS)) problems.push('동의 항목 id가 달라요');
  if (c.status !== 'draft' && c.status !== 'approved') problems.push('동의 status는 draft 또는 approved');
  if (typeof c.text_version !== 'string') problems.push('동의 text_version이 없어요');
  for (const i of items) {
    if (!Array.isArray(i.body) || i.body.length < 2 || i.body.length > 5) problems.push(`${i.id}: 본문은 2~5줄`);
    if (i.phase !== 'P0' && i.phase !== 'P1') problems.push(`${i.id}: phase는 P0·P1`);
  }
  if (problems.length) return { file: null, problems };
  return {
    file: {
      questions: qs.map((x) => ({ id: x.id, label: x.label, script: x.script, result_fields: [...x.result_fields], default: x.default, locked: x.locked, ...(x.locked_note ? { locked_note: x.locked_note } : {}) })),
      script: { version: String(s.version), opening: { human: String(op!.human), ai: null }, place: String(s.place), place_no_band: String(s.place_no_band), lead_questions: String(s.lead_questions), closing: String(s.closing) },
      consent: { text_version: String(c.text_version), status: c.status as 'draft' | 'approved', items: items.map((i) => ({ id: i.id, title: i.title, required: i.required, phase: i.phase, enabled: i.enabled, body: [...i.body], withdraw: i.withdraw })) },
    },
    problems,
  };
}

export const readCheckTexts = (root: string) => parseCheckTexts(yamlOf(root, 'check-questions.yaml'), yamlOf(root, 'check-script.yaml'), yamlOf(root, 'consent-texts.yaml'));
export const checkTextsJson = (f: CheckTexts) => `${JSON.stringify(f, null, 2)}\n`;

function main(): number {
  const { file, problems } = readCheckTexts(ROOT);
  if (!file) {
    for (const p of problems) console.error(`build:check-texts 실패: ${p}`);
    return 1;
  }
  const text = checkTextsJson(file);
  const out = CHECK_TEXTS_JSON(ROOT);
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
  if (process.argv.includes('--check')) {
    if (cur !== text) {
      console.error('build:check-texts: checkTexts.json이 yaml과 달라요 — npm run build:check-texts');
      return 1;
    }
    console.log('build:check-texts: 같아요');
    return 0;
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (cur !== text) fs.writeFileSync(out, text);
  console.log(`build:check-texts: 질문 ${file.questions.length}개 · 대본 ${file.script.version} · 동의 ${file.consent.items.length}항목(${file.consent.status})`);
  return 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) process.exit(main());
