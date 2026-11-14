/**
 * 단지 매칭 정확도(골드셋 기준)
 *   npm run eval:matching
 *
 * evals/goldset/complexes.yaml을 읽어 human_checked가 true/false인 항목만으로 정확도를 계산해
 * evals/report.md에 쓴다. 확인 0건이면 "검수 전"이라고 쓴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { goldsetAccuracy, type GoldsetAccuracy, type GoldsetItem } from '../src/data/goldset';
import { updateGoldset } from './gangnam/goldset';
import { P, relPath, writeTextAtomic } from './gangnam/common';
import { ROOT } from './lib/env';

export const REPORT = path.join(ROOT, 'evals', 'report.md');

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function reportMarkdown(
  items: readonly GoldsetItem[],
  acc: GoldsetAccuracy,
  now: string,
): string {
  const lines = [
    '# 단지 매칭 평가',
    '',
    `생성: ${now} · 골드셋: evals/goldset/complexes.yaml (${acc.total}개)`,
    '',
  ];
  if (acc.accuracy === null) {
    lines.push(
      '**검수 전** — human_checked가 true/false인 항목이 없어요. /dev/goldset(npm run dev)에서 확인한 뒤 다시 실행하세요.',
      '',
    );
    return lines.join('\n');
  }
  lines.push(
    `| 항목 | 값 |`,
    `| --- | --- |`,
    `| 확인한 항목 | ${acc.checked} / ${acc.total} |`,
    `| 맞음 | ${acc.correct} |`,
    `| 틀림 | ${acc.wrong} |`,
    `| 정확도(맞음 ÷ 확인) | ${pct(acc.accuracy)} |`,
    '',
    '## 매칭 방법별',
    '',
    '| 방법 | 확인 | 맞음 | 정확도 |',
    '| --- | --- | --- | --- |',
    ...Object.entries(acc.by_method)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([m, v]) => `| ${m} | ${v.checked} | ${v.correct} | ${pct(v.correct / v.checked)} |`),
    '',
  );
  const wrong = items.filter((i) => i.human_checked === false);
  if (wrong.length) {
    lines.push(
      '## 틀림',
      '',
      '| aptSeq | 실거래 이름 | K-apt 이름 | 방법 | 메모 |',
      '| --- | --- | --- | --- | --- |',
    );
    for (const w of wrong) {
      lines.push(
        `| ${w.apt_seq} | ${w.trade_name} | ${w.kapt_name} (${w.kapt_code}) | ${w.match_method} | ${w.note.replace(/\|/g, '/')} |`,
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

async function main() {
  if (!fs.existsSync(P.goldset)) {
    console.error(`${relPath(P.goldset)}가 없어요. match:complexes를 먼저 실행하세요`);
    process.exit(1);
  }
  const { items } = updateGoldset(fs.readFileSync(P.goldset, 'utf8'), []);
  const acc = goldsetAccuracy(items);
  writeTextAtomic(REPORT, reportMarkdown(items, acc, new Date().toISOString()));
  console.log(
    acc.accuracy === null
      ? `검수 전(확인 0/${acc.total}) → ${relPath(REPORT)}`
      : `정확도 ${pct(acc.accuracy)} (${acc.correct}/${acc.checked}, 전체 ${acc.total}) → ${relPath(REPORT)}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
