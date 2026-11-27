/**
 * P59 1-3 셸로 저장소 파일 고치기 막기(scripts/guard/noShellEdit.mjs, .claude/settings.json PreToolUse 훅).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs(타입 없음)
import { checkCommand } from '../scripts/guard/noShellEdit.mjs';

const ROOT = 'C:/repo/front';
const TMP = 'C:/Users/u/AppData/Local/Temp';
const env = { TEMP: TMP, TMP };
const check = (c: string, cwd = ROOT) => checkCommand(c, { cwd, root: ROOT, env }) as string | null;

describe('P59 셸 편집 막기', () => {
  it('sed -i·perl -i는 막는다(P58 위반 명령 그대로 포함)', () => {
    expect(check(`sed -i 's/import { GLOSSARY_TERMS } from/import { GLOSSARY_INDEX as GLOSSARY_TERMS } from/' tests/p58-words.test.ts`)).toMatch(/sed -i/);
    expect(check(`sed -ri 's/a/b/' x.ts`)).toMatch(/sed -i/);
    expect(check(`perl -pi -e 's/a/b/' x.ts`)).toMatch(/perl -i/);
  });
  it('저장소 안으로 > · >> · tee · Out-File·Set-Content는 막는다', () => {
    expect(check('echo x >> .gitignore')).toMatch(/저장소 파일/);
    expect(check('cat > src/a.ts <<EOF\nhi\nEOF')).toMatch(/저장소 파일/);
    expect(check('npm run x | tee docs/review/a.md')).toMatch(/저장소 파일/);
    expect(check('Get-Content a | Set-Content -Path src/a.ts -Encoding utf8')).toMatch(/저장소 파일/);
    expect(check('"x" | Out-File C:\\repo\\front\\b.txt')).toMatch(/저장소 파일/);
    expect(check('echo x > /c/repo/front/c.txt')).toMatch(/저장소 파일/);
    // Git Bash 모양 cwd(/c/…)에서 상대 경로 — 처음 구현은 path.resolve가 \c\…로 읽어 놓쳤다
    expect(checkCommand('echo x >> .gitignore', { cwd: '/c/repo/front', root: '/c/repo/front', env })).toMatch(/저장소 파일/);
  });
  it('허용: /dev/null·2>&1·임시 폴더(변수 포함)·node_modules/.cache·저장소 밖', () => {
    expect(check('npm run lint 2>&1 | grep x')).toBeNull();
    expect(check('curl -s -o /dev/null url 2>/dev/null')).toBeNull();
    expect(check(`S="${TMP}/claude/scratch"; npm run -s verify > "$S/v.log" 2>&1`)).toBeNull();
    expect(check('node x.js > "$TEMP/out.json"')).toBeNull();
    expect(check('Write-Output 1 > $null')).toBeNull();
    expect(check('eslint . > node_modules/.cache/lint.txt')).toBeNull();
    expect(check('echo x > D:/elsewhere/a.txt')).toBeNull();
  });
  it('따옴표 안·heredoc 본문의 > 는 검사하지 않는다', () => {
    expect(check(`node -e "if (a > b) console.log(1)"`)).toBeNull();
    expect(check(`git commit -q -F - <<'EOF'\nP58: a > b, x >> y\nEOF`)).toBeNull();
    expect(check(`grep -E "a>b" src`)).toBeNull();
  });
  it('풀 수 없는 변수가 경로 맨 앞이면 막고, 뒤쪽 조각(반복 변수)은 기준 폴더로 판정', () => {
    expect(check('echo x > "$OUT/a.txt"')).toMatch(/변수를 풀 수 없어요/);
    // P59 verify 3번 돌리기 명령이 처음 규칙에 막혔다(임시 폴더 안 v59-$i.log)
    expect(check(`S="${TMP}/s"; for i in 2 3; do npm run -s verify > "$S/v59-$i.log" 2>&1; done`)).toBeNull();
    expect(check('for i in 1 2; do echo x > "docs/a-$i.md"; done')).toMatch(/저장소 파일/);
  });
  it('.claude/settings.json에 Bash·PowerShell PreToolUse 훅으로 걸려 있다', () => {
    const s = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '.claude', 'settings.json'), 'utf8'));
    const pre = s.hooks.PreToolUse as { matcher: string; hooks: { command: string }[] }[];
    const h = pre.find((x) => x.matcher === 'Bash|PowerShell')!;
    expect(h.hooks[0]!.command).toContain('scripts/guard/noShellEdit.mjs');
  });
});
