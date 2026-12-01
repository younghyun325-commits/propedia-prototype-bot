// 생성 파일: npm run build:server(scripts/server/bundle.ts)가 src/server/entry.ts를 묶은 결과다. 손으로 고치지 않는다.
// eslint-disable
// inputs-sha256: eb50f35ea52fddc8b6ba7e88cf79e360b83bb0da37fe9532fbec80bdd11701c9
// inputs: src/server/config/gates.ts,src/server/db.ts,src/server/entry.ts,src/server/handlers/common.ts,src/server/handlers/me.ts,src/server/http.ts,src/server/log.ts,src/server/supabaseAdmin.ts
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
