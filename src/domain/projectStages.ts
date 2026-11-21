/**
 * P36 B-2 미래 사업 종류별 단계 목록(한 곳). 미래 사업 파일(data-src/future/<id>.yaml)의 `stage`는 이 목록 안의 이름이나 다른 이름이어야 한다
 * (scripts/future/validate.ts가 검사). P37 사업 카드(단계 줄)와 P40 쉬운 설명이 이 목록 하나를 같이 쓴다. 쉬운 설명 문장은 P40에서 쓴다.
 *
 * 용어 확인 전: 단계 이름은 법(도시 및 주거환경정비법 등) 개정으로 바뀔 수 있다(예: 안전진단 → 재건축진단).
 * 원문 대조는 관문 H-56(미래 건물 검토)의 확인 항목이다. 목록 순서 = 진행 순서.
 */

export const PROJECT_KINDS = ['재건축', '재개발', '도시계획시설', '지구단위계획', '기타'] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

export interface ProjectStage {
  /** 화면 이름 */
  name: string;
  /** 고시·사업 파일에 흔히 쓰이는 다른 이름(같은 단계로 본다) */
  aliases?: readonly string[];
}

const 정비: readonly ProjectStage[] = [
  { name: '정비계획 입안·주민공람', aliases: ['정비계획 입안', '주민공람'] },
  { name: '정비구역 지정·정비계획 결정', aliases: ['정비구역 지정', '정비계획 결정'] },
  { name: '조합설립인가' },
  { name: '사업시행인가' },
  { name: '관리처분인가' },
  { name: '이주·철거', aliases: ['이주', '철거'] },
  { name: '착공' },
  { name: '준공' },
];

export const PROJECT_STAGES: Readonly<Record<ProjectKind, readonly ProjectStage[]>> = {
  // 옛 이름(○○진단, 2025년 법 개정 전 이름)은 금지어 검사(src/lib/wording.ts)에 걸리는 말이 들어 있어 다른 이름에 넣지 않았다 — 사업 파일에는 '재건축진단'으로 적는다
  재건축: [{ name: '재건축진단' }, ...정비],
  재개발: 정비,
  도시계획시설: [
    { name: '도시계획시설 결정', aliases: ['결정고시'] },
    { name: '실시계획 인가' },
    { name: '착공' },
    { name: '준공' },
  ],
  지구단위계획: [
    { name: '지구단위계획 입안·주민공람', aliases: ['입안', '주민공람'] },
    { name: '지구단위계획 결정', aliases: ['결정고시', '지구단위계획 결정(변경)'] },
  ],
  기타: [
    { name: '계획 공람', aliases: ['주민공람', '열람공고'] },
    { name: '계획 결정·인가', aliases: ['결정고시', '인가고시'] },
    { name: '착공' },
    { name: '준공' },
  ],
};

/** 단계 이름(또는 다른 이름) → 목록의 순서(0부터). 목록 밖이면 null */
export function stageIndex(kind: ProjectKind, stage: string): number | null {
  const s = stage.trim();
  const i = PROJECT_STAGES[kind].findIndex((x) => x.name === s || (x.aliases ?? []).includes(s));
  return i < 0 ? null : i;
}

/** 단계 이름을 목록의 화면 이름으로(목록 밖이면 null) */
export function canonicalStage(kind: ProjectKind, stage: string): string | null {
  const i = stageIndex(kind, stage);
  return i === null ? null : PROJECT_STAGES[kind][i]!.name;
}
