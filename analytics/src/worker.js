/**
 * Scratchtastic analytics collector + dashboard.
 *
 *   POST /collect      anonymous batched events from docs/track.js
 *   GET  /api/stats    aggregated numbers (Authorization: Bearer <STATS_TOKEN>)
 *   GET  /api/export   raw rows as CSV (same token)
 *   GET  /             dashboard (asks for the token once)
 *
 * Storage: D1. No IP addresses are stored or derived. Location comes from
 * Cloudflare's request metadata (country / region / city / colo).
 */
import { DASHBOARD_HTML } from "./dashboard.js";

const ALLOWED_ORIGINS = new Set([
  "https://harpstarunlimited.com",
  "https://www.harpstarunlimited.com",
  "https://scratchtastic.pages.dev",
]);
const KINDS = new Set(["view", "click", "hb", "end", "scroll"]);
const BOT_UA = /bot|crawler|spider|crawling|headless|python-requests|curl\/|wget|facebookexternalhit|slurp|bingpreview|preview/i;
const MAX_BODY = 32 * 1024;
const MAX_EVENTS = 40;

const clip = (v, n) => String(v == null ? "" : v).slice(0, n);

function corsHeaders(origin) {
  const ok = origin && (ALLOWED_ORIGINS.has(origin) || /^https:\/\/[a-z0-9-]+\.scratchtastic\.pages\.dev$/.test(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin : "https://harpstarunlimited.com",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

function deviceOf(ua) {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) return "phone";
  return "desktop";
}

function browserOf(ua) {
  const tests = [
    ["Edge", /Edg\//i],
    ["Opera", /OPR\/|Opera/i],
    ["Samsung Internet", /SamsungBrowser\//i],
    ["Firefox", /Firefox\/|FxiOS/i],
    ["Chrome", /Chrome\/|CriOS/i],
    ["Safari", /Safari\//i],
  ];
  for (const [name, re] of tests) if (re.test(ua)) return name;
  return "other";
}

function osOf(ua) {
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Linux/i.test(ua)) return "Linux";
  return "other";
}

function safePath(p) {
  const s = clip(p, 160).split("?")[0].split("#")[0];
  if (!s.startsWith("/")) return "/";
  return s.replace(/\/{2,}/g, "/");
}

function referrerHost(ref) {
  try {
    if (!ref) return "";
    const u = new URL(ref);
    return u.host === "harpstarunlimited.com" || u.host === "www.harpstarunlimited.com" ? "internal" : u.host;
  } catch {
    return "";
  }
}

async function collect(request, env) {
  const origin = request.headers.get("Origin") || "";
  const headers = corsHeaders(origin);
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT_UA.test(ua)) return json({ ok: true, skipped: "bot" }, 202, headers);

  const raw = await request.text();
  if (!raw || raw.length > MAX_BODY) return json({ ok: false, error: "payload" }, 413, headers);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "json" }, 400, headers);
  }

  const session = clip(body.sid, 64);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(session)) return json({ ok: false, error: "sid" }, 400, headers);

  const cf = request.cf || {};
  const now = Date.now();
  const country = clip(cf.country || request.headers.get("cf-ipcountry"), 2).toUpperCase();
  const region = clip(cf.region, 80);
  const city = clip(cf.city, 80);
  const tz = clip(cf.timezone, 60);
  const asn = cf.asn ? String(cf.asn) : "";
  const colo = clip(cf.colo, 8);
  const device = deviceOf(ua);
  const browser = browserOf(ua);
  const os = osOf(ua);
  const ref = referrerHost(request.headers.get("referer") || "");

  const events = Array.isArray(body.events) ? body.events.slice(0, MAX_EVENTS) : [];
  if (!events.length) return json({ ok: true, stored: 0 }, 200, headers);

  const stmt = env.DB.prepare(
    `INSERT INTO events (ts, day, session, kind, path, target, tag, href, value, ref, country, region, city, tz, device, browser, os, colo, asn, meta)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const rows = [];
  for (const e of events) {
    if (!e || typeof e !== "object") continue;
    const kind = KINDS.has(e.k) ? e.k : null;
    if (!kind) continue;
    let ts = Number(e.ts);
    if (!Number.isFinite(ts) || Math.abs(now - ts) > 86400000) ts = now;
    const value = Math.max(0, Math.min(86400, Math.round(Number(e.v) || 0)));
    const meta = e.m && typeof e.m === "object" ? clip(JSON.stringify(e.m), 400) : null;
    rows.push(stmt.bind(
      ts,
      new Date(ts).toISOString().slice(0, 10),
      session,
      kind,
      safePath(e.p || ""),
      kind === "click" ? clip(e.t, 80) : null,
      kind === "click" ? clip(e.g, 12).toLowerCase() : null,
      kind === "click" ? safePath(e.h || "") : null,
      value,
      kind === "view" ? (e.r ? referrerHost(e.r) : ref) : null,
      country, region, city, tz, device, browser, os, colo, asn, meta
    ));
  }
  if (!rows.length) return json({ ok: true, stored: 0 }, 200, headers);

  try {
    await env.DB.batch(rows);
  } catch (err) {
    return json({ ok: false, error: "db" }, 500, headers);
  }
  return json({ ok: true, stored: rows.length }, 200, headers);
}

function authed(request, env) {
  const token = env.STATS_TOKEN;
  if (!token) return false;
  const got = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") ||
    new URL(request.url).searchParams.get("token") || "";
  if (got.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= got.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

async function stats(request, env) {
  if (!authed(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const url = new URL(request.url);
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get("days")) || 7));
  const since = Date.now() - days * 86400000;

  const q = (sql, ...args) => env.DB.prepare(sql).bind(...args);
  const results = await env.DB.batch([
    q(`SELECT COUNT(DISTINCT session) AS sessions,
              SUM(kind = 'view') AS views,
              SUM(kind = 'click') AS clicks
       FROM events WHERE ts >= ?`, since),
    q(`SELECT session, MAX(value) AS dur, MIN(ts) AS first, MAX(ts) AS last
       FROM events WHERE ts >= ? GROUP BY session`, since),
    q(`SELECT day, COUNT(DISTINCT session) AS sessions, SUM(kind='view') AS views, SUM(kind='click') AS clicks
       FROM events WHERE ts >= ? GROUP BY day ORDER BY day`, since),
    q(`SELECT path, COUNT(*) AS views, COUNT(DISTINCT session) AS people
       FROM events WHERE kind='view' AND ts >= ? GROUP BY path ORDER BY views DESC LIMIT 15`, since),
    q(`SELECT target, tag, COUNT(*) AS n, COUNT(DISTINCT session) AS people
       FROM events WHERE kind='click' AND ts >= ? AND target IS NOT NULL
       GROUP BY target, tag ORDER BY n DESC LIMIT 25`, since),
    q(`SELECT country, COUNT(DISTINCT session) AS people, COUNT(*) AS n
       FROM events WHERE ts >= ? AND country != '' GROUP BY country ORDER BY people DESC LIMIT 20`, since),
    q(`SELECT city, region, country, COUNT(DISTINCT session) AS people
       FROM events WHERE ts >= ? AND city != '' GROUP BY city, region, country ORDER BY people DESC LIMIT 20`, since),
    q(`SELECT device, COUNT(DISTINCT session) AS people FROM events WHERE ts >= ? GROUP BY device ORDER BY people DESC`, since),
    q(`SELECT ref, COUNT(*) AS n FROM events WHERE kind='view' AND ts >= ? AND ref IS NOT NULL AND ref != '' GROUP BY ref ORDER BY n DESC LIMIT 12`, since),
    q(`SELECT session, MIN(ts) AS first, MAX(ts) AS last, MAX(value) AS dur,
              MAX(country) AS country, MAX(city) AS city, MAX(region) AS region,
              MAX(device) AS device, MAX(browser) AS browser, COUNT(*) AS events
       FROM events WHERE ts >= ? GROUP BY session ORDER BY last DESC LIMIT 40`, since),
    q(`SELECT strftime('%H', datetime(ts/1000, 'unixepoch')) AS hour, COUNT(*) AS n
       FROM events WHERE ts >= ? GROUP BY hour ORDER BY hour`, since),
    q(`SELECT COUNT(DISTINCT session) AS live FROM events WHERE ts >= ?`, Date.now() - 5 * 60000),
    q(`SELECT session, path, COUNT(*) AS n FROM events
       WHERE ts >= ? AND kind='view' GROUP BY session, path ORDER BY n DESC LIMIT 600`, since),
  ]);

  const totals = results[0].results[0] || {};
  const durRows = results[1].results || [];
  const durations = durRows.map((r) => Number(r.dur) || 0).sort((a, b) => a - b);
  const sum = durations.reduce((a, b) => a + b, 0);
  const median = durations.length ? durations[Math.floor(durations.length / 2)] : 0;
  const avg = durations.length ? Math.round(sum / durations.length) : 0;
  const engaged = durations.filter((d) => d >= 15).length;

  const recent = results[9].results || [];
  const pathBySession = new Map();
  for (const r of results[12].results || []) {
    if (!pathBySession.has(r.session)) pathBySession.set(r.session, []);
    pathBySession.get(r.session).push({ path: r.path, n: r.n });
  }

  return json({
    ok: true,
    days,
    generated_at: new Date().toISOString(),
    totals: {
      sessions: totals.sessions || 0,
      views: totals.views || 0,
      clicks: totals.clicks || 0,
      live: (results[11].results[0] || {}).live || 0,
      avg_seconds: avg,
      median_seconds: median,
      engaged_sessions: engaged,
      countries: (results[5].results || []).length,
    },
    by_day: results[2].results || [],
    pages: results[3].results || [],
    clicks: results[4].results || [],
    countries: results[5].results || [],
    cities: results[6].results || [],
    devices: results[7].results || [],
    referrers: results[8].results || [],
    recent: recent.map((r) => ({
      ...r,
      pages: (pathBySession.get(r.session) || []).slice(0, 6),
    })),
    hourly: results[10].results || [],
  });
}

async function exportCsv(request, env) {
  if (!authed(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const days = Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 7));
  const { results } = await env.DB.prepare(
    `SELECT ts, session, kind, path, target, href, value, ref, country, region, city, device, browser, os
     FROM events WHERE ts >= ? ORDER BY ts DESC LIMIT 20000`
  ).bind(Date.now() - days * 86400000).all();
  const cols = ["ts", "session", "kind", "path", "target", "href", "value", "ref", "country", "region", "city", "device", "browser", "os"];
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(",")].concat(results.map((r) => cols.map((c) => esc(r[c])).join(",")));
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="scratchtastic-${days}d.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request.headers.get("Origin") || "") });
    if (url.pathname === "/collect") {
      if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);
      return collect(request, env);
    }
    if (url.pathname === "/api/stats") return stats(request, env);
    if (url.pathname === "/api/export") return exportCsv(request, env);
    if (url.pathname === "/health") return json({ ok: true, service: "scratchtastic-analytics" });
    if (url.pathname === "/" || url.pathname === "/dash") {
      return new Response(DASHBOARD_HTML, {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
      });
    }
    return new Response("Not found", { status: 404 });
  },
};
