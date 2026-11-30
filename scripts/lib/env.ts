/**
 * .env.local 읽기(scripts 전용). 앱(src/)에서 import하지 않는다.
 * 키 값은 절대 출력하지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ENV_LOCAL_PATH = path.join(ROOT, '.env.local');

/** 이 프로젝트가 쓰는 키 이름 */
export const SECRET_KEYS = [
  'ECOS_API_KEY',
  'FINLIFE_API_KEY',
  'DATA_GO_KR_API_KEY',
  'VWORLD_API_KEY',
  // P13 배경 지도(WMTS) 브라우저용 키. 개발 서버 미들웨어(/api/map-config)만 읽고, check:secrets가 dist에 값이 없는지 본다
  'VWORLD_WMTS_KEY',
  // P18 서울 열린데이터광장(중개업소·학원 교습소정보). scripts만 읽는다
  'SEOUL_OPEN_DATA_KEY',
  // A01 F-3 새 제품 서버 키(아직 쓰는 코드 없음 — 값이 생기면 dist·dist-review에서 찾는다). 모두 서버 함수 전용
  'SUPABASE_SERVICE_ROLE_KEY',
  'ANTHROPIC_API_KEY',
  'TOSS_SECRET_KEY',
  'VOICE_API_KEY',
  'VOICE_WEBHOOK_SECRET',
  'CRON_SECRET',
  // P42 연결 코드 저장소(Upstash) 쓰기 토큰 — 서버 함수만
  'UPSTASH_REDIS_REST_TOKEN',
  // A03b 오디세이 대중교통 길찾기 서버(IP) 키 — scripts/commute/fetch-odsay.ts만(시험 20건 이하, D291)
  'ODSAY_API_KEY',
] as const;
export type SecretKey = (typeof SECRET_KEYS)[number];

/** KEY=VALUE 형식만 읽는다. 주석(#)과 빈 줄은 건너뛰고, 값을 감싼 따옴표는 벗긴다. */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

export function readEnvFile(file: string = ENV_LOCAL_PATH): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  return parseEnv(fs.readFileSync(file, 'utf8'));
}

/** process.env가 우선, 없으면 .env.local. 빈 문자열은 없음으로 본다. */
export function getSecret(name: SecretKey): string | null {
  const v = process.env[name] ?? readEnvFile()[name] ?? '';
  return v.trim() === '' ? null : v.trim();
}

/** 오류 메시지에 키가 섞이지 않게 가린다. */
export function maskSecrets(text: string, secrets: readonly (string | null)[]): string {
  let out = text;
  for (const s of secrets) if (s) out = out.split(s).join('****');
  return out;
}
