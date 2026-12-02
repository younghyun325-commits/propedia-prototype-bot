// 생성 파일: npm run build:server(scripts/server/bundle.ts)가 src/server/entry.ts를 묶은 결과다. 손으로 고치지 않는다.
// eslint-disable
// inputs-sha256: b1cad8cbe4bc50fe7c6e653a340460e7bb06d2f1800773307e554d8e6b7c027d
// inputs: src/data/calls/holidays-manual.json,src/data/calls/holidays.json,src/data/check/checkTexts.json,src/data/intake/intakeBands.json,src/data/intake/intakeData.json,src/data/pay/pricing.json,src/domain/checkQuestionIds.ts,src/domain/conditionSources.ts,src/domain/intakeProfile.ts,src/domain/intakeStored.ts,src/engine/brokers/selectForCheck.ts,src/engine/brokersNear.ts,src/engine/calls/canPlaceCall.ts,src/engine/calls/holidaySet.ts,src/engine/calls/hours.ts,src/engine/calls/itemProgress.ts,src/engine/calls/resultSchema.ts,src/engine/check/consentHash.ts,src/engine/check/payloadSchema.ts,src/engine/check/questions.ts,src/engine/check/script.ts,src/engine/check/toggles.ts,src/engine/check/types.ts,src/engine/geoDistance.ts,src/engine/shared/bandNames.ts,src/engine/verification/level.ts,src/features/map/infra/radius.ts,src/lib/callScript.ts,src/lib/josa.ts,src/lib/quickStart.ts,src/server/approvedScripts.ts,src/server/config/gates.ts,src/server/db.ts,src/server/entry.ts,src/server/generated/approved-scripts.json,src/server/handlers/checkCreate.ts,src/server/handlers/common.ts,src/server/handlers/feedback.ts,src/server/handlers/me.ts,src/server/handlers/opsBrokers.ts,src/server/handlers/opsCallResult.ts,src/server/handlers/opsRefund.ts,src/server/handlers/pay.ts,src/server/handlers/testOps.ts,src/server/health.ts,src/server/http.ts,src/server/identity.ts,src/server/log.ts,src/server/pay/pricing.ts,src/server/pay/provider.ts,src/server/rateLimit/index.ts,src/server/supabaseAdmin.ts,src/shared/feedback.ts,src/shared/feedbackRoutes.ts,src/shared/invite.ts,src/shared/scriptHashInput.ts,src/shared/testEvents.ts,src/store/contacts.ts
// src/server/config/gates.ts
var H62B_APPROVED = false;

// src/server/identity.ts
function identitiesOf(list) {
  return (list ?? []).flatMap((i) => typeof i?.provider === "string" && typeof i.id === "string" && i.id ? [{ provider: i.provider, sub: i.id }] : []);
}
var kakaoSubsOf = (identities) => identities.filter((i) => i.provider === "kakao").map((i) => i.sub);

// src/server/db.ts
var must = (r) => {
  if (r.error || r.data === null) throw new Error("db_error");
  return r.data;
};
var ORDER_COLS = "id,request_id,user_id,provider_order_id,amount_krw,status,provider,provider_payment_key";
var ACTIVE_ORDER = ["created", "paid", "partial_refund"];
function supabaseDb(admin) {
  return {
    async getPayRequest(userId, requestId) {
      const r = await admin.from("check_requests").select("id,status,user_id,check_items(status)").eq("id", requestId).maybeSingle();
      if (r.error) throw new Error("db_error");
      const d = r.data;
      if (!d || d.user_id !== userId) return null;
      return { id: d.id, status: d.status, billable_items: (d.check_items ?? []).filter((i) => i.status !== "skipped").length };
    },
    async findActiveOrder(requestId) {
      const r = await admin.from("orders").select(ORDER_COLS).eq("request_id", requestId).in("status", ACTIVE_ORDER).limit(1);
      if (r.error) throw new Error("db_error");
      return (r.data ?? [])[0] ?? null;
    },
    async countOrdersSince(userId, sinceIso) {
      const r = await admin.from("orders").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", sinceIso);
      if (r.error) throw new Error("db_error");
      return r.count ?? 0;
    },
    async insertOrder(row) {
      return must(await admin.from("orders").insert(row).select(ORDER_COLS).single());
    },
    async getOrderByProviderId(providerOrderId) {
      const r = await admin.from("orders").select(ORDER_COLS).eq("provider_order_id", providerOrderId).maybeSingle();
      if (r.error) throw new Error("db_error");
      return r.data ?? null;
    },
    async markOrderPaid(order, paymentKey, paidAtIso) {
      const a = await admin.from("orders").update({ status: "paid", provider_payment_key: paymentKey, paid_at: paidAtIso }).eq("id", order.id).eq("status", "created");
      if (a.error) throw new Error("db_error");
      const b = await admin.from("check_requests").update({ status: "paid" }).eq("id", order.request_id).eq("status", "submitted");
      if (b.error) throw new Error("db_error");
    },
    async markOrderFailed(orderId) {
      const r = await admin.from("orders").update({ status: "failed" }).eq("id", orderId).eq("status", "created");
      if (r.error) throw new Error("db_error");
    },
    async getRefundContext(itemId) {
      const r = await admin.from("check_items").select("id,request_id,status,level,result").eq("id", itemId).maybeSingle();
      if (r.error) throw new Error("db_error");
      const item = r.data;
      if (!item) return null;
      const o = await admin.from("orders").select(ORDER_COLS).eq("request_id", item.request_id).in("status", ACTIVE_ORDER).limit(1);
      if (o.error) throw new Error("db_error");
      const order = (o.data ?? [])[0] ?? null;
      let refunded = 0;
      let itemRefunded = false;
      if (order) {
        const f = await admin.from("refunds").select("item_id,amount_krw").eq("order_id", order.id);
        if (f.error) throw new Error("db_error");
        for (const x of f.data ?? []) {
          refunded += x.amount_krw;
          if (x.item_id === itemId) itemRefunded = true;
        }
      }
      return { item, order, refunded_krw: refunded, item_refunded: itemRefunded };
    },
    async insertRefund(row) {
      const r = await admin.from("refunds").insert(row);
      if (r.error) throw new Error("db_error");
    },
    async setOrderStatus(orderId, status) {
      const r = await admin.from("orders").update({ status }).eq("id", orderId);
      if (r.error) throw new Error("db_error");
    },
    async setRequestStatus(requestId, status) {
      const r = await admin.from("check_requests").update({ status }).eq("id", requestId);
      if (r.error) throw new Error("db_error");
    },
    async getUser(token) {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return null;
      const u = data.user;
      return {
        id: u.id,
        email: u.email ? u.email.toLowerCase() : null,
        identities: identitiesOf(u.identities)
      };
    },
    async isTester(user) {
      if (user.email) {
        const r = await admin.from("testers").select("id").eq("email", user.email).limit(1);
        if (!r.error && (r.data ?? []).length) return true;
      }
      const subs = kakaoSubsOf(user.identities);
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
      const r = await admin.from("check_items").select("id,request_id,complex_id,area_band,status,result,check_requests(status,payload,consent_id,consents(items))").eq("id", itemId).maybeSingle();
      if (r.error || !r.data) return null;
      const d = r.data;
      const req = d.check_requests;
      const o = await admin.from("orders").select("status").eq("request_id", d.request_id).in("status", ACTIVE_ORDER).limit(1);
      if (o.error) throw new Error("db_error");
      return {
        order_status: (o.data ?? [])[0]?.status ?? null,
        script_version: typeof req?.payload?.script_version === "string" ? req.payload.script_version : null,
        refunded: d.result?.refunded === true,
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
    async requestItemStatuses(requestId) {
      const r = await admin.from("check_items").select("status").eq("request_id", requestId);
      if (r.error) throw new Error("db_error");
      return (r.data ?? []).map((x) => x.status);
    },
    async insertFeedback(row) {
      const r = await admin.from("feedback").insert(row);
      if (r.error) throw new Error("db_error");
    },
    async countFeedbackSince(userId, sinceIso) {
      const r = await admin.from("feedback").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", sinceIso);
      if (r.error) throw new Error("db_error");
      return r.count ?? 0;
    },
    async listFeedback(limit) {
      const r = await admin.from("feedback").select("id,route,kind,body,created_at").order("created_at", { ascending: false }).limit(limit);
      if (r.error) throw new Error("db_error");
      return r.data ?? [];
    },
    async insertTestEvent(row) {
      const r = await admin.from("test_events").insert(row);
      if (r.error) throw new Error("db_error");
    },
    async countTestEventsSince(userId, sinceIso) {
      const r = await admin.from("test_events").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("at", sinceIso);
      if (r.error) throw new Error("db_error");
      return r.count ?? 0;
    },
    async countAuditSince(actor, action, sinceIso) {
      const r = await admin.from("audit_events").select("id", { count: "exact", head: true }).eq("actor", actor).eq("action", action).gte("at", sinceIso);
      if (r.error) throw new Error("db_error");
      return r.count ?? 0;
    },
    async claimInvite(codeHash, userId, nowIso) {
      const r = await admin.from("invites").update({ used_by: userId, used_at: nowIso }).eq("code_hash", codeHash).is("used_at", null).gt("expires_at", nowIso).select("code_hash");
      if (r.error) throw new Error("db_error");
      return (r.data ?? []).length === 1;
    },
    async releaseInvite(codeHash, userId) {
      await admin.from("invites").update({ used_by: null, used_at: null }).eq("code_hash", codeHash).eq("used_by", userId);
    },
    async addTesterFromInvite(row) {
      const r = await admin.from("testers").insert(row);
      if (r.error) throw new Error("db_error");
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

// src/server/pay/provider.ts
var LiveKeyBlockedError = class extends Error {
  code = "LIVE_KEY_BLOCKED";
  constructor() {
    super("LIVE_KEY_BLOCKED");
    this.name = "LiveKeyBlockedError";
  }
};
var FAKE_FAIL_KEY = "fake_fail";
var fakeProvider = {
  name: "fake",
  async confirm({ paymentKey, amount }) {
    if (paymentKey === FAKE_FAIL_KEY) return { ok: false, code: "FAKE_DECLINED" };
    if (!paymentKey.startsWith("fake_") || !Number.isInteger(amount) || amount <= 0) return { ok: false, code: "FAKE_INVALID" };
    return { ok: true, paymentKey };
  },
  async cancel({ paymentKey, cancelAmount }) {
    if (paymentKey === FAKE_FAIL_KEY) return { ok: false, code: "FAKE_DECLINED" };
    if (!paymentKey.startsWith("fake_") || !Number.isInteger(cancelAmount) || cancelAmount <= 0) return { ok: false, code: "FAKE_INVALID" };
    return { ok: true };
  }
};
var TOSS_API = "https://api.tosspayments.com/v1/payments";
var tossCode = async (r) => {
  try {
    const b = await r.json();
    return typeof b.code === "string" && /^[A-Z0-9_]{1,64}$/.test(b.code) ? b.code : `HTTP_${r.status}`;
  } catch {
    return `HTTP_${r.status}`;
  }
};
function tossProvider(secretKey, fetchImpl = fetch) {
  const auth = `Basic ${btoa(`${secretKey}:`)}`;
  const post = (url, body) => fetchImpl(url, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(1e4)
  });
  return {
    name: "toss",
    async confirm({ orderId, paymentKey, amount }) {
      try {
        const r = await post(`${TOSS_API}/confirm`, { paymentKey, orderId, amount });
        if (!r.ok) return { ok: false, code: await tossCode(r) };
        return { ok: true, paymentKey };
      } catch {
        return { ok: false, code: "NETWORK" };
      }
    },
    async cancel({ paymentKey, cancelAmount, reason }) {
      try {
        const r = await post(`${TOSS_API}/${encodeURIComponent(paymentKey)}/cancel`, { cancelReason: reason, cancelAmount });
        if (!r.ok) return { ok: false, code: await tossCode(r) };
        return { ok: true };
      } catch {
        return { ok: false, code: "NETWORK" };
      }
    }
  };
}
function getProvider(env, fetchImpl) {
  const name = (env.PAYMENT_PROVIDER ?? "fake").trim() || "fake";
  if (name === "fake") return fakeProvider;
  if (name === "toss") {
    const key = env.TOSS_SECRET_KEY ?? "";
    if (!key.startsWith("test_")) throw new LiveKeyBlockedError();
    return tossProvider(key, fetchImpl);
  }
  throw new LiveKeyBlockedError();
}
function providerName(env) {
  try {
    return getProvider(env).name;
  } catch {
    return "blocked";
  }
}

// src/server/handlers/common.ts
function payProvider(deps) {
  try {
    return { ok: true, provider: (deps.pay ?? (() => fakeProvider))() };
  } catch {
    deps.log("pay.provider", { status: 503, blocked: true });
    return { ok: false, res: fail(503, "PAYMENT_BLOCKED") };
  }
}
async function testerGate(user, db, deps, event) {
  if (deps.h62bApproved || await db.isTester(user)) return null;
  deps.log(event, { status: 403 });
  return fail(403, "BETA_ONLY");
}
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

// src/lib/callScript.ts
function speakBandLabel(label) {
  return speakable(label);
}
function speakName(name) {
  return speakable(name.replace(/[(（]\s*/g, " ").replace(/\s*[)）]/g, " ").replace(/\//g, " "));
}
function speakable(text) {
  return text.replace(/\s*[(（][^()（）]*[)）]/g, "").replace(/[()（）]/g, " ").replace(/\s*[~～]\s*/g, "에서 ").replace(/\s*→\s*/g, " 그다음 ").replace(/\s*\/\s*/g, " 또는 ").replace(/㎡/g, "제곱미터").replace(/(\S)\+(?=\s|$|[.,?!])/g, "$1 이상").replace(/\+/g, " 더하기 ").replace(/[ \t]+/g, " ").replace(/ ([.,?!])/g, "$1").trim();
}
function splitQuestions(text) {
  const t = text.trim();
  if (!t) return [];
  const parts = t.match(/[^?？]+[?？]/g) ?? [];
  const rest = t.slice(parts.join("").length).trim();
  const out = parts.map((p) => p.trim()).filter(Boolean);
  if (rest) out.push(rest);
  return out.length ? out : [t];
}

// src/engine/shared/bandNames.ts
var BAND_NAME = {
  "10": "10평대",
  "20": "20평대",
  "30": "30평대",
  "40p": "40평대 이상",
  O1: "전용 25㎡ 미만",
  O2: "전용 25~40㎡",
  O3: "전용 40~60㎡",
  O4: "전용 60㎡ 이상"
};
var bandName = (band) => BAND_NAME[band] ?? band;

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
var questionDef = (id) => CHECK_TEXTS.questions.find((q) => q.id === id);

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
var TOGGLES = [
  { id: "budget", label: "예산 구간(1억 단위)", speakKey: "budget", defaultOn: false, locked: false },
  { id: "move_in", label: "입주 시기", speakKey: "moveIn", defaultOn: true, locked: false },
  { id: "use", label: "실거주 여부", speakKey: "use", defaultOn: true, locked: false },
  { id: "homes", label: "주택 수 구간", speakKey: null, defaultOn: false, locked: false },
  { id: "income", label: "소득", speakKey: "income", defaultOn: false, locked: true },
  { id: "assets", label: "자산(현금 원래 금액)", speakKey: "assets", defaultOn: false, locked: true },
  { id: "loan_product", label: "대출 상품", speakKey: "loanProducts", defaultOn: false, locked: true },
  { id: "deposit", label: "보증금", speakKey: "deposit", defaultOn: false, locked: true }
];
var LOCKED_SPEAK_KEYS = Object.keys(DEFAULT_SPEAK).filter((k) => !DEFAULT_SPEAK[k] && k !== "complex");
var budgetBandOf = (budgetMan) => typeof budgetMan === "number" && Number.isFinite(budgetMan) && budgetMan >= 0 ? Math.floor(budgetMan / 1e4) : null;
var USE_TEXT = {
  live: "직접 살 집을 찾고 있어요.",
  later: "나중에 들어가 살 집을 찾고 있어요.",
  rent: "세를 놓을 집을 찾고 있어요."
};
var HOMES_TEXT = {
  none: "지금 집은 없어요.",
  one_sell: "지금 집이 한 채 있어요.",
  one_keep: "지금 집이 한 채 있어요.",
  two_plus: "지금 집이 두 채 이상 있어요."
};
function toggleLines(profile, toggles, budgetMan) {
  return TOGGLES.map((t) => {
    if (t.locked) return { id: t.id, text: null, why: "locked" };
    const sentence = sentenceOf(t.id, profile, budgetMan);
    if (!toggles[t.id]) return { id: t.id, text: null, why: "off" };
    if (!sentence) return { id: t.id, text: null, why: "unconfirmed" };
    return { id: t.id, text: speakable(sentence), why: null };
  });
}
function sentenceOf(id, profile, budgetMan) {
  switch (id) {
    case "budget": {
      const b = budgetBandOf(budgetMan);
      if (b === null) return null;
      return b === 0 ? "예산은 1억 원 아래예요." : `예산은 ${b}억대예요.`;
    }
    case "move_in": {
      const v = profile.move_in_by;
      const m = v && /^(\d{4})-(\d{2})$/.exec(v);
      return m ? `${m[1]}년 ${Number(m[2])}월쯤 입주를 생각해요.` : null;
    }
    case "use":
      return profile.use ? USE_TEXT[profile.use] : null;
    case "homes":
      return profile.homes ? HOMES_TEXT[profile.homes] : null;
    default:
      return null;
  }
}

// src/engine/check/script.ts
var ask = (t) => /[?？]$/.test(t.trim()) ? t.trim() : `${t.trim().replace(/[.。]$/, "")}?`;
function buildCheckScript(input) {
  const T = CHECK_TEXTS.script;
  const lines = [];
  const push = (part, text) => {
    const t = part === "opening" ? text.trim() : speakable(text);
    if (t) lines.push({ part, text: t });
  };
  push("opening", T.opening.human);
  const place = `${speakName(input.cxName)}${input.areaBand ? ` ${speakBandLabel(bandName(input.areaBand))}` : ""}`;
  push("place", (input.areaBand ? T.place : T.place_no_band).replace("{place}", place));
  for (const l of toggleLines(input.profile, input.toggles, input.budgetMan)) if (l.text) push("conditions", l.text);
  if (input.questions.length) {
    push("questions", T.lead_questions);
    for (const q of input.questions) for (const one of splitQuestions(speakable(questionDef(q.id).script))) push("questions", ask(one));
  }
  push("closing", T.closing);
  return { version: T.version, lines };
}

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

// src/shared/scriptHashInput.ts
var SCRIPT_HASH_INPUT_VERSION = 1;
var HOMES_FROM_BAND = { "0": "none", "1": "one_keep", "2+": "two_plus" };
function profileFromFields(f) {
  const p = {};
  if (f.use) p.use = f.use;
  if (f.move_in_by) p.move_in_by = f.move_in_by;
  if (f.homes_band) p.homes = HOMES_FROM_BAND[f.homes_band];
  return p;
}
var budgetManFromBand = (band) => band === null ? null : Number(band) * 1e4;
function scriptHashInput(f, cxId) {
  const areaBand = f.area_band[cxId] ?? null;
  const s = buildCheckScript({
    cxName: "",
    areaBand,
    profile: profileFromFields(f),
    toggles: f.toggles,
    budgetMan: budgetManFromBand(f.budget_band),
    questions: f.questions.map((id) => ({ id, auto: false }))
  });
  return canonicalJson({ v: SCRIPT_HASH_INPUT_VERSION, version: f.script_version, cx_id: cxId, area_band: areaBand, lines: s.lines.filter((l) => l.part !== "place").map((l) => l.text) });
}
var cxScriptHash = (f, cxId) => sha256Hex(scriptHashInput(f, cxId));

// src/engine/check/payloadSchema.ts
import { z } from "zod";

// src/domain/checkQuestionIds.ts
var QUESTION_IDS = ["listing_exists", "asking_price", "floor", "move_in_date", "tenant", "move_in_ready"];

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

// src/server/generated/approved-scripts.json
var approved_scripts_default = [
  {
    version: "check-script-v1",
    hash: "8017cb1e6469523126e3586f4f1e91411bbdcef5496bc5e7f2be60dd2b498407"
  }
];

// src/server/approvedScripts.ts
var APPROVED_SCRIPTS = approved_scripts_default;
var scriptTemplateHash = (script = CHECK_TEXTS.script) => sha256Hex(canonicalJson(script));
function isApprovedScript(version, templateHash, list = APPROVED_SCRIPTS) {
  return list.length > 0 && list.some((x) => x.version === version && x.hash === templateHash);
}
async function requestScriptApproved(version, list = APPROVED_SCRIPTS) {
  if (version !== CHECK_TEXTS.script.version) return false;
  return isApprovedScript(version, await scriptTemplateHash(), list);
}

// src/server/rateLimit/index.ts
async function userKeyHash(userId) {
  const d = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(userId));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
var rateKey = async (feature, userId) => `rl:${feature}:${await userKeyHash(userId)}`;
function upstashRateLimiter(cfg, fetchFn = globalThis.fetch, timeoutMs = 1500) {
  const base = cfg.url.replace(/\/+$/, "");
  return {
    kind: "upstash",
    async hit(key, limit, windowSec) {
      const r = await fetchFn(`${base}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, String(windowSec), "NX"],
          ["TTL", key]
        ]),
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!r.ok) throw new Error(`upstash http ${r.status}`);
      const body = await r.json();
      const n = Array.isArray(body) ? body[0]?.result : void 0;
      const ttl = Array.isArray(body) ? body[2]?.result : void 0;
      if (typeof n !== "number" || body.some((x) => x?.error)) throw new Error("upstash shape");
      return { ok: n <= limit, remaining: Math.max(0, limit - n), resetSec: typeof ttl === "number" && ttl > 0 ? ttl : windowSec };
    }
  };
}
function dbRateLimiter(count, now) {
  return {
    kind: "db",
    async hit(_key, limit, windowSec) {
      const n = await count(new Date(now().getTime() - windowSec * 1e3).toISOString());
      return { ok: n < limit, remaining: Math.max(0, limit - n - 1), resetSec: windowSec };
    }
  };
}
function getRateLimiter(env, fetchFn) {
  const url = (env.UPSTASH_REDIS_REST_URL ?? "").trim();
  const token = (env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
  if (!url || !token || !/^https:\/\//.test(url)) return null;
  return upstashRateLimiter({ url, token }, fetchFn);
}
async function hitLimit(deps, opts) {
  if (deps.rateLimiter) {
    try {
      const r2 = await deps.rateLimiter.hit(await rateKey(opts.feature, opts.userId), opts.limit, opts.windowSec);
      return { ...r2, via: "upstash" };
    } catch {
      deps.log("ratelimit.fallback", { feature: opts.feature });
      await opts.audit("ratelimit.fallback").catch(() => {
      });
    }
  }
  const r = await dbRateLimiter(opts.dbCount, deps.now).hit("", opts.limit, opts.windowSec);
  return { ...r, via: "db" };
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
  if (!await requestScriptApproved(payload.script_version, deps.approvedScripts ?? APPROVED_SCRIPTS)) return fail(409, "SCRIPT_MISMATCH");
  if (payload.cx_ids.length < 1 || payload.cx_ids.length > CREATE_LIMITS.maxItems || new Set(payload.cx_ids).size !== payload.cx_ids.length) return fail(400, "BAD_PAYLOAD", { fields: ["cx_ids"] });
  if (payload.cx_ids.some((id) => !payload.script_hash[id]) || Object.keys(payload.script_hash).some((id) => !payload.cx_ids.includes(id))) return fail(400, "BAD_PAYLOAD", { fields: ["script_hash"] });
  if (Object.keys(payload.area_band).some((id) => !payload.cx_ids.includes(id))) return fail(400, "BAD_PAYLOAD", { fields: ["area_band"] });
  for (const id of payload.cx_ids) if (await cxScriptHash(payload, id) !== payload.script_hash[id]) return fail(409, "SCRIPT_MISMATCH");
  const now = deps.now();
  const payloadHash = await sha256Hex(canonicalJson(payload));
  const dup = await db.findRequestByHash(user.id, payloadHash, new Date(now.getTime() - CREATE_LIMITS.dedupeMinutes * 6e4).toISOString());
  if (dup) {
    deps.log("check.create", { status: 200, dedupe: true });
    return json(200, { id: dup.id, status: dup.status });
  }
  const rl = await hitLimit(deps, { feature: "check", userId: user.id, limit: CREATE_LIMITS.perHour, windowSec: 3600, dbCount: (since) => db.countRequestsSince(user.id, since), audit: (a2) => db.audit(null, a2, null) });
  if (!rl.ok) {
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

// src/engine/brokers/selectForCheck.ts
var CALL_LIMIT = { perDay: 1, perWeek: 3 };

// src/engine/calls/hours.ts
var SEOUL_OFFSET_MS = 9 * 3600 * 1e3;
function seoulParts(at) {
  const s = new Date(at.getTime() + SEOUL_OFFSET_MS);
  return { date: s.toISOString().slice(0, 10), weekday: s.getUTCDay(), minutes: s.getUTCHours() * 60 + s.getUTCMinutes() };
}
var OPEN = 10 * 60;
var CLOSE_WEEKDAY = 18 * 60 + 30;
var CLOSE_SATURDAY = 15 * 60;
var LUNCH_FROM = 12 * 60;
var LUNCH_TO = 13 * 60;
function checkBusinessHours(at, holidays) {
  const { date, weekday, minutes } = seoulParts(at);
  if (weekday === 0) return { ok: false, reason: "SUNDAY" };
  if (holidays.has(date)) return { ok: false, reason: "HOLIDAY" };
  if (minutes < OPEN) return { ok: false, reason: "BEFORE_OPEN" };
  if (minutes >= (weekday === 6 ? CLOSE_SATURDAY : CLOSE_WEEKDAY)) return { ok: false, reason: "AFTER_CLOSE" };
  if (minutes >= LUNCH_FROM && minutes < LUNCH_TO) return { ok: false, reason: "LUNCH" };
  return { ok: true };
}

// src/data/calls/holidays.json
var holidays_default = {
  _note: "npm run build:holidays가 만드는 자리. 아직 특일 정보를 받지 못함(공공데이터포털 코드 30, 2026-12-01) — 짐작한 날짜를 넣지 않는다.",
  status: "not_fetched",
  source: "한국천문연구원 특일 정보(공공데이터포털)",
  years: [],
  days: []
};

// src/data/calls/holidays-manual.json
var holidays_manual_default = {
  _note: "npm run build:holidays-manual이 data-src/holidays-manual.yaml로 만든 파일(손으로 고치지 않음)",
  status: "confirmed",
  confirmed_by: "위임(영현 지시 2026-12-01, Claude 기록)",
  confirmed_on: "2026-12-01",
  years: [
    2026,
    2027
  ],
  days: [
    {
      date: "2026-05-01",
      name: "노동절",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2026-07-17",
      name: "제헌절",
      kind: "holiday",
      confidence: "uncertain"
    },
    {
      date: "2026-12-25",
      name: "기독탄신일",
      kind: "holiday",
      confidence: "uncertain"
    },
    {
      date: "2027-01-01",
      name: "1월 1일",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-02-06",
      name: "설 연휴",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-02-07",
      name: "설날",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-02-08",
      name: "설 연휴",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-02-09",
      name: "설 연휴 대체공휴일",
      kind: "substitute",
      confidence: "certain"
    },
    {
      date: "2027-03-01",
      name: "3·1절",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-05-01",
      name: "노동절",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-05-03",
      name: "노동절 대체공휴일",
      kind: "substitute",
      confidence: "certain"
    },
    {
      date: "2027-05-05",
      name: "어린이날",
      kind: "holiday",
      confidence: "uncertain"
    },
    {
      date: "2027-05-13",
      name: "부처님오신날(음력 4월 8일 — 날짜 원문 확인 전)",
      kind: "holiday",
      confidence: "uncertain"
    },
    {
      date: "2027-06-06",
      name: "현충일",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-07-17",
      name: "제헌절",
      kind: "holiday",
      confidence: "uncertain"
    },
    {
      date: "2027-07-19",
      name: "제헌절 대체공휴일",
      kind: "substitute",
      confidence: "uncertain"
    },
    {
      date: "2027-08-15",
      name: "광복절",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-08-16",
      name: "광복절 대체공휴일",
      kind: "substitute",
      confidence: "certain"
    },
    {
      date: "2027-09-14",
      name: "추석 연휴",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-09-15",
      name: "추석",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-09-16",
      name: "추석 연휴",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-10-03",
      name: "개천절",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-10-04",
      name: "개천절 대체공휴일",
      kind: "substitute",
      confidence: "certain"
    },
    {
      date: "2027-10-09",
      name: "한글날",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-10-11",
      name: "한글날 대체공휴일",
      kind: "substitute",
      confidence: "certain"
    },
    {
      date: "2027-12-25",
      name: "기독탄신일",
      kind: "holiday",
      confidence: "certain"
    },
    {
      date: "2027-12-27",
      name: "기독탄신일 대체공휴일",
      kind: "substitute",
      confidence: "certain"
    }
  ],
  missing: [
    "2026년 12월 1일 전 공휴일(지난 날이라 통화 판단에 쓰지 않음) — 2026년 월력요항 원문을 찾지 못함. 남은 12월 25일은 uncertain으로 넣음",
    "2027년 어린이날(5월 5일)·부처님오신날 — 보도자료 본문에 날짜가 없어 uncertain으로 넣음(부처님오신날 날짜는 원문 표 확인 필요)"
  ]
};

// src/engine/calls/holidaySet.ts
var yearsOf = (declared, days) => new Set(declared && declared.length ? declared : days.map((d) => Number(d.date.slice(0, 4))));
function holidaySourceFrom(api, manual) {
  if (api && api.status !== "not_fetched" && api.days.length > 0) {
    return { kind: "api", set: new Set(api.days.map((d) => d.date)), years: yearsOf(api.years, api.days) };
  }
  if (manual && manual.days.length > 0) {
    return {
      kind: "manual",
      set: new Set(manual.days.map((d) => d.date)),
      confirmed: manual.status === "confirmed" && !!manual.confirmed_by,
      years: yearsOf(manual.years, manual.days)
    };
  }
  return { kind: "missing" };
}
function coversYear(src, date) {
  if (src.kind === "missing") return false;
  return !src.years || src.years.has(Number(date.slice(0, 4)));
}
function loadHolidaySource() {
  return holidaySourceFrom(holidays_default, holidays_manual_default);
}
function usableHolidaySet(src) {
  if (src.kind === "api") return src.set;
  if (src.kind === "manual" && src.confirmed) return src.set;
  return null;
}

// src/engine/calls/canPlaceCall.ts
var CALL_BLOCKS = [
  "CALLS_DISABLED",
  "NOT_IN_ALLOWLIST",
  "OUTSIDE_HOURS",
  "HOLIDAY",
  "HOLIDAY_DATA_MISSING",
  "BROKER_OPTED_OUT",
  "BROKER_DAILY_CAP",
  "BROKER_WEEKLY_CAP",
  "SCRIPT_HASH_MISMATCH",
  "NO_CONSENT",
  "NOT_PAID",
  "ITEM_DONE"
];
var DEFAULT_CALL_FLAGS = { callsEnabled: false, allowlistOnly: true };
var REQUIRED_CONSENTS = ["server_store", "call_proxy"];
var ITEM_DONE_RULE = { answered: 2, attempted: 4 };
function normalizePhone(p) {
  const d = p.replace(/\D/g, "");
  return d.startsWith("82") ? `0${d.slice(2)}` : d;
}
var DAY_MS = 864e5;
function mondayOf(date) {
  const t = Date.parse(`${date}T00:00:00Z`);
  const wd = new Date(t).getUTCDay();
  const back = (wd + 6) % 7;
  return new Date(t - back * DAY_MS).toISOString().slice(0, 10);
}
function countCalls(callTimes, now) {
  const n = seoulParts(now).date;
  const nm = mondayOf(n);
  let today = 0;
  let week = 0;
  for (const t of callTimes) {
    const d = seoulParts(t).date;
    if (d > n) continue;
    if (d === n) today += 1;
    if (mondayOf(d) === nm) week += 1;
  }
  return { today, week };
}
function canPlaceCall(input) {
  const blocks = [];
  const phone = normalizePhone(input.broker.phone);
  if (!input.flags.callsEnabled) blocks.push("CALLS_DISABLED");
  if (input.flags.allowlistOnly && !input.allowlist.has(phone)) blocks.push("NOT_IN_ALLOWLIST");
  const set = coversYear(input.holidays, seoulParts(input.now).date) ? usableHolidaySet(input.holidays) : null;
  const hours = checkBusinessHours(input.now, set ?? /* @__PURE__ */ new Set());
  if (!hours.ok) blocks.push(hours.reason === "HOLIDAY" ? "HOLIDAY" : "OUTSIDE_HOURS");
  if (!set) blocks.push("HOLIDAY_DATA_MISSING");
  if (input.optOut.has(input.broker.reg_no) || phone && input.optOut.has(phone)) blocks.push("BROKER_OPTED_OUT");
  if (input.counts.today >= CALL_LIMIT.perDay) blocks.push("BROKER_DAILY_CAP");
  if (input.counts.week >= CALL_LIMIT.perWeek) blocks.push("BROKER_WEEKLY_CAP");
  if (!input.scriptHash || input.scriptHash !== input.request.approvedScriptHash) blocks.push("SCRIPT_HASH_MISMATCH");
  if (!REQUIRED_CONSENTS.every((c) => input.request.consents.includes(c))) blocks.push("NO_CONSENT");
  if (!input.request.paid) blocks.push("NOT_PAID");
  if (input.itemState.answered >= ITEM_DONE_RULE.answered || input.itemState.attempted >= ITEM_DONE_RULE.attempted) blocks.push("ITEM_DONE");
  const sorted = CALL_BLOCKS.filter((b) => blocks.includes(b));
  return sorted.length ? { ok: false, blocks: sorted } : { ok: true };
}

// src/engine/calls/itemProgress.ts
function itemProgress(records, selected, optOut = /* @__PURE__ */ new Set()) {
  const called = new Set(records.map((r) => r.reg_no));
  const answered = new Set(records.filter((r) => r.outcome === "answered").map((r) => r.reg_no)).size;
  const attempted = called.size;
  const skip = /* @__PURE__ */ new Set([...optOut, ...records.filter((r) => r.outcome === "opt_out" || r.outcome === "wrong_number").map((r) => r.reg_no)]);
  if (answered >= ITEM_DONE_RULE.answered) return { answered, attempted, done: true, next: null, reason: "answered_enough" };
  if (attempted >= ITEM_DONE_RULE.attempted) return { answered, attempted, done: true, next: null, reason: "attempted_enough" };
  const next = selected.find((b) => !called.has(b.reg_no) && !skip.has(b.reg_no))?.reg_no ?? null;
  if (next === null) return { answered, attempted, done: true, next: null, reason: "no_more_brokers" };
  return { answered, attempted, done: false, next, reason: "in_progress" };
}

// src/engine/calls/resultSchema.ts
import { z as z2 } from "zod";
var OUTCOMES = ["answered", "no_answer", "busy", "refused", "wrong_number", "opt_out", "callback"];
var LISTING_COUNT_BANDS = ["1", "2-3", "4+"];
var FLOOR_BANDS = ["low", "mid", "high"];
var TENANT_STATUSES = ["none", "tenant", "owner_living", "unknown"];
var AREA_BAND_CODES = Object.keys(BAND_NAME);
var ASKING_MIN_WON = 1e8;
var ASKING_MAX_WON = 3e10;
var VISIT_SLOTS_MAX = 200;
var MEMO_MAX = 500;
var SEOUL_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?\+09:00$/;
var RESULT_ERRORS = {
  notAnsweredFields: "응답하지 않은 통화에는 매물·호가·층·입주·세입자를 적지 않아요",
  minMax: "호가 아래쪽이 위쪽보다 커요",
  readback: "복창 확인이 필요해요",
  noListingAsking: "매물이 없다고 했으면 호가·개수를 적지 않아요",
  askingRange: "호가가 1억 원 미만이거나 300억 원을 넘어요. 단위를 확인해 주세요"
};
var won = z2.number().int().nonnegative().nullable();
var Base = z2.strictObject({
  outcome: z2.enum(OUTCOMES),
  listing_exists: z2.enum(["yes", "no", "unknown"]),
  listing_count_band: z2.enum(LISTING_COUNT_BANDS).nullable(),
  asking_min: won,
  asking_max: won,
  asking_readback_ok: z2.boolean(),
  floor_band: z2.enum(FLOOR_BANDS).nullable(),
  move_in_from: z2.union([z2.literal("now"), z2.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]).nullable(),
  tenant_status: z2.enum(TENANT_STATUSES),
  visit_slots: z2.string().max(VISIT_SLOTS_MAX).nullable(),
  contact_share_ok: z2.boolean().nullable(),
  memo: z2.string().max(MEMO_MAX).nullable(),
  duration_sec: z2.number().int().nonnegative(),
  area_band: z2.enum(AREA_BAND_CODES),
  called_at: z2.string().regex(SEOUL_ISO),
  source: z2.enum(["human", "ai"])
});
var CallResultSchema = Base.superRefine((r, ctx) => {
  const issue = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
  if (r.outcome !== "answered") {
    const filled = [
      ["listing_exists", r.listing_exists !== "unknown"],
      ["listing_count_band", r.listing_count_band !== null],
      ["asking_min", r.asking_min !== null],
      ["asking_max", r.asking_max !== null],
      ["floor_band", r.floor_band !== null],
      ["move_in_from", r.move_in_from !== null],
      ["tenant_status", r.tenant_status !== "unknown"]
    ];
    for (const [k, bad] of filled) if (bad) issue(k, RESULT_ERRORS.notAnsweredFields);
  }
  const hasAsking = r.asking_min !== null || r.asking_max !== null;
  if (r.asking_min !== null && r.asking_max !== null && r.asking_min > r.asking_max) issue("asking_max", RESULT_ERRORS.minMax);
  if (r.listing_exists === "no" && (hasAsking || r.listing_count_band !== null)) issue("listing_exists", RESULT_ERRORS.noListingAsking);
  for (const k of ["asking_min", "asking_max"]) {
    const v = r[k];
    if (v !== null && (v < ASKING_MIN_WON || v > ASKING_MAX_WON)) issue(k, RESULT_ERRORS.askingRange);
  }
  if (hasAsking && !r.asking_readback_ok) issue("asking_readback_ok", RESULT_ERRORS.readback);
}).transform((r) => {
  const lo = r.asking_min ?? r.asking_max;
  const hi = r.asking_max ?? r.asking_min;
  return { ...r, asking_min: lo, asking_max: hi };
});
function parseCallResult(input) {
  const r = CallResultSchema.safeParse(input);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, errors: r.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message })) };
}

// src/engine/verification/level.ts
var VERIFY_RULES = {
  priceGapRatio: 0.1,
  staleHours: 72,
  /** 하한보다 이 % 넘게 낮으면 below_15 */
  belowPct: 15,
  l2MinYes: 2
};
var ms = (iso) => Date.parse(iso);
var rep = (c) => c.asking_min !== null && c.asking_max !== null ? Math.round((c.asking_min + c.asking_max) / 2) : null;
var within = (a, b) => (Math.max(a, b) - Math.min(a, b)) * 10 <= Math.min(a, b);
function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}
function latestPerBroker(calls) {
  const by = /* @__PURE__ */ new Map();
  for (const c of calls) {
    const p = by.get(c.reg_no);
    if (!p || ms(c.called_at) > ms(p.called_at)) by.set(c.reg_no, c);
  }
  return [...by.values()];
}
function priceBandOf(estimate) {
  if (!estimate) return null;
  if (estimate.kind === "estimate") return { low: estimate.low80 * 1e4, high: estimate.high80 * 1e4 };
  if (estimate.kind === "trades") return { low: estimate.median * 1e4, high: estimate.median * 1e4 };
  return null;
}
function verifyItem(input) {
  const latest = latestPerBroker(input.results);
  const answered = latest.filter((c) => c.outcome === "answered");
  const yes = answered.filter((c) => c.listing_exists === "yes");
  const no = answered.filter((c) => c.listing_exists === "no");
  const counts = { attempted: latest.length, answered: answered.length, yes: yes.length, no: no.length };
  const notes = [];
  const byBand = /* @__PURE__ */ new Map();
  for (const c of yes) {
    const r = rep(c);
    if (r === null) continue;
    const arr = byBand.get(c.area_band) ?? [];
    arr.push(r);
    byBand.set(c.area_band, arr);
  }
  let pair = false;
  let gap = false;
  for (const reps of byBand.values()) {
    const s = [...reps].sort((a, b) => a - b);
    for (let i = 1; i < s.length; i++) if (within(s[i - 1], s[i])) pair = true;
    if (s.length >= VERIFY_RULES.l2MinYes && !within(s[0], s[s.length - 1])) gap = true;
  }
  if (yes.some((c) => rep(c) === null)) notes.push("yes_without_asking");
  const visit = yes.some((c) => !!c.visit_slots?.trim());
  let level = "L0";
  if (yes.length >= 1) level = "L1";
  if (pair) level = visit ? "L3" : "L2";
  if (level === "L1" && visit) notes.push("visit_without_l2");
  let consistency;
  if (answered.length === 0) consistency = "none";
  else if (yes.length && no.length) consistency = "mixed_availability";
  else if (gap) consistency = "price_gap";
  else if (yes.length + no.length <= 1) consistency = "single";
  else consistency = "consistent";
  const latestAt = answered.reduce((m, c) => m === null || ms(c.called_at) > ms(m) ? c.called_at : m, null);
  const freshness = latestAt !== null && input.now.getTime() - ms(latestAt) > VERIFY_RULES.staleHours * 36e5 ? "stale" : "fresh";
  const med = median(yes.map(rep).filter((x) => x !== null));
  const band = priceBandOf(input.estimate);
  let price_position = "unknown";
  if (med !== null && band) {
    if (med > band.high) price_position = "above";
    else if ((band.low - med) * 100 > band.low * VERIFY_RULES.belowPct) price_position = "below_15";
    else price_position = "in_range";
  }
  const refund = answered.length === 0;
  const next = [];
  if (refund) next.push("refund");
  if (yes.length) next.push("call_directly");
  if (visit) next.push("visit_memo");
  if (price_position === "below_15") next.push("recheck_condition");
  if (answered.length > 0 && yes.length === 0 || freshness === "stale" || price_position === "below_15") next.push("recheck_2w");
  return { level, consistency, freshness, price_position, next_actions: next, refund, counts, median_asking: med, latest_answer_at: latestAt, notes };
}

// src/server/handlers/opsCallResult.ts
var MANUAL_TOLERATED = ["CALLS_DISABLED"];
var requestDone = (statuses) => statuses.length > 0 && statuses.every((s) => s === "done" || s === "unreachable" || s === "skipped");
var HASH2 = /^[0-9a-f]{64}$/;
function publicVerify(v) {
  const { level, consistency, freshness, price_position, next_actions, refund, counts, median_asking, latest_answer_at } = v;
  return { level, consistency, freshness, price_position, next_actions, refund, counts, median_asking, latest_answer_at };
}
async function handleOpsCallResult(req, deps, env = { allowlist: [] }) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!await db.isOperator(user.id)) return fail(404, "NOT_FOUND");
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b)) return fail(400, "BAD_BODY");
  const extra = Object.keys(b).filter((k) => !["item_id", "broker_id", "script_hash", "result"].includes(k));
  if (extra.length || typeof b.item_id !== "string" || typeof b.broker_id !== "string" || typeof b.script_hash !== "string" || !HASH2.test(b.script_hash)) {
    return fail(400, "BAD_BODY", { fields: extra.length ? extra.sort() : ["item_id", "broker_id", "script_hash"] });
  }
  const parsed = parseCallResult(b.result);
  if (!parsed.ok) return fail(400, "BAD_RESULT", { fields: [...new Set(parsed.errors.map((e) => e.path))].sort() });
  const result = parsed.value;
  const item = await db.getOpsItem(b.item_id);
  if (!item) return fail(404, "NO_ITEM");
  if (item.refunded) return fail(409, "ITEM_REFUNDED");
  if (!item.script_version || !await requestScriptApproved(item.script_version, deps.approvedScripts ?? APPROVED_SCRIPTS)) return fail(409, "SCRIPT_MISMATCH");
  const broker = await db.getBroker(b.broker_id);
  if (!broker) return fail(404, "NO_BROKER");
  if (!broker.is_test) return fail(400, "NOT_TEST_BROKER");
  const now = deps.now();
  const logs = await db.itemCallLogs(item.id);
  const records = logs.map((l) => ({ reg_no: l.broker_id, outcome: l.outcome, called_at: l.placed_at }));
  const optOut = new Set(broker.opted_out ? [broker.id] : []);
  const before = itemProgress(records, [{ reg_no: broker.id }], optOut);
  const testBrokers = await db.listTestBrokers();
  const allow = /* @__PURE__ */ new Set([...env.allowlist.map(normalizePhone), ...testBrokers.map((x) => normalizePhone(x.phone))]);
  const check = canPlaceCall({
    now,
    flags: DEFAULT_CALL_FLAGS,
    allowlist: allow,
    broker: { reg_no: broker.id, phone: broker.phone },
    optOut,
    counts: countCalls((await db.brokerCallTimes(broker.id)).map((t) => new Date(t)), now),
    holidays: loadHolidaySource(),
    request: { paid: item.order_status === "paid" || item.order_status === "partial_refund", consents: item.consents, approvedScriptHash: item.approved_script_hash ?? "" },
    scriptHash: b.script_hash,
    itemState: { answered: before.answered, attempted: before.attempted }
  });
  const blocking = check.ok ? [] : check.blocks.filter((x) => !MANUAL_TOLERATED.includes(x));
  if (blocking.length) {
    deps.log("ops.call-result", { status: 409, blocks: blocking });
    return fail(409, "BLOCKED", { blocks: blocking });
  }
  await db.insertCallLog({ item_id: item.id, broker_id: broker.id, operator_id: user.id, outcome: result.outcome, result, script_hash: b.script_hash, placed_at: now.toISOString() });
  const all = [...records, { reg_no: broker.id, outcome: result.outcome, called_at: result.called_at }];
  const prog = itemProgress(all, testBrokers.map((x) => ({ reg_no: x.id })), new Set(testBrokers.filter((x) => x.opted_out).map((x) => x.id)));
  const verifyCalls = [...logs.map((l) => ({ ...l.result, reg_no: l.broker_id })), { ...result, reg_no: broker.id }];
  const v = verifyItem({ results: verifyCalls, estimate: null, now });
  const status = !prog.done ? "calling" : prog.answered > 0 ? "done" : "unreachable";
  await db.updateItem(item.id, { status, level: v.level, result: publicVerify(v) });
  const statuses = await db.requestItemStatuses(item.request_id);
  let requestStatus = item.request_status;
  if (requestDone(statuses)) requestStatus = "done";
  else if (item.request_status === "paid") requestStatus = "in_progress";
  if (requestStatus !== item.request_status) await db.setRequestStatus(item.request_id, requestStatus);
  await db.audit(user.id, "ops.call-result", item.id);
  deps.log("ops.call-result", { status: 200 });
  return json(200, { item_status: status, level: v.level, request_status: requestStatus });
}

// src/server/handlers/opsBrokers.ts
async function handleOpsBrokers(req, deps) {
  if (req.method !== "GET") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  if (!await a.db.isOperator(a.user.id)) return fail(404, "NOT_FOUND");
  const now = deps.now();
  const brokers = await a.db.listTestBrokers();
  const rows = await Promise.all(
    brokers.map(async (b) => ({
      id: b.id,
      office_name: b.office_name,
      phone: b.phone,
      opted_out: b.opted_out,
      counts: countCalls((await a.db.brokerCallTimes(b.id)).map((t) => new Date(t)), now)
    }))
  );
  return json(200, { brokers: rows });
}

// src/data/pay/pricing.json
var pricing_default = {
  version: "draft-2026-12-02",
  currency: "KRW",
  unit_price_per_item: 4900,
  max_items: 5,
  refund: {
    zero_response: "full_item",
    other: "none"
  }
};

// src/server/pay/pricing.ts
var PRICING = pricing_default;
function amountFor(count, pricing = PRICING) {
  if (!Number.isInteger(count) || count < 1) return { ok: false, code: "NO_ITEMS" };
  if (count > pricing.max_items) return { ok: false, code: "TOO_MANY_ITEMS" };
  return { ok: true, amount: count * pricing.unit_price_per_item, count };
}
var orderNameFor = (count) => `확인 요청 ${count}건`;

// src/server/handlers/pay.ts
var PAY_LIMITS = { ordersPerHour: 10 };
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var ORDER_ID = /^pb_[A-Za-z0-9]{32}$/;
var PAYMENT_KEY = /^[A-Za-z0-9_-]{1,200}$/;
var ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function newProviderOrderId(rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const b = rand(32);
  let s = "";
  for (let i = 0; i < 32; i++) s += ALNUM[b[i] % ALNUM.length];
  return `pb_${s}`;
}
var orderOut = (o, deps) => ({
  orderId: o.provider_order_id,
  amount: o.amount_krw,
  orderName: orderNameFor(o.amount_krw / PRICING.unit_price_per_item),
  provider: o.provider,
  ...o.provider === "toss" && deps.tossClientKey?.startsWith("test_") ? { clientKey: deps.tossClientKey } : {}
});
async function handleCreateOrder(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  const gate = await testerGate(user, db, deps, "pay.create-order");
  if (gate) return gate;
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b) || Object.keys(b).some((k) => k !== "request_id") || typeof b.request_id !== "string" || !UUID.test(b.request_id)) {
    return fail(400, "BAD_BODY", { fields: ["request_id"] });
  }
  const r = await db.getPayRequest(user.id, b.request_id);
  if (!r) return fail(404, "NO_REQUEST");
  if (r.status !== "submitted") return fail(409, "NOT_SUBMITTED");
  const amt = amountFor(r.billable_items);
  if (!amt.ok) return fail(409, amt.code);
  const existing = await db.findActiveOrder(r.id);
  if (existing) {
    if (existing.status !== "created") return fail(409, "NOT_SUBMITTED");
    deps.log("pay.create-order", { status: 200, reuse: true });
    return json(200, orderOut(existing, deps));
  }
  const rl = await hitLimit(deps, { feature: "order", userId: user.id, limit: PAY_LIMITS.ordersPerHour, windowSec: 3600, dbCount: (since) => db.countOrdersSince(user.id, since), audit: (a2) => db.audit(null, a2, null) });
  if (!rl.ok) {
    deps.log("pay.create-order", { status: 429 });
    return fail(429, "RATE_LIMITED");
  }
  const p = payProvider(deps);
  if (!p.ok) return p.res;
  try {
    const o = await db.insertOrder({ request_id: r.id, user_id: user.id, provider_order_id: newProviderOrderId(), amount_krw: amt.amount, provider: p.provider.name, is_test: true });
    await db.audit(user.id, "pay.create-order", o.id);
    deps.log("pay.create-order", { status: 201, items: amt.count });
    return json(201, orderOut(o, deps));
  } catch {
    deps.log("pay.create-order", { status: 500 });
    return fail(500, "SERVER_ERROR");
  }
}
async function handleConfirm(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  const gate = await testerGate(user, db, deps, "pay.confirm");
  if (gate) return gate;
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b) || Object.keys(b).some((k) => !["orderId", "paymentKey", "amount"].includes(k)) || typeof b.orderId !== "string" || !ORDER_ID.test(b.orderId) || typeof b.paymentKey !== "string" || !PAYMENT_KEY.test(b.paymentKey) || typeof b.amount !== "number" || !Number.isInteger(b.amount)) {
    return fail(400, "BAD_BODY", { fields: ["orderId", "paymentKey", "amount"] });
  }
  const order = await db.getOrderByProviderId(b.orderId);
  if (!order || order.user_id !== user.id) return fail(404, "NO_ORDER");
  if (b.amount !== order.amount_krw) {
    await db.audit(user.id, "pay.amount_mismatch", order.id);
    deps.log("pay.confirm", { status: 400, mismatch: true });
    return fail(400, "AMOUNT_MISMATCH");
  }
  if (order.status === "paid" || order.status === "partial_refund") return json(200, { ok: true, status: "paid", request_id: order.request_id });
  if (order.status !== "created") return fail(409, "ORDER_NOT_PENDING");
  const p = payProvider(deps);
  if (!p.ok) return p.res;
  if (p.provider.name !== order.provider) return fail(409, "PROVIDER_MISMATCH");
  const res = await p.provider.confirm({ orderId: order.provider_order_id, paymentKey: b.paymentKey, amount: order.amount_krw });
  if (!res.ok) {
    await db.markOrderFailed(order.id).catch(() => {
    });
    await db.audit(user.id, "pay.failed", order.id).catch(() => {
    });
    deps.log("pay.confirm", { status: 402, code: res.code });
    return json(402, { ok: false, code: res.code });
  }
  try {
    await db.markOrderPaid(order, res.paymentKey, deps.now().toISOString());
    await db.audit(user.id, "pay.paid", order.id);
  } catch {
    await db.audit(user.id, "pay.reconcile_needed", order.id).catch(() => {
    });
    deps.log("pay.confirm", { status: 500, reconcile: true });
    return fail(500, "SERVER_ERROR");
  }
  deps.log("pay.confirm", { status: 200 });
  return json(200, { ok: true, status: "paid", request_id: order.request_id });
}

// src/server/handlers/opsRefund.ts
var UUID2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function handleOpsRefund(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!await db.isOperator(user.id)) return fail(404, "NOT_FOUND");
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b) || Object.keys(b).some((k) => k !== "item_id" && k !== "reason") || typeof b.item_id !== "string" || !UUID2.test(b.item_id) || typeof b.reason !== "string" || !b.reason.trim() || b.reason.length > 200) {
    return fail(400, "BAD_BODY", { fields: ["item_id", "reason"] });
  }
  const ctx = await db.getRefundContext(b.item_id);
  if (!ctx) return fail(404, "NO_ITEM");
  if (ctx.item.result?.refund !== true) return fail(409, "NOT_REFUNDABLE");
  const order = ctx.order;
  if (!order || order.status !== "paid" && order.status !== "partial_refund" || !order.provider_payment_key) return fail(409, "NOT_PAID");
  if (ctx.item_refunded) return fail(409, "ALREADY_REFUNDED");
  const amount = Math.min(PRICING.unit_price_per_item, order.amount_krw - ctx.refunded_krw);
  if (amount <= 0) return fail(409, "ALREADY_REFUNDED");
  const p = payProvider(deps);
  if (!p.ok) return p.res;
  if (p.provider.name !== order.provider) return fail(409, "PROVIDER_MISMATCH");
  const c = await p.provider.cancel({ paymentKey: order.provider_payment_key, cancelAmount: amount, reason: b.reason.trim() });
  if (!c.ok) {
    deps.log("ops.refund", { status: 502, code: c.code });
    return fail(502, "REFUND_FAILED", { code: c.code });
  }
  const total = ctx.refunded_krw + amount;
  const full = total >= order.amount_krw;
  try {
    await db.insertRefund({ order_id: order.id, item_id: ctx.item.id, amount_krw: amount, reason: b.reason.trim(), operator_id: user.id });
    await db.updateItem(ctx.item.id, { status: ctx.item.status, level: ctx.item.level, result: { ...ctx.item.result, refunded: true } });
    await db.setOrderStatus(order.id, full ? "refunded" : "partial_refund");
    if (full) await db.setRequestStatus(order.request_id, "refunded");
    await db.audit(user.id, "ops.refund", ctx.item.id);
  } catch {
    await db.audit(user.id, "pay.reconcile_needed", order.id).catch(() => {
    });
    deps.log("ops.refund", { status: 500, reconcile: true });
    return fail(500, "SERVER_ERROR");
  }
  deps.log("ops.refund", { status: 200, full });
  return json(200, { ok: true, order_status: full ? "refunded" : "partial_refund", amount });
}

// src/shared/feedback.ts
var FEEDBACK_KINDS = ["confusing", "wrong_info", "error", "liked", "other"];
var FEEDBACK_MAX = 500;
var FEEDBACK_PER_HOUR = 20;
var FEEDBACK_MASK = "[가림]";
function cleanRoute(raw) {
  if (typeof raw !== "string") return null;
  const p = raw.split(/[?#]/)[0].trim();
  if (!p.startsWith("/") || p.startsWith("//") || p.length > 200 || /[\s\\]/.test(p)) return null;
  return p;
}
var EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g;
var PHONE = /(?:\+?82[-.\s]?)?0?1[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g;
function maskFeedbackBody(body) {
  return body.replace(EMAIL, FEEDBACK_MASK).replace(PHONE, FEEDBACK_MASK);
}

// src/server/handlers/feedback.ts
var FEEDBACK_LIST_LIMIT = 200;
async function handleFeedback(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!await db.isTester(user)) {
    deps.log("feedback", { status: 403 });
    return fail(403, "TESTER_ONLY");
  }
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b)) return fail(400, "BAD_BODY", { fields: ["(본문)"] });
  const bad = Object.keys(b).filter((k) => !["route", "kind", "body"].includes(k));
  const route = cleanRoute(b.route);
  if (!route) bad.push("route");
  if (typeof b.kind !== "string" || !FEEDBACK_KINDS.includes(b.kind)) bad.push("kind");
  const text = typeof b.body === "string" ? b.body.trim() : "";
  if (!text || text.length > FEEDBACK_MAX) bad.push("body");
  if (bad.length) return fail(400, "BAD_BODY", { fields: [...new Set(bad)].sort() });
  const rl = await hitLimit(deps, { feature: "feedback", userId: user.id, limit: FEEDBACK_PER_HOUR, windowSec: 3600, dbCount: (since) => db.countFeedbackSince(user.id, since), audit: (a2) => db.audit(null, a2, null) });
  if (!rl.ok) {
    deps.log("feedback", { status: 429 });
    return fail(429, "RATE_LIMITED");
  }
  await db.insertFeedback({ user_id: user.id, route, kind: b.kind, body: maskFeedbackBody(text) });
  deps.log("feedback", { status: 201 });
  return json(201, { ok: true });
}
async function handleOpsFeedback(req, deps) {
  if (req.method !== "GET") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  if (!await a.db.isOperator(a.user.id)) return fail(404, "NOT_FOUND");
  const rows = await a.db.listFeedback(FEEDBACK_LIST_LIMIT);
  deps.log("ops.feedback", { status: 200, n: rows.length });
  return json(200, { feedback: rows });
}

// src/server/log.ts
var SENSITIVE_KEY = /payload|budget|price|phone|email|token|authorization|contact|password|secret|key|amount|asking|paymentKey|provider_payment_key/i;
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
  return s.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]").replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[A-Za-z]{2,}/g, "[email]").replace(/\b0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, "[phone]").replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[jwt]").replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[key]").replace(/\b(fake|tgen)_[A-Za-z0-9_-]{4,}/g, "[paykey]").replace(/\b(test|live)_(sk|ck|gck|gsk)_[A-Za-z0-9_-]+/g, "[paykey]");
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

// src/server/health.ts
var SERVER_BUNDLE_VERSION = true ? "b1cad8cbe4bc" : "dev";
function buildOf(env) {
  const v = env.VERCEL_GIT_COMMIT_SHA ?? "";
  return /^[0-9a-f]{7,40}$/i.test(v) ? v.slice(0, 7).toLowerCase() : "local";
}
function healthBody(env) {
  return {
    ok: true,
    serverEnabled: serverEnabled(env) && supabaseAdminFrom(env) !== null,
    provider: providerName(env),
    bundleVersion: SERVER_BUNDLE_VERSION,
    build: buildOf(env)
  };
}
function handleHealth(req, env) {
  if (req.method !== "GET" && req.method !== "HEAD") return json(405, { error: "METHOD_NOT_ALLOWED" });
  return json(200, healthBody(env));
}

// src/shared/testEvents.ts
var TEST_EVENTS = [
  "start_open",
  "start_done",
  "list_open",
  "list_tab",
  "complex_open",
  "cart_add",
  "cart_remove",
  "check_step_1",
  "check_step_2",
  "check_step_3",
  "check_step_4",
  "check_step_5",
  "check_submit",
  "pay_open",
  "pay_done",
  "report_open",
  "feedback_open",
  "feedback_sent"
];
var isTestEvent = (x) => typeof x === "string" && TEST_EVENTS.includes(x);
var TEST_EVENTS_UNTIL_DEFAULT = "2027-01-10";
var TEST_EVENTS_PER_MIN = 30;
function testEventsUntil(envValue) {
  const v = (envValue ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && v < TEST_EVENTS_UNTIL_DEFAULT ? v : TEST_EVENTS_UNTIL_DEFAULT;
}
var seoulDate = (d) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 10);
var testEventsOpen = (now, until) => seoulDate(now) <= until;
var isSessionId = (x) => typeof x === "string" && /^[a-z0-9-]{8,64}$/.test(x);

// src/shared/invite.ts
var INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
var INVITE_LEN = 10;
var INVITE_PER_HOUR = 5;
function normalizeInvite(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.toUpperCase().replace(/[\s-]/g, "");
  if (s.length !== INVITE_LEN) return null;
  for (const c of s) if (!INVITE_ALPHABET.includes(c)) return null;
  return s;
}
async function inviteHash(normalized) {
  const d = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`propedia-invite:v1:${normalized}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// src/server/handlers/testOps.ts
async function handleTestEvent(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  if (!testEventsOpen(deps.now(), deps.testEventsUntil ?? "2027-01-10")) return fail(410, "TEST_PERIOD_OVER");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!await db.isTester(user)) {
    deps.log("test-event", { status: 403 });
    return fail(403, "TESTER_ONLY");
  }
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  if (!b || typeof b !== "object" || Array.isArray(b)) return fail(400, "BAD_BODY", { fields: ["(본문)"] });
  const bad = Object.keys(b).filter((k) => !["session_id", "event", "route"].includes(k));
  if (!isSessionId(b.session_id)) bad.push("session_id");
  if (!isTestEvent(b.event)) bad.push("event");
  const route = cleanRoute(b.route);
  if (!route) bad.push("route");
  if (bad.length) return fail(400, "BAD_BODY", { fields: [...new Set(bad)].sort() });
  const rl = await hitLimit(deps, { feature: "event", userId: user.id, limit: TEST_EVENTS_PER_MIN, windowSec: 60, dbCount: (since) => db.countTestEventsSince(user.id, since), audit: (x) => db.audit(null, x, null) });
  if (!rl.ok) return fail(429, "RATE_LIMITED");
  await db.insertTestEvent({ user_id: user.id, session_id: b.session_id, event: b.event, route });
  return json(201, { ok: true });
}
async function handleInviteRedeem(req, deps) {
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value;
  const code = b && typeof b === "object" && !Array.isArray(b) && Object.keys(b).every((k) => k === "code") ? normalizeInvite(b.code) : null;
  if (!code) return fail(400, "BAD_BODY", { fields: ["code"] });
  const now = deps.now();
  const rl = await hitLimit(deps, {
    feature: "invite",
    userId: user.id,
    limit: INVITE_PER_HOUR,
    windowSec: 3600,
    dbCount: (since) => db.countAuditSince(user.id, "invite.attempt", since),
    audit: (x) => db.audit(null, x, null)
  });
  await db.audit(user.id, "invite.attempt", null);
  if (!rl.ok) {
    deps.log("invite.redeem", { status: 429 });
    return fail(429, "RATE_LIMITED");
  }
  if (await db.isTester(user)) return fail(409, "ALREADY_TESTER");
  const hash = await inviteHash(code);
  if (!await db.claimInvite(hash, user.id, now.toISOString())) {
    deps.log("invite.redeem", { status: 400 });
    return fail(400, "INVALID_CODE");
  }
  const sub = kakaoSubsOf(user.identities)[0] ?? null;
  try {
    await db.addTesterFromInvite({ kakao_sub: sub, email: sub ? null : user.email, note: "invite" });
  } catch {
    await db.releaseInvite(hash, user.id).catch(() => {
    });
    deps.log("invite.redeem", { status: 500 });
    return fail(500, "SERVER_ERROR");
  }
  await db.audit(user.id, "invite.redeem", null);
  deps.log("invite.redeem", { status: 201 });
  return json(201, { ok: true });
}

// src/server/entry.ts
function depsFromEnv(env) {
  const admin = serverEnabled(env) ? supabaseAdminFrom(env) : null;
  const ck = (env.TOSS_CLIENT_KEY ?? "").trim();
  return { db: admin ? supabaseDb(admin) : null, now: () => /* @__PURE__ */ new Date(), log: serverLog, h62bApproved: H62B_APPROVED, pay: () => getProvider(env), tossClientKey: ck.startsWith("test_") ? ck : null, rateLimiter: getRateLimiter(env), testEventsUntil: testEventsUntil(env.TEST_EVENTS_UNTIL) };
}
var opsEnvFrom = (env) => ({ allowlist: (env.CALL_ALLOWLIST ?? "").split(",").map((x) => x.trim()).filter(Boolean) });
async function handleServerRoute(req, route, deps, opsEnv = { allowlist: [] }) {
  try {
    if (route === "me") return await handleMe(req, deps);
    if (route === "check-create") return await handleCheckCreate(req, deps);
    if (route === "ops-call-result") return await handleOpsCallResult(req, deps, opsEnv);
    if (route === "ops-brokers") return await handleOpsBrokers(req, deps);
    if (route === "pay-create-order") return await handleCreateOrder(req, deps);
    if (route === "pay-confirm") return await handleConfirm(req, deps);
    if (route === "ops-refund") return await handleOpsRefund(req, deps);
    if (route === "feedback") return await handleFeedback(req, deps);
    if (route === "ops-feedback") return await handleOpsFeedback(req, deps);
    if (route === "test-event") return await handleTestEvent(req, deps);
    if (route === "invite-redeem") return await handleInviteRedeem(req, deps);
    return fail(404, "NOT_FOUND");
  } catch {
    deps.log(`route ${route}`, { status: 500 });
    return fail(500, "SERVER_ERROR");
  }
}
function handleServerFromEnv(req, env, route) {
  if (route === "health") return Promise.resolve(handleHealth(req, env));
  return handleServerRoute(req, route, depsFromEnv(env), opsEnvFrom(env));
}
export {
  depsFromEnv,
  handleServerFromEnv,
  handleServerRoute,
  opsEnvFrom
};
