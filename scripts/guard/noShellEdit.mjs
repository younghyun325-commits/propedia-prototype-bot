#!/usr/bin/env node
/**
 * P59 1-3 편집 규칙(CLAUDE.md 맨 위 "파일은 편집 도구로만") 지키기 — Claude Code PreToolUse 훅(.claude/settings.json, Bash·PowerShell).
 * 셸로 저장소 파일을 고치는 명령을 실행 전에 막는다:
 *  - sed -i · perl -i(제자리 고치기)
 *  - 출력 돌리기 `>` `>>` · `tee` · PowerShell Out-File·Set-Content·Add-Content 의 대상이 저장소 안 경로일 때
 * 허용: /dev/null·NUL·$null, 임시 폴더(TEMP·TMP·os.tmpdir — 스크래치패드 포함), 저장소 안 node_modules/.cache, 저장소 밖 경로.
 * 따옴표 안 글자(`node -e "a>b"`, 커밋 메시지)와 heredoc·here-string 본문은 검사하지 않는다. 변수로 된 대상은 같은 명령 안 대입(S="…")과
 * 환경 변수(TEMP 등)로 풀고, 풀 수 없으면 막는다(경로를 글자로 쓰라는 안내).
 * 수집·빌드 스크립트가 결과 파일을 쓰는 것은 이 훅과 상관없다(셸 리디렉션이 아님). git hook으로는 "어떤 도구로 고쳤는지"를 알 수 없어 여기서 막는다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Git Bash /c/Users → C:/Users (path.resolve가 /c/…를 현재 드라이브의 \c\…로 읽지 않게) */
const winPath = (p) => {
  const s = String(p).replace(/\\/g, '/');
  const m = s.match(/^\/([a-zA-Z])(\/.*|)$/);
  return m ? `${m[1]}:${m[2] || '/'}` : s;
};
const norm = (p) => winPath(p).replace(/\/+$/, '').toLowerCase();
const within = (p, dir) => p === dir || p.startsWith(dir + '/');

/** 따옴표 밖 글자만 남긴 표시(따옴표 안은 공백으로) + heredoc·here-string 본문 지우기 */
export function maskQuoted(cmd) {
  // heredoc: <<'EOF' / <<EOF / <<-EOF … 줄 끝까지 본문 제거
  let text = cmd.replace(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1[^\n]*\n[\s\S]*?\n\s*\2\s*(?=\n|$)/g, (m) => m.split('\n')[0]);
  // PowerShell here-string @' … '@ / @" … "@
  text = text.replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, '@HERE@');
  let out = '';
  let q = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '\\' && q === '"' && i + 1 < text.length) {
        out += '  ';
        i++;
        continue;
      }
      if (c === q) {
        q = null;
        out += c;
      } else out += c === '\n' ? '\n' : ' ';
      continue;
    }
    if (c === '"' || c === "'") q = c;
    out += c;
  }
  return { masked: out, original: text };
}

/** 원래 글에서 i부터 대상 토큰 하나(따옴표 포함 가능) */
function tokenAt(src, i) {
  while (i < src.length && /[ \t]/.test(src[i])) i++;
  if (i >= src.length) return null;
  const c = src[i];
  if (c === '"' || c === "'") {
    const j = src.indexOf(c, i + 1);
    return j < 0 ? src.slice(i + 1) : src.slice(i + 1, j);
  }
  const m = src.slice(i).match(/^[^\s;|&<>()]+/);
  return m ? m[0] : null;
}

function resolveVars(target, cmd, env) {
  const vars = {};
  for (const m of cmd.matchAll(/(?:^|[\s;&(])([A-Za-z_][A-Za-z0-9_]*)=(?:"([^"]*)"|'([^']*)'|([^\s;&|]+))/g)) vars[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
  for (const m of cmd.matchAll(/\$([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) vars[m[1]] = m[2] ?? m[3] ?? ''; // PowerShell $S="…"
  // 풀 수 없는 변수가 경로 맨 앞(기준 폴더를 모름)일 때만 "풀 수 없음". 뒤쪽 조각(반복 변수 `v-$i.log` 등)은 글자로 두고 기준 폴더로 판정한다
  let unresolved = false;
  const out = target.replace(/\$\{?(?:env:)?([A-Za-z_][A-Za-z0-9_]*)(?::[?-][^}]*)?\}?/g, (m, name, offset) => {
    if (name === 'null') return '/dev/null';
    const v = vars[name] ?? env[name] ?? env[name.toUpperCase()];
    if (v === undefined) {
      if (offset === 0) unresolved = true;
      return 'VAR';
    }
    return v;
  });
  return { value: out, unresolved };
}

/** 막을 까닭(없으면 null) */
export function checkCommand(command, { cwd, root, env = process.env } = {}) {
  if (!command) return null;
  const { masked, original } = maskQuoted(command);
  const repo = norm(root);
  const allowDirs = [env.TEMP, env.TMP, os.tmpdir(), '/tmp'].filter(Boolean).map(norm);
  const cache = `${repo}/node_modules/.cache`;
  if (/(^|[\s;&|(])sed\s+(?:-[^\s]*\s+)*-[a-zA-Z]*i/.test(masked) || /(^|[\s;&|(])sed\s+[^|;&]*\s--in-place/.test(masked))
    return '저장소 파일을 sed -i로 고치지 않아요. 편집 도구(Edit·Write)를 쓰세요(CLAUDE.md 작업 규칙).';
  if (/(^|[\s;&|(])perl\s+(?:-[^\s]*\s+)*-[a-zA-Z]*i/.test(masked)) return '저장소 파일을 perl -i로 고치지 않아요. 편집 도구(Edit·Write)를 쓰세요(CLAUDE.md 작업 규칙).';
  const targets = [];
  // > · >> (2>&1·>&·->·=> 제외)
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] !== '>') continue;
    const prev = masked[i - 1];
    if (prev === '-' || prev === '=' || prev === '>') continue;
    let j = i + 1;
    if (masked[j] === '>') j++;
    if (masked[j] === '&' || masked[j] === '(') continue;
    const t = tokenAt(original, j);
    if (t) targets.push(t);
    i = j;
  }
  // tee [-a] 대상
  for (const m of masked.matchAll(/(^|[\s;&|(])tee\s+((?:-[a-zA-Z]+\s+)*)/g)) {
    const t = tokenAt(original, m.index + m[0].length);
    if (t) targets.push(t);
  }
  // PowerShell Out-File·Set-Content·Add-Content
  for (const m of masked.matchAll(/\b(Out-File|Set-Content|Add-Content)\b/gi)) {
    const rest = masked.slice(m.index + m[0].length);
    const named = rest.match(/^[^|;]*?-(?:FilePath|Path|LiteralPath)\s+/i);
    const at = m.index + m[0].length + (named ? named.index + named[0].length : 0);
    const t = tokenAt(original, named ? at : at);
    if (t && !t.startsWith('-')) targets.push(t);
  }
  for (const raw of targets) {
    const { value, unresolved } = resolveVars(raw, original, env);
    if (unresolved) return `출력 대상 "${raw}"의 변수를 풀 수 없어요. 저장소 밖(임시 폴더) 경로를 글자로 쓰거나, 저장소 파일은 편집 도구로 고치세요.`;
    if (/^(\/dev\/null|nul|\$null)$/i.test(value)) continue;
    const v = winPath(value);
    const abs = norm(/^([a-zA-Z]:\/|\/)/.test(v) ? v : path.resolve(winPath(cwd || root), v));
    if (allowDirs.some((d) => within(abs, d)) || within(abs, cache)) continue;
    if (within(abs, repo)) return `셸 출력 돌리기로 저장소 파일(${raw})을 쓰지 않아요. 편집 도구(Edit·Write)를 쓰거나, 기록은 임시 폴더에 두세요(CLAUDE.md 작업 규칙).`;
  }
  return null;
}

function main() {
  let input = '';
  try {
    input = fs.readFileSync(0, 'utf8');
  } catch {
    return;
  }
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    return;
  }
  const root = process.env.CLAUDE_PROJECT_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const reason = checkCommand(data?.tool_input?.command ?? '', { cwd: data?.cwd || root, root });
  if (reason)
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
