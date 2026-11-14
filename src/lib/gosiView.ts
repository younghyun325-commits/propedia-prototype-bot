/** 계획·사업 고시 화면 표기(Ctrl K 단지 요약, /dev/gosi 검수). 순수 함수 */
import { linkBasisText, type GosiFile, type PendingReview } from '../data/gosi';

/** 이 단지에 연결된 계획·사업 고시(사업명·단계·기준일·연결 근거). verified가 아니면 '검수 전' 문구가 함께 간다 */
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
              basis: linkBasisText(l),
              verified: l.verified,
            },
          ]
        : [];
    });
}

export type ReviewChoice = 'accept' | 'reject' | 'skip';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

/**
 * P9 A-3 /dev/gosi 버튼: gosi-review.yaml 맨 아래에 붙일 YAML 조각. 파일을 직접 쓰지 않는다(클립보드 복사용).
 * accept이면 지금 범위를 fix 자리에 주석으로 적어 두어 고칠 때만 주석을 푼다.
 */
export function reviewYamlSnippet(
  p: Pick<PendingReview, 'key' | 'title' | 'scope_type' | 'scope_ref'>,
  decision: ReviewChoice,
  checkedOn: string,
): string {
  const lines = [
    `- key: ${p.key}            # ${p.title.replace(/\n/g, ' ')}`,
    `  decision: ${decision}`,
    `  checked_on: ${checkedOn}`,
    `  note: ''`,
  ];
  if (decision === 'accept')
    lines.push(
      `  # fix:                  # 범위를 고칠 때만 주석을 풀어요`,
      `  #   scope_type: ${p.scope_type}`,
      `  #   scope_ref: [${p.scope_ref.map(q).join(', ')}]`,
    );
  return lines.join('\n') + '\n';
}
