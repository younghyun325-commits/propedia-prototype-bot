/**
 * A11b-2(D364) 승인된 대본 목록 — `npm run build:server`가 data-src/check-script.yaml(→ checkTexts.json script)로 만든
 * src/server/generated/approved-scripts.json `{ version, hash }[]`(hash = 대본 틀의 canonical JSON SHA-256).
 * 단지마다 대본 전문 해시는 단지 이름·스위치·질문이 들어가 목록으로 만들 수 없어서, 서버는 ① 요청의 대본 버전 + 지금 대본 틀 해시가 목록에 **정확히** 있는지,
 * ② 통화 기록의 단지 대본 해시가 사용자가 요청 때 승인한 해시와 같은지(canPlaceCall SCRIPT_HASH_MISMATCH)를 본다. 목록이 비면 거부(안전한 쪽).
 */
import approved from './generated/approved-scripts.json';
import { CHECK_TEXTS } from '../engine/check/questions';
import { canonicalJson, sha256Hex } from '../engine/check/consentHash';

export interface ApprovedScript {
  version: string;
  hash: string;
}

export const APPROVED_SCRIPTS: readonly ApprovedScript[] = approved as ApprovedScript[];

/** 대본 틀 해시(앱·서버·빌드가 같은 식) */
export const scriptTemplateHash = (script: unknown = CHECK_TEXTS.script): Promise<string> => sha256Hex(canonicalJson(script));

/** 버전과 그 틀 해시가 목록에 정확히 있는가 — 목록이 비면 거짓 */
export function isApprovedScript(version: string, templateHash: string, list: readonly ApprovedScript[] = APPROVED_SCRIPTS): boolean {
  return list.length > 0 && list.some((x) => x.version === version && x.hash === templateHash);
}

/** 요청 대본 버전이 지금 승인 목록 안의 지금 틀인가(서버 처리 함수가 씀) */
export async function requestScriptApproved(version: string, list: readonly ApprovedScript[] = APPROVED_SCRIPTS): Promise<boolean> {
  if (version !== CHECK_TEXTS.script.version) return false;
  return isApprovedScript(version, await scriptTemplateHash(), list);
}
