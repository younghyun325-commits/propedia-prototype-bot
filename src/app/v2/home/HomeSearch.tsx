/**
 * DS13 H3 '봐둔 곳이 있어요' 검색창(둥근 유리 상자 · 왼쪽 돋보기 · 오른쪽 마이크).
 * 단지 목록은 처음 포커스할 때 늦게 받는다(homeSearchData — `/` 첫 묶음·홈 묶음 밖, D608). 후보 최대 8개: 이름(일반체) · 동 · 아파트/오피스텔.
 * 후보를 고르거나 Enter → 그 단지를 확인 담기에 넣고 기존 확인 요청 화면(`/check/new?step=1`, DS7)으로(새 연결 화면을 만들지 않음 — D611).
 * 결과 없음: 안내 한 줄 + [조건으로 찾아볼게요](토글을 '아직 못 정했어요'로). 검색어는 저장·전송하지 않는다.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { plainHome } from '../../../copy/plainHome';
import { hasVoice, markVoiceNoteSeen, voiceNoteSeen } from './homeRules';
import type { HomeSearchRow } from './searchMatch';
import type * as DataModule from './homeSearchData';

const S = plainHome.search;
type Data = { rows: HomeSearchRow[]; search: typeof DataModule.searchHome; go: typeof DataModule.goContact };

export default function HomeSearch({ onTyping, onToUnknown }: { onTyping: (on: boolean) => void; onToUnknown: () => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'fail'>('idle');
  const [active, setActive] = useState(-1);
  const [listening, setListening] = useState(false);
  const [voice] = useState(hasVoice);
  const [voiceNote, setVoiceNote] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = () => {
    if (data || state === 'loading') return;
    setState('loading');
    import('./homeSearchData')
      .then(async (m) => {
        const rows = await m.loadHomeSearchRows();
        setData({ rows, search: m.searchHome, go: m.goContact });
        setState('idle');
      })
      .catch(() => setState('fail'));
  };
  useEffect(() => () => stopRef.current?.(), []);

  const hits = data && q.trim() ? data.search(q, data.rows) : [];
  const showList = q.trim() !== '' && data !== null;
  const pick = (r: HomeSearchRow | undefined) => r && data?.go(r, navigate);

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && hits.length) {
      setActive((a) => (a + 1) % hits.length);
      e.preventDefault();
    } else if (e.key === 'ArrowUp' && hits.length) {
      setActive((a) => (a <= 0 ? hits.length - 1 : a - 1));
      e.preventDefault();
    } else if (e.key === 'Enter') {
      pick(hits[active >= 0 ? active : 0]);
      e.preventDefault();
    } else if (e.key === 'Escape') {
      setQ('');
      setActive(-1);
    }
  };

  const mic = () => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    load();
    if (!voiceNoteSeen()) {
      setVoiceNote(true);
      markVoiceNoteSeen();
    }
    setListening(true);
    void import('./voice').then((v) => {
      stopRef.current = v.listenOnce(
        (t) => {
          if (t) {
            setQ(t);
            setActive(-1);
            inputRef.current?.focus();
          }
        },
        () => {
          setListening(false);
          stopRef.current = null;
        },
      );
    });
  };

  const typeName = (t: string) => (t === 'officetel' ? S.types.officetel : S.types.apt);
  return (
    <div className="v2h-search" data-testid="home-search">
      <div className="v2h-search__box">
        <svg className="v2h-search__icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M15.5 15.5 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          className="v2h-search__input"
          placeholder={S.placeholder}
          aria-label={S.label}
          role="combobox"
          aria-expanded={showList && hits.length > 0}
          aria-controls="home-search-list"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 && hits[active] ? `home-hit-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          value={q}
          data-testid="home-search-input"
          onFocus={() => {
            load();
            onTyping(true);
          }}
          onBlur={() => onTyping(q.trim() !== '')}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(-1);
            onTyping(true);
          }}
          onKeyDown={onKey}
        />
        {voice && (
          <button type="button" className={`v2h-search__mic${listening ? ' is-on' : ''}`} onClick={mic} aria-label={listening ? S.micOn : S.mic} aria-pressed={listening} data-testid="home-search-mic">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
      {voiceNote && (
        <p className="v2h-search__micnote" data-testid="home-search-micnote">
          {S.micNote}
        </p>
      )}
      {state === 'loading' && q.trim() !== '' && (
        <p className="v2h-search__note" role="status">
          {S.loading}
        </p>
      )}
      {state === 'fail' && (
        <p className="v2h-search__note" role="status" data-testid="home-search-fail">
          {S.fail}
        </p>
      )}
      {showList && hits.length > 0 && (
        <ul id="home-search-list" role="listbox" aria-label={S.results} className="v2h-search__list" data-testid="home-search-list">
          {hits.map((r, i) => (
            <li
              key={r.cx_id}
              id={`home-hit-${i}`}
              role="option"
              aria-selected={i === active}
              className={`v2h-search__hit${i === active ? ' is-on' : ''}`}
              data-testid="home-search-hit"
              data-cx={r.url_id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(r)}
            >
              <span className="v2h-search__name" data-role="name">
                {r.name}
              </span>
              <span className="v2h-search__meta" data-role="name">
                {r.dong_name} · {typeName(r.type)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {showList && hits.length === 0 && (
        <div className="v2h-search__empty" role="status" data-testid="home-search-empty">
          <p>{S.empty}</p>
          <button type="button" className="v2h-search__to" onClick={onToUnknown} data-testid="home-search-to-unknown">
            {S.toUnknown}
          </button>
        </div>
      )}
    </div>
  );
}
