/**
 * Six short pieces written entirely as fragment shaders: every pixel is computed from code, with no
 * camera, footage, stock or image model. Each one is a `film(uv, t)` returning a colour.
 */
const COMMON = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 R; uniform float T; out vec4 O;
#define PI 3.14159265
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=rot(.5)*p*2.03;a*=.5;}return s;}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
// A walking figure, in screen space. Returns coverage, 0 to 1.
float walker(vec2 p,float s,float t){
  p/=s;float k=sin(t*3.2),b=abs(cos(t*3.2))*.012;p.y-=b;
  float d=length(p-vec2(0,.42))-.052;
  d=min(d,seg(p,vec2(0,.34),vec2(0,.12),.058));
  d=min(d,seg(p,vec2(0,.12),vec2(k*.07,-.13),.03));d=min(d,seg(p,vec2(k*.07,-.13),vec2(k*.12,-.36),.024));
  d=min(d,seg(p,vec2(0,.12),vec2(-k*.07,-.13),.03));d=min(d,seg(p,vec2(-k*.07,-.13),vec2(-k*.12,-.36),.024));
  d=min(d,seg(p,vec2(0,.32),vec2(-k*.07,.14),.022));d=min(d,seg(p,vec2(0,.32),vec2(k*.07,.14),.022));
  // coat
  d=min(d,max(seg(p,vec2(0,.3),vec2(0,-.06),.075+max(0.,.1-p.y)*.25),-p.y-.06));
  return smoothstep(.006,-.002,d);
}
vec3 grade(vec3 c,vec2 uv){
  c=c/(1.+c*.35);c=pow(max(c,0.),vec3(.88));
  c=mix(c,c*c*(3.-2.*c),.35);
  float v=dot(uv,uv);c*=1.-.55*v;
  c+=(h21(uv*R+fract(T)*91.)-.5)*.045;
  return c;
}
`;

const MAIN = /* glsl */ `
void main(){vec2 uv=(2.*gl_FragCoord.xy-R)/R.y;O=vec4(grade(film(uv,T),uv*vec2(R.y/R.x,1.)),1.);}
`;

const neonRain = /* glsl */ `
float city(vec3 p){
  vec2 c=floor(p.xz/5.);if(abs(c.x+.5)<1.)return min(p.y,1e3);
  float h=5.+h21(c)*22.;vec3 q=p;q.xz=mod(q.xz,5.)-2.5;
  return min(p.y,box(q-vec3(0,h*.5,0),vec3(1.9,h*.5,1.9)));
}
float march(vec3 ro,vec3 rd,float mx){float t=.05;for(int i=0;i<72;i++){float d=city(ro+rd*t);if(d<.004||t>mx)break;t+=d*.8;}return t;}
vec3 fogC(vec3 rd){return mix(vec3(.45,.13,.1),vec3(.03,.05,.13),smoothstep(-.02,.42,rd.y));}
vec3 facade(vec3 p,vec3 n){
  vec2 c=floor(p.xz/5.);vec2 f=abs(n.x)>.5?p.zy:p.xy;vec2 g=floor(f*vec2(2.2,1.6));
  float on=step(.66,h21(g+c*7.));vec2 w=fract(f*vec2(2.2,1.6));
  float pane=smoothstep(.1,.16,w.x)*smoothstep(.9,.84,w.x)*smoothstep(.15,.22,w.y)*smoothstep(.85,.78,w.y);
  vec3 tint=mix(vec3(1.,.42,.14),vec3(.2,.85,.95),step(.62,h21(g+c*3.)));
  tint=mix(tint,vec3(1.,.15,.45),step(.86,h21(g-c)));
  return vec3(.012,.015,.03)+tint*on*pane*1.5;
}
vec3 shade(vec3 ro,vec3 rd,float t,float mx){
  if(t>mx)return fogC(rd);
  vec3 p=ro+rd*t;vec2 e=vec2(.01,0);
  vec3 n=normalize(vec3(city(p+e.xyy)-city(p-e.xyy),city(p+e.yxy)-city(p-e.yxy),city(p+e.yyx)-city(p-e.yyx)));
  return mix(facade(p,n),fogC(rd),1.-exp(-t*.028));
}
vec3 film(vec2 uv,float t){
  float z=t*3.2;vec3 ro=vec3(sin(t*.17)*.9,1.15+sin(t*.31)*.1,z);
  vec3 rd=normalize(vec3(uv.x,uv.y+.14,1.45));rd.xz*=rot(sin(t*.13)*.08);
  float tt=march(ro,rd,90.);vec3 p=ro+rd*tt;vec3 c;
  if(tt<90.&&p.y<.02){
    // Wet street: mirror the city, broken up by ripples
    vec2 rp=p.xz*5.;vec3 n=normalize(vec3((n2(rp+t*4.)-.5)*.1,1.,(n2(rp.yx-t*3.)-.5)*.1));
    vec3 rr=reflect(rd,n);float t2=march(p+n*.03,rr,60.);
    c=shade(p,rr,t2,60.)*.92+vec3(.008,.01,.016);
    c=mix(c,fogC(rd),1.-exp(-tt*.028));
  } else c=shade(ro,rd,tt,90.);
  // Rain
  for(int i=0;i<3;i++){float s=float(i)+1.;vec2 q=uv*vec2(26.*s,2.2*s)+vec2(sin(float(i))*3.,t*(7.+s*2.));q.x+=q.y*.05;vec2 g=floor(q);vec2 f=fract(q);
    c+=vec3(.5,.6,.7)*.17*step(.965,h21(g))*smoothstep(.5,.0,abs(f.x-.5))*smoothstep(0.,.3,f.y)*smoothstep(1.,.5,f.y)/s;}
  // The woman in the red coat
  vec2 w=uv-vec2(.05+sin(t*.17)*.04,-.33);float a=walker(w,.58,t);
  vec3 coat=mix(vec3(.62,.06,.05),vec3(.015),smoothstep(.1,.24,w.y));coat+=vec3(.5,.25,.18)*smoothstep(.09,.0,abs(w.x-.03))*.2;
  c=mix(c,coat,a);
  // Her reflection
  vec2 rw=vec2(w.x+sin(uv.y*50.+t*6.)*.006,-w.y-.42);c=mix(c,vec3(.34,.04,.04),walker(rw,.58,t)*.42);
  return c*(1.+.06*sin(t*19.));
}`;

const saltMoon = /* glsl */ `
float dune(vec2 p){float a=fbm(p*.13+vec2(0,4.))*5.4;a+=(1.-abs(sin(p.x*.32+fbm(p*.2)*4.)))*.8;a+=n2(p*vec2(4.,14.))*.03;return a;}
vec3 sky(vec3 rd,vec3 m){
  vec3 c=mix(vec3(.85,.34,.16),vec3(.05,.05,.16),smoothstep(-.02,.42,rd.y));
  float d=length(rd-m);float disc=smoothstep(.235,.23,d);
  float crater=fbm(rd.xy*24.)*.28+fbm(rd.xy*6.)*.28;
  c+=vec3(1.,.82,.66)*disc*(.62+crater)+vec3(1.,.45,.2)*exp(-d*3.4)*.42;
  vec2 g=rd.xy*160.;c+=vec3(1.)*step(.994,h21(floor(g)))*smoothstep(.16,.48,rd.y)*(1.-disc)*.7;
  return c;
}
vec3 film(vec2 uv,float t){
  vec3 ro=vec3(t*1.3,0.,t*.4);ro.y=dune(ro.xz)+2.1;
  vec3 rd=normalize(vec3(uv.x,uv.y+.06,1.5));vec3 m=normalize(vec3(.1,.33,1.));
  vec3 c=sky(rd,m);float s=.1;bool hit=false;
  for(int i=0;i<90;i++){vec3 p=ro+rd*s;float d=p.y-dune(p.xz);if(d<.006*s){hit=true;break;}s+=d*.5;if(s>70.)break;}
  if(hit){vec3 p=ro+rd*s;vec2 e=vec2(.03,0);vec3 n=normalize(vec3(dune(p.xz-e.xy)-dune(p.xz+e.xy),.06,dune(p.xz-e.yx)-dune(p.xz+e.yx)));
    vec3 l=normalize(vec3(-.3,.34,1.));float dif=max(dot(n,l),0.);
    vec3 g=vec3(.92,.47,.25)*dif*1.3+vec3(.08,.06,.17);g*=.9+n2(p.xz*30.)*.14;
    c=mix(g,c,1.-exp(-s*.042));}
  // Dust
  c+=vec3(1.,.55,.3)*fbm(uv*3.+vec2(t*.25,0.))*.12*smoothstep(.2,-.3,uv.y);
  // A lone traveller on the ridge
  vec2 w=uv-vec2(-.52,-.2);float a=walker(w,.26,t*.7);c=mix(c,vec3(.03,.018,.03),a);
  return c;
}`;

const theKeeper = /* glsl */ `
float sea(vec2 p,float t){float h=0.,a=.42,f=.5;for(int i=0;i<6;i++){vec2 d=vec2(cos(float(i)*1.9),sin(float(i)*1.9));float w=dot(d,p)*f+t*(1.1+float(i)*.22);h+=a*(1.-abs(sin(w)))*(1.-abs(sin(w)));a*=.62;f*=1.72;}return h;}
vec3 film(vec2 uv,float t){
  float flash=pow(max(0.,sin(t*.71)*sin(t*1.93)*sin(t*.37+1.)),9.)*5.;
  vec3 rd=normalize(vec3(uv.x,uv.y+.11,1.3));vec3 ro=vec3(0.,1.7+sin(t*.5)*.14,t*.75);
  rd.xy*=rot(sin(t*.42)*.028);
  float cl=fbm(rd.xy/max(rd.z,.2)*2.2+vec2(t*.09,t*.03));
  vec3 c=mix(vec3(.05,.07,.11),vec3(.2,.26,.33),smoothstep(.25,.82,cl))*smoothstep(-.06,.2,rd.y+.1);
  c+=vec3(.55,.62,.8)*flash*cl;
  // Sea
  float s=.5;bool hit=false;for(int i=0;i<70;i++){vec3 p=ro+rd*s;float d=p.y-sea(p.xz,t);if(d<.005*s){hit=true;break;}s+=d*.6;if(s>60.)break;}
  vec2 lh=vec2(.74,-.03);float ang=t*.8;
  if(hit){vec3 p=ro+rd*s;vec2 e=vec2(.03,0);vec3 n=normalize(vec3(sea(p.xz-e.xy,t)-sea(p.xz+e.xy,t),.06,sea(p.xz-e.yx,t)-sea(p.xz+e.yx,t)));
    float fr=pow(1.-max(dot(n,-rd),0.),4.);vec3 w=vec3(.01,.045,.07)+vec3(.13,.2,.27)*fr*1.6;
    w+=vec3(.75,.9,.95)*smoothstep(.72,1.15,p.y)*(.6+n2(p.xz*6.)*.6)*.5;
    w+=vec3(.5,.56,.72)*flash*fr;c=mix(w,c,1.-exp(-s*.05));}
  // Beam
  vec2 q=uv-lh;float a=atan(q.y,q.x);float sweep=cos(a-(PI+sin(ang)*.62));
  float beam=smoothstep(.972,.998,sweep)*exp(-length(q)*.72);
  c+=vec3(1.,.82,.52)*beam*(1.+fbm(uv*5.+t*.4)*.8)*.72;
  // Tower and rock
  float tower=max(abs(q.x)-mix(.04,.062,clamp((-q.y)/.42,0.,1.)),max(q.y-.01,-q.y-.42));
  float rock=uv.y-(-.45+.13*exp(-pow((uv.x-.74)*3.,2.))+fbm(uv*vec2(5.,2.))*.09);
  vec3 sil=vec3(.012,.016,.024)+vec3(.3,.34,.45)*flash*.2;
  c=mix(c,sil,smoothstep(.005,-.002,tower));
  c=mix(c,vec3(.95,.92,.82)*1.3,smoothstep(.024,.012,length(q-vec2(0,.02))));
  c+=vec3(1.,.76,.42)*exp(-length(q-vec2(0,.02))*12.)*.7;
  c=mix(c,sil,smoothstep(.01,-.01,rock));
  // Rain
  vec2 r=uv*vec2(30.,2.)+vec2(uv.y*5.,t*11.);c+=vec3(.5,.55,.6)*.13*step(.97,h21(floor(r)))*smoothstep(.5,0.,abs(fract(r.x)-.5));
  return c;
}`;

const orbit = /* glsl */ `
vec3 film(vec2 uv,float t){
  vec3 c=vec3(0.);vec2 g=uv*90.;c+=vec3(.9,.95,1.)*step(.989,h21(floor(g)))*h21(floor(g)+3.)*.8;
  c+=vec3(.14,.08,.22)*fbm(uv*1.6+7.)*.42;
  vec2 q=uv-vec2(-.1,-1.26);float R0=1.72;float l=length(q);
  vec3 sun=normalize(vec3(.93,.34,-.16));
  if(l<R0){
    vec3 n=vec3(q,sqrt(R0*R0-l*l))/R0;n.xz*=rot(t*.035);
    vec2 s=vec2(atan(n.x,n.z)*1.5,n.y*2.4);
    float land=smoothstep(.49,.53,fbm(s*2.3));
    vec3 b=mix(vec3(.01,.045,.12),vec3(.09,.15,.07),land);
    vec3 nn=vec3(q,sqrt(R0*R0-l*l))/R0;float day=dot(nn,sun);
    float cl=smoothstep(.5,.78,fbm(s*3.7+vec2(t*.016,0.)));
    vec3 lit=mix(b,vec3(.95),cl*.85)*max(day,0.)*1.5;
    // Cities at night, along the coasts
    vec2 cg=s*42.;float city=step(.82,h21(floor(cg)))*land*smoothstep(.0,.09,1.-fbm(s*2.3)*1.6)*(.55+.45*sin(h21(floor(cg))*40.+t*2.));
    lit+=vec3(1.,.62,.26)*city*smoothstep(.1,-.16,day)*(1.-cl)*1.7;
    c=lit;
    float rim=pow(1.-nn.z,3.2);c+=vec3(.25,.5,1.)*rim*max(day+.35,0.)*1.05;
  }
  // Atmosphere and sunrise
  float glow=exp(-max(l-R0,0.)*17.);vec2 sd=normalize(q);float side=max(dot(sd,normalize(sun.xy)),0.);
  if(l>=R0)c+=vec3(.25,.55,1.)*glow*(.15+side*1.2);
  c+=vec3(1.,.62,.3)*exp(-abs(l-R0)*32.)*pow(side,5.)*2.8;
  c+=vec3(1.,.82,.55)*exp(-length(uv-vec2(1.62,.48))*3.)*.42;
  return c;
}`;

const noctis = /* glsl */ `
float sdB(vec3 p){
  float body=box(p-vec3(0,-.1,0),vec3(.42,.52,.17))-.06;
  float neck=max(length(p.xz)-.085,abs(p.y-.52)-.09);
  float cap=max(length(p.xz)-.135,abs(p.y-.76)-.17)-.012;
  return min(min(body,neck),cap);
}
vec3 nor(vec3 p){vec2 e=vec2(.002,0);return normalize(vec3(sdB(p+e.xyy)-sdB(p-e.xyy),sdB(p+e.yxy)-sdB(p-e.yxy),sdB(p+e.yyx)-sdB(p-e.yyx)));}
vec3 env(vec3 d){float a=smoothstep(.1,.0,abs(d.x-.62))*smoothstep(-.7,.2,d.y)+smoothstep(.05,.0,abs(d.x+.72))*.55;return vec3(.03,.018,.015)+vec3(1.,.5,.22)*a*2.1;}
vec3 film(vec2 uv,float t){
  vec3 bg=vec3(.03,.014,.012)+vec3(.8,.25,.08)*exp(-length(uv-vec2(0,.05))*1.45)*.8;
  bg+=vec3(.9,.45,.2)*fbm(uv*2.2+vec2(t*.1,-t*.2))*exp(-length(uv)*1.2)*.32;
  float a=t*.42;vec3 ro=vec3(sin(a)*2.9,.28,cos(a)*-2.9);vec3 f=normalize(-ro+vec3(0,.1,0));vec3 r=normalize(cross(vec3(0,1,0),f));vec3 u=cross(f,r);
  vec3 rd=normalize(f*2.+r*uv.x+u*uv.y);vec3 c=bg;
  // Polished floor
  float fl=(-.70-ro.y)/rd.y;vec3 reflO=vec3(0.),reflD=vec3(0.);bool hasR=false;
  if(fl>0.){vec3 p=ro+rd*fl;c=mix(bg,vec3(.012)+vec3(.65,.2,.07)*exp(-length(p.xz)*1.2)*.42,smoothstep(7.,1.,length(p.xz)));reflO=p+vec3(0,.002,0);reflD=reflect(rd,vec3(0,1,0));hasR=true;}
  float s=0.;bool hit=false;for(int i=0;i<64;i++){float d=sdB(ro+rd*s);if(d<.001){hit=true;break;}s+=d;if(s>9.)break;}
  if(hasR&&!hit){float s2=0.;for(int i=0;i<36;i++){float d=sdB(reflO+reflD*s2);if(d<.003){c+=vec3(.5,.22,.08)*exp(-s2*1.6)*.75;break;}s2+=d;if(s2>4.)break;}}
  if(hit){vec3 p=ro+rd*s,n=nor(p);float fr=.05+.95*pow(1.-max(dot(n,-rd),0.),4.);vec3 rf=reflect(rd,n);
    if(p.y>.58){vec3 g=vec3(.92,.66,.3);c=g*(.12+env(rf)*1.05)+g*pow(max(dot(rf,normalize(vec3(.5,.6,-.4))),0.),40.)*1.7;}
    else{float lev=smoothstep(.27,.25,p.y+sin(p.x*5.+t)*.006);vec3 liq=mix(vec3(.2,.04,.01),vec3(1.,.42,.07),smoothstep(-.6,.3,p.y))*lev;
      c=mix(liq*(.55+.5*max(dot(n,normalize(vec3(.2,.5,-1.))),0.))+bg*.18,env(rf)*1.05,fr);
      // Embossed gold monogram: a plain bar, no lettering
      c=mix(c,vec3(.9,.66,.3)*(.3+env(rf)),smoothstep(.012,.006,abs(p.y+.1))*smoothstep(.2,.19,abs(p.x))*step(.15,abs(p.z)));}
  }
  // Rising sparks
  for(int i=0;i<16;i++){float k=float(i);vec2 ps=vec2(sin(k*12.9)*1.45,mod(k*.37+t*(.05+fract(k*.31)*.1),2.2)-1.1);c+=vec3(1.,.55,.2)*smoothstep(.01,.0,length(uv-ps))*.7+vec3(1.,.4,.1)*exp(-length(uv-ps)*30.)*.3;}
  return c;
}`;

const solara = /* glsl */ `
float sdC(vec3 p){vec2 d=vec2(length(p.xz)-.36,abs(p.y)-.72);return min(max(d.x,d.y),0.)+length(max(d,0.))-.03;}
float drops(vec3 p,float t){float m=1e3;for(int i=0;i<12;i++){float k=float(i);float a=k*2.4+t*(.4+fract(k*.17)*.4);vec3 c=vec3(cos(a)*(.74+fract(k*.3)*.42),sin(k*7.+t*.5)*.82,sin(a)*(.6+fract(k*.71)*.3));m=min(m,length(p-c)-(.018+fract(k*.77)*.042));}return m;}
float scene(vec3 p,float t){vec3 q=p;q.xz*=rot(t*.58);return min(sdC(q),drops(p,t));}
vec3 film(vec2 uv,float t){
  float k=sin(uv.y*1.3+uv.x*.8+t*.3)*.5+.5;
  vec3 c=mix(vec3(1.,.35,.05),vec3(.98,.13,.32),k);c=mix(c,vec3(1.,.86,.35),exp(-length(uv-vec2(.35,.34))*1.6));
  // Sun bursts spinning behind the can
  float aa=atan(uv.y,uv.x)+t*.09;c=mix(c,c*1.2,smoothstep(.0,.03,sin(aa*12.))*.26);
  vec3 ro=vec3(0,0,3.1),rd=normalize(vec3(uv*vec2(1.,1.),-1.9));rd.xy*=rot(sin(t*.5)*.07);
  float s=1.;bool hit=false;for(int i=0;i<64;i++){float d=scene(ro+rd*s,t);if(d<.001){hit=true;break;}s+=d;if(s>7.)break;}
  if(hit){vec3 p=ro+rd*s;vec2 e=vec2(.002,0);vec3 n=normalize(vec3(scene(p+e.xyy,t)-scene(p-e.xyy,t),scene(p+e.yxy,t)-scene(p-e.yxy,t),scene(p+e.yyx,t)-scene(p-e.yyx,t)));
    vec3 q=p;q.xz*=rot(t*.58);vec3 l=normalize(vec3(.6,.7,.9));float dif=max(dot(n,l),0.);vec3 rr=reflect(rd,n);float sp=pow(max(dot(rr,l),0.),60.);
    if(sdC(q)<.01){
      float u=atan(q.x,q.z),v=q.y;
      vec3 lab=vec3(.98,.95,.86);lab=mix(lab,vec3(.95,.2,.13),smoothstep(.0,.01,sin(u*2.-v*3.6+.6)));
      lab=mix(lab,vec3(1.,.72,.1),smoothstep(.3,.29,length(vec2(sin(u*1.)*.9,v-.05))));
      lab=mix(lab,vec3(.76,.76,.8),smoothstep(.66,.68,abs(v)));
      float wet=step(.6,n2(vec2(u*17.,v*22.)))*smoothstep(.1,.0,n2(vec2(u*17.,v*22.)*1.7));
      c=lab*(.42+dif*.75)+vec3(1.)*sp*.9+vec3(1.)*pow(1.-max(dot(n,-rd),0.),3.)*.28+vec3(.5)*wet*.5;
    } else c=mix(c*1.25,vec3(1.),pow(1.-max(dot(n,-rd),0.),2.)*.75)+vec3(1.)*sp;
  }
  // Cold mist
  c=mix(c,vec3(1.,.96,.9),fbm(uv*2.2+vec2(t*.15,t*.26))*smoothstep(-.32,-1.,uv.y)*.75);
  return c;
}`;

export type Film = { id: string; title: string; kind: "Short film" | "Video" | "Ad"; line: string; source: string };

const build = (body: string) => COMMON + body + MAIN;

export const FILMS: Film[] = [
  { id: "neon", title: "Neon Rain", kind: "Short film", line: "A woman in a red coat walks home through a city that never existed.", source: build(neonRain) },
  { id: "salt", title: "Salt Moon", kind: "Short film", line: "One traveller, an endless desert and a moon far too close.", source: build(saltMoon) },
  { id: "keeper", title: "The Keeper", kind: "Short film", line: "A storm, a black sea and the last light on the coast.", source: build(theKeeper) },
  { id: "orbit", title: "First Light", kind: "Video", line: "Dawn crosses the planet and the cities switch off, one coast at a time.", source: build(orbit) },
  { id: "noctis", title: "Noctis", kind: "Ad", line: "A perfume ad for a brand we made up. Glass, gold and slow embers.", source: build(noctis) },
  { id: "solara", title: "Solara", kind: "Ad", line: "A drinks ad for a brand we made up. Ice cold, full colour.", source: build(solara) },
];

export const VERTEX = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
