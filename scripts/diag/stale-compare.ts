/**
 * P36 A-1 npm run diag:stale — 나이 계산(P34)에서 뺀 건물과 3D(P35)에서 stale로 뺀 건물을 건물 id로 대조한다(읽기만, 네트워크 없음).
 * GIS건물통합정보 원본(data-src/manual/gis-building)이 있어야 한다. 결과는 화면에만 출력한다.
 */
import { readGangnamBuildings } from '../buildings/build';
import { readTargets } from '../register/targets';
import { compareStale } from './staleCompare';

const read = readGangnamBuildings();
if (!read) {
  console.warn('GIS건물통합정보 서울 파일이 없어 건너뜁니다');
  process.exit(0);
}
const targets = readTargets();
const name = new Map(targets.map((t) => [t.complexId, `${t.name}(${t.assetType === 'apartment' ? '아파트' : '오피스텔'})`]));
const r = compareStale(read.raw, targets);
const byId = new Map(read.raw.map((b) => [b.id, b]));
console.log(`나이 계산에서 뺀 행 ${r.ageRows}개(건물 ${r.age.size}개) · 3D stale ${r.view3d.size}개`);
const multi = [...r.age].filter(([, c]) => c.length > 1);
console.log(`한 건물을 두 단지에서 뺀 경우 ${multi.length}개`);
for (const [id, c] of multi) console.log(`  ${id} · ${c.map((x) => name.get(x)).join(' + ')}`);
const row = (id: string, why: string) => {
  const b = byId.get(id)!;
  console.log(`| ${id} | ${b.bjd} | ${b.pnu} | ${(r.age.get(id) ?? []).join(',') || '-'} | ${b.purposeCode} | ${b.approvedDate ?? '-'} | ${why} |`);
};
console.log('\n| id | 동 | 필지 | 나이 계산 단지 | GIS 용도 | 사용승인일 | 왜 한쪽에만 |');
console.log('|---|---|---|---|---|---|---|');
for (const id of r.onlyAge) row(id, '나이 계산에만');
for (const id of r.only3d) row(id, '3D에만');
