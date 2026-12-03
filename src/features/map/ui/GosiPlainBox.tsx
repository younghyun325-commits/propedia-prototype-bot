/**
 * P45 D-2 고시 "쉽게 말하면" 상자(상세 자리만: 근거 창 오른쪽 위·고시 상세 인스펙터·규제 칩 → 인스펙터·사업 카드). 목록 줄에는 넣지 않는다.
 * 줄 순서·문구는 lib/gosiPlainCopy.ts `plainLines` 한 곳. D6·D7·D8(규제 연결, D109)은 ①·② 대신 regulationText 한 줄.
 * 자료(gosi-plain.json)는 상자를 처음 그릴 때 받는다(첫 화면 요청 0). 못 받으면 상자 대신 안내 한 줄.
 * 글자 예산 영역 `gosi-plain`(120자, 문서 이름·숫자·링크 이름 data-role="name" 제외).
 */
import { FileText } from 'lucide-react'
import TermText from '../../../components/TermText'
import { regulationIdForDoc } from '../../../config/regulationLinks'
import { regulationsLoader } from '../../../data/loadRegulations'
import { regulationById } from '../../../data/regulations'
import { todaySeoulIso } from '../../../lib/regulationText'
import {
  GOSI_PLAIN_CAUTION,
  GOSI_PLAIN_DRAFT,
  GOSI_PLAIN_ERROR,
  GOSI_PLAIN_HEAD,
  GOSI_PLAIN_OPEN,
  plainLines,
} from '../../../lib/gosiPlainCopy'
import { docMeta, evidenceItemForDoc, gosiPlainLoader } from '../../../lib/pageImage'
import { useMapStore } from '../state/useMapStore'

export function GosiPlainBox({
  docId,
  relation = null,
  inEvidence = false,
  caution = true,
}: {
  docId: string
  /** ③ 이 단지·필지와의 관계(지금 link_basis 문구 그대로). 없으면 줄 없음 */
  relation?: string | null
  /** 근거 창 안이면 [원문 보기] 단추를 두지 않는다(이미 원문 자리) */
  inEvidence?: boolean
  /** 고정 고지가 이 자리에서 보이지 않으면 상자 아래 한 줄 */
  caution?: boolean
}) {
  const plain = gosiPlainLoader.useData()
  const regId = regulationIdForDoc(docId)
  const regs = regulationsLoader.useData(!!regId)
  const open = useMapStore((s) => s.openEvidence)
  if (plain.status === 'error') {
    return (
      <p role="status" className="text-xs text-ink-muted" data-testid="gosi-plain-error">
        {GOSI_PLAIN_ERROR}
      </p>
    )
  }
  if (plain.status !== 'ready') return null
  const meta = docMeta(plain.data, docId)
  const entry = plain.data.plain.find((p) => p.doc_id === docId) ?? null
  const reg = regId ? regulationById(regs.data, regId) : null
  if (regId && !reg) return null
  if (!regId && !entry && !meta) return null
  const { lines, draft } = plainLines({ docKind: meta?.doc_kind ?? null, entry, reg: reg ? { reg, today: todaySeoulIso() } : null, relation })
  const onOpen = meta ? () => open([evidenceItemForDoc(meta, meta.first_page, GOSI_PLAIN_HEAD)], 0) : null
  return (
    <div className="space-y-1" data-testid="gosi-plain-wrap">
      <section
        className="space-y-1 rounded-xl bg-brand-sky/10 p-2 text-xs"
        aria-label={GOSI_PLAIN_HEAD}
        data-testid="gosi-plain"
        data-text-budget="gosi-plain"
        data-doc={docId}
        data-draft={draft ? '1' : '0'}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="font-semibold" data-role="title">
            {GOSI_PLAIN_HEAD}
          </h3>
          {draft && (
            <span className="rounded-full bg-ink/8 px-1.5 py-px text-ink-muted" data-testid="gosi-plain-draft">
              {GOSI_PLAIN_DRAFT}
            </span>
          )}
        </div>
        <ul className="space-y-0.5 leading-relaxed">
          {lines.map((l) => (
            <li key={`${l.kind}-${l.text}`} data-line={l.kind} className={l.kind === 'more' || l.kind === 'relation' ? 'text-ink-muted' : undefined}>
              <TermText text={l.text} />
              {l.kind === 'more' && !inEvidence && onOpen && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={onOpen}
                    data-role="name"
                    data-testid="gosi-plain-open"
                    className="inline-flex items-center gap-0.5 rounded text-brand-indigo underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand-indigo"
                  >
                    <FileText size={11} aria-hidden="true" />
                    {GOSI_PLAIN_OPEN}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
      {caution && (
        <p className="text-xs text-ink-muted" data-testid="gosi-plain-caution">
          {GOSI_PLAIN_CAUTION}
        </p>
      )}
    </div>
  )
}
