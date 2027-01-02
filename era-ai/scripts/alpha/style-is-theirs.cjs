/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Era DNA is the owner's, and lasts. EMAIL/PROFILE = owner A; the other account = EMAIL2/PROFILE2. PROJ = a finished edit of A.
const {open,B,out,rows:begin}=require('./lib.cjs');const fs=require('fs');const O=out('style');const fresh='clean-'+Date.now();
const {rows,ok}=begin();
const mk=p=>(u,m='GET',body)=>p.evaluate(async([u,m,body])=>{const r=await fetch('/api/genesis/engine/'+u,{method:m,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json().catch(()=>null)}},[u,m,body]);
const E1=process.env.EMAIL,E2=process.env.EMAIL2,P2=process.env.PROFILE2,PROJ=process.env.PROJ;
(async()=>{let {b,p}=await open();let a=mk(p);try{
await p.goto(B+'/genesis/style');await p.waitForTimeout(2000);
let r=await a('styles','POST',{name:'Proof style',context:'',consent:true,project_id:PROJ});const id=r.data&&(r.data.profile||r.data).profile_id;ok('a style test starts',r.status===201&&id,JSON.stringify(r.data).slice(0,160));
let n=0,T=Date.now(),last='';while(Date.now()-T<240000){const q=(await a(`styles/${id}/next`)).data||{};last=q.state;if(q.state==='finished')break;if(q.state==='no_clips')break;if(q.state!=='question'){await p.waitForTimeout(1500);continue}
 const z=await a(`styles/${id}/answer`,'POST',{question:q.question.id,choice:'left'});if(z.status!==200){console.log(z.status,JSON.stringify(z.data).slice(0,200));break}n++}
console.log('test took',Math.round((Date.now()-T)/1000)+'s','ended',last);
r=await a('styles/'+id);const s1=r.data.profile||r.data;ok('the answers are saved',n>=8,n+' answers');fs.writeFileSync(O+'/profile.json',JSON.stringify(r.data,null,1));
const vals=x=>JSON.stringify([(x.profile||x).lines,(x.profile||x).taste,(x.profile||x).votes]);const v1=vals(r.data);
await b.close();
// signed out: a browser that knows nobody
({b,p}=await open(null,{profile:fresh,nologin:true}));await p.goto(B+'/');a=mk(p);r=await a('styles');ok('signed out: no styles are given',r.status===401||r.status===403,r.status);await b.close();
({b,p}=await open(null,{profile:fresh}));a=mk(p);await p.goto(B+'/genesis/style');await p.waitForTimeout(2500);r=await a('styles/'+id);ok('after signing in on a new browser the style is the same',r.status===200&&vals(r.data)===v1);ok('and the page shows it',/Proof style/.test(await p.innerText('main')));await p.screenshot({path:O+'/after-signin.png',fullPage:true});
await p.goto(B+'/genesis/new');await p.waitForTimeout(2500);ok('a new edit offers it',/Proof style/.test(await p.innerText('main'))||await p.locator('option:has-text("Proof style")').count()>0);await p.screenshot({path:O+'/new-edit.png',fullPage:true});await b.close();
// somebody else
({b,p}=await open(null,{profile:P2,nologin:true}));process.env.EMAIL=E2;await b.close();({b,p}=await open(null,{profile:P2}));const o=mk(p);r=await o('styles');ok('another account does not see it',r.status===200&&!JSON.stringify(r.data).includes(id));
for(const [m,u,bd] of [['GET','styles/'+id],['PATCH','styles/'+id,{name:'mine now'}],['POST',`styles/${id}/reset`,{}],['POST',`styles/${id}/copy`,{name:'x'}],['DELETE','styles/'+id],['GET','projects/'+PROJ],['POST',`projects/${PROJ}/revise`,{request:'make it red'}],['GET',`projects/${PROJ}/preview`]]){r=await o(u,m,bd);ok(`another account: ${m} ${u.split('/')[0]}/${u.split('/').slice(2).join('/')} is refused`,r.status===404||r.status===403,r.status)}
await b.close();process.env.EMAIL=E1;
({b,p}=await open(null,{profile:fresh}));a=mk(p);r=await a('styles/'+id);ok('nothing of it changed',vals(r.data)===v1&&/^Proof style/.test((r.data.profile||r.data).name));
r=await a('styles/'+id,'PATCH',{enabled:false});ok('it can be switched off',r.status===200&&(r.data.profile||r.data).enabled===false);r=await a('styles/'+id,'PATCH',{enabled:true});ok('and on',r.status===200);
r=await a(`styles/${id}/reset`,'POST',{});ok('it can be taken again',r.status===200,r.status);r=await a('styles/'+id,'DELETE');ok('it can be deleted',r.status<300,r.status);r=await a('styles');ok('and is gone',!JSON.stringify(r.data).includes(id));
}catch(e){ok('no exception',false,String(e).slice(0,300))}finally{fs.writeFileSync(O+'/dna.json',JSON.stringify(rows,null,1));await b.close().catch(()=>{})}})()
