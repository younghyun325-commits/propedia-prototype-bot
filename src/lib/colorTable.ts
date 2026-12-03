/**
 * P33 B-5 3D 건물 색 후보 표(docs/plan/P33-color-table.md). 숫자는 모두 src/lib/colorCheck.ts로 계산하고, 문서는 이 함수 결과 그대로다
 * (`npm run report:colors`가 쓰고 tests/p33-color-table.test.ts가 파일 = 함수 결과인지 본다 — 표를 손으로 고치지 않게).
 * 화면에서는 쓰지 않는다(P35에서 3D를 그릴 때 colors.ts building3d를 쓴다).
 */
import { BASEMAP_SAMPLE, ageStatus, building3d, buildingAge, fitStatus, highlight, pickInk, type AgeStatusKey, type Building3dKey } from '../config/colors';
import { contrastRatio, deltaE, deltaECvd, over } from './colorCheck';

const f1 = (n: number) => n.toFixed(1);
const pair = (a: string, b: string) => `${f1(deltaE(a, b))} / ${f1(deltaECvd(a, b))}`;

type Bg = keyof typeof BASEMAP_SAMPLE;
const BGS = Object.keys(BASEMAP_SAMPLE) as Bg[];
const KEYS = Object.keys(building3d) as Building3dKey[];

/** 후보를 바탕 위에 겹친 색 */
export function on(key: Building3dKey, bg: Bg): string {
  const c = building3d[key];
  return over(c.fill, c.alpha, BASEMAP_SAMPLE[bg].bg);
}

const minOver = (c: string, list: readonly string[]) => {
  let best = { e: Infinity, cvd: Infinity, with: '' };
  for (const x of list) {
    const e = deltaE(c, x);
    const cvd = deltaECvd(c, x);
    if (cvd < best.cvd || (cvd === best.cvd && e < best.e)) best = { e, cvd, with: x };
  }
  return best;
};

export type FutureScore = { key: 'futureA' | 'futureB'; minVsBg: number; minVsBase: number; minCvdVsBg: number; minCvdVsBase: number };
/** 미래 건물 후보 점검값: 바탕·일반 건물과의 가장 작은 차이(보통 시력·색약) */
export function futureScores(): FutureScore[] {
  return (['futureA', 'futureB'] as const).map((key) => {
    const vsBg = BGS.map((bg) => ({ e: deltaE(on(key, bg), BASEMAP_SAMPLE[bg].bg), c: deltaECvd(on(key, bg), BASEMAP_SAMPLE[bg].bg) }));
    const vsBase = BGS.map((bg) => ({ e: deltaE(on(key, bg), on('base', bg)), c: deltaECvd(on(key, bg), on('base', bg)) }));
    return {
      key,
      minVsBg: Math.min(...vsBg.map((x) => x.e)),
      minCvdVsBg: Math.min(...vsBg.map((x) => x.c)),
      minVsBase: Math.min(...vsBase.map((x) => x.e)),
      minCvdVsBase: Math.min(...vsBase.map((x) => x.c)),
    };
  });
}
/** 권장: 바탕·일반 건물과의 가장 작은 색약 ΔE가 더 큰 쪽 */
export function recommendedFuture(): 'futureA' | 'futureB' {
  const [a, b] = futureScores() as [FutureScore, FutureScore];
  return Math.min(a.minCvdVsBg, a.minCvdVsBase) >= Math.min(b.minCvdVsBg, b.minCvdVsBase) ? 'futureA' : 'futureB';
}

export function colorTableMarkdown(): string {
  const fit = Object.values(fitStatus).map((x) => x.fill);
  const L: string[] = [
    '# P33 3D 건물 색 후보 표',
    '',
    '`npm run report:colors`가 `src/config/colors.ts`(building3d·fitStatus·buildingAge·highlight·BASEMAP_SAMPLE)로 만든다. 손으로 고치지 않는다(tests/p33-color-table.test.ts).',
    '색 차이는 `보통 시력 ΔE / 색약 ΔE`(OKLab × 100, 색약은 녹색약·적색약 시뮬레이션 중 작은 값, src/lib/colorCheck.ts). 반투명 색은 바탕 위에 겹친 색으로 잰다.',
    '명암 대비는 WCAG 비율. 3D 건물은 P35에서 그리며 지금 화면에는 쓰지 않는다.',
    '',
    '## 1. 후보',
    '',
    '| 키 | 뜻 | 색 · 불투명도 | 기본 지도 위 | 회색 지도 위 | 회색 지도 건물 블록 위 |',
    '|---|---|---|---|---|---|',
    ...KEYS.map((k) => {
      const c = building3d[k];
      return `| \`building3d.${k}\` | ${c.label} | \`${c.fill}\` · ${c.alpha} | \`${on(k, 'base')}\` | \`${on(k, 'gray')}\` | \`${on(k, 'grayBlock')}\` |`;
    }),
    '',
  ];
  for (const bg of BGS) {
    const b = BASEMAP_SAMPLE[bg];
    L.push(
      `## 2-${BGS.indexOf(bg) + 1}. ${b.label} 바탕(\`${b.bg}\`) 위`,
      '',
      '| 키 | 겹친 색 | 바탕과 | 바탕 대비 | 일반 건물과 | 신호등 4색 중 가장 가까운 색 | 건물 나이 갈색 3단계 중 | 건물 나이 빨강 3단계 중 | 선택 `#5d34a9` | 검색 `#4ab2e6` |',
      '|---|---|---|---|---|---|---|---|---|---|',
    );
    for (const k of KEYS) {
      const c = on(k, bg);
      const fitMin = minOver(c, fit);
      const brown = minOver(c, buildingAge.brown);
      const red = minOver(c, buildingAge.red);
      L.push(
        `| ${k} | \`${c}\` | ${pair(c, b.bg)} | ${contrastRatio(c, b.bg).toFixed(2)} | ${k === 'base' ? '–' : pair(c, on('base', bg))} | ${f1(fitMin.e)} / ${f1(fitMin.cvd)} (\`${fitMin.with}\`) | ${f1(brown.e)} / ${f1(brown.cvd)} (\`${brown.with}\`) | ${f1(red.e)} / ${f1(red.cvd)} (\`${red.with}\`) | ${pair(c, highlight.selected)} | ${pair(c, highlight.search)} |`,
      );
    }
    L.push('');
  }
  const sc = futureScores();
  const rec = recommendedFuture();
  const other = rec === 'futureA' ? 'futureB' : 'futureA';
  const r = sc.find((x) => x.key === rec)!;
  const o = sc.find((x) => x.key === other)!;
  L.push(
    '## 3. 미래 건물 후보 비교와 권장(D15, 계획서 v3 D26)',
    '',
    '| 후보 | 바탕과 가장 작은 차이 | 일반 건물과 가장 작은 차이 |',
    '|---|---|---|',
    ...sc.map((x) => `| ${x.key}(${building3d[x.key].label}) | ${f1(x.minVsBg)} / ${f1(x.minCvdVsBg)} | ${f1(x.minVsBase)} / ${f1(x.minCvdVsBase)} |`),
    '',
    `**권장: ${rec}(${building3d[rec].label}).** 세 바탕(기본·회색·회색 건물 블록)과 일반 건물 중 가장 가까운 것과의 색약 ΔE는 ` +
      `${rec} ${f1(Math.min(r.minCvdVsBg, r.minCvdVsBase))}, ${other} ${f1(Math.min(o.minCvdVsBg, o.minCvdVsBase))}예요. 큰 쪽이 색약이 있어도 더 잘 구분돼요. ` +
      '반투명 흰색은 회색 지도의 흰 바탕과 거의 같은 색이 되어 건물 모양이 사라져요. 하늘색은 신호등·건물 나이(빨강·갈색 계열)와 색상 자체가 달라 뜻이 겹치지 않아요.',
    '',
    '참고: 일반 건물(`building3d.base`)은 신호등 회색 `#898781`보다 훨씬 밝게 두어(위 표의 신호등 열) 회색 핀과 섞이지 않게 했어요. 철거될 건물은 일반 건물을 옅게(불투명도만 낮춤) 한 색이에요.',
    '',
  );
  // P34 E-2 건물 나이 핀 색(D12 잠정 갈색 3단계 + 날짜 없음 = 신호등 회색)
  const ageKeys = Object.keys(ageStatus) as AgeStatusKey[];
  const fitNamed = Object.entries(fitStatus).map(([k, v]) => ({ k, fill: v.fill as string }));
  const code = (s: string) => '`' + s + '`';
  L.push(
    '## 4. P34 건물 나이 핀 색(D12 잠정: 갈색 3단계)',
    '',
    '`colors.ts` `ageStatus`. 핀은 색 + 단계 숫자(1·2·3·?)로 구분한다. 날짜 없음(unknown)은 신호등 회색과 같은 색이라 신호등 열에서 0이 정상.',
    '',
    '| 키 | 색 | 아이콘 · 글자 색(대비) | 서로 가장 가까운 나이 색 | 신호등 4색 중 가장 가까운 색 | 기본 바탕과 | 회색 바탕과 | 일반 건물(3D)과 | 미래 건물 A(3D)와 |',
    '|---|---|---|---|---|---|---|---|---|',
    ...ageKeys.map((k) => {
      const c: string = ageStatus[k].fill;
      const ink = pickInk(c);
      const others = ageKeys.filter((x) => x !== k).map((x) => ageStatus[x].fill as string);
      const self = minOver(c, others);
      const fm = minOver(c, fitNamed.map((x) => x.fill));
      const fk = fitNamed.find((x) => x.fill === fm.with)?.k ?? '';
      return `| ${k} | ${code(c)} | ${ageStatus[k].icon} · ${code(ink.ink)}(${ink.contrast.toFixed(2)}) | ${f1(self.e)} / ${f1(self.cvd)} (${code(self.with)}) | ${f1(fm.e)} / ${f1(fm.cvd)} (${fk} ${code(fm.with)}) | ${pair(c, BASEMAP_SAMPLE.base.bg)} | ${pair(c, BASEMAP_SAMPLE.gray.bg)} | ${pair(c, on('base', 'base'))} | ${pair(c, on('futureA', 'base'))} |`;
    }),
    '',
    '갈색은 보통 시력에서 신호등 빨강(`#d03b3b`)과 색상이 달라 "낡음 = 조건 밖"으로 덜 읽힌다(D12). 다만 색약 시뮬레이션에서는 리모델링 연한 색과 신호등 빨강의 차이가 작은 줄이 있다(위 표 신호등 열). ' +
      '두 색 기준은 한 번에 하나만 보이고(D11 전환) 아이콘도 달라(2 / ✕) 같은 화면에서 섞이지 않는다. 지도 위 글자 색은 날짜 없음만 신호등 회색 핀과 같은 흰색을 쓴다.',
    '',
  );
  return L.join('\n');
}
