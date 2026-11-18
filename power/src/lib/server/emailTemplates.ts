import "server-only";
import { formatPrice } from "@/lib/catalog";

/* Branded HTML emails. Inline styles + tables only: that is what every mail app renders reliably. */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const INK = "#0B0B0D";
const CRIMSON = "#E31737";
const STONE = "#6B6B70";

function layout(opts: { preheader: string; body: string; site: string }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>POWER Studios</title></head>
<body style="margin:0;padding:0;background:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${INK}">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F5"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 4px 18px">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="background:${INK};color:#fff;font-weight:800;font-size:15px;width:34px;height:34px;text-align:center;border-radius:9px">P</td>
    <td style="padding-left:10px;font-weight:700;font-size:17px;letter-spacing:-0.01em">POWER <span style="color:${CRIMSON}">Studios</span></td>
  </tr></table>
</td></tr>
<tr><td style="background:#ffffff;border-radius:22px;padding:36px 32px;border:1px solid #E7E7EA">${opts.body}</td></tr>
<tr><td style="padding:22px 8px;text-align:center;font-size:12px;line-height:1.6;color:${STONE}">
  POWER Studios · Content that commands attention<br>
  <a href="${opts.site}" style="color:${STONE}">powerstudios.online</a> · <a href="mailto:contact@powerstudios.online" style="color:${STONE}">contact@powerstudios.online</a>
</td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 6px"><tr><td style="background:${CRIMSON};border-radius:999px"><a href="${href}" style="display:inline-block;padding:14px 28px;color:#fff;font-weight:600;font-size:15px;text-decoration:none">${esc(label)}</a></td></tr></table>`;

const h1 = (s: string) => `<h1 style="margin:0;font-size:28px;line-height:1.15;letter-spacing:-0.03em;font-weight:700">${s}</h1>`;
const p = (s: string) => `<p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:#2A2A2E">${s}</p>`;
const eyebrow = (s: string) => `<p style="margin:0 0 12px;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:${CRIMSON}">${esc(s)}</p>`;

/* ------------------------------------------------------------------ */

export function welcomeEmail(o: { name: string; site: string }) {
  const first = o.name.trim().split(/\s+/)[0] || "there";
  const subject = "Welcome to POWER Studios";
  const body = `${eyebrow("Welcome")}${h1(`Welcome to POWER, ${esc(first)}.`)}
${p("Your account is ready. You’re now part of a studio built for creators and brands who take their content seriously — long-form and short-form editing, motion design, Blender 3D and strategy, all under one roof.")}
${p("<strong>What happens next</strong>")}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:10px">
${[
  ["Choose your plan", "Pick a package — or start with a single video through “Try us out”."],
  ["Get your private client code", "The moment your payment clears, we email you a code that opens your own BOOSTER workspace."],
  ["Send your footage, watch it come together", "Upload, follow every step live, and receive your first edit within 24 hours."],
]
  .map(
    ([t, s], i) =>
      `<tr><td valign="top" style="padding:8px 12px 8px 0"><div style="width:26px;height:26px;border-radius:50%;background:${INK};color:#fff;font:600 12px/26px Menlo,monospace;text-align:center">${i + 1}</div></td><td style="padding:8px 0;font-size:14px;line-height:1.5"><strong>${t}</strong><br><span style="color:${STONE}">${s}</span></td></tr>`,
  )
  .join("")}
</table>
${button(`${o.site}/#pricing`, "Explore the plans")}
${p(`Questions? Just reply to this email — a real person from the POWER team will answer.`)}
${p(`— The POWER Studios team`)}`;
  const text = `Welcome to POWER, ${first}.

Your account is ready.

What happens next:
1. Choose your plan: ${o.site}/#pricing
2. Get your private client code — emailed the moment your payment clears.
3. Upload your footage, follow every step live, and receive your first edit within 24 hours.

Questions? Reply to this email.
— The POWER Studios team`;
  return { subject, html: layout({ preheader: "Your POWER account is ready — here’s what happens next.", body, site: o.site }), text };
}

/* ------------------------------------------------------------------ */

export interface InvoiceLine {
  name: string;
  detail?: string;
  qty: number;
  unit: number;
}

export function purchaseEmail(o: {
  site: string;
  portalCode: string;
  portalUrl: string;
  planName: string;
  invoiceNumber: string;
  invoiceUrl: string;
  orderId: string;
  paidAt: Date;
  billTo: string;
  lines: InvoiceLine[];
  total: number;
  paymentRef: string | null;
  paymentMethod: string;
  /** e.g. "unlimited revisions on every video" or "up to 3 revisions per video" */
  revisions: string;
}) {
  const subject = `Welcome to BOOSTER — your client code & invoice ${o.invoiceNumber}`;
  const date = o.paidAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const rows = o.lines
    .map(
      (l) =>
        `<tr><td style="padding:12px 0;border-bottom:1px solid #EEE;font-size:14px;line-height:1.4"><strong>${esc(l.name)}</strong>${l.detail ? `<br><span style="color:${STONE};font-size:12.5px">${esc(l.detail)}</span>` : ""}</td><td align="center" style="padding:12px 8px;border-bottom:1px solid #EEE;font-size:14px">${l.qty}</td><td align="right" style="padding:12px 0;border-bottom:1px solid #EEE;font-size:14px;white-space:nowrap">${formatPrice(l.unit * l.qty)}</td></tr>`,
    )
    .join("");
  const meta = (k: string, v: string) => `<tr><td style="padding:3px 0;font-size:13px;color:${STONE}">${k}</td><td align="right" style="padding:3px 0;font-size:13px">${v}</td></tr>`;

  const body = `${eyebrow("Payment confirmed")}${h1("Welcome to BOOSTER — your private studio.")}
${p(`Thank you for choosing POWER. Your <strong>${esc(o.planName)}</strong> is confirmed, and your BOOSTER workspace is ready: the exclusive client space where you send footage, choose your style, follow every step of production live and receive your finished videos.`)}

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;background:${INK};border-radius:18px"><tr><td style="padding:24px;text-align:center">
  <div style="font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:rgba(255,255,255,0.6)">Your client portal code</div>
  <div style="margin-top:10px;font-family:Menlo,Consolas,monospace;font-size:26px;letter-spacing:0.08em;font-weight:700;color:#fff">${esc(o.portalCode)}</div>
  <div style="margin-top:10px;font-size:12.5px;color:rgba(255,255,255,0.65)">Keep it private — it opens your BOOSTER and only yours.</div>
</td></tr></table>
${button(o.portalUrl, "Open my BOOSTER")}
<p style="margin:6px 0 0;font-size:12.5px;color:${STONE}">Or go to <a href="${o.site}/login" style="color:${STONE}">powerstudios.online/login</a> and enter your code.</p>

${p("<strong>Your first steps</strong>")}
<ol style="margin:8px 0 0;padding-left:20px;font-size:14px;line-height:1.7;color:#2A2A2E">
  <li>Complete the short style test — editing level, captions, sound and more.</li>
  <li>Upload your footage, or drop a Google Drive / Dropbox link.</li>
  <li>Your first edit arrives within 24 hours — with ${esc(o.revisions)}.</li>
</ol>

<div style="margin:34px 0 0;border-top:1px solid #E7E7EA;padding-top:26px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="font-size:20px;font-weight:700;letter-spacing:-0.02em">Invoice</td>
    <td align="right"><span style="display:inline-block;background:#E8F7EE;color:#137A3A;font-size:12px;font-weight:600;padding:5px 12px;border-radius:999px">PAID</span></td>
  </tr></table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">
    ${meta("Invoice number", esc(o.invoiceNumber))}
    ${meta("Date", date)}
    ${meta("Billed to", esc(o.billTo))}
    ${meta("Order", esc(o.orderId))}
    ${meta("Payment", esc(o.paymentMethod) + (o.paymentRef ? ` · ref ${esc(o.paymentRef)}` : ""))}
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px">
    <tr><td style="padding:8px 0;border-bottom:2px solid ${INK};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${STONE}">Item</td><td align="center" style="padding:8px;border-bottom:2px solid ${INK};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${STONE}">Qty</td><td align="right" style="padding:8px 0;border-bottom:2px solid ${INK};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${STONE}">Amount</td></tr>
    ${rows}
    <tr><td colspan="2" style="padding:16px 0 0;font-size:15px;font-weight:700">Total paid (USD)</td><td align="right" style="padding:16px 0 0;font-size:18px;font-weight:700">${formatPrice(o.total)}</td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12.5px;color:${STONE}">Issued by POWER Studios · contact@powerstudios.online · powerstudios.online. <a href="${o.invoiceUrl}" style="color:${CRIMSON}">View or print this invoice</a>.</p>
</div>

${p("Need anything? Reply to this email and the POWER team will get right back to you.")}
${p("— The POWER Studios team")}`;

  const text = `Payment confirmed — welcome to BOOSTER.

Your ${o.planName} is confirmed.

YOUR CLIENT PORTAL CODE: ${o.portalCode}
Open your BOOSTER: ${o.portalUrl}
(or go to ${o.site}/login and enter your code)

First steps:
1. Complete the short style test.
2. Upload your footage or send a Drive/Dropbox link.
3. Your first edit arrives within 24 hours — with ${o.revisions}.

INVOICE ${o.invoiceNumber} — PAID
Date: ${date}
Billed to: ${o.billTo}
Order: ${o.orderId}
${o.lines.map((l) => `${l.qty} × ${l.name} — ${formatPrice(l.unit * l.qty)}`).join("\n")}
Total paid (USD): ${formatPrice(o.total)}
View or print: ${o.invoiceUrl}

POWER Studios · contact@powerstudios.online · powerstudios.online`;
  return { subject, html: layout({ preheader: `Your client code ${o.portalCode} and invoice ${o.invoiceNumber}.`, body, site: o.site }), text };
}

export function testEmail(site: string) {
  return {
    subject: "POWER automatic emails are connected",
    html: layout({ preheader: "Test email", site, body: `${eyebrow("Test")}${h1("Automatic emails are working.")}${p("This test was sent from the POWER admin. Welcome emails and purchase emails (with the client code and invoice) will now go out automatically.")}` }),
    text: "Automatic emails are working. Welcome and purchase emails will now go out automatically.",
  };
}

/* ------------------------------------------------------------------ */
/* Apply for a free video                                              */
/* ------------------------------------------------------------------ */

export interface FreeVideoApp {
  name: string;
  email: string;
  channel?: string | null;
  platform?: string | null;
  idea: string;
  footageLink?: string | null;
}

/** To POWER (contact@): the full application. Reply goes straight to the applicant. */
export function freeVideoToPower(a: FreeVideoApp, site: string) {
  const subject = `Free video application — ${a.name}`;
  const row = (k: string, v?: string | null) =>
    v ? `<tr><td valign="top" style="padding:7px 14px 7px 0;font-size:13px;color:${STONE};white-space:nowrap">${k}</td><td style="padding:7px 0;font-size:14px">${esc(v).replace(/\n/g, "<br>")}</td></tr>` : "";
  const body = `${eyebrow("New application")}${h1("Free video application")}
${p(`<strong>${esc(a.name)}</strong> applied for a free video on powerstudios.online. Reply to this email to answer them directly.`)}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:18px">
${row("Name", a.name)}${row("Email", a.email)}${row("Channel / page", a.channel)}${row("Platform", a.platform)}${row("Footage link", a.footageLink)}${row("Video idea", a.idea)}
</table>
${button(`${site}/admin/free-videos`, "See all applications")}`;
  const text = `Free video application — ${a.name}

Name: ${a.name}
Email: ${a.email}
Channel / page: ${a.channel || "—"}
Platform: ${a.platform || "—"}
Footage link: ${a.footageLink || "—"}

Video idea:
${a.idea}

Reply to this email to answer ${a.name} directly.
${site}/admin/free-videos`;
  return { subject, html: layout({ preheader: `${a.name} applied for a free video.`, body, site }), text };
}

/** To the applicant: we got it. */
export function freeVideoReceived(a: FreeVideoApp, site: string) {
  const first = a.name.trim().split(/\s+/)[0] || "there";
  const subject = "We received your free video application — POWER Studios";
  const body = `${eyebrow("Application received")}${h1(`Thanks, ${esc(first)}.`)}
${p("Your application for a free video is in. The POWER team reviews every application personally — if your idea is a fit, we’ll email you with the next steps, usually within a few working days.")}
${p("In the meantime, have a look at what we create and the plans available.")}
${button(`${site}/#work`, "See our work")}
${p("— The POWER Studios team")}`;
  const text = `Thanks, ${first}.

Your application for a free video is in. The POWER team reviews every application personally — if your idea is a fit, we'll email you with the next steps, usually within a few working days.

See our work: ${site}/#work
— The POWER Studios team`;
  return { subject, html: layout({ preheader: "Your free video application is in.", body, site }), text };
}
