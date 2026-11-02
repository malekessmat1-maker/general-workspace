/**
 * The AI cinema. Some pieces are clips from an AI video model; the rest are fragment shaders, where
 * every pixel is computed from code. Each shader is a `film(uv, t)` returning a colour.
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

/** `source` is a shader written in code; `video` is a clip generated by an AI video model. */
export type Film = { id: string; title: string; kind: "Short film" | "Video" | "Ad"; line: string; source?: string; video?: string; seconds?: number };

const build = (body: string) => COMMON + body + MAIN;

export const FILMS: Film[] = [
  { id: "neon", title: "Neon Rain", kind: "Short film", line: "A woman in a red coat walks home through a city that never existed.", video: "/reel/ai-neon", seconds: 10 },
  { id: "salt", title: "Salt Moon", kind: "Short film", line: "One traveller, an endless desert and a moon far too close.", video: "/reel/ai-salt", seconds: 10 },
  { id: "keeper", title: "The Keeper", kind: "Short film", line: "A storm, a black sea and the last light on the coast.", video: "/reel/ai-keeper", seconds: 8.5 },
  { id: "orbit", title: "First Light", kind: "Video", line: "Dawn crosses the planet and the cities switch off, one coast at a time.", source: build(orbit) },
  { id: "noctis", title: "Noctis", kind: "Ad", line: "A perfume ad for a brand we made up. Glass, gold and slow embers.", source: build(noctis) },
  { id: "solara", title: "Solara", kind: "Ad", line: "A drinks ad for a brand we made up. Ice cold, full colour.", source: build(solara) },
];

export const VERTEX = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
