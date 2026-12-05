import {checkout,checkoutReady,webhook} from './checkout.js';
import { sendEmail, waitlistWelcome } from './email.js';
import { ipn } from './paypal.js';
import { REDIRECT_SCRIPT, html, joinedPage, paypalLinkRewriter, reservedPage } from './pages.js';
// Era AI waitlist: serves the static page and stores signups in D1.
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ROLES = new Set(["Creator", "Brand / business", "Agency", "Video editor", "Other"]);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function clip(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

async function readForm(request) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) return await request.json();
  const form = await request.formData();
  return Object.fromEntries(form.entries());
}

async function handleSignup(request, env, ctx) {
  let data;
  try {
    data = await readForm(request);
  } catch {
    return json({ ok: false, error: "Bad request" }, 400);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) return json({ ok: false, error: "Bad request" }, 400);

  // Honeypot: bots fill the hidden "company" field. Pretend success.
  if (clip(data.company, 200)) return json({ ok: true });

  const name = clip(data.name, 120);
  const email = clip(data.email, 254).toLowerCase();
  const role = ROLES.has(data.role) ? data.role : null;
  const source = clip(data.source, 60) || null;

  if (!name) return json({ ok: false, error: "Please enter your name." }, 400);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "Please enter a valid email." }, 400);

  const result = await env.DB.prepare(
    "INSERT INTO signups (email, name, role, source, country, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING"
  )
    .bind(email, name, role, source, request.cf?.country || null, new Date().toISOString())
    .run();

  // New sign-up: welcome email from contact@eraai.live (after the response, so the form stays fast).
  if (result.meta.changes > 0) ctx.waitUntil(sendEmail(env, email, waitlistWelcome(name)));
  return json({ ok: true, duplicate: result.meta.changes === 0 });
}

function authorized(request, env) {
  const token = env.ADMIN_TOKEN;
  if (!token) return false;
  const header = request.headers.get("authorization") || "";
  const url = new URL(request.url);
  return header === `Bearer ${token}` || url.searchParams.get("token") === token;
}

function csvCell(v) {
  const s = v == null ? "" : String(v);
  // Quote, and neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}

async function handleExport(request, env) {
  if (!authorized(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const { results } = await env.DB.prepare(
    "SELECT created_at, name, email, role, source, country FROM signups ORDER BY created_at"
  ).all();
  const url = new URL(request.url);
  if (url.searchParams.get("format") === "json") return json({ count: results.length, signups: results });
  const cols = ["created_at", "name", "email", "role", "source", "country"];
  const csv = [cols.join(","), ...results.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="era-waitlist.csv"',
      "cache-control": "no-store",
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(request.method === "GET" && url.pathname === "/api/checkout/config") return json({enabled:checkoutReady(env)});
    if(request.method === "POST" && url.pathname === "/api/checkout") return checkout(request,env);
    if(request.method === "POST" && url.pathname === "/api/kashier/webhook") return webhook(request,env,ctx);
    if(request.method === "POST" && url.pathname === "/api/paypal/ipn") return ipn(request,env,ctx);

    if (request.method === "POST" && (url.pathname === "/" || url.pathname === "/api/join")) {
      return handleSignup(request, env, ctx);
    }
    if (request.method === "GET" && url.pathname === "/api/signups") {
      return handleExport(request, env);
    }
    if (request.method === "GET" && url.pathname === "/api/count") {
      const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM signups").first();
      return json({ count: row.n });
    }
    if (request.method === "GET" && url.pathname === "/joined") return html(joinedPage(url.searchParams.has("already")));
    if (request.method === "GET" && url.pathname === "/reserved") return html(reservedPage());
    // Kashier sends paying visitors back here.
    if (request.method === "GET" && url.pathname === "/" && url.searchParams.get("checkout") === "returned") return Response.redirect(new URL("/reserved", url).href, 302);
    const res = await env.ASSETS.fetch(request);
    // Home page: after joining, go to /joined instead of the pop-up.
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html") && typeof HTMLRewriter !== "undefined" && (res.headers.get("content-type") || "").includes("text/html")) {
      return new HTMLRewriter().on("a[href]", paypalLinkRewriter).on("body", { element(el) { el.append(REDIRECT_SCRIPT, { html: true }); } }).transform(res);
    }
    return res;
  },
};
