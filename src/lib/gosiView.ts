/** 계획·사업 고시 화면 표기(Ctrl K 단지 요약). 순수 함수 */
import { LINK_BASIS_TEXT, type GosiFile } from '../data/gosi';

/** 이 단지에 연결된 계획·사업 고시(사업명·단계·기준일·연결 근거) */
export function complexGosiLines(gosi: GosiFile | null, complexId: string) {
  if (!gosi) return [];
  return gosi.complex_links
    .filter((l) => l.complex_id === complexId)
    .flatMap((l) => {
      const p = gosi.projects.find((x) => x.project_key === l.project_key);
      return p
        ? [
            {
              key: p.project_key,
              name: p.name,
              stage: p.stage_label ?? p.sub_stage_code,
              asOf: p.stage_as_of,
              basis: LINK_BASIS_TEXT[l.link_basis],
            },
          ]
        : [];
    });
}
