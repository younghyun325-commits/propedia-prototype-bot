/**
 * A04 리스트업 입력 읽기(Node — 테스트·검토 도구용, 네트워크 없음). 엔진(src/engine/listup)은 파일을 읽지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import type { RegulationsFile } from '../../src/data/regulations';
import type { HubFile } from '../../src/engine/facts/commute';
import type { ListupConditions, ListupData } from '../../src/engine/listup/types';

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

export function loadListupData(root: string): ListupData {
  const pub = (...p: string[]) => path.join(root, 'public', 'data', ...p);
  const hubDir = pub('gangnam', 'commute');
  const commute: Record<string, HubFile | null> = {};
  if (fs.existsSync(hubDir))
    for (const f of fs.readdirSync(hubDir).filter((x) => x.endsWith('.json')).sort()) {
      const h = readJson<HubFile>(path.join(hubDir, f));
      commute[h.hub_id] = h;
    }
  return {
    master: readJson<ComplexMasterFile>(pub('gangnam', 'complex-master.json')),
    conditions: readJson<ListupConditions>(path.join(root, 'src', 'data', 'listup', 'listupConditions.json')),
    commute,
    regulations: fs.existsSync(pub('regulations.json')) ? readJson<RegulationsFile>(pub('regulations.json')) : null,
  };
}
