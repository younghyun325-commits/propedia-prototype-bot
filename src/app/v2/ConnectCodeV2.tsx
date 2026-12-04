/**
 * DS10 S12-4(D573) `/import` 바로 연결 탭의 6자리 연결 코드(옛 ConnectCodeTab — 같은 lib/connectClient·같은 서버 /api/connect*).
 * 화면을 열 때는 아무 요청도 하지 않는다 — [코드 받기]를 누를 때 켜졌는지 묻고(꺼져 있으면 한 줄), 켜져 있으면 코드를 받아 3초마다 기다린다.
 * 받은 조건은 붙여 넣기와 같은 길(lib/intakeStore importIntoProfile — 확인 전 값, 사람이 고른 값은 덮지 않음). 코드·비밀값은 화면 상태에만.
 */
import { useEffect, useRef, useState } from 'react';
import { plainTools as T } from '../../copy/plainTools';
import { CONNECT_POLL_MS, CONNECT_QUIET_RETRIES, fetchConnectStatus, issueConnectCode, remainText, spacedCode, takeConnect, takeToLink, type IssuedCode } from '../../lib/connectClient';
import { importIntoProfile } from '../../lib/intakeStore';
import Button from '../../ui/Button';

type State = { k: 'idle' } | { k: 'busy' } | { k: 'off' } | { k: 'fail' } | { k: 'wait'; c: IssuedCode } | { k: 'expired' } | { k: 'done'; n: number };

export default function ConnectCodeV2({ onReceived }: { onReceived: () => void }) {
  const [st, setSt] = useState<State>({ k: 'idle' });
  const [now, setNow] = useState(() => Date.now());
  const quiet = useRef(0);
  // 부모가 그릴 때마다 새 함수를 줘도 기다리기 타이머가 다시 시작되지 않게(1초마다 남은 시간을 그림)
  const done = useRef(onReceived);
  useEffect(() => {
    done.current = onReceived;
  }, [onReceived]);
  const start = async () => {
    setSt({ k: 'busy' });
    if (!(await fetchConnectStatus())) return setSt({ k: 'off' });
    try {
      quiet.current = 0;
      setSt({ k: 'wait', c: await issueConnectCode() });
    } catch {
      setSt({ k: 'fail' });
    }
  };
  const code = st.k === 'wait' ? st.c : null;
  useEffect(() => {
    if (!code) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => {
      if (Date.parse(code.expiresAt) <= Date.now()) return setSt({ k: 'expired' });
      takeConnect(code.code, code.secret)
        .then((t) => {
          if (t.status === 'gone') return setSt({ k: 'expired' });
          if (t.status !== 'ready') return;
          const link = takeToLink(t);
          if (!link) return setSt({ k: 'fail' });
          const keys = importIntoProfile({ ok: true, link, from: 'link' });
          setSt({ k: 'done', n: keys.length });
          if (keys.length) done.current();
        })
        .catch(() => {
          quiet.current += 1;
          if (quiet.current > CONNECT_QUIET_RETRIES) setSt({ k: 'fail' });
        });
    }, CONNECT_POLL_MS);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [code]);
  return (
    <div className="v2-imp__code" data-testid="import-connect-code" data-state={st.k}>
      <h3 className="v2-imp__code-title" data-copy="card-line">
        {T.connect.title}
      </h3>
      {st.k === 'wait' ? (
        <>
          <p className="v2-imp__code-num" data-role="name" data-testid="import-connect-code-num">
            {spacedCode(st.c.code)}
          </p>
          <p data-copy="card-line">{T.connect.tell}</p>
          <p data-copy="meta" role="status">
            {T.connect.waiting} · {T.connect.remain(remainText(Date.parse(st.c.expiresAt) - now))}
          </p>
        </>
      ) : st.k === 'done' ? (
        <p data-copy="card-line" role="status" data-testid="import-connect-code-done">
          {T.connect.applied(st.n)}
        </p>
      ) : (
        <>
          {(st.k === 'fail' || st.k === 'expired') && (
            <p className="v2-error" role="alert" data-copy="card-line">
              {st.k === 'fail' ? T.connect.failed : T.connect.expired}
            </p>
          )}
          <Button variant="glass" size="sm" onClick={() => void start()} disabled={st.k === 'busy'} data-testid="import-connect-code-issue">
            {st.k === 'busy' ? T.connect.issuing : st.k === 'expired' || st.k === 'fail' ? T.connect.again : T.connect.issue}
          </Button>
          {/* DS11 T2(D580) 꺼져 있으면 단추(칸)는 그대로 두고 그 아래 한 줄 — MCP send_conditions 꺼짐 문장과 같은 뜻 */}
          {st.k === 'off' && (
            <p data-copy="card-line" role="status" data-testid="import-connect-code-off">
              {T.connect.off}
            </p>
          )}
        </>
      )}
    </div>
  );
}
