// Original Chrysalis scenes — Jennipher Laura / MelodicBloom. Mode via window.__sceneMode
// 0 Petal Portals: raymarched SDF tunnel, soft shadows + AO, thin-film fresnel, GGX, volumetrics
// 1 Ribbon Reef: volumetric shafts (transmittance + phase), SSS kelp, chromatic caustics, fog
// 2 Mandala Planet: raymarched SDF planet + banded ring disc + petal torus + 6 moons
// 3 Ink Bloom: ink + bubbles + mandala, drag stirs, subtle magnet glow (no black body)
// Channels stay separate: audio bass/mid/treble arrive only via window.__lab (controls.js);
// pointer/touch (pos, velocity, pressure, tap ripple, pinch) is scene-local state below and
// never writes __lab audio fields. Modes 2/3 keep their original pointer behaviour.
(function(){
const mode=window.__sceneMode||0;
const c=document.getElementById('gl'),gl=c.getContext('webgl2');
const vs=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const fs=`#version 300 es
precision highp float;out vec4 o;uniform vec2 R,P,PVEL;uniform float T,SPEED,HUE,TWIST,GLOW,SYM,BASS,MID,TREB,PRESS,PINCH,TOUCH;
uniform vec4 RIP0,RIP1; // xy centre (uv space), z age seconds, w strength
uniform int MODE;
vec3 pal(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}
vec3 palS(float t){vec3 c=.5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));
 float l=dot(c,vec3(.299,.587,.114));return clamp(mix(vec3(l),c,1.45),0.,1.35);}
vec3 mandala(vec2 p,float t){float r=length(p),a=atan(p.y,p.x);
 float pet=.5+.5*cos(a*12.+sin(r*7.-t*.35)*1.4);
 float ring=.5+.5*cos(r*34.-t*.7+pet*3.);
 vec3 col=mix(vec3(.05,.02,.12),vec3(.02,.45,.48),smoothstep(1.2,.1,r));
 col=mix(col,vec3(.9,.25,.62),smoothstep(.75,.98,pet)*smoothstep(.4,.9,ring)*.75);
 col=mix(col,vec3(.95,.62,.18),pow(ring,6.)*.55*smoothstep(1.,.2,r));return col;}
// two-scale petal lace, symmetry-driven, saturated
vec3 mandala2(vec2 p,float t,float sym){float r=length(p),a=atan(p.y,p.x);
 float pet=.5+.5*cos(a*sym+sin(r*6.-t*.4)*1.6);
 float pet2=.5+.5*cos(a*sym*2.-r*9.+t*.3);
 float ring=.5+.5*cos(r*30.-t*.8+pet*4.);
 vec3 col=mix(vec3(.04,.01,.10),vec3(.0,.42,.50),smoothstep(1.25,.05,r));
 col=mix(col,palS(.83+t*.03),smoothstep(.62,.98,pet)*smoothstep(.35,.95,ring)*.85);
 col=mix(col,palS(.08+t*.03),pow(ring,5.)*.7*smoothstep(1.05,.15,r));
 col+=palS(.55+t*.04)*pow(pet2,8.)*pow(ring,3.)*.9*smoothstep(1.1,.2,r);
 col+=vec3(1.,.85,.6)*pow(max(0.,1.-r*2.6),2.)*.8;return col;}
float hexd(vec2 p,float r){p=abs(p);return max(dot(p,vec2(.866,.5)),p.y)-r;}
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 grade(vec3 col,vec2 uv){col=aces(col*1.12);
 float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.22);
 col*=1.-.32*pow(length(uv)*.62,2.4);
 col+=(hash21(gl_FragCoord.xy)-.5)*.012;return clamp(col,0.,1.);}
float caustic(vec2 p,float t){vec2 i=p;float c=1.;float inten=.005;
 for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));
  i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
  c+=1./length(vec2(p.x/(sin(i.x+tt)/inten),p.y/(cos(i.y+tt)/inten)));}
 c/=4.;c=1.17-pow(c,1.4);return clamp(pow(abs(c),7.),0.,1.15);}
// --- expert helpers (modes 0/1/3); equations documented in README.md ---
// Thin-film interference: phase delta = (2*pi/lambda)*2*n_film*d*cos(theta_t) + pi (one
// phase flip), cos(theta_t) from Snell sin(theta_t)=sin(theta_i)/n_film. Evaluated at
// lambda = 650/550/450 nm; thick is d in units of ~0.55 um optical thickness.
const float N_FILM=1.40;const float FILM_D_UNIT_UM=.18; // one thick unit = 180 nm film
vec3 thinFilm(float cosT,float thick){
 float cosTt=sqrt(max(0.,1.-(1.-cosT*cosT)/(N_FILM*N_FILM))); // Snell
 float opd=2.*N_FILM*(thick*FILM_D_UNIT_UM)*cosTt;             // 2 n d cos(theta_t), um
 vec3 lambdaUm=vec3(.65,.55,.45);
 return .5+.5*cos(6.2831*opd/lambdaUm+3.14159);}
// Schlick approximation to Fresnel reflectance: F = F0 + (1-F0)(1-cos theta)^5,
// F0 = ((n1-n2)/(n1+n2))^2 at normal incidence.
float schlick(float cosT,float f0){return f0+(1.-f0)*pow(1.-cosT,5.);}
// GGX specular lobe (D*F*G / 4NoVNoL), roughness-driven
float ggx(vec3 n,vec3 v,vec3 l,float rough){
 vec3 h=normalize(v+l);float ndh=max(dot(n,h),0.),ndv=max(dot(n,v),.001),ndl=max(dot(n,l),0.);
 float a=rough*rough,a2=a*a;
 float D=a2/(3.14159*pow(ndh*ndh*(a2-1.)+1.,2.));
 float k=rough*.5;float G=(ndv/(ndv*(1.-k)+k))*(ndl/(ndl*(1.-k)+k));
 return D*G*schlick(max(dot(h,v),0.),.045)/max(4.*ndv*ndl,.001)*ndl;}
// tap ripples: expanding ring warps uv and carries an emissive crest (touch channel only)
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
// pointer influence falloff in uv space (P is -0.5..0.5, convert to uv-ish)
float pointerFalloff(vec2 uv,float radius){
 vec2 pc=vec2(P.x*2.*R.x/min(R.x,R.y),P.y*2.*R.y/min(R.x,R.y));
 return exp(-dot(uv-pc,uv-pc)/(radius*radius));}

// ---------- MODE 0: Petal Portals, raymarched SDF tunnel ----------
// returns vec3(distance, gateIndex, theta)
vec3 mapPetal(vec3 p,float t){
 float S=2.4;float k=floor(p.z/S+.5);float dz=p.z-k*S;
 vec2 q=rot(k*.72+TWIST*p.z*.20+t*.04)*p.xy;
 float r=length(q),th=atan(q.y,q.x);
 float petalWave=cos(th*SYM);
 float tube=.098+.022*petalWave+BASS*.030+PRESS*TOUCH*.020; // audio swell + touch pressure swell, separate terms
 float d;
 if(mod(k,2.)<.5){ // petal torus: ring radius breathes with petal count
   float Rr=1.66+.15*petalWave+.04*cos(th*SYM*2.);
   d=length(vec2(r-Rr,dz))-tube;
 }else{ // hex gate, corners softened by petal wave
   float hd=hexd(q,1.56+.06*petalWave);
   d=length(vec2(hd,dz))-tube*.92;
 }
 // ellipsoid petal blades folded around the ring (real 3D relief, parallax)
 float seg=6.2831/SYM;float fa=mod(th,seg)-seg*.5;
 vec3 bp=vec3(cos(fa)*r-2.02,sin(fa)*r,dz);
 vec3 br=vec3(.33,.115,.07);
 float blade=(length(bp/br)-1.)*.10;
 d=smin(d,blade,.22);
 // inner counter-ring, counter-rotated, for a second depth layer per gate
 vec2 q2=rot(-k*.5-TWIST*p.z*.14)*p.xy;
 float dInner=length(vec2(length(q2)-.92,dz))-.036;
 d=smin(d,dInner,.10);
 return vec3(d,k,th);}
vec3 normPetal(vec3 p,float t){float e=.0016;
 vec2 k=vec2(1.,-1.);
 return normalize(k.xyy*mapPetal(p+k.xyy*e,t).x+k.yyx*mapPetal(p+k.yyx*e,t).x+
                  k.yxy*mapPetal(p+k.yxy*e,t).x+k.xxx*mapPetal(p+k.xxx*e,t).x);}
// Sphere tracing: SDF d(p) bounds distance to surface, so step s += d(p) never overshoots;
// soft shadow penumbra ~ min over steps of k*h/s (h = SDF clearance at distance s).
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
 float travel=t*SPEED*1.15;
 // touch: drag steers, velocity adds sway/roll, pinch dollies the focal length
 vec3 ro=vec3(sin(t*.23)*.20+P.x*.70+PVEL.x*.10,cos(t*.19)*.16+P.y*.70+PVEL.y*.10,travel);
 vec2 ruv=rot(clamp(-PVEL.x*.16,-.22,.22))*uv;
 vec3 rd=normalize(vec3(ruv*(1.-BASS*.07),1.95*PINCH));
 // vanishing-point mandala + deep field
 vec3 col=vec3(.015,.005,.045);
 col+=mandala2(uv*2.6+vec2(P.x,P.y)*.6,t,SYM)*exp(-length(uv)*2.1)*(.85+BASS*1.2);
 float sh=hash21(floor((uv+vec2(0.,travel*.02))*90.));
 col+=palS(sh+t*.05*HUE)*smoothstep(.992,1.,sh)*.8;
 float dist=0.;vec3 glow=vec3(0.);vec3 hit=vec3(1e5,0.,0.);vec3 pos=ro;
 // volumetric in-scatter along the march: density near gates, forward-scattering
 // phase toward the vanishing point, per-channel transmittance (violet absorbed last)
 vec3 trans=vec3(1.);
 for(int i=0;i<72;i++){
   pos=ro+rd*dist;hit=mapPetal(pos,t);
   float d=hit.x;
   float dens=exp(-max(d,0.)*3.4);
   float phase=.55+.45*pow(max(rd.z,0.),3.);
   vec3 scat=palS(hit.y*.137+t*.07*HUE)*dens*phase;
   glow+=trans*scat*.020*(.7+BASS+PRESS*TOUCH*.5);
   trans*=exp(-dens*vec3(.030,.022,.014));
   if(d<.0022||dist>30.)break;
   dist+=d*.72; // petal-wave DE is not exact Lipschitz; understep
 }
 if(dist<30.){
   vec3 n=normPetal(pos,t);vec3 v=-rd;
   vec3 base=palS(hit.y*.137+hit.z*.079+t*.07*HUE);
   vec3 lace=palS(hit.y*.137+.5+t*.07*HUE);
   float stripes=.5+.5*sin(hit.z*SYM*2.+sin(pos.z*3.)*1.2);
   vec3 ld=normalize(vec3(-.45,.65,-.35));
   float shadow=softShadowPetal(pos+n*.012,ld,t);
   float ao=aoPetal(pos,n,t);
   // wrap diffuse (translucent petal flesh) lit by key, gated by soft shadow
   float wrap=pow(clamp((dot(n,ld)+.55)/1.55,0.,1.),1.6);
   float ahead=max(dot(n,vec3(0.,0.,1.)),0.); // light from deep in the tunnel
   float cosT=max(dot(v,n),0.);
   float fres=schlick(cosT,.045);
   vec3 film=thinFilm(cosT,.85+stripes*1.7+hit.y*.11);
   vec3 surf=base*(.14+.95*wrap*shadow)*ao;
   surf+=lace*pow(stripes,6.)*1.05*(.35+.65*ao);
   // caustic lace projected through the gate onto its own surface
   surf+=vec3(.75,.95,1.)*caustic(pos.xy*1.9+pos.z*.35,t*.65)*.30*ao*shadow;
   surf+=film*fres*1.55;                                   // thin-film fresnel rim
   surf+=palS(hit.y*.137+.78+t*.07*HUE)*pow(1.-cosT,3.)*.55;
   surf+=vec3(1.,.92,.78)*ggx(n,v,ld,.28)*shadow*1.4;     // GGX key specular
   surf+=film*ggx(n,v,normalize(vec3(.5,-.4,.65)),.42)*.8; // coloured fill spec
   surf+=base*ahead*.55*ao;
   // chromatic edge fringe: split the film tint at grazing angles
   surf+=vec3(film.r,film.g*.4,film.b)*pow(1.-cosT,6.)*1.2;
   float fog=exp(-dist*.105);
   vec3 fogCol=mix(vec3(.03,.01,.09),palS(.72+t*.05*HUE)*.16,exp(-length(uv)*1.4));
   col=mix(fogCol,surf,fog);
 }
 col+=glow*GLOW*1.9;
 // god-ray fan from the vanishing point, steered by pointer, treble shimmer (audio)
 float fan=pow(.5+.5*cos(atan(uv.y-P.y,uv.x-P.x)*SYM+t*.3),6.)*exp(-length(uv)*1.15);
 col+=palS(.60+t*.06*HUE)*fan*(.10+TREB*.22)*GLOW;
 return col*GLOW*(1.+BASS*.45);}

// ---------- MODE 1: Ribbon Reef, volumetric kelp ----------
// one twisting ribbon blade; returns rgb, alpha in .a via out param pattern below
vec4 blade(vec2 uv,float fi,float layer,float t){
 float depth=1.15+layer*.95;               // 1.15 .. 4.0
 float seed=fi*17.31+layer*7.7;
 float xw=-2.6+fi*.65+ (hash21(vec2(seed,1.))-.5)*.5 + layer*.33;
 float height=.75+hash21(vec2(seed,2.))*.95; // tip height (uv units at depth 1)
 float wy=uv.y*depth;                        // world-ish y for sway phase
 float swayAmp=(.16+.05*sin(seed))*(1.+MID*.9+PRESS*TOUCH*.45); // mid (audio) + pressure (touch), separate
 float cx=(xw+sin(wy*1.9-t*SPEED*(.9+layer*.12)+seed)*swayAmp*(uv.y+1.25)
          +sin(wy*4.3-t*SPEED*1.7+seed*2.)*.035*(uv.y+1.25))/depth+P.x*.22/depth;
 // touch current: blades near the pointer bend with its velocity, stronger when pressed,
 // and a tap-ripple crest pushes them as it passes (all scene-local, no audio term)
 float pf=pointerFalloff(vec2(cx,uv.y),.85/depth+.35);
 cx+=PVEL.x*.16*pf/depth*(0.4+PRESS);
 cx+=sin(seed*3.+uv.y*5.)*pf*TOUCH*.012;
 float twistPh=wy*2.4-t*SPEED*(1.1+MID)+seed+TWIST*3.;
 float turn=cos(twistPh);                    // ribbon turning edge-on / face-on
 float taper=smoothstep(height,height-.55,uv.y)*smoothstep(-1.45,-1.05,uv.y);
 float w=(.082+.038*hash21(vec2(seed,3.)))/depth*taper*(.30+.70*abs(turn));
 float dx=uv.x-cx;
 float across=clamp(dx/max(w,.001),-1.4,1.4);
 float alpha=smoothstep(1.,.55,abs(across))*taper;
 if(alpha<.003)return vec4(0.);
 float ridge=1.-abs(across);
 // cylindrical normal across the ribbon: cosT drives fresnel + thin-film edge
 float cosT=clamp(ridge*(.35+.65*abs(turn)),0.,1.);
 float fres=schlick(cosT,.04);
 float shade=.26+.58*ridge*(.5+.5*abs(turn));
 // dappled self-shadow from the surface wave field above (soft, moving)
 float dapple=.55+.45*fbm(vec2(uv.x*2.6+seed*.3-t*.07,uv.y*1.2-t*.03));
 float baseAO=mix(.45,1.,smoothstep(-1.35,-.35,uv.y));  // AO where blades root
 float vein=exp(-abs(across)*7.)*(.6+.4*sin(wy*9.-t*2.));
 float edge=pow(abs(across),3.);
 vec3 hue=palS(fi*.11+layer*.17+t*.045*HUE);
 vec3 col=hue*shade*dapple*baseAO;
 col+=palS(fi*.083+.5+t*.045*HUE)*vein*.42;              // glowing centre vein
 // subsurface scattering: backlit translucency peaks edge-on and at the rim
 float sss=edge*(.35+.65*(1.-abs(turn)));
 col+=hue*sss*.85;
 col+=thinFilm(cosT,1.1+wy*.35+seed*.13)*fres*.95;       // iridescent film edge
 // wet specular streak down the ridge, sharpening as the blade faces camera
 col+=vec3(.9,1.,.98)*pow(ridge,9.)*pow(abs(turn),2.)*.55*dapple;
 // chromatic caustics: three offset taps split the light on the blade
 vec2 cp=vec2(uv.x*2.2+seed,uv.y*2.2-t*.22);
 vec3 caust=vec3(caustic(cp+vec2(.035,0.),t*.7),caustic(cp,t*.7),caustic(cp-vec2(.035,0.),t*.7));
 col+=caust*vec3(.65,.95,.9)*.30*ridge*dapple;
 col*= .75+.45*smoothstep(-1.2,1.1,uv.y);                // light from above
 // pointer proximity lifts local light (touch), independent of audio glow
 col*=1.+pf*TOUCH*(.18+PRESS*.35);
 float fogF=exp(-depth*.34);
 // depth fog with wavelength-dependent absorption (red dies first underwater)
 vec3 fogCol=vec3(.012,.09,.16)*vec3(.55,1.,1.25);
 col=mix(fogCol,col,fogF);
 return vec4(col,alpha*(.55+.45*fogF));}
vec3 sceneRibbon(vec2 uvIn,float t){
 // pinch zooms the reef (touch), refraction wobble bends the whole water column
 vec2 uv=uvIn/PINCH;
 vec2 wob=vec2(fbm(uv*2.4+vec2(t*.10,-t*.07)),fbm(uv*2.4+vec2(5.2-t*.08,t*.06)))-.5;
 uv+=wob*.045*(1.+TREB*.8);
 // water column + volumetric god-ray shafts (march the view ray)
 vec3 col=mix(vec3(.01,.05,.13),vec3(.02,.20,.26),smoothstep(-1.3,1.5,uv.y));
 col=mix(col,vec3(.10,.02,.22),smoothstep(.4,1.6,-uv.y)*.55);
 vec3 ro=vec3(P.x*.3,P.y*.3,0.);vec3 rd=normalize(vec3(uv,1.5));
 vec3 shaft=vec3(0.);vec3 trans=vec3(1.);
 vec3 sunDir=normalize(vec3(-.35,.85,.40));
 float phase=.35+.65*pow(max(dot(rd,sunDir),0.),2.); // forward-scatter phase
 for(int i=0;i<18;i++){float s=.35+float(i)*.36;vec3 p=ro+rd*s;
   float dens=fbm(vec2(p.x*1.5+p.y*1.1-t*.05,p.y*.35-t*.015));
   dens=pow(smoothstep(.40,.86,dens),2.2);
   // caustic modulation inside the shaft volume
   dens*=.65+.55*caustic(p.xy*1.3+vec2(0.,-t*.15),t*.6);
   float li=exp(-s*.28)*smoothstep(-1.4,1.3,p.y);
   shaft+=trans*palS(.52+t*.03*HUE)*dens*li*phase*.115;
   trans*=exp(-dens*vec3(.16,.10,.06));} // red absorbed fastest
 col+=shaft*GLOW*(1.+TREB*.6);
 // mandala sand floor in perspective, chromatic caustics dancing on it
 if(uv.y<-.38){float persp=1./max(-uv.y-.30,.06);
   vec2 fp=vec2(uv.x*persp*.55,P.y+persp*.85+t*SPEED*.12);
   vec3 sand=mandala2(fp*1.15,t,SYM)*.36;
   vec2 cp=fp*1.6;
   vec3 caust=vec3(caustic(cp+vec2(.05,0.),t*.8),caustic(cp,t*.8),caustic(cp-vec2(.05,0.),t*.8));
   sand+=caust*vec3(.55,.95,.9)*.33;
   col=mix(col,sand,smoothstep(-.38,-.62,uv.y)*exp(-persp*.10));}
 // kelp: far layer first, alpha-composited (36 blades, 4 depths)
 for(int i=0;i<36;i++){float fi=float(i);
   float layer=floor(fi/9.);float idx=mod(fi,9.);
   vec4 b=blade(uv,idx,layer,t);
   col=mix(col,b.rgb,b.a);
   col+=b.rgb*b.a*.05*GLOW;} // soft halo bleed
 // bubbles rising with parallax + rim/spec, marine snow
 for(int i=0;i<26;i++){float fi=float(i);float h1=hash21(vec2(fi,4.));
   float dep=.8+h1*2.4;
   vec2 bp=vec2((sin(fi*37.7)*1.5)/dep+P.x*.15/dep,
                mod(fi*.41+t*SPEED*(.10+.12*h1),2.9)-1.45);
   float br=(.018+.05*hash21(vec2(fi,5.)))/dep;
   // touch current carries nearby bubbles with pointer velocity
   bp+=PVEL*.10*pointerFalloff(bp,.8)/dep;
   float bd=length(uv-bp);
   float bCos=clamp(1.-bd/max(br,.001),0.,1.);
   col+=thinFilm(bCos,1.4+fi*.21)*exp(-abs(bd-br)*90.)*(.55+TREB*.9); // soap-film rim
   col+=palS(fi*.19+t*.08*HUE)*exp(-abs(bd-br*.82)*120.)*.35;
   col+=vec3(1.)*exp(-length(uv-bp-vec2(-br*.4,br*.4))*160.)*.9;}
 for(int i=0;i<40;i++){float fi=float(i);float h1=hash21(vec2(fi,8.));
   vec2 sp=vec2(sin(fi*51.3)*1.35+sin(t*.3+fi)*.03,
                mod(fi*.29-t*.035*SPEED*(.5+h1),2.7)-1.35);
   col+=vec3(.8,.95,1.)*exp(-length(uv-sp)*(60.+h1*70.))*.35;}
 return col*GLOW*(1.+BASS*.4);}

// ---------- MODE 2: Mandala Planet, raymarched SDF ----------
// returns vec2(distance, materialId) 1 planet 2 ring 3 petal torus 4 moon
vec3 moonPos(float fi,float t){
 float ang=t*SPEED*(.22+fi*.05)+fi*1.047;
 float rad=2.45+fi*.14;
 return vec3(cos(ang)*rad,sin(ang*1.0+fi)*.55+sin(ang)*rad*.30,sin(ang)*rad*.72);}
vec2 mapPlanet(vec3 p,float t){
 // planet with gentle mandala relief displacement
 float th=atan(p.z,p.x);
 float disp=.018*sin(th*SYM+t*.2)*sin(p.y*7.);
 float d=length(p)-1.-disp;float id=1.;
 // ring plane: tilt + twist roll, drag steers
 vec3 q=p;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
 float rr=length(q.xz);
 float dRing=length(vec2(rr-1.66,q.y*3.4))-.46; // flattened annulus disc
 if(dRing<d){d=dRing;id=2.;}
 float pth=atan(q.z,q.x);
 float dPetal=length(vec2(rr-(2.42+.13*cos(pth*SYM)),q.y))-.048;
 if(dPetal<d){d=dPetal;id=3.;}
 for(int i=0;i<6;i++){float fi=float(i);
   float dm=length(p-moonPos(fi,t))-(.085+.035*sin(fi*12.9)*.5+.03);
   if(dm<d){d=dm;id=4.+fi;}}
 return vec2(d,id);}
vec3 normPlanet(vec3 p,float t){float e=.0018;vec2 k=vec2(1.,-1.);
 return normalize(k.xyy*mapPlanet(p+k.xyy*e,t).x+k.yyx*mapPlanet(p+k.yyx*e,t).x+
                  k.yxy*mapPlanet(p+k.yxy*e,t).x+k.xxx*mapPlanet(p+k.xxx*e,t).x);}
vec3 scenePlanet(vec2 uv,float t){
 vec3 ro=vec3(P.x*1.4,.48+P.y*1.1,4.7);
 vec3 fw=normalize(vec3(0.,.02,0.)-ro);
 vec3 rt=normalize(cross(fw,vec3(0.,1.,0.)));vec3 up=cross(rt,fw);
 vec3 rd=normalize(fw*1.55+rt*uv.x+up*uv.y);
 // nebula + stars
 vec3 col=vec3(.012,.006,.04);
 float neb=fbm(rd.xy*2.4+vec2(t*.008,0.));
 col+=palS(.78+neb*.35+t*.02*HUE)*pow(neb,2.6)*1.15;
 col+=palS(.45+t*.02*HUE)*pow(fbm(rd.xy*4.5-3.),3.)*.8;
 vec2 sg=floor(rd.xy*160.);
 float sh=hash21(sg);
 col+=vec3(.9,.95,1.)*smoothstep(.994,1.,sh)*(0.6+0.4*sin(t*2.+sh*40.))*1.5;
 vec3 ld=normalize(vec3(-.55,.62,.45));
 float dist=0.;vec2 hit=vec2(1e5,0.);vec3 pos=ro;float glow=0.;
 for(int i=0;i<84;i++){pos=ro+rd*dist;hit=mapPlanet(pos,t);
   glow+=exp(-max(hit.x,0.)*2.6)*.012;
   if(hit.x<.002||dist>16.)break;
   dist+=hit.x*.82;}
 if(dist<16.){
   vec3 n=normPlanet(pos,t);
   float dif=max(dot(n,ld),0.);
   float fres=pow(1.-max(dot(-rd,n),0.),3.);
   vec3 surf=vec3(0.);
   if(hit.y<1.5){ // planet surface: rotating mandala continents + night lace
     vec3 sp=pos;sp.xz=rot(t*SPEED*.14)*sp.xz;
     float lon=atan(sp.z,sp.x),lat=asin(clamp(sp.y,-1.,1.));
     vec2 mp=vec2(lon*1.35,lat*2.1);
     vec3 land=mandala2(mp*1.05,t,SYM);
     float cont=fbm(mp*2.2+4.);
     land=mix(land,palS(.36+cont*.25+t*.03*HUE),smoothstep(.45,.75,cont)*.65);
     float term=smoothstep(-.18,.38,dot(n,ld));
     surf=land*(.10+1.15*dif*term);
     float lace=.5+.5*sin(lon*SYM*2.+sin(lat*14.)*2.);
     surf+=palS(.9+t*.05*HUE)*pow(lace,7.)*(1.-term)*.9;      // night-side lace lights
     surf+=palS(.55+t*.04*HUE)*fres*(1.5+BASS*1.4);           // atmosphere rim
     surf+=vec3(1.,.92,.8)*pow(max(dot(reflect(rd,n),ld),0.),70.)*.9;
   }else if(hit.y<2.5){ // ring disc: radial bands, Cassini gaps, planet shadow
     vec3 q=pos;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
     float rr=length(q.xz);
     float bands=.5+.5*sin(rr*46.+sin(rr*13.)*2.2);
     float gap=smoothstep(.03,.09,abs(rr-1.78))*smoothstep(.025,.07,abs(rr-1.42));
     float edge=smoothstep(1.20,1.34,rr)*smoothstep(2.12,1.98,rr);
     vec3 rc=palS(rr*.55+t*.06*HUE);
     float shad=1.;
     float proj=dot(pos,ld);
     if(proj<0.){float axisD=length(pos-ld*proj);shad=mix(.18,1.,smoothstep(.92,1.18,axisD));}
     surf=rc*(.18+.95*abs(dot(n,ld))+ .55*bands)*gap*edge*shad;
     surf+=palS(rr*.55+.5+t*.06*HUE)*pow(bands,8.)*.8*gap*edge*shad;
     surf=mix(col,surf,clamp(gap*edge*1.6,0.,1.)); // gaps read as see-through
   }else if(hit.y<3.5){ // petal torus: emissive lace
     vec3 q=pos;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
     float pth=atan(q.z,q.x);
     float lace=.5+.5*cos(pth*SYM*2.-t*1.2);
     surf=palS(pth*.16+t*.08*HUE)*(.55+1.15*pow(lace,3.))*(.35+.8*dif);
     surf+=palS(pth*.16+.5)*fres*1.1;
   }else{ // moons: mini mandala worlds with phase
     float fi=hit.y-4.;vec3 ctr=moonPos(fi,t);vec3 mn=normalize(pos-ctr);
     vec2 mp=vec2(atan(mn.z,mn.x)*1.2,mn.y*1.8);
     surf=mandala2(mp*1.3+fi,t,SYM)*(.12+1.25*dif);
     surf+=palS(fi*.17+t*.08*HUE)*fres*1.2;
   }
   col=surf;
 }
 col+=palS(.58+t*.04*HUE)*glow*GLOW*(1.6+BASS*2.); // atmosphere / ring halo
 return col*GLOW*(1.+BASS*.35);}

void main(){vec2 uv=(gl_FragCoord.xy*2.-R)/min(R.x,R.y);
 float t=T;vec3 col=vec3(.02,.01,.05);
 vec3 rip=vec3(0.);
 if(MODE!=2){rip=rippleField(uv);uv+=rip.xy;} // tap ripple refracts modes 0/1/3
 if(MODE==0){col=scenePetal(uv,t);}
 else if(MODE==1){col=sceneRibbon(uv,t);}
 else if(MODE==3){ // Ink Bloom: ink + bubbles + mandala, drag stirs with a subtle magnet glow (no black body)
   uv+=P*.3;
   vec2 mag=vec2(P.x*.95,P.y*2.05);
   float md=length(uv-mag);
   float flow=t*.14*SPEED;
   // Navier-Stokes-ish advection: velocity is the curl of a scalar potential,
   // v = curl(psi) = (dpsi/dy, -dpsi/dx), so div(v)=0 by construction (incompressible).
   // Semi-Lagrangian: sample ink at the backtraced position q = x - v*dt (unconditionally
   // stable). Pointer adds a vortex: v_theta = Gamma/(2*pi*r) falloff, Gamma from touch.
   vec2 stirDir=vec2(-(uv.y-mag.y),uv.x-mag.x)/(md+.25);
   float gamma=(.10+length(PVEL)*.16+PRESS*TOUCH*.12)*TOUCH+.015; // vortex circulation
   vec2 stir=stirDir*exp(-md*1.6)*gamma;
   vec2 q=uv;
   for(int i=0;i<2;i++){
     float e=.06;
     float psiR=fbm((q+vec2(e,0.))*1.9+flow),psiL=fbm((q-vec2(e,0.))*1.9+flow);
     float psiU=fbm((q+vec2(0.,e))*1.9+flow),psiD=fbm((q-vec2(0.,e))*1.9+flow);
     vec2 vel=vec2(psiU-psiD,-(psiR-psiL))/(2.*e);      // curl(psi)
     vel=vel*(.16+TWIST*.10)+stir+PVEL*exp(-md*1.4)*.05;
     q-=vel*.55;                                          // backtrace x - v*dt
   }
   vec2 warp=vec2(fbm(q*2.1+flow),fbm(q*2.1+5.2-flow));
   q+=(warp-.5)*(.55+TWIST*.45);
   float ink=fbm(q*2.6+vec2(flow*.7,-flow*.5));
   float ink2=fbm(q*5.2-warp*2.+flow);
   vec3 deep=vec3(.02,.10,.08),green=vec3(.05,.55,.22),yellow=vec3(.98,.78,.10),orange=vec3(.99,.42,.03),cream=vec3(1.,.93,.72);
   vec3 inkCol=mix(deep,green,smoothstep(.25,.55,ink));
   inkCol=mix(inkCol,yellow,smoothstep(.58,.80,ink+ink2*.18));
   inkCol=mix(inkCol,orange,smoothstep(.74,.94,ink2+ink*.25));
   inkCol=mix(inkCol,cream,smoothstep(.90,.99,ink*ink2*1.6));
   inkCol*= .78+.52*mandala(uv*1.4,t).g; // mandala breathing under the ink
   vec2 bp=q*7.;vec2 cell=floor(bp);float bd=8.;float bId=0.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));
     vec2 o=vec2(hash21(cell+g),hash21(cell+g+19.7));
     o=.5+.38*sin(flow*2.+6.2831*o);
     float d=length(g+o-fract(bp));if(d<bd){bd=d;bId=hash21(cell+g+7.3);}}
   float bubbleRim=smoothstep(.34,.30,bd)*smoothstep(.22,.30,bd);
   float bubbleHole=smoothstep(.13,.05,bd);
   inkCol+=vec3(1.,.95,.8)*bubbleRim*(.32+.48*bId)*GLOW;
   inkCol=mix(inkCol,orange*1.15,bubbleHole*.55);
   col=inkCol;
   // subtle magnet glow only — light, no dark mass; bass (audio) and pressure (touch) separate
   col+=orange*exp(-md*5.5)*(.16+BASS*.45+PRESS*TOUCH*.25)*GLOW;
   col+=cream*exp(-length(uv-mag-vec2(.05,.07))*22.)*.45;
   col+=palS(.72+t*.05*HUE)*exp(-md*2.2)*.10*GLOW;
   col+=palS(.55+t*.08*HUE)*rip.z*.7*GLOW; // tap ripple crest
   col*=GLOW*(1.+BASS*.5);
   o=vec4(pow(max(col,vec3(0.)),vec3(.9)),1.);return;
 } else {col=scenePlanet(uv,t);}
 col+=palS(.55+t*.08*HUE)*rip.z*.85*GLOW; // ripple crest light (touch channel)
 o=vec4(grade(col,uv),1.);}`;
function sh(ty,s){const x=gl.createShader(ty);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(pr,n);
// adaptive DPR: start capped at 1.5, step down if frames run long, recover if fast
let scale=Math.min(devicePixelRatio||1,1.5);const scaleCap=scale;
function resize(){c.width=Math.round(innerWidth*scale);c.height=Math.round(innerHeight*scale);gl.viewport(0,0,c.width,c.height)}
addEventListener('resize',resize);resize();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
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
   if(frameMs>21&&scale>.55){scale=Math.max(.55,scale*.82);resize()}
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
 gl.uniform1i(U('MODE'),mode);
 gl.drawArrays(gl.TRIANGLES,0,3);
 window.__state={t:acc,mode,scale,frameMs,touch:{...touch}}})(performance.now());
})();
