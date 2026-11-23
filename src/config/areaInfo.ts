/**
 * P44 평형 정보 설정 한 곳(D101). 공동주택 기본 정보(K-apt)의 전용면적별 세대수 4구간.
 * 평형대(src/engine/areaBand.ts, 49.5·82.5·115.5㎡ 경계)와 경계가 다르므로 섞거나 평형대로 다시 나누지 않는다.
 *
 * 구간 이름은 원천 칸 이름(kaptMparea60·85·135·136)에서 읽은 것이다. 경계 포함 여부(이하·초과)는
 * 저장소 안 자료에서 명세를 찾지 못해 **명세 원문 대조 전**이다(docs/plan/P44-area-survey.md 3절). 웹 검색으로 채우지 않는다.
 */
export const KAPT_BUCKETS = [
  { key: 'le60', field: 'kaptMparea60', label: '60㎡ 이하', max: 60 },
  { key: 'le85', field: 'kaptMparea85', label: '60~85㎡', max: 85 },
  { key: 'le135', field: 'kaptMparea135', label: '85~135㎡', max: 135 },
  { key: 'gt135', field: 'kaptMparea136', label: '135㎡ 초과', max: null },
] as const;
// P44R D104: max = 구간 위 경계(이 값은 아래 구간에 넣는다 — 60 이하 · 60 초과 85 이하 · 85 초과 135 이하 · 135 초과, null = 위 끝 없음).
// 거래된 전용면적이 어느 칸에 들어가는지 맞춰 볼 때만 쓴다(engine/areaInfo kaptBucketOf). 숫자를 다른 곳에 다시 쓰지 않는다.

export type KaptBucketKey = (typeof KAPT_BUCKETS)[number]['key'];

/** 구간 이름의 근거 상태(문서·검토표용) */
export const KAPT_BUCKET_LABEL_STATUS = '명세 원문 대조 전' as const;

/** 접힌 요약·펼친 목록에서 처음 보이는 거래 줄 수(D51과 같은 7항목) */
export const AREA_ROWS_VISIBLE = 7;
