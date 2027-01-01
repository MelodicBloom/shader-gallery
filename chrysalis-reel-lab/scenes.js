// Original Chrysalis scenes — Jennipher Laura / MelodicBloom. Mode via window.__sceneMode
// 0 Petal Portals: raymarched SDF gate tunnel (petal torus + hex gates + ellipsoid petals)
// 1 Ribbon Reef: volumetric light shafts + 4 depth layers of twisting kelp ribbons, caustics, fog
// 2 Mandala Planet: raymarched SDF planet + banded ring disc + petal torus + 6 moons
// 3 Ferrofluid Bloom (parent-owned, unchanged shading)
(function(){
const mode=window.__sceneMode||0;
const c=document.getElementById('gl'),gl=c.getContext('webgl2');
const vs=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const fs=`#version 300 es
precision highp float;out vec4 o;uniform vec2 R,P;uniform float T,SPEED,HUE,TWIST,GLOW,SYM,BASS,MID,TREB;uniform int MODE;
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

// ---------- MODE 0: Petal Portals, raymarched SDF tunnel ----------
// returns vec3(distance, gateIndex, theta)
vec3 mapPetal(vec3 p,float t){
 float S=2.4;float k=floor(p.z/S+.5);float dz=p.z-k*S;
 vec2 q=rot(k*.72+TWIST*p.z*.20+t*.04)*p.xy;
 float r=length(q),th=atan(q.y,q.x);
 float petalWave=cos(th*SYM);
 float tube=.098+.022*petalWave+BASS*.030;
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
 vec3 br=vec3(.27,.135,.07);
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
vec3 scenePetal(vec2 uv,float t){
 float travel=t*SPEED*1.15;
 vec3 ro=vec3(sin(t*.23)*.20+P.x*.70,cos(t*.19)*.16+P.y*.70,travel);
 vec3 rd=normalize(vec3(uv*(1.-BASS*.07),1.95));
 // vanishing-point mandala + deep field
 vec3 col=vec3(.015,.005,.045);
 col+=mandala2(uv*2.6+vec2(P.x,P.y)*.6,t,SYM)*exp(-length(uv)*2.1)*(.85+BASS*1.2);
 float sh=hash21(floor((uv+vec2(0.,travel*.02))*90.));
 col+=palS(sh+t*.05*HUE)*smoothstep(.992,1.,sh)*.8;
 float dist=0.;vec3 glow=vec3(0.);vec3 hit=vec3(1e5,0.,0.);vec3 pos=ro;
 for(int i=0;i<80;i++){
   pos=ro+rd*dist;hit=mapPetal(pos,t);
   float d=hit.x;
   glow+=palS(hit.y*.137+t*.07*HUE+.38)*exp(-max(d,0.)*3.2)*.016*(.7+BASS);
   if(d<.0022||dist>30.)break;
   dist+=d*.72; // petal-wave DE is not exact Lipschitz; understep
 }
 if(dist<30.){
   vec3 n=normPetal(pos,t);
   vec3 base=palS(hit.y*.137+hit.z*.079+t*.07*HUE+.38);
   vec3 lace=palS(hit.y*.137+.88+t*.07*HUE);
   float stripes=.5+.5*sin(hit.z*SYM*2.+sin(pos.z*3.)*1.2);
   vec3 ld=normalize(vec3(-.45,.65,-.35));
   float dif=max(dot(n,ld),0.);
   float ahead=max(dot(n,vec3(0.,0.,1.)),0.); // light from deep in the tunnel
   float fres=pow(1.-max(dot(-rd,n),0.),3.);
   vec3 surf=base*(.22+.95*dif)+lace*pow(stripes,6.)*1.15;
   surf+=palS(hit.y*.137+.78+t*.07*HUE)*fres*1.35;
   surf+=vec3(1.,.9,.75)*pow(max(dot(reflect(rd,n),ld),0.),60.)*1.1;
   surf+=base*ahead*.55;
   float fog=exp(-dist*.105);
   col=mix(vec3(.03,.01,.09),surf,fog);
 }
 col+=glow*GLOW*1.9;
 return col*GLOW*(1.+BASS*.45);}

// ---------- MODE 1: Ribbon Reef, volumetric kelp ----------
// one twisting ribbon blade; returns rgb, alpha in .a via out param pattern below
vec4 blade(vec2 uv,float fi,float layer,float t){
 float depth=1.15+layer*.95;               // 1.15 .. 4.0
 float seed=fi*17.31+layer*7.7;
 float xw=-2.6+fi*.65+ (hash21(vec2(seed,1.))-.5)*.5 + layer*.33;
 float height=.75+hash21(vec2(seed,2.))*.95; // tip height (uv units at depth 1)
 float wy=uv.y*depth;                        // world-ish y for sway phase
 float swayAmp=(.16+.05*sin(seed))*(1.+MID*.9);
 float cx=(xw+sin(wy*1.9-t*SPEED*(.9+layer*.12)+seed)*swayAmp*(uv.y+1.25)
          +sin(wy*4.3-t*SPEED*1.7+seed*2.)*.035*(uv.y+1.25))/depth+P.x*.22/depth;
 float twistPh=wy*2.4-t*SPEED*(1.1+MID)+seed+TWIST*3.;
 float turn=cos(twistPh);                    // ribbon turning edge-on / face-on
 float taper=smoothstep(height,height-.55,uv.y)*smoothstep(-1.45,-1.05,uv.y);
 float w=(.082+.038*hash21(vec2(seed,3.)))/depth*taper*(.30+.70*abs(turn));
 float dx=uv.x-cx;
 float across=clamp(dx/max(w,.001),-1.4,1.4);
 float alpha=smoothstep(1.,.55,abs(across))*taper;
 if(alpha<.003)return vec4(0.);
 float ridge=1.-abs(across);
 float shade=.30+.52*ridge*(.55+.45*abs(turn));
 float vein=exp(-abs(across)*7.)*(.6+.4*sin(wy*9.-t*2.));
 float edge=pow(abs(across),3.);
 vec3 hue=palS(fi*.11+layer*.17+t*.045*HUE);
 vec3 col=hue*shade;
 col+=palS(fi*.083+.5+t*.045*HUE)*vein*.42;              // glowing centre vein
 col+=hue*edge*.62;                                     // translucent backlit edge
 col+=vec3(.75,1.,.95)*caustic(vec2(uv.x*2.2+seed,uv.y*2.2-t*.22),t*.7)*.26*ridge;
 col*= .75+.45*smoothstep(-1.2,1.1,uv.y);                // light from above
 float fogF=exp(-depth*.34);
 col=mix(vec3(.015,.10,.16),col,fogF);                   // depth fog
 return vec4(col,alpha*(.55+.45*fogF));}
vec3 sceneRibbon(vec2 uv,float t){
 // water column + volumetric god-ray shafts (march the view ray)
 vec3 col=mix(vec3(.01,.05,.13),vec3(.02,.20,.26),smoothstep(-1.3,1.5,uv.y));
 col=mix(col,vec3(.10,.02,.22),smoothstep(.4,1.6,-uv.y)*.55);
 vec3 ro=vec3(P.x*.3,P.y*.3,0.);vec3 rd=normalize(vec3(uv,1.5));
 vec3 shaft=vec3(0.);float trans=1.;
 for(int i=0;i<14;i++){float s=.4+float(i)*.42;vec3 p=ro+rd*s;
   float dens=fbm(vec2(p.x*1.5+p.y*1.1-t*.05,p.y*.35-t*.015));
   dens=pow(smoothstep(.42,.85,dens),2.);
   float li=exp(-s*.30)*smoothstep(-1.4,1.2,p.y);
   shaft+=palS(.52+t*.03*HUE)*dens*li*.10*trans;
   trans*=1.-dens*.10;}
 col+=shaft*GLOW*(1.+TREB*.6);
 // mandala sand floor in perspective, caustics dancing on it
 if(uv.y<-.38){float persp=1./max(-uv.y-.30,.06);
   vec2 fp=vec2(uv.x*persp*.55,P.y+persp*.85+t*SPEED*.12);
   vec3 sand=mandala2(fp*1.15,t,SYM)*.55;
   sand+=vec3(.6,1.,.95)*caustic(fp*1.6,t*.8)*.45;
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
   vec2 bp=vec2(((hash21(vec2(fi,6.))-.5)*2.7)/dep+P.x*.15/dep,
                mod(fi*.41+t*SPEED*(.10+.12*h1),2.9)-1.45);
   float br=(.018+.05*hash21(vec2(fi,5.)))/dep;
   float bd=length(uv-bp);
   col+=palS(fi*.19+t*.08*HUE)*exp(-abs(bd-br)*90.)*(.55+TREB*.9);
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
 float rad=2.18+fi*.13;
 return vec3(cos(ang)*rad,sin(ang*1.0+fi)*.55+sin(ang)*rad*.30,sin(ang)*rad*.72);}
vec2 mapPlanet(vec3 p,float t){
 // planet with gentle mandala relief displacement
 float th=atan(p.z,p.x);
 float disp=.018*sin(th*SYM+t*.2)*sin(p.y*7.);
 float d=length(p)-1.-disp;float id=1.;
 // ring plane: tilt + twist roll, drag steers
 vec3 q=p;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
 float rr=length(q.xz);
 float dRing=length(vec2(rr-1.50,q.y*3.4))-.38; // flattened annulus disc
 if(dRing<d){d=dRing;id=2.;}
 float pth=atan(q.z,q.x);
 float dPetal=length(vec2(rr-(2.08+.11*cos(pth*SYM)),q.y))-.045;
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
 float neb=fbm(rd.xy*3.3+vec2(t*.008,0.));
 col+=palS(.78+neb*.35+t*.02*HUE)*pow(neb,2.6)*.72;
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
     land=mix(land,palS(.62+cont*.25+t*.03*HUE),smoothstep(.45,.75,cont)*.60);
     float term=smoothstep(-.18,.38,dot(n,ld));
     surf=land*1.18*(.10+1.15*dif*term);
     float lace=.5+.5*sin(lon*SYM*2.+sin(lat*14.)*2.);
     surf+=palS(.9+t*.05*HUE)*pow(lace,7.)*(1.-term)*.9;      // night-side lace lights
     surf+=palS(.55+t*.04*HUE)*fres*(1.5+BASS*1.4);           // atmosphere rim
     surf+=vec3(1.,.92,.8)*pow(max(dot(reflect(rd,n),ld),0.),70.)*.9;
   }else if(hit.y<2.5){ // ring disc: radial bands, Cassini gaps, planet shadow
     vec3 q=pos;q.xz=rot(.30+TWIST*.25)*q.xz;q.xy=rot(-.16+P.x*.2)*q.xy;q.yz=rot(.46+P.y*.2)*q.yz;
     float rr=length(q.xz);
     float bands=.5+.5*sin(rr*46.+sin(rr*13.)*2.2);
     float gap=smoothstep(.03,.09,abs(rr-1.62))*smoothstep(.025,.07,abs(rr-1.30));
     float edge=smoothstep(1.10,1.22,rr)*smoothstep(1.90,1.78,rr);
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
 if(MODE==0){col=scenePetal(uv,t);}
 else if(MODE==1){col=sceneRibbon(uv,t);}
 else if(MODE==3){ // Ferrofluid Bloom: black magnetic spikes + ink + bubbles, drag = magnet
   uv+=P*.3;
   vec2 mag=vec2(P.x*.95,P.y*2.05);
   float md=length(uv-mag);float ma=atan(uv.y-mag.y,uv.x-mag.x);
   float flow=t*.14*SPEED;
   vec2 warp=vec2(fbm(uv*2.1+flow),fbm(uv*2.1+5.2-flow));
   vec2 q=uv+(warp-.5)*(.85+TWIST*.7);
   float ink=fbm(q*2.6+vec2(flow*.7,-flow*.5));
   float ink2=fbm(q*5.2-warp*2.+flow);
   vec3 deep=vec3(.02,.10,.08),green=vec3(.05,.55,.22),yellow=vec3(.98,.78,.10),orange=vec3(.99,.42,.03),cream=vec3(1.,.93,.72);
   vec3 inkCol=mix(deep,green,smoothstep(.25,.55,ink));
   inkCol=mix(inkCol,yellow,smoothstep(.5,.72,ink+ink2*.18));
   inkCol=mix(inkCol,orange,smoothstep(.68,.9,ink2+ink*.25));
   inkCol=mix(inkCol,cream,smoothstep(.86,.98,ink*ink2*1.6));
   inkCol*= .82+.35*mandala(uv*1.4,t).g; // mandala breathing under the ink
   vec2 bp=q*7.;vec2 cell=floor(bp);float bd=8.;float bId=0.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));
     vec2 o=vec2(hash21(cell+g),hash21(cell+g+19.7));
     o=.5+.38*sin(flow*2.+6.2831*o);
     float d=length(g+o-fract(bp));if(d<bd){bd=d;bId=hash21(cell+g+7.3);}}
   float bubbleRim=smoothstep(.34,.30,bd)*smoothstep(.22,.30,bd);
   float bubbleHole=smoothstep(.13,.05,bd);
   inkCol+=vec3(1.,.95,.8)*bubbleRim*(.16+.3*bId)*GLOW;
   inkCol=mix(inkCol,orange*1.15,bubbleHole*.55);
   float spikes=.5+.5*cos(ma*SYM+sin(md*9.-t*SPEED*2.2)*1.6+TWIST*4.);
   float reach=.95+BASS*.6+MID*.25;
   float field=fbm(q*3.4-flow*.8)*.55+spikes*.58*exp(-md*1.35)+exp(-md*1.7)*reach;
   float body=smoothstep(.72,.88,field);
   float rim=smoothstep(.64,.72,field)*smoothstep(.88,.74,field);
   vec3 ferro=vec3(.008,.006,.014)+pal(.72+t*.05*HUE+spikes*.15)*rim*.85*GLOW;
   ferro+=vec3(1.)*pow(rim,3.)*.55; // wet specular edge
   col=mix(inkCol,ferro,body);
   col+=orange*exp(-md*7.)*(.35+BASS*.9)*GLOW; // magnet glow
   col+=cream*exp(-length(uv-mag-vec2(.05,.07))*22.)*.8;
   col*=GLOW*(1.+BASS*.5);
   o=vec4(pow(max(col,vec3(0.)),vec3(.9)),1.);return;
 } else {col=scenePlanet(uv,t);}
 o=vec4(grade(col,uv),1.);}`;
function sh(ty,s){const x=gl.createShader(ty);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(pr,n);
// adaptive DPR: start capped at 1.5, step down if frames run long, recover if fast
let scale=Math.min(devicePixelRatio||1,(mode===0||mode===2)?1.25:1.5);const scaleCap=scale;
function resize(){c.width=Math.round(innerWidth*scale);c.height=Math.round(innerHeight*scale);gl.viewport(0,0,c.width,c.height)}
addEventListener('resize',resize);resize();
let pull={x:0,y:0},target={x:0,y:0},drag=false;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
c.addEventListener('pointerdown',e=>{drag=true;c.setPointerCapture(e.pointerId)});
c.addEventListener('pointermove',e=>{if(drag)target={x:(e.clientX/innerWidth-.5),y:-(e.clientY/innerHeight-.5)}});
addEventListener('pointerup',()=>{drag=false;if(mode!==3)target={x:0,y:0}});
let acc=0,last=performance.now(),frameMs=16,frames=0;
(function frame(now){requestAnimationFrame(frame);const rawDt=(now-last)/1000;const dt=Math.min(.05,rawDt);last=now;
 frameMs=frameMs*.92+Math.min(rawDt*1000,100)*.08;
 if(++frames>=40){frames=0;
   if(frameMs>21&&scale>.55){scale=Math.max(.55,scale*.82);resize()}
   else if(frameMs<11.5&&scale<scaleCap){scale=Math.min(scaleCap,scale*1.12);resize()}}
 pull.x+=(target.x-pull.x)*.07;pull.y+=(target.y-pull.y)*.07;
 const L=window.__lab||{effSpeed:1,effHue:1,effTwist:.35,effGlow:1,symmetry:12,bass:0,mid:0,treble:0};
 if(!reduced)acc+=dt; else acc=4;
 gl.uniform2f(U('R'),c.width,c.height);gl.uniform2f(U('P'),pull.x,pull.y);
 gl.uniform1f(U('T'),acc);gl.uniform1f(U('SPEED'),L.effSpeed);gl.uniform1f(U('HUE'),L.effHue);
 gl.uniform1f(U('TWIST'),L.effTwist);gl.uniform1f(U('GLOW'),L.effGlow);gl.uniform1f(U('SYM'),L.symmetry);
 gl.uniform1f(U('BASS'),L.bass);gl.uniform1f(U('MID'),L.mid);gl.uniform1f(U('TREB'),L.treble);
 gl.uniform1i(U('MODE'),mode);
 gl.drawArrays(gl.TRIANGLES,0,3);window.__state={t:acc,mode,scale,frameMs}})(performance.now());
})();
