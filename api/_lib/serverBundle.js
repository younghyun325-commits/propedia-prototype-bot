// 생성 파일: npm run build:server(scripts/server/bundle.ts)가 src/server/entry.ts를 묶은 결과다. 손으로 고치지 않는다.
// eslint-disable
// inputs-sha256: f0571b68bbe305187481c2c7670100acf73e69edb82d222ec53b30006d9adbe8
// inputs: src/data/check/checkTexts.json,src/data/intake/intakeBands.json,src/data/intake/intakeData.json,src/domain/checkQuestionIds.ts,src/domain/conditionSources.ts,src/domain/intakeProfile.ts,src/domain/intakeStored.ts,src/engine/check/consentHash.ts,src/engine/check/payloadSchema.ts,src/engine/check/questions.ts,src/engine/check/toggles.ts,src/engine/check/types.ts,src/lib/callScript.ts,src/lib/josa.ts,src/lib/quickStart.ts,src/server/config/gates.ts,src/server/db.ts,src/server/entry.ts,src/server/handlers/checkCreate.ts,src/server/handlers/common.ts,src/server/handlers/me.ts,src/server/http.ts,src/server/log.ts,src/server/supabaseAdmin.ts,src/store/contacts.ts
// src/server/config/gates.ts
var H62B_APPROVED = false;

// src/server/db.ts
var must = (r) => {
  if (r.error || r.data === null) throw new Error("db_error");
  return r.data;
};
function supabaseDb(admin) {
  return {
    async getUser(token) {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return null;
      const u = data.user;
      return {
        id: u.id,
        email: u.email ? u.email.toLowerCase() : null,
        identities: (u.identities ?? []).map((i) => ({ provider: i.provider, sub: String(i.identity_data?.sub ?? i.id) }))
      };
    },
    async isTester(user) {
      if (user.email) {
        const r = await admin.from("testers").select("id").eq("email", user.email).limit(1);
        if (!r.error && (r.data ?? []).length) return true;
      }
      const subs = user.identities.filter((i) => i.provider === "kakao").map((i) => i.sub);
      if (subs.length) {
        const r = await admin.from("testers").select("id").in("kakao_sub", subs).limit(1);
        if (!r.error && (r.data ?? []).length) return true;
      }
      return false;
    },
    async isOperator(userId) {
      const r = await admin.from("operators").select("user_id").eq("user_id", userId).limit(1);
      return !r.error && (r.data ?? []).length > 0;
    },
    async countRequestsSince(userId, sinceIso) {
      const r = await admin.from("check_requests").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", sinceIso);
      if (r.error) throw new Error("db_error");
      return r.count ?? 0;
    },
    async findRequestByHash(userId, payloadHash, sinceIso) {
      const r = await admin.from("check_requests").select("id,status").eq("user_id", userId).eq("payload_hash", payloadHash).gte("created_at", sinceIso).order("created_at", { ascending: false }).limit(1);
      if (r.error) throw new Error("db_error");
      return (r.data ?? [])[0] ?? null;
    },
    async insertConsent(row) {
      const d = must(await admin.from("consents").insert(row).select("id").single());
      return d.id;
    },
    async insertRequest(row) {
      return must(await admin.from("check_requests").insert(row).select("id,status").single());
    },
    async insertItems(rows) {
      const r = await admin.from("check_items").insert(rows);
      if (r.error) throw new Error("db_error");
    },
    async deleteRequest(id) {
      await admin.from("check_requests").delete().eq("id", id);
    },
    async deleteConsent(id) {
      await admin.from("consents").delete().eq("id", id);
    },
    async audit(actor, action, target) {
      await admin.from("audit_events").insert({ actor, action, target });
    },
    async getOpsItem(itemId) {
      const r = await admin.from("check_items").select("id,request_id,complex_id,area_band,status,check_requests(status,payload,consent_id,consents(items))").eq("id", itemId).maybeSingle();
      if (r.error || !r.data) return null;
      const d = r.data;
      const req = d.check_requests;
      return {
        id: d.id,
        request_id: d.request_id,
        complex_id: d.complex_id,
        area_band: d.area_band,
        status: d.status,
        request_status: req?.status ?? "unknown",
        approved_script_hash: req?.payload?.script_hash?.[d.complex_id] ?? null,
        consents: Array.isArray(req?.consents?.items) ? req.consents.items : []
      };
    },
    async getBroker(id) {
      const r = await admin.from("brokers").select("id,office_name,phone,opted_out,is_test").eq("id", id).maybeSingle();
      return r.error ? null : r.data ?? null;
    },
    async listTestBrokers() {
      const r = await admin.from("brokers").select("id,office_name,phone,opted_out,is_test").eq("is_test", true).order("office_name");
      return r.error ? [] : r.data ?? [];
    },
    async brokerCallTimes(brokerId) {
      const since = new Date(Date.now() - 8 * 864e5).toISOString();
      const r = await admin.from("call_logs").select("placed_at").eq("broker_id", brokerId).gte("placed_at", since);
      if (r.error) throw new Error("db_error");
      return (r.data ?? []).map((x) => x.placed_at);
    },
    async itemCallLogs(itemId) {
      const r = await admin.from("call_logs").select("broker_id,outcome,result,placed_at").eq("item_id", itemId).order("placed_at");
      if (r.error) throw new Error("db_error");
      return r.data ?? [];
    },
    async insertCallLog(row) {
      const r = await admin.from("call_logs").insert(row);
      if (r.error) throw new Error("db_error");
    },
    async updateItem(id, patch) {
      const r = await admin.from("check_items").update(patch).eq("id", id);
      if (r.error) throw new Error("db_error");
    }
  };
}

// src/server/http.ts
var BODY_LIMIT_BYTES = 8 * 1024;
function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
var fail = (status, error, extra = {}) => json(status, { error, ...extra });
function bearer(req) {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m ? m[1] : null;
}
async function readJson(req) {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > BODY_LIMIT_BYTES) return { ok: false, res: fail(413, "BODY_TOO_LARGE") };
  let text;
  try {
    text = await req.text();
  } catch {
    return { ok: false, res: fail(400, "BAD_BODY") };
  }
  if (new TextEncoder().encode(text).length > BODY_LIMIT_BYTES) return { ok: false, res: fail(413, "BODY_TOO_LARGE") };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, res: fail(400, "BAD_JSON") };
  }
}

// src/server/handlers/common.ts
async function authenticate(req, deps) {
  if (!deps.db) return { ok: false, res: fail(503, "SERVER_DISABLED") };
  const token = bearer(req);
  if (!token) return { ok: false, res: fail(401, "UNAUTHORIZED") };
  let user;
  try {
    user = await deps.db.getUser(token);
  } catch {
    user = null;
  }
  if (!user) return { ok: false, res: fail(401, "UNAUTHORIZED") };
  return { ok: true, user, db: deps.db };
}

// src/server/handlers/me.ts
async function handleMe(req, deps) {
  if (req.method !== "GET") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  try {
    const [isTester, isOperator] = await Promise.all([a.db.isTester(a.user), a.db.isOperator(a.user.id)]);
    deps.log("me", { status: 200 });
    return json(200, { isTester, isOperator });
  } catch {
    deps.log("me", { status: 500 });
    return fail(500, "SERVER_ERROR");
  }
}

// src/engine/check/payloadSchema.ts
import { z } from "zod";

// src/domain/checkQuestionIds.ts
var QUESTION_IDS = ["listing_exists", "asking_price", "floor", "move_in_date", "tenant", "move_in_ready"];

// src/store/contacts.ts
var DEFAULT_SPEAK = {
  complex: true,
  use: true,
  moveIn: true,
  budget: true,
  loan: true,
  income: false,
  assets: false,
  loanProducts: false,
  deposit: false
};

// src/engine/check/toggles.ts
var TOGGLE_IDS = ["budget", "move_in", "use", "homes", "income", "assets", "loan_product", "deposit"];
var LOCKED_SPEAK_KEYS = Object.keys(DEFAULT_SPEAK).filter((k) => !DEFAULT_SPEAK[k] && k !== "complex");

// src/engine/check/payloadSchema.ts
var AREA_BAND = z.enum(["10", "20", "30", "40p", "O1", "O2", "O3", "O4"]);
var HASH = z.string().regex(/^[0-9a-f]{64}$/);
var CheckPayloadSchema = z.strictObject({
  cx_ids: z.array(z.string().min(1)).min(1).max(5),
  area_band: z.record(z.string(), AREA_BAND.nullable()),
  budget_band: z.string().regex(/^\d{1,3}$/).nullable(),
  move_in_by: z.union([z.string().regex(/^\d{4}-\d{2}$/), z.literal("any")]).nullable(),
  use: z.enum(["live", "later", "rent"]).nullable(),
  homes_band: z.enum(["0", "1", "2+"]).nullable(),
  toggles: z.strictObject(Object.fromEntries(TOGGLE_IDS.map((k) => [k, z.boolean()]))),
  questions: z.array(z.enum(QUESTION_IDS)).min(1),
  script_version: z.string().min(1),
  script_hash: z.record(z.string(), HASH),
  /** 로그인 방식이 정해지기 전에는 늘 null(A08 뒤 채움) */
  contact: z.null()
});

// src/data/check/checkTexts.json
var checkTexts_default = {
  questions: [
    {
      id: "listing_exists",
      label: "매물 유무",
      script: "지금 이 평형 매물이 있나요?",
      result_fields: [
        "listing_count_band"
      ],
      default: true,
      locked: true,
      locked_note: "다른 질문의 전제라 뺄 수 없어요"
    },
    {
      id: "asking_price",
      label: "호가",
      script: "호가는 얼마인가요?",
      result_fields: [
        "asking_min",
        "asking_max"
      ],
      default: true,
      locked: false
    },
    {
      id: "floor",
      label: "층",
      script: "몇 층 매물인가요?",
      result_fields: [
        "floor_band"
      ],
      default: true,
      locked: false
    },
    {
      id: "move_in_date",
      label: "입주 가능 시기",
      script: "언제부터 입주할 수 있나요?",
      result_fields: [
        "move_in_from"
      ],
      default: true,
      locked: false
    },
    {
      id: "tenant",
      label: "세입자",
      script: "지금 세입자가 살고 있나요?",
      result_fields: [
        "tenant_status"
      ],
      default: false,
      locked: false
    },
    {
      id: "move_in_ready",
      label: "입주일",
      script: "세입자가 있다면 언제 집을 비울 수 있나요?",
      result_fields: [
        "move_in_from"
      ],
      default: false,
      locked: false
    }
  ],
  script: {
    version: "check-script-v1",
    opening: {
      human: "Propedia에서 집을 알아보시는 고객님 대신 연락드렸습니다. 답변은 고객님께 정리해 드리려고 메모합니다.",
      ai: null
    },
    place: "{place} 매물을 여쭤보려고 해요.",
    place_no_band: "{place} 매물을 여쭤보려고 해요.",
    lead_questions: "몇 가지 여쭤볼게요.",
    closing: "확인해 주셔서 감사합니다."
  },
  consent: {
    text_version: "draft-2026-12b",
    status: "draft",
    items: [
      {
        id: "server_store",
        title: "확인 요청 내용을 저장해요",
        required: true,
        phase: "P0",
        enabled: true,
        body: [
          "확인 요청을 보내면 아래 내용만 서버에 저장해요.",
          "고른 단지와 평형대, 예산 구간(1억 원 단위), 입주 시기, 활용 방식, 주택 수 구간이에요.",
          "켜고 끈 말하기 스위치, 고른 질문, 대본 버전과 대본 확인 번호도 함께 저장해요.",
          "예산 구간(1억 단위)은 중개사무소에 말하지 않아도, 리포트에서 호가와 비교하려고 저장해요.",
          "소득·자산 원래 금액은 어떤 경우에도 보내지 않아요."
        ],
        withdraw: "철회 방법은 서비스를 시작할 때 정해요(준비 중)."
      },
      {
        id: "call_proxy",
        title: "중개사무소에 대신 물어봐요",
        required: true,
        phase: "P0",
        enabled: true,
        body: [
          "단지마다 주변 중개사무소 최대 4곳에 대신 연락해요.",
          "대본은 지금 미리 본 그대로 쓰고, 바꾸려면 다시 확인을 받아요.",
          "끈 정보와 잠긴 정보(소득·자산·대출 상품·보증금)는 말하지 않아요."
        ],
        withdraw: "철회 방법은 서비스를 시작할 때 정해요(준비 중)."
      },
      {
        id: "contact_share",
        title: "연락처를 전해도 돼요(선택)",
        required: false,
        phase: "P0",
        enabled: false,
        body: [
          "중개사무소가 직접 연락할 수 있게 내 연락처를 전하는 항목이에요.",
          "로그인 방식이 정해진 뒤에 고를 수 있어요."
        ],
        withdraw: "철회 방법은 서비스를 시작할 때 정해요(준비 중)."
      },
      {
        id: "overseas_transfer",
        title: "국외 이전",
        required: true,
        phase: "P1",
        enabled: false,
        body: [
          "서버가 국외에 있을 때 알려 드리는 항목이에요.",
          "다음 단계(P1)부터 보여 드려요."
        ],
        withdraw: "철회 방법은 서비스를 시작할 때 정해요(준비 중)."
      }
    ]
  }
};

// src/data/intake/intakeData.json
var intakeData_default = {
  _note: "npm run build:intake-data가 만든 파일(손으로 고치지 않음). 원본 data-src/inference-rules.yaml·commute-hubs.yaml",
  rules: [
    {
      id: "INF-01",
      when: "가구에 자녀 있음",
      then: "평형 59~84㎡ 이상 제안(자녀 2명 이상이면 84㎡ 이상)",
      sets: "area_m2",
      basis_one_child: "자녀가 있어서 59~84㎡를 넣어 봤어요",
      basis_two_children: "자녀가 둘 이상이라 84㎡ 이상을 넣어 봤어요"
    },
    {
      id: "INF-02",
      when: "1인 가구",
      then: "매물 유형에 오피스텔 포함",
      sets: "property_types",
      basis: "혼자 사셔서 오피스텔도 함께 넣어 봤어요"
    },
    {
      id: "INF-03",
      when: "통근 허용 분 입력됨",
      then: "허용 + 10분 넘는 단지는 빠짐 사유 COMMUTE(A04)",
      sets: "commute_cutoff_min",
      extra_min: 10,
      basis: "통근 허용 시간보다 10분 넘게 걸리는 곳은 빼고 볼게요"
    },
    {
      id: "INF-04",
      when: "입주 시기 6개월 이내",
      then: "통화 질문 순서에서 세입자·입주일을 앞으로(A09)",
      sets: "call_question_order",
      within_months: 6,
      basis: "곧 들어가실 거라 통화 때 세입자·입주일부터 물어볼게요"
    },
    {
      id: "INF-05",
      when: "실거주 아님(rent·later)",
      then: "토지거래허가구역 단지는 빠짐 사유 REG(A04)",
      sets: "reg_exclude",
      regulation: "land-permit-seoul-apt",
      basis: "바로 살지 않으면 토지거래허가구역 아파트는 허가를 받기 어려워 빼고 볼게요"
    }
  ],
  hubs: {
    status: "confirmed",
    minutes: [
      20,
      30,
      40,
      50,
      60
    ],
    list: [
      {
        id: "gangnam",
        name: "강남역",
        station: "강남",
        area: "in_gu",
        lon: 127.027912,
        lat: 37.49799
      },
      {
        id: "yeoksam",
        name: "역삼역",
        station: "역삼",
        area: "in_gu",
        lon: 127.036456,
        lat: 37.500622
      },
      {
        id: "seolleung",
        name: "선릉역",
        station: "선릉",
        area: "in_gu",
        lon: 127.048203,
        lat: 37.504286
      },
      {
        id: "samseong",
        name: "삼성역",
        station: "삼성",
        area: "in_gu",
        lon: 127.06324,
        lat: 37.50887
      },
      {
        id: "yangjae",
        name: "양재역",
        station: "양재",
        area: "in_gu",
        lon: 127.033902,
        lat: 37.484477
      },
      {
        id: "gwanghwamun",
        name: "광화문",
        station: "광화문",
        area: "out_gu",
        lon: 126.97717,
        lat: 37.571525
      },
      {
        id: "cityhall",
        name: "시청",
        station: "시청",
        area: "out_gu",
        lon: 126.977088,
        lat: 37.565715
      },
      {
        id: "jonggak",
        name: "종각",
        station: "종각",
        area: "out_gu",
        lon: 126.982923,
        lat: 37.570161
      },
      {
        id: "yeouido",
        name: "여의도",
        station: "여의도",
        area: "out_gu",
        lon: 126.924357,
        lat: 37.521747
      },
      {
        id: "pangyo",
        name: "판교",
        station: "판교",
        area: "out_gu",
        lon: 127.111217,
        lat: 37.394761
      },
      {
        id: "jamsil",
        name: "잠실",
        station: "잠실",
        area: "out_gu",
        lon: 127.100159,
        lat: 37.513262
      },
      {
        id: "seongsu",
        name: "성수",
        station: "성수",
        area: "out_gu",
        lon: 127.055961,
        lat: 37.544581
      },
      {
        id: "guro_digital",
        name: "구로디지털단지",
        station: "구로디지털단지",
        area: "out_gu",
        lon: 126.901401,
        lat: 37.485266
      },
      {
        id: "gasan_digital",
        name: "가산디지털단지",
        station: "가산디지털단지",
        area: "out_gu",
        lon: 126.882581,
        lat: 37.481581
      },
      {
        id: "magok",
        name: "마곡",
        station: "마곡나루",
        area: "out_gu",
        lon: 126.82731,
        lat: 37.566778
      },
      {
        id: "sangam_dmc",
        name: "상암DMC",
        station: "디지털미디어시티",
        area: "out_gu",
        lon: 126.900453,
        lat: 37.577475
      },
      {
        id: "yongsan",
        name: "용산",
        station: "용산",
        area: "out_gu",
        lon: 126.964561,
        lat: 37.529849
      },
      {
        id: "seoul_station",
        name: "서울역",
        station: "서울역",
        area: "out_gu",
        lon: 126.972135,
        lat: 37.556228
      },
      {
        id: "euljiro",
        name: "을지로",
        station: "을지로입구",
        area: "out_gu",
        lon: 126.982618,
        lat: 37.566014
      },
      {
        id: "gongdeok",
        name: "공덕",
        station: "공덕",
        area: "out_gu",
        lon: 126.952099,
        lat: 37.542596
      }
    ]
  }
};

// src/lib/quickStart.ts
var EOK = 1e4;
var ASSET_RANGES = [
  { id: "r1", lowMan: 1 * EOK, highMan: 7 * EOK },
  { id: "r2", lowMan: 7 * EOK, highMan: 10 * EOK },
  { id: "r3", lowMan: 10 * EOK, highMan: 20 * EOK },
  { id: "r4", lowMan: 20 * EOK, highMan: 35 * EOK },
  { id: "r5", lowMan: 35 * EOK, highMan: null }
];

// src/data/intake/intakeBands.json
var intakeBands_default = {
  _note: "npm run build:intake-data가 만든 파일(손으로 고치지 않음). 원본 data-src/profile-bands.yaml",
  cash: {
    label: "집 사는 데 쓸 수 있는 현금",
    bands: [
      {
        id: "c0",
        min: 0,
        max: 1
      },
      {
        id: "c1",
        min: 1,
        max: 2
      },
      {
        id: "c2",
        min: 2,
        max: 3
      },
      {
        id: "c3",
        min: 3,
        max: 4
      },
      {
        id: "c4",
        min: 4,
        max: 5
      },
      {
        id: "c5",
        min: 5,
        max: 6
      },
      {
        id: "c6",
        min: 6,
        max: 7
      },
      {
        id: "c7",
        min: 7,
        max: 8
      },
      {
        id: "c8",
        min: 8,
        max: 9
      },
      {
        id: "c9",
        min: 9,
        max: 10
      },
      {
        id: "c10",
        min: 10,
        max: null
      }
    ]
  },
  income: {
    label: "세전 연소득",
    bands: [
      {
        id: "i0",
        min: 0,
        max: 0.3
      },
      {
        id: "i1",
        min: 0.3,
        max: 0.5
      },
      {
        id: "i2",
        min: 0.5,
        max: 0.7
      },
      {
        id: "i3",
        min: 0.7,
        max: 1
      },
      {
        id: "i4",
        min: 1,
        max: 1.2
      },
      {
        id: "i5",
        min: 1.2,
        max: 1.5
      },
      {
        id: "i6",
        min: 1.5,
        max: 2
      },
      {
        id: "i7",
        min: 2,
        max: null
      }
    ]
  },
  sell: {
    label: "팔 집에서 들어올 돈",
    bands: [
      {
        id: "s0",
        min: 0,
        max: 1
      },
      {
        id: "s1",
        min: 1,
        max: 2
      },
      {
        id: "s2",
        min: 2,
        max: 3
      },
      {
        id: "s3",
        min: 3,
        max: 4
      },
      {
        id: "s4",
        min: 4,
        max: 5
      },
      {
        id: "s5",
        min: 5,
        max: 6
      },
      {
        id: "s6",
        min: 6,
        max: 7
      },
      {
        id: "s7",
        min: 7,
        max: 8
      },
      {
        id: "s8",
        min: 8,
        max: 9
      },
      {
        id: "s9",
        min: 9,
        max: 10
      },
      {
        id: "s10",
        min: 10,
        max: null
      }
    ]
  },
  open_top_width: 5
};

// src/domain/intakeStored.ts
var INTAKE_KEYS = ["use", "cash_band", "loan", "income_band", "homes", "sell_band", "commute", "household", "move_in_by", "property_types", "area_m2", "must"];
var INFERRED_ONLY_KEYS = ["commute_cutoff_min", "call_question_order", "reg_exclude"];
var BANDS = { cash: intakeBands_default.cash.bands, income: intakeBands_default.income.bands, sell: intakeBands_default.sell.bands };
var BAND_LABEL = { cash: intakeBands_default.cash.label, income: intakeBands_default.income.label, sell: intakeBands_default.sell.label };
var OPEN_TOP_WIDTH_EOK = intakeBands_default.open_top_width;
var ALL_KEYS = [...INTAKE_KEYS, ...INFERRED_ONLY_KEYS];

// src/domain/intakeProfile.ts
var COMMUTE_HUBS = intakeData_default.hubs.list;
var COMMUTE_MINUTES = intakeData_default.hubs.minutes;
var COMMUTE_HUBS_STATUS = intakeData_default.hubs.status;

// src/engine/check/questions.ts
var CHECK_TEXTS = checkTexts_default;

// src/engine/check/consentHash.ts
var CONSENT_TEXTS = checkTexts_default.consent;
function consentCanonical(c = CONSENT_TEXTS) {
  return JSON.stringify({
    text_version: c.text_version,
    items: c.items.map((i) => ({ id: i.id, title: i.title, required: i.required, phase: i.phase, enabled: i.enabled, body: i.body, withdraw: i.withdraw }))
  });
}
var hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256Hex(text) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto가 없어요");
  return hex(await subtle.digest("SHA-256", new TextEncoder().encode(text)));
}
var consentTextHash = (c = CONSENT_TEXTS) => sha256Hex(consentCanonical(c));
var CONSENT_ENABLED_IDS = CONSENT_TEXTS.items.filter((i) => i.enabled).map((i) => i.id);
var CONSENT_REQUIRED_IDS = CONSENT_TEXTS.items.filter((i) => i.enabled && i.required).map((i) => i.id);
function canonicalJson(v) {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v;
    return `{${Object.keys(o).sort().filter((k) => o[k] !== void 0).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
}

// src/server/handlers/checkCreate.ts
var CREATE_LIMITS = { perHour: 5, dedupeMinutes: 10, maxItems: 5 };
var zodFields = (issues) => [...new Set(issues.map((i) => String(i.path[0] ?? "(본문)")))].sort();
async function handleCheckCreate(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!deps.h62bApproved && !await db.isTester(user)) {
    deps.log("check.create", { status: 403 });
    return fail(403, "BETA_ONLY");
  }
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b)) return fail(400, "BAD_PAYLOAD", { fields: ["(본문)"] });
  const extra = Object.keys(b).filter((k) => k !== "payload" && k !== "consent");
  if (extra.length) return fail(400, "BAD_PAYLOAD", { fields: extra.sort() });
  const parsed = CheckPayloadSchema.safeParse(b.payload);
  if (!parsed.success) return fail(400, "BAD_PAYLOAD", { fields: zodFields(parsed.error.issues) });
  const payload = parsed.data;
  const c = b.consent;
  if (!c || typeof c !== "object") return fail(400, "BAD_CONSENT");
  if (c.text_version !== CONSENT_TEXTS.text_version || c.text_hash !== await consentTextHash()) return fail(409, "CONSENT_OUTDATED");
  const items = Array.isArray(c.items) ? [...new Set(c.items.filter((x) => typeof x === "string"))].sort() : null;
  if (!items || items.some((x) => !CONSENT_ENABLED_IDS.includes(x)) || CONSENT_REQUIRED_IDS.some((x) => !items.includes(x))) return fail(400, "BAD_CONSENT");
  if (payload.script_version !== CHECK_TEXTS.script.version) return fail(409, "SCRIPT_OUTDATED");
  if (payload.cx_ids.length < 1 || payload.cx_ids.length > CREATE_LIMITS.maxItems || new Set(payload.cx_ids).size !== payload.cx_ids.length) return fail(400, "BAD_PAYLOAD", { fields: ["cx_ids"] });
  if (payload.cx_ids.some((id) => !payload.script_hash[id]) || Object.keys(payload.script_hash).some((id) => !payload.cx_ids.includes(id))) return fail(400, "BAD_PAYLOAD", { fields: ["script_hash"] });
  if (Object.keys(payload.area_band).some((id) => !payload.cx_ids.includes(id))) return fail(400, "BAD_PAYLOAD", { fields: ["area_band"] });
  const now = deps.now();
  const payloadHash = await sha256Hex(canonicalJson(payload));
  const dup = await db.findRequestByHash(user.id, payloadHash, new Date(now.getTime() - CREATE_LIMITS.dedupeMinutes * 6e4).toISOString());
  if (dup) {
    deps.log("check.create", { status: 200, dedupe: true });
    return json(200, { id: dup.id, status: dup.status });
  }
  if (await db.countRequestsSince(user.id, new Date(now.getTime() - 36e5).toISOString()) >= CREATE_LIMITS.perHour) {
    deps.log("check.create", { status: 429 });
    return fail(429, "RATE_LIMITED");
  }
  let consentId = null;
  let requestId = null;
  try {
    consentId = await db.insertConsent({ user_id: user.id, text_version: CONSENT_TEXTS.text_version, text_hash: c.text_hash, items });
    const r = await db.insertRequest({
      user_id: user.id,
      payload,
      payload_hash: payloadHash,
      consent_id: consentId,
      script_hash: await sha256Hex(canonicalJson(payload.script_hash)),
      is_test: true
    });
    requestId = r.id;
    await db.insertItems(payload.cx_ids.map((cx) => ({ request_id: r.id, complex_id: cx, area_band: payload.area_band[cx] ?? null })));
    await db.audit(user.id, "check.create", r.id);
    deps.log("check.create", { status: 201, items: payload.cx_ids.length });
    return json(201, { id: r.id, status: r.status });
  } catch {
    if (requestId) await db.deleteRequest(requestId).catch(() => {
    });
    if (consentId) await db.deleteConsent(consentId).catch(() => {
    });
    deps.log("check.create", { status: 500 });
    return fail(500, "SERVER_ERROR");
  }
}

// src/server/log.ts
var SENSITIVE_KEY = /payload|budget|price|phone|email|token|authorization|contact|password|secret|key|amount|asking/i;
function redact(v, depth = 0) {
  if (depth > 6) return "[depth]";
  if (typeof v === "string") return redactText(v);
  if (Array.isArray(v)) return v.map((x) => redact(x, depth + 1));
  if (v && typeof v === "object") {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = SENSITIVE_KEY.test(k) ? "[redacted]" : redact(x, depth + 1);
    return out;
  }
  return v;
}
function redactText(s) {
  return s.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]").replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[A-Za-z]{2,}/g, "[email]").replace(/\b0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, "[phone]").replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[jwt]").replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[key]");
}
var serverLog = (event, fields) => {
  const body = fields ? ` ${JSON.stringify(redact(fields))}` : "";
  console.log(`server ${redactText(event)}${body}`);
};

// src/server/supabaseAdmin.ts
import { createClient } from "@supabase/supabase-js";
function supabaseAdminFrom(env) {
  const raw = env.SUPABASE_URL ?? "";
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!raw || !key) return null;
  let origin;
  try {
    origin = new URL(raw).origin;
  } catch {
    return null;
  }
  return createClient(origin, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
var serverEnabled = (env) => env.SERVER_ENABLED === "true";

// src/server/entry.ts
function depsFromEnv(env) {
  const admin = serverEnabled(env) ? supabaseAdminFrom(env) : null;
  return { db: admin ? supabaseDb(admin) : null, now: () => /* @__PURE__ */ new Date(), log: serverLog, h62bApproved: H62B_APPROVED };
}
async function handleServerRoute(req, route, deps) {
  try {
    if (route === "me") return await handleMe(req, deps);
    if (route === "check-create") return await handleCheckCreate(req, deps);
    return fail(404, "NOT_FOUND");
  } catch {
    deps.log(`route ${route}`, { status: 500 });
    return fail(500, "SERVER_ERROR");
  }
}
function handleServerFromEnv(req, env, route) {
  return handleServerRoute(req, route, depsFromEnv(env));
}
export {
  depsFromEnv,
  handleServerFromEnv,
  handleServerRoute
};
