/**
 * A02 0-6 `review:screens` 빠른 모드(순수). 옵션:
 *  - `--routes /,/start,…`  이 주소들만
 *  - `--widths 390,1280`    이 폭들만(900 미만은 모바일 흉내)
 *  - `--changed`            마지막 전체 검사 태그(review-full-*, 가장 최근) 이후 바뀐 파일과 관련된 주소만(파일 → 주소 표 SCREENS_MAP)
 * 셋 중 하나라도 있으면 빠른 모드(REVIEW_ONLY 대신 'quick' 절만 — 가로 넘침·준비 표시·캡처, 보고서 docs/review/QUICK_SCREENS.md).
 * 표는 docs/pivot/screens-map.md로도 나간다(`npm run review:screens-map` — 테스트가 같은지 본다). 단계마다 갱신한다.
 */

/**
 * A06-0 A-5 마지막 전체 검사(`review:screens:full`)는 **로컬 태그**로 적는다: 전체 검사가 끝난 커밋에 `review-full-<단계>`(push 없음, 따로 커밋하지 않음).
 * `--changed`는 이름이 이 앞부분인 태그 중 가장 최근 것(`git tag --list 'review-full-*' --sort=-creatordate`)을 기준으로 쓴다.
 */
export const FULL_REVIEW_TAG_PREFIX = 'review-full-';
/** `git tag --list 'review-full-*' --sort=-creatordate --format='%(refname:short) %(objectname:short)'` 출력 → 가장 최근 태그(없으면 null) */
export function pickLatestReviewTag(stdout: string): { tag: string; commit: string } | null {
  for (const line of stdout.split(/\r?\n/)) {
    const [tag, commit] = line.trim().split(/\s+/);
    if (tag && commit && tag.startsWith(FULL_REVIEW_TAG_PREFIX)) return { tag, commit };
  }
  return null;
}
export const QUICK_DEFAULT_WIDTHS = [390, 1280];
/** A07 단지 상세 표본 4곳 주소 */
export const COMPLEX_SAMPLE_ROUTES = ['/complex/kapt-A13583507', '/complex/kapt-A10027985', '/complex/aptseq-11680-4795', '/complex/OF-1168010100-69ae6031'] as const;

/** 새 흐름 주소 전부(셸·공용 부품을 고치면 이 모두) */
export const NEW_FLOW_ROUTES = ['/', '/start', '/import', '/profile', '/list', '/complex/kapt%3AA13583507', '/check/new', '/report', '/report/demo', '/watch'];

export interface MapRow {
  /** 경로 앞부분(저장소 기준, '/' 구분) */
  prefix: string;
  /** 다시 볼 주소. 'full'이면 빠른 모드로는 부족 — 전체 검사 권장 */
  routes: readonly string[] | 'full';
  why: string;
}

/** 파일 → 주소(위에서부터 처음 맞는 줄). 맞는 줄이 없으면 화면과 무관(엔진·데이터·서버·문서) */
export const SCREENS_MAP: readonly MapRow[] = [
  // DS3 새 디자인 화면(ui.v2) — 화면 검사는 REVIEW_ONLY=ds3-home·ds3-login·ds3-start·ds3-import·ds3-profile 절도 함께
  { prefix: 'src/app/v2/HomeV2', routes: ['/'], why: '새 홈(DS3-1)' },
  { prefix: 'src/app/v2/homeGate', routes: ['/'], why: '새 홈 재방문 갈림' },
  // DS13 새 홈(제목·검색·카드·이용 방법 안내) — 화면 검사는 REVIEW_ONLY=ds13 절도 함께
  { prefix: 'src/app/v2/home/', routes: ['/'], why: '새 홈(DS13)' },
  { prefix: 'src/content/heroCopy', routes: ['/'], why: '홈 큰 제목 문장(DS13)' },
  { prefix: 'src/app/v2/LoginV2', routes: ['/login'], why: '새 로그인(DS3-2)' },
  { prefix: 'src/app/v2/QuestionsV2', routes: ['/start'], why: '새 질문(DS3-3)' },
  { prefix: 'src/app/v2/ImportV2', routes: ['/import'], why: '새 가져오기(DS3-4)' },
  { prefix: 'src/app/v2/ProfileV2', routes: ['/profile'], why: '새 직접 고르기(DS3-5)' },
  // DS7 요청·결제·내 결과·요청 상세·보고서 — 로그인 장면까지 보려면 REVIEW_ONLY=ds7-request 절
  { prefix: 'src/app/v2/req/', routes: ['/check/new', '/me', '/report/demo'], why: '새 확인 요청·결제·내 결과(DS7)' },
  { prefix: 'src/app/v2/', routes: ['/', '/start', '/import', '/profile', '/login'], why: '새 화면 공용(셸 입구·조각·CSS)' },
  { prefix: 'src/ui/', routes: ['/', '/start', '/import', '/profile', '/login'], why: '새 디자인 부품·셸' },
  { prefix: 'src/copy/', routes: ['/', '/start', '/import', '/profile', '/login'], why: '새 화면 문구' },
  { prefix: 'public/emoji/', routes: ['/', '/start'], why: '3D 이모지 그림' },
  { prefix: 'src/app/intake/StartChoicePage', routes: ['/'], why: '시작 화면' },
  { prefix: 'src/app/intake/QuestionsPage', routes: ['/start'], why: '질문 7개' },
  { prefix: 'src/app/intake/ImportPage', routes: ['/import'], why: '내 AI 기억 가져오기' },
  { prefix: 'src/app/intake/ProfilePage', routes: ['/profile'], why: '조건 프로필' },
  { prefix: 'src/app/intake/', routes: ['/start', '/import', '/profile'], why: '입력 화면 공용' },
  { prefix: 'src/app/listup/', routes: ['/list'], why: '리스트' },
  // A07 상세 표본 4곳(tests/app/complex/samples.ts와 같음 — 은마·강남자곡힐스테이트·골든카운티·강남역 우정에쉐르)
  { prefix: 'src/app/complex/', routes: [...COMPLEX_SAMPLE_ROUTES], why: '단지 상세(표본 4곳)' },
  { prefix: 'src/lib/complexAfford', routes: [...COMPLEX_SAMPLE_ROUTES], why: '단지 상세 살 수 있나' },
  { prefix: 'src/app/check/', routes: ['/check/new'], why: '확인 요청' },
  { prefix: 'src/app/report/', routes: ['/report', '/report/demo'], why: '확인 결과' },
  { prefix: 'src/app/watch/', routes: ['/watch'], why: '지켜보기' },
  { prefix: 'src/app/shell/conditionChipSummary', routes: NEW_FLOW_ROUTES, why: "'내 조건' 칩 안쪽 글(셸 구조 아님)" },
  { prefix: 'src/app/shell/ConditionChip', routes: NEW_FLOW_ROUTES, why: "'내 조건' 칩 안쪽(셸 구조 아님)" },
  { prefix: 'src/app/shell/', routes: 'full', why: '새 셸(공용 부품) — 전체 검사' },
  { prefix: 'src/app/routes/', routes: 'full', why: '라우팅 — 전체 검사' },
  { prefix: 'src/app/', routes: NEW_FLOW_ROUTES, why: '새 흐름 공용(문구 등)' },
  { prefix: 'src/domain/intake', routes: ['/start', '/import', '/profile'], why: '조건 프로필 값' },
  { prefix: 'src/lib/intake', routes: ['/start', '/import', '/profile'], why: '조건 프로필 값' },
  { prefix: 'src/data/intake/', routes: ['/start', '/import', '/profile'], why: '구간·목적지 자료' },
  { prefix: 'data-src/import-prompt.md', routes: ['/import'], why: '가져오기 질문 글' },
  { prefix: 'data-src/profile-bands.yaml', routes: ['/start', '/import', '/profile'], why: '돈 구간' },
  { prefix: 'data-src/commute-hubs.yaml', routes: ['/start', '/profile'], why: '통근 목적지' },
  { prefix: 'data-src/inference-rules.yaml', routes: ['/profile'], why: '추론 근거 글' },
  { prefix: 'src/router.tsx', routes: 'full', why: '라우팅 — 전체 검사' },
  { prefix: 'src/lazyScreens.tsx', routes: 'full', why: '화면 묶음 — 전체 검사' },
  { prefix: 'src/index.css', routes: 'full', why: '공용 CSS — 전체 검사' },
  { prefix: 'tailwind.config.js', routes: 'full', why: '디자인 토큰 — 전체 검사' },
  { prefix: 'src/components/', routes: 'full', why: '공용 부품(셸·`/pro`) — 전체 검사' },
  // A08 로그인·내 계정·운영(새 흐름 — `/pro` 지도와 따로)
  { prefix: 'src/features/auth/', routes: ['/login', '/auth/callback', '/me', '/ops'], why: '로그인·내 계정·운영 콘솔' },
  { prefix: 'src/app/ops/', routes: ['/ops'], why: '운영 콘솔 통화 결과 입력' },
  { prefix: 'src/lib/supabase/', routes: ['/login', '/auth/callback', '/me'], why: '브라우저 Supabase(로그인 화면들)' },
  // A13-1 검사 전용 가짜 세션·자료(화면 검사 a13 절이 씀), P1-1 대본 해시 공유 함수
  { prefix: 'src/features/review/', routes: ['/me', '/ops'], why: '검사 전용 가짜 자료(a13 절)' },
  { prefix: 'src/lib/reviewSession.ts', routes: ['/me', '/check/new'], why: '검사 전용 가짜 세션 스위치' },
  { prefix: 'src/shared/', routes: ['/check/new'], why: '화면·서버 공유 함수(대본 해시)' },
  // A13-2a 의견 보내기 · A13-3 토스 결제위젯
  { prefix: 'src/features/feedback/', routes: ['/me', '/ops'], why: '의견 보내기·운영 의견 탭' },
  { prefix: 'src/features/pay/', routes: ['/pay/success', '/pay/fail'], why: '토스 결제위젯(테스트 키만)' },
  { prefix: 'src/features/', routes: 'full', why: '옛 `/pro` 지도 — 전체 검사' },
  { prefix: 'src/pages/', routes: 'full', why: '옛 `/pro` 화면 — 전체 검사' },
  { prefix: 'src/config/', routes: 'full', why: '공용 설정 — 전체 검사' },
  { prefix: 'src/store/', routes: NEW_FLOW_ROUTES, why: '저장(새 흐름 화면이 읽음, `/pro` 화면은 숫자 테스트가 봄)' },
];

export interface QuickArgs {
  active: boolean;
  routes: string[] | null;
  widths: number[];
  changed: boolean;
}

/**
 * Windows Git Bash(MSYS)는 '/'로 시작하는 인자를 설치 폴더 경로로 바꾼다("/" → "C:/Program Files/Git/", "/start" → "C:/Program Files/Git/start").
 * 주소는 늘 '/'로 시작하므로 드라이브 문자 + …/Git 앞부분이 붙어 오면 떼어 낸다.
 */
export function unmangleRoute(r: string): string {
  const m = /^[A-Za-z]:[\\/].*?[\\/]Git(?=[\\/]|$)(.*)$/.exec(r);
  if (!m) return r;
  const rest = m[1]!.replace(/\\/g, '/');
  return rest.startsWith('/') ? rest : `/${rest}`;
}

export function parseQuickArgs(argv: readonly string[]): QuickArgs {
  // A07-0 A-5 같은 옵션이 두 번 오면 **마지막 값**(npm 스크립트 기본값 `--widths 390,1280` 뒤에 사람이 붙인 값이 이김)
  const get = (n: string) => {
    const i = argv.lastIndexOf(n);
    return i >= 0 ? (argv[i + 1] ?? '') : null;
  };
  const r = get('--routes');
  const w = get('--widths');
  const changed = argv.includes('--changed');
  const routes = r ? r.split(',').map((x) => unmangleRoute(x.trim())).filter(Boolean) : null;
  const widths = w ? w.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0) : QUICK_DEFAULT_WIDTHS;
  return { active: !!routes || w !== null || changed, routes, widths, changed };
}

/** 바뀐 파일 → 다시 볼 주소(중복 없이, 표 순서) + 전체 검사가 필요한 까닭 */
export function routesForChanged(files: readonly string[]): { routes: string[]; full: string[]; matched: Record<string, string> } {
  const routes: string[] = [];
  const full: string[] = [];
  const matched: Record<string, string> = {};
  for (const f of files.map((x) => x.replace(/\\/g, '/'))) {
    const row = SCREENS_MAP.find((m) => f.startsWith(m.prefix));
    if (!row) continue;
    matched[f] = row.why;
    if (row.routes === 'full') full.push(`${f}(${row.why})`);
    else for (const r of row.routes) if (!routes.includes(r)) routes.push(r);
  }
  return { routes, full, matched };
}

/** docs/pivot/screens-map.md 글(표에서 만듦) */
export function screensMapMarkdown(): string {
  return [
    '# screens-map — 파일 → 다시 볼 주소 (화면 검사 빠른 모드)',
    '',
    '`npm run review:screens:quick`(`--changed --widths 390,1280`)이 이 표로 마지막 전체 검사 커밋 이후 바뀐 파일에 맞는 주소만 연다.',
    `마지막 전체 검사: 이름이 \`${FULL_REVIEW_TAG_PREFIX}\`로 시작하는 가장 최근 로컬 태그(전체 검사가 끝난 커밋에 \`${FULL_REVIEW_TAG_PREFIX}<단계>\`). 원본은 \`scripts/review/quickRoutes.ts\` SCREENS_MAP(이 파일은 \`npm run review:screens-map\`이 만든 글 — 손으로 고치지 않음).`,
    "위에서부터 처음 맞는 줄을 쓴다. '전체'는 빠른 모드로 부족한 파일(공용 부품·라우팅·옛 `/pro`) — `review:screens:full`을 돌리고 보고서에 이유를 적는다.",
    '',
    '| 파일 경로 앞부분 | 다시 볼 주소 | 까닭 |',
    '|---|---|---|',
    ...SCREENS_MAP.map((m) => `| \`${m.prefix}\` | ${m.routes === 'full' ? '전체' : m.routes.map((r) => `\`${r}\``).join(' ')} | ${m.why} |`),
    '',
    '표에 없는 파일(엔진·데이터·서버·스크립트·문서)은 화면 검사 없이 `npm run verify`만.',
    '',
  ].join('\n');
}
