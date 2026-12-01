/**
 * A04 브라우저용 리스트업 입력 읽기(A05 `/list` 화면이 쓸 것 — 이번에는 함수만, 화면 연결 없음).
 * 받기는 기존 같은 출처 로더(data/loadJson createJsonLoader — 한 번만 받고 캐시, 실패는 공통 안내)만 쓴다(새 fetch 자리 없음 — tests/p11-screens).
 * 단지 마스터는 부를 때 한 번(첫 화면 묶음에 넣지 않음 — check:dist가 마스터 주소를 첫 화면에서 막음). 통근 파일은 프로필의 목적지 하나만.
 */
import { z } from 'zod';
import conditions from '../../data/listup/listupConditions.json';
import { COMPLEX_MASTER_PATH, type ComplexMasterFile } from '../../data/complexMaster';
import { createJsonLoader, type JsonLoader } from '../../data/loadJson';
import { regulationsLoader } from '../../data/loadRegulations';
import type { HubFile } from '../../engine/facts/commute';
import type { ListupConditions, ListupData } from '../../engine/listup/types';

/** 마스터는 build:complex-master·check:complexes가 모양을 검사한 생성 파일이라 큰 스키마 대신 머리만 본다 */
const MasterHead = z.custom<ComplexMasterFile>((v) => !!v && typeof v === 'object' && Array.isArray((v as { complexes?: unknown }).complexes));
const HubHead = z.custom<HubFile>((v) => !!v && typeof v === 'object' && typeof (v as { hub_id?: unknown }).hub_id === 'string');

export const masterLoader = createJsonLoader<ComplexMasterFile>(COMPLEX_MASTER_PATH, MasterHead, 'complex-master.json');
export const commuteHubPath = (hubId: string) => `/data/gangnam/commute/${encodeURIComponent(hubId)}.json`;
const hubLoaders = new Map<string, JsonLoader<HubFile>>();
const hubLoader = (hubId: string) => {
  let l = hubLoaders.get(hubId);
  if (!l) hubLoaders.set(hubId, (l = createJsonLoader<HubFile>(commuteHubPath(hubId), HubHead, `commute/${hubId}.json`)));
  return l;
};

export async function loadListupData(opts: { hubId?: string | null } = {}): Promise<ListupData> {
  const [master, regulations, hub] = await Promise.all([
    masterLoader.load(),
    regulationsLoader.load().catch(() => null),
    opts.hubId ? hubLoader(opts.hubId).load().catch(() => null) : Promise.resolve(null),
  ]);
  return { master, conditions: conditions as ListupConditions, commute: opts.hubId ? { [opts.hubId]: hub } : {}, regulations };
}
