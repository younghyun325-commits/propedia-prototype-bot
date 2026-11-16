/**
 * P19 단위 테스트: A-1 통화 대본 말하기 정리, A-2 전화 메모 판정, A-3 학원 분야·제외 스위치, B 프리셋 형식, E 데이터 현황, check:dist 표식.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BASE_QUESTIONS,
  UNSPEAKABLE_RE,
  buildCallScript,
  defaultQuestions,
  scriptText,
  shortBrokerName,
  speakBandLabel,
  speakable,
  splitQuestions,
  speakMan,
  type ScriptContext,
} from '../src/lib/callScript';
import { DEFAULT_SPEAK, SPEAK_KEYS } from '../src/store/contacts';
import { AREA_BANDS, OFFICETEL_BANDS, anyBandLabel } from '../src/engine/areaBand';
import { PHONE_MEMO_NOTE, phoneHasMemo, telHref } from '../src/data/brokers';
import {
  ACADEMY_EXCLUDABLE_FIELDS,
  academyCount,
  educationDataOf,
  judgeEduItem,
} from '../src/engine/education';
import { ComplexEducationFileSchema } from '../src/data/education';
import { educationInput } from '../src/lib/regionsModel';
import { academyFieldOf, academyFieldsWithin } from '../scripts/education/compute';
import { PRESETS, presetById } from '../src/dev/presets';
import { StoreStateSchema } from '../src/store/schema';
import { DISABLED_FEATURES, STATUS_FILES, buildDataStatus, dataStatusMarkdown } from '../scripts/review/dataStatus';
import { FORBIDDEN_CONTENT } from '../scripts/check-dist';
import { DEV_PATHS } from '../src/router';
import { shotList } from '../scripts/review/screens';
import { forbiddenIn } from '../src/lib/wording';

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const readJson = (...p: string[]) => JSON.parse(fs.readFileSync(path.join(DATA, ...p), 'utf8')) as unknown;

// ── A-1 ────────────────────────────────────────────────────────

const CTX = (p: Partial<ScriptContext> = {}): ScriptContext => ({
  brokerName: '골드리얼티부동산중개법인주식회사',
  placeName: '한양7',
  bandLabel: '40평대+',
  assetType: 'apartment',
  use: 'jeonse',
  moveInWhen: '2027년 상반기',
  budgetText: speakMan(520000),
  hasLoan: true,
  incomeMan: 20000,
  assetsMan: 400000,
  loanProductText: 'OO은행 주택담보대출(변동)',
  depositMan: 150000,
  hasProject: true,
  ...p,
});

describe('P19 A-1 사무소 이름 줄이기', () => {
  it('법인 형태를 뗀다(5가지)', () => {
    expect(shortBrokerName('골드리얼티부동산중개법인주식회사')).toBe('골드리얼티부동산');
    expect(shortBrokerName('(주)노블에셋부동산중개법인')).toBe('노블에셋부동산');
    expect(shortBrokerName('㈜한빛부동산')).toBe('한빛부동산');
    expect(shortBrokerName('  금마로공인중개사사무소  ')).toBe('금마로');
    expect(shortBrokerName('유한회사 강남부동산')).toBe('강남부동산');
  });
  it('떼고 나서 비거나 2글자 미만이면 원래 이름(빈 문자열 방어)', () => {
    expect(shortBrokerName('공인중개사사무소')).toBe('공인중개사사무소');
    expect(shortBrokerName('A공인중개사사무소')).toBe('A공인중개사사무소');
    expect(shortBrokerName('(주)')).toBe('(주)');
    expect(shortBrokerName('')).toBe('');
  });
  it('인사는 "안녕하세요, ○○ 맞으시죠?"', () => {
    const lines = buildCallScript(CTX(), DEFAULT_SPEAK, []);
    expect(lines[0]!.text).toBe('안녕하세요, 골드리얼티부동산 맞으시죠?');
    expect(lines[0]!.part).toBe('greeting');
    expect(buildCallScript(CTX({ brokerName: '' }), DEFAULT_SPEAK, [])[0]!.text).toBe('안녕하세요.');
  });
});

describe('P19 A-1 말하기 기호', () => {
  it('평형대 표기: "40평대+" → "40평대 이상", 오피스텔 면적은 말로', () => {
    expect(speakBandLabel('40평대+')).toBe('40평대 이상');
    expect(speakBandLabel('30평대')).toBe('30평대');
    expect(speakBandLabel('전용 25~40㎡')).toBe('전용 25에서 40제곱미터');
    expect(speakBandLabel('전용 25㎡ 미만')).toBe('전용 25제곱미터 미만');
    for (const b of [...AREA_BANDS, ...OFFICETEL_BANDS]) expect(speakBandLabel(anyBandLabel(b))).not.toMatch(UNSPEAKABLE_RE);
  });
  it('괄호 안 보충 설명은 빼고, 기호를 말로', () => {
    expect(speakable('융자(근저당)가 있나요?')).toBe('융자가 있나요?');
    expect(speakable('9억~10억')).toBe('9억에서 10억');
    expect(speakable('주말/평일')).toBe('주말 또는 평일');
  });
  it('모든 시나리오 대본에 + ~ / → ㎡ ( )가 없다(전화번호 하이픈은 허용)', () => {
    const places = ['한양7', '압구정 현대(10,13,14차)', '아람손프라자/비바빌', '이름 없음 · 지번 96', '(828-21)'];
    const bands = [...AREA_BANDS, ...OFFICETEL_BANDS].map((b) => anyBandLabel(b));
    const brokers = ['골드리얼티부동산중개법인주식회사', '미스터(Mr)공인중개사사무소', '강남공일공(7226-0012)부동산중개', '(주)노블에셋부동산중개법인'];
    const allOn = Object.fromEntries(SPEAK_KEYS.map((k) => [k, true])) as typeof DEFAULT_SPEAK;
    let n = 0;
    for (const use of ['live', 'jeonse', 'wolse'] as const)
      for (const assetType of ['apartment', 'officetel'] as const)
        for (const hasProject of [false, true])
          for (const placeName of places)
            for (const bandLabel of bands)
              for (const brokerName of brokers) {
                const c = CTX({ use, assetType, hasProject, placeName, bandLabel, brokerName, budgetText: '9억~10억 / 상황 따라', moveInWhen: '2027(상반기)' });
                const qs = [...defaultQuestions(c), { id: 'x', text: '주차는(세대당) 몇 대인가요? 엘리베이터는요?', checked: true, custom: true }];
                for (const t of [allOn, DEFAULT_SPEAK]) {
                  const text = scriptText(buildCallScript(c, t, qs));
                  expect(text, text).not.toMatch(UNSPEAKABLE_RE);
                  expect(forbiddenIn(text)).toEqual([]);
                  n++;
                }
              }
    expect(n).toBeGreaterThan(1000);
  });
});

describe('P19 A-1 한 줄 한 질문', () => {
  it('splitQuestions', () => {
    expect(splitQuestions('있나요? 있으면 언제인가요?')).toEqual(['있나요?', '있으면 언제인가요?']);
    expect(splitQuestions('주차는 몇 대인가요')).toEqual(['주차는 몇 대인가요']);
  });
  it('기본·조건별 질문은 모두 물음표 하나', () => {
    for (const use of ['live', 'jeonse', 'wolse'] as const)
      for (const assetType of ['apartment', 'officetel'] as const)
        for (const q of defaultQuestions({ use, hasProject: true, assetType })) expect(q.text.match(/\?/g) ?? []).toHaveLength(1);
    expect(BASE_QUESTIONS.every((q) => (q.text.match(/\?/g) ?? []).length === 1)).toBe(true);
  });
  it('대본 모든 줄에 물음표가 하나 이하, 세입자 질문은 여러 줄로', () => {
    const qs = [...defaultQuestions(CTX()), { id: 'old', text: '지금 세입자가 있나요? 있으면 보증금과 만기가 어떻게 되나요? 사고 나서 바로 전세를 놓을 수 있을까요?', checked: true, custom: true }];
    const lines = buildCallScript(CTX(), DEFAULT_SPEAK, qs);
    for (const l of lines) expect((l.text.match(/\?/g) ?? []).length, l.text).toBeLessThanOrEqual(1);
    const t = lines.map((l) => l.text);
    expect(t).toContain('지금 세입자가 있나요?');
    expect(t).toContain('사고 나서 바로 전세를 놓을 수 있을까요?');
  });
});

// ── A-2 ────────────────────────────────────────────────────────

describe('P19 A-2 전화 칸 메모', () => {
  it('메모·여러 번호가 섞이면 참, 번호만이면 거짓', () => {
    expect(phoneHasMemo('557-7677(15.06.22.변경)')).toBe(true);
    expect(phoneHasMemo('02-482-5000, 02-511-0035')).toBe(true);
    expect(phoneHasMemo('02-563-3600')).toBe(false);
    expect(phoneHasMemo(null)).toBe(false);
    expect(telHref('557-7677(15.06.22.변경)')).toBe('tel:5577677');
    expect(PHONE_MEMO_NOTE).toBe('원문 그대로 보여 드려요. 전화 연결은 첫 번호로 해요');
  });
});

// ── A-3 ────────────────────────────────────────────────────────

const eduFile = ComplexEducationFileSchema.parse(readJson('gangnam', 'complex-education.json'));
const EUNMA = 'kapt:A13583507';

describe('P19 A-3 학원 분야', () => {
  it('파일 스키마 통과, 분야별 합 = r1000(모든 단지)', () => {
    for (const c of eduFile.complexes) {
      const f = c.academies.r1000_fields!;
      expect(Object.values(f).reduce((a, b) => a + b, 0), c.id).toBe(c.academies.r1000);
    }
  });
  it('은마 1km: 기본(꺼짐)은 P18 숫자 1,195, 켜면 독서실·직업기술을 뺀 수 = 분야별 합', () => {
    const e = eduFile.complexes.find((c) => c.id === EUNMA)!;
    expect(academyCount(e)).toBe(1195);
    const f = e.academies.r1000_fields!;
    const kept = Object.entries(f)
      .filter(([k]) => !(ACADEMY_EXCLUDABLE_FIELDS as readonly string[]).includes(k))
      .reduce((a, [, v]) => a + v, 0);
    expect(academyCount(e, true)).toBe(kept);
    expect(kept).toBe(1195 - (f['독서실'] ?? 0) - (f['직업기술'] ?? 0));
  });
  it('분야 이름: 1순위는 원자료 분야, 2순위(서울 밖)는 하나로', () => {
    expect(academyFieldOf({ id: 'seoul:1', code: '독서실' })).toBe('독서실');
    expect(academyFieldOf({ id: 'P10501:x', code: 'P10501' })).toBe('서울 밖(상가정보)');
    const at = { lon: 127, lat: 37.5 };
    expect(academyFieldsWithin(at, [{ id: 'seoul:1', name: 'a', code: '독서실', bjd_code: null, lon: 127, lat: 37.5 }], 1000)).toEqual({ 독서실: 1 });
  });
  it('스위치가 학원 조건 판정에 반영된다(기본은 그대로)', () => {
    const data = educationDataOf(eduFile);
    const flip = eduFile.complexes.find((c) => c.academies.r1000 >= 200 && academyCount(c, true) < 200)!;
    expect(flip).toBeDefined();
    expect(judgeEduItem(flip, { key: 'academy', threshold: 200 }, data)).toBe('pass');
    expect(judgeEduItem(flip, { key: 'academy', threshold: 200 }, { ...data, academyExclude: true })).toBe('fail');
    const prefs = { preferences: { education: [{ key: 'academy' as const, threshold: 200 }] } };
    expect(educationInput(prefs, eduFile)!.data.academyExclude).toBeUndefined();
    expect(educationInput({ preferences: { ...prefs.preferences, academyExclude: true } }, eduFile)!.data.academyExclude).toBe(true);
  });
});

// ── B ──────────────────────────────────────────────────────────

describe('P19 B 검토용 프리셋', () => {
  it('4개, 이름·시작 화면', () => {
    expect(PRESETS.map((p) => [p.id, p.name, p.start])).toEqual([
      ['baseline', '기준(조건 안 단지 + 조건 밖 은마)', 'S01'],
      ['hanyang7_jeonse', '한양7 전세 놓기', 'S10'],
      ['officetel_wolse', '오피스텔 월세', 'S11'],
      ['boundary', '경계값', 'S01'],
    ]);
  });
  it('모든 프리셋이 store 스키마(zod)를 통과한다', () => {
    for (const p of PRESETS) {
      const r = StoreStateSchema.safeParse(p.build());
      expect(r.success, `${p.id}: ${r.success ? '' : JSON.stringify(r.error.issues)}`).toBe(true);
    }
  });
  it('시나리오 1~3은 통화 기록 1건, 경계값은 즐겨찾기·사무소 0', () => {
    for (const id of ['baseline', 'hanyang7_jeonse', 'officetel_wolse'] as const) {
      const s = presetById(id).build();
      expect(s.callLogs).toHaveLength(1);
      expect(s.contactPlan.length).toBeGreaterThan(0);
      expect(Object.keys(s.callPrep)).toHaveLength(1);
    }
    const b = presetById('boundary').build();
    expect([b.favorites.length, b.contactPlan.length, b.callLogs.length]).toEqual([0, 0, 0]);
    expect(b.sections.loanCommon.annualIncomeMan).toBe(0);
    expect(b.sections.funding.cashMan).toBe(0);
  });
  it('프리셋 단지·사무소 id가 public/data에 있다', () => {
    const complexes = (readJson('gangnam', 'complexes.json') as { complexes: { complex_id: string }[] }).complexes.map((c) => c.complex_id);
    const offi = (readJson('gangnam', 'officetels-complexes.json') as { complexes: { officetel_id: string }[] }).complexes.map((c) => c.officetel_id);
    const brokers = new Set((readJson('gangnam', 'brokers.json') as { brokers: { id: string }[] }).brokers.map((b) => b.id));
    for (const p of PRESETS) {
      const s = p.build();
      for (const f of s.favorites) expect(f.kind === 'officetel' ? offi : complexes).toContain(f.id);
      for (const c of s.contactPlan) expect(brokers.has(c.brokerId), c.brokerId).toBe(true);
    }
  });
  it('/dev/preset·/dev/status는 개발 경로이고 check:dist가 막는다', () => {
    expect(DEV_PATHS).toEqual(expect.arrayContaining(['/dev/preset', '/dev/status']));
    const needles = FORBIDDEN_CONTENT.map((x) => x.needle);
    expect(needles).toEqual(expect.arrayContaining(['/dev/preset', '/dev/status', 'propedia-dev-preset-v1', 'data-status.json']));
  });
});

// ── D·E ────────────────────────────────────────────────────────

describe('P19 D 스크린샷 목록', () => {
  it('시나리오 1은 S01~S17, S13은 1440만, 나머지는 세 폭', () => {
    const s = shotList();
    const base = s.filter((x) => x.preset === 'baseline');
    expect(new Set(base.map((x) => x.screen)).size).toBe(17);
    expect(base.filter((x) => x.screen === 'S13').map((x) => x.width)).toEqual([1440]);
    expect(base.find((x) => x.screen === 'S01' && x.width === 900)!.file).toBe('01-S01-900.png');
    expect(s.filter((x) => x.preset === 'boundary').map((x) => x.screen)).toEqual(expect.arrayContaining(['S01', 'S02', 'S03', 'S06']));
  });
});

describe('P19 E 데이터 현황', () => {
  const s = buildDataStatus(ROOT, new Date('2026-11-16T00:00:00Z'));
  it('자료 파일 표: 지정 파일 + map/** 한 줄, 크기·gzip', () => {
    expect(s.files.map((f) => f.path)).toEqual([...STATUS_FILES, 'map/**']);
    for (const f of s.files) expect(f.gzip).toBeGreaterThan(0);
    expect(s.files.find((f) => f.path === 'gangnam/brokers.json')!.source_as_of).toBe('2026-11-16');
  });
  it('규칙: 검증 수/전체가 rules.json과 같다', () => {
    const r = readJson('rules.json') as { rule_count: number; unverified_count: number };
    expect(s.rules.total).toBe(r.rule_count);
    expect(s.rules.verified).toBe(r.rule_count - r.unverified_count);
  });
  it('꺼 둔 기능마다 HUMAN_TODO 번호가 있고 그 번호가 HUMAN_TODO.md에 있다', () => {
    const todo = fs.readFileSync(path.join(ROOT, 'HUMAN_TODO.md'), 'utf8');
    for (const d of DISABLED_FEATURES) {
      expect(d.todo).toMatch(/^H-\d{2}$/);
      expect(todo).toContain(`**${d.todo} `);
    }
    expect(DISABLED_FEATURES.map((d) => d.feature).join(' ')).toMatch(/S&P500.*어린이집.*공시가격/s);
  });
  it('추정 현황은 파일 행을 센 값', () => {
    const est = readJson('gangnam', 'estimates.json') as { rows: { grade: string | null }[] };
    expect(s.estimates.apartment.total).toBe(est.rows.length);
    expect(s.estimates.apartment.A + s.estimates.apartment.B + s.estimates.apartment.C + s.estimates.apartment.none).toBe(est.rows.length);
    expect(s.estimates.rolling?.median_abs_error).toBeGreaterThan(0);
    expect(dataStatusMarkdown(s)).toContain(`검증된 규칙 ${s.rules.verified} / 전체 ${s.rules.total}`);
  });
});
