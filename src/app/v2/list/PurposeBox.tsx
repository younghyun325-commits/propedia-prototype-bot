/**
 * DS10 S9(D537) 상세 "나에게 중요한 것" 상자(아래쪽 덩어리 안 — 상세 첫 그림에 들지 않음).
 * 한 줄 요약(P54 틀, 목적이 있을 때만) → 이 단지에 해당하는 규칙을 목적 순서로 3개(이름 · `내 조건에서는 →` 문장 · 확인 전 · `원문 ↗`) →
 * `기타 규칙 n개` → "더 알려 주기"(목적별 선택 질문, 이 기기에만 — 답은 문장만 고름, 판정·목록은 그대로).
 * 자료: 목적별 규칙(persona-rules.json)·동 단위 고시(gosi.json) — 같은 출처 정적 파일, 상자를 그릴 때 한 번.
 */
import { useEffect, useId, useMemo, useState } from 'react';
import { plainZoning as Z } from '../../../copy/plainZoning';
import type { MasterRow } from '../../../data/complexMaster';
import type { PersonaRulesFile } from '../../../data/personaRules';
import type { GosiFile } from '../../../data/gosi';
import { dongNoticesOf } from '../../../domain/dongNotices';
import { OPEN_RULES, secondRuleOf } from '../../../domain/purposeView';
import { summarySecond } from '../../../lib/purposeViewCopy';
import { answerFactsOf, questionsOf, type ChoiceQuestion } from '../../../domain/purposeAnswers';
import type { ListupColor } from '../../../engine/listup/color';
import type { UseKind } from '../../../engine/opportunity';
import { useAnalysisStore } from '../../../store/analysis';
import Chip from '../../../ui/Chip';
import StatusBadge from '../../../ui/StatusBadge';
import { BoxFrame } from './InfoBoxView';
import OfficialLink from './OfficialLink';
import { purposeDetailView } from './purposeDetail';

export const PERSONA_URL = '/data/persona-rules.json';
export const GOSI_URL = '/data/gangnam/gosi.json';

let filesP: Promise<{ persona: PersonaRulesFile | null; gosi: GosiFile | null }> | null = null;
const getJson = <T,>(u: string) =>
  fetch(u)
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);
function loadFiles() {
  filesP ??= Promise.all([getJson<PersonaRulesFile>(PERSONA_URL), getJson<GosiFile>(GOSI_URL)]).then(([persona, gosi]) => ({ persona, gosi }));
  return filesP;
}
/** 시험용 */
export function resetPurposeFiles(): void {
  filesP = null;
}

/** 규칙 한 줄(이름 · 확인 전 · 원문 ↗) + `내 조건에서는 →`을 누르면 그 목적 문장(열린 더보기 — 첫 화면은 결과만) */
function RuleRow({ id, name, verified, url, myCase }: { id: string; name: string; verified: boolean; url: string | undefined; myCase: string | null }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <li className="v2d-fact v2d-mine__rule" data-copy="fact-line" data-rule={id}>
      <strong className="v2d-fact__value">{name}</strong>
      {!verified && (
        <span className="v2d-mine__badge">
          <StatusBadge kind="unknown">{Z.mine.unverified}</StatusBadge>
        </span>
      )}
      <OfficialLink url={url} testId="v2d-mine-official" label={name} />
      {myCase && (
        <>
          <button type="button" className="v2d-linkbtn v2d-mine__casebtn" aria-expanded={open} aria-controls={bodyId} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid="v2d-mine-case">
            {open ? Z.mine.close : Z.mine.myCase}
          </button>
          <div id={bodyId} data-more="body" hidden={!open}>
            {open && <p className="v2d-mine__case">{myCase}</p>}
          </div>
        </>
      )}
    </li>
  );
}

export default function PurposeBox({ row, color, priceFail, use, desktop }: { row: MasterRow | undefined; color: ListupColor; priceFail: boolean; use: UseKind; desktop: boolean }) {
  const purpose = useAnalysisStore((s) => s.purpose);
  const answersAll = useAnalysisStore((s) => s.purposeAnswers);
  const setAnswer = useAnalysisStore((s) => s.setPurposeAnswer);
  const [files, setFiles] = useState<{ persona: PersonaRulesFile | null; gosi: GosiFile | null } | null>(null);
  const [more, setMore] = useState(false);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadFiles().then((f) => alive && setFiles(f));
    return () => {
      alive = false;
    };
  }, []);
  const answers = purpose !== 'unset' ? answerFactsOf(answersAll[purpose]) : undefined;
  const view = useMemo(
    () => purposeDetailView({ purpose, row, color, priceFail, file: files?.persona ?? null, dongNotices: dongNoticesOf(files?.gosi, row?.bjd_code), use, answers }),
    [purpose, row, color, priceFail, files, use, answers],
  );
  if (!files) return null;
  const shown = more ? view.items : view.items.slice(0, OPEN_RULES);
  // P56 D191 2문장째 규칙(틀 1·7) — 새 화면 쉬운 이름으로 다시 씀
  const second = view.summary?.second ? secondRuleOf(view.items) : null;
  // 더 알려 주기: 고르는 질문 최대 3개 + DS10 S12(D552) 연·월 질문(지금 집 산 때 — 이 기기에만, 미래 달은 못 고름)
  const all = questionsOf(purpose);
  const questions = all.filter((q): q is ChoiceQuestion => q.kind === 'choice').slice(0, 3);
  const months = all.filter((q) => q.kind === 'month');
  const now = new Date();
  const maxYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return (
    <BoxFrame title={Z.box.mine} source={Z.mine.source} desktop={desktop} straight={false} testId="v2d-box-mine">
      {purpose === 'unset' ? (
        // DS10 S11(D540) 목적을 정하지 않았을 때 안내 문장은 읽기 프로그램에만(눈에는 옛 순서의 규칙 목록 — 목적은 목록 위 "내 목적 ✎")
        <p className="v2d-box__foot pb-sr" data-copy="meta" data-testid="v2d-mine-unset">
          {Z.mine.unset}
        </p>
      ) : (
        view.summary && (
          <p className="v2d-mine__sum" data-testid="v2d-mine-summary" data-template={view.summary.id}>
            {view.summary.text}
            {second ? ` ${summarySecond(Z.mine.names[second.id] ?? second.name)}` : ''}
          </p>
        )
      )}
      {purpose !== 'unset' && view.summary?.unverified && (
        <span className="v2d-mine__badge" data-testid="v2d-mine-summary-unverified">
          <StatusBadge kind="unknown">{Z.mine.unverified}</StatusBadge>
        </span>
      )}
      <ul className="v2d-facts" data-testid="v2d-mine-rules">
        {shown.map((it) => (
          <RuleRow key={it.id} id={it.id} name={Z.mine.names[it.id] ?? it.name} verified={it.verified} url={it.sources[0]?.url} myCase={it.myCase} />
        ))}
      </ul>
      {view.items.length > OPEN_RULES && (
        <button type="button" className="v2d-linkbtn" aria-expanded={more} data-copy-role="disclosure" onClick={() => setMore((v) => !v)} data-testid="v2d-mine-more">
          {more ? Z.close : Z.mine.others(view.items.length - OPEN_RULES)}
          <span aria-hidden="true">{more ? ' ⌃' : ' ⌄'}</span>
        </button>
      )}
      {purpose !== 'unset' && questions.length > 0 && (
        <div className="v2d-mine__ask">
          <button type="button" className="v2d-linkbtn" aria-expanded={ask} data-copy-role="disclosure" onClick={() => setAsk((v) => !v)} data-testid="v2d-mine-ask">
            {Z.mine.ask}
            <span aria-hidden="true">{ask ? ' ⌃' : ' ⌄'}</span>
          </button>
          {ask && (
            <div data-testid="v2d-mine-questions">
              {questions.map((q) => {
                const cur = answersAll[purpose][q.key];
                return (
                  <div key={q.key} className="v2d-mine__q" role="group" aria-label={q.text}>
                    <span className="v2d-mine__qt" data-copy="meta">
                      {q.text}
                    </span>
                    {q.options.map((o) => (
                      <span key={o.value} data-testid={`v2d-mine-a-${q.key}-${o.value}`}>
                        <Chip selected={cur === o.value} onToggle={() => setAnswer(purpose, q.key, cur === o.value ? null : o.value)}>
                          {o.label}
                        </Chip>
                      </span>
                    ))}
                  </div>
                );
              })}
              {months.map((q) => {
                const cur = answersAll[purpose][q.key];
                const ym = cur && typeof cur === 'object' ? `${cur.year}-${String(cur.month).padStart(2, '0')}` : '';
                return (
                  <div key={q.key} className="v2d-mine__q" role="group" aria-label={q.text} data-testid={`v2d-mine-month-${q.key}`}>
                    <span className="v2d-mine__qt" data-copy="meta">
                      {q.text}
                    </span>
                    <input
                      type="month"
                      className="v2d-mine__month"
                      value={ym}
                      max={maxYm}
                      aria-label={q.text}
                      onChange={(e) => {
                        const m = /^(\d{4})-(\d{2})$/.exec(e.target.value);
                        setAnswer(purpose, q.key, m ? { year: Number(m[1]), month: Number(m[2]) } : null);
                      }}
                      data-testid={`v2d-mine-ym-${q.key}`}
                    />
                    <span data-testid={`v2d-mine-a-${q.key}-unknown`}>
                      <Chip selected={cur === 'unknown'} onToggle={() => setAnswer(purpose, q.key, cur === 'unknown' ? null : 'unknown')}>
                        {Z.mine.unknownAnswer}
                      </Chip>
                    </span>
                  </div>
                );
              })}
              <p className="v2d-box__foot" data-copy="meta">
                {Z.mine.askNote}
              </p>
            </div>
          )}
        </div>
      )}
    </BoxFrame>
  );
}
