import assert from 'node:assert/strict';
const sent = [];
globalThis.fetch = async (url, init) => {
  if (String(url).includes('resend')) { sent.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }); }
  if (String(url).includes('ipnpb.paypal.com')) return new Response('VERIFIED');
  throw new Error('unexpected ' + url);
};
const { default: worker } = await import('./dist/worker.js');
const emails = new Set(); const txns = new Set();
const DB = { prepare(sql) { let args = []; return { bind(...a) { args = a; return this; },
  async run() { if (sql.startsWith('INSERT INTO signups')) { const n = emails.has(args[0]) ? 0 : 1; emails.add(args[0]); return { meta: { changes: n } }; }
    if (sql.startsWith('INSERT OR IGNORE INTO paypal_payments')) { const n = txns.has(args[0]) ? 0 : 1; txns.add(args[0]); return { meta: { changes: n } }; }
    return { meta: { changes: 0 } }; },
  async first() { if (sql.startsWith('SELECT name FROM signups')) return emails.has(args[0]) ? { name: 'Sara Ali' } : null; return null; } }; } };
const env = { DB, RESEND_API_KEY: 'k', ASSETS: { fetch: () => new Response('asset') } };
const waits = []; const ctx = { waitUntil: (p) => waits.push(p) };
const join = (body) => worker.fetch(new Request('https://waitlist.eraai.live/api/join', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body }), env, ctx);
let r = await (await join('name=Sara+Ali&email=Sara@Example.com&role=Creator')).json();
assert.deepEqual(r, { ok: true, duplicate: false });
r = await (await join('name=Sara+Ali&email=sara@example.com')).json();
assert.equal(r.duplicate, true);
r = await (await join('name=Bot&email=b@x.co&company=spam')).json();
await Promise.all(waits);
assert.equal(sent.length, 1, 'one welcome for one new signup');
assert.equal(sent[0].from, 'Era AI <contact@eraai.live>');
assert.deepEqual(sent[0].to, ['sara@example.com']);
assert.match(sent[0].html, /Hi Sara,/);
// PayPal: $5 completed, note carries the waitlist email; repeated IPN sends once; other amounts ignored.
const ipn = (body) => worker.fetch(new Request('https://waitlist.eraai.live/api/paypal/ipn', { method: 'POST', body }), env, ctx);
const pay = 'txn_id=T1&receiver_email=malek.essmat1%40gmail.com&payment_status=Completed&mc_gross=5.00&mc_currency=USD&payer_email=pp%40mail.com&first_name=S&custom=sara%40example.com';
assert.equal((await ipn(pay)).status, 200);
await ipn(pay);
await ipn('txn_id=T2&payment_status=Completed&mc_gross=50.00&mc_currency=USD&payer_email=z%40mail.com');
await ipn('txn_id=T3&payment_status=Pending&mc_gross=5.00&mc_currency=USD&payer_email=z%40mail.com');
await Promise.all(waits);
assert.equal(sent.length, 2, 'one founding welcome');
assert.deepEqual(sent[1].to, ['sara@example.com']);
assert.equal(sent[1].subject, "You're an Era AI founding member");
assert.equal(await (await worker.fetch(new Request('https://waitlist.eraai.live/'), env, ctx)).text(), 'asset');
console.log('all worker tests passed');
const j = await worker.fetch(new Request('https://waitlist.eraai.live/joined'), env, ctx);
assert.match(await j.text(), /You're on the list\./);
assert.match(await (await worker.fetch(new Request('https://waitlist.eraai.live/joined?already=1'), env, ctx)).text(), /already on the list/);
assert.match(await (await worker.fetch(new Request('https://waitlist.eraai.live/reserved'), env, ctx)).text(), /founding member/);
const back = await worker.fetch(new Request('https://waitlist.eraai.live/?checkout=returned'), env, ctx);
assert.equal(back.status, 302); assert.equal(back.headers.get('location'), 'https://waitlist.eraai.live/reserved');
console.log('confirmation page tests passed');

await ipn('txn_id=T9&receiver_email=other%40x.com&payment_status=Completed&mc_gross=5.00&mc_currency=USD&payer_email=q%40mail.com');
await Promise.all(waits);
assert.equal(sent.length, 2, 'payments to another PayPal account are ignored');
const { PAYPAL } = await import('./src/pages.js');
const u = new URL(PAYPAL);
assert.equal(u.searchParams.get('business'), 'malek.essmat1@gmail.com');
assert.equal(u.searchParams.get('amount'), '5.00');
assert.equal(u.searchParams.get('return'), 'https://waitlist.eraai.live/reserved');
assert.equal(u.searchParams.get('notify_url'), 'https://waitlist.eraai.live/api/paypal/ipn');
assert.match(await (await worker.fetch(new Request('https://waitlist.eraai.live/joined'), env, ctx)).text(), /cgi-bin\/webscr/);
console.log('paypal link tests passed');
