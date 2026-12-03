/**
 * DS5-5 A(D504) 새 상세 맨 아래 "이 단지를 내 AI에게 물어보기" — 내 AI(MCP를 연결한 AI 앱)에 붙여 넣을 짧은 글.
 * **넘기는 값은 단지 이름과 단지 id뿐**(MCP get_complex가 받는 정식 id — 주소 url_id와 1:1, 둘 다 공개 단지 번호).
 * 내 조건·돈 값(예산·소득·대출)·목적은 넣지 않는다(원칙 1 — 시험으로 고정). 판단은 사용자의 AI가 한다(D139).
 * 이 글은 화면 문구가 아니라 AI에게 보내는 요청이라 copy 파일 밖에 둔다(화면에 보이는 문구는 plainDetail.ai).
 * 정식 id는 상세가 이미 아는 값을 받는다(주소 id 바꾸기 모듈을 가져오면 공용 조각이 생겨 첫 화면 미리 받기 목록이 늘어서 — D507).
 */
export interface AskAiInput {
  name: string;
  /** 정식 단지 id(cx_id, 예: kapt:A13583507) */
  cxId: string;
  /** MCP 연결 주소(lib/mcpUrl — 사이트 주소 + /api/mcp) */
  mcp: string;
}

export function askAiLinkText({ name, cxId, mcp }: AskAiInput): string {
  return [
    `강남구 단지 "${name}"(단지 id ${cxId})를 알려 줘.`,
    `프로페디아 연결(MCP ${mcp})이 있으면 get_complex 도구에 id "${cxId}"를 넣어 사실을 받아서 설명해 줘.`,
    '판단은 네가 하고, 모르는 값은 모른다고 말해 줘.',
  ].join('\n');
}
