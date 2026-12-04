/**
 * DS10 S6(D534) 작은 `원문 ↗` 링크 하나 — 공식 기관 도메인(.go.kr)일 때만 그린다(아니면 아무것도 없음). 새 창, opener·referrer 없음.
 */
import { plainZoning as Z } from '../../../copy/plainZoning';
import { isOfficialUrl } from '../../../domain/officialUrl';

export default function OfficialLink({ url, testId, label, text = Z.redev.official }: { url: string | null | undefined; testId?: string; label?: string; text?: string }) {
  if (!isOfficialUrl(url)) return null;
  return (
    // DS10 S11(D540) 기본 "원문"은 눈에 ↗ 그림만(마우스 올리면 "원문"), 이름은 aria-label — 조감도·배치도처럼 다른 이름은 글 그대로
    <a className="v2d-official" href={url!} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-official="1" data-testid={testId} aria-label={label ? `${label} ${text}` : text === Z.redev.official ? text : undefined} title={text}>
      {text === Z.redev.official ? null : `${text} `}
      <span aria-hidden="true">↗</span>
    </a>
  );
}
