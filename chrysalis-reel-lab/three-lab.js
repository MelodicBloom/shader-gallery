// Chrysalis Three Lab core — original code, Jennipher Laura / MelodicBloom.
// Libraries (vendored, see THREE-LAB.md): three r188 MIT, Rapier Apache-2.0,
// GSAP no-charge licence, Tone.js MIT. Math notes inline.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export const PALETTE=[0x7c3aed,0xe879c6,0x22d3ee,0xf59e0b,0x34d399,0xf43f5e,0x818cf8,0xfacc15];
export const lab=()=>window.__lab||{effSpeed:1,effHue:1,effTwist:.35,effGlow:1,symmetry:12,bass:0,mid:0,treble:0,beat:0};
// ACES-ish grade: chromatic aberration grows with r^2 (lens model), vignette,
// hue rotation matrix (Rodrigues about grey axis), saturation. Audio terms
// (bass/beat) and touch terms arrive as separate uniforms.
export const GradeShader={uniforms:{tDiffuse:{value:null},uTime:{value:0},uHue:{value:0},uGlow:{value:1},uBeat:{value:0},uTouch:{value:new THREE.Vector2(.5,.5)},uTouchAmt:{value:0}},
vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`uniform sampler2D tDiffuse;uniform float uTime,uHue,uGlow,uBeat,uTouchAmt;uniform vec2 uTouch;varying vec2 vUv;
vec3 hueRot(vec3 c,float a){float co=cos(a),si=sin(a);mat3 m=mat3(.299+.701*co+.168*si,.587-.587*co+.330*si,.114-.114*co-.5*si,.299-.299*co-.328*si,.587+.413*co+.035*si,.114-.114*co+.292*si,.299-.3*co+1.25*si,.587-.588*co-1.05*si,.114+.886*co-.203*si);return m*c;}
void main(){vec2 d=vUv-.5;float r2=dot(d,d);
 float ca=(.0016+.004*r2)*(1.+uBeat*1.6);
 vec3 col;col.r=texture2D(tDiffuse,vUv+d*ca*2.).r;col.g=texture2D(tDiffuse,vUv).g;col.b=texture2D(tDiffuse,vUv-d*ca*2.).b;
 float td=length(vUv-uTouch);col+=vec3(.9,.45,.85)*exp(-td*td*22.)*uTouchAmt*.35;
 col=hueRot(col,uHue);float lum=dot(col,vec3(.299,.587,.114));col=mix(vec3(lum),col,1.18);
 col*=uGlow*(1.-r2*.85);gl_FragColor=vec4(col,1.);}`};

export function makeStage(canvas,{bloom=.85}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
 const dbg=renderer.getContext().getExtension('WEBGL_debug_renderer_info');
 const gpu=dbg?renderer.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL):'';
 renderer.software=!gpu||/swiftshader|llvmpipe|software/i.test(gpu);
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x07030f,.016);
 const camera=new THREE.PerspectiveCamera(55,1,.1,300);
 const pmrem=new THREE.PMREMGenerator(renderer);
 scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture; // image-based lighting
 const composer=new EffectComposer(renderer);
 composer.addPass(new RenderPass(scene,camera));
 const bloomPass=new UnrealBloomPass(new THREE.Vector2(390,844),bloom,.75,.72);
 composer.addPass(bloomPass);
 const grade=new ShaderPass(GradeShader);composer.addPass(grade);composer.addPass(new OutputPass());
 let dprCap=2,frames=0,slow=0;
 function resize(){const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,dprCap);
  renderer.setPixelRatio(d);renderer.setSize(w,h);composer.setPixelRatio(d);composer.setSize(w,h);
  camera.aspect=w/h;camera.updateProjectionMatrix();}
 addEventListener('resize',resize);resize();
 // adaptive DPR: frame-time EMA, step down under sustained >20ms, recover <11ms
 function adapt(dt){frames++;if(dt>.02)slow++;else if(dt<.011&&slow>0)slow--;
  if(frames>90){if(slow>55&&dprCap>.75){dprCap=Math.max(.75,dprCap*.8);resize();}
   else if(slow<8&&dprCap<2){dprCap=Math.min(2,dprCap*1.18);resize();}frames=0;slow=0;}}
 return {renderer,scene,camera,composer,bloomPass,grade,resize,adapt,get dpr(){return dprCap}};
}
// Painted mandala texture: dihedral symmetry D_n by construction — draw one
// wedge motif, stamp it under rotations 2πk/n and reflection. Canvas painting.
export function mandalaTexture(n=12,size=1024,hueBase=275){
 const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');
 x.fillStyle='#07030f';x.fillRect(0,0,size,size);x.translate(size/2,size/2);
 const R=size*.48;
 for(let ring=0;ring<7;ring++){const rr=R*(.18+ring*.13);
  for(let k=0;k<n;k++){for(const s of[1,-1]){x.save();x.rotate(k*2*Math.PI/n);x.scale(1,s);
   x.strokeStyle=`hsla(${hueBase+ring*38+k*4},92%,${58+ring*4}%,.85)`;x.lineWidth=2.4-ring*.18;
   x.beginPath();x.moveTo(rr*.35,0);x.bezierCurveTo(rr*.7,-rr*.34,rr*1.02,-rr*.12,rr,0);
   x.bezierCurveTo(rr*1.02,rr*.12,rr*.7,rr*.34,rr*.35,0);x.stroke();
   x.fillStyle=`hsla(${hueBase+150+ring*30},95%,68%,.8)`;
   x.beginPath();x.arc(rr,0,3.2-ring*.25,0,7);x.fill();x.restore();}}}
 const g=x.createRadialGradient(0,0,0,0,0,R*.22);g.addColorStop(0,'rgba(255,230,180,.95)');g.addColorStop(1,'rgba(255,180,80,0)');
 x.fillStyle=g;x.beginPath();x.arc(0,0,R*.22,0,7);x.fill();
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
// Spring-mass-damper: m x'' = k(target-x) - c x', semi-implicit Euler substeps.
export class Spring{constructor(k=90,c=15){this.k=k;this.c=c;this.x=new THREE.Vector3();this.v=new THREE.Vector3();}
 step(target,dt){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;
  for(let i=0;i<n;i++){this.v.addScaledVector(target.clone().sub(this.x),this.k*h).addScaledVector(this.v,-this.c*h);this.x.addScaledVector(this.v,h);}
  return this.x;}}
// Sound-mapped tones: pentatonic scale, pitch from object size/index (log freq),
// Tone.js synth + reverb/delay; created only after a user gesture.
let synth=null,verb=null;
export async function ensureAudio(){if(synth||!window.Tone)return !!synth;
 try{await Tone.start();verb=new Tone.Reverb({decay:3.2,wet:.32}).toDestination();
  const delay=new Tone.FeedbackDelay('8n.',.28);delay.wet.value=.16;delay.connect(verb);
  synth=new Tone.PolySynth(Tone.Synth,{oscillator:{type:'triangle8'},envelope:{attack:.004,decay:.34,sustain:.08,release:1.1}});
  synth.volume.value=-13;synth.connect(delay);synth.connect(verb);return true;}catch(e){return false;}}
const SCALE=[0,2,4,7,9,12,14,16,19,21,24];
export function tone(step=0,vel=.7,dur='8n'){if(!synth)return;
 const s=SCALE[((step%SCALE.length)+SCALE.length)%SCALE.length]+12*Math.floor(step/SCALE.length);
 synth.triggerAttackRelease(Tone.Frequency(220*Math.pow(2,s/12),'hz'),dur,undefined,Math.min(1,vel));}
export function sweep(up=true){if(!synth)return;const o=new Tone.Oscillator(up?180:1400,'sine');
 const g=new Tone.Gain(0).connect(verb||Tone.Destination);o.connect(g);
 o.frequency.rampTo(up?1400:180,.42);g.gain.rampTo(.16,.05);g.gain.rampTo(0,.45);o.start();o.stop('+.5');}
export function burst(scene,pos,color,count=42,speed=3.4){
 const geo=new THREE.BufferGeometry(),p=new Float32Array(count*3),v=[];
 for(let i=0;i<count;i++){p.set([pos.x,pos.y,pos.z],i*3);
  const th=Math.random()*6.283,ph=Math.acos(2*Math.random()-1),sp=speed*(.35+Math.random());
  v.push(new THREE.Vector3(Math.sin(ph)*Math.cos(th)*sp,Math.cos(ph)*sp+1.2,Math.sin(ph)*Math.sin(th)*sp));}
 geo.setAttribute('position',new THREE.BufferAttribute(p,3));
 const m=new THREE.PointsMaterial({color,size:.14,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false});
 const pts=new THREE.Points(geo,m);scene.add(pts);let age=0;
 return {update(dt){age+=dt;const a=geo.attributes.position;
   for(let i=0;i<count;i++){v[i].y-=5.5*dt;a.array[i*3]+=v[i].x*dt;a.array[i*3+1]+=v[i].y*dt;a.array[i*3+2]+=v[i].z*dt;}
   a.needsUpdate=true;m.opacity=Math.max(0,1-age/1.15);if(age>1.15){scene.remove(pts);geo.dispose();m.dispose();return false;}return true;}};}
export const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
