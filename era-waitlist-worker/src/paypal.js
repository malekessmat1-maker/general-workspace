// PayPal Instant Payment Notification (IPN) for the $5 founding reservation paid with the PayPal link.
// Set the IPN URL in PayPal (Account Settings → Notifications → Instant payment notifications) to
// https://waitlist.eraai.live/api/paypal/ipn. Each message is verified with PayPal before anything happens,
// stored once per transaction, and the payer gets the founding welcome email once.
import { foundingWelcome, sendEmail } from './email.js';
import { PAYPAL_BUSINESS } from './pages.js';

const VERIFY_URL = 'https://ipnpb.paypal.com/cgi-bin/webscr';
const PRICE = 5;
const EMAIL_RE = /[^@\s<>"']+@[^@\s<>"']+\.[a-z]{2,}/i;

export async function ipn(request, env, ctx, fetcher = fetch) {
  const raw = await request.text();
  if (raw.length > 20000) return new Response(null, { status: 413 });
  // PayPal only needs a 200; verification and the email happen after the response.
  ctx.waitUntil(handle(raw, env, fetcher).catch((err) => console.log(`[paypal ipn] ${err && err.message}`)));
  return new Response(null, { status: 200 });
}

async function handle(raw, env, fetcher) {
  const check = await fetcher(VERIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'era-waitlist-ipn' }, body: 'cmd=_notify-validate&' + raw });
  const verdict = (await check.text()).trim();
  if (verdict !== 'VERIFIED') return console.log(`[paypal ipn] not verified: ${verdict.slice(0, 40)}`);
  const f = new URLSearchParams(raw);
  const txn = f.get('txn_id') || '';
  const status = f.get('payment_status') || '';
  const gross = Number(f.get('mc_gross'));
  const currency = f.get('mc_currency') || '';
  const payer = (f.get('payer_email') || '').trim().toLowerCase();
  if (!txn || status !== 'Completed') return console.log(`[paypal ipn] ignored: status ${status}`);
  const receiver = [f.get('receiver_email'), f.get('business')].map((v) => (v || '').toLowerCase());
  if (!receiver.includes(PAYPAL_BUSINESS)) return console.log('[paypal ipn] ignored: payment to another account');
  if (gross !== PRICE || currency !== 'USD') return console.log(`[paypal ipn] ignored: ${gross} ${currency} isn't the founding reservation`);
  const memo = [f.get('custom'), f.get('memo')].filter(Boolean).join(' ').slice(0, 500);
  const noted = (memo.match(EMAIL_RE) || [''])[0].toLowerCase();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS paypal_payments (txn_id TEXT PRIMARY KEY, payer_email TEXT, waitlist_email TEXT, name TEXT, amount TEXT, currency TEXT, memo TEXT, welcome_sent INTEGER NOT NULL DEFAULT 0, received_at TEXT NOT NULL)').run();
  const name = [f.get('first_name'), f.get('last_name')].filter(Boolean).join(' ');
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO paypal_payments (txn_id,payer_email,waitlist_email,name,amount,currency,memo,received_at) VALUES (?,?,?,?,?,?,?,?)').bind(txn, payer, noted || null, name || null, String(gross), currency, memo || null, new Date().toISOString()).run();
  if (ins.meta.changes === 0) return; // already handled this transaction
  // Prefer the waitlist email written in the PayPal note when it's on the list; otherwise the PayPal email.
  let to = payer;
  let signupName = name;
  if (noted) {
    const s = await env.DB.prepare('SELECT name FROM signups WHERE email = ?').bind(noted).first();
    if (s) { to = noted; signupName = s.name || name; }
  }
  if (!to) return;
  const sent = await sendEmail(env, to, foundingWelcome(signupName), fetcher);
  if (sent) await env.DB.prepare('UPDATE paypal_payments SET welcome_sent = 1 WHERE txn_id = ?').bind(txn).run();
}
