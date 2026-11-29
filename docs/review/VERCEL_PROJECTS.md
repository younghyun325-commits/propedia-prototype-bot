# 이 저장소에 연결된 Vercel 프로젝트(P63-2 §4-5, H-12 판단 자료)

조사 2026-11-29. Vercel CLI가 없고 Vercel에 로그인하지 않아, **GitHub 커밋 상태 기록**(Vercel이 커밋마다 남기는 `Vercel – <프로젝트>` 상태, `gh api repos/…/commits/<커밋>/statuses`)과
공개 주소에 대한 읽기 요청(`curl`)으로 알 수 있는 데까지 적었다. **아무것도 바꾸지 않았다.**

지시는 "프로젝트 3개"였지만 상태 기록에는 **4개**가 있다.

| 프로젝트 | 쓰임(추정 근거) | 배포되는 브랜치 | 마지막 배포(c20a05a, 2026-11-28 16:4x UTC) | 기본 주소 `<이름>.vercel.app` |
|---|---|---|---|---|
| `propedia-prototype-mcp` | **운영**(CLAUDE.md 6-1 P42h D88). 운영 주소 | `main` → 운영, 그 밖 브랜치(`v3-mcp`)는 미리보기 | 성공(두 번 — main·v3-mcp) | 200, `x-propedia-build: c20a05a`, `X-Robots-Tag: noindex, nofollow`, 함수 icn1 |
| `propedia-prototype-front` | 저장소 이름과 같은 첫 프로젝트로 보임. **같은 앱이 공개 주소로 열려 있음** | 같은 커밋이 배포됨(main) | 성공 | 200, `x-propedia-build: c20a05a`, noindex. `/api/map-config`가 **운영과 다른 브이월드 키**를 주고 `vworld_domain_matches_origin: false`(이 주소가 그 키의 도메인 값과 다름 — 키 값은 적지 않음) |
| `younghyun325-commits-propedia-prototype-front` | 계정 이름이 붙은 자동 이름 — 저장소를 한 번 더 가져올 때 생긴 것으로 보임 | 같은 커밋들 | 성공 | 404(기본 주소가 다르거나 도메인이 없음 — 확인 못 함) |
| `map-origin` | 이름으로는 원본 지도(vendor/map-origin, P13 비교용 사본)를 배포하려던 프로젝트로 보임 | 같은 커밋들 | **실패**(조사한 커밋 8c9e374 · 0fcfb89 · 0cf5970 · 11a3b43 · c20a05a 모두 실패) | 404 |

`map-origin` 실패 까닭: 상태 글은 "Deployment has failed — run this Vercel CLI command: npx vercel inspect dpl_… --logs"뿐이고, 빌드 로그는 Vercel 로그인이 있어야 보여 **확인하지 못했다**.
추정(확인 아님): 이 저장소 루트는 이 앱(Vite)이고 원본 지도 앱이 아니라, 원본 지도용 설정(루트 디렉터리·빌드 명령)이 맞지 않을 가능성. 영현이 Vercel → `map-origin` → Deployments → 실패한 배포 → Build Logs에서 볼 수 있다.

## 정리 선택지(영현 결정 — Claude는 바꾸지 않음)

| 선택 | 하는 일(영현이 Vercel에서) | 영향 |
|---|---|---|
| ① 그대로 | 아무것도 안 함 | push마다 4개 프로젝트가 빌드된다(빌드 시간·실패 알림 계속). `propedia-prototype-front.vercel.app`에 같은 앱이 **다른 키로** 계속 공개 — 공개 뒤 운영 주소가 둘처럼 보이고, 그 키의 사용량·도메인 문제가 따로 생길 수 있음 |
| ② `map-origin`(과 쓰지 않는 프로젝트) 저장소 연결 끊기 | 프로젝트 → Settings → Git → Disconnect | 그 프로젝트는 더 빌드되지 않고 남은 배포·설정은 그대로(나중에 다시 연결 가능). 운영(`propedia-prototype-mcp`)에는 영향 없음 |
| ③ 삭제 | 프로젝트 → Settings → Delete Project | 되돌릴 수 없음. 그 프로젝트의 배포·환경 변수·주소가 사라짐. 운영에는 영향 없음. `propedia-prototype-front`를 지우면 그 공개 주소도 사라짐 |

판단에 도움이 되는 사실: 운영은 `propedia-prototype-mcp` 하나이고(mcp:check-remote·basemap:check 모두 이 주소), 저장소 PRIVATE·기본 브랜치 `main`. `propedia-prototype-front` 주소는 공개 문서·링크 어디에도 쓰지 않는다(소스의 기준 주소는 `getPublicOrigin` 하나 — P42f).

관문 연결: [gates/H-12-H-53-H-52.md](gates/H-12-H-53-H-52.md) · [GATES.md H-12](GATES.md).
