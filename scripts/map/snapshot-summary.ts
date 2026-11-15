/**
 * P15 A-3 사이드바용 지도 기준일 요약 public/data/map/snapshot-summary.json = {origin_commit, exported_at, as_of}.
 * SNAPSHOT.json(파일별 sha256 등, 240KB)은 /dev/map-status만 읽고, 사이드바는 이 요약만 읽는다.
 * map:export가 SNAPSHOT.json을 쓸 때 함께 쓴다. `npm run map:summary`는 이미 있는 SNAPSHOT.json에서 다시 만든다(원본 저장소를 쓰지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface SnapshotSummary {
  origin_commit: string;
  exported_at: string;
  as_of: string;
}

export function snapshotSummary(snap: {
  origin: { commit: string };
  extracted_at: string;
  as_of: string;
}): SnapshotSummary {
  return { origin_commit: snap.origin.commit, exported_at: snap.extracted_at, as_of: snap.as_of };
}

export const SUMMARY_FILE = 'snapshot-summary.json';

export function writeSnapshotSummary(dir: string): SnapshotSummary {
  const snap = JSON.parse(fs.readFileSync(path.join(dir, 'SNAPSHOT.json'), 'utf8'));
  const s = snapshotSummary(snap);
  fs.writeFileSync(path.join(dir, SUMMARY_FILE), `${JSON.stringify(s, null, 1)}\n`);
  return s;
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const dir = path.join(process.cwd(), 'public', 'data', 'map');
  const s = writeSnapshotSummary(dir);
  const bytes = fs.statSync(path.join(dir, SUMMARY_FILE)).size;
  console.log(`snapshot-summary.json: ${JSON.stringify(s)} (${bytes} bytes)`);
}
