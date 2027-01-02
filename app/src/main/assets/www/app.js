const $=id=>document.getElementById(id);
const bridge=typeof window!=='undefined'&&window.CookedChessBridge?window.CookedChessBridge:null;
const STORE_KEYS=['opts','games'];
const DEFAULT_UPDATE_REPO='Achiever10123/Chess';

function hydrateStore(key){
  try{
    if(localStorage.getItem(key)===null&&bridge&&typeof bridge.loadStore==='function'){
      const backup=bridge.loadStore(key);
      if(backup&&backup.length>0){localStorage.setItem(key,backup)}
    }
  }catch(e){}
}
STORE_KEYS.forEach(hydrateStore);

function saveStore(key,value){
  const json=JSON.stringify(value);
  let ok=false;
  try{localStorage.setItem(key,json);ok=true}catch(e){}
  try{if(bridge&&typeof bridge.saveStore==='function'){bridge.saveStore(key,json);ok=true}}catch(e){}
  return ok;
}

const ICONS={
  home:'<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  shield:'<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z"/><path d="M9.5 12.2l1.9 1.9 3.6-3.8"/>',
  openings:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  roast:'<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="11" rx="1"/><rect x="15.5" y="10" width="3" height="8" rx="1"/>',
  twin:'<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"/><path d="M11 19l-6-6"/>',
  wrapped:'<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  alert:'<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  soundOn:'<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.6 5.6a9 9 0 0 1 0 12.8"/>',
  soundOff:'<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6"/><path d="M16 9l6 6"/>'
};

const ALL_PANELS=['home','openings','roast','twin','wrapped','set'];
const PANEL_TITLES={
  openings:'Openings',
  roast:'Roast My Game',
  twin:'Evil Twin',
  wrapped:'Wrapped Stats',
  set:'Settings'
};
const tabs={home:'Home',openings:'Openings',twin:'Twin',wrapped:'Stats'};
const tabIcons={home:ICONS.home,openings:ICONS.openings,twin:ICONS.twin,wrapped:ICONS.wrapped};
let activeTab='home';
let twinReady=false,wrappedReady=false,settingsBuilt=false;
const navButtons={};

function updateHeaderForTab(k){
  const isHome=k==='home';
  $('headerBrand').hidden=!isHome;
  $('headerBackBtn').hidden=isHome;
  $('headerTitle').hidden=isHome;
  if(!isHome)$('headerTitle').textContent=PANEL_TITLES[k]||'Cooked Chess Lab';
  $('headerSettingsBtn').hidden=k==='set';
}

function switchTab(k){
  if(!ALL_PANELS.includes(k))return;
  activeTab=k;
  for(const j of ALL_PANELS){
    const panel=$(j);
    if(panel)panel.hidden=j!==k;
  }
  for(const j in navButtons){
    navButtons[j].setAttribute('aria-selected',String(j===k));
  }
  updateHeaderForTab(k);
  if(k==='twin'){if(!twinReady){twinReady=true;$('new').onclick()}else startTwinClockIfActive()}else stopTwinClock();
  if(k==='openings')window.OpeningsLab?.onTabActivated?.();
  if(k==='home')updateHomeSummaries();
  if(k==='wrapped'){wrappedReady=true;show()}
  if(k==='set'&&!settingsBuilt){buildSettings()}
  window.scrollTo(0,0);
  try{bridge?.onTabChanged(k)}catch(e){}
}

for(const k in tabs){
  const b=document.createElement('button');
  b.type='button';
  b.setAttribute('role','tab');
  b.setAttribute('aria-controls',k);
  b.setAttribute('aria-label',tabs[k]);
  b.setAttribute('aria-selected',String(k==='home'));
  b.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${tabIcons[k]}</svg><span>${tabs[k]}</span>`;
  b.onclick=()=>switchTab(k);
  navButtons[k]=b;
  $('nav').append(b);
}

$('headerBackBtn').onclick=()=>{
  if(activeTab==='openings'&&window.OpeningsLab?.handleBack?.())return;
  switchTab('home');
};
$('headerSettingsBtn').onclick=()=>switchTab('set');
$('homeStartBtn').onclick=()=>switchTab('twin');
$('homeSeeAllBtn').onclick=()=>switchTab('openings');
$('wrappedRoastJump').onclick=()=>switchTab('roast');
document.querySelectorAll('.list-row[data-nav]').forEach(btn=>{
  btn.onclick=()=>switchTab(btn.dataset.nav);
});

const PIECE_CATEGORIES=[
  {label:'Classic',sets:[
    {id:'cburnett',name:'Cburnett'},
    {id:'merida',name:'Merida'},
    {id:'alpha',name:'Alpha'},
    {id:'staunty',name:'Staunty'}
  ]},
  {label:'Modern',sets:[
    {id:'maestro',name:'Maestro'},
    {id:'cardinal',name:'Cardinal'},
    {id:'kosal',name:'Kosal'},
    {id:'california',name:'California'}
  ]},
  {label:'Stylized',sets:[
    {id:'tatiana',name:'Tatiana'},
    {id:'dubrovny',name:'Dubrovny'},
    {id:'leipzig',name:'Leipzig'}
  ]},
  {label:'Playful',sets:[
    {id:'pixel',name:'Pixel'},
    {id:'horsey',name:'Horsey'},
    {id:'anarcandy',name:'Anarcandy'}
  ]}
];
const PIECE_SET_IDS=new Set(PIECE_CATEGORIES.flatMap(c=>c.sets.map(s=>s.id)));
const PIECE_CODES=['wP','wN','wB','wR','wQ','wK','bP','bN','bB','bR','bQ','bK'];
const SOUND_PACKS=[
  {id:'woodland',name:'Wood'},
  {id:'standard',name:'Standard'},
  {id:'thud',name:'Thud'},
  {id:'sfx',name:'SFX'},
  {id:'synth',name:'Synth wood'}
];
const SOUND_PACK_IDS=new Set(SOUND_PACKS.map(p=>p.id));
const SOUND_MAP={
  woodland:{
    move:'assets/sounds/woodland/Move.mp3',
    capture:'assets/sounds/woodland/Capture.mp3',
    check:'assets/sounds/woodland/Check.mp3',
    mate:'assets/sounds/woodland/Check.mp3',
    select:'assets/sounds/standard/Select.mp3',
    confirm:'assets/sounds/woodland/Confirmation.mp3',
    error:'assets/sounds/standard/Error.mp3',
    victory:'assets/sounds/woodland/Victory.mp3',
    defeat:'assets/sounds/woodland/Defeat.mp3',
    draw:'assets/sounds/woodland/Draw.mp3',
    lowtime:'assets/sounds/woodland/LowTime.mp3'
  },
  standard:{
    move:'assets/sounds/standard/Move.mp3',
    capture:'assets/sounds/standard/Capture.mp3',
    check:'assets/sounds/standard/Move.mp3',
    mate:'assets/sounds/standard/GenericNotify.mp3',
    select:'assets/sounds/standard/Select.mp3',
    confirm:'assets/sounds/standard/Confirmation.mp3',
    error:'assets/sounds/standard/Error.mp3',
    victory:'assets/sounds/standard/GenericNotify.mp3',
    defeat:'assets/sounds/standard/GenericNotify.mp3',
    draw:'assets/sounds/standard/GenericNotify.mp3',
    lowtime:'assets/sounds/standard/LowTime.mp3'
  },
  thud:{
    move:'assets/sounds/thud/Move.mp3',
    capture:'assets/sounds/thud/Capture.mp3',
    check:'assets/sounds/thud/Check.mp3',
    mate:'assets/sounds/thud/Check.mp3',
    select:'assets/sounds/standard/Select.mp3',
    confirm:'assets/sounds/thud/Confirmation.mp3',
    error:'assets/sounds/thud/Error.mp3',
    victory:'assets/sounds/thud/Victory.mp3',
    defeat:'assets/sounds/thud/Defeat.mp3',
    draw:'assets/sounds/thud/Draw.mp3',
    lowtime:'assets/sounds/standard/LowTime.mp3'
  },
  sfx:{
    move:'assets/sounds/sfx/Move.mp3',
    capture:'assets/sounds/sfx/Capture.mp3',
    check:'assets/sounds/sfx/Check.mp3',
    mate:'assets/sounds/sfx/Check.mp3',
    select:'assets/sounds/standard/Select.mp3',
    confirm:'assets/sounds/sfx/GenericNotify.mp3',
    error:'assets/sounds/standard/Error.mp3',
    victory:'assets/sounds/sfx/Victory.mp3',
    defeat:'assets/sounds/sfx/Defeat.mp3',
    draw:'assets/sounds/sfx/Draw.mp3',
    lowtime:'assets/sounds/standard/LowTime.mp3'
  }
};
const safePieceSet=id=>PIECE_SET_IDS.has(id)?id:'cburnett';
const safeSoundPack=id=>SOUND_PACK_IDS.has(id)?id:'woodland';
const pieceAssetUrl=(setId,color,type)=>{
  const s=safePieceSet(setId);
  const c=color==='b'?'b':'w';
  const t=String(type||'p').toUpperCase();
  const validT='PNBRQK'.includes(t)?t:'P';
  return `assets/pieces/${s}/${c}${validT}.svg`;
};
const preloadedSets=new Set();
function preloadPieceSet(setId){
  const s=safePieceSet(setId);
  if(preloadedSets.has(s)||typeof Image==='undefined')return;
  preloadedSets.add(s);
  PIECE_CODES.forEach(code=>{
    const img=new Image();
    img.decoding='async';
    img.src=`assets/pieces/${s}/${code}.svg`;
  });
}

const CUSTOM_THEME_KEY='Custom';
const DEFAULT_CUSTOM_LIGHT='#eed7b4';
const DEFAULT_CUSTOM_DARK='#6a8d73';
const HEX_COLOR_RE=/^#[0-9a-f]{6}$/i;
const safeHex=(val,fallback)=>(typeof val==='string'&&HEX_COLOR_RE.test(val.trim()))?val.trim().toLowerCase():fallback;

const THEMES={
  Classic:['#eed7b4','#9c704c'],
  Walnut:['#f0d9b5','#8c5a3c'],
  Emerald:['#e8f0e4','#3f7d58'],
  Blue:['#dee3e6','#4d7399'],
  Felt:['#e9dfc4','#4f7a63'],
  Maple:['#f3e2c7','#b58863'],
  Ocean:['#dde7ee','#5b82a6'],
  Slate:['#d9d9de','#70707c'],
  Cherry:['#f2dfd8','#96514b'],
  Candy:['#fde3ec','#c96f98']
};
const THEME_NAMES=[...Object.keys(THEMES),CUSTOM_THEME_KEY];
const safeBoardTheme=name=>(name===CUSTOM_THEME_KEY||Object.prototype.hasOwnProperty.call(THEMES,name))?name:'Classic';

const ALLOWED_TIME_CONTROLS=new Set(['0','180','300','600']);
const safeTimeControl=v=>ALLOWED_TIME_CONTROLS.has(String(v))?String(v):'0';

let o={
  theme:'Classic',customLight:DEFAULT_CUSTOM_LIGHT,customDark:DEFAULT_CUSTOM_DARK,
  pieceSet:'cburnett',
  coords:true,dots:true,last:true,check:true,arrows:true,anim:true,haptics:true,
  sound:true,soundPack:'woodland',volume:65,
  side:'w',level:'Normal',flip:false,delay:400,timeControl:'0',user:'TheSilentAchiever'
};
try{o={...o,...JSON.parse(localStorage.getItem('opts'))}}catch(e){}
o.theme=safeBoardTheme(o.theme);
o.customLight=safeHex(o.customLight,DEFAULT_CUSTOM_LIGHT);
o.customDark=safeHex(o.customDark,DEFAULT_CUSTOM_DARK);
o.pieceSet=safePieceSet(o.pieceSet);
o.soundPack=safeSoundPack(o.soundPack);
o.timeControl=safeTimeControl(o.timeControl);

function getBoardColors(){
  if(o.theme===CUSTOM_THEME_KEY){
    return [safeHex(o.customLight,DEFAULT_CUSTOM_LIGHT),safeHex(o.customDark,DEFAULT_CUSTOM_DARK)];
  }
  return THEMES[o.theme]||THEMES.Classic;
}
function syncBoardCssVars(){
  const [L,D]=getBoardColors();
  const root=document.documentElement;
  if(root&&root.style){
    root.style.setProperty('--l',L);
    root.style.setProperty('--d',D);
  }
}
syncBoardCssVars();
const getThemeKey=()=>{
  const [L,D]=getBoardColors();
  return `${o.theme}|${L},${D}|${o.pieceSet}`;
};

const appVer=bridge&&typeof bridge.getAppVersion==='function'?bridge.getAppVersion():'1.0';
$('homeVerSub').textContent=`v${appVer} \u00b7 Board, sound, updates`;

function updateHeaderSoundIcon(){
  const btn=$('headerSoundBtn');
  const svg=$('headerSoundIcon');
  if(!btn||!svg)return;
  btn.setAttribute('aria-pressed',String(Boolean(o.sound)));
  btn.setAttribute('aria-label',o.sound?'Mute sound':'Unmute sound');
  svg.innerHTML=o.sound?ICONS.soundOn:ICONS.soundOff;
}
updateHeaderSoundIcon();

// Realistic offline wooden Staunton chess sound synthesis via Web Audio API
let ac=null,noiseBuf=null;
function ensureAudio(){
  if(typeof window==='undefined')return null;
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx)return null;
  if(!ac)ac=new Ctx();
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  if(!noiseBuf){
    const len=Math.floor(ac.sampleRate*0.25);
    noiseBuf=ac.createBuffer(1,len,ac.sampleRate);
    const data=noiseBuf.getChannelData(0);
    for(let i=0;i<len;i++)data[i]=Math.random()*2-1;
  }
  return ac;
}
function volScale(){
  const v=Math.max(0,Math.min(100,Number(o.volume)||0))/100;
  return v*v;
}
function woodHit(ctx,at,cfg){
  const v=cfg.gain;
  if(v<=0.0008)return;
  const body=ctx.createOscillator();
  const bodyG=ctx.createGain();
  body.type='triangle';
  body.frequency.setValueAtTime(cfg.bodyHz,at);
  body.frequency.exponentialRampToValueAtTime(Math.max(45,cfg.bodyEndHz),at+cfg.bodyDur);
  bodyG.gain.setValueAtTime(0.0001,at);
  bodyG.gain.linearRampToValueAtTime(v*0.72,at+0.002);
  bodyG.gain.exponentialRampToValueAtTime(0.0001,at+cfg.bodyDur+0.012);
  body.connect(bodyG).connect(ctx.destination);
  body.start(at);
  body.stop(at+cfg.bodyDur+0.018);

  if(noiseBuf){
    const src=ctx.createBufferSource();
    src.buffer=noiseBuf;
    const bp=ctx.createBiquadFilter();
    bp.type='bandpass';
    bp.frequency.setValueAtTime(cfg.clickHz,at);
    bp.Q.setValueAtTime(cfg.clickQ,at);
    const ng=ctx.createGain();
    ng.gain.setValueAtTime(0.0001,at);
    ng.gain.linearRampToValueAtTime(v*cfg.clickGain,at+0.0012);
    ng.gain.exponentialRampToValueAtTime(0.0001,at+cfg.clickDur);
    src.connect(bp).connect(ng).connect(ctx.destination);
    src.start(at,Math.random()*0.15,cfg.clickDur+0.015);
  }

  if(cfg.thudGain&&cfg.thudGain>0){
    const thud=ctx.createOscillator();
    const tg=ctx.createGain();
    thud.type='sine';
    thud.frequency.setValueAtTime(98,at);
    thud.frequency.exponentialRampToValueAtTime(52,at+0.065);
    tg.gain.setValueAtTime(0.0001,at);
    tg.gain.linearRampToValueAtTime(v*cfg.thudGain,at+0.002);
    tg.gain.exponentialRampToValueAtTime(0.0001,at+0.072);
    thud.connect(tg).connect(ctx.destination);
    thud.start(at);
    thud.stop(at+0.08);
  }
}
// Cached offline Lichess MP3 sound loader with Web Audio API decoding
const soundBufCache=new Map();
const soundInFlight=new Map();
function loadSoundBuffer(url){
  if(!url)return Promise.resolve(null);
  const cached=soundBufCache.get(url);
  if(cached)return Promise.resolve(cached);
  const inflight=soundInFlight.get(url);
  if(inflight)return inflight;
  const ctx=ensureAudio();
  if(!ctx||typeof fetch!=='function')return Promise.resolve(null);
  const job=fetch(url)
    .then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()})
    .then(ab=>ctx.decodeAudioData(ab))
    .then(buf=>{soundBufCache.set(url,buf);soundInFlight.delete(url);return buf})
    .catch(()=>{soundInFlight.delete(url);return null});
  soundInFlight.set(url,job);
  return job;
}
function preloadSoundPack(packId){
  const map=SOUND_MAP[safeSoundPack(packId)];
  if(!map)return;
  ['move','capture','check','select','lowtime'].forEach(k=>{if(map[k])loadSoundBuffer(map[k])});
}
function playSample(kind,gainMul,force){
  const pack=safeSoundPack(o.soundPack);
  const map=SOUND_MAP[pack];
  if(!map||!map[kind])return false;
  const url=map[kind];
  const baseVol=force?Math.max(0.25,volScale()):volScale();
  const vol=Math.max(0,Math.min(1,Math.sqrt(baseVol)*(gainMul||1)));
  if(vol<=0.001)return true;
  const ctx=ensureAudio();
  if(!ctx)return false;
  const playBuf=buf=>{
    try{
      const src=ctx.createBufferSource();
      src.buffer=buf;
      const g=ctx.createGain();
      g.gain.setValueAtTime(vol,ctx.currentTime);
      src.connect(g).connect(ctx.destination);
      src.start(0);
    }catch(e){}
  };
  const cached=soundBufCache.get(url);
  if(cached){playBuf(cached);return true}
  loadSoundBuffer(url).then(buf=>{if(buf)playBuf(buf)});
  return false;
}

function haptic(kind){
  if(!o.haptics)return;
  try{
    if(bridge&&typeof bridge.haptic==='function'){bridge.haptic(kind)}
    else if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){
      navigator.vibrate(kind==='capture'?24:kind==='error'?[26,32,26]:kind==='select'?8:14);
    }
  }catch(e){}
}

function playCueSound(kind,force){
  if(!force&&!o.sound)return;
  const vol=force?Math.max(0.25,volScale()):volScale();
  if(vol<=0.001)return;
  if(o.soundPack!=='synth'&&playSample(kind,0.92,force))return;
  try{
    const ctx=ensureAudio();
    if(!ctx)return;
    const t0=ctx.currentTime;
    const notes=kind==='victory'?[392,523.25,659.25]:kind==='confirm'?[523.25,659.25]:kind==='defeat'?[293.66,220]:kind==='draw'?[392,392]:kind==='lowtime'?[880,660]:[220,174.61];
    notes.forEach((hz,idx)=>{
      const osc=ctx.createOscillator(),g=ctx.createGain(),at=t0+idx*0.075;
      osc.type=kind==='error'?'sawtooth':'sine';
      osc.frequency.setValueAtTime(hz,at);
      g.gain.setValueAtTime(0.0001,at);
      g.gain.linearRampToValueAtTime(vol*(kind==='error'?0.1:0.15),at+0.01);
      g.gain.exponentialRampToValueAtTime(0.0001,at+0.24);
      osc.connect(g).connect(ctx.destination);osc.start(at);osc.stop(at+0.26);
    });
  }catch(e){}
}

function playTick(){
  haptic('select');
  if(!o.sound)return;
  const vol=volScale();
  if(vol<=0.001)return;
  try{
    const ctx=ensureAudio();
    if(!ctx)return;
    woodHit(ctx,ctx.currentTime,{gain:vol*0.12,bodyHz:420,bodyEndHz:240,bodyDur:0.018,clickHz:2600,clickQ:3.0,clickGain:0.4,clickDur:0.01,thudGain:0});
  }catch(e){}
}

function playSelectSound(){
  haptic('select');
  if(!o.sound)return;
  const vol=volScale();
  if(vol<=0.001)return;
  if(o.soundPack!=='synth'&&playSample('select',0.42))return;
  try{
    const ctx=ensureAudio();
    if(!ctx)return;
    woodHit(ctx,ctx.currentTime,{gain:vol*0.14,bodyHz:340,bodyEndHz:180,bodyDur:0.025,clickHz:2100,clickQ:2.6,clickGain:0.55,clickDur:0.014,thudGain:0});
  }catch(e){}
}
function sound(m,game){
  if(!m)return;
  const isMate=Boolean(game&&game.in_checkmate&&game.in_checkmate());
  const isCheck=Boolean(game&&game.in_check&&game.in_check());
  const isCastle=Boolean(m.flags&&(m.flags.includes('k')||m.flags.includes('q')));
  const isCap=Boolean(m.captured);
  const isPromo=Boolean(m.promotion);

  if(isMate)haptic('end');
  else if(isCheck)haptic('check');
  else if(isCap)haptic('capture');
  else haptic('move');

  if(!o.sound)return;
  const vol=volScale();
  if(vol<=0.001)return;

  if(o.soundPack!=='synth'){
    const kind=isMate?'mate':isCheck?'check':isCap?'capture':'move';
    const played=playSample(kind,1);
    if(isCastle){setTimeout(()=>{if(o.sound)playSample('move',0.85)},105)}
    if(played)return;
  }

  try{
    const ctx=ensureAudio();
    if(!ctx)return;
    const t0=ctx.currentTime;
    const jitter=0.94+Math.random()*0.12;

    if(isCastle){
      woodHit(ctx,t0,{gain:vol*0.72,bodyHz:215*jitter,bodyEndHz:98,bodyDur:0.052,clickHz:1450*jitter,clickQ:2.0,clickGain:0.85,clickDur:0.024,thudGain:0.32});
      woodHit(ctx,t0+0.115,{gain:vol*0.64,bodyHz:195*jitter,bodyEndHz:90,bodyDur:0.048,clickHz:1320*jitter,clickQ:2.1,clickGain:0.78,clickDur:0.022,thudGain:0.28});
    }else if(isCap){
      woodHit(ctx,t0,{gain:vol*0.68,bodyHz:265*jitter,bodyEndHz:112,bodyDur:0.036,clickHz:2250*jitter,clickQ:1.8,clickGain:1.05,clickDur:0.022,thudGain:0.18});
      woodHit(ctx,t0+0.046,{gain:vol*0.86,bodyHz:175*jitter,bodyEndHz:74,bodyDur:0.062,clickHz:1220*jitter,clickQ:1.9,clickGain:0.9,clickDur:0.026,thudGain:0.46});
    }else{
      woodHit(ctx,t0,{gain:vol*0.76,bodyHz:225*jitter,bodyEndHz:96,bodyDur:0.05,clickHz:1520*jitter,clickQ:2.1,clickGain:0.88,clickDur:0.022,thudGain:0.3});
      woodHit(ctx,t0+0.026,{gain:vol*0.18,bodyHz:285*jitter,bodyEndHz:150,bodyDur:0.022,clickHz:1880*jitter,clickQ:2.8,clickGain:0.45,clickDur:0.012,thudGain:0});
    }

    if(isPromo){
      [523.25,659.25].forEach((hz,idx)=>{
        const osc=ctx.createOscillator(),g=ctx.createGain(),at=t0+0.09+idx*0.065;
        osc.type='sine';osc.frequency.setValueAtTime(hz,at);
        g.gain.setValueAtTime(0.0001,at);g.gain.linearRampToValueAtTime(vol*0.18,at+0.008);
        g.gain.exponentialRampToValueAtTime(0.0001,at+0.18);
        osc.connect(g).connect(ctx.destination);osc.start(at);osc.stop(at+0.2);
      });
    }

    if(isMate){
      woodHit(ctx,t0+0.02,{gain:vol*0.52,bodyHz:140,bodyEndHz:62,bodyDur:0.09,clickHz:980,clickQ:1.6,clickGain:0.65,clickDur:0.03,thudGain:0.55});
      [293.66,369.99,440,587.33].forEach((hz,idx)=>{
        const osc=ctx.createOscillator(),g=ctx.createGain(),at=t0+0.11+idx*0.055;
        osc.type='sine';osc.frequency.setValueAtTime(hz,at);
        g.gain.setValueAtTime(0.0001,at);g.gain.linearRampToValueAtTime(vol*0.16,at+0.012);
        g.gain.exponentialRampToValueAtTime(0.0001,at+0.58);
        osc.connect(g).connect(ctx.destination);osc.start(at);osc.stop(at+0.62);
      });
    }else if(isCheck){
      [587.33,440].forEach((hz,idx)=>{
        const osc=ctx.createOscillator(),g=ctx.createGain(),at=t0+0.075+idx*0.07;
        osc.type='triangle';osc.frequency.setValueAtTime(hz,at);
        g.gain.setValueAtTime(0.0001,at);g.gain.linearRampToValueAtTime(vol*0.13,at+0.006);
        g.gain.exponentialRampToValueAtTime(0.0001,at+0.16);
        osc.connect(g).connect(ctx.destination);osc.start(at);osc.stop(at+0.18);
      });
    }
  }catch(e){}
}

$('headerSoundBtn').onclick=()=>{
  o.sound=!o.sound;
  saveStore('opts',o);
  updateHeaderSoundIcon();
  if(o.sound)sound({flags:'n'},null);
  syncSettingsControls();
};

// Cached mini-board SVG thumbnail renderer (90% centered Lichess SVG pieces)
const miniSvgCache=new Map();
function renderMiniBoard(game,flip){
  const setId=safePieceSet(o.pieceSet);
  const [L,D]=getBoardColors();
  const key=`${game.fen()}|${flip?1:0}|${o.theme}|${L},${D}|${setId}`;
  const hit=miniSvgCache.get(key);
  if(hit)return hit;
  let out='<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">';
  for(let row=0;row<8;row++){
    for(let col=0;col<8;col++){
      const r=flip?row+1:8-row;
      const f=flip?7-col:col;
      out+=`<rect x="${col*10}" y="${row*10}" width="10" height="10" fill="${((f+r)&1)?D:L}"/>`;
      const p=game.get('abcdefgh'[f]+r);
      if(p){
        const src=pieceAssetUrl(setId,p.color,p.type);
        out+=`<image href="${src}" x="${col*10+0.5}" y="${row*10+0.5}" width="9" height="9" preserveAspectRatio="xMidYMid meet"/>`;
      }
    }
  }
  out+='</svg>';
  if(miniSvgCache.size>60)miniSvgCache.clear();
  miniSvgCache.set(key,out);
  return out;
}

// Piece markup cache (12 pieces per Lichess SVG set, centered at 90% square size)
const pieceMarkupCache=new Map();
function getPieceSvg(color,type){
  const setId=safePieceSet(o.pieceSet);
  const key=`${color}${type}|${setId}`;
  let html=pieceMarkupCache.get(key);
  if(html)return html;
  const src=pieceAssetUrl(setId,color,type);
  html=`<span class="piece-layer"><img class="piece-img" src="${src}" alt="" decoding="async" draggable="false"></span>`;
  if(pieceMarkupCache.size>48)pieceMarkupCache.clear();
  pieceMarkupCache.set(key,html);
  return html;
}

// Arrows and animations
const prefersReducedMotion=()=>typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const sqToGrid=(sq,flip)=>{const f=sq.charCodeAt(0)-97,r=8-Number(sq[1]);return flip?[7-f,7-r]:[f,r]};
const PIECE_VAL={p:1,n:3,b:3,r:5,q:9,k:100};

function isKnightDelta(from,to){
  const df=Math.abs(from.charCodeAt(0)-to.charCodeAt(0));
  const dr=Math.abs(Number(from[1])-Number(to[1]));
  return (df===1&&dr===2)||(df===2&&dr===1);
}

function buildArrowMarkup(arrow,flip){
  const [fc,fr]=sqToGrid(arrow.from,flip);
  const [tc,tr]=sqToGrid(arrow.to,flip);
  const x1=fc*100+50,y1=fr*100+50;
  const x2=tc*100+50,y2=tr*100+50;
  const color=arrow.color||'#26c26f';
  const alpha=arrow.opacity??0.9;
  const headLen=30,headHalf=21,shaftW=16,outlineW=22;

  if(isKnightDelta(arrow.from,arrow.to)){
    const df=Math.abs(tc-fc);
    const mx=df===2?x2:x1;
    const my=df===2?y1:y2;
    const dx=x2-mx,dy=y2-my;
    const len=Math.hypot(dx,dy)||1;
    const ux=dx/len,uy=dy/len;
    const sx=x2-ux*headLen,sy=y2-uy*headLen;
    const tipX=x2-ux*4,tipY=y2-uy*4;
    const px=-uy,py=ux;
    const head=`${tipX},${tipY} ${sx+px*headHalf},${sy+py*headHalf} ${sx-px*headHalf},${sy-py*headHalf}`;
    const d=`M${x1} ${y1} L${mx} ${my} L${sx} ${sy}`;
    return `<g opacity="${alpha}"><path d="${d}" fill="none" stroke="#111315" stroke-width="${outlineW}" stroke-linecap="round" stroke-linejoin="round" opacity="0.4"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${shaftW}" stroke-linecap="round" stroke-linejoin="round"/><polygon points="${head}" fill="${color}" stroke="#111315" stroke-width="3" stroke-linejoin="round"/></g>`;
  }

  const dx=x2-x1,dy=y2-y1;
  const len=Math.hypot(dx,dy)||1;
  const ux=dx/len,uy=dy/len;
  const startPad=18,tipPad=6;
  const ax=x1+ux*startPad,ay=y1+uy*startPad;
  const tipX=x2-ux*tipPad,tipY=y2-uy*tipPad;
  const sx=tipX-ux*(headLen-tipPad),sy=tipY-uy*(headLen-tipPad);
  const px=-uy,py=ux;
  const head=`${tipX},${tipY} ${sx+px*headHalf},${sy+py*headHalf} ${sx-px*headHalf},${sy-py*headHalf}`;
  return `<g opacity="${alpha}"><line x1="${ax}" y1="${ay}" x2="${sx}" y2="${sy}" stroke="#111315" stroke-width="${outlineW}" stroke-linecap="round" opacity="0.4"/><line x1="${ax}" y1="${ay}" x2="${sx}" y2="${sy}" stroke="${color}" stroke-width="${shaftW}" stroke-linecap="round"/><polygon points="${head}" fill="${color}" stroke="#111315" stroke-width="3" stroke-linejoin="round"/></g>`;
}

const arrowSigCache=new WeakMap();
function drawArrows(boardEl,arrows,flip){
  const svg=boardEl?.id==='b1'?$('a1'):boardEl?.id==='b2'?$('a2'):boardEl?.id==='b3'?$('a3'):null;
  if(!svg)return;
  const active=(o.arrows&&arrows&&arrows.length)?arrows:null;
  const sig=active?active.map(a=>`${a.from}${a.to}${a.color}${a.opacity}`).join(',')+'|'+flip:'';
  if(arrowSigCache.get(svg)===sig)return;
  arrowSigCache.set(svg,sig);
  svg.innerHTML=active?active.map(a=>buildArrowMarkup(a,flip)).join(''):'';
}

function animatePieceMove(boardEl,fromSq,toSq,flip){
  if(!o.anim||prefersReducedMotion()||!fromSq||!toSq||fromSq===toSq)return;
  const st=boardCache.get(boardEl);
  const btn=st?.bySq?.get(toSq);
  const pieceLayer=btn?.querySelector('.piece-layer');
  if(!pieceLayer||typeof pieceLayer.animate!=='function')return;
  const [fc,fr]=sqToGrid(fromSq,flip);
  const [tc,tr]=sqToGrid(toSq,flip);
  const dx=(fc-tc)*100;
  const dy=(fr-tr)*100;
  pieceLayer.classList.add('piece-moving');
  const anim=pieceLayer.animate(
    [{transform:`translate3d(${dx}%,${dy}%,0)`},{transform:'translate3d(0,0,0)'}],
    {duration:165,easing:'cubic-bezier(0.22,1,0.36,1)'}
  );
  anim.onfinish=()=>{pieceLayer.classList.remove('piece-moving')};
  anim.oncancel=()=>{pieceLayer.classList.remove('piece-moving')};
}

// Drag-and-drop piece controller (works with touch and mouse across all boards)
let activeDrag=null,dragGhostEl=null,suppressClickUntil=0;
function getDragGhost(){
  if(dragGhostEl)return dragGhostEl;
  const img=document.createElement('img');
  img.className='drag-ghost';
  img.alt='';
  img.decoding='sync';
  img.draggable=false;
  document.body.append(img);
  dragGhostEl=img;
  return img;
}
function clearActiveDrag(){
  if(!activeDrag)return;
  const {originBtn,hoverBtn}=activeDrag;
  originBtn?.classList.remove('drag-origin');
  hoverBtn?.classList.remove('drop-target');
  if(dragGhostEl)dragGhostEl.style.transform='translate3d(-999px,-999px,0)';
  activeDrag=null;
}
document.addEventListener('pointermove',e=>{
  if(!activeDrag||e.pointerId!==activeDrag.pointerId)return;
  const dx=e.clientX-activeDrag.startX;
  const dy=e.clientY-activeDrag.startY;
  if(!activeDrag.started){
    if(Math.hypot(dx,dy)<6)return;
    activeDrag.started=true;
    activeDrag.originBtn.classList.add('drag-origin');
    const ghost=getDragGhost();
    ghost.src=activeDrag.imgSrc;
    ghost.style.width=activeDrag.size+'px';
    ghost.style.height=activeDrag.size+'px';
    const st=boardCache.get(activeDrag.boardEl);
    const ctx=st?.ctx;
    if(ctx&&ctx.sel!==activeDrag.fromSq){
      playSelectSound();
      draw(activeDrag.boardEl,ctx.game,ctx.flip,ctx.onMove,activeDrag.fromSq,null,ctx.customArrows);
    }
  }
  e.preventDefault();
  const half=activeDrag.size/2;
  getDragGhost().style.transform=`translate3d(${e.clientX-half}px,${e.clientY-half}px,0)`;
  const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('button[data-sq]');
  const nextHover=(hit&&activeDrag.boardEl.contains(hit)&&activeDrag.targets.includes(hit.dataset.sq))?hit:null;
  if(nextHover!==activeDrag.hoverBtn){
    activeDrag.hoverBtn?.classList.remove('drop-target');
    activeDrag.hoverBtn=nextHover;
    nextHover?.classList.add('drop-target');
  }
},{passive:false});
function finishDrag(e,cancelled){
  if(!activeDrag||e.pointerId!==activeDrag.pointerId)return;
  const d=activeDrag;
  clearActiveDrag();
  if(!d.started)return;
  suppressClickUntil=Date.now()+260;
  const st=boardCache.get(d.boardEl);
  const ctx=st?.ctx;
  if(!cancelled&&ctx&&d.hoverBtn){
    const toSq=d.hoverBtn.dataset.sq;
    if(d.targets.includes(toSq)){
      ctx.onMove(d.fromSq,toSq);
    }
  }
}
document.addEventListener('pointerup',e=>finishDrag(e,false));
document.addEventListener('pointercancel',e=>finishDrag(e,true));
window.addEventListener('blur',clearActiveDrag);

// Pawn promotion picker modal
let promoOpen=false,promoCallback=null;
function closePromoModal(){
  promoOpen=false;
  promoCallback=null;
  const el=$('promoModal');
  if(el)el.hidden=true;
  try{bridge?.onOverlayStateChanged?.(modalOpen)}catch(e){}
}
function isPromotionMove(game,from,to){
  return Boolean(game&&game.moves({square:from,verbose:true}).some(m=>m.to===to&&m.promotion));
}
function promptPromotion(color,onPick){
  const el=$('promoModal'),grid=$('promoGrid');
  if(!el||!grid){onPick('q');return}
  const setId=safePieceSet(o.pieceSet);
  const choices=[['q','Queen'],['r','Rook'],['b','Bishop'],['n','Knight']];
  grid.textContent='';
  choices.forEach(([code,label])=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='promo-btn';
    btn.setAttribute('aria-label',`Promote to ${label}`);
    const img=document.createElement('img');
    img.src=pieceAssetUrl(setId,color,code);
    img.alt='';
    img.decoding='async';
    btn.append(img);
    btn.onclick=()=>{
      const cb=promoCallback;
      closePromoModal();
      if(cb)cb(code);
    };
    grid.append(btn);
  });
  promoCallback=onPick;
  promoOpen=true;
  el.hidden=false;
  try{bridge?.onOverlayStateChanged?.(true)}catch(e){}
}
$('promoModal').onclick=e=>{if(e.target===$('promoModal'))closePromoModal()};

// Captured pieces and live material advantage renderer
const BASE_COUNTS={p:8,n:2,b:2,r:2,q:1};
const CAP_ORDER=['q','r','b','n','p'];
function renderCapturedBar(el,game,bottomColor){
  if(!el||!game)return;
  const counts={w:{p:0,n:0,b:0,r:0,q:0},b:{p:0,n:0,b:0,r:0,q:0}};
  const board=game.board();
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const sq=board[r][c];
      if(sq&&sq.type!=='k'&&counts[sq.color][sq.type]!==undefined){
        counts[sq.color][sq.type]++;
      }
    }
  }
  const capturedBy={w:[],b:[]};
  let matW=0,matB=0;
  CAP_ORDER.forEach(t=>{
    const missB=Math.max(0,BASE_COUNTS[t]-counts.b[t]);
    const missW=Math.max(0,BASE_COUNTS[t]-counts.w[t]);
    for(let k=0;k<missB;k++)capturedBy.w.push(t);
    for(let k=0;k<missW;k++)capturedBy.b.push(t);
    matW+=counts.w[t]*PIECE_VAL[t];
    matB+=counts.b[t]*PIECE_VAL[t];
  });
  const diff=matW-matB;
  const topColor=bottomColor==='b'?'w':'b';
  const setId=safePieceSet(o.pieceSet);
  const buildSide=(sideColor,lostColor,adv)=>{
    const list=capturedBy[sideColor];
    const imgs=list.map(t=>`<img class="cap-piece-img" src="${pieceAssetUrl(setId,lostColor,t)}" alt="" decoding="async">`).join('');
    const badge=adv>0?`<span class="cap-adv">+${adv}</span>`:'';
    return `<div class="cap-side"><div class="cap-pieces">${imgs}</div>${badge}</div>`;
  };
  const hasAny=capturedBy.w.length>0||capturedBy.b.length>0||diff!==0;
  el.hidden=!hasAny;
  if(!hasAny)return;
  const bottomAdv=bottomColor==='w'?diff:-diff;
  const topAdv=-bottomAdv;
  el.innerHTML=buildSide(bottomColor,topColor,bottomAdv)+buildSide(topColor,bottomColor,topAdv);
}

// Persistent 64-square DOM diffing board renderer (eliminates full DOM rebuilds on every tap)
const boardCache=new WeakMap();
function ensureBoardGrid(el){
  let st=boardCache.get(el);
  if(st)return st;
  const cells=[];
  const bySq=new Map();
  const frag=document.createDocumentFragment();
  for(let i=0;i<64;i++){
    const b=document.createElement('button');
    b.type='button';
    const pieceSlot=document.createElement('span');
    pieceSlot.className='p-slot';
    const rk=document.createElement('small');rk.className='rk';
    const fl=document.createElement('small');fl.className='fl';
    b.append(pieceSlot,rk,fl);
    b._idx=i;
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse')return;
      const ctx=st.ctx;
      if(!ctx)return;
      const sq=b.dataset.sq;
      const p=ctx.game.get(sq);
      if(!p||p.color!==ctx.game.turn())return;
      const targets=ctx.game.moves({square:sq,verbose:true}).map(m=>m.to);
      if(!targets.length)return;
      const rect=b.getBoundingClientRect();
      clearActiveDrag();
      activeDrag={
        pointerId:e.pointerId,
        boardEl:el,
        originBtn:b,
        hoverBtn:null,
        fromSq:sq,
        targets,
        startX:e.clientX,
        startY:e.clientY,
        size:Math.max(36,rect.width*0.96),
        imgSrc:pieceAssetUrl(o.pieceSet,p.color,p.type),
        started:false
      };
    });
    b.onclick=()=>{
      if(Date.now()<suppressClickUntil)return;
      const ctx=st.ctx;
      if(!ctx)return;
      const sq=b.dataset.sq;
      if(ctx.to.includes(sq)){ctx.onMove(ctx.sel,sq);return}
      const p=ctx.game.get(sq);
      const nextSel=p&&p.color===ctx.game.turn()?sq:null;
      if(nextSel&&nextSel!==ctx.sel)playSelectSound();
      draw(el,ctx.game,ctx.flip,ctx.onMove,nextSel,null,ctx.customArrows);
    };
    cells.push({b,pieceSlot,rk,fl,pieceKey:'',bg:'',rkTxt:'',flTxt:''});
    frag.append(b);
  }
  el.textContent='';
  el.append(frag);
  st={cells,bySq,ctx:null};
  boardCache.set(el,st);
  return st;
}

function draw(el,game,flip,onMove,sel,animMove,customArrows){
  const st=ensureBoardGrid(el);
  const effectiveFlip=o.flip?!flip:flip;
  const [L,D]=getBoardColors();
  const last=game.history({verbose:true}).pop();
  const to=sel?game.moves({square:sel,verbose:true}).map(m=>m.to):[];
  const inCheck=Boolean(o.check&&game.in_check());
  const turn=game.turn();
  const pStyleKey=safePieceSet(o.pieceSet);

  st.ctx={game,flip,onMove,sel,to,customArrows};
  st.bySq.clear();

  for(let i=0;i<64;i++){
    const cell=st.cells[i];
    const n=effectiveFlip?63-i:i;
    const f=n&7;
    const r=8-(n>>3);
    const sq='abcdefgh'[f]+r;
    const p=game.get(sq);
    const b=cell.b;

    if(b.dataset.sq!==sq)b.dataset.sq=sq;
    st.bySq.set(sq,b);

    const bg=((f+r)&1)?D:L;
    if(cell.bg!==bg){b.style.backgroundColor=bg;cell.bg=bg}

    const pk=p?`${p.color}${p.type}|${pStyleKey}`:'';
    if(cell.pieceKey!==pk){
      cell.pieceKey=pk;
      cell.pieceSlot.innerHTML=p?getPieceSvg(p.color,p.type):'';
    }
    b.classList.toggle('has-piece',Boolean(p&&p.color===turn));

    b.classList.toggle('sel',sq===sel);
    b.classList.toggle('dot',Boolean(o.dots&&to.includes(sq)));
    b.classList.toggle('last',Boolean(o.last&&last&&(last.from===sq||last.to===sq)));
    b.classList.toggle('chk',Boolean(inCheck&&p&&p.type==='k'&&p.color===turn));

    const rkTxt=(o.coords&&i%8===0)?String(r):'';
    if(cell.rkTxt!==rkTxt){cell.rk.textContent=rkTxt;cell.rkTxt=rkTxt}
    const flTxt=(o.coords&&i>55)?'abcdefgh'[f]:'';
    if(cell.flTxt!==flTxt){cell.fl.textContent=flTxt;cell.flTxt=flTxt}

    b.setAttribute('aria-label',p?`${sq} ${p.color}${p.type}`:sq);
  }

  if(animMove){
    animatePieceMove(el,animMove.from,animMove.to,effectiveFlip);
    if(animMove.flags&&animMove.flags.includes('k')){
      const rank=animMove.color==='w'?'1':'8';
      animatePieceMove(el,'h'+rank,'f'+rank,effectiveFlip);
    }else if(animMove.flags&&animMove.flags.includes('q')){
      const rank=animMove.color==='w'?'1':'8';
      animatePieceMove(el,'a'+rank,'d'+rank,effectiveFlip);
    }
  }

  const arrowList=[];
  if(o.last&&last)arrowList.push({from:last.from,to:last.to,color:'#e5ae43',opacity:0.6});
  if(Array.isArray(customArrows))arrowList.push(...customArrows);
  drawArrows(el,arrowList,effectiveFlip);
}

// Fast tactical move suggestion using chess.js
function findSuggestedMove(game,mode){
  const moves=game.moves({verbose:true});
  if(!moves.length)return null;
  const mate=moves.find(m=>m.san.includes('#'));
  if(mate)return mate;
  if(mode==='mate')return moves[0];
  const center=new Set(['d4','e4','d5','e5']);
  let best=null,bestScore=-1e9;
  for(const m of moves){
    game.move(m);
    const allowsMate=mateIn1(game);
    const givesCheck=game.in_check();
    let oppMaxCap=0;
    if(!allowsMate){
      const replies=game.moves({verbose:true});
      for(const r of replies){
        if(r.captured){
          const v=PIECE_VAL[r.captured]||0;
          if(v>oppMaxCap)oppMaxCap=v;
        }
      }
    }
    game.undo();
    let score=allowsMate?-1000:0;
    if(m.captured)score+=(PIECE_VAL[m.captured]||0)*10;
    score-=oppMaxCap*8;
    if(givesCheck)score+=4;
    if(center.has(m.to))score+=2;
    if(m.flags.includes('k')||m.flags.includes('q'))score+=3;
    if(m.piece==='p'&&'d4e4d5e5'.includes(m.to))score+=1;
    if(score>bestScore){bestScore=score;best=m}
  }
  return best;
}

function setMsgTone(boxId,tone){
  const el=$(boxId);
  if(!el)return;
  el.classList.remove('is-ok','is-bad','is-hint');
  if(tone)el.classList.add(tone);
}

const mateIn1=x=>x.moves().some(m=>m.includes('#'));

function updateHomeSummaries(){
  const ls=$('homeLaunchSub');
  if(ls){
    const tc=Number(o.timeControl)||0;
    const tcLabel=tc>0?`${tc/60}+0`:'Untimed';
    ls.textContent=`${o.level} \u00b7 ${tcLabel}`;
  }
  const count=Object.keys(db.games||{}).length;
  const ss=$('homeStatsSub');
  if(ss)ss.textContent=count>0?`${count} saved games`:'Ratings and daily breakdown';
  const pg=$('homePulseGames');
  if(pg)pg.textContent=String(count);
  const rapid=db.stats?.chess_rapid?.last?.rating;
  const pr=$('homePulseRapid');
  if(pr)pr.textContent=rapid?String(rapid):'-';
  const blitz=db.stats?.chess_blitz?.last?.rating;
  const pb=$('homePulseBlitz');
  if(pb)pb.textContent=blitz?String(blitz):'-';
}

// Evil Twin bot + countdown time controls + move replay + send to Roast
let t,timer,twinArrows=[],twinClockTimer=null,twinElapsedSec=0,twinFlip=false;
let twinPlayerSec=0,twinBotSec=0,twinLowWarned=false,twinFlagged=false;
let twinViewPly=null; // null = live game, number = viewing historical ply 0..history.length

function formatClock(sec){
  const sSafe=Math.max(0,Math.floor(sec));
  const m=Math.floor(sSafe/60);
  return String(m).padStart(2,'0')+':'+String(sSafe%60).padStart(2,'0');
}
function updateTwinClockDisplay(){
  const el=$('twinClock');
  if(!el)return;
  const tc=Number(o.timeControl)||0;
  if(tc>0){
    const showSec=t&&t.turn()===o.side?twinPlayerSec:twinBotSec;
    el.textContent=formatClock(showSec);
    el.classList.toggle('is-low',t&&t.turn()===o.side&&twinPlayerSec<=20&&!twinFlagged&&!t.game_over());
  }else{
    el.textContent=formatClock(twinElapsedSec);
    el.classList.remove('is-low');
  }
}
function syncTimeControlButtons(){
  const bar=$('twinTimeBar');
  if(!bar)return;
  bar.querySelectorAll('button[data-tc]').forEach(btn=>{
    btn.setAttribute('aria-selected',String(btn.dataset.tc===safeTimeControl(o.timeControl)));
  });
}
const twinTimeBar=$('twinTimeBar');
if(twinTimeBar){
  twinTimeBar.querySelectorAll('button[data-tc]').forEach(btn=>{
    btn.onclick=()=>{
      o.timeControl=safeTimeControl(btn.dataset.tc);
      saveStore('opts',o);
      syncTimeControlButtons();
      playTick();
      if(twinReady)$('new').onclick();
    };
  });
  syncTimeControlButtons();
}

function stopTwinClock(){if(twinClockTimer){clearInterval(twinClockTimer);twinClockTimer=null}}
function startTwinClockIfActive(){
  stopTwinClock();
  if(!t||t.game_over()||twinFlagged||activeTab!=='twin')return;
  twinClockTimer=setInterval(()=>{
    if(!t||t.game_over()||twinFlagged||activeTab!=='twin'){stopTwinClock();return}
    const tc=Number(o.timeControl)||0;
    if(tc>0){
      if(t.turn()===o.side){
        twinPlayerSec=Math.max(0,twinPlayerSec-1);
        if(twinPlayerSec<=20&&twinPlayerSec>0&&!twinLowWarned){
          twinLowWarned=true;
          playCueSound('lowtime');
          haptic('check');
        }
        if(twinPlayerSec===0){
          twinFlagged=true;
          stopTwinClock();
          setMsgTone('m3Box','is-bad');
          $('m3').textContent='Time expired. The twin wins on time.';
          updateTwinStatus();
          playCueSound('defeat');
          haptic('error');
        }
      }else{
        twinBotSec=Math.max(0,twinBotSec-1);
        if(twinBotSec===0){
          twinFlagged=true;
          stopTwinClock();
          setMsgTone('m3Box','is-ok');
          $('m3').textContent='Twin ran out of time. You win on time.';
          updateTwinStatus();
          playCueSound('victory');
          haptic('solve');
        }
      }
    }else{
      twinElapsedSec++;
    }
    updateTwinClockDisplay();
  },1000);
}

function getDisplayedTwinGame(){
  if(!t)return null;
  if(twinViewPly===null)return t;
  const hist=t.history();
  const clamped=Math.max(0,Math.min(hist.length,twinViewPly));
  const snap=new Chess();
  for(let k=0;k<clamped;k++)snap.move(hist[k]);
  return snap;
}

function renderTwinMoveStrip(){
  const strip=$('twinMoveStrip'),prevBtn=$('twinPrevBtn'),nextBtn=$('twinNextBtn'),roastBtn=$('twinRoastBtn');
  if(!strip||!t)return;
  const hist=t.history();
  const total=hist.length;
  const curPly=twinViewPly===null?total:twinViewPly;
  if(prevBtn)prevBtn.disabled=curPly<=0;
  if(nextBtn)nextBtn.disabled=twinViewPly===null||curPly>=total;
  if(roastBtn)roastBtn.disabled=total===0;

  if(total===0){
    strip.innerHTML='<span class="replay-empty">No moves yet</span>';
    return;
  }
  const frag=document.createDocumentFragment();
  hist.forEach((san,idx)=>{
    if(idx%2===0){
      const num=document.createElement('span');
      num.className='replay-num';
      num.textContent=(Math.floor(idx/2)+1)+'.';
      frag.append(num);
    }
    const chip=document.createElement('button');
    chip.type='button';
    chip.className='replay-chip'+(idx+1===curPly?' is-active':'');
    chip.textContent=san;
    chip.onclick=()=>{
      playTick();
      twinViewPly=(idx+1===total)?null:idx+1;
      twinDraw(null);
    };
    frag.append(chip);
  });
  strip.textContent='';
  strip.append(frag);
  const activeChip=strip.querySelector('.replay-chip.is-active');
  if(activeChip&&typeof activeChip.scrollIntoView==='function'){
    activeChip.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}

if($('twinPrevBtn'))$('twinPrevBtn').onclick=()=>{
  if(!t)return;
  const total=t.history().length;
  const cur=twinViewPly===null?total:twinViewPly;
  if(cur<=0)return;
  playTick();
  twinViewPly=cur-1;
  twinDraw(null);
};
if($('twinNextBtn'))$('twinNextBtn').onclick=()=>{
  if(!t||twinViewPly===null)return;
  const total=t.history().length;
  playTick();
  twinViewPly=(twinViewPly+1>=total)?null:twinViewPly+1;
  twinDraw(null);
};
if($('twinFlipBtn'))$('twinFlipBtn').onclick=()=>{
  if(!t)return;
  playTick();
  twinFlip=!twinFlip;
  twinDraw(null);
};
if($('twinRoastBtn'))$('twinRoastBtn').onclick=()=>{
  if(!t||!t.history().length)return;
  playTick();
  $('pgn').value=t.pgn();
  $('roastChecklist').hidden=true;
  setRoastBoxTone('is-hint');
  $('m2').textContent='Game loaded. Tap Analyze Game to roast it.';
  updateRoastPgnMeta();
  switchTab('roast');
};

function updateTwinStatus(){
  if(!t)return;
  const viewGame=getDisplayedTwinGame();
  const isBlack=viewGame.turn()==='b';
  $('twinTurnDot').classList.toggle('is-black',isBlack);
  const yourTurn=t.turn()===o.side;
  const isOver=t.game_over()||twinFlagged;
  $('twinTurnText').textContent=twinViewPly!==null?'Replay':isOver?'Over':yourTurn?'Your move':'Thinking';
  $('twinMoveCount').textContent='M'+(Math.floor(viewGame.history().length/2)+1);
  const lb=$('twinLevelBadge');
  lb.textContent=o.level;
  lb.className='tag'+(o.level==='Hard'?' is-hot':o.level==='Normal'?' is-gold':'');
  updateTwinClockDisplay();
  renderCapturedBar($('twinCapBar'),viewGame,twinFlip?'b':'w');
  renderTwinMoveStrip();
}

function twinDraw(animMove){
  if(!t)return;
  const viewGame=getDisplayedTwinGame();
  const viewingHistory=twinViewPly!==null;
  updateTwinStatus();
  const commitTwinMove=(from,to,promo)=>{
    if(viewingHistory||twinFlagged||t.turn()!==o.side)return;
    const mv=t.move({from,to,promotion:promo||'q'});
    if(!mv)return;
    twinArrows=[];
    sound(mv,t);
    setMsgTone('m3Box','');
    twinDraw(mv);
    if(t.game_over()){end();return}
    wait();
  };
  draw($('b2'),viewGame,twinFlip,(from,to)=>{
    if(viewingHistory||twinFlagged||t.turn()!==o.side)return;
    if(isPromotionMove(t,from,to)){
      promptPromotion(t.turn(),code=>commitTwinMove(from,to,code));
      return;
    }
    commitTwinMove(from,to,'q');
  },null,viewingHistory?null:animMove,viewingHistory?[]:twinArrows);
}
function wait(){clearTimeout(timer);timer=setTimeout(()=>{if(twinFlagged)return;const mv=bot();twinDraw(mv)},+o.delay)}
function bot(){
  if(t.game_over()||twinFlagged){if(t.game_over())end();return null}
  const ms=t.moves({verbose:true}),any=a=>a[Math.random()*a.length|0];
  const safe=ms.filter(m=>{t.move(m);const bad=mateIn1(t);t.undo();return!bad});
  const best=safe.filter(m=>m.captured).sort((a,b)=>PIECE_VAL[b.captured]-PIECE_VAL[a.captured])[0];
  const mate=ms.find(m=>m.san.includes('#')),wing=ms.filter(m=>m.piece==='p'&&'abgh'.includes(m.from[0])),cap=ms.filter(m=>m.captured);
  const m=mate||(t.history().length<12&&wing.length&&Math.random()<.6?any(wing):cap.length&&Math.random()<.8?any(cap):any(ms));
  const pick=mate||(o.level==='Easy'?any(ms):o.level==='Hard'?best||any(safe.length?safe:ms):m);
  const played=t.move(pick);
  twinArrows=[];
  twinViewPly=null;
  sound(played,t);
  $('m3').textContent='Twin played '+pick.san+'.';
  setMsgTone('m3Box','');
  if(t.game_over())end();
  return played;
}
function end(){
  stopTwinClock();
  twinViewPly=null;
  const lost=t.turn()===o.side;
  const isMate=t.in_checkmate();
  setMsgTone('m3Box',isMate?(lost?'is-bad':'is-ok'):'is-hint');
  $('m3').textContent=isMate?(lost?'Checkmate. The twin got you.':'Checkmate. You win.'):'Draw.';
  updateTwinStatus();
  setTimeout(()=>{
    if(isMate){playCueSound(lost?'defeat':'victory');haptic(lost?'error':'solve')}
    else{playCueSound('draw');haptic('end')}
  },160);
}
$('new').onclick=()=>{
  clearTimeout(timer);
  t=new Chess();
  twinReady=true;
  twinArrows=[];
  twinViewPly=null;
  twinFlip=o.side==='b';
  twinElapsedSec=0;
  twinFlagged=false;
  twinLowWarned=false;
  const tc=Number(o.timeControl)||0;
  twinPlayerSec=tc;
  twinBotSec=tc;
  updateTwinClockDisplay();
  setMsgTone('m3Box','');
  $('m3').textContent='Your move. Punish early wing pawns.';
  twinDraw();
  startTwinClockIfActive();
  if(o.side==='b')wait();
};
$('undo').onclick=()=>{
  clearTimeout(timer);
  if(!t||!t.history().length)return;
  playTick();
  twinViewPly=null;
  twinFlagged=false;
  twinArrows=[];
  t.undo();
  if(t.turn()!==o.side)t.undo();
  setMsgTone('m3Box','');
  $('m3').textContent='Move undone.';
  twinDraw();
  startTwinClockIfActive();
  if(t.turn()!==o.side)wait();
};
$('suggest').onclick=()=>{
  if(!t||t.game_over()||twinFlagged){$('m3').textContent='Start a new game first.';return}
  if(twinViewPly!==null){twinViewPly=null}
  if(t.turn()!==o.side){$('m3').textContent='Wait for the twin to move.';return}
  const best=findSuggestedMove(t,'safe');
  if(!best){$('m3').textContent='No legal moves found.';return}
  playTick();
  twinArrows=[{from:best.from,to:best.to,color:'#26c26f',opacity:0.95}];
  setMsgTone('m3Box','is-hint');
  $('m3').textContent=`Suggested: ${best.san} (${best.from} to ${best.to}).`;
  twinDraw();
};

// Gemini coaching bridge via native Firebase AI Logic (no API key in app or assets)
let aiSeq=0;
const aiTargets=new Map();
function setRoastBoxTone(tone){
  const box=$('m2Box');
  if(!box)return;
  box.classList.remove('is-ok','is-bad','is-hint','is-loading');
  if(tone)box.classList.add(tone);
}
function updateRoastPgnMeta(){
  const meta=$('roastPgnMeta');
  const ta=$('pgn');
  if(!meta||!ta)return;
  const v=ta.value.trim();
  if(!v){
    meta.textContent='Share from Chess.com or paste below';
    return;
  }
  const moveMatches=v.match(/\b\d+\./g);
  const count=moveMatches?moveMatches.length:0;
  meta.textContent=count>0?`${count} moves loaded`:`${v.length} chars loaded`;
}
$('pgn').addEventListener('input',updateRoastPgnMeta);

function ask(out,prompt){
  const isRoast=out===$('m2');
  if(!bridge||typeof bridge.askGemini!=='function'){
    if(isRoast)setRoastBoxTone('is-bad');
    out.textContent='Coaching is available inside the Android app.';
    return;
  }
  const reqId='ai_'+(++aiSeq);
  aiTargets.set(reqId,out);
  if(isRoast)setRoastBoxTone('is-loading');
  out.textContent='Analyzing...';
  try{bridge.askGemini(reqId,String(prompt).slice(0,12000))}
  catch(e){
    aiTargets.delete(reqId);
    if(isRoast)setRoastBoxTone('is-bad');
    out.textContent='No answer this time. Try again.';
  }
}
window.__cookedAiChunk=(reqId,text)=>{const out=aiTargets.get(reqId);if(out)out.textContent=text};
window.__cookedAiDone=(reqId,text)=>{
  const out=aiTargets.get(reqId);
  if(out){
    out.textContent=text;
    if(out===$('m2'))setRoastBoxTone('is-ok');
    aiTargets.delete(reqId);
  }
};
window.__cookedAiError=(reqId,msg)=>{
  const out=aiTargets.get(reqId);
  if(out){
    out.textContent=msg||'No answer this time. Try again.';
    if(out===$('m2'))setRoastBoxTone('is-bad');
    aiTargets.delete(reqId);
  }
};

const style='You coach a beginner rated about 500. Plain words, under 120 words, no em dashes, no markdown. Only state things you can verify from the moves. Give one lesson.';
$('go').onclick=()=>{
  const v=$('pgn').value.trim();
  if(!v){setRoastBoxTone('is-bad');$('m2').textContent='Paste a PGN first.';return}
  const c=new Chess();
  if(!c.load_pgn(v,{sloppy:true})){setRoastBoxTone('is-bad');$('m2').textContent='That PGN did not load. Copy the whole game again.';return}
  $('roastChecklist').hidden=true;
  const player=o.user||'TheSilentAchiever';
  ask($('m2'),`${style} Roast the chess, playfully, never the person. The player is ${player} if named. Game:\n${v.slice(0,6000)}`);
};
$('clearPgn').onclick=()=>{
  $('pgn').value='';
  $('roastChecklist').hidden=false;
  setRoastBoxTone('');
  $('m2').textContent='Paste a PGN above or share from Chess.com, then tap Analyze Game.';
  updateRoastPgnMeta();
};
$('coach').onclick=()=>{
  if(!t||!t.history().length){$('m3').textContent='Make a move first.';return}
  ask($('m3'),`${style} I am ${o.side==='w'?'White':'Black'} against a bot. Comment on my play. Current FEN: ${t.fen()}. Moves: ${t.pgn()}`);
};

function pasteInto(el,msgEl,label){
  const donePaste=text=>{
    el.value=text;
    msgEl.textContent=label+' pasted.';
    if(el===$('pgn')){
      $('roastChecklist').hidden=true;
      setRoastBoxTone('is-hint');
      updateRoastPgnMeta();
    }
  };
  if(bridge&&typeof bridge.readClipboard==='function'){
    const text=bridge.readClipboard();
    if(text){donePaste(text);return}
    msgEl.textContent='Clipboard is empty.';
    return;
  }
  if(navigator.clipboard?.readText){
    navigator.clipboard.readText().then(text=>{
      if(text)donePaste(text);
      else msgEl.textContent='Clipboard is empty.';
    },()=>{msgEl.textContent='Long-press inside the box and tap Paste.'});
  }else{
    msgEl.textContent='Long-press inside the box and tap Paste.';
  }
}
$('pastePgn').onclick=()=>pasteInto($('pgn'),$('m2'),'PGN');
$('pasteJson').onclick=()=>pasteInto($('json'),$('m4'),'Data');

function buildPgnFromStoredGame(g){
  if(!g||!g.p)return'';
  const me=o.user||'Player';
  const opp=g.o||'Opponent';
  const white=g.s==='w'?me:opp;
  const black=g.s==='b'?me:opp;
  const res=g.r==='win'?(g.s==='w'?'1-0':'0-1'):(['checkmated','timeout','resigned','abandoned'].includes(g.r)?(g.s==='w'?'0-1':'1-0'):'1/2-1/2');
  return `[White "${white}"]\n[Black "${black}"]\n[Result "${res}"]\n\n${g.p}`;
}

function loadGameIntoRoast(pgnText,statusMsg){
  $('pgn').value=pgnText;
  $('roastChecklist').hidden=true;
  setRoastBoxTone('is-hint');
  $('m2').textContent=statusMsg||'Game loaded. Tap Analyze Game to roast it.';
  updateRoastPgnMeta();
  haptic('select');
  switchTab('roast');
}

function handleIncomingPgn(rawPayload){
  let data=null;
  if(typeof rawPayload==='string'){
    try{data=JSON.parse(rawPayload)}catch(e){data={kind:'pgn',text:rawPayload}}
  }else if(rawPayload&&typeof rawPayload==='object'){
    data=rawPayload;
  }
  if(!data)return;
  if(data.kind==='link'&&data.gameId){
    const targetId=String(data.gameId);
    const match=Object.values(db.games||{}).find(g=>g.u&&String(g.u).includes(targetId));
    if(match&&match.p){
      loadGameIntoRoast(buildPgnFromStoredGame(match),'Matched game from Chess.com link. Tap Analyze Game.');
      return;
    }
    switchTab('roast');
    setRoastBoxTone('is-hint');
    $('roastChecklist').hidden=false;
    $('m2').textContent='Chess.com shared a link only. In Chess.com, choose Share > PGN (or sync Wrapped Stats first and tap Roast).';
    updateRoastPgnMeta();
    return;
  }
  const text=String(data.text||'').trim();
  if(!text)return;
  loadGameIntoRoast(text,'PGN pasted from share. Tap Analyze Game to roast it.');
}
window.__cookedIncomingPgn=handleIncomingPgn;

// Wrapped sub-tabs (lazy render only active pane)
let wrappedTab='overview';
const wrappedPanes={
  overview:['wrappedSegOverview','wrappedOverviewPane'],
  activity:['wrappedSegActivity','wrappedActivityPane'],
  perf:['wrappedSegPerf','wrappedPerfPane']
};
function setWrappedTab(key){
  wrappedTab=key;
  for(const k in wrappedPanes){
    const [btnId,paneId]=wrappedPanes[k];
    $(btnId).setAttribute('aria-selected',String(k===key));
    $(paneId).hidden=k!==key;
  }
  show();
}
$('wrappedSegOverview').onclick=()=>setWrappedTab('overview');
$('wrappedSegActivity').onclick=()=>setWrappedTab('activity');
$('wrappedSegPerf').onclick=()=>setWrappedTab('perf');

function isLossResult(r){return ['checkmated','timeout','resigned','abandoned','lose','insufficient'].includes(r)}

function formatRelativeTime(sec){
  if(!sec)return'';
  const diff=Math.max(0,Math.floor(Date.now()/1000-sec));
  if(diff<60)return'Just now';
  if(diff<3600)return Math.floor(diff/60)+'m ago';
  if(diff<86400)return Math.floor(diff/3600)+'h ago';
  if(diff<86400*7)return Math.floor(diff/86400)+'d ago';
  try{return new Date(sec*1000).toLocaleDateString([],{month:'short',day:'numeric'})}catch(e){return''}
}

function renderRecentGames(){
  const host=$('recentGamesList');
  if(!host)return;
  const list=Object.values(db.games||{}).filter(g=>g&&g.t).sort((a,b)=>b.t-a.t).slice(0,5);
  host.textContent='';
  if(!list.length){
    const empty=document.createElement('div');
    empty.className='surface-box';
    const p=document.createElement('p');
    p.className='msg msg-compact';
    p.textContent='No synced games yet. Tap Sync above to load your latest Chess.com games.';
    empty.append(p);
    host.append(empty);
    return;
  }
  const frag=document.createDocumentFragment();
  list.forEach(g=>{
    const isWin=g.r==='win';
    const isLoss=isLossResult(g.r);
    const row=document.createElement('div');
    row.className='recent-game-row';

    const left=document.createElement('div');
    left.className='rg-left';

    const badge=document.createElement('span');
    badge.className='rg-badge '+(isWin?'is-win':isLoss?'is-loss':'is-draw');
    badge.textContent=isWin?'W':isLoss?'L':'D';

    const meta=document.createElement('div');
    meta.className='rg-meta';
    const title=document.createElement('span');
    title.className='rg-title';
    const tcName=g.c?g.c.charAt(0).toUpperCase()+g.c.slice(1):'Game';
    title.textContent=g.o?`vs ${g.o}`:`${tcName} ${isWin?'win':isLoss?'loss':'draw'}`;
    const sub=document.createElement('span');
    sub.className='rg-sub';
    const parts=[tcName];
    if(g.e)parts.push(String(g.e));
    if(g.r&&!isWin)parts.push(g.r);
    const rel=formatRelativeTime(g.t);
    if(rel)parts.push(rel);
    sub.textContent=parts.join(' \u00b7 ');
    meta.append(title,sub);
    left.append(badge,meta);

    const btn=document.createElement('button');
    btn.type='button';
    btn.className='rg-roast-btn';
    btn.textContent='Roast';
    btn.disabled=!g.p;
    btn.onclick=()=>{
      const pgn=buildPgnFromStoredGame(g);
      if(!pgn)return;
      loadGameIntoRoast(pgn,'Latest game loaded. Tap Analyze Game to roast it.');
    };

    row.append(left,btn);
    frag.append(row);
  });
  host.append(frag);
}

function formatRecord(rec){
  if(!rec)return'Tap Sync to load';
  return `${rec.win||0}W ${rec.loss||0}L ${rec.draw||0}D`;
}

function renderHighlights(){
  const hlGrid=$('highlights');
  if(!hlGrid)return;
  const rapid=db.stats?.chess_rapid;
  const blitz=db.stats?.chess_blitz;
  const bullet=db.stats?.chess_bullet;
  const allGames=Object.values(db.games||{}).filter(g=>g&&g.t).sort((a,b)=>b.t-a.t);
  let wins=0,losses=0,draws=0;
  allGames.forEach(g=>{
    if(g.r==='win')wins++;
    else if(isLossResult(g.r))losses++;
    else draws++;
  });
  const total=allGames.length;
  const winRate=total>0?Math.round((wins/total)*100)+'%':'-';
  const last10=allGames.slice(0,10);
  let l10W=0,l10L=0,l10D=0;
  last10.forEach(g=>{
    if(g.r==='win')l10W++;
    else if(isLossResult(g.r))l10L++;
    else l10D++;
  });
  const cards=[
    {title:'Rapid',val:rapid?.last?.rating?String(rapid.last.rating):'-',sub:formatRecord(rapid?.record),icon:ICONS.clock},
    {title:'Blitz',val:blitz?.last?.rating?String(blitz.last.rating):'-',sub:formatRecord(blitz?.record),icon:ICONS.bolt},
    {title:'Bullet',val:bullet?.last?.rating?String(bullet.last.rating):'-',sub:formatRecord(bullet?.record),icon:ICONS.alert},
    {title:'Win rate',val:winRate,sub:total>0?`${wins}W ${losses}L ${draws}D`:'Sync to compute',icon:ICONS.shield},
    {title:'Recent form',val:last10.length>0?`${l10W}W ${l10L}L`:'-',sub:last10.length>0?`Last ${last10.length} games (${l10D}D)`:'No games synced yet',icon:ICONS.target,wide:true}
  ];
  hlGrid.textContent='';
  const frag=document.createDocumentFragment();
  cards.forEach(item=>{
    const card=document.createElement('div');
    card.className='bento-card'+(item.wide?' is-wide':'');
    const top=document.createElement('div');
    top.className='bento-top';
    const tEl=document.createElement('span');
    tEl.className='bento-title';
    tEl.textContent=item.title;
    top.append(tEl);
    const svgWrap=document.createElement('span');
    svgWrap.innerHTML=`<svg class="bento-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg>`;
    if(svgWrap.firstChild)top.append(svgWrap.firstChild);
    const vEl=document.createElement('div');
    vEl.className='bento-val';
    vEl.textContent=item.val;
    const sEl=document.createElement('div');
    sEl.className='bento-sub';
    sEl.textContent=item.sub;
    card.append(top,vEl,sEl);
    frag.append(card);
  });
  hlGrid.append(frag);
}

let db={games:{},stats:null,at:0};
try{db=JSON.parse(localStorage.getItem('games'))||db}catch(e){}
function formatSyncTime(ts){
  if(!ts)return'';
  try{return new Date(ts).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
  catch(e){return new Date(ts).toDateString()}
}

function updateWrappedOverview(){
  const allCount=Object.keys(db.games||{}).length;
  $('wrappedKpiGames').textContent=String(allCount);
  const rapid=db.stats?.chess_rapid?.last?.rating;
  $('wrappedKpiRapid').textContent=rapid?String(rapid):'-';
  const blitz=db.stats?.chess_blitz?.last?.rating;
  if($('wrappedKpiBlitz'))$('wrappedKpiBlitz').textContent=blitz?String(blitz):'-';
  $('wrappedYearTitle').textContent=`Rating Progress (${new Date().getFullYear()})`;
}

function renderProgressChart(){
  const host=$('wrappedProgressChart');
  const meta=$('chartMeta');
  if(!host)return;
  const games=Object.values(db.games||{}).filter(x=>typeof x.e==='number'&&x.e>0&&x.t).sort((a,b)=>a.t-b.t);
  if(games.length<2){
    meta.textContent='No data';
    host.innerHTML='<p class="chart-empty">Sync Chess.com to plot rating history.</p>';
    return;
  }
  const step=Math.max(1,Math.ceil(games.length/16));
  const pts=[];
  for(let k=0;k<games.length;k+=step)pts.push(games[k]);
  if(pts[pts.length-1]!==games[games.length-1])pts.push(games[games.length-1]);

  const minR=Math.min(...pts.map(p=>p.e));
  const maxR=Math.max(...pts.map(p=>p.e));
  const span=Math.max(20,maxR-minR);
  const W=320,H=124,padL=34,padR=12,padT=14,padB=22;
  const innerW=W-padL-padR,innerH=H-padT-padB;
  const coords=pts.map((p,idx)=>({
    x:padL+(idx/(pts.length-1))*innerW,
    y:padT+innerH-((p.e-minR)/span)*innerH
  }));
  const linePath=coords.map((c,idx)=>(idx?'L':'M')+c.x.toFixed(1)+' '+c.y.toFixed(1)).join(' ');
  const lastC=coords[coords.length-1];
  const areaPath=`${linePath} L${lastC.x.toFixed(1)} ${(padT+innerH).toFixed(1)} L${coords[0].x.toFixed(1)} ${(padT+innerH).toFixed(1)} Z`;
  const fmt=ts=>{try{return new Date(ts*1000).toLocaleDateString([],{month:'short',day:'numeric'})}catch(e){return''}};
  meta.textContent=`${minR}-${maxR} (${games.length})`;
  host.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating progress chart"><defs><linearGradient id="cpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#41bd78" stop-opacity="0.28"/><stop offset="100%" stop-color="#41bd78" stop-opacity="0.0"/></linearGradient></defs><line x1="${padL}" y1="${padT}" x2="${W-padR}" y2="${padT}" stroke="#29312c"/><line x1="${padL}" y1="${padT+innerH/2}" x2="${W-padR}" y2="${padT+innerH/2}" stroke="#212824" stroke-dasharray="3 3"/><line x1="${padL}" y1="${padT+innerH}" x2="${W-padR}" y2="${padT+innerH}" stroke="#29312c"/><text x="${padL-6}" y="${padT+4}" fill="#7f8c84" font-size="9.5" text-anchor="end">${maxR}</text><text x="${padL-6}" y="${padT+innerH+3}" fill="#7f8c84" font-size="9.5" text-anchor="end">${minR}</text><path d="${areaPath}" fill="url(#cpFill)"/><path d="${linePath}" fill="none" stroke="#41bd78" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${lastC.x.toFixed(1)}" cy="${lastC.y.toFixed(1)}" r="3.5" fill="#41bd78" stroke="#171b19" stroke-width="1.5"/><text x="${padL}" y="${H-5}" fill="#7f8c84" font-size="9.5">${fmt(pts[0].t)}</text><text x="${W-padR}" y="${H-5}" fill="#7f8c84" font-size="9.5" text-anchor="end">${fmt(pts[pts.length-1].t)}</text></svg>`;
}

function renderPerfBars(){
  const host=$('perfRatings');
  if(!host)return;
  const rows=[
    ['Rapid',db.stats?.chess_rapid?.last?.rating,''],
    ['Blitz',db.stats?.chess_blitz?.last?.rating,'is-gold'],
    ['Bullet',db.stats?.chess_bullet?.last?.rating,'is-hot'],
    ['Daily',db.stats?.chess_daily?.last?.rating,'']
  ].filter(r=>typeof r[1]==='number'&&r[1]>0);
  host.textContent='';
  if(!rows.length){
    const p=document.createElement('p');p.className='msg msg-compact';p.textContent='Sync Chess.com to load live ratings.';
    host.append(p);return;
  }
  const top=Math.max(1000,...rows.map(r=>r[1]));
  const frag=document.createDocumentFragment();
  rows.forEach(([label,val,cls])=>{
    const row=document.createElement('div');row.className='perf-row';
    row.innerHTML=`<div class="perf-row-top"><span>${label}</span><span>${val}</span></div><div class="perf-track"><div class="perf-fill ${cls}" style="width:${Math.max(6,Math.min(100,(val/top)*100))}%"></div></div>`;
    frag.append(row);
  });
  host.append(frag);
}

function renderDaysList(){
  const box=$('days');
  box.textContent='';
  const frag=document.createDocumentFragment();
  if(db.stats){
    const card=document.createElement('div');card.className='day-card';
    card.innerHTML=`<div class="day-card-top"><span class="day-title">Live ratings</span><span class="day-record">${['rapid','blitz','bullet','daily'].map(k=>db.stats['chess_'+k]?.last?.rating??'-').join(' / ')}</span></div><p class="day-desc">Rapid / blitz / bullet / daily</p>`;
    frag.append(card);
  }
  const days={},all=Object.values(db.games).sort((a,b)=>b.t-a.t);
  for(const x of all){
    const k=new Date(x.t*1000).toDateString(),d=days[k]||(days[k]={n:0,w:0,l:0,d:0,bullet:0,why:{},rate:{}});
    d.n++;
    if(x.r==='win')d.w++;else if(['checkmated','timeout','resigned','abandoned'].includes(x.r)){d.l++;d.why[x.r]=(d.why[x.r]||0)+1}else d.d++;
    if(x.c==='bullet')d.bullet++;
    d.rate[x.c]??=x.e;
  }
  for(const[k,d]of Object.entries(days).slice(0,30)){
    const why=Object.entries(d.why).sort((a,b)=>b[1]-a[1])[0]?.[0];
    const total=Math.max(1,d.n);
    const c=document.createElement('div');c.className='day-card';
    c.innerHTML=`<div class="day-card-top"><span class="day-title">${k}</span><span class="day-record">${d.w}W ${d.l}L ${d.d}D</span></div><div class="day-bar">${d.w?`<span class="seg-w" style="width:${d.w/total*100}%"></span>`:''}${d.d?`<span class="seg-d" style="width:${d.d/total*100}%"></span>`:''}${d.l?`<span class="seg-l" style="width:${d.l/total*100}%"></span>`:''}</div><p class="day-desc">${d.n} games.${why?' Most losses: '+why+'.':''} ${Object.entries(d.rate).map(e=>e.join(' ')).join(', ')}</p>`;
    frag.append(c);
  }
  if(!all.length&&!db.stats){
    const empty=document.createElement('div');empty.className='day-card';
    empty.innerHTML='<p class="day-desc">No synced games yet. Tap Sync above.</p>';
    frag.append(empty);
  }
  box.append(frag);
}

function keep(){return saveStore('games',db)}
function merge(j){
  let added=0;
  const me=(o.user||'').toLowerCase();
  if(j.saved){Object.assign(db.games,j.saved.games);db.stats=j.saved.stats||db.stats;return Object.keys(j.saved.games).length}
  if(j.chess_rapid||j.chess_blitz||j.chess_bullet||j.chess_daily){db.stats=j;return 0}
  if(!Array.isArray(j.games))throw new Error('Invalid games payload');
  for(const x of j.games){
    const side=['white','black'].find(c=>x[c]?.username?.toLowerCase()===me);
    if(!side)continue;
    const id=x.uuid||x.url||(x.end_time?`${x.end_time}_${side}`:'');
    if(!id)continue;
    if(!db.games[id])added++;
    const oppSide=side==='white'?'black':'white';
    const rawPgn=String(x.pgn||'');
    const movesPart=rawPgn.split(/\r?\n\r?\n/).pop().replace(/\{[^}]*\}/g,'').replace(/\s+/g,' ').trim();
    db.games[id]={
      t:x.end_time,
      c:x.time_class,
      s:side==='white'?'w':'b',
      r:x[side].result,
      e:x[side].rating,
      o:x[oppSide]?.username||'',
      u:x.url||'',
      p:movesPart
    };
  }
  return added;
}
function show(){
  $('wrappedUserLabel').textContent='@'+(o.user||'TheSilentAchiever');
  updateHomeSummaries();
  if(!wrappedReady)return;
  if(wrappedTab==='overview'){updateWrappedOverview();renderProgressChart();renderRecentGames();renderHighlights()}
  else if(wrappedTab==='activity'){renderDaysList()}
  else{renderPerfBars()}
}
function done(msg){const ok=keep();show();$('m4').textContent=ok?msg:'Storage full or blocked.'}
$('read').onclick=()=>{
  try{
    const n=merge(JSON.parse($('json').value));
    $('json').value='';
    done(`Saved ${n} new games.`);
  }catch(e){
    $('m4').textContent='Could not parse JSON.';
  }
};

let syncing=false,pendingFullSyncUser='';
function setSyncSpin(on){$('syncIcon')?.classList.toggle('spin',Boolean(on))}
window.__cookedSyncProgress=msg=>{$('m4').textContent=msg};
window.__cookedSyncSuccess=(statsJson,archivesJsonList,syncedAtMs)=>{
  syncing=false;setSyncSpin(false);
  try{
    let added=0;
    if(statsJson){merge(JSON.parse(statsJson))}
    const archives=JSON.parse(archivesJsonList||'[]');
    for(const raw of archives){if(raw){added+=merge(JSON.parse(raw))}}
    db.at=Number(syncedAtMs)||Date.now();
    if(pendingFullSyncUser){
      db.fullUser=pendingFullSyncUser;
      pendingFullSyncUser='';
    }
    const total=Object.keys(db.games||{}).length;
    const msg=added>0?`Synced ${added} new (${total} total). ${formatSyncTime(db.at)}.`:`Up to date (${total} games). ${formatSyncTime(db.at)}.`;
    done(msg);
  }catch(e){
    pendingFullSyncUser='';
    $('m4').textContent='Could not read Chess.com response.';
  }
};
window.__cookedSyncError=errMsg=>{
  syncing=false;setSyncSpin(false);
  pendingFullSyncUser='';
  const last=db.at?` Last: ${formatSyncTime(db.at)}.`:'';
  $('m4').textContent=(errMsg||'Sync failed.')+last;
};

async function sync(forceFull){
  if(syncing)return;
  const username=(o.user||'').trim();
  if(!username){$('m4').textContent='Set Chess.com username in Settings.';return}
  const userKey=username.toLowerCase();
  const full=Boolean(forceFull)||(db.fullUser||'').toLowerCase()!==userKey;
  pendingFullSyncUser=full?userKey:'';
  syncing=true;setSyncSpin(true);
  $('m4').textContent=full?'Syncing full history...':'Syncing...';
  if(bridge&&typeof bridge.syncChessCom==='function'){
    try{bridge.syncChessCom(username,full?0:(Number(db.at)||0));return}catch(e){}
  }
  const url='https://api.chess.com/pub/player/'+encodeURIComponent(userKey);
  const get=async u=>{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
  try{
    merge(await get(url+'/stats'));
    const{archives}=await get(url+'/games/archives');
    const safeArchives=Array.isArray(archives)?archives.slice().sort():[];
    const curYm=new Date().toISOString().slice(0,7).replace('-','/');
    const curUrl=`${url}/games/${curYm}`;
    let targets;
    if(full){
      targets=safeArchives.slice(-120);
    }else{
      const cutoffDate=db.at?new Date(db.at-864e5*40):new Date(Date.now()-864e5*185);
      const from=cutoffDate.toISOString().slice(0,7).replace('-','/');
      targets=safeArchives.filter(a=>a.slice(-7)>=from);
    }
    if(!targets.includes(curUrl))targets.push(curUrl);
    let added=0;
    for(const a of targets){
      try{added+=merge(await get(a))}
      catch(err){if(a!==curUrl)throw err}
    }
    db.at=Date.now();
    if(pendingFullSyncUser){
      db.fullUser=pendingFullSyncUser;
      pendingFullSyncUser='';
    }
    syncing=false;setSyncSpin(false);
    const total=Object.keys(db.games||{}).length;
    done(added>0?`Synced ${added} new (${total} total). ${formatSyncTime(db.at)}.`:`Up to date (${total} games). ${formatSyncTime(db.at)}.`);
  }catch(e){
    syncing=false;setSyncSpin(false);
    pendingFullSyncUser='';
    const last=db.at?` Last: ${formatSyncTime(db.at)}.`:'';
    $('m4').textContent='Offline. Paste stats or games JSON.'+last;
  }
}
window.__cookedAppResumed=()=>{
  const userKey=(o.user||'').trim().toLowerCase();
  const needsFull=Boolean(userKey)&&(db.fullUser||'').toLowerCase()!==userKey;
  if(needsFull||!db.at||Date.now()-db.at>60000)sync(needsFull);
};
$('sync').onclick=()=>sync(true);
$('backup').onclick=()=>{
  const payload=JSON.stringify({saved:db});
  $('json').value=payload;
  $('json').select();
  if(bridge&&typeof bridge.copyText==='function'){
    $('m4').textContent=bridge.copyText(payload)?'Backup copied.':'Copy text above.';
    return;
  }
  navigator.clipboard?.writeText(payload).then(()=>$('m4').textContent='Backup copied.',()=>$('m4').textContent='Copy text above.');
};

// Settings (lazy-built on first open)
const redraw=()=>{
  miniSvgCache.clear();
  if(twinReady)twinDraw();
  if(wrappedReady)show();
  window.OpeningsLab?.onTabActivated?.();
};
const settingInputs={};
let repoInput=null,updateMsg=null,showModalBtn=null;
function syncSettingsControls(){if(settingInputs.sound)settingInputs.sound.checked=Boolean(o.sound)}

let piecePreviewEl=null;
let themeSwatchBtns=new Map();
let customColorRowEl=null,customLightInput=null,customDarkInput=null,customLightHexEl=null,customDarkHexEl=null;

function syncThemeControls(){
  const [L,D]=getBoardColors();
  if(settingInputs.theme)settingInputs.theme.value=o.theme;
  themeSwatchBtns.forEach((btn,name)=>{
    btn.setAttribute('aria-pressed',String(name===o.theme));
    if(name===CUSTOM_THEME_KEY){
      const cells=btn.querySelectorAll('i');
      if(cells.length===4){
        const cl=safeHex(o.customLight,DEFAULT_CUSTOM_LIGHT);
        const cd=safeHex(o.customDark,DEFAULT_CUSTOM_DARK);
        cells[0].style.background=cl;cells[1].style.background=cd;
        cells[2].style.background=cd;cells[3].style.background=cl;
      }
    }
  });
  if(customColorRowEl)customColorRowEl.hidden=o.theme!==CUSTOM_THEME_KEY;
  if(customLightInput)customLightInput.value=safeHex(o.customLight,DEFAULT_CUSTOM_LIGHT);
  if(customDarkInput)customDarkInput.value=safeHex(o.customDark,DEFAULT_CUSTOM_DARK);
  if(customLightHexEl)customLightHexEl.textContent=safeHex(o.customLight,DEFAULT_CUSTOM_LIGHT).toUpperCase();
  if(customDarkHexEl)customDarkHexEl.textContent=safeHex(o.customDark,DEFAULT_CUSTOM_DARK).toUpperCase();
  syncBoardCssVars();
  return [L,D];
}

let pieceBrowserEl=null;
let pieceSetCardBtns=new Map();

function applyBoardTheme(persist){
  miniSvgCache.clear();
  syncThemeControls();
  renderPiecePreview(false);
  renderPieceBrowser();
  if(persist)saveStore('opts',o);
  redraw();
}

function renderPieceBrowser(){
  if(!pieceBrowserEl)return;
  const [L,D]=getBoardColors();
  const activeSet=safePieceSet(o.pieceSet);
  const sample=[['w','k'],['b','q'],['w','n'],['b','p']];
  if(pieceSetCardBtns.size===PIECE_SET_IDS.size){
    pieceSetCardBtns.forEach((btn,id)=>{
      btn.setAttribute('aria-pressed',String(id===activeSet));
      btn.querySelectorAll('.piece-set-mini-cell').forEach((cell,idx)=>{
        cell.style.background=(idx&1)?D:L;
      });
    });
    return;
  }
  pieceBrowserEl.textContent='';
  pieceSetCardBtns=new Map();
  PIECE_CATEGORIES.forEach(cat=>{
    const grp=document.createElement('div');
    grp.className='piece-cat-group';
    const lbl=document.createElement('span');
    lbl.className='piece-cat-label';
    lbl.textContent=cat.label;
    const grid=document.createElement('div');
    grid.className='piece-browser-grid';
    cat.sets.forEach(s=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='piece-set-card';
      btn.setAttribute('aria-pressed',String(s.id===activeSet));
      const mini=document.createElement('span');
      mini.className='piece-set-mini';
      mini.setAttribute('aria-hidden','true');
      mini.innerHTML=sample.map(([c,t],idx)=>{
        const bg=(idx&1)?D:L;
        return `<span class="piece-set-mini-cell" style="background:${bg}"><img src="${pieceAssetUrl(s.id,c,t)}" alt="" loading="lazy" decoding="async" draggable="false"></span>`;
      }).join('');
      const nameEl=document.createElement('span');
      nameEl.className='piece-set-name';
      nameEl.textContent=s.name;
      btn.append(mini,nameEl);
      btn.onclick=()=>{
        o.pieceSet=s.id;
        saveStore('opts',o);
        preloadPieceSet(s.id);
        miniSvgCache.clear();
        renderPieceBrowser();
        renderPiecePreview(true);
        haptic('select');
        redraw();
      };
      pieceSetCardBtns.set(s.id,btn);
      grid.append(btn);
    });
    grp.append(lbl,grid);
    pieceBrowserEl.append(grp);
  });
}

function renderPiecePreview(animate){
  if(!piecePreviewEl)return;
  const setId=safePieceSet(o.pieceSet);
  const [L,D]=getBoardColors();
  const sample=['k','q','r','b','n','p'];
  piecePreviewEl.innerHTML=sample.map((t,idx)=>{
    const bg=(idx&1)?D:L;
    const color=idx&1?'b':'w';
    const src=pieceAssetUrl(setId,color,t);
    return `<span class="piece-preview-cell" style="background:${bg}"><img src="${src}" alt="" decoding="async" draggable="false"></span>`;
  }).join('');
  if(animate&&!prefersReducedMotion()){
    piecePreviewEl.classList.remove('is-swapping');
    void piecePreviewEl.offsetWidth;
    piecePreviewEl.classList.add('is-swapping');
  }
}

const SETTING_GROUPS=[
  {title:'Appearance',items:[['__theme_static','Theme','static','Always Dark']]},
  {title:'Board & Pieces',items:[
    ['theme','Board theme','board_theme'],
    ['pieceSet','Piece set','piece_categories'],
    ['flip','Flip boards'],
    ['coords','Coordinates'],
    ['dots','Move dots'],
    ['last','Last move highlight'],
    ['check','Check highlight']
  ]},
  {title:'Motion & Assists',items:[
    ['arrows','Suggestion arrows'],
    ['anim','Move animations'],
    ['haptics','Haptic feedback']
  ]},
  {title:'Sound',items:[
    ['sound','Sound effects'],
    ['soundPack','Sound pack','sound_packs'],
    ['volume','Volume','range']
  ]},
  {title:'Game',items:[
    ['side','Your side',['w','b']],
    ['level','Twin level',['Easy','Normal','Hard']],
    ['delay','Twin speed',[150,400,1200]],
    ['user','Chess.com user','text']
  ]}
];

function buildSettings(){
  if(settingsBuilt)return;
  settingsBuilt=true;
  const host=$('settingsGroups');
  const frag=document.createDocumentFragment();
  SETTING_GROUPS.forEach(group=>{
    const card=document.createElement('div');card.className='settings-group';
    const heading=document.createElement('h2');heading.className='settings-group-title';heading.textContent=group.title;
    card.append(heading);
    group.items.forEach(([key,label,opts,staticVal])=>{
      const row=document.createElement(opts==='static'?'div':'label');
      row.className='setting-row';
      const text=document.createElement('span');text.textContent=label;
      row.append(text);
      if(opts==='static'){
        const v=document.createElement('span');v.className='setting-static-val';v.textContent=staticVal;
        row.append(v);
      }else if(opts==='board_theme'){
        const sel=document.createElement('select');
        sel.setAttribute('aria-label','Board theme');
        THEME_NAMES.forEach(name=>sel.add(new Option(name,name)));
        sel.value=o.theme;
        sel.onchange=()=>{
          o.theme=safeBoardTheme(sel.value);
          applyBoardTheme(true);
        };
        settingInputs[key]=sel;row.append(sel);
        card.append(row);

        const grid=document.createElement('div');
        grid.className='theme-swatch-grid';
        grid.setAttribute('role','group');
        grid.setAttribute('aria-label','Board color themes');
        themeSwatchBtns=new Map();
        THEME_NAMES.forEach(name=>{
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='theme-swatch-btn';
          btn.setAttribute('aria-pressed',String(name===o.theme));
          const [L,D]=name===CUSTOM_THEME_KEY?[o.customLight,o.customDark]:THEMES[name];
          btn.innerHTML=`<span class="theme-swatch-chip" aria-hidden="true"><i style="background:${L}"></i><i style="background:${D}"></i><i style="background:${D}"></i><i style="background:${L}"></i></span><span class="theme-swatch-name">${name}</span>`;
          btn.onclick=()=>{
            o.theme=name;
            applyBoardTheme(true);
          };
          themeSwatchBtns.set(name,btn);
          grid.append(btn);
        });
        card.append(grid);

        customColorRowEl=document.createElement('div');
        customColorRowEl.className='custom-color-row';
        customColorRowEl.hidden=o.theme!==CUSTOM_THEME_KEY;

        const makePicker=(lblTxt,initialHex,onUpdate)=>{
          const pill=document.createElement('label');
          pill.className='color-picker-pill';
          const inp=document.createElement('input');
          inp.type='color';
          inp.value=initialHex;
          inp.setAttribute('aria-label',`${lblTxt} square color`);
          const meta=document.createElement('span');
          meta.className='color-picker-meta';
          const lblEl=document.createElement('span');
          lblEl.className='color-picker-lbl';
          lblEl.textContent=lblTxt;
          const hexEl=document.createElement('span');
          hexEl.className='color-picker-hex';
          hexEl.textContent=initialHex.toUpperCase();
          inp.oninput=()=>onUpdate(inp.value,false);
          inp.onchange=()=>onUpdate(inp.value,true);
          meta.append(lblEl,hexEl);
          pill.append(inp,meta);
          return {pill,inp,hexEl};
        };

        const lightP=makePicker('Light',o.customLight,(hex,persist)=>{
          o.customLight=safeHex(hex,DEFAULT_CUSTOM_LIGHT);
          o.theme=CUSTOM_THEME_KEY;
          applyBoardTheme(persist);
        });
        const darkP=makePicker('Dark',o.customDark,(hex,persist)=>{
          o.customDark=safeHex(hex,DEFAULT_CUSTOM_DARK);
          o.theme=CUSTOM_THEME_KEY;
          applyBoardTheme(persist);
        });
        customLightInput=lightP.inp;customLightHexEl=lightP.hexEl;
        customDarkInput=darkP.inp;customDarkHexEl=darkP.hexEl;

        const resetBtn=document.createElement('button');
        resetBtn.type='button';
        resetBtn.className='color-reset-btn';
        resetBtn.setAttribute('aria-label','Reset custom board colors');
        resetBtn.title='Reset custom colors';
        resetBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
        resetBtn.onclick=()=>{
          o.customLight=DEFAULT_CUSTOM_LIGHT;
          o.customDark=DEFAULT_CUSTOM_DARK;
          applyBoardTheme(true);
        };

        customColorRowEl.append(lightP.pill,darkP.pill,resetBtn);
        card.append(customColorRowEl);
        syncThemeControls();
        return;
      }else if(opts==='piece_categories'){
        const val=document.createElement('span');
        val.className='setting-static-val';
        const curMeta=PIECE_CATEGORIES.flatMap(c=>c.sets).find(s=>s.id===safePieceSet(o.pieceSet));
        val.textContent=curMeta?curMeta.name:'Cburnett';
        row.append(val);
        card.append(row);
        piecePreviewEl=document.createElement('div');
        piecePreviewEl.className='piece-preview-strip';
        piecePreviewEl.setAttribute('aria-hidden','true');
        renderPiecePreview(false);
        card.append(piecePreviewEl);
        pieceBrowserEl=document.createElement('div');
        pieceBrowserEl.className='piece-browser';
        pieceBrowserEl.setAttribute('role','group');
        pieceBrowserEl.setAttribute('aria-label','Piece sets by category');
        renderPieceBrowser();
        // Keep top summary label synced when selecting a card
        pieceBrowserEl.addEventListener('click',()=>{
          const meta=PIECE_CATEGORIES.flatMap(c=>c.sets).find(s=>s.id===safePieceSet(o.pieceSet));
          val.textContent=meta?meta.name:'Cburnett';
        });
        card.append(pieceBrowserEl);
        return;
      }else if(opts==='sound_packs'){
        const wrap=document.createElement('div');
        wrap.className='sound-pack-wrap';
        const sel=document.createElement('select');
        sel.setAttribute('aria-label','Sound pack');
        SOUND_PACKS.forEach(p=>sel.add(new Option(p.name,p.id)));
        sel.value=safeSoundPack(o.soundPack);
        sel.onchange=()=>{
          o.soundPack=safeSoundPack(sel.value);
          saveStore('opts',o);
          preloadSoundPack(o.soundPack);
          if(o.sound)sound({flags:'n'},null);
        };
        const previewBtn=document.createElement('button');
        previewBtn.type='button';
        previewBtn.className='icon-pill-btn';
        previewBtn.setAttribute('aria-label','Preview sound pack');
        previewBtn.title='Preview sound';
        previewBtn.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
        previewBtn.onclick=e=>{
          e.preventDefault();
          e.stopPropagation();
          if(o.soundPack==='synth'||!playSample('move',1,true)){
            const prev=o.sound;o.sound=true;sound({flags:'n'},null);o.sound=prev;
          }
          setTimeout(()=>{playCueSound('confirm',true)},240);
        };
        settingInputs[key]=sel;
        wrap.append(sel,previewBtn);
        row.append(wrap);
      }else if(Array.isArray(opts)){
        const sel=document.createElement('select');
        const names={w:'White',b:'Black',150:'Fast',400:'Normal',1200:'Slow'};
        opts.forEach(v=>sel.add(new Option(names[v]||v,v)));
        sel.value=o[key];
        sel.onchange=()=>{
          o[key]=sel.value;saveStore('opts',o);
          if(key==='side'&&twinReady)$('new').onclick();
          redraw();
        };
        settingInputs[key]=sel;row.append(sel);
      }else if(opts==='range'){
        const wrap=document.createElement('div');wrap.className='range-wrap';
        const inp=document.createElement('input');inp.type='range';inp.min='0';inp.max='100';inp.value=o[key];
        const badge=document.createElement('span');badge.className='range-val';badge.textContent=o[key]+'%';
        inp.oninput=()=>{badge.textContent=inp.value+'%'};
        inp.onchange=()=>{o[key]=Number(inp.value);badge.textContent=o[key]+'%';saveStore('opts',o);if(o.sound)sound({flags:'n'},null)};
        settingInputs[key]=inp;wrap.append(inp,badge);row.append(wrap);
      }else if(opts==='text'){
        const inp=document.createElement('input');inp.type='text';inp.value=o[key]||'';inp.placeholder='username';
        inp.onchange=()=>{
          const prev=o[key];
          o[key]=inp.value.trim();
          saveStore('opts',o);
          if(key==='user'&&prev!==o[key]){
            db.at=0;
            db.fullUser='';
            keep();
          }
          show();
        };
        settingInputs[key]=inp;row.append(inp);
      }else{
        const sw=document.createElement('span');sw.className='switch';
        const inp=document.createElement('input');inp.type='checkbox';inp.checked=Boolean(o[key]);
        const track=document.createElement('span');track.className='switch-track';
        inp.onchange=()=>{
          o[key]=inp.checked;saveStore('opts',o);
          if(key==='sound'){updateHeaderSoundIcon();if(o.sound)sound({flags:'n'},null)}
          redraw();
        };
        settingInputs[key]=inp;sw.append(inp,track);row.append(sw);
      }
      card.append(row);
    });
    frag.append(card);
  });

  const updateCard=document.createElement('div');updateCard.className='settings-group';
  const updTitle=document.createElement('h2');updTitle.className='settings-group-title';updTitle.textContent='Updates';
  const updBody=document.createElement('div');updBody.className='update-settings-body';
  const verRow=document.createElement('div');verRow.className='update-ver-row';
  verRow.innerHTML=`<span>Installed</span><b>v${appVer}</b>`;

  const repoRow=document.createElement('label');repoRow.className='setting-row';
  repoRow.style.padding='4px 0';repoRow.style.borderTop='0';
  const repoLbl=document.createElement('span');repoLbl.textContent='GitHub repo';
  repoInput=document.createElement('input');
  repoInput.type='text';repoInput.placeholder=DEFAULT_UPDATE_REPO;repoInput.setAttribute('aria-label','GitHub repository');
  repoInput.value=(bridge&&typeof bridge.getUpdateRepo==='function'?bridge.getUpdateRepo():'')||DEFAULT_UPDATE_REPO;
  repoInput.onchange=()=>{
    if(bridge&&typeof bridge.setUpdateRepo==='function'){
      const ok=bridge.setUpdateRepo(repoInput.value.trim());
      if(updateMsg)updateMsg.textContent=ok?'Saved.':'Use format owner/repo.';
    }
  };
  repoRow.append(repoLbl,repoInput);

  const updBtnRow=document.createElement('div');updBtnRow.className='update-btn-row';
  const checkBtn=document.createElement('button');checkBtn.type='button';checkBtn.className='btn btn-primary';checkBtn.textContent='Check updates';
  showModalBtn=document.createElement('button');showModalBtn.type='button';showModalBtn.className='btn btn-secondary';showModalBtn.textContent='Open update';showModalBtn.hidden=!latestUpdate;
  checkBtn.onclick=()=>triggerUpdateCheck(false);
  showModalBtn.onclick=showUpdateModal;
  updBtnRow.append(checkBtn,showModalBtn);

  updateMsg=document.createElement('p');updateMsg.className='msg msg-compact';updateMsg.setAttribute('aria-live','polite');
  updateMsg.textContent='Checks GitHub Releases.';
  updBody.append(verRow,repoRow,updBtnRow,updateMsg);
  updateCard.append(updTitle,updBody);
  frag.append(updateCard);
  host.append(frag);
}

// Updates & in-app APK downloader
let latestUpdate=null,autoShownVersion='',modalOpen=false,dlState='idle',lastDlOpts=null;

let modalCloseTimer=null;
function setModalOpen(open){
  const el=$('updateModal');
  if(modalCloseTimer){clearTimeout(modalCloseTimer);modalCloseTimer=null}
  modalOpen=Boolean(open);
  if(modalOpen){
    el.classList.remove('is-closing');
    el.hidden=false;
  }else if(!el.hidden){
    if(prefersReducedMotion()){
      el.hidden=true;
    }else{
      el.classList.add('is-closing');
      modalCloseTimer=setTimeout(()=>{
        el.hidden=true;
        el.classList.remove('is-closing');
        modalCloseTimer=null;
      },155);
    }
  }
  try{bridge?.onOverlayStateChanged?.(modalOpen)}catch(e){}
}

function openReleaseUrl(url){
  if(!url)return;
  if(bridge&&typeof bridge.openReleaseUrl==='function'){
    const ok=bridge.openReleaseUrl(url);
    if(!ok&&updateMsg)updateMsg.textContent='Could not open release link.';
  }else{
    window.open(url,'_blank','noopener,noreferrer');
  }
}

function updateDownloadUi(opts){
  const box=$('modalDownloadBox'),btn=$('modalDownloadBtn'),lbl=$('modalDownloadLabel');
  const fill=$('modalDlFill'),pctEl=$('modalDlPercent'),track=$('modalDlTrack');
  const hasApk=Boolean(latestUpdate?.apkUrl);
  const isBuffering=dlState==='downloading'&&Boolean(opts?.buffering);
  box.classList.remove('is-error','is-buffering');
  btn.className='btn btn-primary btn-full';

  if(dlState==='downloading'){
    box.hidden=false;
    if(isBuffering)box.classList.add('is-buffering');
    const rawPct=Number(opts?.percent);
    const pct=Number.isFinite(rawPct)?Math.max(0,Math.min(100,rawPct)):0;
    fill.style.width=pct+'%';
    pctEl.textContent=pct+'%';
    track.setAttribute('aria-valuenow',String(pct));
    btn.className='btn btn-secondary btn-full';
    lbl.textContent='Cancel';
  }else if(dlState==='completed'){
    box.hidden=false;fill.style.width='100%';pctEl.textContent='100%';track.setAttribute('aria-valuenow','100');
    lbl.textContent='Install';
  }else if(dlState==='needs_permission'){
    box.hidden=false;fill.style.width='100%';pctEl.textContent='100%';track.setAttribute('aria-valuenow','100');
    lbl.textContent='Allow & Install';
  }else if(dlState==='error'){
    box.hidden=false;box.classList.add('is-error');fill.style.width='0%';pctEl.textContent='!';track.setAttribute('aria-valuenow','0');
    lbl.textContent='Retry';
  }else{
    box.hidden=true;fill.style.width='0%';pctEl.textContent='0%';track.setAttribute('aria-valuenow','0');
    lbl.textContent=hasApk?'Download':'Open';
  }
}

function showUpdateModal(){
  if(!latestUpdate)return;
  $('modalCurrentVer').textContent='v'+(latestUpdate.currentVersion||appVer);
  $('modalLatestVer').textContent=latestUpdate.version;
  if(dlState!=='downloading'&&dlState!=='completed'&&dlState!=='needs_permission')dlState='idle';
  updateDownloadUi(dlState==='downloading'?lastDlOpts:undefined);
  setModalOpen(true);
}

window.__cookedDownloadProgress=(raw)=>{
  let data=typeof raw==='string'?(()=>{try{return JSON.parse(raw)}catch(e){return null}})():raw;
  if(!data)return;
  if(data.state==='cancelled'){dlState='idle';lastDlOpts=null;updateDownloadUi();return}
  dlState=data.state||'idle';
  lastDlOpts=dlState==='downloading'?data:null;
  updateDownloadUi(data);
};
window.__cookedInstallPermChanged=(allowed)=>{
  if(dlState==='needs_permission'&&allowed){dlState='completed';updateDownloadUi({totalBytes:latestUpdate?.apkSizeBytes})}
};

$('closeUpdateModal').onclick=()=>setModalOpen(false);
$('modalLaterBtn').onclick=()=>setModalOpen(false);
$('updateModal').onclick=e=>{if(e.target===$('updateModal'))setModalOpen(false)};
$('modalDownloadBtn').onclick=()=>{
  if(!latestUpdate)return;
  if(dlState==='downloading'){bridge?.cancelUpdateDownload?.();return}
  if(dlState==='completed'){if(!bridge?.installDownloadedApk?.()){dlState='error';updateDownloadUi({message:'Could not launch installer.'})}return}
  if(dlState==='needs_permission'){bridge?.openInstallPermissionSettings?.();return}
  if(latestUpdate.apkUrl&&bridge&&typeof bridge.downloadUpdateApk==='function'){
    dlState='downloading';
    lastDlOpts={percent:0,downloadedBytes:0,totalBytes:latestUpdate.apkSizeBytes,buffering:false};
    updateDownloadUi(lastDlOpts);
    bridge.downloadUpdateApk(latestUpdate.apkUrl,Number(latestUpdate.apkSizeBytes)||0);
  }else{
    openReleaseUrl(latestUpdate.apkUrl||latestUpdate.url);
  }
};
$('modalReleaseBtn').onclick=()=>{if(latestUpdate)openReleaseUrl(latestUpdate.url)};
$('updatePill').onclick=showUpdateModal;

function triggerUpdateCheck(silent){
  if(!bridge||typeof bridge.checkForUpdate!=='function'){
    if(!silent&&updateMsg)updateMsg.textContent='Available inside the Android app.';
    return;
  }
  const repo=(repoInput?.value.trim())||((bridge.getUpdateRepo&&bridge.getUpdateRepo())||DEFAULT_UPDATE_REPO);
  if(repoInput)repoInput.value=repo;
  if(bridge.setUpdateRepo&&!bridge.setUpdateRepo(repo)){
    if(updateMsg)updateMsg.textContent='Use format owner/repo.';
    return;
  }
  if(!silent&&updateMsg)updateMsg.textContent='Checking...';
  bridge.checkForUpdate(Boolean(silent));
}

$('headerUpdateBtn').onclick=()=>{
  if(latestUpdate)showUpdateModal();
  else{switchTab('set');triggerUpdateCheck(false)}
};

window.__cookedUpdateResult=(rawPayload)=>{
  let data=typeof rawPayload==='string'?(()=>{try{return JSON.parse(rawPayload)}catch(e){return null}})():rawPayload;
  if(!data)return;
  if(updateMsg)updateMsg.textContent=data.message||'';
  if(data.status==='available'&&data.url){
    latestUpdate=data;
    if(showModalBtn)showModalBtn.hidden=false;
    $('updatePillText').textContent=`Update ${data.version} available`;
    $('updatePill').hidden=false;
    $('headerUpdateDot').hidden=false;
    $('headerUpdateBtn').classList.add('has-update');
    if(!data.silent||autoShownVersion!==data.version){
      autoShownVersion=data.version;
      showUpdateModal();
    }
  }else if(data.status==='up_to_date'){
    latestUpdate=null;
    if(showModalBtn)showModalBtn.hidden=true;
    $('updatePill').hidden=true;
    $('headerUpdateDot').hidden=true;
    $('headerUpdateBtn').classList.remove('has-update');
  }
};

window.__cookedHandleBack=()=>{
  if(promoOpen){closePromoModal();return true}
  if(modalOpen){setModalOpen(false);return true}
  if(activeTab==='openings'&&window.OpeningsLab?.handleBack?.())return true;
  if(activeTab!=='home'){switchTab('home');return true}
  return false;
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(promoOpen)closePromoModal();
    else if(modalOpen)setModalOpen(false);
  }
});

// Instant first paint: initialize lightweight home counters only, defer heavy tabs & network calls
updateHomeSummaries();
updateHeaderForTab('home');
window.OpeningsLab?.init({$,draw,sound,renderMiniBoard,getThemeKey,playTick});
try{
  if(bridge&&typeof bridge.consumePendingSharedPgn==='function'){
    const pending=bridge.consumePendingSharedPgn();
    if(pending)handleIncomingPgn(pending);
  }
}catch(e){}

setTimeout(()=>{
  preloadPieceSet(o.pieceSet);
  preloadSoundPack(o.soundPack);
  if(bridge&&typeof bridge.checkForUpdate==='function')triggerUpdateCheck(true);
  if(db.at)$('m4').textContent=`Last synced ${formatSyncTime(db.at)}.`;
  sync();
},900);
setInterval(sync,9e5);
