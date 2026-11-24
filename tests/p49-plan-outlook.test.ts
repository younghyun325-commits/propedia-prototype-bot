/**
 * P49 C-1 "계획대로 되면"(D138): 구역 안 먼저 · 주변은 '주변 미래 사업'과 같은 거리 규칙(P37 nearbyFutureProjects, 1km — 새 숫자 없음),
 * 숫자는 future-projects.json에 있는 것만(원문 쪽), 자료 대기 사업은 한 줄, 단계 표기 n/13.
 * 실제 자료: 은마(구역 안)·한양7차 근처 단지·사업 없는 단지(P49_PRINT=1이면 전문 출력 — 보고서용).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { planOutlook, PLAN_NUMBER_KEYS, type PlanReady } from '../src/domain/planOutlook';
import { nearbyFutureProjects, drawableProjects, stageLine } from '../src/features/map/future/model';
import { NEARBY_M } from '../src/features/map/future/ids';
import type { FutureProjectsFile } from '../src/data/future';
import { loadComplexPoints } from '../scripts/lib/complexPoints';
import { PLAN_OUTLOOK_COPY as C } from '../src/lib/prosConsCopy';

const ROOT = path.resolve(__dirname, '..');
const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/future-projects.json'), 'utf8')) as FutureProjectsFile;
const { points } = loadComplexPoints(ROOT);
const pt = (id: string) => {
  const p = points.find((x) => x.complexId === id)!;
  return [p.lon, p.lat] as const;
};
const EUNMA = 'kapt:A13583507';

describe('P49 planOutlook 규칙', () => {
  it('점·자료가 없으면 빈 목록', () => {
    expect(planOutlook(null, file)).toEqual([]);
    expect(planOutlook([127, 37.5], null)).toEqual([]);
  });
  it('은마: 은마 구역 안(거리 0) → 첫 줄, 단계 n/13 · 남은 단계', () => {
    const it0 = planOutlook(pt(EUNMA), file)[0] as PlanReady;
    expect(it0.id).toBe('daechi-eunma');
    expect(it0.inside).toBe(true);
    expect(it0.distanceM).toBe(0);
    const total = stageLine('재건축', file.projects.find((p) => p.id === 'daechi-eunma')!.stage_index).length;
    expect(it0.stage).toEqual({ current: 3, total, name: '정비구역 지정·정비계획 결정', left: total - 3 });
  });
  it('숫자는 자료에 있는 것만(최고 층수·세대수·용적률·구역 면적), 값마다 원문 쪽·출처', () => {
    const it0 = planOutlook(pt(EUNMA), file)[0] as PlanReady;
    const p = file.projects.find((x) => x.id === 'daechi-eunma')!;
    expect(it0.numbers.map((n) => n.key)).toEqual(PLAN_NUMBER_KEYS.filter((k) => p.numbers[k]));
    for (const n of it0.numbers) {
      expect(n.value).toBe(p.numbers[n.key]!.value);
      expect(n.page).toBe(p.numbers[n.key]!.page);
      expect(n.pageText).toBe(`원문 ${n.page}쪽`);
    }
    expect(it0.numbers.map((n) => n.text)).toEqual(['최고 49층', '5,893세대', '용적률 331.9%', '구역 면적 243,552.6㎡']);
  });
  it('주변 사업 목록 = 주변 미래 사업 섹션과 같은 함수·거리(새 반경 없음)', () => {
    for (const p of points.slice(0, 200)) {
      const a = planOutlook([p.lon, p.lat], file).filter((x) => x.kind === 'ready');
      const b = nearbyFutureProjects([p.lon, p.lat], drawableProjects(file));
      expect(a.map((x) => [x.id, x.distanceM])).toEqual(b.map((x) => [x.project.id, x.distanceM]));
    }
    expect(NEARBY_M).toBe(1000);
  });
  it('자료 대기 사업(도형을 아는 것만): 한 줄(kind pending), 숫자 없음', () => {
    const zone = file.projects.find((x) => x.id === 'daechi-eunma')!.zone;
    const r = planOutlook(pt(EUNMA), { projects: [] }, [{ id: 'ilwon-daecheong-north-moatown', name: '대청마을 북측 모아타운', zone }]);
    expect(r).toEqual([{ kind: 'pending', id: 'ilwon-daecheong-north-moatown', name: '대청마을 북측 모아타운', inside: true, distanceM: 0 }]);
  });
  it('구역 안 먼저, 그다음 가까운 순', () => {
    for (const p of points) {
      const r = planOutlook([p.lon, p.lat], file);
      for (let i = 1; i < r.length; i++) expect(r[i]!.distanceM).toBeGreaterThanOrEqual(r[i - 1]!.distanceM);
    }
  });
  it('문구: 고정 문구·시점·가격 예측 없음', () => {
    expect(C.footer).toBe('계획은 바뀔 수 있어요. 언제 끝날지는 알 수 없어요.');
    for (const t of [C.footer, C.pending, C.inside, C.view3d, C.now(2, 13, 'x'), C.left(3), C.distance(420)]) expect(t).not.toMatch(/년 뒤|완공|오를|상승|가격|수익|전망|예상/);
  });
});

describe('P49 실제 자료 표본', () => {
  const hanyangNear = points.find((p) => {
    const r = planOutlook([p.lon, p.lat], file);
    return r[0]?.id === 'apgujeong-6-1-hanyang7' && !r[0].inside;
  });
  const none = points.find((p) => planOutlook([p.lon, p.lat], file).length === 0)!;
  it('한양7차 근처(구역 밖) 단지가 있고, 사업이 없는 단지도 있다', () => {
    expect(hanyangNear).toBeDefined();
    expect(none).toBeDefined();
    if (process.env.P49_PRINT) {
      const show = (label: string, id: string) => {
        const r = planOutlook(pt(id), file);
        const lines = r.map((x) =>
          x.kind === 'pending'
            ? `  · ${x.name}: ${C.pending}`
            : [
                `  · ${C.what(x.projectKind, x.name)}`,
                x.stage ? `    ${C.now(x.stage.current, x.stage.total, x.stage.name)} · ${C.left(x.stage.left)}` : '',
                x.numbers.length ? `    ${C.numbersLead}${x.numbers.map((n) => `${n.text}(${n.pageText})`).join(' · ')}` : '',
                `    ${x.inside ? C.inside : C.distance(x.distanceM)}`,
              ]
                .filter(Boolean)
                .join('\n'),
        );
        console.log(`\n## ${label} ${id}\n${r.length ? `머리: ${C.head(r[0]!.name, r[0]!.kind === 'ready' ? (r[0]!.stage?.current ?? null) : null, r[0]!.kind === 'ready' ? (r[0]!.stage?.total ?? null) : null, r.length - 1)}\n${lines.join('\n')}\n  ${C.footer}` : '(섹션 없음)'}`);
      };
      show('은마', EUNMA);
      show(`한양7차 근처(${hanyangNear!.name})`, hanyangNear!.complexId);
      show(`사업 없는 단지(${none.name})`, none.complexId);
    }
  });
});
