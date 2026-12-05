// Small confirmation pages: /joined (after joining the waitlist) and /reserved (after paying the $5 reservation).
// PayPal "Buy Now" for the $5 founding reservation. PayPal sends the buyer back to /reserved and tells
// /api/paypal/ipn about the payment (which sends the founding welcome email). No PayPal settings needed.
export const PAYPAL_BUSINESS = 'malek.essmat1@gmail.com';
export const PAYPAL = 'https://www.paypal.com/cgi-bin/webscr?' + new URLSearchParams({
  cmd: '_xclick', business: PAYPAL_BUSINESS, item_name: 'Era AI founding reservation', item_number: 'founding-5',
  amount: '5.00', currency_code: 'USD', no_shipping: '1', no_note: '0', cn: 'Your waitlist email (so we can match your reservation)',
  return: 'https://waitlist.eraai.live/reserved', cancel_return: 'https://waitlist.eraai.live/',
  notify_url: 'https://waitlist.eraai.live/api/paypal/ipn', rm: '1', charset: 'utf-8',
}).toString();
const OLD_LINK = 'https://www.paypal.com/ncp/payment/XR2R54UD42PBE';
const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23090807'/%3E%3Crect x='7' y='9' width='12' height='3' rx='1.5' fill='%23f6f1ec'/%3E%3Crect x='7' y='15' width='9' height='3' rx='1.5' fill='%23f6f1ec'/%3E%3Crect x='7' y='21' width='12' height='3' rx='1.5' fill='%23f6f1ec'/%3E%3Crect x='21' y='7' width='2.5' height='19' rx='1.2' fill='%23ff5c20'/%3E%3C/svg%3E";

function page({ title, heading, lines, actions }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Era AI</title><meta name="robots" content="noindex"><meta name="theme-color" content="#090807"><link rel="icon" href="${ICON}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#090807;--card:#131110;--line:#26211d;--cr:#f6f1ec;--gr:#9a928a;--or:#ff5c20;--glow:rgba(255,92,32,.35)}
body{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 20px;background:radial-gradient(ellipse at 50% 0%,rgba(255,92,32,.14),transparent 60%),var(--bg);color:var(--cr);font-family:Inter,system-ui,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
.logo{font-weight:800;font-size:18px;letter-spacing:-.01em;color:var(--cr);text-decoration:none;margin-bottom:28px}.logo span{color:var(--or)}
.card{width:100%;max-width:440px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:40px 32px;text-align:center}
.ok{width:56px;height:56px;margin:0 auto 20px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,92,32,.12);color:var(--or);font-size:26px;font-weight:700;box-shadow:0 0 40px var(--glow)}
h1{font-size:26px;line-height:1.25;font-weight:800;letter-spacing:-.02em;margin-bottom:12px}
p{color:var(--gr);font-size:15px;margin-bottom:10px}p b{color:var(--cr);font-weight:600}
.actions{display:flex;flex-direction:column;gap:10px;margin-top:24px}
.btn{display:inline-flex;align-items:center;justify-content:center;border-radius:12px;padding:13px 20px;font-weight:600;font-size:15px;text-decoration:none}
.or{background:var(--or);color:#160903}.pp{background:#ffc439;color:#111}.ghost{border:1px solid var(--line);color:var(--cr)}
.fine{font-size:12px;margin-top:14px}
</style></head><body>
<a class="logo" href="/">Era AI<span>.</span></a>
<main class="card"><div class="ok" aria-hidden="true">✓</div><h1>${heading}</h1>${lines.map((l) => `<p>${l}</p>`).join('')}
<div class="actions">${actions.join('')}</div></main>
</body></html>`;
}

export function joinedPage(already) {
  return page(already
    ? { title: "You're already on the list", heading: "You're already on the list.", lines: ['This email is already on the Era AI waitlist, so your spot is saved.', "We'll email you as soon as early access opens."],
        actions: [`<a class="btn pp" href="${PAYPAL}" target="_blank" rel="noopener">Reserve my founding spot — $5</a>`, '<a class="btn ghost" href="/">Back to Era AI</a>'] }
    : { title: "You're on the list", heading: "You're on the list.", lines: ['Thanks for joining the Era AI waitlist.', 'We just sent a welcome email from <b>contact@eraai.live</b>. If you don\'t see it, check your spam or promotions folder.', "We'll email you as soon as early access opens."],
        actions: [`<a class="btn pp" href="${PAYPAL}" target="_blank" rel="noopener">Reserve my founding spot — $5</a>`, '<a class="btn ghost" href="/">Back to Era AI</a>'] });
}

export function reservedPage() {
  return page({ title: 'Reservation confirmed', heading: "You're a founding member.", lines: ['Thank you, your $5 founding reservation is confirmed.', 'You get early access before the public launch, <b>20% off any Era AI plan</b>, and your $5 credited toward your first plan.', "We'll email you as soon as your access is ready."],
    actions: ['<a class="btn or" href="/">Back to Era AI</a>'] });
}

export const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

// Sends visitors to /joined after they join (instead of the pop-up). Added to the home page as it's served.
// Also attaches the visitor's waitlist email (saved when they joined) to the PayPal payment, so it's matched automatically.
export const REDIRECT_SCRIPT = "<script>openM=function(dup){location.href='/joined'+(dup?'?already=1':'')};" +
  "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*=\"paypal.com/cgi-bin/webscr\"]');if(!a)return;" +
  "try{var m=sessionStorage.getItem('era_waitlist_email');if(m){var u=new URL(a.href);u.searchParams.set('custom',m.slice(0,200));a.href=u.href}}catch(_){}},true)</script>";

/** Points every old PayPal link on the home page at the new one. */
export const paypalLinkRewriter = { element(el) { if ((el.getAttribute('href') || '').startsWith(OLD_LINK)) el.setAttribute('href', PAYPAL); } };
