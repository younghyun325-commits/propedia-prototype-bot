/**
 * P36 C-2 추출 후보 → 사업 파일(yaml) 채우기(순수: 글 → 글, 주석·순서 유지). 규칙(D34·D31):
 *  - 필드마다 decide()가 값 하나를 낼 때만 채운다(여러 개면 비우고 후보만 보고).
 *  - 사람이 이미 적은 값(null이 아닌 값)은 덮어쓰지 않는다.
 *  - 검토 끝인 사업은 채우지 않는다(검토 상태를 "검토 전"으로 되돌리지 않음 — 새 값은 보고만).
 *  - 채운 숫자의 source는 그 고시(gosi_ref = 등록함 id)를 가리키는 사업 출처 id. 없으면 채우지 않는다.
 */
import YAML from 'yaml';
import { decide, type Candidate } from './extract-rules';
import { ENVELOPE_FIELDS, type EnvelopeField } from './schema';

export type FillOutcome = 'filled' | 'kept_human' | 'multiple' | 'none' | 'reviewed' | 'no_source';

export interface FillResult {
  text: string;
  changed: boolean;
  fields: Record<EnvelopeField, FillOutcome>;
}

export function fillProjectYaml(text: string, gosiId: string, cands: readonly Candidate[]): FillResult {
  const doc = YAML.parseDocument(text);
  const reviewed = doc.getIn(['review', 'status']) === '검토 끝';
  const sources = (doc.get('sources') as YAML.YAMLSeq | undefined)?.toJSON() as { id: string; gosi_ref?: string | null }[] | undefined;
  const src = sources?.find((s) => s.gosi_ref === gosiId)?.id ?? null;
  const fields = {} as Record<EnvelopeField, FillOutcome>;
  let changed = false;
  for (const f of ENVELOPE_FIELDS) {
    const mine = cands.filter((c) => c.field === f);
    const d = decide(mine);
    const cur = doc.getIn(['envelope', f]);
    if (cur !== null && cur !== undefined) fields[f] = 'kept_human';
    else if (!mine.length) fields[f] = 'none';
    else if (!d) fields[f] = 'multiple';
    else if (reviewed) fields[f] = 'reviewed';
    else if (!src) fields[f] = 'no_source';
    else {
      const node = doc.createNode(d.kind ? { value: d.value, source: src, page: d.page, kind: d.kind } : { value: d.value, source: src, page: d.page });
      (node as YAML.YAMLMap).flow = true;
      doc.setIn(['envelope', f], node);
      fields[f] = 'filled';
      changed = true;
    }
  }
  return { text: changed ? doc.toString({ lineWidth: 0 }) : text, changed, fields };
}

/** 등록함 글에 pdf_sha256을 적는다(주석 유지). 이미 다른 값이면 오류 — 원본 PDF가 바뀐 것 */
export function setInboxSha(text: string, id: string, sha: string): { text: string; changed: boolean } {
  const doc = YAML.parseDocument(text);
  const seq = doc.contents as YAML.YAMLSeq | null;
  const items = seq && YAML.isSeq(seq) ? seq.items : [];
  const item = items.find((x) => YAML.isMap(x) && x.get('id') === id) as YAML.YAMLMap | undefined;
  if (!item) throw new Error(`gosi-inbox.yaml에 ${id}가 없어요`);
  const cur = item.get('pdf_sha256');
  if (cur && cur !== sha)
    throw new Error(`${id}: PDF 해시가 등록함 값과 달라요(등록 ${String(cur).slice(0, 12)}… · 지금 ${sha.slice(0, 12)}…). 원본이 바뀌었어요 — 확인 뒤 pdf_sha256을 비우고 다시 실행해 주세요`);
  if (cur === sha) return { text, changed: false };
  item.set('pdf_sha256', sha);
  return { text: doc.toString({ lineWidth: 0 }), changed: true };
}
