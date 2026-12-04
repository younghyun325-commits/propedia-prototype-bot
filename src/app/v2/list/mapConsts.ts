/** DS10 S12 지도 레이어가 보이기 시작하는 줌(ListMap·mapExtras·레이어 패널 확대 안내가 같이 씀 — 지도 라이브러리 없이 읽게 따로) */
/** DS5-3 생활 점(버스·대형마트·병원·공원) */
export const LIFE_MINZOOM = 15;
/** DS10 S12(D553) 중개사무소 점 · 고시 필지 선 */
export const BROKER_MINZOOM = 15;
export const PARCEL_MINZOOM = 15;
/** DS12-A(D584) 지도 단추 상자 아래 확대·축소 단추(44px, 읽기 이름) */
export const MAP_ZOOM = { group: '지도 확대·축소', in: '지도 확대', out: '지도 축소' } as const;
