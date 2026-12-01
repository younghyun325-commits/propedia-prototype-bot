/**
 * A07 상세 표본 4곳(url_id — 화면 검사·테스트 공용, scripts/review/screens.ts COMPLEX_SAMPLES와 같음):
 * ① 은마(대단지·오래됨·추정 있음·토지거래허가) ② 강남자곡힐스테이트(N2c에서 남는 단지) ③ 골든카운티(N1c·N2c 가격 자료 없는 묶음 unknown_only)
 * ④ 강남역 우정에쉐르(오피스텔 — N3c 등급 상한 B)
 */
export const SAMPLE = {
  eunma: 'kapt-A13583507',
  jagok: 'kapt-A10027985',
  unknown: 'aptseq-11680-4795',
  officetel: 'OF-1168010100-69ae6031',
} as const;
export const SAMPLE_IDS = Object.values(SAMPLE);
