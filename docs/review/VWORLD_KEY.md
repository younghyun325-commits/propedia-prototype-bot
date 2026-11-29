# 브이월드 개발키·운영키(P63-2 §4-4)

**결론: 판단 불가.** 공식 공개 페이지에서는 "개발키로 공개 서비스를 운영해도 되는지", 운영키 신청 조건·심사 기간을 찾지 못했다.
그래서 "운영키 신청"을 할 일로 올리지 않았다. 대신 영현이 인증키 관리 화면에서 **지금 키의 종류(개발키·운영키)와 만료일**을 확인한다([gates/H-07.md](gates/H-07.md) 마지막 절).

## P63-2b 지금 운영 키(영현 캡처로 확인, 2026-11-29)

개발키 · 발급 2026-11-17 · **만료 2027-05-17** · 연장 신청 0/3 · 일일 제한 무제한 표시 · 서비스 URL `https://propedia-prototype-mcp.vercel.app`.
만료 30일 전(2027-04-17)에 연장 또는 운영키 전환([POST_RELEASE_CHECK.md](POST_RELEASE_CHECK.md) "브이월드 키 만료"). 운영키 신청 여부는 영현 선택(공개를 막지 않음, [YOUNGHYUN_TODO.md](YOUNGHYUN_TODO.md)).
아래 "판단 불가"(개발키로 공개 운영해도 되는지)는 그대로다.

## 확인한 공식 페이지(2026-11-29)

| 주소 | 찾은 것 |
|---|---|
| https://www.vworld.kr/dev/v4apiRefer.do (오픈API 목록) | 키 종류·유효기간·연장·심사 문장 없음. 이용약관은 `javascript:urlFnc.goAgree()`(주소 없는 스크립트 링크)라 열지 못함 |
| https://www.vworld.kr/dev/v4dv_dhapiguide_s001.do (3D 데스크톱 API 안내) | 인증키를 넣는 방법만. 키 종류 없음 |
| https://www.vworld.kr/dev/v4dv_2ddataguide2_s002.do?svcIde=adsido (2D 데이터 API 안내) | "인증키 발급 시 입력한 URL"을 domain에 넣는다는 설명만 |
| https://www.vworld.kr/dev/v4dv_baseguide_s001.do · v4dv_wmsguide_s001.do · v4dv_wmtsguide_s001.do | "인증받은 키값과 함께 요청" 설명, 등록되지 않은 키·URL 불일치 오류. 키 종류 없음 |
| https://www.vworld.kr/dev/v4dv_apikeyguide_s001.do (짐작한 주소) | 404 |

검색에서는 개인 블로그·GitHub 글(개발키 유효기간·최대 연장 횟수, 운영키는 심사 등)이 나왔지만 **공식 페이지가 아니라 쓰지 않았다**(지시: 공식 페이지만).

## 영현이 볼 곳

- 브이월드 로그인 → 오픈API → 인증키 관리: 키마다 종류·사용 기간·서비스 URL·사용량이 보인다(로그인 화면이라 Claude는 볼 수 없음).
- 키가 개발키이고 만료일이 정해져 있으면, 공개 뒤 만료되는 날 배경 지도·WMS·필지 조회가 한꺼번에 멈춘다 — 만료일을 [POST_RELEASE_CHECK.md](POST_RELEASE_CHECK.md) 1주 점검에 함께 적어 두면 좋다.
- 정책 문의: 브이월드 고객센터(오픈API 안내 페이지의 연락처).
