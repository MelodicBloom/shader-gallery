// Chrysalis Reel Lab shared control deck — original code, Jennipher Laura / MelodicBloom
(function(){
const S=window.__lab={speed:.8,hue:.45,twist:0.25,glow:.95,symmetry:12,lfoRate:0.22,lfoDepth:0.22,bass:0,mid:0,treble:0,level:0,beat:0,centroid:0,audioOn:false,t:0,quality:1};
const ROOT=(location.pathname.includes('chrysalis-reel-lab')||location.pathname.includes('chrysalis-dither-shift'))?'../':'';
const RL=ROOT+'chrysalis-reel-lab/';
const scenes=[[RL+'index.html','All scenes'],[RL+'marble-voyage.html','Marble Voyage'],[RL+'tunnel.html','Fractal Tunnel'],[RL+'orb-fractal.html','Orb Fractal'],[RL+'petal-portals.html','Petal Portals'],[RL+'ribbon-reef.html','Ribbon Reef'],[RL+'mandala-planet.html','Mandala Planet'],[RL+'ink-bloom.html','Ink Bloom'],[RL+'solstice-fluid.html','Solstice Fluid'],[RL+'creature-stage.html','Creature Stage'],[RL+'nebula-zoom.html','Nebula Zoom'],[RL+'shader-stack.html','Shader Stack'],[ROOT+'chrysalis-dither-shift/index.html','Dither Shift']];
const here=location.pathname.includes('chrysalis-dither-shift')?ROOT+'chrysalis-dither-shift/index.html':RL+(location.pathname.split('/').pop()||'index.html');
const css=document.createElement('style');css.textContent=`
#lab{position:fixed;right:12px;top:12px;z-index:50;width:min(280px,86vw);background:linear-gradient(160deg,#160d2ae6,#0a0618e6);border:1px solid #e8c87a38;border-radius:18px;padding:12px 14px;color:#f4eefc;font:600 12px system-ui;backdrop-filter:blur(14px);max-height:92vh;overflow:auto;box-shadow:0 18px 50px #000a}
#lab h2{margin:0 0 8px;font:400 18px Georgia,serif}#lab label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:5px 0}
#lab input[type=range]{flex:1;accent-color:#e879c6;min-width:90px}#lab select{background:#1c1430;color:#fff;border:1px solid #ffffff44;border-radius:8px;padding:5px;max-width:170px}
#lab .row{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#lab button{background:#ffffff18;color:#fff;border:1px solid #ffffff44;border-radius:999px;padding:10px 14px;min-height:44px;min-width:44px;font:700 12px system-ui;cursor:pointer}
#lab button.on{background:#e879c6;color:#160a1c}#lab .val{width:34px;text-align:right;color:#f0b7d8}#labToggle{position:fixed;right:12px;top:12px;z-index:51}
@media(max-width:640px){#lab{top:auto;bottom:12px;right:12px;left:12px;width:auto;max-height:52vh}}`;
document.head.appendChild(css);
const presets={
 'Calm Bloom':{speed:.45,hue:.5,twist:.15,glow:.9,symmetry:12,lfoRate:.18,lfoDepth:.2},
 'Neon Race':{speed:1.6,hue:1.8,twist:.6,glow:1.25,symmetry:12,lfoRate:.6,lfoDepth:.5},
 'Deep Violet':{speed:.7,hue:.25,twist:-.4,glow:.75,symmetry:8,lfoRate:.25,lfoDepth:.35},
 'Hypercolor':{speed:2.1,hue:2.4,twist:.9,glow:1.5,symmetry:18,lfoRate:1.1,lfoDepth:.8},
 'Still Mandala':{speed:.08,hue:.1,twist:0,glow:1,symmetry:12,lfoRate:.05,lfoDepth:.05},
 'Solstice Fluid':{speed:.8,hue:.6,twist:.45,glow:1.15,symmetry:12,lfoRate:.4,lfoDepth:.55},
 'UON Race':{speed:2.3,hue:2.2,twist:.8,glow:1.45,symmetry:16,lfoRate:.9,lfoDepth:.7},
 'Glass Calm':{speed:.35,hue:.3,twist:.1,glow:1.05,symmetry:12,lfoRate:.12,lfoDepth:.15}};
const sliders=[['speed','Speed',0,2.5,.01],['hue','Hue race',0,2.5,.01],['twist','Twist',-1,1,.01],['glow','Glow',.3,1.8,.01],['symmetry','Symmetry',4,24,1],['lfoRate','LFO rate',0,2,.01],['lfoDepth','LFO depth',0,1,.01]];
const panel=document.createElement('div');panel.id='lab';
panel.innerHTML=`<h2>Reel Lab controls</h2>
<label>Scene <select id="labScene">${scenes.map(s=>`<option value="${s[0]}" ${s[0]===here?'selected':''}>${s[1]}</option>`).join('')}</select></label>
<label>Preset <select id="labPreset"><option value="">Custom</option>${Object.keys(presets).map(p=>`<option>${p}</option>`).join('')}</select></label>
${sliders.map(s=>`<label>${s[1]} <input id="lab_${s[0]}" type="range" min="${s[2]}" max="${s[3]}" step="${s[4]}" value="${S[s[0]]}"><span class="val" id="labv_${s[0]}"></span></label>`).join('')}
<div class="row"><button id="labMic">🎙 Mic reactive</button><button id="labFileBtn">Audio file</button><input id="labFile" type="file" accept="audio/*" hidden></div>
<div class="row"><button id="labFull">Fullscreen</button><button id="labShare">Copy preset link</button></div><div class="row"><button id="labPng">Export PNG</button><button id="labRec">● Record</button><button id="labHide">Hide</button></div>
<div id="labStatus">Drag scene to steer. Audio: bass→glow/speed, beat→pulse, mid→twist, treble+centroid→hue.</div>`;
document.body.appendChild(panel);
const $=id=>document.getElementById(id);
function sync(){sliders.forEach(s=>{const el=$('lab_'+s[0]);el.value=S[s[0]];$('labv_'+s[0]).textContent=(+S[s[0]]).toFixed(s[0]==='symmetry'?0:2)})}
sliders.forEach(s=>$('lab_'+s[0]).addEventListener('input',e=>{S[s[0]]=+e.target.value;$('labPreset').value='';sync()}));
$('labPreset').onchange=e=>{const p=presets[e.target.value];if(p){Object.assign(S,p);sync()}};
$('labScene').onchange=e=>location.href=e.target.value;
function labCollapse(){panel.style.display='none';if($('labToggle'))return;const b=document.createElement('button');b.id='labToggle';b.textContent='Controls';b.style.cssText='position:fixed;right:12px;top:12px;z-index:51;background:#160d2ad9;color:#f4eefc;border:1px solid #e8c87a55;border-radius:999px;padding:10px 16px;min-height:44px;min-width:44px;font:700 12px system-ui;backdrop-filter:blur(10px);cursor:pointer';b.onclick=()=>{panel.style.display='';b.remove()};document.body.appendChild(b)}
$('labHide').onclick=labCollapse;
// Art direction: the scene is the hero — deck starts collapsed on phones.
if(innerWidth<640&&!new URLSearchParams(location.search).has('controls'))labCollapse();
function canvas(){return document.querySelector('canvas')}
$('labFull').onclick=()=>{const el=document.documentElement;document.fullscreenElement?document.exitFullscreen():el.requestFullscreen&&el.requestFullscreen()};
$('labShare').onclick=async()=>{const q=new URLSearchParams({speed:S.speed,hue:S.hue,twist:S.twist,glow:S.glow,symmetry:S.symmetry,lfoRate:S.lfoRate,lfoDepth:S.lfoDepth});const url=location.origin+location.pathname+'?'+q;try{await navigator.clipboard.writeText(url);$('labStatus').textContent='Preset link copied.'}catch(e){$('labStatus').textContent=url}};
// load preset from URL
(()=>{const q=new URLSearchParams(location.search);let any=false;['speed','hue','twist','glow','symmetry','lfoRate','lfoDepth'].forEach(k=>{if(q.has(k)){S[k]=+q.get(k);any=true}});if(any)setTimeout(sync,0)})();
$('labPng').onclick=()=>{const c=canvas();if(!c)return;const a=document.createElement('a');a.download=(here.replace('.html','')||'chrysalis')+'.png';a.href=c.toDataURL('image/png');a.click();$('labStatus').textContent='PNG exported (2x canvas where supported).'};
let rec,chunks=[];
$('labRec').onclick=()=>{const c=canvas();if(!c||!c.captureStream){$('labStatus').textContent='Recording not supported in this browser.';return}
 if(rec&&rec.state==='recording'){rec.stop();return}
 chunks=[];rec=new MediaRecorder(c.captureStream(30),{mimeType:MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'});
 rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));a.download=(here.replace('.html','')||'chrysalis')+'.webm';a.click();$('labRec').textContent='● Record';$('labRec').classList.remove('on');$('labStatus').textContent='WebM clip exported.'};
 rec.start();$('labRec').textContent='■ Stop';$('labRec').classList.add('on');$('labStatus').textContent='Recording canvas… tap Stop to export.'};
// audio analysis
let actx,analyser;
function startAnalyser(stream,label){actx=actx||new (window.AudioContext||window.webkitAudioContext)();const src=actx.createMediaStreamSource(stream);analyser=actx.createAnalyser();analyser.fftSize=512;src.connect(analyser);S.audioOn=true;$('labStatus').textContent=label+' reactive on.';$('labMic').classList.add('on')}
$('labMic').onclick=async()=>{try{const s=await navigator.mediaDevices.getUserMedia({audio:true});startAnalyser(s,'Mic')}catch(e){$('labStatus').textContent='Mic unavailable / permission denied.'}};
$('labFileBtn').onclick=()=>$('labFile').click();
$('labFile').onchange=()=>{const f=$('labFile').files[0];if(!f)return;actx=actx||new (window.AudioContext||window.webkitAudioContext)();const audio=new Audio(URL.createObjectURL(f));audio.loop=true;const src=actx.createMediaElementSource(audio);analyser=actx.createAnalyser();analyser.fftSize=512;src.connect(analyser);analyser.connect(actx.destination);audio.play();S.audioOn=true;$('labStatus').textContent='Playing '+f.name+' — reactive on.'};
const freq=new Uint8Array(256);let bassAvg=0,lastBeat=0;
(function tick(now){requestAnimationFrame(tick);S.t=now/1000;
 S.lfo=Math.sin(S.t*6.2831*S.lfoRate)*S.lfoDepth;
 if(analyser){analyser.getByteFrequencyData(freq);const avg=(a,b)=>{let s=0;for(let i=a;i<b;i++)s+=freq[i];return s/((b-a)*255)};
  const rb=avg(1,10),rm=avg(10,60),rt=avg(60,160);
  S.bass+=(rb-S.bass)*.55;S.mid+=(rm-S.mid)*.4;S.treble+=(rt-S.treble)*.4;S.level=(S.bass+S.mid+S.treble)/3;
  bassAvg+=(rb-bassAvg)*.04;const now=performance.now();
  if(rb>bassAvg*1.45+.08&&now-lastBeat>220){S.beat=1;lastBeat=now}else S.beat*=.88;
  let num=0,den=0;for(let i=1;i<180;i++){num+=i*freq[i];den+=freq[i]}S.centroid=den?num/den/180:0;}
 else{S.bass=S.mid=S.treble=S.level=0}
 // effective values scenes read
 S.effSpeed=S.speed*(1+S.bass*1.2+S.beat*.35);S.effHue=S.hue*(1+S.treble*1.5+S.centroid*.8);S.effTwist=S.twist+S.lfo+S.mid*.6;S.effGlow=S.glow*(1+S.bass*.9+S.beat*.45);
})(performance.now());
sync();
})();
