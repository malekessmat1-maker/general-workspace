// Welcome emails sent through Resend from contact@eraai.live.
// Needs the RESEND_API_KEY secret; without it nothing is sent (logged only).
const FROM = 'Era AI <contact@eraai.live>';
const REPLY_TO = 'contact@eraai.live';
const SITE = 'https://waitlist.eraai.live';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout({ preheader, heading, greeting, paragraphs, bullets, cta }) {
  const p = (t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#3a3a3a;">${esc(t)}</p>`;
  const list = bullets ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:16px;line-height:1.7;color:#3a3a3a;">${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '';
  const button = cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:999px;background:#ff5c20;"><a href="${esc(cta.url)}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(cta.label)}</a></td></tr></table>` : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:#f4f2ee;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:40px 32px;"><tr><td>
<p style="margin:0 0 28px;font-size:18px;font-weight:800;letter-spacing:-0.01em;color:#111111;">Era AI<span style="color:#ff5c20;">.</span></p>
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.25;font-weight:800;color:#111111;">${esc(heading)}</h1>
${p(greeting)}${paragraphs.slice(0, 1).map(p).join('')}${list}${paragraphs.slice(1).map(p).join('')}${button}
<p style="margin:24px 0 0;font-size:16px;line-height:1.6;color:#3a3a3a;">Malek<br><span style="color:#777777;">Founder, Era AI</span></p>
</td></tr></table>
<p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#777777;">Questions? Just reply to this email or write to <a href="mailto:contact@eraai.live" style="color:#ff5c20;">contact@eraai.live</a>.<br>Era AI · Cairo, Egypt</p>
</td></tr></table></body></html>`;
}

const plain = ({ heading, greeting, paragraphs, bullets, cta }) =>
  [heading, greeting, paragraphs[0], bullets && bullets.map((b) => `• ${b}`).join('\n'), ...paragraphs.slice(1), cta && `${cta.label}: ${cta.url}`, 'Malek\nFounder, Era AI', 'Questions? Just reply to this email or write to contact@eraai.live.'].filter(Boolean).join('\n\n');

const firstName = (name) => (typeof name === 'string' && name.trim() ? name.trim().split(/\s+/)[0].slice(0, 40) : '');

export function waitlistWelcome(name) {
  const n = firstName(name);
  const c = {
    preheader: "You're on the list. We'll email you as soon as early access opens.",
    heading: "You're on the Era AI waitlist",
    greeting: n ? `Hi ${n},` : 'Hi there,',
    paragraphs: [
      "Thanks for joining. You're officially on the list for early access to Era AI: tell it what you want in one sentence, and get back a finished video, cut, captioned, colour-graded and sized for TikTok, Reels and YouTube.",
      "Waitlist members get access first. We'll email you as soon as your access is ready.",
      'Want to skip the line? A founding reservation ($5, credited toward your first plan) gets you early access before the public launch and 20% off any plan.',
    ],
    cta: { label: 'Reserve a founding spot', url: `${SITE}/#reserve` },
  };
  return { subject: "You're on the Era AI waitlist", text: plain(c), html: layout(c) };
}

export function foundingWelcome(name) {
  const n = firstName(name);
  const c = {
    preheader: 'Your $5 founding reservation is confirmed.',
    heading: 'Welcome, founding member',
    greeting: n ? `Hi ${n},` : 'Hi there,',
    paragraphs: [
      "Thank you — your $5 founding reservation is confirmed. Here's what you've locked in:",
      "We'll email you as soon as your access is ready. In the meantime, reply to this email any time: tell me what you'd like Era to edit for you, and it'll help shape what we build.",
    ],
    bullets: [
      'Early access before the public launch',
      '20% off any Era AI plan at launch',
      'Your $5 credited toward your first plan',
      'A direct line to the founder to shape the product',
    ],
  };
  return { subject: "You're an Era AI founding member", text: plain(c), html: layout(c) };
}

/** Sends one email; resolves true when Resend accepted it. Never throws. */
export async function sendEmail(env, to, mail, fetcher = fetch) {
  if (!env.RESEND_API_KEY) {
    console.log(`[email] not sent (RESEND_API_KEY isn't set): ${mail.subject}`);
    return false;
  }
  try {
    const res = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: mail.subject, text: mail.text, html: mail.html }),
      signal: AbortSignal.timeout(10e3),
    });
    if (!res.ok) console.log(`[email] Resend responded ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
    return res.ok;
  } catch (err) {
    console.log(`[email] failed: ${err && err.message}`);
    return false;
  }
}
