/**
 * DS5-3 B 단지 → 생활 시설 직선거리 파일 형식(data-src/derived/life-near.json, `npm run build:life-near`가 만든다 — 원자료 data-src/raw/life/는 git 밖).
 * 사실 묶음(engine/facts/build.ts)이 이 파일만 읽어 `life.*` 사실을 단지별 파일에 넣는다(마스터에는 넣지 않음 — 상세를 열 때만 받음).
 */
export interface LifeNearPlace {
  name: string;
  /** 단지 대표점 → 시설 대표점 직선거리(m, 반올림) */
  m: number;
}

export interface LifeNearRow {
  /** null = 그 자료를 받지 못함(확인 불가) */
  bus: { nearest: LifeNearPlace | null; r300: number } | null;
  mart: { nearest: LifeNearPlace | null } | null;
  hospital: { r1km: number; general: LifeNearPlace | null } | null;
  park: { nearest: (LifeNearPlace & { kind: string }) | null } | null;
}

export interface LifeNearSource {
  key: 'bus' | 'mart' | 'hospital' | 'park';
  title: string;
  dataset_id: string;
  url: string;
  license: string;
  fetched_on: string | null;
  /** 받은 원자료 행 수 · 고른 시설 수(받지 못했으면 null) */
  rows: number | null;
  used: number | null;
  /** DS5-5 B(D506) 이 묶음에 더한 서울 밖 시설 자료(성남 등 — 강남구 경계 2km 안만). used = 더한 시설 수 */
  extra?: { title: string; dataset_id: string; url: string; license: string; fetched_on: string | null; rows: number; used: number }[];
}

export interface LifeNearFile {
  _note: string;
  rule: string;
  sources: LifeNearSource[];
  /** 단지 id → 생활 사실. 단지 점이 없으면 null */
  complexes: Record<string, LifeNearRow | null>;
}
