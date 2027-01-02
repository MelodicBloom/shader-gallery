// Original Chrysalis scenes — Jennipher Laura / MelodicBloom. Mode via window.__sceneMode
// 0 Petal Portals: raymarched SDF tunnel, soft shadows + AO, thin-film fresnel, GGX, volumetrics
// 1 Ribbon Reef: volumetric shafts (transmittance + phase), SSS kelp, chromatic caustics, fog
// 2 Mandala Planet: raymarched SDF planet + banded ring disc + petal torus + 6 moons
// 3 Ink Bloom: orange+green ink on dark, clear bubbles, mandala under, drag stirs
// Art direction Jan 1: fixed Chrysalis stops (violet/teal/gold/rose), no cosine rainbow;
// smoked glass / silk kelp / ivory-gold ring / focal ink bloom. Brainstorm top-1 each:
// gate-pass pulse, drag current, eclipse sweep, tap ripple rings.
// Channels stay separate: audio bass/mid/treble arrive only via window.__lab (controls.js);
// pointer/touch (pos, velocity, pressure, tap ripple, pinch) is scene-local state below and
// never writes __lab audio fields. Modes 2/3 keep their original pointer behaviour.
(function(){
const mode=window.__sceneMode||0;
const c=document.getElementById('gl'),gl=c.getContext('webgl2',{preserveDrawingBuffer:true,antialias:true});
const vs=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const fs=`#version 300 es
precision highp float;out vec4 o;uniform vec2 R,P,PVEL;uniform float T,SPEED,HUE,TWIST,GLOW,SYM,BASS,MID,TREB,PRESS,PINCH,TOUCH;
uniform vec4 RIP0,RIP1; // xy centre (uv space), z age seconds, w strength
uniform int MODE;
uniform sampler2D MAND;uniform float MAND_ON; // her actual mandala artwork, per-scene asset
uniform float SC0,SC1,SC2; // per-scene instrument controls
uniform float PAL; // preset palette hue, radians
uniform vec3 PALRGB;uniform float PALMIX;
// ---- Chrysalis palette (SPEC hex, authored muted for ACES): ground #050310,
// violet #7c3aed, teal #22d3ee, gold #e8c87a, rose #e879c6, ink #f4eefc.
// Fixed stops only: no cosine rainbow, hue slider = small accent drift, not a race.
const vec3 GROUND=vec3(.012,.006,.030);
const vec3 VIOLET=vec3(.20,.07,.46), VIOLET_D=vec3(.055,.020,.16);
const vec3 TEAL=vec3(.03,.42,.50), TEAL_D=vec3(.008,.11,.15);
const vec3 GOLD=vec3(.91,.78,.48), ROSE=vec3(.58,.20,.46), IVORY=vec3(.96,.93,.86);
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float hexd(vec2 p,float r){p=abs(p);return max(dot(p,vec2(.866,.5)),p.y)-r;}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 grade(vec3 col,vec2 uv){ col=aces(col*1.06);
 float pc=cos(PAL),ps=sin(PAL);
 col=vec3(dot(col,vec3(.299+.701*pc+.168*ps,.587-.587*pc+.330*ps,.114-.114*pc-.497*ps)),
          dot(col,vec3(.299-.299*pc-.328*ps,.587+.413*pc+.035*ps,.114-.114*pc+.292*ps)),
          dot(col,vec3(.299-.300*pc+1.250*ps,.587-.588*pc-1.050*ps,.114+.886*pc-.203*ps)));
 float l=dot(col,vec3(.299,.587,.114));
 if(PALMIX>.01) col=mix(col, PALRGB*(.25+.95*l), PALMIX);
 l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,.52);
 col*=1.-.24*pow(length(uv)*.60,2.4);
 col+=(hash21(gl_FragCoord.xy)-.5)*.010;return clamp(col,0.,1.);}
// her mandala, restrained: violet ground, teal body, rose petals, thin gold rings
vec3 mandala2(vec2 p,float t,float sym){float r=length(p),a=atan(p.y,p.x);
 float pet=.5+.5*cos(a*sym+sin(r*6.-t*.35)*1.3);
 float pet2=.5+.5*cos(a*sym*2.-r*9.+t*.25);
 float ring=.5+.5*cos(r*30.-t*.6+pet*3.);
 vec3 col=mix(VIOLET_D,TEAL_D*1.6,smoothstep(1.25,.05,r));
 col=mix(col,TEAL*.55,smoothstep(.55,.95,pet)*smoothstep(.4,.9,ring)*.55*smoothstep(1.15,.25,r));
 col=mix(col,ROSE*.75,smoothstep(.78,.99,pet)*smoothstep(.55,.95,ring)*.60*smoothstep(1.05,.2,r));
 col+=GOLD*pow(ring,10.)*.55*smoothstep(1.05,.15,r);          // thin gold ring lines
 col+=GOLD*.7*pow(pet2,10.)*pow(ring,4.)*smoothstep(1.1,.2,r); // gold lace points
 col+=IVORY*pow(max(0.,1.-r*2.8),2.)*.35;return col;}
// crisp artwork sample: anisotropy>=8 (JS) + unsharp mask vs mip blur = high MTF, no mush
vec3 mandTex(vec2 uv01){
 vec3 c=texture(MAND,uv01).rgb;
 vec3 blur=textureLod(MAND,uv01,2.5).rgb;
 return clamp(c+(c-blur)*.55,0.,1.15);}
vec3 mandDisc(vec2 p,float crop){ // p in -1..1 disc space; crop trims letterbox bars
 vec2 uv01=vec2(.5+.5*p.x,mix(crop,1.-crop,.5+.5*p.y));
 return mandTex(uv01);}
float caustic(vec2 p,float t){vec2 i=p;float c=1.;float inten=.005;
 for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));
  i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
  c+=1./length(vec2(p.x/(sin(i.x+tt)/inten),p.y/(cos(i.y+tt)/inten)));}
 c/=4.;c=1.17-pow(c,1.4);return clamp(pow(abs(c),7.),0.,1.15);}
// Thin-film interference (Snell + phase flip), lambda 650/550/450nm — see PHYSICS.md
const float N_FILM=1.40;const float FILM_D_UNIT_UM=.18;
vec3 thinFilm(float cosT,float thick){
 float cosTt=sqrt(max(0.,1.-(1.-cosT*cosT)/(N_FILM*N_FILM)));
 float opd=2.*N_FILM*(thick*FILM_D_UNIT_UM)*cosTt;
 return .5+.5*cos(6.2831*opd/vec3(.65,.55,.45)+3.14159);}
float schlick(float cosT,float f0){return f0+(1.-f0)*pow(1.-cosT,5.);}
float ggx(vec3 n,vec3 v,vec3 l,float rough){
 vec3 h=normalize(v+l);float ndh=max(dot(n,h),0.),ndv=max(dot(n,v),.001),ndl=max(dot(n,l),0.);
 float a=rough*rough,a2=a*a;
 float D=a2/(3.14159*pow(ndh*ndh*(a2-1.)+1.,2.));
 float k=rough*.5;float G=(ndv/(ndv*(1.-k)+k))*(ndl/(ndl*(1.-k)+k));
 return D*G*schlick(max(dot(h,v),0.),.045)/max(4.*ndv*ndl,.001)*ndl;}
vec3 rippleField(vec2 uv){
 vec3 acc=vec3(0.);
 for(int i=0;i<2;i++){vec4 rp=i==0?RIP0:RIP1;
  if(rp.w<=.001||rp.z>1.7)continue;
  vec2 d=uv-rp.xy;float dist=length(d)+1e-4;
  float radius=rp.z*1.25;
  float crest=exp(-abs(dist-radius)*13.)*exp(-rp.z*2.1)*rp.w;
  float wake=exp(-abs(dist-radius*.82)*7.)*exp(-rp.z*2.6)*rp.w*.5;
  acc.xy+=d/dist*(crest*.055-wake*.02);
  acc.z+=crest+wake*.6;}
 return acc;}
float pointerFalloff(vec2 uv,float radius){
 vec2 pc=vec2(P.x*2.*R.x/min(R.x,R.y),P.y*2.*R.y/min(R.x,R.y));
 return exp(-dot(uv-pc,uv-pc)/(radius*radius));}

// ---------- MODE 0: Petal Portals — smoked-violet glass gates, gold inlay ----------
// gates Ø ~70% frame width ahead, deep fog, calm flight; gate-pass gold pulse
vec3 mapPetal(vec3 p,float t){
 float S=2.05;float k=floor(p.z/S+.5);float dz=p.z-k*S;
 vec2 q=rot(k*.72+TWIST*p.z*.20+t*.04)*p.xy;
 float r=length(q),th=atan(q.y,q.x);
 float petalWave=cos(th*SYM);
 float tube=.082+.007*petalWave+BASS*.020+PRESS*TOUCH*.014;
 float d;
 if(mod(k,2.)<.5){ // smooth scalloped petal ring (no spikes)
   float Rr=1.28*SC0+.032*petalWave+.012*cos(th*SYM*2.);
   d=length(vec2(r-Rr,dz))-tube;
 }else{ // hex gate
   float hd=hexd(q,1.02+.018*petalWave);
   d=length(vec2(hd,dz))-tube*.95*SC0;
 }
 // slender inner gold ring, counter-rotated, second depth layer
 vec2 q2=rot(-k*.5-TWIST*p.z*.14)*p.xy;
 float dInner=length(vec2(length(q2)-.64,dz))-.026;
 d=smin(d,dInner,.06);
 return vec3(d,k,th);}
vec3 normPetal(vec3 p,float t){float e=.0016;vec2 k=vec2(1.,-1.);
 return normalize(k.xyy*mapPetal(p+k.xyy*e,t).x+k.yyx*mapPetal(p+k.yyx*e,t).x+
                  k.yxy*mapPetal(p+k.yxy*e,t).x+k.xxx*mapPetal(p+k.xxx*e,t).x);}
float softShadowPetal(vec3 ro,vec3 rd,float t){
 float res=1.,dist=.06;
 for(int i=0;i<18;i++){float h=mapPetal(ro+rd*dist,t).x;
  res=min(res,9.*h/dist);dist+=clamp(h,.03,.30);
  if(res<.02||dist>4.5)break;}
 return clamp(res,0.,1.);}
float aoPetal(vec3 p,vec3 n,float t){
 float occ=0.,sca=1.;
 for(int i=0;i<5;i++){float h=.03+.09*float(i);
  occ+=(h-mapPetal(p+n*h,t).x)*sca;sca*=.72;}
 return clamp(1.-1.9*occ,0.,1.);}
vec3 scenePetal(vec2 uv,float t){
 float travel=t*SPEED*1.15*SC1;
 vec3 ro=vec3(sin(t*.23)*.14+P.x*.55+PVEL.x*.08,cos(t*.19)*.11+P.y*.55+PVEL.y*.08,travel);
 vec2 ruv=rot(clamp(-PVEL.x*.14,-.20,.20))*uv;
 vec3 rd=normalize(vec3(ruv*(1.-BASS*.06),1.95*PINCH));
 // deep violet ground, small teal mandala at the vanishing point, sparse dust
 vec3 col=GROUND+vec3(.010,.002,.026)*exp(-length(uv)*1.2);
 vec2 dp=(uv-vec2(P.x,P.y)*.18)/.52;
 float dmask=smoothstep(1.,.985,length(dp))*MAND_ON;
 col=mix(col,mandDisc(dp*rot(t*.03),.20)*(.85+BASS*.5),dmask*.92); // mandala-lotus, crisp
 col+=GOLD*exp(-abs(length(dp)-1.)*38.)*.55*MAND_ON;              // gold rim
 col+=mandala2(uv*3.1,t,SYM)*exp(-length(uv)*2.6)*(.30+BASS*.5)*(1.-dmask);
 float sh=hash21(floor((uv+vec2(0.,travel*.02))*90.));
 col+=IVORY*smoothstep(.996,1.,sh)*.35;
 float dist=0.;vec3 glow=vec3(0.);vec3 hit=vec3(1e5,0.,0.);vec3 pos=ro;
 vec3 trans=vec3(1.);
 for(int i=0;i<72;i++){
   pos=ro+rd*dist;hit=mapPetal(pos,t);
   float d=hit.x;
   float dens=exp(-max(d,0.)*3.4);
   float phase=.55+.45*pow(max(rd.z,0.),3.);
   vec3 scat=mix(VIOLET,TEAL,mod(hit.y,2.))*dens*phase; // alternate violet / teal gates
   glow+=trans*scat*.016*(.7+BASS+PRESS*TOUCH*.5);
   trans*=exp(-dens*vec3(.030,.022,.014));
   if(d<.0022||dist>30.)break;
   dist+=d*.72;
 }
 if(dist<30.){
   vec3 n=normPetal(pos,t);vec3 v=-rd;
   float parity=mod(hit.y,2.);
   vec3 base=mix(VIOLET*.85,TEAL*.62,parity);            // smoked glass body
   vec3 accent=mix(ROSE,TEAL,parity);
   float inlay=.5+.5*sin(hit.z*SYM+sin(pos.z*3.)*1.2);    // fine gold inlay line
   vec3 ld=normalize(vec3(-.45,.65,-.35));
   float shadow=softShadowPetal(pos+n*.012,ld,t);
   float ao=aoPetal(pos,n,t);
   float wrap=pow(clamp((dot(n,ld)+.55)/1.55,0.,1.),1.6);
   float ahead=max(dot(n,vec3(0.,0.,1.)),0.);
   float cosT=max(dot(v,n),0.);
   float fres=schlick(cosT,.045);
   vec3 film=thinFilm(cosT,.85+inlay*1.4+hit.y*.11);
   vec3 surf=base*(.30+1.15*wrap*shadow)*ao*(.42+.80*pow(cosT,.65)); // cylindrical glass volume
   surf+=GOLD*pow(inlay,20.)*.38*(.35+.65*ao);                 // inlay, not stripes
   surf+=TEAL*caustic(pos.xy*1.9+pos.z*.35,t*.65)*.10*ao*shadow;
   surf+=film*fres*1.0;                                        // thin-film rim only
   surf+=accent*pow(1.-cosT,3.)*.48;
   surf+=IVORY*ggx(n,v,ld,.24)*shadow*.85;                     // one clean key spec
   surf+=base*ahead*.7*ao;
   // brainstorm top-1: gold ring pulse as a gate passes the camera
   float passPulse=pow(.5+.5*cos(6.2831*travel/2.05),10.)*exp(-dist*.85);
   surf+=GOLD*passPulse*(.25+.75*pow(1.-cosT,2.))*.9;
   float fog=exp(-dist*SC2)*smoothstep(.05,.95,pos.z-travel); // passing gate dissolves
   vec3 fogCol=mix(GROUND,VIOLET_D,exp(-length(uv)*1.3));
   col=mix(fogCol,surf,fog);
 }
 col+=glow*GLOW*1.15;
 return col*GLOW*(1.+BASS*.35);}

// ---------- MODE 1: Ribbon Reef — silk kelp, teal/jade/violet, gold vein ----------
vec4 blade(vec2 uv,float fi,float layer,float t){
 float depth=1.05+layer*.95;
 float seed=fi*17.31+layer*7.7;
 float xw=-1.55+fi*.39+(hash21(vec2(seed,1.))-.5)*.34+layer*.22;
 float height=.95+hash21(vec2(seed,2.))*.85;
 float wy=uv.y*depth;
 float swayAmp=(.15+.05*sin(seed))*(1.+MID*.9+PRESS*TOUCH*.45);
 float cx=(xw+sin(wy*1.9-t*SPEED*(.9+layer*.12)+seed)*swayAmp*(uv.y+1.25)
          +sin(wy*4.3-t*SPEED*1.7+seed*2.)*.035*(uv.y+1.25))/depth+P.x*.20/depth;
 // brainstorm top-1: drag current bends kelp (touch channel only)
 float pf=pointerFalloff(vec2(cx,uv.y),.85/depth+.35);
 cx+=PVEL.x*.26*pf/depth*(0.4+PRESS);
 cx+=sin(seed*3.+uv.y*5.)*pf*TOUCH*.012;
 float twistPh=wy*2.4-t*SPEED*(1.1+MID)+seed+TWIST*3.;
 float turn=cos(twistPh);
 float taper=smoothstep(height,height-.55,uv.y)*smoothstep(-1.45,-1.05,uv.y);
 float w=(.125+.045*hash21(vec2(seed,3.)))/depth*taper*(.34+.66*abs(turn))*SC0; // wide silk
 float dx=uv.x-cx;
 float across=clamp(dx/max(w,.001),-1.4,1.4);
 float alpha=smoothstep(1.,.55,abs(across))*taper;
 if(alpha<.003)return vec4(0.);
 float ridge=1.-abs(across);
 float cosT=clamp(ridge*(.35+.65*abs(turn)),0.,1.);
 float fres=schlick(cosT,.04);
 float shade=.30+.55*ridge*(.5+.5*abs(turn));
 float dapple=.62+.38*fbm(vec2(uv.x*2.6+seed*.3-t*.07,uv.y*1.2-t*.03));
 float baseAO=mix(.42,1.,smoothstep(-1.35,-.35,uv.y));
 float vein=exp(-abs(across)*9.)*(.6+.4*sin(wy*9.-t*2.));
 float edge=pow(abs(across),3.);
 // restrained family: jade/teal near, violet far, one rose in nine
 float pick=hash21(vec2(seed,6.));
 vec3 body=mix(vec3(.02,.40,.30),TEAL*1.05,layer/3.);
 body=mix(body,VIOLET*.75,smoothstep(.62,.95,pick)*.8);
 body=mix(body,ROSE*.8,step(.92,pick)*.75);
 vec3 col=body*shade*dapple*baseAO;
 col+=GOLD*vein*.45;                                          // single gold vein
 float sss=edge*(.35+.65*(1.-abs(turn)));
 col+=body*sss*.75;                                           // backlit translucency
 col+=thinFilm(cosT,1.1+wy*.35+seed*.13)*fres*.38;            // film edge, subtle
 col+=IVORY*pow(ridge,10.)*pow(abs(turn),2.)*.34*dapple;      // wet spec streak
 vec2 cp=vec2(uv.x*2.2+seed,uv.y*2.2-t*.22);
 vec3 caust=vec3(caustic(cp+vec2(.035,0.),t*.7),caustic(cp,t*.7),caustic(cp-vec2(.035,0.),t*.7));
 col+=caust*TEAL*.20*ridge*dapple;
 col*=.72+.48*smoothstep(-1.2,1.1,uv.y);
 col*=1.+pf*TOUCH*(.16+PRESS*.32);
 float fogF=exp(-depth*.36);
 vec3 fogCol=vec3(.006,.055,.085);
 col=mix(fogCol,col,fogF);
 return vec4(col,alpha*(.52+.48*fogF));}
vec3 sceneRibbon(vec2 uvIn,float t){
 vec2 uv=uvIn/PINCH;
 vec2 wob=vec2(fbm(uv*2.4+vec2(t*.10,-t*.07)),fbm(uv*2.4+vec2(5.2-t*.08,t*.06)))-.5;
 uv+=wob*.040*(1.+TREB*.8);
 vec3 col=mix(vec3(.004,.018,.028),vec3(.008,.07,.08),smoothstep(-1.3,1.5,uv.y));
 col=mix(col,VIOLET_D*.8,smoothstep(.4,1.6,-uv.y)*.6);
 vec3 ro=vec3(P.x*.3,P.y*.3,0.);vec3 rd=normalize(vec3(uv,1.5));
 vec3 shaft=vec3(0.);vec3 trans=vec3(1.);
 vec3 sunDir=normalize(vec3(-.35,.85,.40));
 float phase=.35+.65*pow(max(dot(rd,sunDir),0.),2.);
 for(int i=0;i<18;i++){float s=.35+float(i)*.36;vec3 p=ro+rd*s;
   float dens=fbm(vec2(p.x*1.5+p.y*1.1-t*.05,p.y*.35-t*.015));
   dens=pow(smoothstep(.42,.88,dens),2.2);
   dens*=.65+.55*caustic(p.xy*1.3+vec2(0.,-t*.15),t*.6);
   float li=exp(-s*.28)*smoothstep(-1.4,1.3,p.y);
   shaft+=trans*mix(TEAL,GOLD,.55)*dens*li*phase*.080*SC1;
   trans*=exp(-dens*vec3(.16,.10,.06));}
 col+=shaft*GLOW*(1.+TREB*.6);
 // dark mandala sand floor, gold-teal caustics (not washed yellow)
 if(uv.y<-.52){float persp=1./max(-uv.y-.42,.06);
   vec2 fp=vec2(uv.x*persp*.55,P.y+persp*.85+t*SPEED*.12);
   vec2 tuv=abs(fract(fp*.42)-.5)*2.; // mirrored tile, no seams
   vec3 sand=mix(mandala2(fp*1.15,t,SYM)*.20,mandTex(tuv)*.42,MAND_ON)+TEAL_D*.4; // mandala-crystal floor
   vec2 cp=fp*1.6;
   vec3 caust=vec3(caustic(cp+vec2(.05,0.),t*.8),caustic(cp,t*.8),caustic(cp-vec2(.05,0.),t*.8));
   sand+=caust*mix(TEAL,GOLD,.4)*.20;
   col=mix(col,sand,smoothstep(-.44,-.78,uv.y)*exp(-persp*.10));}
 for(int i=0;i<36;i++){float fi=float(i);
   float layer=floor(fi/9.);float idx=mod(fi,9.);
   vec4 b=blade(uv,idx,layer,t);
   col=mix(col,b.rgb,b.a);
   col+=b.rgb*b.a*.03*GLOW;}
 // sparse clear bubbles; drag current lifts them (brainstorm top-1, second half)
 for(int i=0;i<14;i++){float fi=float(i);float h1=hash21(vec2(fi,4.));
   float dep=.9+h1*2.2;
   vec2 bp=vec2(((hash21(vec2(fi,11.))-.5)*2.3)/dep+P.x*.15/dep,
                mod(fi*.41+t*SPEED*(.09+.10*h1)+TOUCH*length(PVEL)*.12,2.9)-1.45);
   float br=(.020+.042*hash21(vec2(fi,5.)))/dep;
   bp+=PVEL*.12*pointerFalloff(bp,.8)/dep;
   float bd=length(uv-bp);
   float bCos=clamp(1.-bd/max(br,.001),0.,1.);
   col+=mix(IVORY,TEAL,.4)*exp(-abs(bd-br)*90.)*(.30+TREB*.5);  // clear rim
   col+=thinFilm(bCos,1.4+fi*.21)*exp(-abs(bd-br)*90.)*.16;
   col+=IVORY*exp(-length(uv-bp-vec2(-br*.4,br*.4))*170.)*.55;}
 for(int i=0;i<28;i++){float fi=float(i);float h1=hash21(vec2(fi,8.));
   vec2 sp=vec2(sin(fi*51.3)*1.35+sin(t*.3+fi)*.03,
                mod(fi*.29-t*.035*SPEED*(.5+h1),2.7)-1.35);
   col+=IVORY*exp(-length(uv-sp)*(60.+h1*70.))*.16;}
 return col*GLOW*(1.+BASS*.35);}

// ---------- MODE 2: Mandala Planet — teal/violet world, ivory-gold ring ----------
vec3 moonPos(float fi,float t){
 float ang=t*SPEED*(.22+fi*.05)+fi*1.047;
 float rad=2.30+fi*.13;
 return vec3(cos(ang)*rad,sin(ang*1.0+fi)*.50+sin(ang)*rad*.28,sin(ang)*rad*.70);}
vec2 mapPlanet(vec3 p,float t){
 float th=atan(p.z,p.x);
 float disp=.018*sin(th*SYM+t*.2)*sin(p.y*7.);
 float d=length(p)-1.-disp;float id=1.;
 vec3 q=p;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
 float rr=length(q.xz);
 float dRing=length(vec2(rr-1.58*SC0,q.y*3.4))-.34*SC0;
 if(dRing<d){d=dRing;id=2.;}
 float pth=atan(q.z,q.x);
 float dPetal=length(vec2(rr-(2.16+.10*cos(pth*SYM)),q.y))-.040;
 if(dPetal<d){d=dPetal;id=3.;}
 for(int i=0;i<6;i++){float fi=float(i);
   if(fi>=SC1) break;
   float dm=length(p-moonPos(fi,t))-(.070+.028*sin(fi*12.9)*.5+.024);
   if(dm<d){d=dm;id=4.+fi;}}
 return vec2(d,id);}
vec3 normPlanet(vec3 p,float t){float e=.0018;vec2 k=vec2(1.,-1.);
 return normalize(k.xyy*mapPlanet(p+k.xyy*e,t).x+k.yyx*mapPlanet(p+k.yyx*e,t).x+
                  k.yxy*mapPlanet(p+k.yxy*e,t).x+k.xxx*mapPlanet(p+k.xxx*e,t).x);}
vec3 scenePlanet(vec2 uv,float t){
 vec3 ro=vec3(P.x*1.15,.72+P.y*.9,3.15);
 vec3 fw=normalize(vec3(0.,-.20,0.)-ro);
 vec3 rt=normalize(cross(fw,vec3(0.,1.,0.)));vec3 up=cross(rt,fw);
 vec3 rd=normalize(fw*1.38+rt*uv.x+up*uv.y);
 // near-black violet nebula wisps, round sparse stars (no muddy red/blue)
 vec3 col=GROUND;
 float neb=fbm(rd.xy*2.4+vec2(t*.008,0.));
 col+=VIOLET_D*pow(neb,2.2)*2.6;
 col+=ROSE*.35*pow(fbm(rd.xy*3.1+7.),3.5);
 col+=TEAL_D*pow(fbm(rd.xy*4.5-3.),3.)*1.6;
 vec2 sg=floor(rd.xy*130.);vec2 sf=fract(rd.xy*130.)-.5;
 float sh=hash21(sg);
 col+=IVORY*smoothstep(.10,.0,length(sf))*smoothstep(.988,1.,sh)*(.55+.3*sin(t*2.+sh*40.));
 vec3 ld=normalize(vec3(-.55,.62,.45));
 float dist=0.;vec2 hit=vec2(1e5,0.);vec3 pos=ro;float glow=0.;
 for(int i=0;i<84;i++){pos=ro+rd*dist;hit=mapPlanet(pos,t);
   glow+=exp(-max(hit.x,0.)*2.6)*.010;
   if(hit.x<.002||dist>16.)break;
   dist+=hit.x*.82;}
 if(dist<16.){
   vec3 n=normPlanet(pos,t);
   float dif=max(dot(n,ld),0.);
   float fres=pow(1.-max(dot(-rd,n),0.),3.);
   vec3 surf=vec3(0.);
   if(hit.y<1.5){ // teal oceans, violet continents, gold lace, rose night lights
     vec3 sp=pos;sp.xz=rot(t*SPEED*.14)*sp.xz;
     float lon=atan(sp.z,sp.x),lat=asin(clamp(sp.y,-1.,1.));
     vec2 mp=vec2(lon*1.35,lat*2.1);
     vec3 land=mix(TEAL_D*1.8,TEAL*.6,smoothstep(.3,.8,fbm(mp*2.6)));
     float cont=fbm(mp*2.2+4.);
     land=mix(land,VIOLET*.8,smoothstep(.48,.78,cont)*.8);
     vec3 laceC=mandala2(mp*1.05,t,SYM);
     land+=GOLD*pow(laceC.g,3.)*.35;
     float mu=1.-abs(1.-2.*fract(lon/6.2831+.5)); // mirrored wrap, seamless
     vec3 heroTex=mandTex(vec2(mu,lat/3.1416+.5));
     land=mix(land,heroTex*mix(TEAL*1.5,IVORY,.55),MAND_ON*.72); // mandala-hero continents
     float term=smoothstep(-.18,.38,dot(n,ld));
     surf=land*(.10+1.20*dif*term);
     float lace=.5+.5*sin(lon*SYM*2.+sin(lat*14.)*2.);
     surf+=ROSE*pow(lace,10.)*(1.-term)*.55;                  // sparse night lights
     surf+=TEAL*fres*(.55+SC2*.5+BASS*.6);                     // teal atmosphere rim
     surf+=IVORY*pow(max(dot(reflect(rd,n),ld),0.),70.)*.55;
     // brainstorm top-1: moon-eclipse shadow sweeps the disc every ~16s
     float sweep=fract(t/16.);
     vec2 shC=vec2(mix(-1.5,1.5,sweep),.34);
     float sd=length(pos.xy-shC)*1.25;
     float ecl=smoothstep(.58,.26,sd)*smoothstep(0.,.07,sweep)*smoothstep(1.,.93,sweep);
     surf*=1.-.42*ecl;
     surf+=GOLD*exp(-abs(sd-.52)*14.)*ecl*.35;                 // corona edge
   }else if(hit.y<2.5){ // ivory-gold bands, violet shadow lanes, see-through gaps
     vec3 q=pos;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
     float rr=length(q.xz);
     float bands=.5+.5*sin(rr*42.+sin(rr*13.)*2.2);
     float gap=smoothstep(.03,.09,abs(rr-1.70))*smoothstep(.025,.07,abs(rr-1.36));
     float edge=smoothstep(1.18,1.30,rr)*smoothstep(1.98,1.86,rr);
     vec3 rc=mix(VIOLET_D*2.0,mix(GOLD,IVORY,.55),.42+.42*bands);
     float shad=1.;
     float proj=dot(pos,ld);
     if(proj<0.){float axisD=length(pos-ld*proj);shad=mix(.16,1.,smoothstep(.92,1.18,axisD));}
     surf=rc*(.20+.85*abs(dot(n,ld))+.28*bands)*gap*edge*shad;
     surf+=GOLD*pow(bands,10.)*.45*gap*edge*shad;
     surf=mix(col,surf,clamp(gap*edge*1.6,0.,1.));
   }else if(hit.y<3.5){ // petal torus: rose-gold lace, restrained
     vec3 q=pos;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
     float pth=atan(q.z,q.x);
     float lace=.5+.5*cos(pth*SYM*2.-t*1.2);
     surf=mix(ROSE,GOLD,.35)*(.30+.85*pow(lace,3.))*(.35+.8*dif);
     surf+=ROSE*fres*.6;
   }else{ // moons: muted teal / violet / rose worlds
     float fi=hit.y-4.;vec3 ctr=moonPos(fi,t);vec3 mn=normalize(pos-ctr);
     vec2 mp=vec2(atan(mn.z,mn.x)*1.2,mn.y*1.8);
     vec3 mc=mix(TEAL*.7,VIOLET*.8,mod(fi,2.));
     mc=mix(mc,ROSE*.8,step(4.5,fi));
     surf=mc*(.25+.75*fbm(mp*2.4+fi))*(.12+1.25*dif);
     surf+=TEAL*fres*.7;
   }
   col=surf;
 }
 col+=TEAL*glow*GLOW*(1.1+BASS*1.4);
 return col*GLOW*(1.+BASS*.30);}

void main(){vec2 uv=(gl_FragCoord.xy*2.-R)/min(R.x,R.y);
 float t=T;vec3 col=GROUND;
 vec3 rip=vec3(0.);
 if(MODE!=2){rip=rippleField(uv);uv+=rip.xy;}
 if(MODE==0){col=scenePetal(uv,t);}
 else if(MODE==1){col=sceneRibbon(uv,t);}
 else if(MODE==3){ // Ink Bloom — orange #f97316 + deep green on dark, clear bubbles,
   // mandala under, one focal bloom; curl-noise advection (divergence-free, PHYSICS.md)
   uv+=P*.3;
   vec2 mag=vec2(P.x*.95,P.y*2.05);
   float md=length(uv-mag);
   float flow=t*.14*SPEED;
   vec2 stirDir=vec2(-(uv.y-mag.y),uv.x-mag.x)/(md+.25);
   float gamma=(.10+length(PVEL)*.16+PRESS*TOUCH*.12)*TOUCH+.015;
   vec2 stir=stirDir*exp(-md*1.6)*gamma;
   vec2 q=uv;
   for(int i=0;i<2;i++){
     float e=.06;
     float psiR=fbm((q+vec2(e,0.))*1.9+flow),psiL=fbm((q-vec2(e,0.))*1.9+flow);
     float psiU=fbm((q+vec2(0.,e))*1.9+flow),psiD=fbm((q-vec2(0.,e))*1.9+flow);
     vec2 vel=vec2(psiU-psiD,-(psiR-psiL))/(2.*e);
     vel=vel*(.16+TWIST*.10)+stir+PVEL*exp(-md*1.4)*.05;
     q-=vel*.55;
   }
   vec2 warp=vec2(fbm(q*2.1+flow),fbm(q*2.1+5.2-flow));
   q+=(warp-.5)*(.50+TWIST*.40);
   float ink=fbm(q*1.95+vec2(flow*.7,-flow*.5));
   float ink2=fbm(q*4.4-warp*2.+flow);
   // focal bloom: ink density concentrated centre-frame, dark ground at edges
   float focal=exp(-dot(uv-vec2(0.,.12),uv-vec2(0.,.12))*.85);
   float dens=clamp((ink-.34)*1.7,0.,1.)*(.35+.85*focal);
   vec3 groundC=vec3(.008,.020,.014);
   vec3 greenD=vec3(.010,.16,.10),green=vec3(.03,.38,.20);
   vec3 orange=vec3(.85,.36,.05),goldI=vec3(.92,.68,.22),cream=vec3(1.,.93,.78);
   vec3 inkCol=mix(groundC,greenD,smoothstep(.05,.45,dens));
   inkCol=mix(inkCol,green,smoothstep(.42,.78,dens+ink2*.12));
   inkCol=mix(inkCol,orange,smoothstep(.52,.86,dens*.72+ink2*.46)*.92);
   inkCol=mix(inkCol,goldI,smoothstep(.86,.99,ink2*dens*1.7)*.7);
   // fine gold filaments along ink boundaries
   float fil=pow(1.-abs(ink*2.-1.),9.)*focal;
   inkCol+=goldI*fil*.38;
   // mandala breathing underneath, visible in the dark ground
   vec2 ip=(uv-vec2(0.,.12))/1.0;
   float imask=smoothstep(1.,.80,length(ip)+(ink-.5)*.30)*MAND_ON; // ink-feathered edge, no sticker
   inkCol=mix(inkCol,mandDisc(ip*rot(-t*.02),0.)*.68,imask*(.66-.42*dens));
   inkCol=mix(inkCol,orange,smoothstep(.62,.92,ink2)*imask*.55);
   inkCol+=orange*exp(-abs(length(ip)-.98)*7.)*smoothstep(.4,.8,ink)*.35; // orange halo at bloom edge // orange tendrils cross the ember // mandala-ember under ink
   inkCol+=mandala2(uv*1.55,t,SYM)*(.08+.18*(1.-dens))*focal*(1.-imask);
   inkCol+=VIOLET_D*exp(-md*1.8)*.5;                            // violet shadow accent
   // clear bubbles: bright rim, transparent centre (no orange fill)
   vec2 bp=q*4.5;vec2 cell=floor(bp);float bd=8.;float bId=0.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));
     vec2 o=vec2(hash21(cell+g),hash21(cell+g+19.7));
     o=.5+.38*sin(flow*2.+6.2831*o);
     float d=length(g+o-fract(bp));if(d<bd){bd=d;bId=hash21(cell+g+7.3);}}
   float bubbleRim=smoothstep(.36,.315,bd)*smoothstep(.24,.315,bd);
   inkCol+=cream*bubbleRim*(.34+.42*bId)*GLOW*(.35+.65*focal);
   inkCol+=thinFilm(clamp(1.-bd/.36,0.,1.),1.2+bId)*bubbleRim*.14;
   col=inkCol;
   col+=orange*exp(-md*5.5)*(.12+BASS*.4+PRESS*TOUCH*.22)*GLOW; // magnet glow, light only
   col+=cream*exp(-length(uv-mag-vec2(.05,.07))*22.)*.35;
   col+=GOLD*rip.z*.55*GLOW; // brainstorm top-1: tap ripple rings (visual; no audio claim)
   col*=GLOW*(1.+BASS*.45);
 } else {col=scenePlanet(uv,t);}
 col+=GOLD*rip.z*.6*GLOW;
 o=vec4(grade(col,uv),1.);}`;
function sh(ty,s){const x=gl.createShader(ty);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(pr,n);
// her actual mandala artwork per scene (768px): lotus/crystal/hero/ember
let mandOn=0;const mandTex=gl.createTexture();
gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mandTex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([10,4,24,255]));
const mandImg=new Image();
mandImg.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,mandTex);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mandImg);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);
 const ext=gl.getExtension('EXT_texture_filter_anisotropic');
 let aniso=1;
 if(ext){aniso=Math.min(16,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
   gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,aniso);}
 mandOn=1;window.__mandala={loaded:true,src:mandImg.src,aniso,w:mandImg.naturalWidth};};
mandImg.onerror=()=>{window.__mandala={loaded:false,src:mandImg.src}};
mandImg.src='assets/mandala-'+['lotus','crystal','hero','ember'][mode]+'.jpg';
// adaptive DPR: start capped at 1.5, step down if frames run long, recover if fast
let scale=Math.min(Math.max(devicePixelRatio||1,1),2);const scaleCap=scale;
function resize(){c.width=Math.round(innerWidth*scale);c.height=Math.round(innerHeight*scale);gl.viewport(0,0,c.width,c.height)}
addEventListener('resize',resize);resize();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let gateAudio=null, lastGate=-1;
function gateChime(){
  try{
    gateAudio=gateAudio||new (window.AudioContext||window.webkitAudioContext)();
    if(gateAudio.state==='suspended') gateAudio.resume();
    const o=gateAudio.createOscillator(), g=gateAudio.createGain();
    o.type='sine'; o.frequency.value=523.25;
    g.gain.value=.0001; o.connect(g); g.connect(gateAudio.destination);
    const t=gateAudio.currentTime;
    g.gain.exponentialRampToValueAtTime(.045,t+.02);
    g.gain.exponentialRampToValueAtTime(.0001,t+.28);
    o.start(t); o.stop(t+.3);
  }catch(e){}
}
c.addEventListener('pointerdown',()=>{ if(gateAudio&&gateAudio.state==='suspended') gateAudio.resume(); },{passive:true});
// ---- touch channel (scene-local; never writes window.__lab audio fields) ----
// pos steers, velocity sways/bends, pressure swells, tap spawns a ripple,
// two-pointer pinch zooms (persists; double-tap resets), wheel = desktop pinch.
const touch={x:0,y:0,vx:0,vy:0,pressure:0,pinch:1,active:0,pointers:0};
window.__touch=touch;
let target={x:0,y:0},pinchTarget=1,pressTarget=0;
// spring-mass-damper pointer follower: m*x'' = k*(target-x) - c*x'  (semi-implicit Euler,
// substepped). zeta = c/(2*sqrt(k*m)) ~ 0.79: slight overshoot, settles without ringing.
const SPRING_M=1,SPRING_K=90,SPRING_C=15;let springVx=0,springVy=0;
const pointers=new Map();let pinchStart=0,pinchBase=1,lastTap=0,downAt=0,downPos=null;
const ripples=[{x:0,y:0,t0:-9,w:0},{x:0,y:0,t0:-9,w:0}];let ripIdx=0;
const toUV=e=>{const m=Math.min(innerWidth,innerHeight);
 return{x:(2*e.clientX-innerWidth)/m,y:(innerHeight-2*e.clientY)/m}};
function spawnRipple(e,strength){const u=toUV(e),r=ripples[ripIdx++%2];
 r.x=u.x;r.y=u.y;r.t0=performance.now()/1000;r.w=strength}
function centroid(){let x=0,y=0;pointers.forEach(p=>{x+=p.x;y+=p.y});
 return{x:x/pointers.size,y:y/pointers.size}}
function setTargetFromCentroid(){const c0=centroid();
 target={x:c0.x/innerWidth-.5,y:-(c0.y/innerHeight-.5)}}
c.addEventListener('pointerdown',e=>{try{c.setPointerCapture(e.pointerId)}catch(_){}
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 pressTarget=e.pressure>0?e.pressure:.55;
 if(pointers.size===1){downAt=performance.now();downPos={x:e.clientX,y:e.clientY};
   spawnRipple(e,.55+pressTarget*.6);setTargetFromCentroid()}
 if(pointers.size===2){const p=[...pointers.values()];
   pinchStart=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);pinchBase=pinchTarget}});
c.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;
 const prev=centroid();
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(e.pressure>0)pressTarget=e.pressure;
 const now=centroid(),dtm=Math.max(1,performance.now()-(c._pt||performance.now()));c._pt=performance.now();
 // velocity in screens/sec, smoothed; drives sway/current locally
 touch.rawVx=((now.x-prev.x)/innerWidth)/(dtm/1000);
 touch.rawVy=(-(now.y-prev.y)/innerHeight)/(dtm/1000);
 setTargetFromCentroid();
 if(pointers.size===2&&pinchStart>0){const p=[...pointers.values()];
   const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);
   pinchTarget=Math.min(2.3,Math.max(.5,pinchBase*d/pinchStart))}});
function endPointer(e){if(!pointers.has(e.pointerId))return;
 const wasTap=pointers.size===1&&performance.now()-downAt<280&&downPos&&
   Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y)<14;
 pointers.delete(e.pointerId);
 if(wasTap){spawnRipple(e,.9);
   if(performance.now()-lastTap<380){pinchTarget=1;target={x:0,y:0}} // double-tap reset
   lastTap=performance.now()}
 if(pointers.size===0){pressTarget=0;if(mode!==3)target={x:0,y:0}}
 else if(pointers.size===1){const p=[...pointers.values()];pinchStart=0;setTargetFromCentroid()}}
c.addEventListener('pointerup',endPointer);
c.addEventListener('pointercancel',endPointer);
c.addEventListener('wheel',e=>{e.preventDefault();
 pinchTarget=Math.min(2.3,Math.max(.5,pinchTarget*Math.exp(-e.deltaY*.0012)))},{passive:false});
let acc=0,last=performance.now(),frameMs=16,frames=0;
(function frame(now){requestAnimationFrame(frame);const rawDt=(now-last)/1000;const dt=Math.min(.05,rawDt);last=now;
 frameMs=frameMs*.92+Math.min(rawDt*1000,100)*.08;
 if(++frames>=40){frames=0;
   if(frameMs>21&&scale>1){scale=Math.max(1,scale*.82);resize()}
   else if(frameMs<11.5&&scale<scaleCap){scale=Math.min(scaleCap,scale*1.12);resize()}}
 const steps=Math.max(1,Math.ceil(dt/.008)),h=dt/steps;
 for(let i=0;i<steps;i++){ // m x'' = k(target-x) - c x'
   springVx+=(SPRING_K*(target.x-touch.x)-SPRING_C*springVx)/SPRING_M*h;
   springVy+=(SPRING_K*(target.y-touch.y)-SPRING_C*springVy)/SPRING_M*h;
   touch.x+=springVx*h;touch.y+=springVy*h;}
 touch.vx=springVx;touch.vy=springVy; // shader velocity = spring velocity, screens/sec
 touch.pressure+=(pressTarget-touch.pressure)*(1-Math.exp(-dt*10));
 touch.pinch+=(pinchTarget-touch.pinch)*(1-Math.exp(-dt*8));
 touch.active+=((pointers.size?1:0)-touch.active)*(1-Math.exp(-dt*6));
 touch.pointers=pointers.size;
 const L=window.__lab||{effSpeed:1,effHue:1,effTwist:.35,effGlow:1,symmetry:12,bass:0,mid:0,treble:0};
 if(!reduced)acc+=dt; else acc=4;
 gl.uniform2f(U('R'),c.width,c.height);gl.uniform2f(U('P'),touch.x,touch.y);
 gl.uniform2f(U('PVEL'),Math.max(-1.6,Math.min(1.6,touch.vx)),Math.max(-1.6,Math.min(1.6,touch.vy)));
 gl.uniform1f(U('PRESS'),touch.pressure);gl.uniform1f(U('PINCH'),touch.pinch);
 gl.uniform1f(U('TOUCH'),touch.active);
 const nowS=performance.now()/1000;
 gl.uniform4f(U('RIP0'),ripples[0].x,ripples[0].y,nowS-ripples[0].t0,ripples[0].w);
 gl.uniform4f(U('RIP1'),ripples[1].x,ripples[1].y,nowS-ripples[1].t0,ripples[1].w);
 gl.uniform1f(U('T'),acc);gl.uniform1f(U('SPEED'),L.effSpeed);gl.uniform1f(U('HUE'),L.effHue);
 gl.uniform1f(U('TWIST'),L.effTwist);gl.uniform1f(U('GLOW'),L.effGlow);gl.uniform1f(U('SYM'),L.symmetry);
 gl.uniform1f(U('BASS'),L.bass);gl.uniform1f(U('MID'),L.mid);gl.uniform1f(U('TREB'),L.treble);
 gl.uniform1i(U('MODE'),mode);gl.uniform1i(U('MAND'),0);gl.uniform1f(U('MAND_ON'),mandOn);
 const SC=window.__scene||{};
 const sc0=mode===0?(SC.gate||1):mode===1?(SC.kelp||1):mode===2?(SC.ring||1):1;
 const sc1=mode===0?(SC.flight||.8)/.8:mode===1?(SC.rays||.85):mode===2?(SC.moons==null?6:SC.moons):1;
 const sc2=mode===0?(SC.fog||.10):mode===1?(SC.current||1):mode===2?(SC.atmo||.95):1;
 gl.uniform1f(U('SC0'),sc0);gl.uniform1f(U('SC1'),sc1);gl.uniform1f(U('SC2'),sc2);
 gl.uniform1f(U('PAL'),(L.paletteShift||0)*.45);
 const pr=L.paletteRgb||[0,0,0];
 gl.uniform3f(U('PALRGB'),pr[0],pr[1],pr[2]);
 gl.uniform1f(U('PALMIX'), L.paletteHue? .62 : 0);
 gl.drawArrays(gl.TRIANGLES,0,3);
 if(mode===0){
   const travel=acc*(L.effSpeed||.8)*1.15*((window.__scene&&window.__scene.flight)||.8)/.8;
   const gate=Math.floor(travel/2.05);
   if(gate!==lastGate){ if(lastGate>=0) gateChime(); lastGate=gate; }
 }
 window.__state={t:acc,mode,scale,frameMs,touch:{...touch}}})(performance.now());
})();
