/**
 * Scratchtastic analytics collector + dashboard.
 *
 *   POST /collect      anonymous batched events from docs/track.js
 *   GET  /api/stats    aggregated numbers (Authorization: Bearer token)
 *   GET  /api/export   raw rows as CSV (same token)
 *   GET  /             dashboard (asks for the token once, or ?token=)
 *
 * Storage: D1. No IP addresses are stored. Location comes from Cloudflare's
 * request metadata (country / region / city / colo). A random browser id in
 * localStorage tells return visitors apart; the per-tab session id does not.
 */
import { DASHBOARD_HTML } from "./dashboard.js";

const ALLOWED_ORIGINS = new Set([
  "https://harpstarunlimited.com",
  "https://www.harpstarunlimited.com",
  "https://scratchtastic.pages.dev",
]);
const KINDS = new Set(["view", "click", "hb", "end", "scroll", "room"]);
const BOT_UA = /bot|crawler|spider|crawling|headless|python-requests|curl\/|wget|facebookexternalhit|slurp|bingpreview|preview/i;
const MAX_BODY = 48 * 1024;
const MAX_EVENTS = 60;
const clip = (v, n) => String(v == null ? "" : v).slice(0, n);
const idOk = (v) => /^[A-Za-z0-9_-]{8,64}$/.test(v);

function corsHeaders(origin) {
  const ok = origin && (ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/[a-z0-9-]+\.scratchtastic\.pages\.dev$/.test(origin) ||
    /^http:\/\/localhost(:\d+)?$/.test(origin) ||
    /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin));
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
  const tests = [["Edge", /Edg\//i], ["Opera", /OPR\/|Opera/i], ["Samsung Internet", /SamsungBrowser\//i],
    ["Firefox", /Firefox\/|FxiOS/i], ["Chrome", /Chrome\/|CriOS/i], ["Safari", /Safari\//i]];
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
function hostOf(ref) {
  try {
    if (!ref) return "";
    const u = new URL(ref);
    return /(^|\.)harpstarunlimited\.com$/.test(u.host) || u.host === "scratchtastic.pages.dev"
      ? "internal" : u.host;
  } catch { return ""; }
}

async function collect(request, env) {
  const origin = request.headers.get("Origin") || "";
  const headers = corsHeaders(origin);
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT_UA.test(ua)) return json({ ok: true, skipped: "bot" }, 202, headers);

  const raw = await request.text();
  if (!raw || raw.length > MAX_BODY) return json({ ok: false, error: "payload" }, 413, headers);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: "json" }, 400, headers); }

  const session = clip(body.sid, 64);
  if (!idOk(session)) return json({ ok: false, error: "sid" }, 400, headers);
  const visitor = idOk(clip(body.vid, 64)) ? clip(body.vid, 64) : "";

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
  const ref = hostOf(request.headers.get("referer") || "");

  const events = Array.isArray(body.events) ? body.events.slice(0, MAX_EVENTS) : [];
  if (!events.length) return json({ ok: true, stored: 0 }, 200, headers);

  const stmt = env.DB.prepare(
    `INSERT INTO events (ts, day, session, visitor, kind, path, target, tag, href, value, ref,
                         country, region, city, tz, device, browser, os, colo, asn, room, game, depth, external, state, meta)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
    const isClick = kind === "click";
    rows.push(stmt.bind(
      ts, new Date(ts).toISOString().slice(0, 10), session, visitor, kind,
      safePath(e.p || ""),
      isClick ? clip(e.t, 80) : null,
      isClick ? clip(e.g, 12).toLowerCase() : null,
      isClick ? safePath(e.h || "") : null,
      kind === "scroll" ? 0 : value, // depth lives in its own column
      kind === "view" ? (e.r ? hostOf(e.r) : ref) : null,
      country, region, city, tz, device, browser, os, colo, asn,
      kind === "room" || isClick ? clip(e.room, 12) : null,
      isClick ? clip(e.game, 20) : null,
      kind === "scroll" ? Math.max(0, Math.min(100, value)) : 0,
      isClick && e.x ? 1 : 0,
      clip(e.st, 4),
      meta
    ));
  }
  if (!rows.length) return json({ ok: true, stored: 0 }, 200, headers);

  try { await env.DB.batch(rows); } catch { return json({ ok: false, error: "db" }, 500, headers); }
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
  const liveSince = Date.now() - 5 * 60000;
  const q = (sql, ...args) => env.DB.prepare(sql).bind(...args);

  const results = await env.DB.batch([
    // 0 totals
    q(`SELECT COUNT(DISTINCT session) AS sessions, COUNT(DISTINCT visitor) AS visitors,
              SUM(kind='view') AS views, SUM(kind='click') AS clicks
       FROM events WHERE ts >= ?`, since),
    // 1 per-session duration + counts
    q(`SELECT session, MAX(value) AS dur, MIN(ts) AS first, MAX(ts) AS last, COUNT(*) AS n
       FROM events WHERE ts >= ? GROUP BY session`, since),
    // 2 by day
    q(`SELECT day, COUNT(DISTINCT session) AS sessions, COUNT(DISTINCT visitor) AS visitors,
              SUM(kind='view') AS views, SUM(kind='click') AS clicks
       FROM events WHERE ts >= ? GROUP BY day ORDER BY day`, since),
    // 3 new vs returning visitors
    q(`WITH f AS (SELECT visitor, MIN(ts) AS first FROM events WHERE visitor IS NOT NULL AND visitor != '' GROUP BY visitor)
       SELECT SUM(f.first >= ?) AS new_visitors, SUM(f.first < ?) AS returning_visitors
       FROM f WHERE f.visitor IN (SELECT visitor FROM events WHERE ts >= ? AND visitor != '')`,
      since, since, since),
    // 4 pages
    q(`SELECT path, COUNT(*) AS views, COUNT(DISTINCT session) AS people
       FROM events WHERE kind='view' AND ts >= ? GROUP BY path ORDER BY views DESC LIMIT 15`, since),
    // 5 clicks
    q(`SELECT target, tag, room, COUNT(*) AS n, COUNT(DISTINCT session) AS people
       FROM events WHERE kind='click' AND ts >= ? AND target IS NOT NULL
       GROUP BY target, tag, room ORDER BY n DESC LIMIT 30`, since),
    // 6 games opened
    q(`SELECT game, COUNT(*) AS n, COUNT(DISTINCT session) AS people
       FROM events WHERE kind='click' AND game IS NOT NULL AND game != '' AND ts >= ?
       GROUP BY game ORDER BY n DESC LIMIT 15`, since),
    // 7 countries
    q(`SELECT country, COUNT(DISTINCT session) AS people, COUNT(*) AS n
       FROM events WHERE ts >= ? AND country != '' GROUP BY country ORDER BY people DESC LIMIT 25`, since),
    // 8 cities
    q(`SELECT city, region, country, COUNT(DISTINCT session) AS people
       FROM events WHERE ts >= ? AND city != '' GROUP BY city, region, country ORDER BY people DESC LIMIT 25`, since),
    // 9 devices
    q(`SELECT device, COUNT(DISTINCT session) AS people FROM events WHERE ts >= ? GROUP BY device ORDER BY people DESC`, since),
    // 10 browsers
    q(`SELECT browser, COUNT(DISTINCT session) AS people FROM events WHERE ts >= ? GROUP BY browser ORDER BY people DESC LIMIT 10`, since),
    // 11 OS
    q(`SELECT os, COUNT(DISTINCT session) AS people FROM events WHERE ts >= ? GROUP BY os ORDER BY people DESC LIMIT 10`, since),
    // 12 referrers
    q(`SELECT ref, COUNT(*) AS n FROM events WHERE kind='view' AND ts >= ? AND ref IS NOT NULL AND ref != ''
       GROUP BY ref ORDER BY n DESC LIMIT 12`, since),
    // 13 recent sessions
    q(`SELECT session, visitor, MIN(ts) AS first, MAX(ts) AS last, MAX(value) AS dur,
              MAX(country) AS country, MAX(city) AS city, MAX(region) AS region,
              MAX(device) AS device, MAX(browser) AS browser, MAX(os) AS os,
              COUNT(*) AS events, SUM(kind='click') AS clicks, MAX(depth) AS depth
       FROM events WHERE ts >= ? GROUP BY session ORDER BY last DESC LIMIT 40`, since),
    // 14 session page lists
    q(`SELECT session, path, COUNT(*) AS n FROM events WHERE ts >= ? AND kind='view'
       GROUP BY session, path ORDER BY n DESC LIMIT 800`, since),
    // 15 session click lists
    q(`SELECT session, target, COUNT(*) AS n FROM events WHERE ts >= ? AND kind='click' AND target IS NOT NULL
       GROUP BY session, target ORDER BY n DESC LIMIT 800`, since),
    // 16 heatmap by client-local hour/weekday
    q(`SELECT CAST(json_extract(meta,'$.lw') AS INTEGER) AS w, CAST(json_extract(meta,'$.lh') AS INTEGER) AS h,
              COUNT(*) AS n
       FROM events WHERE kind='view' AND ts >= ? AND json_extract(meta,'$.lw') IS NOT NULL
       GROUP BY w, h`, since),
    // 17 scroll depth
    q(`SELECT depth, COUNT(*) AS n FROM events WHERE kind='scroll' AND ts >= ? GROUP BY depth ORDER BY depth`, since),
    // 18 room switches
    q(`SELECT room, COUNT(*) AS n FROM events WHERE kind='room' AND ts >= ? GROUP BY room ORDER BY n DESC`, since),
    // 19 states: which state's numbers people are looking at
    q(`SELECT COALESCE(NULLIF(state,''),'wa') AS state,
              COUNT(DISTINCT session) AS sessions,
              SUM(kind='view') AS views,
              SUM(kind='click') AS clicks,
              MAX(depth) AS depth
       FROM events WHERE ts >= ? GROUP BY state ORDER BY sessions DESC`, since),
    // 19 funnel counts
    q(`SELECT COUNT(*) AS sessions, SUM(has_click) AS clicked, SUM(has_game) AS game,
              SUM(has_out) AS outbound, SUM(has_scroll) AS scrolled
       FROM (SELECT session, MAX(kind='click') AS has_click,
                    MAX(kind='click' AND game IS NOT NULL AND game != '') AS has_game,
                    MAX(kind='click' AND external=1) AS has_out,
                    MAX(kind='scroll') AS has_scroll
             FROM events WHERE ts >= ? GROUP BY session)`, since),
    // 20 live sessions
    q(`SELECT session, MAX(ts) AS last, MAX(path) AS path, MAX(country) AS country,
              MAX(city) AS city, MAX(device) AS device, MAX(browser) AS browser, MAX(value) AS dur
       FROM events WHERE ts >= ? GROUP BY session ORDER BY last DESC LIMIT 12`, liveSince),
    // 21 per-path engagement
    q(`SELECT e.path, COUNT(DISTINCT e.session) AS people, AVG(s.dur) AS avg_sec
       FROM events e JOIN (SELECT session, MAX(value) AS dur FROM events WHERE ts >= ? GROUP BY session) s
         ON s.session = e.session
       WHERE e.kind='view' AND e.ts >= ? GROUP BY e.path ORDER BY people DESC LIMIT 12`, since, since),
    // 22 hourly local
    q(`SELECT CAST(json_extract(meta,'$.lh') AS INTEGER) AS hour, COUNT(*) AS n
       FROM events WHERE kind='view' AND ts >= ? AND json_extract(meta,'$.lh') IS NOT NULL
       GROUP BY hour ORDER BY hour`, since),
  ]);

  const r = (i) => results[i].results || [];
  const totals = r(0)[0] || {};
  const durRows = r(1);
  const durations = durRows.map((x) => Number(x.dur) || 0).sort((a, b) => a - b);
  const sessionCount = durations.length;
  const sum = durations.reduce((a, b) => a + b, 0);
  const avg = sessionCount ? Math.round(sum / sessionCount) : 0;
  const median = sessionCount ? durations[Math.floor(sessionCount / 2)] : 0;
  const engaged = durations.filter((d) => d >= 15).length;
  const spans = durRows.map((x) => Math.max(0, (Number(x.last) - Number(x.first)) / 1000)).sort((a, b) => a - b);
  const avgSpan = spans.length ? Math.round(spans.reduce((a, b) => a + b, 0) / spans.length) : 0;
  const medianSpan = spans.length ? Math.round(spans[Math.floor(spans.length / 2)]) : 0;
  const bounces = durRows.filter((x) => Number(x.n) <= 1).length;
  const pagesPerSession = sessionCount
    ? Math.round((durRows.reduce((a, x) => a + (Number(x.n) || 0), 0) / sessionCount) * 10) / 10 : 0;

  const recent = r(13);
  const pagesBy = new Map(), clicksBy = new Map();
  for (const x of r(14)) {
    if (!pagesBy.has(x.session)) pagesBy.set(x.session, []);
    pagesBy.get(x.session).push({ path: x.path, n: x.n });
  }
  for (const x of r(15)) {
    if (!clicksBy.has(x.session)) clicksBy.set(x.session, []);
    clicksBy.get(x.session).push({ target: x.target, n: x.n });
  }

  const funnelRow = r(19)[0] || {};
  const nv = r(3)[0] || {};

  return json({
    ok: true,
    days,
    generated_at: new Date().toISOString(),
    totals: {
      sessions: totals.sessions || 0,
      visitors: totals.visitors || 0,
      views: totals.views || 0,
      clicks: totals.clicks || 0,
      live: r(20).length,
      avg_seconds: avg,
      median_seconds: median,
      avg_span_seconds: avgSpan,
      median_span_seconds: medianSpan,
      engaged_sessions: engaged,
      bounce_sessions: bounces,
      pages_per_session: pagesPerSession,
      new_visitors: nv.new_visitors || 0,
      returning_visitors: nv.returning_visitors || 0,
      countries: r(7).length,
    },
    by_day: r(2),
    pages: r(4),
    page_time: r(21),
    clicks: r(5),
    games: r(6),
    countries: r(7),
    cities: r(8),
    devices: r(9),
    browsers: r(10),
    os: r(11),
    referrers: r(12),
    recent: recent.map((x) => ({
      ...x,
      pages: (pagesBy.get(x.session) || []).slice(0, 8),
      click_labels: (clicksBy.get(x.session) || []).slice(0, 8),
    })),
    heatmap: r(16),
    hourly: r(22),
    scroll: r(17),
    rooms: r(18),
    states: r(19),
    funnel: {
      sessions: Number(funnelRow.sessions) || 0,
      clicked: Number(funnelRow.clicked) || 0,
      game: Number(funnelRow.game) || 0,
      outbound: Number(funnelRow.outbound) || 0,
      scrolled: Number(funnelRow.scrolled) || 0,
    },
    live: r(20),
  });
}

async function exportCsv(request, env) {
  if (!authed(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const days = Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 7));
  const { results } = await env.DB.prepare(
    `SELECT ts, session, visitor, kind, path, target, tag, href, game, room, value, depth, external, ref,
            country, region, city, device, browser, os, colo
     FROM events WHERE ts >= ? ORDER BY ts DESC LIMIT 20000`
  ).bind(Date.now() - days * 86400000).all();
  const cols = ["ts", "session", "visitor", "kind", "path", "target", "tag", "href", "game", "room",
    "value", "depth", "external", "ref", "country", "region", "city", "device", "browser", "os", "colo"];
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(",")].concat(results.map((row) => cols.map((c) => esc(row[c])).join(",")));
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
