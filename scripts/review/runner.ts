/**
 * P33 A-2 `review:screens` 실행 도구(순수 함수 + 프로세스 정리). tests/p33-review-runner.test.ts가 검사한다.
 * - 화면 하나당 시간 제한(`SCREEN_TIMEOUT_MS`): 넘으면 그 화면을 실패로 적고 다음 화면으로 간다(전체를 멈추지 않음).
 * - DevTools 명령 하나당 시간 제한(`CDP_TIMEOUT_MS`): 응답이 오지 않는 명령이 화면 전체를 붙잡지 않게.
 * - 끝날 때(성공·실패 모두) 미리보기 서버·헤드리스 Chrome을 프로세스 트리째 끈다(Windows `taskkill /T /F`).
 * - 시작할 때 이전 실행이 남긴 미리보기 서버(PREVIEW_PORTS — A01부터 4200~4209)·Chrome(임시 프로필 'propedia-review-chrome-')을 찾아 끄고 알린다.
 * - 부분 실행(REVIEW_ONLY)은 자기 보고서만 쓴다(`reportAllowed`). 전체 실행만 INDEX·LAYOUT을 쓴다.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { REVIEW_PORT_RANGE } from '../../api/_lib/ports';

export const SCREEN_TIMEOUT_MS = 60_000;
export const CDP_TIMEOUT_MS = 30_000;
export const CHROME_PROFILE_PREFIX = 'propedia-review-chrome-';
/** A01 D270: 원본(4180~4189)과 겹치지 않게 api/_lib/ports.ts REVIEW_PORT_RANGE(4200~4209 — 4190은 브라우저가 막는 포트) */
export const PREVIEW_PORTS = REVIEW_PORT_RANGE;

export class StepTimeout extends Error {
  constructor(label: string, ms: number) {
    super(`시간 제한 ${Math.round(ms / 1000)}초를 넘었어요: ${label}`);
    this.name = 'StepTimeout';
  }
}

/** 약속이 ms 안에 끝나지 않으면 StepTimeout으로 거절한다(타이머는 늘 정리한다) */
export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const t = new Promise<never>((_, rej) => {
    timer = setTimeout(() => rej(new StepTimeout(label, ms)), ms);
  });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** REVIEW_ONLY 값 → 모드. 빈 값·없음 = 전체 실행 */
/** p42map: 배경 지도가 있는 서버(REVIEW_ORIGIN, 예: 내가 띄운 npm run dev)에서 은마 겹쳐 보기 한 장만 — 전체 실행('all')에는 들어가지 않는다 */
export const REVIEW_MODES = ['p28', 'tabs', 'p29', 'p30', 'p31', 'p32', 'p33', 'p34', 'p35', 'p37', 'p38', 'p39', 'p40', 'p41', 'p41b', 'p42', 'p42d', 'p42map', 'p43', 'p44', 'p45', 'p46', 'p47', 'p48', 'p49', 'p50', 'p51', 'p51r', 'p52', 'p53', 'p54', 'p55', 'p56', 'p57', 'p58', 'p59', 'p59f', 'p60', 'p61', 'p62', 'p612', 'p631', 'p632', 'p632b', 'a01', 'a05', 'a07', 'a13', 'ds1-ui', 'ds3-home', 'ds3-login', 'ds3-start', 'ds3-import', 'ds3-profile', 'ds4-list', 'ds6-detail', 'ds7-request', 'ds5-1', 'ds5-2', 'ds5-3', 'ds5-4', 'ds5-5', 'ds10-s1', 'ds10-s2', 'ds10-s5', 'ds10-s6', 'ds10-s6fix', 'ds10-s7', 'ds10-s8', 'ds10-s9', 'ds10-s10', 'ds10-s11', 'ds10-s12', 'ds10-s13', 'ds12-a', 'ds12-b', 'ds12-c0', 'ds12-c1', 'ds12-c', 'ds13', 'ds13-f', 'ds14-a', 'ds14-b', 'ds14-c', 'ds15', 'quick'] as const;
export type ReviewMode = (typeof REVIEW_MODES)[number] | 'all';
export function reviewMode(env: string | undefined): ReviewMode {
  if (!env) return 'all';
  if ((REVIEW_MODES as readonly string[]).includes(env)) return env as ReviewMode;
  throw new Error(`REVIEW_ONLY 값을 모르겠어요: ${env} (${REVIEW_MODES.join('·')})`);
}

/**
 * 보고서 파일 → 그 파일을 쓸 수 있는 부분 실행 모드. 전체 실행은 모두 쓴다. 표에 없는 모드는 쓰지 않는다.
 * INDEX.md(docs/screens/review)·LAYOUT.md는 전체 실행만(83장 기준 보고서라 부분 실행이 덮으면 내용이 사라진다).
 */
export const REPORT_OWNERS: Readonly<Record<string, readonly ReviewMode[]>> = {
  'INDEX.md': [],
  'LAYOUT.md': [],
  'LAYOUT_P28.md': ['p28'],
  'TABS_P28_2.md': ['p28', 'tabs'],
  'TERM_P29.md': ['p29'],
  'REG_P30.md': ['p30'],
  // P35: 3D 버튼이 생겨 지도 오른쪽 위 버튼 겹침을 3D 버튼까지 다시 잰다(p35 실행도 이 보고서를 쓴다)
  // P37: 보기 시점 버튼([지금 | 계획대로 지어지면])이 [2D | 3D] 옆에 생겨 p37 실행도 이 보고서를 쓴다
  'STACK_P31.md': ['p31', 'p35', 'p37'],
  'MAP_P33.md': ['p33'],
  'AGE_P34.md': ['p34'],
  'VIEW3D_P35.md': ['p35'],
  'VIEW_P37.md': ['p37'],
  // P38: 대시보드·설정 캡처·겹침(DASH_P38.md), 글자 예산(TEXT_BUDGET_P38.md)
  'DASH_P38.md': ['p38'],
  'TEXT_BUDGET_P38.md': ['p38'],
  // P37 구조 빌드(VITE_LEGACY_HOME=1)로 REVIEW_ONLY=p38을 돌리면 쓰는 '전' 글자 수
  'text-budget-before.json': ['p38'],
  // P39: 구 전체·동 범위 캡처·겹침·동 배지 겹침·'동별' 탭 글자 예산
  'DONG_P39.md': ['p39'],
  // P40: 빈 칸 팝업·내 조건 패널 캡처, 3폭 × 글자 3단계 넘침·글자 예산
  'COND_P40.md': ['p40'],
  // P41: 첫 방문 3문항·'내 AI로 채우기' 시트·조건 링크 미리보기·설정 '내 AI 연결' 캡처, 3폭 × 글자 3단계 넘침·글자 예산
  'AIFILL_P41.md': ['p41'],
  // P42: 연결 코드 탭(코드 표시·만료·오류) 3폭 × 글자 3단계 넘침·글자 예산, 캡처(연결 코드·받은 조건 미리보기·저장소 없음·설정·은마 철거)
  'CONNECT_P42.md': ['p42'],
  // P42d: 추론 항목이 있는 미리보기·내 조건 패널(배지 → why) 3폭 × 글자 3단계 넘침·글자 예산, 캡처(미리보기 1280·900, 패널 why, 새 안내문, 은마 후보)
  'INFER_P42D.md': ['p42d'],
  // P43: 관심 탭(빈·5곳)·흐름 카드(기본·② ③ 펼침)·중개사 0곳 3폭 × 글자 3단계 넘침·글자 예산, 캡처 9장
  'INTEREST_P43.md': ['p43'],
  // P44: 단지 카드 '평형 정보'(접힘·펼침) 단지 3곳 × 3폭 × 글자 3단계 넘침·글자 예산, 흐름 카드 ① 펼침, 캡처 7장
  'AREA_P44.md': ['p44'],
  // P45: 근거 창 원문 쪽 이미지·"쉽게 말하면" 상자 3폭 × 글자 3단계 넘침·글자 예산, 캡처 8장
  'GOSI_P45.md': ['p45'],
  // P46: 예산 팝업(첫 방문·AI 링크 뒤)·지도 위 띠 3폭 × 글자 3단계, 5색 범례 펼침·접힘·대출 더해 보기, "왜 이 색이에요?" 초록·파랑, 파랑 지도 2D·3D 캡처
  'FIT_P46.md': ['p46'],
  // P47: 조건 맞춤순 시나리오 1·3 × 3폭 × 글자 3단계, 더 보기·신호등 필터, "왜 이 색이에요?" 역·신축·대단지, 옛 역 조건 안내, 캡처 8장
  'COVERAGE_P47.md': ['p47'],
  // P48: 은마 고르기 줌 17·자동 레이어·되돌리기 × 1280·900, 섹션 올리기 위치 × 2폭 × 글자 3단계 + 움직임 줄이기, "더 보기" 세부, 가격 묶음, 캡처 8장
  'FOCUS_P48.md': ['p48'],
  // P49: 은마 좋은 점·아쉬운 점·계획대로 되면 × 1280·900 × 글자 3단계, 3D 단추·복사, 레벤투스 이전 단지 기록, 사업 없음·조건 없음·예산 없음, 까닭 묶음, 캡처 8장
  'PROSCONS_P49.md': ['p49'],
  // P50: 2D 단지 영역(역삼 줌 15·17 × 1280·900 × 글자 3단계), 흑백·5색·규제 겹침·줌 14 핀·3D 숨김·누르기·마우스, 필지 눈 대조 10곳, 이동 프레임 p95
  'AREA_P50.md': ['p50'],
  // P51: WMS 3종 켬(줌 14·15·17)·줌 모자람 안내·자동 켜기/되돌리기·실패 줄·레이어 탭(가짜 그림 — 브이월드 WMS CORS 없음)
  'WMS_P51.md': ['p51'],
  // P51R: 같은 출처 /api/wms 실행 때 판정 — 준비됨·준비 중 + 다시 시도·자동 켜기가 시험 결과를 기다림·다섯 무늬 컬러/흑백 캡처
  'WMS_P51R.md': ['p51r'],
  // P52: 멀리 보기(줌 12~14) 유리 상자·빨강/회색 숨김·범례 스위치·회색 점선 캡처, 0-B 측정(상자·핀 수·끌기 프레임). 고치기 전 측정은 far-p52-before.json(P52_PHASE=before)
  'FAR_P52.md': ['p52'],
  'far-p52-before.json': ['p52'],
  // P53: 첫 방문 목적 단계(1280·390)·예산 단계·목적 칩·팝오버·투자 경로 파랑 안내·목적 링크로 첫 방문 캡처
  'PURPOSE_P53.md': ['p53'],
  // P54: 단지 카드 "나에게 중요한 것" — 은마 세 목적 탭·오피스텔 원정 투자자·초록 단지·unset·기타 규칙 펼침 캡처 + 은마 세 장 비교 그림
  'IMPORTANT_P54.md': ['p54'],
  // P55: 조건 패널 유형 칩 묶음(원정·갈아타기)·왜 다른가요?·무주택 더 보기·0곳 칩(있으면)·칩을 켠 지도 줌 13·경매 카드·은마 카드 "이 유형만 보기"
  'TYPES_P55.md': ['p55'],
  // P56: 카드 맨 위 요약(은마 예산 25억 세 목적·비교 그림)·동 단위 고시 항목, (커밋 2) "더 알려 주기" 화면
  'SUMMARY_P56.md': ['p56'],
  // P57: 사업 카드 조감도 출처 카드·은마 "주변 사업 조감도"·평면도 버튼(검사용 가짜 기록)·기록 없는 단지
  'MEDIA_P57.md': ['p57'],
  // P58: 단지 카드 '공시지가 추이' 접힘('확인 전' 배지)·펼침(자료 있음·필지 여러 개·자료 없음·못 받음)·390 폭·흑백
  'LAND_PRICE_P58.md': ['p58'],
  // P59: 점검 캡처 — 멀리 보기 줌 12~15 × 대출 끔·켬·흑백, 빨강 숨김 예외(동별 탭·검색)
  'AUDIT_P59.md': ['p59'],
  // P59F D224: 배경 타일이 그림이 아닐 때(200 text/html) 안내 한 줄·지도·카드
  'BASEMAP_P59F.md': ['p59f'],
  // P60: 계획 모형(가상 사업) 계획 켬·끔·위에서·동 누름·투명도 줄이기·흑백, 한양7차 LOD0
  'MASSING_P60.md': ['p60'],
  // P61-1: 은마 저층부·동 번호 문구(탑·저층부 누름)·조감도 방향·계획 단계 줄(가상 사업 A)·끌기 시간
  'MASSING_P61.md': ['p61'],
  // P61-2: 도곡개포한신 구역·모형(계획 켬·끔·위에서·동 누름)·사업 카드(조감도 출처·배치도 버전·계획 단계)·390 모바일·겹쳐 보기·끌기 시간
  'MASSING_P61_2.md': ['p612'],
  // P62: 가까운 역 한 줄(은마 카드)·위치 없는 두 단지 검색 → 카드만·끌기 시간 줌 13·15
  'TRANSIT_P62.md': ['p62'],
  // P63-1: 필지 세 경우·공식 참고 WMS·서울시 두 레이어·동 따라가기·3D 바로 켜기·연차 배지·끌기 시간
  'SCREEN_P63_1.md': ['p631'],
  // P63-1 결정 J: CSP(보고만) 위반 모음(전체 실행·p631·p632)
  'CSP_P63_1.md': ['p631', 'p632'],
  // P63-2: 계획 보기 중 동 바꾸기(누름·따라가기 × 2D·3D × 은마·도곡)·면책 문구 자리·공개 전 기준 화면(docs/screens/p63/)
  'SCREEN_P63_2.md': ['p632'],
  // P63-2b 결정 B: 모바일 390·430·768 × 세로·가로 가로 스크롤·핵심 동작(docs/screens/p63/mobile-*.png)
  'MOBILE_P63_2B.md': ['p632b'],
  // A01 F-2 새 모바일 셸·빈 화면 8개·시작 화면·`/pro`(360·390·1280 가로 넘침)
  'SHELL_A01.md': ['a01'],
  'LIST_A05.md': ['a05'],
  // A07 단지 상세 표본 4곳 × 프리셋 × 섹션(docs/screens/a07/)
  'COMPLEX_A07.md': ['a07'],
  // A13-1 로그인이 필요한 화면(검사 전용 가짜 세션) — a13-auth 절(docs/screens/a13/)
  'AUTH_A13.md': ['a13'],
  // A02 0-6 빠른 모드(--routes·--widths·--changed)
  'QUICK_SCREENS.md': ['quick'],
  // DS1-2 /dev/ui 부품 전시(개발 서버 --dev-url, docs/screens/ds1/)
  'UI_DS1.md': ['ds1-ui'],
  // DS3 새 디자인 화면(홈·로그인·질문·가져오기·직접 고르기) 402·1440 — 가로 넘침·글 검사(브라우저 렌더)·캡처 docs/screens/ds3/
  'DS3_HOME.md': ['ds3-home'],
  'DS3_LOGIN.md': ['ds3-login'],
  'DS3_START.md': ['ds3-start'],
  'DS3_IMPORT.md': ['ds3-import'],
  'DS3_PROFILE.md': ['ds3-profile'],
  // DS4 새 리스트(지도 + 목록) 402·1440 — docs/screens/ds4/
  'DS4_LIST.md': ['ds4-list'],
  'DS6_DETAIL.md': ['ds6-detail'],
  'DS7_REQUEST.md': ['ds7-request'],
  'DS5_1.md': ['ds5-1'],
  'DS5_2.md': ['ds5-2'],
  'DS5_3.md': ['ds5-3'],
  'DS5_4.md': ['ds5-4'],
  'DS5_5.md': ['ds5-5'],
  // DS10 단계별 빠른 검사 — docs/screens/ds10/<단계>/
  'DS10_S1.md': ['ds10-s1'],
  'DS10_S2.md': ['ds10-s2'],
  'DS10_S5.md': ['ds10-s5'],
  'DS10_S6.md': ['ds10-s6'],
  'DS10_S6_FIX.md': ['ds10-s6fix'],
  'DS10_S7.md': ['ds10-s7'],
  'DS10_S8.md': ['ds10-s8'],
  'DS10_S9.md': ['ds10-s9'],
  'DS10_S10.md': ['ds10-s10'],
  'DS10_S11.md': ['ds10-s11'],
  'DS10_S12.md': ['ds10-s12'],
  'DS10_S13.md': ['ds10-s13'],
  // DS12-A 화면 틀(상단바·지도 단추 상자·토글·시작 팝업) — docs/screens/ds12/A/
  'DS12_A.md': ['ds12-a'],
  'DS12_B.md': ['ds12-b'],
  'DS12_C0.md': ['ds12-c0'],
  'DS12_C1.md': ['ds12-c1'],
  'DS12_C.md': ['ds12-c'],
  'DS13_HOME.md': ['ds13'],
  'DS13_F.md': ['ds13-f'],
  'DS14_A.md': ['ds14-a'],
  'DS14_B.md': ['ds14-b'],
  'DS14_C.md': ['ds14-c'],
  'DS15_HOME.md': ['ds15'],
  'DS15_HOME_BEFORE_RUN.md': ['ds15'],
};

// ── P56 1-5 운영 화면 캡처(capture:prod) ─────────────────────────

/** 운영 캡처 저장 폴더(git 제외 — .gitignore docs/screens/prod/) */
export const PROD_SHOT_DIR = ['docs', 'screens', 'prod'] as const;

export interface CaptureTarget {
  /** 이 주소의 서버를 찍는다(없으면 화면 검사 빌드 미리보기 = 로컬) */
  baseUrl: string | null;
  /** 이 장면(캡처 파일 이름에서 .png를 뺀 것)만 저장 */
  scene: string | null;
}

/** `--base-url <주소>`·`--scene <이름>`(또는 REVIEW_BASE_URL·REVIEW_SCENE). 주소는 끝 / 를 뗀다 */
export function captureTargetOf(argv: readonly string[], env: Record<string, string | undefined>): CaptureTarget {
  const arg = (name: string): string | null => {
    const i = argv.indexOf(name);
    if (i >= 0 && argv[i + 1] && !argv[i + 1]!.startsWith('--')) return argv[i + 1]!;
    const eq = argv.find((a) => a.startsWith(`${name}=`));
    return eq ? eq.slice(name.length + 1) : null;
  };
  const base = (arg('--base-url') ?? env.REVIEW_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (base && !/^https?:\/\//.test(base)) throw new Error(`--base-url은 http(s) 주소여야 해요: ${base}`);
  const scene = (arg('--scene') ?? env.REVIEW_SCENE ?? '').trim().replace(/\.png$/, '');
  return { baseUrl: base || null, scene: scene || null };
}

/** 캡처 파일을 쓸 경로. 운영 캡처면 prod 폴더이고 고른 장면이 아니면 null(쓰지 않음) */
export function shotPathFor(root: string, file: string, t: CaptureTarget): string | null {
  if (!t.baseUrl) return path.join(root, 'docs', 'screens', file);
  if (t.scene && file.replace(/\.png$/, '') !== t.scene) return null;
  return path.join(root, ...PROD_SHOT_DIR, file);
}

/** 운영 캡처일 때는 보고서를 쓰지 않는다(저장소 보고서를 운영 결과로 덮지 않게) */
let reportsOff = false;
export function setReportsOff(v: boolean): void {
  reportsOff = v;
}

export function reportAllowed(file: string, mode: ReviewMode): boolean {
  if (reportsOff) return false;
  if (mode === 'all') return true;
  return (REPORT_OWNERS[path.basename(file)] ?? []).includes(mode);
}

/** 허용된 보고서만 쓴다. 쓰지 않았으면 false(부분 실행에서 남의 보고서를 덮지 않음) */
export function writeReport(
  file: string,
  content: string,
  mode: ReviewMode,
  write: (f: string, c: string) => void = (f, c) => fs.writeFileSync(f, c, 'utf8'),
): boolean {
  if (!reportAllowed(file, mode)) return false;
  write(file, content);
  return true;
}

// ── 프로세스 정리 ─────────────────────────────────────────────

export type ProcRow = { pid: number; cmd: string };

/**
 * 이전 실행이 남긴 프로세스를 고른다(순수 함수): 임시 프로필 접두사가 든 Chrome, 이 저장소의 vite preview(4180~4189 포트).
 * 다른 사용자의 Chrome·다른 포트의 미리보기 서버는 고르지 않는다.
 */
export function pickLeftovers(
  rows: readonly ProcRow[],
  root: string,
  self = process.pid,
): ProcRow[] {
  const rootNorm = root.replaceAll('\\', '/').toLowerCase();
  return rows.filter((r) => {
    if (r.pid === self || !r.cmd) return false;
    const c = r.cmd.replaceAll('\\', '/').toLowerCase();
    if (c.includes(CHROME_PROFILE_PREFIX)) return true;
    const port = /--port[ =](\d{4})/.exec(c);
    const p = port ? Number(port[1]) : NaN;
    return (
      c.includes('vite') &&
      c.includes(' preview') &&
      c.includes(rootNorm) &&
      p >= PREVIEW_PORTS[0] &&
      p <= PREVIEW_PORTS[1]
    );
  });
}

/** 지금 도는 프로세스 목록(명령줄 포함). 못 읽으면 빈 목록 */
export function listProcesses(): ProcRow[] {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId)`t$($_.CommandLine)" }',
        ],
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 30_000 },
      );
      return parseProcLines(r.stdout ?? '');
    }
    const r = spawnSync('ps', ['-eo', 'pid=,args='], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return (r.stdout ?? '')
      .split('\n')
      .map((l) => /^\s*(\d+)\s+(.*)$/.exec(l))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => ({ pid: Number(m[1]), cmd: m[2]! }));
  } catch {
    return [];
  }
}

export function parseProcLines(out: string): ProcRow[] {
  return out
    .split(/\r?\n/)
    .map((l) => {
      const i = l.indexOf('\t');
      if (i < 0) return null;
      const pid = Number(l.slice(0, i).trim());
      return Number.isInteger(pid) && pid > 0 ? { pid, cmd: l.slice(i + 1) } : null;
    })
    .filter((x): x is ProcRow => x !== null);
}

/** 프로세스 트리째 끈다(Windows는 taskkill /T /F — 자식 Chrome 렌더러·vite 자식까지) */
export function killTree(pid: number | undefined): void {
  if (!pid) return;
  try {
    if (process.platform === 'win32')
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        timeout: 15_000,
      });
    else {
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        process.kill(pid, 'SIGKILL');
      }
    }
  } catch {
    /* 이미 꺼짐 */
  }
}

/** 시작 전 정리: 남은 프로세스를 끄고, 끈 목록을 돌려준다(보고용) */
export function cleanupLeftovers(root: string): ProcRow[] {
  const found = pickLeftovers(listProcesses(), root);
  for (const p of found) killTree(p.pid);
  return found;
}

/** 남은 임시 프로필 폴더(os.tmpdir 아래 접두사) 지우기. 지운 개수 */
export function cleanupTempProfiles(tmpdir: string): number {
  let n = 0;
  try {
    for (const name of fs.readdirSync(tmpdir)) {
      if (!name.startsWith(CHROME_PROFILE_PREFIX)) continue;
      try {
        fs.rmSync(path.join(tmpdir, name), { recursive: true, force: true });
        n++;
      } catch {
        /* 아직 쓰는 중이면 둔다 */
      }
    }
  } catch {
    /* 읽지 못하면 건너뜀 */
  }
  return n;
}

// ── P37 A-2 화면별 시간 ─────────────────────────────────────────

/** 캡처·검사 하나의 시간 기록(docs/review/screens-timing.json, git 제외) */
export interface StepTiming {
  label: string;
  group: string;
  /** 시작 시각(ISO) */
  start: string;
  ms: number;
  ok: boolean;
  /** P38 A-1 한 조합 안 단계별 시간(ms): open(페이지 열기) · wait(준비 기다림) · check(검사·캡처) */
  phases?: Record<string, number>;
}
export const TIMING_FILE = path.join('docs', 'review', 'screens-timing.json');

/** 단계 이름 → 묶음(P28·P29… / 기본 캡처). 단계 이름 규칙은 screens.ts의 step() 호출 */
export function timingGroup(label: string): string {
  const m = /^(P\d+(?:\.\d+)?)\b/.exec(label);
  if (m) return m[1]!;
  if (label.startsWith('탭 ')) return 'P28.2 탭';
  if (label.startsWith('용어 사전')) return 'P29';
  return '기본 캡처(S01~S17)';
}

/** 오래 걸린 n개 + 묶음별 합계(콘솔 표) */
export function timingSummary(rows: readonly StepTiming[], n = 10): string {
  const top = [...rows].sort((a, b) => b.ms - a.ms).slice(0, n);
  const groups = new Map<string, { ms: number; count: number }>();
  for (const r of rows) {
    const g = groups.get(r.group) ?? { ms: 0, count: 0 };
    g.ms += r.ms;
    g.count++;
    groups.set(r.group, g);
  }
  const sec = (ms: number) => (ms / 1000).toFixed(1);
  return [
    `오래 걸린 ${top.length}개`,
    '| 단계 | 초 | 결과 |',
    '|---|---:|---|',
    ...top.map((r) => `| ${r.label} | ${sec(r.ms)} | ${r.ok ? '통과' : '실패'} |`),
    '',
    '묶음별 합계',
    '| 묶음 | 단계 수 | 초 |',
    '|---|---:|---:|',
    ...[...groups].sort((a, b) => b[1].ms - a[1].ms).map(([g, v]) => `| ${g} | ${v.count} | ${sec(v.ms)} |`),
    `| 합계 | ${rows.length} | ${sec(rows.reduce((s, r) => s + r.ms, 0))} |`,
  ].join('\n');
}

/** P28 묶음 안 내역: 화면별·폭별·패널 상태별 합계(라벨 'P28 {화면} {폭} {패널}') */
export function p28Breakdown(rows: readonly StepTiming[]): Record<'screen' | 'width' | 'panel', { key: string; count: number; ms: number }[]> {
  const out = { screen: new Map<string, number[]>(), width: new Map<string, number[]>(), panel: new Map<string, number[]>() };
  for (const r of rows) {
    const m = /^P28 (\S+) (\d+) (\S+)$/.exec(r.label);
    if (!m) continue;
    for (const [k, v] of [['screen', m[1]!], ['width', m[2]!], ['panel', m[3]!]] as const) out[k].set(v, [...(out[k].get(v) ?? []), r.ms]);
  }
  const rowsOf = (mp: Map<string, number[]>) =>
    [...mp].map(([key, ms]) => ({ key, count: ms.length, ms: ms.reduce((s, x) => s + x, 0) })).sort((a, b) => b.ms - a.ms);
  return { screen: rowsOf(out.screen), width: rowsOf(out.width), panel: rowsOf(out.panel) };
}

export type StepFailure = { label: string; reason: string };
export function failuresMarkdown(fails: readonly StepFailure[]): string {
  return fails.length ? fails.map((f) => `- ${f.label}: ${f.reason}`).join('\n') : '- 없음';
}
