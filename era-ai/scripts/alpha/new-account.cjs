/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// A test account in the private stack. EMAIL=... PROFILE=... node new-account.cjs
const {open,code,B,PASSWORD}=require('./lib.cjs');(async()=>{const {b,p}=await open(null,{nologin:true});const e=process.env.EMAIL;
await p.goto(B+'/signup');await p.waitForTimeout(2000);await p.fill('input[name=email]',e);await p.fill('input[name=password]',PASSWORD);for(const c of await p.$$('main input[type=checkbox]'))await c.check().catch(()=>{});await p.click('button:has-text("Create account")');
await p.waitForTimeout(6000);const k=code(e);const i=await p.$('input[name=code],input[inputmode=numeric],input[autocomplete=one-time-code]');if(i&&k){await i.fill(k);await p.keyboard.press('Enter');await p.waitForTimeout(6000)}
await p.goto(B+'/genesis/new');await p.waitForTimeout(4000);console.log(p.url(),(await p.innerText('main')).slice(0,200));await b.close()})()
