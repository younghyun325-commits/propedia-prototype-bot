/** P5 이름 정규화, 매칭 규칙 1~4·충돌, 오피스텔 건물 id, 분양권 연결, 골드셋, 평형대 */
import { describe, expect, it } from 'vitest';
import { namesCompatible, namesLooselyRelated, normalizeName } from '../scripts/gangnam/names';
import {
  indexOfficetels,
  linkPresale,
  matchAptSeq,
  matchStats,
  pickGoldset,
  type KaptLite,
  type SeqInfo,
} from '../scripts/gangnam/match';
import { AREA_BAND_BASIS, areaBand } from '../src/engine/areaBand';

describe('이름 정규화', () => {
  it.each([
    ['역삼동월드메르디앙아파트', '역삼동월드메르디앙'],
    ['선경1차(1동-7동)', '선경1차'],
    ['대치삼성', '대치삼성'],
    ['래미안 대치 팰리스', '래미안대치팰리스'],
    ['개포자이 2차', '개포자이2차'],
    ['도곡렉슬APT', '도곡렉슬'],
    ['SK VIEW', 'skview'],
    ['e편한세상 (구)', 'e편한세상'],
    ['현대아파트 (65동~67동)', '현대'],
    ['청담·삼익', '청담삼익'],
    ['Ｌ타워', 'l타워'],
    ['우성4차', '우성4차'],
  ])('%s → %s', (input, out) => {
    expect(normalizeName(input)).toBe(out);
  });

  it('별칭(name-aliases.yaml) 치환', () => {
    expect(normalizeName('e편한세상', [{ from: 'e편한세상', to: '이편한세상' }])).toBe(
      '이편한세상',
    );
  });

  it('포함 관계: 같거나 한쪽이 다른 쪽을 포함(2글자 이상)', () => {
    expect(namesCompatible('역삼동월드메르디앙', '월드메르디앙')).toBe(true);
    expect(namesCompatible('선경1차', '선경2차')).toBe(false);
    expect(namesCompatible('a', 'ab')).toBe(false);
    expect(namesLooselyRelated('현대', '신현대11차')).toBe(true); // 검토 후보용(연결에는 안 씀)
  });
});

const K = (
  code: string,
  name: string,
  pnu: string | null,
  bjd = '1168010600',
  alt: string[] = [],
  approvedYear: number | null = null,
): KaptLite => ({
  kapt_code: code,
  name,
  bjd_code: bjd,
  pnu,
  pnu_alt: alt,
  approved_year: approvedYear,
});
const S = (
  seq: string,
  name: string,
  pnu: string | null,
  bjd = '1168010600',
  trades = 10,
  buildYear: number | null = null,
): SeqInfo => ({
  apt_seq: seq,
  names: [name],
  bjd_code: bjd,
  jibun: '1',
  pnu,
  build_year: buildYear,
  trade_count: trades,
  rent_count: 0,
});
const PNU_A = '1168010600110140003';
const PNU_B = '1168010600105060000';

describe('매칭 규칙', () => {
  it('1 pnu_name: 같은 PNU + 이름 포함', () => {
    const r = matchAptSeq(S('11680-1', '대치삼성', PNU_A), [
      K('A1', '대치삼성아파트', PNU_A),
      K('A2', '다른단지', PNU_A),
    ]);
    expect(r).toMatchObject({ kapt_code: 'A1', match_method: 'pnu_name', complex_id: 'kapt:A1' });
  });

  it('1 pnu_name: K-apt pnu_alt도 같은 PNU로 본다', () => {
    const r = matchAptSeq(S('11680-1', '개포자이', PNU_B), [
      K('A1', '개포자이', PNU_A, '1168010600', [PNU_B]),
    ]);
    expect(r.match_method).toBe('pnu_name');
  });

  it('2 pnu_only: 이름이 달라도 같은 PNU에 단지가 하나뿐', () => {
    const r = matchAptSeq(S('11680-2', '삼성', PNU_A), [K('A1', '래미안', PNU_A)]);
    expect(r).toMatchObject({ kapt_code: 'A1', match_method: 'pnu_only' });
  });

  it('3 bjd_name: PNU가 달라도 같은 법정동에서 이름 정규화가 같음', () => {
    const r = matchAptSeq(S('11680-3', '도곡렉슬', PNU_B), [K('A9', '도곡렉슬아파트', PNU_A)]);
    expect(r).toMatchObject({ kapt_code: 'A9', match_method: 'bjd_name' });
  });

  it('3은 포함 관계로 붙이지 않는다(같을 때만)', () => {
    const r = matchAptSeq(S('11680-3', '도곡렉슬2', PNU_B), [K('A9', '도곡렉슬', PNU_A)]);
    expect(r.kapt_code).toBeNull();
  });

  it('4 미매칭: aptseq:{aptSeq}, 다른 법정동의 같은 이름은 붙이지 않는다', () => {
    const r = matchAptSeq(S('11680-4', '도곡렉슬', PNU_B), [
      K('A9', '도곡렉슬', null, '1168011800'),
    ]);
    expect(r).toMatchObject({ kapt_code: null, match_method: null, complex_id: 'aptseq:11680-4' });
  });

  it('충돌: aptSeq 하나가 K-apt 단지 둘에 걸리면 둘 다 후보, 미매칭', () => {
    const r = matchAptSeq(S('11680-5', '개포주공', PNU_A), [
      K('A1', '개포주공1단지', PNU_A),
      K('A2', '개포주공1단지 재건축', PNU_A),
    ]);
    expect(r.kapt_code).toBeNull();
    expect(r.candidates.sort()).toEqual(['A1', 'A2']);
    const r2 = matchAptSeq(S('11680-6', '무엇', PNU_A), [
      K('A1', '가', PNU_A),
      K('A2', '나', PNU_A),
    ]);
    expect(r2.kapt_code).toBeNull();
    expect(r2.candidates).toHaveLength(2);
  });

  it('2b pnu_buildyear: 같은 PNU 후보 중 건축연도 1년 이내가 하나면 연결', () => {
    const r = matchAptSeq(S('11680-7', '무엇', PNU_A, undefined, 10, 1998), [
      K('A1', '가', PNU_A, undefined, [], 1997),
      K('A2', '나', PNU_A, undefined, [], 2005),
    ]);
    expect(r).toMatchObject({ kapt_code: 'A1', match_method: 'pnu_buildyear' });
  });

  it('2b pnu_buildyear: 1년 이내가 둘이면 리뷰(미매칭), 건축연도가 없어도 미매칭', () => {
    const kapts = [
      K('A1', '가', PNU_A, undefined, [], 1997),
      K('A2', '나', PNU_A, undefined, [], 1999),
    ];
    const r = matchAptSeq(S('11680-8', '무엇', PNU_A, undefined, 10, 1998), kapts);
    expect(r.kapt_code).toBeNull();
    expect(r.candidates.sort()).toEqual(['A1', 'A2']);
    expect(r.reason).toContain('1년 이내 단지도 2개');
    expect(matchAptSeq(S('11680-9', '무엇', PNU_A), kapts).kapt_code).toBeNull();
  });

  it('2b pnu_buildyear: 차수가 다르면 연결하지 않는다(신현대 11차 ↔ 12차)', () => {
    const r = matchAptSeq(S('11680-10', '신현대11차', PNU_A, undefined, 10, 1983), [
      K('A1', '신현대12차', PNU_A, undefined, [], 1983),
      K('A2', '가', PNU_A, undefined, [], 1983),
    ]);
    expect(r.kapt_code).toBeNull();
  });

  it('2b는 P5.1 기준 비교(buildYear: false)에서는 쓰지 않는다', () => {
    const kapts = [
      K('A1', '가', PNU_A, undefined, [], 1997),
      K('A2', '나', PNU_A, undefined, [], 2005),
    ];
    const seq = S('11680-11', '무엇', PNU_A, undefined, 10, 1998);
    expect(matchAptSeq(seq, kapts, [], { buildYear: false }).kapt_code).toBeNull();
  });

  it('통계: 거래 가중·단지 기준 매칭률, 방법별 건수', () => {
    const seqs = [S('1', '대치삼성', PNU_A, undefined, 30), S('2', '없음', PNU_B, undefined, 10)];
    const kapts = [K('A1', '대치삼성', PNU_A)];
    const st = matchStats(
      seqs,
      seqs.map((s) => matchAptSeq(s, kapts)),
    );
    expect(st.trade_weighted_rate).toBeCloseTo(0.75);
    expect(st.complex_rate).toBeCloseTo(0.5);
    expect(st.by_method).toMatchObject({ pnu_name: 1, unmatched: 1 });
  });
});

describe('골드셋 표본', () => {
  it('거래 수 상위 20개를 반드시 넣고 50개, 시드가 같으면 같은 결과', () => {
    const xs = Array.from({ length: 120 }, (_, i) => ({ apt_seq: `s${i}`, trade_count: i }));
    const a = pickGoldset(xs);
    expect(a).toHaveLength(50);
    expect(new Set(a.map((x) => x.apt_seq)).size).toBe(50);
    for (let i = 100; i < 120; i++) expect(a.map((x) => x.apt_seq)).toContain(`s${i}`);
    expect(pickGoldset([...xs].reverse()).map((x) => x.apt_seq)).toEqual(a.map((x) => x.apt_seq));
  });
});

describe('오피스텔 건물 id', () => {
  const ref = (name: string, pnu: string | null) => ({
    building_name: name,
    bjd_code: '1168010100',
    jibun: '832-3',
    pnu,
    build_year: 2014,
  });
  it('같은 PNU·같은 이름(표기 차이 포함)은 하나로 묶인다', () => {
    const { buildings, buildingIdOf } = indexOfficetels([
      ref('강남역 쉐르빌', PNU_A),
      ref('강남역쉐르빌', PNU_A),
    ]);
    expect(buildings).toHaveLength(1);
    expect(buildings[0]!.building_id).toBe(`offi:${PNU_A}`);
    expect(buildings[0]!.name_variants.sort()).toEqual(['강남역 쉐르빌', '강남역쉐르빌']);
    expect(buildingIdOf(ref('강남역쉐르빌', PNU_A))).toBe(`offi:${PNU_A}`);
  });

  it('같은 PNU·다른 이름은 둘로 나뉜다(offi:{PNU}:{정규화 이름})', () => {
    const { buildings } = indexOfficetels([
      ref('A오피스텔', PNU_A),
      ref('B타워', PNU_A),
      ref('C', PNU_B),
    ]);
    expect(buildings.map((b) => b.building_id).sort()).toEqual(
      [`offi:${PNU_A}:a오피스텔`, `offi:${PNU_A}:b타워`, `offi:${PNU_B}`].sort(),
    );
  });

  it('PNU가 없으면 묶지 않는다', () => {
    const { buildings, buildingIdOf } = indexOfficetels([ref('X', null)]);
    expect(buildings).toHaveLength(0);
    expect(buildingIdOf(ref('X', null))).toBeNull();
  });
});

describe('분양권 연결', () => {
  const kapts = [K('A1', '디에이치퍼스티어아이파크', PNU_A, '1168010300')];
  it('같은 법정동에서 이름이 같으면 complex_id(bjd_name)', () => {
    expect(
      linkPresale({ apt_name: '디에이치 퍼스티어 아이파크', bjd_code: '1168010300' }, kapts),
    ).toEqual({
      id: 'kapt:A1',
      linked: true,
      kapt_code: 'A1',
      match_method: 'bjd_name',
    });
  });
  it('다르면 신축 예정 presale:{bjd}:{정규화 이름}', () => {
    expect(
      linkPresale({ apt_name: '래미안 원페를라', bjd_code: '1168010300' }, kapts),
    ).toMatchObject({
      id: 'presale:1168010300:래미안원페를라',
      linked: false,
    });
  });
});

describe('평형대(전용면적 기준)', () => {
  it('경계값: 49.49 → 10, 49.5 → 20, 82.5 → 30, 115.5 → 40+', () => {
    expect(areaBand(49.49)).toBe('10');
    expect(areaBand(49.5)).toBe('20');
    expect(areaBand(82.49)).toBe('20');
    expect(areaBand(82.5)).toBe('30');
    expect(areaBand(115.49)).toBe('30');
    expect(areaBand(115.5)).toBe('40+');
    expect(AREA_BAND_BASIS).toBe('exclusive_area');
  });
});

describe('P5.3 A-3 포함 관계 허점 막기', () => {
  const n = (s: string) => normalizeName(s);
  it("'신현대11차' vs '현대'는 연결 안 됨(짧은 쪽 2글자, 나머지에 숫자·차)", () => {
    expect(namesCompatible(n('신현대11차'), n('현대'))).toBe(false);
  });
  it("'래미안대치팰리스' vs '래미안대치팰리스1단지'는 연결 안 됨(나머지 '1단지')", () => {
    expect(namesCompatible(n('래미안대치팰리스'), n('래미안대치팰리스1단지'))).toBe(false);
  });
  it("'테헤란아이파크' vs '테헤란아이파크아파트'는 연결됨(정규화 후 같음)", () => {
    expect(namesCompatible(n('테헤란아이파크'), n('테헤란아이파크아파트'))).toBe(true);
  });
  it('나머지에 차·단지·로마자 차수·숫자 동이 있으면 연결 안 됨, 지명 접두는 연결', () => {
    expect(namesCompatible(n('개포자이'), n('개포자이2차'))).toBe(false);
    expect(namesCompatible(n('대치우성'), n('대치우성 101동'))).toBe(false);
    expect(namesCompatible(n('청담아이파크'), n('청담아이파크 II'))).toBe(false);
    expect(namesCompatible(n('까치마을'), n('수서까치마을'))).toBe(true);
    expect(namesCompatible(n('대청'), n('삼익대청아파트'))).toBe(false);
  });
  it('매칭 규칙 1에서 끊긴 단지는 rtms_only로 남는다', () => {
    const seq: SeqInfo = {
      apt_seq: '11680-9',
      names: ['신현대11차'],
      bjd_code: '1168011000',
      jibun: '433',
      pnu: '1168011000104330000',
      build_year: 1982,
      trade_count: 5,
      rent_count: 0,
    };
    const kapts: KaptLite[] = [
      {
        kapt_code: 'K1',
        name: '현대',
        bjd_code: '1168011000',
        pnu: '1168011000104330000',
        pnu_alt: [],
        approved_year: 1982,
      },
      {
        kapt_code: 'K2',
        name: '신현대12차',
        bjd_code: '1168011000',
        pnu: '1168011000104330000',
        pnu_alt: [],
        approved_year: 1983,
      },
    ];
    const r = matchAptSeq(seq, kapts);
    expect(r.kapt_code).toBeNull();
    expect(r.complex_id).toBe('aptseq:11680-9');
  });
});
