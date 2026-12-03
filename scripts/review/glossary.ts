/**
 * P29 B-7 `npm run review:glossary` — 용어 사전 검토표 docs/review/GLOSSARY_REVIEW.md(자동으로 만듦, 손으로 고치지 않음).
 * 칸: id, 용어, short, whyItMatters, example, sourceUrl, 검토 상태, 길이 검사. 분류별로 묶는다. 네트워크 없음.
 * 검사는 src/lib/glossaryCheck.ts(테스트와 같은 함수). 문제가 있으면 표에 적고 exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { GLOSSARY_CATEGORIES, GLOSSARY_CATEGORY_LABEL } from '../../src/config/glossary';
import { GLOSSARY_INDEX } from '../../src/config/glossaryTerms';
import { GLOSSARY_DETAILS } from '../../src/config/glossaryDetails';
import { KNOWN_RULE_NUMBER_OVERLAP, glossaryProblems, lengthNote, ruleNumberSet } from '../../src/lib/glossaryCheck';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'review', 'GLOSSARY_REVIEW.md');

const cell = (s: string | undefined) => (s ? s.replace(/\|/g, '\\|').replace(/\n/g, ' ') : '-');
const collator = new Intl.Collator('ko');

export function glossaryReviewMarkdown(): { md: string; problems: number } {
  const rules = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'rules.json'), 'utf8')) as { rules: { value: unknown }[] }).rules;
  const nums = ruleNumberSet(rules);
  const ids = new Set(GLOSSARY_INDEX.map((e) => e.id));
  const all = GLOSSARY_INDEX.map((e) => ({ e, d: GLOSSARY_DETAILS[e.id] ?? {} }));
  const problems = all.flatMap(({ e, d }) => glossaryProblems(e, d, nums, ids));
  const draft = all.filter(({ e }) => e.review === 'draft').length;
  const noSource = all.filter(({ d }) => !d.sourceUrl).length;
  const L: string[] = [
    '# 용어 사전 검토표 (P29)',
    '',
    '> `npm run review:glossary`가 src/config/glossaryTerms.ts·glossaryDetails.ts에서 만든 파일이에요. 이 표를 고치지 마세요.',
    '',
    '## 영현 확인 방법',
    '',
    '1. 아래 표에서 문장을 읽고, 고칠 곳이 있으면 **이 표가 아니라** `src/config/glossaryTerms.ts`(이름·한 줄 설명) 또는 `src/config/glossaryDetails.ts`(나에게 왜 중요한가·예시·자세히·출처)를 고쳐요.',
    "2. 다 본 항목은 `glossaryTerms.ts`에서 `review: 'draft'`를 `review: 'reviewed'`로 바꿔요. 그러면 화면 설명 창의 \"쉬운 설명(검토 전)\" 표시가 사라져요.",
    '3. `npm run review:glossary`로 이 표를 다시 만들고, `npm test`로 길이·금지어·날짜·규칙 숫자 검사를 확인해요.',
    '4. 출처 칸이 비어 있는 항목은 근거 링크를 모르는 것이에요. 아는 법령·공식 안내가 있으면 `sourceUrl`에 넣어 주세요(국가법령정보센터 조문 링크는 사람이 원문을 한 번 열어 확인).',
    '',
    `항목 ${all.length}개 · 검토 전 ${draft}개 · 출처 빈 항목 ${noSource}개 · 검사 문제 ${problems.length}건 · 관문 H-52(쉬운 설명 원고 검토)`,
    '',
    '규칙: 한 줄 설명 60자 이하(45자 안팎), 자세히 3문장 이하, 예시는 "예를 들어" + 가상 숫자(규칙 값과 같은 숫자 금지), 날짜·지역 범위·기간 금지, 금지어 금지.',
    '',
  ];
  if (Object.keys(KNOWN_RULE_NUMBER_OVERLAP).length) {
    L.push('## 규칙 값과 같은 숫자를 지시대로 둔 곳(확인 필요)', '');
    for (const [id, v] of Object.entries(KNOWN_RULE_NUMBER_OVERLAP)) L.push(`- \`${id}\`: ${v.numbers.join(', ')} — ${v.reason}`);
    L.push('');
  }
  if (problems.length) {
    L.push('## 검사 문제', '', '| id | 칸 | 내용 |', '| --- | --- | --- |');
    for (const p of problems) L.push(`| ${p.id} | ${p.field} | ${cell(p.message)} |`);
    L.push('');
  }
  for (const c of GLOSSARY_CATEGORIES) {
    const rows = all.filter(({ e }) => e.category === c).sort((a, b) => collator.compare(a.e.term, b.e.term));
    L.push(`## ${GLOSSARY_CATEGORY_LABEL[c]} (${rows.length}개, 가나다순)`, '');
    L.push('| id | 용어 | short | whyItMatters | example | sourceUrl | 검토 | 길이 검사 |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const { e, d } of rows) {
      const term = e.aka?.length ? `${e.term} (${e.aka.join(', ')})` : e.term;
      L.push(
        `| ${e.id} | ${cell(term)} | ${cell(e.short)} | ${cell(d.whyItMatters)} | ${cell(d.example)} | ${d.sourceUrl ? `[링크](${d.sourceUrl})` : '(비어 있음)'} | ${e.review === 'draft' ? '검토 전' : '검토 끝'} | ${lengthNote(e, d)} |`,
      );
    }
    L.push('');
  }
  return { md: L.join('\n'), problems: problems.length };
}

if (process.argv[1] && /glossary\.ts$/.test(process.argv[1])) {
  const { md, problems } = glossaryReviewMarkdown();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, md, 'utf8');
  console.log(`${path.relative(ROOT, OUT)} 썼어요(검사 문제 ${problems}건)`);
  if (problems) process.exitCode = 1;
}
