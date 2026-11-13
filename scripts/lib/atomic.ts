/**
 * 출력 파일 교체: 임시 파일에 먼저 쓰고, 검증이 모두 통과한 뒤에만 원래 파일과 바꾼다.
 * 검증이 실패하면 임시 파일을 지우고 원래 파일은 건드리지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface PendingOutput {
  /** 최종 경로 */
  file: string;
  content: string;
}

export class OutputValidationError extends Error {
  constructor(readonly errors: string[]) {
    super(
      `검증 실패 ${errors.length}건: 기존 파일을 바꾸지 않았어요\n  - ${errors.join('\n  - ')}`,
    );
    this.name = 'OutputValidationError';
  }
}

const tmpPath = (file: string) => `${file}.tmp-${process.pid}`;

/**
 * 1) 모든 출력을 임시 파일에 쓴다.
 * 2) validate(임시 파일 경로 → 최종 경로 맵)가 오류 목록을 돌려주면 임시 파일을 지우고 throw.
 * 3) 오류가 없으면 임시 파일을 최종 경로로 rename한다.
 */
export function commitOutputs(
  outputs: readonly PendingOutput[],
  validate: (tmpFiles: ReadonlyMap<string, string>) => string[],
): void {
  const tmps = new Map<string, string>();
  try {
    for (const o of outputs) {
      fs.mkdirSync(path.dirname(o.file), { recursive: true });
      const t = tmpPath(o.file);
      fs.writeFileSync(t, o.content, 'utf8');
      tmps.set(o.file, t);
    }
    const errors = validate(tmps);
    if (errors.length) throw new OutputValidationError(errors);
    for (const [file, t] of tmps) fs.renameSync(t, file);
    tmps.clear();
  } finally {
    for (const t of tmps.values()) fs.rmSync(t, { force: true });
  }
}
