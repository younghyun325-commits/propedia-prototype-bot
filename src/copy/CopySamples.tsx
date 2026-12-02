/**
 * DS2-2 글 검사 예시 화면 — 지금은 ui.v2가 켜진 화면이 없어 copy:plain·copy:budget이 이 예시로 동작한다(/dev/ui에도 보임).
 * CopyPassSample: 한도 안(검사 통과). CopyViolationSample: 한도 위반 예시(ignore면 data-copy-ignore로 검사 제외 — /dev/ui에서는 늘 제외).
 */
import Button from '../ui/Button';
import ComplexCard from '../ui/ComplexCard';
import MoreRow from '../ui/MoreRow';
import { plain } from './plain';

const S = plain.devSample;

export function CopyPassSample() {
  return (
    <div data-ui="v2" data-copy-screen="dev-sample" data-testid="copy-sample-pass" style={{ padding: 16 }}>
      <h1 style={{ margin: 0, fontSize: 'var(--pb-fs-title)', lineHeight: 'var(--pb-lh-title)' }}>{S.title}</h1>
      <p data-copy="desc" style={{ color: 'var(--pb-sub)' }}>
        {S.desc}
      </p>
      <ComplexCard price={S.cardPrice} name={S.cardName} match={{ kind: 'ok', label: S.cardMatch }} />
      <MoreRow status="ok" title={S.more.title} bullets={[...S.more.bullets]} defaultOpen />
      <div style={{ marginTop: 16 }}>
        <Button full>{plain.common.next}</Button>
      </div>
    </div>
  );
}

/** 글 양 위반: 제목 21자 이상·설명 2개·카드 줄 숫자 둘·긴 버튼·더보기 4줄(금지어·전문 용어 위반 예시는 소스에 두지 않고 tests/copy가 만든다) */
export function CopyViolationSample({ ignore = true }: { ignore?: boolean }) {
  return (
    <div data-ui="v2" {...(ignore ? { 'data-copy-ignore': '' } : {})} data-testid="copy-sample-violation" style={{ padding: 16 }}>
      <h1>이 제목은 스무 글자를 훌쩍 넘겨서 너무너무 길어요</h1>
      <p data-copy="desc">첫 설명이에요</p>
      <p data-copy="desc">둘째 설명이에요</p>
      <p data-copy="card-line">매매 17억 · 전세 9억</p>
      <MoreRow status="unknown" title="더보기" bullets={['하나', '둘', '셋', '넷']} defaultOpen />
      <Button>이 버튼 글은 열 글자를 넘어요</Button>
    </div>
  );
}
