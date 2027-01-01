// Original Chrysalis scenes — Jennipher Laura / MelodicBloom. Mode via window.__sceneMode
(function(){
const mode=window.__sceneMode||0;
const c=document.getElementById('gl'),gl=c.getContext('webgl2');
const vs=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const fs=`#version 300 es
precision highp float;out vec4 o;uniform vec2 R,P;uniform float T,SPEED,HUE,TWIST,GLOW,SYM,BASS,MID,TREB;uniform int MODE;
vec3 pal(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}
vec3 mandala(vec2 p,float t){float r=length(p),a=atan(p.y,p.x);
 float pet=.5+.5*cos(a*12.+sin(r*7.-t*.35)*1.4);
 float ring=.5+.5*cos(r*34.-t*.7+pet*3.);
 vec3 col=mix(vec3(.05,.02,.12),vec3(.02,.45,.48),smoothstep(1.2,.1,r));
 col=mix(col,vec3(.9,.25,.62),smoothstep(.75,.98,pet)*smoothstep(.4,.9,ring)*.75);
 col=mix(col,vec3(.95,.62,.18),pow(ring,6.)*.55*smoothstep(1.,.2,r));return col;}
float hexd(vec2 p,float r){p=abs(p);return max(dot(p,vec2(.866,.5)),p.y)-r;}
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return v;}
void main(){vec2 uv=(gl_FragCoord.xy*2.-R)/min(R.x,R.y);uv+=P*.3;
 float t=T;vec3 col=vec3(.02,.01,.05);
 if(MODE==0){ // Petal Portals: forward flight through alternating hex/circle petal gates
   float z=t*SPEED*.55;
   for(int i=9;i>=0;i--){float fi=float(i);
     float d=fract(fi/10.+z*.12);float scale=mix(.12,2.6,pow(d,1.6));
     float rot=fi*1.1+t*.12*TWIST*4.;mat2 m=mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
     vec2 q=m*uv/scale;
     float shape=(mod(fi,2.)<.5)?abs(hexd(q,.72)):abs(length(q)-.72);
     float petal=.5+.5*cos(atan(q.y,q.x)*SYM+fi);
     float ring=exp(-shape*(26.-d*14.))*(.55+.45*petal);
     col+=pal(fi*.13+t*.07*HUE)*ring*(1.-d)*1.5*GLOW;}
   col+=mandala(uv*2.2,t)*exp(-length(uv)*2.4)*(.8+BASS);
 } else if(MODE==1){ // Ribbon Reef: flowing neon kelp ribbons over mandala sand
   col+=mandala(uv*1.5+vec2(0.,.45),t)*.5*smoothstep(.9,-.4,uv.y);
   for(int i=0;i<14;i++){float fi=float(i);
     float x=-1.25+fi*.19+sin(t*.5*SPEED+fi*1.7)*.07;
     float sway=sin(uv.y*3.2-t*SPEED*(1.+fi*.05)+fi*2.1)*(.09+.05*sin(fi*7.))*(1.+MID);
     float d=abs(uv.x-x-sway*(uv.y+1.1)*.55);
     float taper=smoothstep(1.15,.55,uv.y)*smoothstep(-1.15,-.75,uv.y);
     col+=pal(fi*.09+t*.05*HUE)*exp(-d*30.)*taper*1.15*GLOW;
     col+=pal(fi*.09+.5)*exp(-d*9.)*taper*.18;}
   for(int i=0;i<40;i++){float fi=float(i);
     vec2 sp=vec2(sin(fi*37.7)*1.25,mod(fi*.37+t*.07*SPEED*(.6+fract(fi*.61)),2.4)-1.2);
     col+=pal(fi*.21+t*.1*HUE)*exp(-length(uv-sp)*55.)*(.6+TREB);}
 } else if(MODE==3){ // Ferrofluid Bloom: black magnetic spikes + ink + bubbles, drag = magnet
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
   // bubble cells: jittered grid, glossy rims, tiny holes
   vec2 bp=q*7.;vec2 cell=floor(bp);float bd=8.;float bId=0.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));
     vec2 o=vec2(hash21(cell+g),hash21(cell+g+19.7));
     o=.5+.38*sin(flow*2.+6.2831*o);
     float d=length(g+o-fract(bp));if(d<bd){bd=d;bId=hash21(cell+g+7.3);}}
   float bubbleRim=smoothstep(.34,.30,bd)*smoothstep(.22,.30,bd);
   float bubbleHole=smoothstep(.13,.05,bd);
   inkCol+=vec3(1.,.95,.8)*bubbleRim*(.16+.3*bId)*GLOW;
   inkCol=mix(inkCol,orange*1.15,bubbleHole*.55);
   // ferrofluid: spiked black field pulled toward the magnet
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
 } else { uv.y-=.28; // Mandala Planet: orbiting planet, rings, petal moons
   float r=length(uv),a=atan(uv.y,uv.x);
   float sh=fract(sin(dot(floor(gl_FragCoord.xy/4.),vec2(127.1,311.7)))*43758.5);vec3 stars=pal(a*.5+t*.03*HUE)*smoothstep(.997,1.,sh)*1.6;
   col+=stars;
   float seg=6.2831/SYM;float fa=abs(mod(a+t*.05*SPEED,seg)-seg*.5);
   col+=pal(r*.6+t*.06*HUE)*exp(-abs(r-.92)*16.)*(.35+.65*cos(fa*SYM)*.5+.5)*GLOW; // petal ring
   col+=pal(.75+t*.04*HUE)*exp(-abs(r-1.12)*30.)*.7*GLOW;
   vec2 puv=uv/.62;
   if(length(puv)<1.){float zz=sqrt(1.-dot(puv,puv));vec3 n=vec3(puv,zz);
     vec2 sp=vec2(atan(n.x,n.z)*.9+t*.14*SPEED,n.y*1.3);
     col=mix(col,mandala(sp*1.15,t)*1.25,.92);
     float fres=pow(1.-zz,3.);col+=pal(.85+t*.05*HUE)*fres*1.2*GLOW;
     col+=vec3(1.)*pow(max(dot(n,normalize(vec3(-.5,.7,.6))),0.),42.)*.9;}
   for(int i=0;i<6;i++){float fi=float(i);
     float ang=t*SPEED*(.25+fi*.045)+fi*1.047;vec2 mp=vec2(cos(ang)*1.02,sin(ang)*.52);
     float md=length(uv-mp);col+=pal(fi*.17+t*.08*HUE)*exp(-md*38.)*1.3*GLOW;
     col+=mandala((uv-mp)*9.,t)*exp(-md*16.)*.8;}
 }
 col*=GLOW*(1.+BASS*.5);
 o=vec4(pow(max(col,vec3(0.)),vec3(.9)),1.);}`;
function sh(ty,s){const x=gl.createShader(ty);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(pr,n);
function resize(){const d=Math.min(devicePixelRatio||1,2);c.width=innerWidth*d;c.height=innerHeight*d;gl.viewport(0,0,c.width,c.height)}addEventListener('resize',resize);resize();
let pull={x:0,y:0},drag=false;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
c.addEventListener('pointerdown',e=>{drag=true;c.setPointerCapture(e.pointerId)});
c.addEventListener('pointermove',e=>{if(drag)pull={x:(e.clientX/innerWidth-.5),y:-(e.clientY/innerHeight-.5)}});
addEventListener('pointerup',()=>drag=false);
let acc=0,last=performance.now();
(function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;
 const L=window.__lab||{effSpeed:1,effHue:1,effTwist:.35,effGlow:1,symmetry:12,bass:0,mid:0,treble:0};
 if(!reduced)acc+=dt; else acc=4;
 gl.uniform2f(U('R'),c.width,c.height);gl.uniform2f(U('P'),pull.x,pull.y);
 gl.uniform1f(U('T'),acc);gl.uniform1f(U('SPEED'),L.effSpeed);gl.uniform1f(U('HUE'),L.effHue);
 gl.uniform1f(U('TWIST'),L.effTwist);gl.uniform1f(U('GLOW'),L.effGlow);gl.uniform1f(U('SYM'),L.symmetry);
 gl.uniform1f(U('BASS'),L.bass);gl.uniform1f(U('MID'),L.mid);gl.uniform1f(U('TREB'),L.treble);
 gl.uniform1i(U('MODE'),mode);
 gl.drawArrays(gl.TRIANGLES,0,3);window.__state={t:acc,mode}})(performance.now());
})();
