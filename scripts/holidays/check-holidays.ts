/**
 * A11a-1 D-5 `npm run check:holidays` — 특일 정보 API 목록(src/data/calls/holidays.json)과 수동 목록(holidays-manual.json)이 둘 다 있으면 날짜 차이를 경고한다.
 * 차이는 경고(종료 코드 0), 수동 JSON이 yaml과 다르면 실패. 지금 어느 쪽을 쓰는지(holidaySourceFrom 규칙)도 한 줄로. 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/env';
import { diffHolidays, MANUAL_JSON, manualJson, readManualYaml } from './manual';
import { holidaySourceFrom, type HolidayList, type ManualHolidayList } from '../../src/engine/calls/holidaySet';

const api = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'calls', 'holidays.json'), 'utf8')) as HolidayList;
const manual = JSON.parse(fs.readFileSync(MANUAL_JSON(ROOT), 'utf8')) as ManualHolidayList;
let code = 0;
if (fs.readFileSync(MANUAL_JSON(ROOT), 'utf8') !== manualJson(readManualYaml(ROOT))) {
  console.error('holidays-manual.json이 yaml과 달라요 — npm run build:holidays-manual');
  code = 1;
}
const src = holidaySourceFrom(api, manual);
console.log(`check:holidays: 지금 쓰는 목록 = ${src.kind === 'api' ? 'API' : src.kind === 'manual' ? `수동(${src.confirmed ? '확인됨' : '확인 전 — 통화 막힘'})` : '없음(통화 막힘)'}`);
if (api.status !== 'not_fetched' && api.days.length) {
  const years = manual.years.filter((y) => (api.years ?? []).includes(y));
  const d = diffHolidays(api.days, manual.days, years);
  if (d.onlyApi.length || d.onlyManual.length) {
    console.warn(`경고: API에만 ${d.onlyApi.join(', ') || '없음'} · 수동에만 ${d.onlyManual.join(', ') || '없음'}`);
  } else console.log(`API 목록과 수동 목록이 같아요(${years.join('·')}년)`);
} else console.log('API 목록이 없어 비교하지 않았어요(특일 정보 미수집).');
process.exitCode = code;
