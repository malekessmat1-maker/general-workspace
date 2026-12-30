/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// "Did you use my reference?" in every state a project can be in. Questions must change nothing, and the answer must fit
// what the engine kept on this computer. usage: STATES='[["finished with example","proj_x","used"],["cancelled","proj_y","none"]]' EMAIL=... PROFILE=... node chat-states.cjs
// expected: used (yes or partly, with a time in the film) | none (there was no example) | waiting (no film yet: says so, claims nothing)
const {open,B,out,media,rows:begin,hash:H}=require('./lib.cjs');const fs=require('fs'),path=require('path');
const O=out('chat-states'),{rows,ok}=begin();
const kept=P=>{const M=media(P),q=JSON.parse(fs.readFileSync(path.join(M,'../project.json')));const e=M+`v${q.version}.ets.json`;return {version:q.version,state:q.state,timeline:fs.existsSync(e)?H(fs.readFileSync(e)):null,films:fs.readdirSync(M).filter(f=>/^preview_v/.test(f)).join()}};
const ASK=['Did you use my reference?','انت استخدمت الريفرنس ولا لأ؟','esta5demt el reference wala la2?'];
(async()=>{const {b,p}=await open();try{for(const [label,P,expect] of JSON.parse(process.env.STATES)){
 await p.goto(B+'/genesis/'+P);await p.waitForTimeout(6000);const before=kept(P),box=p.locator('#ask');
 if(!await box.count()){ok(label+': there is a place to ask',false,(await p.locator('main').innerText()).replace(/\s+/g,' ').slice(0,300));await p.screenshot({path:O+P+'.png'});continue}
 for(const q of ASK){await box.fill(q);await box.press('Enter');await p.waitForTimeout(4500);
  const all=(await p.locator('[data-testid=conversation]').innerText()).replace(/\s+/g,' ');const a=all.slice(all.lastIndexOf(q)+q.length).trim();const after=kept(P);
  const still=after.version===before.version&&after.timeline===before.timeline&&after.films===before.films&&(expect==='waiting'||after.state===before.state);
  ok(`${label}: asking changes nothing (${q})`,still);
  const time=/\d:\d\d/.test(a),no=/^(no|not yet)\b|^لأ|^لسه/i.test(a);
  ok(`${label}: the answer fits (${q})`,a.length>20&&(expect==='used'?time&&/^(yes|partly|أيوه|جزئي)/i.test(a):expect==='none'?no&&!time:!time),a.slice(-700))}
 await p.screenshot({path:O+P+'.png'})}
}catch(e){ok('no exception',false,String(e).slice(0,400))}finally{fs.writeFileSync(O+'states.json',JSON.stringify(rows,null,1));await b.close()}})()
