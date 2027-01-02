// Chrysalis Reel Lab shared control deck — original code, Jennipher Laura / MelodicBloom
// Instrument deck: collapsed on phones, open panel ≤25% of the screen, 44px targets.
// Touch stays on the scene canvas. Audio writes only bass/mid/treble/beat/centroid.
(function(){
const S=window.__lab={
  speed:.8,hue:.45,twist:0.25,glow:.95,symmetry:12,lfoRate:0.22,lfoDepth:0.22,
  bass:0,mid:0,treble:0,level:0,beat:0,centroid:0,audioOn:false,t:0,quality:1,
  palette:'source',paletteHue:0
};
window.__scene=window.__scene||{};
const ROOT=(location.pathname.includes('chrysalis-reel-lab')||location.pathname.includes('chrysalis-dither-shift'))?'../':'';
const RL=ROOT+'chrysalis-reel-lab/';
const scenes=[
  [RL+'index.html','All scenes'],
  [RL+'marble-voyage.html','Marble Voyage'],
  [RL+'tunnel.html','Fractal Tunnel'],
  [RL+'orb-fractal.html','Orb Fractal'],
  [RL+'petal-portals.html','Petal Portals'],
  [RL+'ribbon-reef.html','Ribbon Reef'],
  [RL+'mandala-planet.html','Mandala Planet'],
  [RL+'ink-bloom.html','Ink Bloom'],
  [RL+'solstice-fluid.html','Solstice Fluid'],
  [RL+'creature-stage.html','Creature Stage'],
  [RL+'nebula-zoom.html','Nebula Zoom'],
  [RL+'shader-stack.html','Shader Stack'],
  [ROOT+'chrysalis-dither-shift/index.html','Dither Shift']
];
const file=(location.pathname.split('/').pop()||'index.html');
const here=location.pathname.includes('chrysalis-dither-shift')?ROOT+'chrysalis-dither-shift/index.html':RL+file;

// Palettes sit ≥30° apart in mean hue so a preset change is a new instrument, not a tint.
const PRESETS={
  'Ember Gate':   {speed:.55,hue:.22,twist:.12,glow:.88,symmetry:10,lfoRate:.16,lfoDepth:.18,palette:'ember', paletteHue:18},
  'Gold Hour':    {speed:.42,hue:.18,twist:.08,glow:.92,symmetry:12,lfoRate:.12,lfoDepth:.14,palette:'gold',  paletteHue:54},
  'Night Garden': {speed:.62,hue:.28,twist:-.18,glow:.84,symmetry:8, lfoRate:.20,lfoDepth:.22,palette:'garden',paletteHue:130},
  'Teal Current': {speed:.70,hue:.32,twist:.22,glow:.90,symmetry:12,lfoRate:.22,lfoDepth:.24,palette:'teal',  paletteHue:188},
  'Deep Violet':  {speed:.68,hue:.30,twist:-.28,glow:.82,symmetry:12,lfoRate:.18,lfoDepth:.20,palette:'violet',paletteHue:252},
  'Rose Glass':   {speed:.50,hue:.26,twist:.16,glow:.94,symmetry:14,lfoRate:.14,lfoDepth:.16,palette:'rose',  paletteHue:312}
};

const MIX=[
  ['speed','Speed',0,2.5,.01],
  ['hue','Hue drift',0,1.2,.01],
  ['twist','Twist',-1,1,.01],
  ['glow','Glow',.3,1.4,.01],
  ['symmetry','Symmetry',4,24,1],
  ['lfoRate','LFO rate',0,.35,.01],
  ['lfoDepth','LFO depth',0,1,.01]
];

// Per-scene controls that change the picture, not a second copy of the global mix.
const SCENE_CONTROLS={
  'orb-fractal.html':[
    ['density','Density',18,42,1,34],
    ['ior','IOR',1.2,1.8,.01,1.52],
    ['spread','Spread',.55,1.45,.01,1],
    ['dispersion','Dispersion',0,8,.1,4.5]
  ],
  'marble-voyage.html':[
    ['grip','Grip',.4,1.6,.01,1],
    ['bounce','Bounce',.15,.85,.01,.42],
    ['jump','Jump',3.6,8,.1,5.6],
    ['cruise','Cruise',.4,1.4,.01,1]
  ],
  'petal-portals.html':[
    ['gate','Gate size',.7,1.25,.01,1],
    ['flight','Flight',.3,1.6,.01,.8],
    ['fog','Fog',.04,.22,.005,.10]
  ],
  'ribbon-reef.html':[
    ['kelp','Kelp',.45,1.35,.01,1],
    ['rays','God-rays',0,1.4,.01,.85],
    ['current','Current',0,1.5,.01,1]
  ],
  'mandala-planet.html':[
    ['ring','Ring span',.7,1.35,.01,1],
    ['moons','Moons',0,6,1,6],
    ['atmo','Atmosphere',.2,1.4,.01,.95]
  ],
  'nebula-zoom.html':[
    ['dive','Dive speed',.12,1.6,.01,.55],
    ['core','Core dark',.4,1.4,.01,1],
    ['streak','Streaks',0,1.4,.01,.7]
  ],
  'creature-stage.html':[
    ['iris','Iris',.35,.7,.01,.52],
    ['reach','Tentacles',.5,1.4,.01,1],
    ['gaze','Gaze',.4,1.6,.01,1]
  ],
  'tunnel.html':[
    ['petals','Petals',3,16,1,12],
    ['fold','Fold',0,2,.01,1.7],
    ['bloom','Bloom',0,.5,.01,.42]
  ],
  'shader-stack.html':[
    ['bloomCap','Bloom',0,.5,.01,.28],
    ['exposure','Exposure',.28,.62,.01,.42]
  ]
};

const sceneDefs=SCENE_CONTROLS[file]||[];
sceneDefs.forEach(d=>{ if(window.__scene[d[0]]==null) window.__scene[d[0]]=d[5]; });

const css=document.createElement('style');
css.textContent=`
#lab{position:fixed;z-index:50;color:#f4eefc;font:500 13px/1.35 system-ui,-apple-system,sans-serif;
  background:linear-gradient(165deg,#140c24f2,#070412f2);border:1px solid #e8c87a40;border-radius:18px;
  box-shadow:0 16px 40px #0008;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
  display:flex;flex-direction:column;overflow:hidden}
#lab[hidden]{display:none!important}
#lab .labHead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px 6px;flex:none}
#lab h2{margin:0;font:400 16px Georgia,serif;letter-spacing:.01em}
#lab .labTabs{display:flex;gap:6px;padding:0 10px 6px;flex:none}
#lab .labBody{overflow:auto;padding:0 10px 10px;-webkit-overflow-scrolling:touch}
#lab label{display:grid;grid-template-columns:78px 1fr 40px;align-items:center;gap:8px;min-height:44px;margin:0}
#lab input[type=range]{width:100%;accent-color:#e8c87a;height:44px;margin:0}
#lab select{width:100%;min-height:44px;background:#1a1230;color:#f4eefc;border:1px solid #ffffff33;border-radius:10px;padding:0 10px;font:600 13px system-ui}
#lab .val{text-align:right;color:#e8c87a;font-variant-numeric:tabular-nums;font-size:12px}
#lab .row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
#lab button,#labToggle{min-height:44px;min-width:44px;border-radius:999px;border:1px solid #ffffff3d;background:#ffffff14;color:#f4eefc;
  font:650 12px system-ui;padding:0 14px;cursor:pointer}
#lab button.on{background:#e8c87a;color:#1a1208;border-color:#e8c87a}
#lab .preset{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 10px;border-radius:12px;border:1px solid #ffffff22;background:#ffffff0d;color:#f4eefc;font:650 12px system-ui;cursor:pointer}
#lab .preset.on{border-color:#e8c87a;background:#e8c87a22}
#lab .swatch{width:14px;height:14px;border-radius:50%;border:1px solid #ffffff55;flex:none}
#labStatus{margin:6px 0 0;color:#d9cdee;font:500 11px/1.4 system-ui}
#labToggle{position:fixed;z-index:51;right:12px;top:12px;background:#140c24e6;border-color:#e8c87a66;backdrop-filter:blur(10px)}
#lab .scenePick{display:grid;grid-template-columns:78px 1fr;align-items:center;gap:8px;min-height:44px}
@media (max-width:640px){
  #lab{left:10px;right:10px;bottom:10px;top:auto;width:auto;max-height:24vh;height:24vh}
  #labToggle{top:12px;right:12px}
}
@media (min-width:641px){
  #lab{right:12px;top:64px;width:min(300px,34vw);max-height:min(72vh,640px)}
  #labToggle{display:none}
}
`;
document.head.appendChild(css);

const panel=document.createElement('div');
panel.id='lab';
panel.setAttribute('role','dialog');
panel.setAttribute('aria-label','Reel Lab instrument');
panel.innerHTML=`
  <div class="labHead"><h2>Instrument</h2><button type="button" id="labHide">Close</button></div>
  <div class="labTabs">
    <button type="button" data-tab="mix" class="on">Mix</button>
    <button type="button" data-tab="scene">Scene</button>
    <button type="button" data-tab="take">Take</button>
  </div>
  <div class="labBody">
    <div data-pane="mix">
      <div class="scenePick"><span>Scene</span><select id="labScene">${scenes.map(s=>`<option value="${s[0]}" ${s[0]===here?'selected':''}>${s[1]}</option>`).join('')}</select></div>
      <div class="row" id="labPresets"></div>
      ${MIX.map(s=>`<label>${s[1]}<input id="lab_${s[0]}" type="range" min="${s[2]}" max="${s[3]}" step="${s[4]}" value="${S[s[0]]}"><span class="val" id="labv_${s[0]}"></span></label>`).join('')}
    </div>
    <div data-pane="scene" hidden>
      ${sceneDefs.length?sceneDefs.map(s=>`<label>${s[1]}<input id="sc_${s[0]}" type="range" min="${s[2]}" max="${s[3]}" step="${s[4]}" value="${window.__scene[s[0]]}"><span class="val" id="scv_${s[0]}"></span></label>`).join(''):'<p id="labStatus">This scene uses the mix controls.</p>'}
    </div>
    <div data-pane="take" hidden>
      <div class="row"><button type="button" id="labMic">Mic</button><button type="button" id="labFileBtn">Audio file</button><input id="labFile" type="file" accept="audio/*" hidden></div>
      <div class="row"><button type="button" id="labShare">Copy link</button><button type="button" id="labFull">Fullscreen</button></div>
      <div class="row"><button type="button" id="labPng">Export PNG</button><button type="button" id="labRec">Record</button></div>
      <p id="labStatus">Drag the scene to steer. Mic and files drive glow and pulse. Touch never writes the audio channel.</p>
    </div>
  </div>`;
document.body.appendChild(panel);

const $=id=>document.getElementById(id);
const phone=()=>innerWidth<640;
let presetName='Deep Violet';

function hueCss(h){return `hsl(${h} 62% 58%)`}
function paintPresets(){
  const box=$('labPresets');
  box.innerHTML='';
  Object.keys(PRESETS).forEach(name=>{
    const b=document.createElement('button');
    b.type='button';
    b.className='preset'+(name===presetName?' on':'');
    b.innerHTML=`<i class="swatch" style="background:${hueCss(PRESETS[name].paletteHue)}"></i>${name}`;
    b.onclick=()=>applyPreset(name);
    box.appendChild(b);
  });
}
function sync(){
  MIX.forEach(s=>{
    const el=$('lab_'+s[0]); if(!el) return;
    el.value=S[s[0]];
    $('labv_'+s[0]).textContent=(+S[s[0]]).toFixed(s[0]==='symmetry'?0:2);
  });
  sceneDefs.forEach(s=>{
    const el=$('sc_'+s[0]); if(!el) return;
    el.value=window.__scene[s[0]];
    $('scv_'+s[0]).textContent=(+window.__scene[s[0]]).toFixed(s[4]===1?0:2);
  });
  document.querySelectorAll('#labPresets .preset').forEach(b=>b.classList.toggle('on',b.textContent.trim()===presetName));
}
function applyPreset(name){
  const p=PRESETS[name]; if(!p) return;
  presetName=name;
  Object.assign(S,p);
  sync();
}
MIX.forEach(s=>$('lab_'+s[0]).addEventListener('input',e=>{
  S[s[0]]=+e.target.value; presetName=''; sync();
}));
sceneDefs.forEach(s=>$('sc_'+s[0]).addEventListener('input',e=>{
  window.__scene[s[0]]=+e.target.value; sync();
  window.dispatchEvent(new CustomEvent('chrysalis-scene',{detail:{key:s[0],value:window.__scene[s[0]]}}));
}));
$('labScene').onchange=e=>location.href=e.target.value;

document.querySelectorAll('#lab .labTabs button').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll('#lab .labTabs button').forEach(b=>b.classList.toggle('on',b===btn));
    document.querySelectorAll('#lab [data-pane]').forEach(p=>{p.hidden=p.dataset.pane!==btn.dataset.tab});
  };
});

function setOpen(open){
  if(open){
    panel.hidden=false;
    const t=$('labToggle'); if(t) t.hidden=true;
  }else{
    panel.hidden=true;
    let t=$('labToggle');
    if(!t){
      t=document.createElement('button');
      t.id='labToggle'; t.type='button'; t.textContent='Controls';
      t.onclick=()=>setOpen(true);
      document.body.appendChild(t);
    }
    t.hidden=false;
  }
}
$('labHide').onclick=()=>setOpen(false);
paintPresets();
presetName='';
sync();

const q=new URLSearchParams(location.search);
let fromUrl=false;
['speed','hue','twist','glow','symmetry','lfoRate','lfoDepth','paletteHue'].forEach(k=>{
  if(q.has(k)){ S[k]=+q.get(k); fromUrl=true; }
});
if(q.has('palette')){ S.palette=q.get('palette'); fromUrl=true; }
if(q.has('preset') && PRESETS[q.get('preset')]) applyPreset(q.get('preset'));
sceneDefs.forEach(s=>{ if(q.has(s[0])) window.__scene[s[0]]=+q.get(s[0]); });
if(fromUrl){ presetName=q.get('preset')||''; sync(); }

// Phones start on the scene. ?controls keeps the deck open for QA.
if(phone() && !q.has('controls')) setOpen(false);
else setOpen(true);

function canvas(){
  return document.querySelector('canvas#gl, canvas#cv, canvas#c, canvas');
}
$('labFull').onclick=()=>{
  const el=document.documentElement;
  if(document.fullscreenElement) document.exitFullscreen();
  else if(el.requestFullscreen) el.requestFullscreen();
};
function shareUrl(){
  const params=new URLSearchParams({
    preset:presetName||'',
    palette:S.palette, paletteHue:S.paletteHue,
    speed:S.speed,hue:S.hue,twist:S.twist,glow:S.glow,
    symmetry:S.symmetry,lfoRate:S.lfoRate,lfoDepth:S.lfoDepth
  });
  sceneDefs.forEach(s=>params.set(s[0], window.__scene[s[0]]));
  return location.origin+location.pathname+'?'+params.toString();
}
$('labShare').onclick=async()=>{
  const url=shareUrl();
  try{ await navigator.clipboard.writeText(url); $('labStatus').textContent='Preset link copied.'; }
  catch(e){ $('labStatus').textContent=url; }
};

function downloadBlob(blob, name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1500);
}
$('labPng').onclick=()=>{
  const c=canvas();
  if(!c){ $('labStatus').textContent='No canvas to export.'; return; }
  const name=(file.replace('.html','')||'chrysalis')+'.png';
  const finish=blob=>{
    if(!blob || blob.size<32){ $('labStatus').textContent='PNG export failed — canvas was empty.'; return; }
    downloadBlob(blob, name);
    $('labStatus').textContent='PNG exported at '+c.width+'×'+c.height+'.';
  };
  try{
    if(c.toBlob) c.toBlob(finish,'image/png');
    else {
      const url=c.toDataURL('image/png');
      fetch(url).then(r=>r.blob()).then(finish);
    }
  }catch(e){
    $('labStatus').textContent='PNG export blocked: '+e.message;
  }
};

let rec=null, chunks=[];
function pickMime(){
  const types=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];
  return types.find(t=>window.MediaRecorder && MediaRecorder.isTypeSupported(t))||'';
}
$('labRec').onclick=()=>{
  const c=canvas();
  if(!c || !c.captureStream || !window.MediaRecorder){
    $('labStatus').textContent='Recording is not supported in this browser.';
    return;
  }
  if(rec && rec.state==='recording'){ rec.stop(); return; }
  chunks=[];
  const mime=pickMime();
  try{
    rec=new MediaRecorder(c.captureStream(30), mime?{mimeType:mime, videoBitsPerSecond:6e6}:undefined);
  }catch(e){
    $('labStatus').textContent='Recorder could not start.';
    return;
  }
  rec.ondataavailable=e=>{ if(e.data && e.data.size) chunks.push(e.data); };
  rec.onerror=()=>{ $('labStatus').textContent='Recording failed.'; $('labRec').textContent='Record'; $('labRec').classList.remove('on'); };
  rec.onstop=()=>{
    const type=(rec && rec.mimeType) || 'video/webm';
    const blob=new Blob(chunks,{type});
    if(!blob.size){ $('labStatus').textContent='Clip was empty.'; }
    else {
      const ext=type.includes('mp4')?'mp4':'webm';
      downloadBlob(blob, (file.replace('.html','')||'chrysalis')+'.'+ext);
      $('labStatus').textContent='Clip exported ('+Math.round(blob.size/1024)+' KB).';
    }
    $('labRec').textContent='Record';
    $('labRec').classList.remove('on');
  };
  rec.start(250);
  $('labRec').textContent='Stop';
  $('labRec').classList.add('on');
  $('labStatus').textContent='Recording the canvas. Tap Stop to export.';
};

let actx, analyser;
function startAnalyser(stream, label){
  actx=actx||new (window.AudioContext||window.webkitAudioContext)();
  const src=actx.createMediaStreamSource(stream);
  analyser=actx.createAnalyser(); analyser.fftSize=512;
  src.connect(analyser);
  S.audioOn=true;
  $('labMic').classList.add('on');
  $('labStatus').textContent=label+' is driving glow and pulse. Touch stays separate.';
}
$('labMic').onclick=async()=>{
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:true});
    startAnalyser(s,'Mic');
  }catch(e){ $('labStatus').textContent='Mic unavailable or permission denied.'; }
};
$('labFileBtn').onclick=()=>$('labFile').click();
$('labFile').onchange=()=>{
  const f=$('labFile').files[0]; if(!f) return;
  actx=actx||new (window.AudioContext||window.webkitAudioContext)();
  const audio=new Audio(URL.createObjectURL(f)); audio.loop=true;
  const src=actx.createMediaElementSource(audio);
  analyser=actx.createAnalyser(); analyser.fftSize=512;
  src.connect(analyser); analyser.connect(actx.destination);
  audio.play();
  S.audioOn=true;
  $('labStatus').textContent='Playing '+f.name+'. Audio stays off the touch channel.';
};

const freq=new Uint8Array(256);
let bassAvg=0, lastBeat=0;
(function tick(now){
  requestAnimationFrame(tick);
  S.t=now/1000;
  S.lfo=Math.sin(S.t*6.2831*Math.min(S.lfoRate,.35))*S.lfoDepth;
  if(analyser){
    analyser.getByteFrequencyData(freq);
    const avg=(a,b)=>{let s=0; for(let i=a;i<b;i++) s+=freq[i]; return s/((b-a)*255)};
    const rb=avg(1,10), rm=avg(10,60), rt=avg(60,160);
    S.bass+=(rb-S.bass)*.55; S.mid+=(rm-S.mid)*.4; S.treble+=(rt-S.treble)*.4;
    S.level=(S.bass+S.mid+S.treble)/3;
    bassAvg+=(rb-bassAvg)*.04;
    const tnow=performance.now();
    if(rb>bassAvg*1.45+.08 && tnow-lastBeat>220){ S.beat=1; lastBeat=tnow; }
    else S.beat*=.88;
    let num=0, den=0;
    for(let i=1;i<180;i++){ num+=i*freq[i]; den+=freq[i]; }
    S.centroid=den?num/den/180:0;
  }else{
    S.bass=S.mid=S.treble=S.level=0;
  }
  // Effective mix. Palette hue is a separate field so scenes can tint without racing.
  S.effSpeed=S.speed*(1+S.bass*1.2+S.beat*.35);
  S.effHue=S.hue*(1+S.treble*1.5+S.centroid*.8);
  S.paletteShift=(S.paletteHue/360)*6.2831853;
  const hr=S.paletteHue*Math.PI/180;
  S.paletteRgb=S.paletteHue? [0.45+0.45*Math.cos(hr), 0.45+0.45*Math.cos(hr-2.094), 0.45+0.45*Math.cos(hr+2.094)] : [0,0,0];
  S.effTwist=S.twist+S.lfo+S.mid*.6;
  S.effGlow=S.glow*(1+S.bass*.9+S.beat*.45);
})(performance.now());

window.__labPresets=PRESETS;
window.__labShareUrl=shareUrl;
})();
