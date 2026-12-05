import { foundingWelcome, sendEmail } from './email.js';
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const SITE='https://waitlist.eraai.live';
export function checkoutReady(env){return Boolean(env.KASHIER_API_KEY&&env.KASHIER_SECRET&&env.KASHIER_MERCHANT_ID&&env.KASHIER_MODE==='live'&&env.KASHIER_ENABLED==='true');}
export async function checkout(request,env,fetcher=fetch){
 if(!checkoutReady(env))return reply({ok:false,error:'Reservations are opening soon. You can still join the free waitlist.'},503);
 if(request.headers.get('origin')!==SITE)return reply({ok:false,error:'Invalid origin'},403);
 let body;try{body=await request.json()}catch{return reply({ok:false,error:'Invalid request'},400)}
 const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>254)return reply({ok:false,error:'Enter your waitlist email.'},400);
 const signup=await env.DB.prepare('SELECT id FROM signups WHERE email = ?').bind(email).first();
 if(!signup)return reply({ok:false,error:'Join the free waitlist first using this email.'},400);
 // Reuse an existing recent session to avoid duplicate charges from repeat clicks.
 const recent=await env.DB.prepare("SELECT session_url FROM reservations WHERE email = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1").bind(email,new Date(Date.now()-25*60*1000).toISOString()).first();
 if(recent)return reply({ok:true,url:recent.session_url});
 const order='era-waitlist-'+crypto.randomUUID();
 try{
  const res=await fetcher('https://api.kashier.io/v3/payment/sessions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':env.KASHIER_SECRET,'api-key':env.KASHIER_API_KEY},signal:AbortSignal.timeout(15000),body:JSON.stringify({expireAt:new Date(Date.now()+30*60*1000).toISOString(),maxFailureAttempts:3,amount:'5.00',currency:'USD',order,merchantId:env.KASHIER_MERCHANT_ID,merchantRedirect:encodeURIComponent(SITE+'/?checkout=returned'),serverWebhook:SITE+'/api/kashier/webhook',display:'en',type:'one-time',allowedMethods:'card',defaultMethod:'card',brandColor:'#ff5c20',description:'Era AI founding reservation — one-time $5 deposit',manualCapture:false,customer:{email},enable3DS:true})});
  if(!res.ok)return reply({ok:false,error:'Checkout is temporarily unavailable. Please try again later.'},502);
  const data=await res.json();const url=new URL(data.sessionUrl);
  if(url.protocol!=='https:'||url.hostname!=='payments.kashier.io'||!url.pathname.startsWith('/session/')||url.searchParams.get('mode')==='test'||!data._id)throw new Error('Invalid session');
  await env.DB.prepare('INSERT INTO reservations (order_id,email,session_id,session_url,amount,currency,created_at) VALUES (?,?,?,?,?,?,?)').bind(order,email,data._id,url.href,'5.00','USD',new Date().toISOString()).run();
  return reply({ok:true,url:url.href});
 }catch{return reply({ok:false,error:'Could not open checkout. Please try again later.'},502)}
}
export async function webhook(request,env,ctx){
 if(!env.KASHIER_API_KEY)return new Response(null,{status:503});
 let event;try{event=await request.json()}catch{return new Response(null,{status:400})}
 const d=event?.data,keys=d?.signatureKeys,signature=request.headers.get('x-kashier-signature');
 const required=['amount','currency','merchantOrderId','status','transactionId'];
 if(!Array.isArray(keys)||!keys.every(k=>typeof k==='string'&&Object.hasOwn(d,k))||!required.every(k=>keys.includes(k))||!signature||!/^[a-f\d]{64}$/i.test(signature))return new Response(null,{status:401});
 const encode=v=>encodeURIComponent(String(v??'')).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
 const payload=[...keys].sort().map(k=>`${k}=${encode(d[k])}`).join('&');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.KASHIER_API_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const sig=Uint8Array.from(signature.match(/../g),h=>parseInt(h,16));
 if(!await crypto.subtle.verify('HMAC',key,sig,new TextEncoder().encode(payload)))return new Response(null,{status:401});
 const row=await env.DB.prepare('SELECT amount,currency FROM reservations WHERE order_id = ?').bind(d.merchantOrderId).first();
 if(!row)return new Response(null,{status:200});
 if(Number(d.amount)!==Number(row.amount)||d.currency!==row.currency)return new Response(null,{status:400});
 // Store only signed fields. Event names are unsigned; do not infer paid status or fulfil from them.
 const ins=await env.DB.prepare('INSERT OR IGNORE INTO reservation_events (transaction_id,status,order_id,received_at) VALUES (?,?,?,?)').bind(String(d.transactionId),String(d.status),String(d.merchantOrderId),new Date().toISOString()).run();
 // First successful payment for this order: founding welcome email, once.
 if(ins.meta.changes>0&&String(d.status).toUpperCase()==='SUCCESS'&&ctx){const prior=await env.DB.prepare("SELECT COUNT(*) AS n FROM reservation_events WHERE order_id = ? AND UPPER(status) = 'SUCCESS'").bind(String(d.merchantOrderId)).first();if(prior&&prior.n===1){const r=await env.DB.prepare('SELECT r.email, s.name FROM reservations r LEFT JOIN signups s ON s.email = r.email WHERE r.order_id = ?').bind(String(d.merchantOrderId)).first();if(r&&r.email)ctx.waitUntil(sendEmail(env,r.email,foundingWelcome(r.name)));}}
 return new Response(null,{status:200});
}
