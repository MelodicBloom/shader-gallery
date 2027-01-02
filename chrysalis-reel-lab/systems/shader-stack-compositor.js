/** Pass 2 compositor: Step 0 modifiers restored, linear working space. */
export const COMP_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;
uniform vec2 R,P,PV,LENP;uniform float T,GLOW,BASS,BEAT,USE_TEX,PRESS,KALSEG,LENR;
uniform float KALEIDO,WARP,POLAR,SWIRL,BULGE,SLIT,RIPPLE,SORT,GLITCH;
uniform float FLUTE,REFR,CHROMA,MAG,BLUR,ZOOM,BLOOM,FILM,CAUSTIC,ANAM,TILT;
uniform float EXTRUDE,EMBOSS,SOBEL,HALF,DOT,WIRE,BAYER,POSTER,PIXEL,FEED;
uniform float CLOCK,ISO,LOUVRE,VORO,THERMAL,INK,CURL,PORTAL,LENS,FLUID,BRAID;
uniform float HDR,EXPOSURE,HUECYC,SATCON,CLARITY,VIBRANCE,TEMP,GRADMAP,GRAIN,VIGNETTE;
uniform float RDMIX,RDON,AMBER,AMBTHICK,STIR;
uniform sampler2D TEX,PREV,RDTEX;
uniform vec3 PA,PB,PC,PD;uniform float PALMIX,PALEXP;
vec3 ramp(float t){t=clamp(t,0.,1.);
 vec3 c=mix(PA,PB,smoothstep(0.,.45,t));c=mix(c,PC,smoothstep(.45,.78,t));
 return mix(c,PD,smoothstep(.78,1.,t));}
float hash(float n){return fract(sin(n)*43758.5453);}
float hash21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+11.7;a*=.5;}return v;}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
mat2 rot(float a){float s=sin(a),co=cos(a);return mat2(co,-s,s,co);}
vec3 hueRot(vec3 c,float a){float ca=cos(a),sa=sin(a);
 mat3 m=mat3(.299+.701*ca+.168*sa,.587-.587*ca+.330*sa,.114-.114*ca-.5*sa,
 .299-.299*ca-.328*sa,.587+.413*ca+.035*sa,.114-.114*ca+.292*sa,
 .299-.3*ca+1.25*sa,.587-.588*ca-1.05*sa,.114+.886*ca-.203*sa);
 return c*m;}
vec3 mandala(vec2 uv,float t){vec2 p=(uv-.5)*1.84;p.x*=R.x/R.y;float r=length(p),a=atan(p.y,p.x);
 float pet=.5+.5*cos(a*12.+sin(r*7.-t*.35)*1.4);float ring=.5+.5*cos(r*34.-t*.7+pet*3.);
 vec3 col=mix(PA,PB,smoothstep(1.25,.08,r));
 col=mix(col,PC,smoothstep(.72,.98,pet)*smoothstep(.35,.9,ring)*.85);
 col=mix(col,PD,pow(ring,7.)*.55*smoothstep(1.,.15,r));
 col+=ramp(.88)*pow(pet,9.)*.3*smoothstep(.9,.2,r);
 col*=.55+.45*smoothstep(1.45,.55,r);return col;}
vec3 srgbToLinear(vec3 c){
 vec3 lo=c/12.92;
 vec3 hi=pow((c+0.055)/1.055,vec3(2.4));
 return mix(lo,hi,step(vec3(0.04045),c));}
vec3 groundLinear(){return srgbToLinear(vec3(5.,3.,16.)/255.);}
vec2 coverUv(vec2 uv){
 float shortSide=min(R.x,R.y);
 vec2 p=(uv*R-0.5*R)/shortSide+0.5;
 return p;}
vec3 sampleArt(vec2 uv){
 vec2 muv=coverUv(uv);
 if(muv.x<0.||muv.x>1.||muv.y<0.||muv.y>1.) return groundLinear();
 if(USE_TEX<.5) return srgbToLinear(mandala(muv,T));
 vec3 c=texture(TEX,muv).rgb;
 vec2 px=1.0/vec2(textureSize(TEX,0));
 vec3 blur=texture(TEX,muv+vec2(px.x,0.)).rgb+texture(TEX,muv-vec2(px.x,0.)).rgb
          +texture(TEX,muv+vec2(0.,px.y)).rgb+texture(TEX,muv-vec2(0.,px.y)).rgb;
 c=clamp(c+(c-blur*0.25)*0.35,0.,1.);
 c=srgbToLinear(c);
 if(PALMIX<.01) return c;
 return mix(c, srgbToLinear(ramp(clamp(lum(c)*.95+.03,0.,1.))), PALMIX);
}
vec3 source(vec2 uv){return sampleArt(uv);}
float causticPat(vec2 uv,float t){vec2 p=mod(uv*6.2831,6.2831)-250.;vec2 i=p;float c=1.;float inten=.005;
 for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
  c+=1./length(vec2(p.x/(sin(i.x+tt)/inten),p.y/(cos(i.y+tt)/inten)));}
 c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),7.);}
void main(){vec2 uv=vUv;vec2 asp=vec2(R.x/R.y,1.);float shade=1.;vec3 add=vec3(0.);
 // stir: displacement / refraction push, never a stack bypass
 vec2 sd=(uv-P)*asp; float stir=exp(-dot(sd,sd)*8.0)*(0.35+PRESS);
 uv += PV*stir*0.045*STIR + normalize(sd+1e-5)*stir*0.012*STIR;
 // ---- 1. UV geometry ----
 if(KALEIDO>.001){vec2 p=(uv-.5)*asp;float r=length(p);float a=atan(p.y,p.x)+T*.03;
  float seg=mix(6.,24.,KALEIDO)+KALSEG;float w=6.2831/seg;
  a=abs(mod(a,w)-w*.5);
  vec2 q=vec2(cos(a),sin(a))*r;uv=mix(uv,q/asp+.5,clamp(KALEIDO*3.,0.,1.)); // full fold, slider = segments
  add+=ramp(.9)*smoothstep(.06,.0,a)*KALEIDO*.18;} // fold seam glint
 if(PORTAL>.001){vec2 p=(uv-.5)*asp;float r=length(p);float a=atan(p.y,p.x);
  float morph=.5+.5*sin(T*.45); // Necker depth-cue flip parameter
  float sector=floor(mod(a,6.2831)/2.0944);
  float parity=mod(sector,2.);
  float r2=mix(r,mix(.62-r*.55,r,morph),parity*PORTAL); // inside-out fold, alternate sectors
  float a2=a+PORTAL*.9*exp(-r*2.4)*(morph-.5)*2.;
  vec2 q=vec2(cos(a2),sin(a2))*max(r2,0.);
  uv=mix(uv,q/asp+.5,clamp(PORTAL*2.5,0.,1.));
  float face=.72+.28*cos(sector*2.0944+morph*3.1416); // 3 Penrose face tones, order flips
  shade*=mix(1.,face,PORTAL*.8);
  add+=ramp(.88)*exp(-pow((r-.4)*9.,2.))*PORTAL*.55;} // portal ring
 if(WARP>.001){vec2 p=uv*3.1;float q=fbm(p+vec2(0.,T*.05));
  float r2=fbm(p+2.1*vec2(q,q)+vec2(5.2-T*.04,1.3));
  vec2 wuv=uv+(vec2(q,r2)-.5)*.26*WARP;uv=mix(uv,wuv,WARP);}
 if(EXTRUDE>.001){float e=.008;
  float h=lum(source(uv));
  vec2 grad=vec2(lum(source(uv+vec2(e,0.)))-lum(source(uv-vec2(e,0.))),
                 lum(source(uv+vec2(0.,e)))-lum(source(uv-vec2(0.,e))))/(2.*e);
  vec2 wuv=uv-grad*.012*EXTRUDE+(P-.5)*h*.09*EXTRUDE;
  uv=mix(uv,wuv,EXTRUDE);
  shade*=1.+EXTRUDE*clamp(dot(grad,normalize(vec2(-.6,.8)))*.10,-.55,.85);}
 if(SWIRL>.001){vec2 p=(uv-.5)*asp;float r=length(p);
  uv=mix(uv,rot(SWIRL*3.1*exp(-r*2.2))*p/asp+.5,SWIRL);}
 if(BULGE>.001){vec2 p=(uv-.5)*asp;float r2=dot(p,p);
  uv=mix(uv,p*(1.-BULGE*.68*exp(-r2*3.))/asp+.5,BULGE);}
 if(PIXEL>.001){float cells=mix(220.,20.,PIXEL);
  uv=mix(uv,(floor(uv*cells)+.5)/cells,PIXEL);}
 if(POLAR>.001){vec2 p=(uv-.5)*asp;float r=max(length(p),1e-4);float a=atan(p.y,p.x);
  float tx=a/6.2831+.5;tx=1.-abs(1.-2.*fract(tx));
  vec2 tuv=vec2(tx,fract(-log(r)*.32+T*.045));uv=mix(uv,tuv,POLAR*.95);}
 if(CLOCK>.001){vec2 p=(uv-.5)*asp;float r=length(p);float ring=floor(r*7.);
  float dir=mod(ring,2.)*2.-1.;float ang=dir*(T*.12+ring*.1)*CLOCK;
  vec2 q=rot(ang)*p;uv=mix(uv,q/asp+.5,CLOCK);
  float bd=abs(fract(r*7.)-.5);shade*=mix(1.,.5+.5*smoothstep(.5,.32,bd),CLOCK);
  add+=ramp(.9)*smoothstep(.46,.5,bd)*CLOCK*.5;}
 if(VORO>.001){vec2 g=uv*vec2(7.*asp.x,7.);vec2 ip=floor(g),fp=fract(g);
  float f1=8.,f2=8.;vec2 id=vec2(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 gg=vec2(float(i),float(j));
   vec2 o2=vec2(hash21(ip+gg),hash21(ip+gg+19.));o2=.5+.42*sin(T*.6+6.2831*o2);
   float d=length(gg+o2-fp);if(d<f1){f2=f1;f1=d;id=ip+gg;}else if(d<f2)f2=d;}
  vec2 drift=(vec2(hash21(id),hash21(id+7.))-.5)*.085*(0.6+0.4*sin(T*.8+hash21(id)*6.28));
  uv=mix(uv,uv+drift,VORO);
  float crack=1.-smoothstep(0.,.09,f2-f1);add+=ramp(.92)*crack*VORO*1.0;}
 if(LOUVRE>.001){float slats=14.;float ph=fract(uv.y*slats);
  float tilt=tan(sin(T*.7)*.65)*LOUVRE;
  vec2 wuv=uv;wuv.y+=(ph-.5)*tilt/slats*2.6;uv=mix(uv,wuv,LOUVRE);
  shade*=mix(1.,.38+.62*pow(sin(ph*3.1416),1.5),LOUVRE);}
 if(ISO>.001){mat2 isoM=mat2(.866,.5,-.866,.5);vec2 q=isoM*(uv*vec2(10.*asp.x,10.));
  vec2 cell=floor(q);vec2 ctr=inverse(isoM)*(cell+.5)/vec2(10.*asp.x,10.);
  float h=lum(source(ctr));
  vec2 wuv=uv+vec2(0.,-h*.07*ISO);uv=mix(uv,wuv,ISO);
  vec2 e=abs(fract(q)-.5);float bev=smoothstep(.5,.36,max(e.x,e.y));
  shade*=mix(1.,.42+.58*bev*(0.6+0.8*h),ISO);}
 if(SLIT>.001){float dx=uv.x-P.x;
  vec2 wuv=uv;wuv.x=P.x+dx*(1.-SLIT*.82*exp(-abs(dx)*7.));
  wuv.x+=(uv.y-.5)*SLIT*.26*sin(T*.4);uv=mix(uv,wuv,SLIT);}
 if(RIPPLE>.001){vec2 wuv=uv+vec2(sin(uv.y*42.+T*2.1),cos(uv.x*36.-T*1.7))*.013*RIPPLE;
  vec2 d=(uv-P)*asp;float dist=length(d);
  wuv+=normalize(d+1e-5)*sin(dist*55.-T*6.)*exp(-dist*3.5)*.02*RIPPLE*(0.5+PRESS);
  uv=mix(uv,wuv,RIPPLE);}
 if(SORT>.001){float th=.32+.16*sin(T*.3);float colN=hash(floor(uv.x*220.));
  float reach=SORT*.62*(.35+.65*colN);
  float lAbove=lum(source(uv+vec2(0.,reach*.7)));
  float melt=smoothstep(th,1.,lAbove);
  vec2 wuv=uv;wuv.y+=reach*melt;uv=mix(uv,wuv,SORT);}
 if(THERMAL>.001){float l0=lum(source(uv));
  float drip=noise(vec2(uv.x*90.,uv.y*2.5-T*.25));
  vec2 wuv=uv;wuv.y+=THERMAL*.38*smoothstep(.4,.95,l0)*drip;uv=mix(uv,wuv,THERMAL);}
 if(CURL>.001){float e=.012;vec2 sp=uv*3.2+vec2(0.,-T*.05);
  float psiC=fbm(sp);
  float dpsiDx=(fbm(sp+vec2(e,0.))-psiC)/e;float dpsiDy=(fbm(sp+vec2(0.,e))-psiC)/e;
  vec2 vel=vec2(dpsiDy,-dpsiDx);
  vec2 d=(uv-P)*asp;float stir=exp(-dot(d,d)*7.)*(0.4+PRESS);
  vec2 wuv=uv+vel*.045*CURL+PV*stir*.07*CURL;uv=mix(uv,wuv,CURL);}
 if(MAG>.001){vec2 d=(uv-P)*asp;float r2=dot(d,d);
  uv=mix(uv,P+(uv-P)/(1.+MAG*2.6*exp(-r2*6.)),MAG);}
 if(GLITCH>.001){float row=floor(uv.y*36.);float gstep=floor(T*7.);
  uv.x+=(hash(row*17.3+gstep)-.5)*.24*GLITCH*step(.68,hash(row+gstep*3.1));}
 // ---- 2. sampling optics: fluted glass Snell + Cauchy ----
 float phase=uv.x*26.*6.2831;float slope=cos(phase);
 float refrAmt=(FLUTE*.7+REFR)*.034;
 vec3 col;
 col.r=source(uv+vec2(slope*refrAmt*1.08,0.)).r;
 col.g=source(uv+vec2(slope*refrAmt,0.)).g;
 col.b=source(uv+vec2(slope*refrAmt*.92,0.)).b;
 col=mix(source(uv),col,clamp(FLUTE*1.6+REFR,0.,1.));
 col+=vec3(1.)*pow(abs(sin(phase)),18.)*FLUTE*.3;
 if(CHROMA>.001){vec2 ca=(uv-.5)*CHROMA*.075;
  col.r=mix(col.r,source(uv+ca).r,CHROMA);col.b=mix(col.b,source(uv-ca).b,CHROMA);}
 if(LENS>.001){vec2 d=(uv-LENP)*asp;float dist=length(d);
  float rr=dist/max(LENR,.05);
  if(rr<1.){float nz=sqrt(max(0.,1.-rr*rr)); // sphere normal z
   vec3 nrm=normalize(vec3(d/max(LENR,.05),nz));
   float fres=pow(1.-nz,3.); // Fresnel rim
   float ior=1.52;
   vec2 refrOff=-nrm.xy*(1.-1./ior)*.16; // Snell bend toward axis
   vec3 lensCol;
   lensCol.r=source(uv+refrOff*1.06).r; // Cauchy dispersion: n(lambda)=A+B/lambda^2
   lensCol.g=source(uv+refrOff).g;
   lensCol.b=source(uv+refrOff*.94).b;
   vec2 magUv=LENP+(uv-LENP)*(.62+.38*rr); // magnify centre
   lensCol=mix(lensCol,source(magUv+refrOff),.55);
   lensCol+=vec3(.85,.93,1.)*fres*.42; // glass rim light
   lensCol+=ramp(.85)*pow(fres,2.)*.5;
   float edge=smoothstep(1.,.93,rr);
   col=mix(col,lensCol,LENS*edge);}
  col+=ramp(.9)*exp(-pow((dist-LENR)*26.,2.))*LENS*.5;} // lens rim ring
 if(BLUR>.001){vec3 blur=vec3(0.);for(int i=0;i<8;i++){float a=float(i)/8.*6.2831;blur+=source(uv+vec2(cos(a),sin(a))*.016);}
  col=mix(col,blur/8.,BLUR*.62)+blur/8.*BLUR*.18*(1.+BASS);}
 col*=shade;col+=add;
 if(RDON>.5 && RDMIX>.001){
  vec2 rd=texture(RDTEX, coverUv(uv)).rg;
  float field=rd.g+(1.0-rd.r)*0.35;
  vec3 coral=mix(groundLinear(), srgbToLinear(vec3(1.0,0.35,0.46)), clamp(field*1.25,0.,1.));
  float gate=smoothstep(0.04,0.45,lum(col));
  col=mix(col, mix(col, coral, 0.55), RDMIX*gate);
 }
 if(AMBER>.001){
  vec2 artUv=coverUv(uv);
  if(artUv.x>=0.&&artUv.x<=1.&&artUv.y>=0.&&artUv.y<=1.){
  float e=0.004;
  float h=lum(source(uv));
  vec2 g=vec2(lum(source(uv+vec2(e,0.)))-lum(source(uv-vec2(e,0.))),
              lum(source(uv+vec2(0.,e)))-lum(source(uv-vec2(0.,e))))/(2.*e);
  vec3 n=normalize(vec3(-g*1.8, 1.0));
  vec3 v=normalize(vec3((P-uv)*asp, 1.2));
  float ndv=clamp(dot(n,v),0.,1.);
  float fres=pow(1.0-ndv, 5.0);
  float thick=AMBTHICK*(0.25+1.1*h);
  vec3 thinT=srgbToLinear(vec3(0.780,0.447,0.306));
  vec3 thickT=srgbToLinear(vec3(0.659,0.200,0.098));
  vec3 absorb=mix(thinT, thickT, smoothstep(0.15,0.95,thick));
  vec3 transmitted=col*exp(-absorb*thick*2.4);
  transmitted=mix(transmitted, mix(thickT, thinT, smoothstep(0.2,0.8,lum(col))) * (0.55+0.9*lum(col)), 0.78);
  vec2 refr=n.xy*(1.0-1.0/1.5)*0.08;
  vec3 disp;
  disp.r=source(uv+refr*1.06).r;
  disp.g=source(uv+refr).g;
  disp.b=source(uv+refr*0.94).b;
  transmitted=mix(transmitted, disp*exp(-absorb*thick), 0.45);
  transmitted+=mix(thinT, thickT, 0.35)*fres*0.28;
  transmitted+=vec3(0.85,0.45,0.22)*pow(fres,2.0)*0.10;
  col=mix(col, transmitted, AMBER);
  }
 }
 float lum0=lum(col);
 // ---- 3. light & film ----
 if(ZOOM>.001){vec3 zb=vec3(0.);vec2 dir=uv-.5;
  for(int i=1;i<=8;i++){float s=1.-float(i)*.022*ZOOM;zb+=source(.5+dir*s);}
  col=mix(col,zb/8.*1.02,ZOOM*.82);}
 if(BLOOM>.001){vec3 bl=vec3(0.);
  for(int i=0;i<8;i++){float a=float(i)/8.*6.2831;
   vec3 s=source(uv+vec2(cos(a),sin(a))*.024);bl+=max(s-0.72,0.);}
  vec3 s0=max(col-0.72,0.);bl=(bl/8.+s0)*.5;
  col+=bl*BLOOM*1.35*(1.+BEAT*.5);}
 if(FILM>.001){float r=length((uv-.5)*asp);
  float thick=lum0*1.7+r*1.35+T*.05+PRESS*STIR*.25;
  vec3 irid=.5+.5*cos(6.2831*(thick+vec3(0.,.33,.67)));
  float mid=smoothstep(0.04,0.28,lum0)*(1.0-smoothstep(0.72,1.0,lum0));
  vec3 filmed=col*(0.82+irid*0.28)+irid*mid*0.16;
  col=mix(col,filmed,FILM);}
 if(THERMAL>.001){float heat=smoothstep(.5,1.,lum0);
  col=mix(col,col+vec3(1.,.38,.08)*heat*1.7,THERMAL*.9);}
 if(CAUSTIC>.001){float ca=causticPat(uv*asp*1.5+vec2(0.,T*.02),T*.5);
  col+=mix(PD,vec3(1.),.4)*ca*CAUSTIC*0.55*(0.4+0.6*lum0);}
 if(ANAM>.001){vec3 streak=vec3(0.);float wsum=0.;
  for(int i=-6;i<=6;i++){if(i==0)continue;float fi=float(i)*1.7;
   float w=1./(1.+abs(fi)*.5);vec3 s=source(uv+vec2(fi*.016,0.));
   streak+=max(s-.3,0.)*w;wsum+=w;}
  streak/=wsum;col+=streak*(PD*1.1+vec3(.1,.15,.35))*ANAM*1.6;}
 if(EMBOSS>.001){vec2 tx=2.2/R;
  float e=lum(source(uv+tx))-lum(source(uv-tx));
  vec3 relief=col*(1.+e*3.4)+vec3(e)*.55+ramp(.85)*max(e,0.)*.5;
  col=mix(col,relief,EMBOSS);}
 if(SOBEL>.001){vec2 tx=1.5/R;
  float tl=lum(source(uv+vec2(-tx.x,tx.y))),tc=lum(source(uv+vec2(0.,tx.y))),tr=lum(source(uv+vec2(tx.x,tx.y)));
  float ml=lum(source(uv+vec2(-tx.x,0.))),mr=lum(source(uv+vec2(tx.x,0.)));
  float bl2=lum(source(uv+vec2(-tx.x,-tx.y))),bc=lum(source(uv+vec2(0.,-tx.y))),br=lum(source(uv+vec2(tx.x,-tx.y)));
  float gx=(tr+2.*mr+br)-(tl+2.*ml+bl2);float gy=(tl+2.*tc+tr)-(bl2+2.*bc+br);
  float mag=clamp(length(vec2(gx,gy))*2.6,0.,1.);
  col=mix(col,ramp(.55+mag*.45)*mag*1.9,SOBEL);}
 // ---- 4. print & feedback ----
 if(HALF>.001){vec2 g=uv*R/9.;vec2 f=fract(g)-.5;
  float dotr=sqrt(clamp(lum0,0.,1.))*.5;float m=smoothstep(dotr,dotr-.12,length(f));
  col=mix(col,mix(PA,ramp(.92)*1.1,m),HALF);}
 if(DOT>.001){vec2 g=uv*R/13.;vec2 f=fract(g)-.5;vec2 cell=floor(g);
  vec3 cc=source((cell+.5)*13./R);float cl=lum(cc);
  float m=smoothstep(.48,.34,length(f))*step(.06,cl);
  col=mix(col,cc*1.7*m,DOT);}
 if(WIRE>.001){vec2 g=abs(fract(uv*vec2(14.,18.))-.5);
  float line=smoothstep(.47,.5,max(g.x,g.y));
  float diag=smoothstep(.46,.5,abs(fract((uv.x+uv.y)*10.)-.5));
  col+=ramp(.8)*max(line,diag)*WIRE*1.15;}
 if(BAYER>.001){ivec2 ip=ivec2(mod(gl_FragCoord.xy,4.));
  int idx=ip.x+ip.y*4;float b=0.;
  if(idx==0)b=0.;else if(idx==1)b=8.;else if(idx==2)b=2.;else if(idx==3)b=10.;
  else if(idx==4)b=12.;else if(idx==5)b=4.;else if(idx==6)b=14.;else if(idx==7)b=6.;
  else if(idx==8)b=3.;else if(idx==9)b=11.;else if(idx==10)b=1.;else if(idx==11)b=9.;
  else if(idx==12)b=15.;else if(idx==13)b=7.;else if(idx==14)b=13.;else b=5.;
  float th=(b+.5)/16.;float q=step(th,lum0);
  vec3 duo=mix(PA,PD*1.15,q);
  duo=mix(duo,PC,smoothstep(.35,.65,lum0)*q*.7);
  col=mix(col,duo,BAYER);}
 if(INK>.001){float e=.006;float gx=lum(source(uv+vec2(e,0.)))-lum(source(uv-vec2(e,0.)));
  float gy=lum(source(uv+vec2(0.,e)))-lum(source(uv-vec2(0.,e)));
  float edge=clamp(length(vec2(gx,gy))*7.,0.,1.);
  vec3 inkCol=mix(PA,ramp(.85),smoothstep(.15,.75,lum0));
  col=mix(col,inkCol*(1.-edge*.85),INK*.92);}
 if(CLARITY>.001){vec2 tx=2./R;vec3 blur4=(source(uv+vec2(tx.x,0.))+source(uv-vec2(tx.x,0.))
   +source(uv+vec2(0.,tx.y))+source(uv-vec2(0.,tx.y)))*.25;
  col+=(col-blur4)*CLARITY*2.3;}
 if(TILT>.001){float band=smoothstep(.06,.42,abs(vUv.y-P.y));
  vec3 tb=vec3(0.);for(int i=0;i<8;i++){float a=float(i)/8.*6.2831;
   tb+=source(uv+vec2(cos(a),sin(a))*.026*TILT);}tb/=8.;
  col=mix(col,tb,TILT*band*.95);}
 if(POSTER>.001){float lv=mix(24.,3.5,POSTER);
  col=mix(col,floor(col*lv+.5)/lv,POSTER);}
 if(GRADMAP>.001){col=mix(col,ramp(clamp(lum(col),0.,1.))*1.2,GRADMAP);}
 if(FEED>.001){vec2 fp=(vUv-.5)*asp;fp=rot(.024)*fp*.975;vec2 fuv=fp/asp+.5;
  vec2 ca=(vUv-.5)*.03*FEED;
  vec3 prev;prev.r=texture(PREV,fuv+ca).r;prev.g=texture(PREV,fuv).g;prev.b=texture(PREV,fuv-ca).b;
  float pl=lum(prev);
  float agc=1.0/(1.0+max(pl-0.55,0.0)*3.0);
  prev*=agc*0.62;
  col=mix(col, col*0.92+prev*0.28, FEED);}
 if(FLUID>.001){float e=.012;vec2 sp=uv*3.2+vec2(0.,-T*.04);
  float psiC=fbm(sp);
  float dpsiDx=(fbm(sp+vec2(e,0.))-psiC)/e;float dpsiDy=(fbm(sp+vec2(0.,e))-psiC)/e;
  vec2 vel=vec2(dpsiDy,-dpsiDx); // divergence-free curl advection field
  vec2 d=(uv-P)*asp;float stir=exp(-dot(d,d)*6.)*(0.35+PRESS);
  vec2 advUv=uv-vel*.016-FLUID*PV*stir*.03; // semi-Lagrangian backtrace
  vec3 dye=texture(PREV,advUv).rgb*.94; // dye memory decay
  vec3 seed=source(uv); // seeded by her mandala colours
  dye=mix(dye,seed,smoothstep(.3,.9,lum(seed))*.5);
  dye+=ramp(.8)*stir*FLUID*.35; // touch injects dye
  col=mix(col, mix(col, dye, 0.72), FLUID);}
 if(BRAID>.001){vec2 p=(uv-.5)*asp;float r=length(p);float a=atan(p.y,p.x);
  vec3 braidCol=vec3(0.);
  for(int i=0;i<3;i++){float fi=float(i);
   float strandR=.205+.05*sin(a*3.+fi*2.0944+T*1.15); // torus-knot strand radius
   float dd=r-strandR;
   float glow=exp(-dd*dd*900.);
   float over=.55+.45*cos(a*3.+fi*2.0944+T*1.15); // over/under crossing shading
   braidCol+=ramp(.35+fi*.28)*glow*over*.95;
   braidCol+=vec3(1.)*exp(-dd*dd*5200.)*.45;} // hot core
  float cross=pow(abs(sin(a*3.+T*1.15)),24.); // crossing sparkle
  braidCol+=ramp(.92)*cross*exp(-pow((r-.205)*9.,2.))*1.2;
  col=mix(col,col*.5+braidCol,BRAID);}
 // ---- 5. grade (linear; tonemap happens once in hdr-tonemap) ----
 if(HUECYC>.001){col=mix(col,hueRot(col,HUECYC*(3.1416+T*.3)),HUECYC);}
 if(SATCON>.001){float l0=lum(col);
  vec3 sc=mix(vec3(l0),col,1.25);sc=(sc-.5)*1.12+.5;
  col=mix(col,sc,SATCON);}
 float l=lum(col);
 float vib=VIBRANCE*(1.-clamp(max(col.r,max(col.g,col.b))-min(col.r,min(col.g,col.b)),0.,1.));
 col=mix(vec3(l),col,1.0+vib*0.55);
 col*=mix(vec3(1.06,.99,.92),vec3(.92,.98,1.08),TEMP);
 if(GRAIN>.001){float g=hash21(gl_FragCoord.xy+fract(T)*371.);
  col+=(g-.5)*GRAIN*.08*(1.2-l);}
 if(VIGNETTE>.001){float d=length(vUv-.5);
  col*=1.-VIGNETTE*smoothstep(.3,.78,d)*.55;}
 // mild highlight shoulder in linear, not a display tonemap
 float glum=lum(col);
 col*=1.0/(1.0+max(glum-0.08,0.0)*4.8);
 col=mix(vec3(lum(col)), col, 0.57);
 o=vec4(max(col,0.0),1.);}`;
