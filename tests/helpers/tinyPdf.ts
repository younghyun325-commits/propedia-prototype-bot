/**
 * P36 테스트 도우미: 시험 중에 아주 작은 PDF(수백 바이트~수 KB)를 만든다(실제 고시 PDF를 저장소에 넣지 않으려고).
 * 표준 글꼴 Helvetica(ASCII만)로 글자 조각을 원하는 자리에 놓는다. 쪽마다 [x, y, 글자] 목록. 빈 쪽(스캔본 흉내)도 된다.
 */
export type TinyText = [x: number, y: number, str: string, size?: number];

export function tinyPdf(pages: readonly (readonly TinyText[])[]): Uint8Array {
  const objs: string[] = [];
  const n = pages.length;
  // 1 카탈로그, 2 쪽 목록, 3 글꼴, 이후 쪽마다 [쪽, 내용]
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((texts, i) => {
    const content = texts
      .map(([x, y, s, size = 12]) => `BT /F1 ${size} Tf ${x} ${y} Td (${s.replace(/([()\\])/g, '\\$1')}) Tj ET`)
      .join('\n');
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}
