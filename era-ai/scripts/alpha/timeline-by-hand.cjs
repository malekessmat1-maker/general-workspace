/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Editing by hand on the timeline, through a refresh, undo, redo and the exported file. PROJ=... EMAIL=... PROFILE=... node manual.cjs
const {open,B,out,media,rows:begin,hash:H}=require('./lib.cjs');const fs=require('fs');const {execSync}=require('child_process');
const P=process.env.PROJ,O=out('timeline');
const M=media(P);
const {rows,ok}=begin();
(async()=>{const {b,p}=await open();try{
const api=u=>p.evaluate(async u=>{const r=await fetch('/api/genesis/engine/'+u);return r.json()},u);
const sec=x=>typeof x==='number'?x:x.value/x.rate;const snap=async()=>{const x=await api('projects/'+P),q=x.project||x,e=JSON.parse(fs.readFileSync(M+`v${q.version}.ets.json`));const v=e.tracks.filter(t=>t.kind==='video').flatMap(t=>t.items);
 return {version:q.version,state:q.state,hash:H(e.tracks),shots:v.map(i=>[sec(i.timeline_start),sec(i.source_in),sec(i.source_out)]),length:v.reduce((a,i)=>a+sec(i.source_out)-sec(i.source_in),0),layers:Object.fromEntries(e.tracks.map(t=>[t.id,H(t.items)]))}};
const wait=async v=>{for(let i=0;i<200;i++){const x=await api('projects/'+P),q=x.project||x;if(q.version>v&&['reviewing','completed','failed'].includes(q.state))break;await p.waitForTimeout(3000)}await p.waitForTimeout(2500);return snap()};
const seen=async()=>(await api('projects/'+P+'/timeline'));
await p.goto(B+'/genesis/'+P);await p.waitForSelector('[data-testid=timeline]',{timeout:60000});await p.waitForTimeout(5000);
const s0=await snap();const pics=await p.locator('[data-testid=timeline] img').count();ok('the shots show pictures of the film',pics>0,pics+' pictures');
await p.screenshot({path:O+'/timeline.png'});
// 1. a shot made shorter at its end
const shots=p.locator('[data-testid=timeline] button[aria-label^="Shots:"]');const n=await shots.count();let k=0,len=0;for(let i=0;i<n;i++){const w=(await shots.nth(i).boundingBox()).width;if(w>len){len=w;k=i}}
await shots.nth(k).click();await p.waitForSelector('[data-testid=part]');const end=p.locator('[data-testid=part] input[type=range]').nth(1);const [mn,mx]=[+(await end.getAttribute('min')),+(await end.getAttribute('max'))];
await end.focus();for(let i=0;i<14;i++)await p.keyboard.press('ArrowLeft');await p.waitForTimeout(400);const btn=p.locator('[data-testid=part] button:has-text("Trim to")');ok('a trim is offered',await btn.count()===1,await btn.innerText().catch(()=>''));
let t=Date.now();await btn.click();const s1=await wait(s0.version);ok('the trim made one new version',s1.version===s0.version+1,`v${s1.version} in ${Math.round((Date.now()-t)/1000)} s`);
ok('the film is shorter by about what was taken off',s0.length-s1.length>0.6&&s0.length-s1.length<2.4,`${s0.length.toFixed(2)} -> ${s1.length.toFixed(2)} s, shot ${mn}-${mx}`);
ok('it starts with the same shot',JSON.stringify(s0.shots[0])===JSON.stringify(s1.shots[0])||k===0,JSON.stringify([s0.shots[0],s1.shots[0]]));
await p.screenshot({path:O+'/trimmed.png'});
// 2. refresh keeps it
await p.reload();await p.waitForSelector('[data-testid=timeline]');await p.waitForTimeout(3000);ok('a refresh keeps the version',(await snap()).hash===s1.hash);
// 3. one graphic moved by words said about that block, only that
const g=p.locator('[data-testid=timeline] button[aria-label^="Graphics:"]');const gs=await g.count();ok('there are graphics to move',gs>0,gs+'');
if(gs){await g.first().click();await p.waitForSelector('[data-testid=part]');const label=await g.first().getAttribute('aria-label');await p.fill('#about','Move this graphic lower');t=Date.now();await p.click('[data-testid=part] button:has-text("Send")');await p.waitForTimeout(5000);
 const s2=await wait(s1.version);await p.waitForTimeout(500);const said=(await p.locator('[data-testid=conversation] li').allInnerTexts()).slice(-2).join(' | ').slice(0,300);
 ok('moving a graphic made a version',s2.version>s1.version,`${label} v${s2.version} in ${Math.round((Date.now()-t)/1000)} s: ${said}`);ok('the shots stayed',JSON.stringify(s2.shots)===JSON.stringify(s1.shots));ok('the captions stayed',s2.layers.genesis_captions===s1.layers.genesis_captions);
 if(s2.version>s1.version){await p.locator('button:has-text("Undo")').first().click();await p.waitForTimeout(6000);ok('undo takes the move back',(await snap()).hash===s1.hash);await p.locator('button:has-text("Redo")').first().click();await p.waitForTimeout(6000);ok('redo brings it back',(await snap()).hash===s2.hash)}}
// 4. export and the file that is downloaded
const last=await snap();t=Date.now();await p.locator('button:text-is("Export")').click();await p.waitForSelector('[data-testid=download]',{timeout:900000});const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-testid=download]')]);await d.saveAs(O+'/export.mp4');
const pr=JSON.parse(execSync(`ffprobe -v error -show_entries stream=codec_type,width,height,duration,nb_frames -of json ${O}/export.mp4`));const v=pr.streams.find(x=>x.codec_type==='video'),a=pr.streams.find(x=>x.codec_type==='audio');
const bad=execSync(`ffmpeg -v error -i ${O}/export.mp4 -f null - 2>&1 | wc -l`).toString().trim();
ok('the exported file decodes',bad==='0',`${v.width}x${v.height} ${v.duration}s in ${Math.round((Date.now()-t)/1000)} s`);ok('it is as long as the timeline',Math.abs(v.duration-last.length)<0.15,`${v.duration} and ${last.length.toFixed(2)}`);ok('picture and sound are equally long',a&&Math.abs(a.duration-v.duration)<0.1,a&&a.duration);
}catch(e){ok('no exception',false,String(e).slice(0,400));await p.screenshot({path:O+'/err.png'}).catch(()=>{})}
finally{fs.writeFileSync(O+'/manual.json',JSON.stringify(rows,null,1));await b.close()}})()
