/**
 * P18 서울 열린데이터광장 X·Y 좌표 → WGS84. 중개업소(aiBrkpg)·학원(aiNeisAcademy) 응답의 X·Y는
 * UTM-K(GRS80, EPSG:5179) 범위의 값이다(서울 X 94~97만·Y 193~197만). 페이지에 좌표계가 적혀 있지 않아
 * 빌드가 같은 PNU의 GIS 건물 중심점과 거리를 대조해 확인한다(scripts/brokers/build.ts, 중앙값 50m 넘으면 실패).
 */
import proj4 from 'proj4';

export const EPSG_5179 =
  '+proj=tmerc +lat_0=38 +lon_0=127.5 +k=0.9996 +x_0=1000000 +y_0=2000000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';

const conv = proj4(EPSG_5179, 'WGS84');

/** 서울 범위(대략) 밖이거나 숫자가 아니면 null */
export function utmkToWgs84(x: unknown, y: unknown): { lon: number; lat: number } | null {
  const X = typeof x === 'number' ? x : Number(String(x ?? '').trim());
  const Y = typeof y === 'number' ? y : Number(String(y ?? '').trim());
  if (!Number.isFinite(X) || !Number.isFinite(Y) || X === 0 || Y === 0) return null;
  if (X < 900_000 || X > 1_020_000 || Y < 1_900_000 || Y > 2_000_000) return null;
  const [lon, lat] = conv.forward([X, Y]) as [number, number];
  return { lon: Math.round(lon * 1e6) / 1e6, lat: Math.round(lat * 1e6) / 1e6 };
}
