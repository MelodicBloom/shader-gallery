const S=640, H=1.4, half=.92, n=16;
const coord = i => -half + (2*half/n)*i;
const vertices = [], ids=[];
const idx=(x,y)=>y*(n+1)+x;
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
 const x=coord(i),y=coord(j);vertices.push([x,y,.24*(1-.55*(x*x+y*y))]);
}
for(let j=0;j<n;j++)for(let i=0;i<n;i++)ids.push(
 [idx(i,j),idx(i+1,j),idx(i,j+1)],
 [idx(i+1,j+1),idx(i,j+1),idx(i+1,j)]);
const lines=[[-.68,-.45,.71,.44],[-.68,-.21,.68,.64],[-.65,-.64,.68,.19]];
const locations=[[0,.2],[0,.66],[1,.36],[2,.28],[2,.75]];
const fixture=locations.map(([line,t],marker)=>{
 const [x0,y0,x1,y1]=lines[line],x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
 const px=(x+half)/(2*half/n),py=(y+half)/(2*half/n), i=Math.floor(px),j=Math.floor(py),u=px-i,v=py-j;
 const triangle=2*(j*n+i)+Number(u+v>1), weights=u+v<=1?[1-u-v,u,v]:[u+v-1,1-u,1-v];
 if(weights.some(w=>w<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-6)throw Error('Invalid fixture weights');
 const z=ids[triangle].reduce((acc,k,m)=>acc+vertices[k][2]*weights[m],0);
 return {marker,triangle,weights,x,y,z};
});
const surface=Object.assign(document.createElement('canvas'),{width:S,height:S});
const gl=surface.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
const $=id=>document.getElementById(id);
const canvases=['a','b'].map(id=>$(id).getContext('2d'));
function fallback(reason){
 $('pair').hidden=true;$('fallback').hidden=false;$('yaw').disabled=$('reset').disabled=true;
 for(const b of document.querySelectorAll('[data-mode]'))b.disabled=true;
 $('status').textContent=reason+' Showing the paired stills.';
}
if(!gl) fallback('WebGL2 is unavailable.');
else {
const vert=`#version 300 es
layout(location=0) in vec3 position;
uniform float yaw;
uniform float span;
out vec2 uv;
out vec3 body;
void main(){float c=cos(yaw),s=sin(yaw);uv=position.xy;body=position;
gl_Position=vec4((c*position.x+s*position.z)/span,position.y/span,(s*position.x-c*position.z)/4.,1.);}`;
const frag=`#version 300 es
precision highp float;
uniform int mode;
uniform int idPass;
uniform float shift;
uniform vec4 lines[3];
uniform vec2 anchor[5];
in vec2 uv;
in vec3 body;
out vec4 color;
float ink(vec2 p,vec4 line){
 vec2 v=line.zw-line.xy;
 float t=clamp(dot(p-line.xy,v)/dot(v,v),0.,1.),w=mix(.018,.053,sin(3.14159*t));
 return (1.-smoothstep(w*.58,w,length(p-(line.xy+v*t))))*smoothstep(0.,.13,t)*(1.-smoothstep(.91,1.,t));
}
void main(){
 vec2 screen=((gl_FragCoord.xy/640.)*2.-1.)*1.4;
 vec2 p=mode==0?screen:uv;
 float corners=length(max(abs(uv)-vec2(.8),0.))-.12;
 if(corners>0.)discard;
 if(idPass==1){
   color=vec4(0.,0.,0.,1.);
   for(int j=0;j<5;j++)if(length(p-anchor[j]-vec2(shift,0.))<.013)color=vec4(float((j+1)*32)/255.,0.,0.,1.);
   return;
 }
 float stroke=0.;
 for(int j=0;j<3;j++)stroke=max(stroke,ink(p,lines[j]));
 if(idPass==2){color=vec4(stroke>=.5?1.:0.,0.,0.,1.);return;}
 vec3 normal=normalize(vec3(.45*body.xy,1.));
 float glaze=pow(max(dot(normal,normalize(vec3(-.2,.16,1.))),0.),27.);
 float grain=sin(uv.x*511.)*sin(uv.y*489.)*.008;
 vec3 ceramic=vec3(.065,.14,.12)+vec3(.07,.11,.09)*glaze+grain;
 vec3 ochre=vec3(.93,.63,.31)*(.82+.18*glaze);
 color=vec4(mix(ceramic,ochre,stroke),1.);
}`;
function shader(kind,src){const o=gl.createShader(kind);gl.shaderSource(o,src);gl.compileShader(o);
if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o;}
const prog=gl.createProgram(), vs=shader(gl.VERTEX_SHADER,vert), fs=shader(gl.FRAGMENT_SHADER,frag);
gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const vb=gl.createBuffer(),ib=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices.flat()),gl.STATIC_DRAW);
gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ids.flat()),gl.STATIC_DRAW);
const uniforms=Object.fromEntries(['yaw','span','mode','idPass','shift','lines[0]','anchor[0]'].map(name=>[name,gl.getUniformLocation(prog,name)]));
gl.uniform1f(uniforms.span,H);gl.uniform4fv(uniforms['lines[0]'],lines.flat());gl.uniform2fv(uniforms['anchor[0]'],fixture.flatMap(({x,y})=>[x,y]));
gl.enable(gl.DEPTH_TEST);gl.disable(gl.DITHER);gl.viewport(0,0,S,S);
function render(angle,mode,idPass=0,shift=0){
 gl.clearColor(idPass?0:.105,idPass?0:.120,idPass?0:.105,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform1f(uniforms.yaw,angle*Math.PI/180);gl.uniform1i(uniforms.mode,mode);gl.uniform1i(uniforms.idPass,idPass);gl.uniform1f(uniforms.shift,shift);
 gl.drawElements(gl.TRIANGLES,ids.length*3,gl.UNSIGNED_SHORT,0);
}
function scrub(){
 if(document.hidden)return;
 const yaw=Number($('yaw').value);$('out').value=yaw+'°';
 for(let i=0;i<2;i++){render(yaw,i);canvases[i].drawImage(surface,0,0);}
}
$('yaw').addEventListener('input',scrub);
$('reset').addEventListener('click',()=>{$('yaw').value=0;scrub();});
for(const b of document.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>{
 for(const part of document.querySelectorAll('[data-mode]'))part.setAttribute('aria-pressed',String(part===b));
 for(const id of ['a','b'])$('fig-'+id).classList.toggle('active',b.dataset.mode===id);
});
surface.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('The rendering context was lost.');});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('pair').hidden)scrub();});
const tween=(a,b,t)=>a+(b-a)*(t*t*(3-2*t));
function atFrame(f){return f<=30?tween(0,35,f/30):f<=90?tween(35,-35,(f-30)/60):tween(-35,0,(f-90)/30);}
function project(angle,mark){
 const a=angle*Math.PI/180;
 const worldX=mark.x*Math.cos(a)+mark.z*Math.sin(a);
 return [(worldX/H+1)*S*.5,(1-mark.y/H)*S*.5];
}
function observed(angle,mode,shift){
 render(angle,mode,1,shift);
 const data=new Uint8Array(S*S*4);gl.readPixels(0,0,S,S,gl.RGBA,gl.UNSIGNED_BYTE,data);
 const sum=fixture.map(()=>[0,0,0]);
 for(let i=0;i<data.length;i+=4){const idx=data[i]/32-1;
  if(!Number.isInteger(idx)||idx<0||idx>=5)continue;
  const p=i/4;sum[idx][0]+=(p%S)+.5;sum[idx][1]+=S-Math.floor(p/S)-.5;sum[idx][2]++;
 }
 return sum.map(([x,y,n])=>n?[x/n,y/n]:null);
}
function visibleInk(angle){
 render(angle,0,2);
 const bytes=new Uint8Array(S*S*4);gl.readPixels(0,0,S,S,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
 let pixels=0;for(let i=0;i<bytes.length;i+=4)if(bytes[i]===255)pixels++;return pixels;
}
const error=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):null;
function stats(values){
 const v=values.filter(x=>x!==null).sort((a,b)=>a-b);
 const q=p=>v.length?v[Math.ceil(p*v.length)-1]:null;
 return {count:v.length,median:q(.5),p95:q(.95),max:v.at(-1)??null};
}
const debug=gl.getExtension('WEBGL_debug_renderer_info');
function test(frames=[0,30,60,90,120]){
 const frozenBaseline=visibleInk(0);
 const rows=frames.map(frame=>{
  const angle=atFrame(frame),expected=fixture.map(x=>project(angle,x));
  const a=observed(angle,0,0),b=observed(angle,1,0),negative=observed(angle,1,10*H/S);
  const errs=list=>list.map((p,i)=>error(p,expected[i]));
  const remaining=visibleInk(angle);
  return {frame,angle,frozenInk:{visible:remaining,clipped:Math.max(0,frozenBaseline-remaining),baseline:frozenBaseline,rule:'stroke alpha >= 0.5'},expected,a,b,negative,aError:errs(a),bError:errs(b),negativeError:errs(negative)};
 });
 const start=rows[0],end=rows.at(-1),off=rows.filter(r=>Math.abs(r.angle)>=25);
 const a=stats(off.flatMap(r=>r.aError)),b=stats(rows.flatMap(r=>r.bError)),negative=stats(rows.flatMap(r=>r.negativeError));
 const common=rows.reduce((n,r)=>n+r.a.filter((p,i)=>p&&r.b[i]).length,0);
 const coverage=common/(rows.length*5),coverageMin=Math.min(...rows.map(r=>r.a.filter((p,i)=>p&&r.b[i]).length));
 const agreement=stats(start.a.map((x,i)=>error(x,start.b[i])));
 const aReturn=stats(start.a.map((x,i)=>error(x,end.a[i]))),bReturn=stats(start.b.map((x,i)=>error(x,end.b[i])));
 const perMarker=fixture.map(f=>({marker:f.marker,surface:stats(rows.map(r=>r.bError[f.marker])),screenOffAxis:stats(off.map(r=>r.aError[f.marker]))}));
 const gates={sameStart:agreement.count===5&&agreement.max<=1,screenSensitivity:a.count>=8&&a.median>=12,surface:b.count>0&&b.median<=1&&b.p95<=2&&b.max<=3,negativeFails:negative.count>0&&(negative.median>1||negative.p95>2||negative.max>3),coverage:coverage>=.9&&coverageMin>=4,return:aReturn.count===5&&bReturn.count===5&&aReturn.max<=1&&bReturn.max<=1};
 scrub();
 return {fixture,mesh:{triangles:ids.length,vertices:vertices.length},resolution:[S,S],renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),rows,summary:{a,b,negative,coverage,coverageMin,agreement,aReturn,bReturn,perMarker,gates}};
}
window.opticalQA={test,lose:()=>gl.getExtension('WEBGL_lose_context')?.loseContext(),disable:()=>fallback('Rendering manually disabled for QA.')};
scrub();
}
