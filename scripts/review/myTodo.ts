/**
 * P61-1 §4 D235 `npm run list:my-todo` → docs/review/YOUNGHYUN_TODO.md(커밋함, verify 밖, 네트워크 없음, 실행 시각 없음 — 같은 입력이면 같은 글).
 * 보고서마다 되풀이하던 "영현이 처리할 것"을 한 파일로 모은다. 자동으로 모으는 곳:
 *  - 관문: data-src/release-gates.yaml에서 **미리보기를 막는 관문**(check:release -- --preview와 같은 판정 gatePasses·previewConditions)
 *  - 출처 요청: 계획 모형 기록이 없는 사업(MEDIA_TODO.md "계획 모형 없음"과 같은 판정) · 구역 도형이 없는 사업 · H-59(HUMAN_TODO.md에서 열림)
 *  - 모형 기록: 동 번호(label)가 없는 동 · 원문 주소가 비어 있는 고시 출처
 *  - 공시지가: 대표 필지 자료가 일찍 끝나는 단지 · 대표 필지 없음·값 없음 단지 · H-60 뒤 원본 zip 삭제
 *  - 금지어 예외 중 사유·승인이 빠진 항목(영현 승인 대기)
 * 순서: 미리보기 공개를 막는 것 → 다음 단계(P61-2) 작업을 막는 것 → 나머지. 순수 함수 myTodoRows·myTodoMarkdown, CLI가 파일을 읽고 쓴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { gatePasses, previewConditions, readGates } from '../check-release';
import { WORDING_EXCEPTIONS, wordingExceptionOk } from '../../src/lib/wording';
import { LEGACY_VERCEL_PROJECT } from './legacyProject';

export type TodoGroup = 'preview' | 'next' | 'after' | 'rest';
export const GROUP_TEXT: Record<TodoGroup, string> = {
  preview: '미리보기 공개를 막는 것',
  next: '다음 단계 작업을 막는 것',
  after: '공개 뒤 영현이 할 일',
  rest: '나머지',
};

/** P63-2d 영현 결정(2026-11-30) — 맨 위 "결정됨" 줄(관문·할 일 줄이 아니라 정해진 것) */
export const DECIDED_P63_2D: readonly string[] = [
  'H-06 서울시 두 레이어 끈 채로',
  '막는 CSP는 공개 뒤 P64-1(이번 공개는 보고 전용)',
  '옛 주소 두 곳·map-origin 삭제(공개 뒤 영현)',
  '브이월드 운영키 공개 뒤 신청',
  '도곡 모형 ③ 유지 + 문구 강화',
  '모바일 누름 칸 44px P64-2',
];

/** P63-2d 공개 뒤 삭제할 Vercel 프로젝트(docs/review/VERCEL_PROJECTS.md 삭제 대상 표와 같음 — 원본 운영 프로젝트 LEGACY_VERCEL_PROJECT는 넣지 않음) */
export const VERCEL_DELETE_PROJECTS: readonly string[] = ['propedia-prototype-front', 'younghyun325-commits-propedia-prototype-front', 'map-origin'];

/** RELEASE_RUNBOOK.md "공개 기록" 표의 운영 커밋·공개한 날(비면 null — 아직 공개 전) */
export function releaseRecordIn(text: string): { on: string; commit: string } | null {
  const cell = (name: string) => text.match(new RegExp(`^\\| ${name} \\| ([^|]*?) \\|$`, 'm'))?.[1]?.trim() ?? '';
  const commit = cell('운영 커밋');
  return commit ? { on: cell('공개한 날·시각'), commit } : null;
}

export interface TodoRow {
  key: string;
  group: TodoGroup;
  task: string;
  why: string;
  where: string;
  after: string;
  time: string;
}

/** P61-2(도곡개포한신·한양7차)가 기다리는 사업 — 이 사업의 배치도·구역 도형은 '다음 단계 작업을 막는 것' */
export const NEXT_STEP_PROJECTS: readonly string[] = ['dogok-gaepo-hanshin', 'apgujeong-6-1-hanyang7'];

/** 관문별 할 일 글(관문 표에서 자동으로 고른 뒤 이 글을 붙인다. 없는 관문은 관문 제목·GATES.md) */
export const GATE_TEXT: Readonly<Record<string, Pick<TodoRow, 'task' | 'where' | 'after'>>> = {
  'H-07': {
    task: '브이월드 인증키의 서비스 URL에 운영 주소 등록 + Vercel 환경 변수 확인 — 2026-11-29 basemap:check WMS 3/3·필지 통과(K1 0건), **닫기만 하면 됨**(영현 확인 칸) · 키 종류(개발키·운영키)·만료일도 함께 확인',
    where: '브이월드(vworld.kr) 오픈API 인증키 관리 · Vercel 프로젝트 설정 · docs/review/GATES.md H-07 · docs/review/VWORLD_KEY.md',
    after: 'release-gates.yaml H-07 `status: confirmed`·`confirmed_on`·`confirmed_by: "영현"`(Claude에게 "H-07 확인"이라고 알려도 됨)',
  },
  'H-12': {
    task: '저장소·배포 연결 결정(vercel.json 반영 포함) 확인',
    where: 'GitHub·Vercel 프로젝트 설정 · docs/review/GATES.md H-12',
    after: 'release-gates.yaml H-12 confirmed(Claude에게 "H-12 확인"이라고 알려도 됨)',
  },
  'H-52': {
    task: '쉬운 설명 원고 검토(용어 사전·고시 "쉽게 말하면")',
    where: '`npm run review:glossary` → docs/review/GLOSSARY_REVIEW.md · data-src/manual/gosi-plain.yaml',
    after: '고친 곳을 Claude에게 → 검토 상태를 검토 끝으로, H-52 confirmed',
  },
  'H-53': {
    task: '규제 정보 원문 대조(3건) + 12월 정부 결정 반영',
    where: 'data-src/regulations.yaml · docs/review/GATES.md H-53',
    after: 'verified·verifiedOn·verifiedBy를 채우고 `npm run build:regulations`(Claude가 대신 고쳐도 됨)',
  },
  'H-57': {
    task: '목적별 규칙 순서·"내 조건에서는" 문장·근거 링크 확인',
    where: 'data/rules/persona-rules.yaml · data/rules/type-lenses.yaml(`npm run check:persona-rules`가 확인 전 문장 목록을 출력)',
    after: '확인한 규칙을 verified: true로 → `npm run check:release -- --preview`',
  },
  'H-60': {
    task: '공시지가 자료(OA-1180) 이용 조건·받은 기록 확인',
    where: 'data-src/land-price/SOURCE.json · docs/review/GATES.md H-60',
    after: 'SOURCE.json verified: true + checked_on → 원본 zip 삭제(아래 줄)',
  },
  'H-61': {
    task: '계획 모형(은마·도곡개포한신) 출처 권리·겹쳐 보기·층수 출처·고시 대조·배치도 버전 + 도곡개포한신 구역 도형 확인',
    where:
      '`npm run massing:overlay -- daechi-eunma` · `npm run massing:overlay -- dogok-gaepo-hanshin` → docs/review/massing-overlay/ · docs/review/GATES.md H-61(사업별 줄)',
    after: '사업마다 <id>.yaml confirmed: true·checked_on·checked_by: 영현 → `npm run build:massing` (Claude에게 "H-61 확인"이라고 알려도 됨)',
  },
};

/** P63-0 §2 관문 확인표(npm run list:gate-sheets → docs/review/gates/) — 할 일 줄의 "어디서"에 연결 */
export const GATE_SHEET: Readonly<Record<string, string>> = {
  'H-57': 'docs/review/gates/H-57.md',
  'H-60': 'docs/review/gates/H-60.md',
  'H-61': 'docs/review/gates/H-61.md',
  'H-59': 'docs/review/gates/H-59.md',
  'H-07': 'docs/review/gates/H-07.md',
  'H-12': 'docs/review/gates/H-12-H-53-H-52.md',
  'H-53': 'docs/review/gates/H-12-H-53-H-52.md',
  'H-52': 'docs/review/gates/H-12-H-53-H-52.md',
};
const withSheet = (id: string, where: string) => (GATE_SHEET[id] ? `확인표 ${GATE_SHEET[id]} · ${where}` : where);

/** P61-2 D241 고해상도 배치도를 구할 수 없다고 영현이 답한 사업 — 동 번호 줄을 할 일에 올리지 않는다("동 번호 확인 전" 그대로) */
export const LABEL_UNAVAILABLE: readonly string[] = ['daechi-eunma'];

export interface TodoInput {
  /** 미리보기를 막는 관문(id 순) */
  previewGates: readonly { id: string; title: string; waivable: boolean }[];
  /** 관문별 걸리는 시간(GATES.md) */
  gateTimes: ReadonlyMap<string, string>;
  /** HUMAN_TODO.md에서 아직 열린 번호 */
  humanOpen: ReadonlySet<string>;
  /** 미래 사업(강남구) — 지도에 그려지는가(구역 도형 있음)·모형 기록이 있는가 */
  projects: readonly { id: string; name: string; onMap: boolean; massing: boolean }[];
  /** 모형 기록 — 동 번호(label) 없는 동 수·원문 주소 없는 고시 출처·계획 단계(P61-2: unknown이면 확인 줄) */
  massing: readonly { project: string; unlabeledTowers: number; noticeNoUrl: readonly { ref: string }[]; planStage?: string }[];
  /** 공시지가: 대표 필지 자료가 일찍 끝나는 단지 수, 대표 필지 없음·값 없음 단지 이름, 원본 zip 폴더가 있는가 */
  landPrice: { endedEarly: number; noData: readonly string[]; rawZips: number } | null;
  /** 금지어 예외 중 사유·승인이 빠진 글 */
  pendingExceptions: readonly string[];
  /** P61-2 2절: 받지 못한 고시·공고 원문(_sources에 없는 파일) — 사람이 직접 받아 넣기 */
  missingSources?: readonly { key: string; task: string; url: string; file: string }[];
  /** P63-1 §8-4: docs/review/PUBLIC_TEXT_P63.md 3절에 "영현 승인: YYYY-MM-DD"가 있는가(없으면 면책 문구 승인 줄을 미리보기 맨 앞에) */
  disclaimerApproved?: boolean;
  /** P63-AUTO §3 조건 5: CSP_ENFORCE.md에 "미리보기 시험 통과"가 있는가(false면 Vercel 로그인 줄, 없으면(undefined) 줄 없음) */
  cspPreviewPassed?: boolean;
  /** P63-2c: CSP_ENFORCE.md에 "미리보기를 열 수 없어 끝냄"(로그인은 됐지만 배포 보호로 못 엶) */
  cspPreviewBlocked?: boolean;
  /** P63-2d: CSP_ENFORCE.md에 "보고 전용으로 공개"(영현 결정 — 조건 5를 뺌, 미리보기 시험 줄 없음) */
  cspReportOnlyRelease?: boolean;
  /** P63-2d: RELEASE_RUNBOOK.md 공개 기록(있으면 맨 위가 "공개 뒤 영현이 할 일") */
  released?: { on: string; commit: string } | null;
}

/** PUBLIC_TEXT_P63.md 3절(## 3. ~ 다음 ## 전)에 "영현 승인: YYYY-MM-DD"가 있는가 */
export function disclaimerApprovedIn(text: string): boolean {
  const m = /## 3\.[\s\S]*?(?=\n## \d|$)/.exec(text);
  return !!m && /영현 승인:\s*\d{4}-\d{2}-\d{2}/.test(m[0]);
}

/** P61-2 2절에서 받지 못한 원문(파일이 생기면 줄이 빠진다) */
export const P61_2_SOURCES: readonly { key: string; task: string; url: string; file: string }[] = [
  {
    key: 'source:gn-gg-2026-2347',
    task: '한양7차 강남구 공고 제2026-2347호 원문 PDF(공식 출처 확인용) — 고시 모음 사이트가 403으로 막음',
    url: 'https://jaegebal.com/gnotices/gn-gg-2026-2347',
    file: 'data-src/manual/massing/_sources/apgujeong-6-1-hanyang7/gn-gg-2026-2347.pdf',
  },
];

export function myTodoRows(inp: TodoInput): TodoRow[] {
  const rows: TodoRow[] = [];
  const t = (id: string, d = '—') => inp.gateTimes.get(id) ?? d;
  // P63-1 §8-4: 면책 문구가 승인되기 전에는 미리보기 맨 앞(승인된 문장 그대로 Claude가 넣음 — 다듬지 않음)
  if (inp.disclaimerApproved === false)
    rows.push({
      key: 'disclaimer',
      group: 'preview',
      task: '면책 문구 승인(세무·자료 기준일·어림값 한계·"이 기기에만 저장")',
      why: 'P63 시작 조건(면책 문구 반영) — 승인 전에는 화면에 넣지 않음',
      where: 'docs/review/PUBLIC_TEXT_P63.md 3절 초안',
      after: '3절에 "영현 승인: YYYY-MM-DD"를 적고(고칠 문장은 고쳐서) Claude에게 → 승인된 문장 그대로 화면에',
      time: '약 10분',
    });
  const gates = [...inp.previewGates].sort((a, b) => Number(a.waivable) - Number(b.waivable) || a.id.localeCompare(b.id));
  for (const g of gates) {
    const x = GATE_TEXT[g.id];
    rows.push({
      key: g.id,
      group: 'preview',
      task: `${g.id} ${x?.task ?? g.title}`,
      why: `미리보기 막음(${g.id}${g.waivable ? '' : ', 보류 불가'})`,
      where: withSheet(g.id, x?.where ?? `docs/review/GATES.md ${g.id}`),
      after: x?.after ?? `release-gates.yaml ${g.id} confirmed`,
      time: t(g.id),
    });
  }
  const byId = [...inp.projects].sort((a, b) => a.id.localeCompare(b.id));
  for (const p of byId) {
    if (p.massing) continue;
    const next = NEXT_STEP_PROJECTS.includes(p.id);
    const zone = !p.onMap;
    rows.push({
      key: `site-plan:${p.id}`,
      group: next ? 'next' : 'rest',
      task: `${p.name} ${zone ? '구역 도형과 ' : ''}배치도(조합 공개 배치도·조감도)`,
      why: next ? `P61-2 계획 모형 시작 조건(_sources/${p.id}/site-plan.png${zone ? ' + 구역 도형' : ''})` : '계획 모형(동별 3D) 없음 — 지금은 육면체',
      where: `data-src/manual/massing/_sources/${p.id}/(git 제외)${zone ? ` · data-src/future/geometry/${p.id}.geojson` : ''} · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md`,
      after: 'Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형',
      time: zone ? '약 30분' : '약 10분',
    });
  }
  for (const s of inp.missingSources ?? [])
    rows.push({
      key: s.key,
      group: 'rest',
      task: s.task,
      why: '선택(낮은 우선순위, P63-0 §7-3) — 막지 않음. 저장소 값은 영현이 넣은 사본(data-src/raw/gosi/)과 같음(P61-2 4절), 공식 첨부인지만 확인',
      where: `강남구청 누리집 고시·공고(또는 ${s.url}) → ${s.file}(git 제외)`,
      after: 'Claude에게 "넣었어" → 표지·발행기관 확인',
      time: '약 5분',
    });
  if (inp.humanOpen.has('H-59'))
    rows.push({
      key: 'H-59',
      group: 'rest',
      task: 'H-59 조감도·평면도 출처 주소 모으기(+ Claude가 넣은 확인 전 조감도 확인)',
      why: '막지 않음(모은 만큼 화면에 보임)',
      where: withSheet('H-59', 'docs/review/MEDIA_TODO.md(`npm run list:media-gaps`) · data-src/manual/renderings.yaml'),
      after: '주소 목록을 Claude에게 → add:rendering·add:floorplan',
      time: '건당 약 1~10분',
    });
  for (const m of [...inp.massing].sort((a, b) => a.project.localeCompare(b.project))) {
    if (m.planStage === 'unknown')
      rows.push({
        key: `plan-stage:${m.project}`,
        group: 'rest',
        task: `${m.project} 배치도의 계획 단계 확인(사업시행인가 단계 자료인지)`,
        why: '막지 않음 — 지금은 카드에 "계획 단계를 확인하지 못했어요."',
        where: `data-src/manual/massing/_sources/${m.project}/source.txt(git 제외) · 정비사업 정보몽땅 조합 게시판`,
        after: 'source.txt에 단계를 적고 Claude에게 → 사업시행인가 단계면 plan_stage: approved',
        time: '약 5분',
      });
    if (m.unlabeledTowers > 0 && !LABEL_UNAVAILABLE.includes(m.project))
      rows.push({
        key: `label:${m.project}`,
        group: 'rest',
        task: `${m.project} 고해상도 배치도(동 번호 ${m.unlabeledTowers}동 읽기용, 선택)`,
        why: '막지 않음 — 지금은 "동 번호 확인 전"으로 보임',
        where: `data-src/manual/massing/_sources/${m.project}/(git 제외)`,
        after: 'Claude에게 → 동마다 label',
        time: '약 10분',
      });
    for (const n of m.noticeNoUrl)
      rows.push({
        key: `notice-url:${m.project}:${n.ref}`,
        group: 'rest',
        task: `${n.ref} 원문 주소`,
        why: '막지 않음 — 카드·MCP 출처가 링크 없이 제목만',
        where: `data-src/manual/massing/${m.project}.yaml sources(notice_table) · data-src/manual/gosi-inbox.yaml url`,
        after: '주소를 Claude에게 → url 채우고 build:massing',
        time: '약 5분',
      });
  }
  const lp = inp.landPrice;
  if (lp && lp.endedEarly > 0)
    rows.push({
      key: 'land-price-ended',
      group: 'rest',
      task: `대표 지번 자료가 일찍 끝나는 ${lp.endedEarly}곳 — 대표 지번을 고칠지 정하기`,
      why: '막지 않음 — 카드에 "n년까지예요" 한 줄(D217)',
      where: 'docs/review/LAND_PRICE_TODO.md(`npm run list:land-price-gaps`) · data-src/complex-pnu-overrides.yaml',
      after: '정한 것을 Claude에게',
      time: '약 20분',
    });
  if (lp && lp.noData.length > 0)
    rows.push({
      key: 'land-price-nodata',
      group: 'rest',
      task: `두 단지 위치 자료: 위치·대표 필지가 없는 ${lp.noData.length}곳(${lp.noData.join(' · ')}) — 비공식 지번(zippoom: 디아크리온강남 자곡동 347-5, 강남블루지움 자곡동 669 또는 447-16)을 공식으로 확인`,
      why: '선택(낮은 우선순위, P63-0 §7-1) — 막지 않음. 지금은 검색에서 카드만 열리고 지도 점·걷는 시간·주변 사업은 "위치 확인 전"(D238). 위치가 없는 까닭은 지번이 아니라 건물 자료 부재(P61-2 6절)',
      where: '토지이음(eum.go.kr) 도로명 주소 검색(자곡로11길 11 · 밤고개로 219) 또는 정부24 건축물대장 열람 · docs/screens/review/REPORT_P61-2.md 9절',
      after: '확인한 지번을 Claude에게 → complex-pnu-overrides.yaml·build:gangnam·build:points',
      time: '약 10분',
    });
  // P63-1 결정 D: 서울시 참고 레이어 2종은 이용 조건 때문에 꺼 둠 — 켤지 영현이 정할 것(미리보기 보류 중이라 막지는 않음)
  if (inp.humanOpen.has('H-06'))
    rows.push({
      key: 'H-06',
      group: 'rest',
      task:
        '결정 필요: H-06 서울시 참고 레이어 2종(도시계획사업 현황 OA-22712 · 의제처리구역 15082965)을 켤지 — 원문 이용 조건 "공공누리 4유형(출처표시·상업적 이용금지·변경금지)", 판단에 필요한 것: 사이트 성격(무료 정보 서비스인지), 광고·유료 기능·B2B 이용 계획 여부, 좌표 변환·강남구만 고르기가 "변경"인지',
      why: '정식 공개 전 필요(미리보기는 waived_preview) — 지금은 레이어 탭에 "이용 조건 확인 중이에요"',
      where:
        '판단 자료 docs/review/H06_KOGL4.md(P63-2) · https://data.seoul.go.kr/dataList/OA-22712/S/1/datasetView.do · 공공데이터포털(data.go.kr)에서 "15082965 의제처리구역" 검색 · docs/review/GATES.md H-06 · src/config/features.ts refLayers',
      after: '켜기로 정하면 Claude에게 → FEATURES.refLayers true + 가공 없는 원본으로 다시 만들기(P26 B-3) / 빼기로 정하면 H-06 confirmed "빼고 배포"',
      time: '약 20분',
    });
  if (inp.humanOpen.has('H-58'))
    rows.push({
      key: 'H-58',
      group: 'rest',
      task: 'H-58 경매 정보 쓰는 방법(지금 기본값: 법원경매정보 링크만) — 제휴·이용 조건 검토는 선택',
      why: '막지 않음(기록만, 계획서 v5.2의 "H-56")',
      where: 'docs/review/GATES.md H-58 · 법원경매정보(courtauction.go.kr) 이용 조건',
      after: '정하지 않으면 링크만 그대로',
      time: '약 15분',
    });
  if (lp && lp.rawZips > 0)
    rows.push({
      key: 'land-price-zip',
      group: 'rest',
      task: `공시지가 원본 zip ${lp.rawZips}개 삭제(H-60 확인 뒤)`,
      why: '막지 않음 — 저장소 밖 원본(git 제외) 정리',
      where: 'data-src/raw/land-price/',
      after: '없음(다시 받으려면 `npm run fetch:land-price`)',
      time: '약 1분',
    });
  for (const e of inp.pendingExceptions)
    rows.push({
      key: `wording:${e}`,
      group: 'rest',
      task: `금지어 예외 승인: "${e}"`,
      why: '사유·승인이 빠진 예외는 쓰이지 않아 검사 실패(D223)',
      where: 'src/lib/wording.ts WORDING_EXCEPTIONS',
      after: '승인하면 Claude가 approved_by·approved_on을 채움',
      time: '약 2분',
    });
  // P63-AUTO §3 조건 5: 막는 CSP 미리보기 시험에는 Vercel CLI 로그인이 필요하다(Claude는 로그인하지 않음)
  // P63-2c §2-2: 로그인·연결은 됐지만 미리보기가 Vercel 로그인 보호로 열리지 않았으면 → 시험 방법을 영현이 정하는 줄(결정)
  // P63-2d: 영현 결정으로 조건 5(막는 CSP 미리보기 시험)를 뺐으면 두 줄 모두 없음(막는 CSP는 P64-1)
  if (inp.cspReportOnlyRelease) {
    /* 줄 없음 */
  } else if (inp.cspPreviewPassed === false && inp.cspPreviewBlocked)
    rows.push({
      key: 'csp-preview-protection',
      group: 'next',
      task: '결정 필요 막는 CSP 미리보기 시험 방법: 미리보기 배포가 Vercel 로그인 보호로 열리지 않음 — ① 보호 우회 값(Protection Bypass for Automation)을 만들어 알려 주기 ② 미리보기 시험 대신 공개 직후 운영 확인 + 되돌리기 준비로 조건 5 바꾸기',
      why: 'P63-3 시작 조건 5("미리보기 시험 통과")를 맞추는 방법 — 관문을 다 닫아도 이것이 정해지지 않으면 P63-3을 시작하지 않음',
      where: 'Vercel → ' + LEGACY_VERCEL_PROJECT + ' → Settings → Deployment Protection · docs/review/CSP_ENFORCE.md "P63-2c 다시 시도"',
      after: '① 값을 받으면 Claude가 미리보기에서 시험(배경 3종은 미리보기에 키가 없어 못 봄) ② 정하면 RELEASE_RUNBOOK 조건 5를 바꿈',
      time: '약 5분',
    });
  else if (inp.cspPreviewPassed === false)
    rows.push({
      key: 'vercel-login',
      group: 'next',
      task: 'Vercel CLI 로그인과 이 폴더 연결(`npx vercel login` → `npx vercel link`, 프로젝트 ' + LEGACY_VERCEL_PROJECT + ') — 막는 CSP 미리보기 시험용',
      why: 'P63-3 시작 조건 5("미리보기 시험 통과")를 맞추려면 필요 — 관문을 다 닫아도 이것이 없으면 P63-3을 시작하지 않음',
      where: '이 저장소 폴더의 터미널 · docs/review/RELEASE_RUNBOOK.md "지금 공개 가능 상태" · docs/review/CSP_ENFORCE.md',
      after: 'Claude에게 알리면 임시 브랜치 미리보기로 막는 CSP 시험(P63-2b §2-3)',
      time: '약 5분',
    });
  // P63-2d 영현 결정: 옛 주소 두 곳·map-origin 삭제는 공개 뒤 영현이 직접(Claude는 지우지 않음)
  rows.push({
    key: 'vercel-delete',
    group: 'after',
    task: `옛 Vercel 프로젝트 삭제: ${VERCEL_DELETE_PROJECTS.map((p) => `**${p}**`).join(' · ')} — **${LEGACY_VERCEL_PROJECT}(운영)는 절대 삭제 금지**`,
    why: '공개 뒤(영현 결정 2026-11-30) — 같은 앱이 다른 키로 열려 있는 옛 주소 두 곳과 push마다 실패하는 map-origin 정리',
    where: 'Vercel → 팀 klowyh → 프로젝트 → Settings → General → Delete Project → 이름 입력 · docs/review/VERCEL_PROJECTS.md "삭제할 프로젝트"',
    after: 'Claude에게 알리면 운영 basemap:check·mcp:check-remote 확인, 옛 주소 판정 코드 제거(P64-3)',
    time: '약 10분',
  });
  // P63-2b §6 운영 키는 개발키(만료 2027-05-17) — P63-2d 영현 결정: 공개 뒤 신청
  rows.push({
    key: 'vworld-prod-key',
    group: 'after',
    task: '브이월드 운영키 신청(결정: 공개 뒤 신청, 2026-11-30 — 지금 운영 키는 개발키 · 발급 2026-11-17 · 만료 2027-05-17 · 연장 0/3)',
    why: '공개 뒤 — 개발키 만료 30일 전(2027-04-17) 알림, 그때까지 운영키 전환 또는 연장(P64-6)',
    where: '브이월드(vworld.kr) 로그인 → 오픈API → 인증키 관리 · docs/review/VWORLD_KEY.md · docs/review/gates/H-07.md · docs/review/POST_RELEASE_CHECK.md',
    after: '운영키로 바꾸면 Vercel 환경 변수(영현) → 다시 배포 → `npm run basemap:check -- <운영>`',
    time: '약 10분',
  });
  // P63-2d 일괄 승인으로 닫은 관문의 실제 대조(선택 — 프로토타입이라 생략했던 것)
  rows.push({
    key: 'bulk-recheck',
    group: 'after',
    task: '일괄 승인 관문 실제 대조(선택): H-57 전문가 검토 · H-60 표본 3단지 · H-61 겹쳐 보기 · H-53 12월 정부 결정 반영',
    why: '선택(공개 뒤, P64-4) — 2026-11-30 영현 일괄 승인(프로토타입)으로 원문 대조·전문가 검토를 생략함. `npm run check:release`가 "일괄 승인으로 닫힌 관문 n개"를 보여 줌',
    where: '확인표 docs/review/gates/ · data-src/release-gates.yaml(note에 "일괄 승인")',
    after: '대조한 관문은 note에서 "일괄 승인"을 빼고 실제 확인 방법으로',
    time: '관문마다 25~60분',
  });
  const order: TodoGroup[] = ['preview', 'next', 'after', 'rest'];
  return rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

const cell = (s: string) => s.replaceAll('|', '\\|');

/**
 * P63-2 §5-3 맨 위 "공개까지 남은 것" 요약: 관문 = 미리보기를 막는 관문 줄(H-nn), 결정 = "결정 필요"로 시작하는 줄, 신청 = 할 일에 "신청"이 든 줄(바깥 기관에 내는 것).
 */
export function remainingSummary(rows: readonly TodoRow[], released: TodoInput['released'] = null): string[] {
  // P63-2d 공개했으면 맨 위 = 공개 뒤 영현이 할 일(그 묶음의 할 일 그대로)
  if (released) {
    const after = rows.filter((r) => r.group === 'after');
    return [
      '## 공개 뒤 영현이 할 일',
      '',
      `공개함: 운영 커밋 ${released.commit}${released.on ? ` · ${released.on}` : ''}(docs/review/RELEASE_RUNBOOK.md 공개 기록).`,
      '',
      ...after.map((r) => `- ${r.task}`),
      `- 결정됨 — ${DECIDED_P63_2D.join(' · ')}`,
    ];
  }
  const gates = rows.filter((r) => r.group === 'preview' && /^H-\d+$/.test(r.key));
  const decisions = rows.filter((r) => r.task.startsWith('결정 필요'));
  // 선택 줄(why가 '선택'으로 시작 — 공개를 막지 않음)·공개 뒤 줄은 신청 수에 세지 않는다(P63-2b §6 운영키 줄, P63-2d)
  const applications = rows.filter((r) => r.group !== 'after' && r.task.includes('신청') && !r.why.startsWith('선택'));
  const ids = (rs: readonly TodoRow[]) => (rs.length ? ` — ${rs.map((r) => (/^H-\d+$/.test(r.key) ? r.key : r.task.split(/[:(]/)[0]!.replace('결정 필요', '').trim() || r.key)).join(' · ')}` : '');
  return [
    '## 공개까지 남은 것',
    '',
    `- 관문 ${gates.length}개(미리보기를 막는 영현 확인 칸)${ids(gates)}`,
    `- 결정 ${decisions.length}개${ids(decisions)}`,
    `- 신청 ${applications.length}개${ids(applications)}`,
    // P63-AUTO §3: 관문 말고 P63-3 시작을 막는 것(조건 5 — 막는 CSP 미리보기 시험)
    ...(rows.some((r) => r.key === 'vercel-login') ? ['- 그 밖 1개 — Vercel CLI 로그인·연결(막는 CSP 미리보기 시험, P63-3 시작 조건 5)'] : []),
    `- 결정됨 — ${DECIDED_P63_2D.join(' · ')}`,
  ];
}

export function myTodoMarkdown(rows: readonly TodoRow[], released: TodoInput['released'] = null): string {
  const out = [
    '# 영현 할 일(YOUNGHYUN_TODO)',
    '',
    '`npm run list:my-todo`가 만든다(손으로 고치지 않음, 네트워크 없음). 관문(release-gates.yaml·GATES.md)·출처 요청(MEDIA_TODO.md)·모형 기록·공시지가·금지어 예외에서 자동으로 모은다(D235).',
    '보고서의 "영현이 처리할 것"은 이 파일 경로와 바뀐 줄만 적는다. 순서: 미리보기 공개를 막는 것 → 다음 단계 작업을 막는 것 → 공개 뒤 영현이 할 일 → 나머지.',
    '',
    ...remainingSummary(rows, released),
    '',
  ];
  let n = 0;
  for (const g of ['preview', 'next', 'after', 'rest'] as TodoGroup[]) {
    const rs = rows.filter((r) => r.group === g);
    out.push(`## ${GROUP_TEXT[g]} ${rs.length}건`, '');
    if (!rs.length) {
      out.push('없음', '');
      continue;
    }
    out.push('| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |', '|---|---|---|---|---|---|');
    for (const r of rs) out.push(`| ${++n} | ${cell(r.task)} | ${cell(r.why)} | ${cell(r.where)} | ${cell(r.after)} | ${cell(r.time)} |`);
    out.push('');
  }
  return out.join('\n');
}

/** GATES.md 요약 표의 마지막 칸(시간) + 관문 절의 "걸리는 시간:" 줄 */
export function parseGateTimes(text: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const line of text.split('\n')) {
    const r = /^\| (H-\d+) [^|]*\|.*\| ([^|]+) \|\s*$/.exec(line);
    if (r) m.set(r[1]!, r[2]!.trim());
  }
  let cur: string | null = null;
  for (const line of text.split('\n')) {
    const h = /^## (H-\d+)/.exec(line);
    if (h) cur = h[1]!;
    const t = /^- 걸리는 시간: (.+)$/.exec(line);
    if (cur && t && !m.has(cur)) m.set(cur, t[1]!.trim());
  }
  return m;
}

export function parseHumanOpen(text: string): Set<string> {
  return new Set([...text.matchAll(/^- \[ \] \*\*(H-\d+)/gm)].map((x) => x[1]!));
}

export function readTodoInput(root = process.cwd()): TodoInput {
  const gates = readGates(path.join(root, 'data-src', 'release-gates.yaml'));
  const conds = previewConditions(root);
  const previewGates = gates.filter((g) => !gatePasses(g, 'preview', conds.met)).map((g) => ({ id: g.id, title: g.title, waivable: g.preview_waivable }));
  const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8');
  const fdir = path.join(root, 'data-src', 'future');
  const built = JSON.parse(read('public', 'data', 'gangnam', 'future-projects.json')) as { projects: { id: string }[] };
  const drawn = new Set(built.projects.map((x) => x.id));
  const mdir = path.join(root, 'data-src', 'manual', 'massing');
  const records = fs.existsSync(mdir) ? fs.readdirSync(mdir).filter((f) => f.endsWith('.yaml')) : [];
  const recs = records.map(
    (f) =>
      YAML.parse(fs.readFileSync(path.join(mdir, f), 'utf8')) as {
        project: string;
        sources: { kind: string; url: string | null; ref?: string | null; title: string }[];
        buildings: { part: string; label?: string }[];
        plan_stage?: string;
      },
  );
  const modeled = new Set(recs.map((r) => r.project));
  const projects = fs
    .readdirSync(fdir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => YAML.parse(fs.readFileSync(path.join(fdir, f), 'utf8')) as { id: string; name: string })
    .filter((p) => p && p.id)
    .map((p) => ({ id: p.id, name: p.name, onMap: drawn.has(p.id), massing: modeled.has(p.id) }));
  const massing = recs.map((r) => ({
    project: r.project,
    unlabeledTowers: r.buildings.filter((b) => b.part === 'tower' && !b.label).length,
    noticeNoUrl: r.sources.filter((s) => s.kind === 'notice_table' && !s.url).map((s) => ({ ref: (s.ref ?? s.title).split(/\s/).slice(0, 2).join(' ') })),
    planStage: r.plan_stage,
  }));
  let landPrice: TodoInput['landPrice'] = null;
  const lpf = path.join(root, 'public', 'data', 'gangnam', 'complex-land-price.json');
  if (fs.existsSync(lpf)) {
    const f = JSON.parse(fs.readFileSync(lpf, 'utf8')) as {
      source: { year_to: number };
      complexes: Record<string, { rep_pnu: string | null }>;
      parcels: Record<string, { year: number }[]>;
    };
    const names = new Map<string, string>();
    const apt = JSON.parse(read('public', 'data', 'gangnam', 'complexes.json')) as { complexes: { complex_id: string; name: string }[] };
    const oft = JSON.parse(read('public', 'data', 'gangnam', 'officetels-complexes.json')) as { complexes: { officetel_id: string; name: string }[] };
    for (const c of apt.complexes) names.set(c.complex_id, c.name);
    for (const c of oft.complexes) names.set(c.officetel_id, c.name);
    const last = (p: string) => f.parcels[p]?.at(-1)?.year ?? null;
    const entries = Object.entries(f.complexes);
    const endedEarly = entries.filter(([, v]) => v.rep_pnu && last(v.rep_pnu) !== null && last(v.rep_pnu)! < f.source.year_to).length;
    const noData = entries
      .filter(([, v]) => !v.rep_pnu || last(v.rep_pnu) === null)
      .map(([id]) => names.get(id) ?? id)
      .sort((a, b) => a.localeCompare(b, 'ko'));
    const raw = path.join(root, 'data-src', 'raw', 'land-price');
    const rawZips = fs.existsSync(raw) ? fs.readdirSync(raw).filter((x) => x.endsWith('.zip')).length : 0;
    landPrice = { endedEarly, noData, rawZips };
  }
  return {
    previewGates,
    gateTimes: parseGateTimes(read('docs', 'review', 'GATES.md')),
    humanOpen: parseHumanOpen(read('HUMAN_TODO.md')),
    projects,
    massing,
    landPrice,
    pendingExceptions: WORDING_EXCEPTIONS.filter((e) => !wordingExceptionOk(e)).map((e) => e.text),
    missingSources: P61_2_SOURCES.filter((s) => !fs.existsSync(path.join(root, s.file))),
    disclaimerApproved: fs.existsSync(path.join(root, 'docs', 'review', 'PUBLIC_TEXT_P63.md')) ? disclaimerApprovedIn(read('docs', 'review', 'PUBLIC_TEXT_P63.md')) : false,
    cspPreviewPassed: read('docs', 'review', 'CSP_ENFORCE.md').includes('미리보기 시험 통과('),
    cspPreviewBlocked: read('docs', 'review', 'CSP_ENFORCE.md').includes('미리보기를 열 수 없어 끝냄'),
    cspReportOnlyRelease: read('docs', 'review', 'CSP_ENFORCE.md').includes('보고 전용으로 공개'),
    released: releaseRecordIn(read('docs', 'review', 'RELEASE_RUNBOOK.md')),
  };
}

function main(): void {
  const root = process.cwd();
  const inp = readTodoInput(root);
  const rows = myTodoRows(inp);
  const out = path.join(root, 'docs', 'review', 'YOUNGHYUN_TODO.md');
  fs.writeFileSync(out, myTodoMarkdown(rows, inp.released));
  const c = (g: TodoGroup) => rows.filter((r) => r.group === g).length;
  console.log(`list:my-todo: 미리보기 막음 ${c('preview')} · 다음 단계 ${c('next')} · 공개 뒤 ${c('after')} · 나머지 ${c('rest')} → ${path.relative(root, out)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
