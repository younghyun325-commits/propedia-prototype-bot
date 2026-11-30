/**
 * P63-0 §2 `npm run list:gate-sheets` → docs/review/gates/*.md(관문 확인표, 커밋함). 네트워크 없음·실행 시각 없음(같은 입력이면 같은 글), verify 밖.
 * 값은 data-src/·data/rules/·public/data/ 결과 파일에서만 읽는다(새 수집 없음). 표마다 맨 위에 "자동으로 만들었다"와 "풀면 화면에서 달라지는 것" 한 줄.
 * 사람이 쓴 설명(관문 요약·확인 항목)은 이 파일 상수이고, 숫자·문장·주소·확인 상태는 자료 파일에서 읽는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { PURPOSE_LABEL } from '../../src/domain/purpose';
import { addressFromPnu } from '../../src/engine/placeAddress';
import { LEGACY_PROD_ORIGIN, LEGACY_VERCEL_PROJECT } from './legacyProject';

export const GATE_SHEET_DIR = ['docs', 'review', 'gates'] as const;
export const AUTO_LINE = '이 표는 자동으로 만들었습니다(`npm run list:gate-sheets`). 값은 `data-src/`(와 `data/rules/`)가 원본입니다 — 이 파일을 고치지 말고 원본을 고친 뒤 다시 만드세요.';

/** 관문을 풀면 화면·MCP에서 달라지는 것(한 줄, docs/review/BADGE_INVENTORY.md와 같은 내용) */
export const UNLOCK_LINE: Record<string, string> = {
  'H-57': '단지 카드 "나에게 중요한 것"의 규칙 줄·유형 칩 "왜 다른가요?"에서 그 규칙의 \'확인 전\' 배지가 사라진다(규칙마다 verified). MCP purpose_view.ordered_rules[].verified가 true.',
  'H-60': '단지 카드 \'공시지가 추이\' 머리의 \'확인 전\' 배지가 사라진다(SOURCE.json verified 한 곳만 true로 — 화면 상수는 빌드 때 그 값을 읽음, P63-1 결정 H). MCP land_price.verified true. 숫자는 지금도 보인다.',
  'H-61': '계획 보기 사업 카드의 \'추정·확인 전\' 배지가 그 사업만 사라진다(모형마다 confirmed). "계획 도면을 보고 만든 추정 모형이에요."·배치도 버전 줄·계획 단계 줄은 남는다. MCP plan_massing.confirmed true.',
  'H-59': '조감도 출처 카드의 \'확인 전\' 배지가 그 기록만 사라진다(기록마다 confirmed). MCP media.nearby_renderings[].confirmed true. "용역사가 그린 초안" 문구는 남는다.',
  'H-07': '공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)이 \'준비 중\' → 켤 수 있게 되고, 필지 조회가 운영에서 작동한다(basemap:check WMS 3/3).',
  'H-12': '화면 변화 없음(배포 연결 관문).',
  'H-53': '규제 칩·규제 인스펙터·필지 패널·지역 목록의 규제 \'확인 전\' 배지가 사라진다(regulations.yaml 항목마다 verified).',
  'H-52': '쉬운 설명 창의 "쉬운 설명(검토 전)"이 "쉬운 설명"으로 바뀐다(항목마다 review).',
};

const read = (root: string, ...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8');
const json = <T>(root: string, ...p: string[]) => JSON.parse(read(root, ...p)) as T;
const cell = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');
const head = (id: string, title: string) => [`# ${id} 관문 확인표 — ${title}`, '', `> ${AUTO_LINE}`, '', `**풀면 달라지는 것**: ${UNLOCK_LINE[id]}`, ''];

type PersonaRule = {
  id: string;
  my_case: Record<string, string>;
  my_case_variants?: Record<string, { when: Record<string, string>; text: string }[]>;
  sources: { url: string; title: string }[];
  verified: boolean;
};
type Lens = { id: string; text: string; sources: { url: string; title: string }[]; verified: boolean };

/** H-57 확인 대상 문장(기본 + 답 조건 + 유형 칩) — check:persona-rules의 39문장과 같은 집합 */
export function h57Rows(rules: readonly PersonaRule[], lenses: readonly Lens[]): { id: string; purpose: string; text: string; links: string; verified: boolean }[] {
  const out: { id: string; purpose: string; text: string; links: string; verified: boolean }[] = [];
  const links = (s: { url: string; title: string }[]) => (s.length ? s.map((x) => `[${x.title}](${x.url})`).join('<br>') : '(근거 준비 중)');
  for (const r of rules) {
    for (const [p, t] of Object.entries(r.my_case)) if (t) out.push({ id: r.id, purpose: PURPOSE_LABEL[p as keyof typeof PURPOSE_LABEL] ?? p, text: t, links: links(r.sources), verified: r.verified });
    for (const [p, vs] of Object.entries(r.my_case_variants ?? {}))
      for (const v of vs)
        out.push({
          id: r.id,
          purpose: `${PURPOSE_LABEL[p as keyof typeof PURPOSE_LABEL] ?? p} · 답 ${Object.entries(v.when).map(([k, x]) => `${k}=${x}`).join(', ')}`,
          text: v.text,
          links: links(r.sources),
          verified: r.verified,
        });
  }
  for (const l of lenses) out.push({ id: `type-lenses:${l.id}`, purpose: '유형 칩 "왜 다른가요?"', text: l.text, links: links(l.sources), verified: l.verified });
  return out;
}

function sheetH57(root: string): string {
  const pr = json<{ rules: PersonaRule[] }>(root, 'public', 'data', 'persona-rules.json');
  const tl = json<{ lenses: Lens[] }>(root, 'public', 'data', 'type-lenses.json');
  const rows = h57Rows(pr.rules, tl.lenses);
  return [
    ...head('H-57', '목적별 규칙 문장'),
    `확인 대상 문장 ${rows.length}개(확인 전 ${rows.filter((r) => !r.verified).length}개). **아래 표를 그대로 복사해 전문가에게 넘길 수 있다** — 마지막 칸에 통과 / 고침(고칠 문장) / 보류 중 하나를 적는다.`,
    '',
    '| 번호 | 규칙 id | 목적 | 화면 문장(그대로) | 원문 링크 | 지금 verified | 판단(통과 / 고침 / 보류) |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r, i) => `| ${i + 1} | ${r.id} | ${cell(r.purpose)} | ${cell(r.text)} | ${cell(r.links)} | ${r.verified ? 'true' : 'false'} | |`),
    '',
    '## persona-rules.yaml 고치는 법(3줄)',
    '',
    '1. `data/rules/persona-rules.yaml`(유형 칩은 `data/rules/type-lenses.yaml`)에서 그 규칙 id를 찾아, 고칠 문장은 `my_case`·`my_case_variants`(유형 칩은 `text`)에서 고친다 — 숫자는 쓰지 않는다(검사가 막음).',
    '2. 확인한 규칙은 `verified: true`와 `checked_on: YYYY-MM-DD`를 적는다(규칙 단위 — 그 규칙의 문장이 모두 확인됐을 때).',
    '3. `npm run build:persona-rules` → `npm run check:persona-rules` → `npm run check:release -- --preview`(H-57 줄이 풀렸는지). Claude에게 표를 돌려주면 대신 고친다.',
    '',
  ].join('\n');
}

type LandPriceFile = {
  source: { page_url: string; year_to: number; verified: boolean };
  complexes: Record<string, { rep_pnu: string | null; pnus: string[] }>;
  parcels: Record<string, { year: number; price_per_m2: number }[]>;
};

function sheetH60(root: string): string {
  const f = json<LandPriceFile>(root, 'public', 'data', 'gangnam', 'complex-land-price.json');
  const src = json<{ verified: boolean; checked_on: string | null }>(root, 'data-src', 'land-price', 'SOURCE.json');
  const apt = json<{ complexes: { complex_id: string; name: string; dong_name: string }[] }>(root, 'public', 'data', 'gangnam', 'complexes.json').complexes;
  const info = new Map(apt.map((c) => [c.complex_id, c]));
  const last = (p: string) => f.parcels[p]?.at(-1)?.year ?? null;
  // K-apt 단지(이름이 있는 단지)를 먼저 고른다
  const ids = Object.keys(f.complexes)
    .filter((id) => info.has(id))
    .sort((a, b) => Number(!a.startsWith('kapt:')) - Number(!b.startsWith('kapt:')) || a.localeCompare(b));
  const eunma = 'kapt:A13583507';
  const multi = ids.find((id) => f.complexes[id]!.pnus.length > 1 && f.complexes[id]!.rep_pnu && last(f.complexes[id]!.rep_pnu!) === f.source.year_to)!;
  const early = ids.find((id) => {
    const r = f.complexes[id]!.rep_pnu;
    return r && last(r) !== null && last(r)! < f.source.year_to;
  })!;
  const samples = [
    { id: eunma, why: '대표 단지' },
    { id: multi, why: `필지 ${f.complexes[multi]!.pnus.length}개(대표 필지 값만 보임)` },
    { id: early, why: `대표 필지 자료가 ${last(f.complexes[early]!.rep_pnu!)}년에 끝남` },
  ].map((s) => {
    const c = f.complexes[s.id]!;
    const ci = info.get(s.id)!;
    return { ...s, name: ci.name, pnu: c.rep_pnu!, address: addressFromPnu(c.rep_pnu!, ci.dong_name).address ?? '(주소 만들 수 없음)', values: f.parcels[c.rep_pnu!] ?? [] };
  });
  const years = [...new Set(samples.flatMap((s) => s.values.map((v) => v.year)))].sort((a, b) => a - b);
  const won = (n: number | undefined) => (n === undefined ? '—' : n.toLocaleString('en-US'));
  return [
    ...head('H-60', '공시지가(OA-1180)'),
    `원문: [서울 열린데이터광장 OA-1180 서울시 개별공시지가 정보](${f.source.page_url}) · 지금 SOURCE.json verified **${String(src.verified)}** · checked_on ${src.checked_on ?? '(없음)'}`,
    '',
    '| 표본 | 단지 | 대표 필지(PNU) | 지번 주소 | 까닭 |',
    '|---|---|---|---|---|',
    ...samples.map((s, i) => `| ${i + 1} | ${s.name}(${s.id}) | ${s.pnu} | ${s.address} | ${s.why} |`),
    '',
    `| 연도 | ${samples.map((s) => `${s.name} 원/㎡`).join(' | ')} |`,
    `|---|${samples.map(() => '---').join('|')}|`,
    ...years.map((y) => `| ${y} | ${samples.map((s) => won(s.values.find((v) => v.year === y)?.price_per_m2)).join(' | ')} |`),
    '',
    '## 대조 방법',
    '',
    '1. 부동산 공시가격 알리미(realtyprice.kr) → 개별공시지가 → 위 지번 주소로 찾아 최근 3개 연도 값이 표와 같은지 본다(또는 OA-1180 페이지의 연도별 파일).',
    '2. 이용 조건: OA-1180 페이지의 이용허락범위가 SOURCE.json `license`("이용허락범위 제한 없음")와 같은지 본다.',
    '3. 맞으면 `data-src/land-price/SOURCE.json` `verified: true`·`checked_on`·`checked_by: 영현`(이 한 곳만 — 화면 상수는 빌드 때 읽음, P63-1 결정 H) → `npm run check:land-price`(checked_on이 없거나 오늘 뒤, checked_by가 영현이 아니면 실패).',
    '',
  ].join('\n');
}

type MassingYamlLite = {
  project: string;
  status: string;
  confirmed: boolean;
  plan_stage: string;
  checked_on?: string | null;
  sources: { id: string; kind: string; title: string; url: string | null; note?: string | null; pre_notice?: boolean }[];
  notice: { max_floors: number | null; max_height_m?: number | null; coverage_ratio?: number | null; lot_area_m2?: number | null; households?: number | null };
  buildings: { part: string; floors: number; base_floors?: number; floors_source: string }[];
};

/** P63-0 §7-2 도곡 모형 ↔ 고시 비교(쪽 = 고시 제2026-169호 PDF 쪽) */
export function dogokCompare(y: MassingYamlLite, meta: { floor_height_m: number; coverage_lot: number | null; coverage: number | null }): string[] {
  const top = Math.max(...y.buildings.map((b) => (b.base_floors ?? 0) + b.floors));
  const towers = y.buildings.filter((b) => b.part === 'tower').length;
  return [
    '| 항목 | 지금 모형(2023 배치도) | 고시 제2026-169호(변경 후) | 쪽 |',
    '|---|---|---|---|',
    `| 최고층 | ${top}층 | ${y.notice.max_floors}층 이하 | 6 |`,
    `| 최고 높이 | ${Math.round(top * meta.floor_height_m * 10) / 10}m(${top}층 × ${meta.floor_height_m}m) | ${y.notice.max_height_m}m 이하 | 13 |`,
    `| 세대수 | 816(배치도 동마다 적힌 수의 합 — 고시의 변경 전 값) | ${y.notice.households} | 13 |`,
    `| 탑 동 수 | ${towers} | (고시에 동 수 없음) | — |`,
    `| 바닥 면적 ÷ 획지 | ${meta.coverage_lot} | 건폐율 ${y.notice.coverage_ratio! * 100}% 이하(획지1 ${y.notice.lot_area_m2}㎡) | 5·10 |`,
    `| 바닥 면적 ÷ 구역 | ${meta.coverage} | (구역 31,953.06㎡) | 9 |`,
  ];
}

function sheetH61(root: string): string {
  const dir = path.join(root, 'data-src', 'manual', 'massing');
  const ids = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, '')).sort();
  const lines: string[] = [...head('H-61', '계획 모형(사업별)'), '모든 모형이 `confirmed: true`여야 H-61이 풀린다(사업마다 따로 확인·기록).', ''];
  const ITEMS = ['① 권리(원본 그림은 배포하지 않고 모양만 따라 그림)', '② 겹쳐 보기', '③ 층수 출처', '④ 고시 대조', '⑤ 배치도 버전'];
  lines.push('| 사업 | 지금 | 겹쳐 보기 명령 | 기록 파일 | 확인 항목 |', '|---|---|---|---|---|');
  for (const id of ids) {
    const y = YAML.parse(fs.readFileSync(path.join(dir, `${id}.yaml`), 'utf8')) as MassingYamlLite;
    const by = new Map<string, number>();
    for (const b of y.buildings) by.set(b.floors_source, (by.get(b.floors_source) ?? 0) + 1);
    const items = id === 'dogok-gaepo-hanshin' ? [...ITEMS, '⑥ 구역 도형(변경 결정도를 따라 그림, rms 1.91 m, 면적 −0.07%)'] : ITEMS;
    lines.push(
      `| ${id} | ${y.status} · confirmed ${String(y.confirmed)} · 계획 단계 ${y.plan_stage} · 동 ${y.buildings.length}(층수 출처 ${[...by].map(([k, n]) => `${k} ${n}`).join(', ')}) | \`npm run massing:overlay -- ${id}\` → docs/review/massing-overlay/${id}.html | data-src/manual/massing/${id}.yaml · public/data/massing/${id}.json | ${items.join('<br>')} |`,
    );
  }
  const dy = YAML.parse(fs.readFileSync(path.join(dir, 'dogok-gaepo-hanshin.yaml'), 'utf8')) as MassingYamlLite;
  const dm = json<{ floor_height_m: number; coverage_lot: number | null; coverage: number | null }>(root, 'data-src', 'manual', 'massing', 'dogok-gaepo-hanshin.meta.json');
  lines.push(
    '',
    '## 도곡개포한신 — 모형이 고시 변경 전 안인 문제(P63-0 §7-2)',
    '',
    ...dogokCompare(dy, dm),
    '',
    '화면: 계획 보기 사업 카드에 \'추정·확인 전\' 배지 · "계획 도면을 보고 만든 추정 모형이에요. 실제와 다를 수 있어요." · "계획 단계를 확인하지 못했어요." · "배치도는 고시 이전 안일 수 있어요."(출처 줄), 동 누름 "101동 · 약 35층 (배치도 표기)". 캡처 docs/screens/p61-2/p61-2-dogok-card-1280.png · p61-2-dogok-popup-1280.png.',
    '',
    '| 선택지 | 무엇 | 코드 범위 |',
    '|---|---|---|',
    '| ① draft 유지(지금) | H-61에서 영현이 이 모형을 승인할지 정함 | 없음(승인하면 yaml confirmed·checked_on·checked_by) |',
    '| ② 육면체로 되돌림 | 새 배치도(2026-08 사업시행계획 변경 공람 자료)가 올 때까지 도곡만 LOD0 | 기록 파일 한 개를 옮기거나 지우고 `npm run build:massing`(결과 파일·목록 파일 갱신) + 모형 수를 세는 테스트 2~3개 |',
    '| ③ 유지 + 문구 강화 | 카드에 "변경 전 계획(35층 안)" 같은 줄 추가 | src/features/map/future/model.ts MASSING_COPY + 형식 칸 하나(예: sources[].superseded) + 테스트 — 문구 원고는 영현 결정 |',
    '',
    '기록하는 법: `<id>.yaml`에 `status: confirmed`·`confirmed: true`·`checked_on`·`checked_by: 영현` → `npm run build:massing` → `npm run check:release -- --preview`.',
    '',
  );
  return lines.join('\n');
}

function sheetH59(root: string): string {
  const rows = YAML.parse(read(root, 'data-src', 'manual', 'renderings.yaml')) as { id: string; project: string; url: string; added_by?: string; confirmed?: boolean; confirmed_by?: string | null; checked_on?: string | null }[];
  return [
    ...head('H-59', '조감도 출처'),
    '새 규칙(P63-0 D242): Claude가 넣은 기록의 `confirmed: true`는 `confirmed_by: 영현` + `checked_on: YYYY-MM-DD`(오늘 이후 안 됨)를 함께 적어야 한다. 하나라도 비면 `npm run check:media`가 "영현이 확인했으면 `confirmed_by`와 `checked_on`을 함께 적어 주세요"로 실패.',
    '',
    '| 기록 | 사업 | 주소 | added_by | confirmed | confirmed_by | checked_on |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.id} | ${r.project} | ${r.url} | ${r.added_by ?? 'younghyun'} | ${String(r.confirmed ?? true)} | ${r.confirmed_by ?? '—'} | ${r.checked_on ?? '—'} |`),
    '',
    '도곡개포한신 조감도는 P61-2부터 사업이 지도에 그려져 **지도에서 도곡 사업 카드 → \'조감도\' 섹션**으로 확인할 수 있다(은마도 같은 자리). H-59는 미리보기를 막지 않는다.',
    '',
  ].join('\n');
}

function sheetH07(): string {
  return [
    ...head('H-07', '브이월드 키·운영 주소'),
    '| 순서 | 할 일 |',
    '|---|---|',
    '| 1 | 브이월드(vworld.kr) → 마이페이지 → 인증키 관리에서 **두 키**(배경·WMS용, 필지 조회 데이터 API용)의 서비스 URL에 `' + LEGACY_PROD_ORIGIN + '`이 있는지 본다 |',
    '| 2 | Vercel 프로젝트 `' + LEGACY_VERCEL_PROJECT + '` → Settings → Environment Variables에서 `VWORLD_WMTS_KEY`·`VWORLD_API_KEY`·`VWORLD_DOMAIN` 값을 열어, **1에서 본 키와 같은 키인지** 앞 몇 글자로 직접 비교한다(값을 Claude에게 보내지 않음) |',
    '| 3 | 다르면 Vercel 값을 서비스 URL이 등록된 키로 바꾸거나, Vercel 키 쪽에 서비스 URL을 등록한다. `VWORLD_DOMAIN`은 키에 등록한 서비스 URL과 글자까지 같아야 한다(https://, 끝 / 없음) |',
    '| 4 | Vercel에서 다시 배포(환경 변수는 다음 배포부터 적용) |',
    '| 5 | `npm run basemap:check -- ' + LEGACY_PROD_ORIGIN + '` · `npm run vworld:diag -- ' + LEGACY_PROD_ORIGIN + '` → 기대: WMS 3종 통과(K1 0건) |',
    '',
    '## P63-0 §1-5 코드 점검(읽기만)',
    '',
    '- `/api/map-config`(api/map-config.ts) = 환경 변수 **`VWORLD_WMTS_KEY`**(배경 타일 키, 브라우저로 내려감).',
    '- `/api/wms`(api/wms.ts → api/_lib/wmsRelay.ts) = **`VWORLD_WMTS_KEY`**(같은 키) + **`VWORLD_DOMAIN`**. `/api/parcel-at` = **`VWORLD_API_KEY`** + `VWORLD_DOMAIN`.',
    '- WMS 요청은 주소의 `DOMAIN=` 칸에 `VWORLD_DOMAIN` 값(비었으면 운영 주소)을 붙인다(api/_lib/wmsGuard.ts 104줄 `DOMAIN: domain`). 운영 응답 헤더 `x-propedia-domain-source: env` → Vercel에 `VWORLD_DOMAIN`이 설정돼 있다.',
    '- **Referer 머리글은 붙이지 않는다**(api/_lib/wmsRelay.ts 93줄 `deps.fetch(url, { signal })`). 브이월드가 Referer를 요구한다면 고칠 곳은 그 줄 — `headers: { Referer: <같은 domain 값> }`를 더한다(이번에는 고치지 않음).',
    '- 운영 시험 1회(그림 1장, 재시도 3번): 브이월드 응답 200 · application/xml · hint `incorrect_key`(키와 domain 조합을 브이월드가 받아들이지 않음). 운영 WMS가 쓰는 키가 영현이 서비스 URL을 등록한 키와 다르면 이렇게 된다 — 2번 비교로 확인.',
    '',
    '## P63-2 §0-2 지금 상태 — **영현이 닫으면 되는 상태**',
    '',
    '- 2026-11-29 `npm run basemap:check -- ' + LEGACY_PROD_ORIGIN + '`: index·타일 주소 틀·`/api/map-config`(키 있음)·타일 z12 이미지·3D 조건·**WMS 3종 200 image/png**·거절 시험 3/3·**필지 조회 status=ok(재시도 1번)** 모두 통과 → K1 0건(P63-1 2026-11-28 13:18 UTC에 이어 두 번째 확인).',
    '- H-07을 닫는 칸(`release-gates.yaml` H-07 `status`·`confirmed_on`·`confirmed_by`)은 **영현 확인 칸**이다. 검사 결과로 저절로 바뀌는 관문이 아니므로 Claude는 닫지 않는다(키에 무엇을 등록했는지·일일 한도는 영현만 볼 수 있음).',
    '- 닫을 때 적을 것: `status: confirmed` · `confirmed_on: <날짜>` · `confirmed_by: "영현"` · `note: "운영 주소 등록 확인, basemap:check WMS 3/3·필지 통과(2026-11-29)"`.',
    '- 함께 볼 것: 키 종류(개발키·운영키)와 만료일 — [VWORLD_KEY.md](../VWORLD_KEY.md)(공식 공개 안내에서 확인하지 못해 "판단 불가", 인증키 관리 화면에서 영현이 확인).',
    '',
    '## P63-2b §6 운영 키 정보(영현 캡처로 확인, 2026-11-29)',
    '',
    '| 항목 | 값 |',
    '|---|---|',
    '| 키 종류 | **개발키** |',
    '| 발급일 | 2026-11-17 |',
    '| 만료일 | **2027-05-17** |',
    '| 연장 신청 | 0/3 |',
    '| 일일 제한 | 무제한 표시 |',
    '| 서비스 URL | `' + LEGACY_PROD_ORIGIN + '` |',
    '',
    '- 만료 30일 전(2027-04-17)에 연장하거나 운영키로 바꾼다 — [POST_RELEASE_CHECK.md](../POST_RELEASE_CHECK.md) "브이월드 키 만료" 줄.',
    '- 개발키로 공개 서비스를 운영해도 되는지·운영키 신청 조건은 공식 안내에서 찾지 못했다([VWORLD_KEY.md](../VWORLD_KEY.md)). 운영키 신청 여부는 영현 선택(공개를 막지 않음).',
    '',
  ].join('\n');
}

function sheetMisc(): string {
  return [
    '# H-12 · H-53 · H-52 관문 확인표',
    '',
    `> ${AUTO_LINE}`,
    '',
    '## H-12 저장소·배포 연결',
    '',
    `**풀면 달라지는 것**: ${UNLOCK_LINE['H-12']}`,
    '',
    '- 무엇: GitHub 저장소와 Vercel 프로젝트를 연결하고 루트 vercel.json(헤더·rewrite)을 반영할지 정하는 관문.',
    '- **GATES.md H-12 절(P63-1에서 갱신)**: 원래 목적·지금 사실(저장소 PRIVATE·기본 브랜치 main, `origin` `main` push → Vercel `' + LEGACY_VERCEL_PROJECT + '` 운영, 루트 vercel.json)·영현 확인 칸 4개가 있다. 관문은 열림.',
    '- 영현이 할 일: Vercel 프로젝트가 저장소 `origin`의 `main`에 연결돼 있고 vercel.json이 지금 것으로 괜찮은지 확인 → `data-src/release-gates.yaml` H-12 `status: confirmed`·`confirmed_on`·`confirmed_by: "영현"`(Claude에게 "H-12 확인"이라고 알려도 됨).',
    '- **P63-2 §4-5 판단 자료**: [VERCEL_PROJECTS.md](../VERCEL_PROJECTS.md) — 이 저장소에 연결된 Vercel 프로젝트 4개(표·주소·마지막 배포), `map-origin` 늘 실패, 정리 선택지 ① 그대로 ② 연결 끊기 ③ 삭제와 영향. Claude는 바꾸지 않는다.',
    '',
    '## H-53 규제 정보 원문 대조',
    '',
    `**풀면 달라지는 것**: ${UNLOCK_LINE['H-53']}`,
    '',
    '- 무엇: 화면의 규제 3건(조정대상지역·투기과열지구·서울 아파트 토지거래허가구역)의 범위·대상·기간·의무가 원문(국토교통부 보도자료·관보·서울시 공고)과 같은지 보는 관문. 지금 출처는 언론 보도 4건.',
    '- 영현이 할 일: `data-src/regulations.yaml` 3건을 원문과 대조(GATES.md H-53 체크 4줄) — 2026년 12월 정부 결정이 나오면 `validUntil`·`pending`도 갱신.',
    '- 끝나면: regulations.yaml 각 항목 `verified: true`·`verifiedOn`·`verifiedBy: "영현"` → `npm run build:regulations` · release-gates.yaml H-53 `status: confirmed`.',
    '',
    '## H-52 쉬운 설명 원고 검토',
    '',
    `**풀면 달라지는 것**: ${UNLOCK_LINE['H-52']}`,
    '',
    '- 무엇: 용어 사전 58개 항목과 고시 "쉽게 말하면" 원고(종류 6줄·건별 10건)의 정의·말투·출처를 사람이 읽고 맞는지 보는 관문.',
    '- 영현이 할 일: `npm run review:glossary` → docs/review/GLOSSARY_REVIEW.md를 읽고, 고칠 문장은 `src/config/glossaryTerms.ts`·`glossaryDetails.ts`·`src/config/gosiExplain.ts`·`data-src/manual/gosi-plain.yaml`.',
    '- 끝나면: 다 본 항목 `review: \'reviewed\'`(gosi-plain은 `review_status: reviewed`·`reviewed_by`·`reviewed_on`) · release-gates.yaml H-52 `status: confirmed`.',
    '',
  ].join('\n');
}

export function gateSheets(root = process.cwd()): Record<string, string> {
  return {
    'README.md': [
      '# 관문 확인표',
      '',
      `> ${AUTO_LINE}`,
      '',
      '| 관문 | 확인표 | 풀면 달라지는 것 |',
      '|---|---|---|',
      ...(
        [
          ['H-57', 'H-57.md'],
          ['H-60', 'H-60.md'],
          ['H-61', 'H-61.md'],
          ['H-59', 'H-59.md'],
          ['H-07', 'H-07.md'],
          ['H-12', 'H-12-H-53-H-52.md'],
          ['H-53', 'H-12-H-53-H-52.md'],
          ['H-52', 'H-12-H-53-H-52.md'],
        ] as const
      ).map(([id, f]) => `| ${id} | [${f}](${f}) | ${cell(UNLOCK_LINE[id]!)} |`),
      '',
    ].join('\n'),
    'H-57.md': sheetH57(root),
    'H-60.md': sheetH60(root),
    'H-61.md': sheetH61(root),
    'H-59.md': sheetH59(root),
    'H-07.md': sheetH07(),
    'H-12-H-53-H-52.md': sheetMisc(),
  };
}

function main(): void {
  const root = process.cwd();
  const dir = path.join(root, ...GATE_SHEET_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const files = gateSheets(root);
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  console.log(`list:gate-sheets: ${Object.keys(files).length}개 → ${path.relative(root, dir)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
