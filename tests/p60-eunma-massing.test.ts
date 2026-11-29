/**
 * P60-2 은마 계획 모형: 기록이 형식·검사를 통과(실패 0), 29동·모두 조감도 어림·최고 49층, 층 높이 = 고시 183.0m ÷ 49층, 최고층 동 높이 = 183.0m,
 * 획지 기준 건폐율 ≤ 0.5 + 0.03, 오차 ≤ 5m, 결과 파일 = 기록으로 다시 만든 글(숨길 건물 목록은 verify check:massing이 대조), 배치도 버전(5,850 / 5,893),
 * 기록은 git에 들어가고 원본 그림·겹쳐 보기 캡처는 빠진다, 빈 곳 목록에 계획 모형 없음 3곳.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { buildMassing, checkMassing, MASSING_RULES } from '../scripts/massing/core';
import { MassingYamlSchema } from '../scripts/massing/schema';
import { massingPaths, zonesOf } from '../scripts/massing/io';

const ROOT = path.resolve(__dirname, '..');
// 기록 폴더 경로는 io.ts 한 곳(massingPaths) — 작은 기록 파일만 읽는다(동별 건물 파일·GIS 원본은 읽지 않음, P35 A-1)
const P = massingPaths(ROOT, false);
const y = MassingYamlSchema.parse(YAML.parse(fs.readFileSync(path.join(P.srcDir, 'daechi-eunma.yaml'), 'utf8')));
const zone = zonesOf(P).get('daechi-eunma')!;
const built = buildMassing(y, { zone, existing: [] });

describe('P60-2 은마 계획 모형', () => {
  it('검사 실패 0(경고도 0), 탑 29동 + 저층부·시설 7(P61-1, LOD1.5) · 모두 조감도 어림 · 최고 49층 이하', () => {
    const probs = checkMassing(y, built, { zone, existing: [] });
    expect(probs).toEqual([]);
    const towers = y.buildings.filter((b) => b.part === 'tower');
    expect(towers).toHaveLength(29); // 고정 의도: 은마 모형 기록(H-61 확인 대상) 회귀 값 — HARDCODED_COUNTS.md §6
    expect(y.buildings.filter((b) => b.part !== 'tower')).toHaveLength(7);
    expect(y.buildings.every((b) => b.floors_source === 'rendering_estimate' && b.floors <= 49 && b.floors_note)).toBe(true);
    expect(towers.filter((b) => b.floors === 49)).toHaveLength(16); // 고정 의도: 은마 모형 기록 회귀 값 — HARDCODED_COUNTS.md §6
    expect(y.buildings.filter((b) => b.part !== 'tower').every((b) => b.floors <= 5 && (b.base_floors ?? 0) === 0)).toBe(true);
    expect(y.lod).toBe(1.5);
    expect(y.confirmed).toBe(true); // P63-2d H-61 영현 일괄 승인
    expect(y.checked_by).toBe('영현');
  });
  it('D231 층 높이 = 183.0 ÷ 49(3.7347m), 최고층 동 높이 183.0m, 어떤 동도 183.5m를 넘지 않음', () => {
    expect(built.meta).toMatchObject({ floor_height_m: 3.7347, floor_height_basis: 'notice_height' });
    const hs = built.file.features.map((f) => f.properties.height);
    expect(Math.max(...hs)).toBe(183);
    expect(hs.every((h) => h <= 183 + MASSING_RULES.heightTolM)).toBe(true);
  });
  it('D232 획지(222,152.3㎡) 기준 바닥 비율 ≤ 0.53 · 오차 rms ≤ 5m', () => {
    expect(y.notice).toMatchObject({ coverage_ratio: 0.5, lot_area_m2: 222152.3, max_height_m: 183, max_floors: 49, households: 5893 });
    expect(built.meta.coverage_lot).not.toBeNull();
    expect(built.meta.coverage_lot!).toBeLessThanOrEqual(0.5 + MASSING_RULES.coverageTolerance);
    expect(built.meta.rms_m).toBeLessThanOrEqual(MASSING_RULES.rmsPassM);
    expect(y.georef.control_points).toHaveLength(4);
  });
  it('결과 파일 = 기록으로 다시 만든 글(숨길 건물 목록 밖), gzip 30KB 이하', async () => {
    const f = path.join(ROOT, 'public', 'data', 'massing', 'daechi-eunma.json');
    const saved = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect({ ...built.file, hide_existing: saved.hide_existing }).toEqual(saved);
    // 숨길 지금 건물 = 사람이 확인한 철거 목록 48동과 같음
    const demolish = new Set((JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string; demolish: string[] }[] }).projects.find((p) => p.id === 'daechi-eunma')!.demolish);
    expect(saved.hide_existing).toHaveLength(48); // 고정 의도: 철거 목록 48과 같아야 하는 회귀 값 — HARDCODED_COUNTS.md §6
    expect(saved.hide_existing.every((id: string) => demolish.has(id))).toBe(true);
    const { gzipSync } = await import('node:zlib');
    expect(gzipSync(fs.readFileSync(f)).length).toBeLessThan(30 * 1024);
  });
  it('1-4 배치도 버전: 출처 메모와 pre_notice(카드 출처 줄), 결과 파일에도 pre_notice', () => {
    const s1 = y.sources.find((s) => s.id === 's1')!;
    expect(s1).toMatchObject({ kind: 'site_plan', pre_notice: true });
    expect(s1.note).toBe('고시(2025-655)와 세대수 다름: 배치도 5,850 / 고시 5,893');
    expect(built.file.sources.find((s) => s.id === 's1')!.pre_notice).toBe(true);
    expect(y.sources.find((s) => s.id === 's-notice')).toMatchObject({ kind: 'notice_table', date: '2025-11-27' });
  });
  it('기록은 git에 들어가고 원본 그림·겹쳐 보기 캡처는 빠진다', () => {
    const ignored = (rel: string) => {
      try {
        execFileSync('git', ['check-ignore', '-q', rel], { cwd: ROOT });
        return true;
      } catch {
        return false;
      }
    };
    expect(ignored('data-src/manual/massing/daechi-eunma.yaml')).toBe(false);
    expect(ignored('data-src/manual/massing/daechi-eunma.meta.json')).toBe(false);
    expect(ignored('data-src/manual/massing/_sources/daechi-eunma/site-plan.png')).toBe(true);
    expect(ignored('docs/screens/p60/p60-eunma-overlay-50-1280.png')).toBe(true);
  });
  it('빈 곳 목록: 계획 모형 없음 2곳(은마·도곡개포한신(P61-2)은 빠짐) · 모아타운 15쪽은 그림 없음(P61-1 확인일)', () => {
    const md = fs.readFileSync(path.join(ROOT, 'docs', 'review', 'MEDIA_TODO.md'), 'utf8');
    const sec = md.split('## 계획 모형(동별 3D) 없음 2곳')[1]!.split('\n## ')[0]!;
    for (const id of ['daechi-eunma', 'dogok-gaepo-hanshin']) expect(sec).not.toContain(id);
    for (const id of ['apgujeong-6-1-hanyang7', 'ilwon-daecheong-north-moatown']) expect(sec).toContain(id);
    expect(sec).toContain('고시 15쪽 그림 없음(2026-11-28 확인)');
  });
});
