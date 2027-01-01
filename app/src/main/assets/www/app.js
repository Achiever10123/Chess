const $=id=>document.getElementById(id);
const bridge=typeof window!=='undefined'&&window.CookedChessBridge?window.CookedChessBridge:null;
const STORE_KEYS=['opts','lab','games'];
const DEFAULT_UPDATE_REPO='Achiever10123/Chess';

// Hydrate localStorage from native backup if WebView storage was cleared or updated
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
  cooked:'<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z"/><path d="M9.5 12.2l1.9 1.9 3.6-3.8"/>',
  roast:'<path d="M12 2.5c2.2 3.1 6.5 5.4 6.5 10.2A6.5 6.5 0 0 1 5.5 12.7c0-2.1 1.1-4.1 2.7-5.5-.1 1.5.5 2.7 1.6 3.2.2-2.8 1-5.4 2.2-7.9z"/>',
  twin:'<circle cx="9" cy="8.5" r="2.8"/><path d="M4 19c0-2.8 2.2-5 5-5s5 2.2 5 5"/><circle cx="16.5" cy="9.5" r="2.3"/><path d="M14.5 14.3c.6-.2 1.3-.3 2-.3 2.5 0 4.5 2 4.5 4.5"/>',
  wrapped:'<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="11" rx="1"/><rect x="15.5" y="10" width="3" height="8" rx="1"/>',
  set:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.41 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  trophy:'<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3"/><path d="M17 6h3v2a3 3 0 0 1-3 3"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  alert:'<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  openings:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  soundOn:'<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.6 5.6a9 9 0 0 1 0 12.8"/>',
  soundOff:'<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6"/><path d="M16 9l6 6"/>'
};

const tabs={cooked:'Cooked',openings:'Openings',roast:'Roast',twin:'Evil twin',wrapped:'Wrapped',set:'Settings'};
const tabShort={cooked:'Cooked',openings:'Openings',roast:'Roast',twin:'Twin',wrapped:'Wrapped',set:'Settings'};
const tabIcons={cooked:ICONS.cooked,openings:ICONS.openings,roast:ICONS.roast,twin:ICONS.twin,wrapped:ICONS.wrapped,set:ICONS.set};
let activeTab='cooked';
const navButtons={};

function switchTab(k){
  if(!tabs[k])return;
  activeTab=k;
  for(const j in tabs){
    $(j).hidden=j!==k;
    navButtons[j].setAttribute('aria-selected',String(j===k));
  }
  if(k==='openings')window.OpeningsLab?.onTabActivated?.();
  try{bridge?.onTabChanged(k)}catch(e){}
}

for(const k in tabs){
  const b=document.createElement('button');
  b.type='button';
  b.setAttribute('role','tab');
  b.setAttribute('aria-controls',k);
  b.setAttribute('aria-label',tabs[k]);
  b.setAttribute('aria-selected',String(k==='cooked'));
  b.innerHTML=`<span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${tabIcons[k]}</svg></span><span class="nav-label">${tabShort[k]}</span>`;
  b.onclick=()=>switchTab(k);
  navButtons[k]=b;
  $('nav').append(b);
}

const G={
  p:'<circle cx="22.5" cy="13" r="6"/><path d="M15 36Q17 23 22.5 19Q28 23 30 36Z"/>',
  r:'<path d="M12 8h5v4h3V8h5v4h3V8h5v11l-4 3v14H16V22l-4-3Z"/>',
  n:'<path d="M14 36C14 26 22 25 22 20L13 24L9 19L20 9L22 4L26 9C35 13 35 25 32 36Z"/><circle cx="21" cy="14" r="1.5"/>',
  b:'<circle cx="22.5" cy="8" r="3"/><path d="M22.5 11C12 20 14 28 18 31L15 36h15l-3-5C31 28 33 20 22.5 11Z"/>',
  q:'<path d="M8 13l8 12 1-16 5.5 15L28 9l1 16 8-12-5 23H13Z"/><circle cx="8" cy="12" r="2.5"/><circle cx="17" cy="8" r="2.5"/><circle cx="28" cy="8" r="2.5"/><circle cx="37" cy="12" r="2.5"/>',
  k:'<path d="M20 3h5v5h5v5h-5v6h-5v-6h-5V8h5Z"/><path d="M13 36C4 22 16 14 22.5 23C29 14 41 22 32 36Z"/>'
};
const THEMES={
  Felt:['#e9dfc4','#4f7a63'],
  Walnut:['#f0d9b5','#a0714f'],
  Ocean:['#dde7ee','#5b82a6'],
  Slate:['#d9d9de','#70707c'],
  Candy:['#fde3ec','#c96f98']
};
const SETS={Classic:['#f9faf6','#1d2420'],Wood:['#f6dfb4','#6b3a1e'],Neon:['#aef6ff','#4b1d7a']};

let o={
  style:'3D',theme:'Felt',pieces:'Classic',
  coords:true,dots:true,last:true,check:true,arrows:true,anim:true,
  sound:true,volume:65,
  side:'w',level:'Normal',flip:false,delay:400,user:'TheSilentAchiever'
};
try{o={...o,...JSON.parse(localStorage.getItem('opts'))}}catch(e){}

const appVer=bridge&&typeof bridge.getAppVersion==='function'?bridge.getAppVersion():'1.0';
$('appVerBadge').textContent='LAB v'+appVer;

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
function playSelectSound(){
  if(!o.sound)return;
  const vol=volScale();
  if(vol<=0.001)return;
  try{
    const ctx=ensureAudio();
    if(!ctx)return;
    woodHit(ctx,ctx.currentTime,{gain:vol*0.14,bodyHz:340,bodyEndHz:180,bodyDur:0.025,clickHz:2100,clickQ:2.6,clickGain:0.55,clickDur:0.014,thudGain:0});
  }catch(e){}
}
function sound(m,game){
  if(!o.sound||!m)return;
  const vol=volScale();
  if(vol<=0.001)return;
  try{
    const ctx=ensureAudio();
    if(!ctx)return;
    const t0=ctx.currentTime;
    const jitter=0.94+Math.random()*0.12;
    const isMate=Boolean(game&&game.in_checkmate&&game.in_checkmate());
    const isCheck=Boolean(game&&game.in_check&&game.in_check());
    const isCastle=Boolean(m.flags&&(m.flags.includes('k')||m.flags.includes('q')));
    const isCap=Boolean(m.captured);
    const isPromo=Boolean(m.promotion);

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
  const color=arrow.color||'#3cc47c';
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
    return `<g class="arrow-g" opacity="${alpha}">`+
      `<path d="${d}" fill="none" stroke="#0d1411" stroke-width="${outlineW}" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>`+
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${shaftW}" stroke-linecap="round" stroke-linejoin="round"/>`+
      `<polygon points="${head}" fill="${color}" stroke="#0d1411" stroke-width="3" stroke-linejoin="round"/>`+
      `</g>`;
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
  return `<g class="arrow-g" opacity="${alpha}">`+
    `<line x1="${ax}" y1="${ay}" x2="${sx}" y2="${sy}" stroke="#0d1411" stroke-width="${outlineW}" stroke-linecap="round" opacity="0.45"/>`+
    `<line x1="${ax}" y1="${ay}" x2="${sx}" y2="${sy}" stroke="${color}" stroke-width="${shaftW}" stroke-linecap="round"/>`+
    `<polygon points="${head}" fill="${color}" stroke="#0d1411" stroke-width="3" stroke-linejoin="round"/>`+
    `</g>`;
}

function drawArrows(boardEl,arrows,flip){
  const svg=boardEl?.id==='b1'?$('a1'):boardEl?.id==='b2'?$('a2'):boardEl?.id==='b3'?$('a3'):null;
  if(!svg)return;
  if(!o.arrows||!arrows||!arrows.length){svg.innerHTML='';return}
  svg.innerHTML=arrows.map(a=>buildArrowMarkup(a,flip)).join('');
}

function animatePieceMove(boardEl,fromSq,toSq,flip){
  if(!o.anim||prefersReducedMotion()||!fromSq||!toSq||fromSq===toSq)return;
  const btn=boardEl.querySelector(`button[data-sq="${toSq}"]`);
  const pieceLayer=btn?.querySelector('.piece-layer');
  if(!pieceLayer||typeof pieceLayer.animate!=='function')return;
  const [fc,fr]=sqToGrid(fromSq,flip);
  const [tc,tr]=sqToGrid(toSq,flip);
  const dx=(fc-tc)*100;
  const dy=(fr-tr)*100;
  pieceLayer.classList.add('piece-moving');
  const anim=pieceLayer.animate(
    [
      {transform:`translate3d(${dx}%, ${dy}%, 0) scale(1.06)`},
      {transform:'translate3d(0, 0, 0) scale(1)'}
    ],
    {duration:195,easing:'cubic-bezier(0.22, 1, 0.36, 1)'}
  );
  anim.onfinish=()=>{pieceLayer.classList.remove('piece-moving')};
  anim.oncancel=()=>{pieceLayer.classList.remove('piece-moving')};
}

function draw(el,game,flip,onMove,sel,animMove,customArrows){
  const frag=document.createDocumentFragment();
  const effectiveFlip=o.flip?!flip:flip;
  el.classList.toggle('s3',o.style==='3D');
  const[L,D]=THEMES[o.theme]||THEMES.Felt,[W,B]=SETS[o.pieces]||SETS.Classic;
  const last=game.history({verbose:true}).pop();
  const to=sel?game.moves({square:sel,verbose:true}).map(m=>m.to):[];
  for(let i=0;i<64;i++){
    const n=effectiveFlip?63-i:i,f=n%8,r=8-Math.floor(n/8),sq='abcdefgh'[f]+r,p=game.get(sq),b=document.createElement('button');
    b.type='button';
    b.dataset.sq=sq;
    b.style.backgroundColor=(f+r)%2?D:L;
    if(p)b.innerHTML=`<span class="piece-layer"><svg viewBox="0 0 45 45" fill="${p.color==='w'?W:B}" stroke="${p.color==='w'?'#222':'#eee'}" stroke-width="1.5" stroke-linejoin="round">${G[p.type]}<rect x="10" y="35" width="25" height="6" rx="2"/>${o.style==='3D'?`<g fill="url(#sh)" stroke="none">${G[p.type]}<rect x="10" y="35" width="25" height="6" rx="2"/></g><path d="M13 35Q22.5 38 32 35M11 39Q22.5 42 34 39" fill="none" stroke="#0007"/>`:''}</svg></span>`;
    if(sq===sel)b.classList.add('sel');
    if(o.dots&&to.includes(sq))b.classList.add('dot');
    if(o.last&&last&&(last.from===sq||last.to===sq))b.classList.add('last');
    if(o.anim&&animMove&&animMove.captured&&animMove.to===sq&&!prefersReducedMotion())b.classList.add('cap-pulse');
    if(o.check&&p&&p.type==='k'&&p.color===game.turn()&&game.in_check())b.classList.add('chk');
    if(o.coords){
      const add=(c,x)=>{const s=document.createElement('small');s.className=c;s.textContent=x;b.append(s)};
      if(i%8===0)add('rk',r);
      if(i>55)add('fl','abcdefgh'[f]);
    }
    b.setAttribute('aria-label',sq+(p?' '+p.color+p.type:''));
    b.onclick=()=>{
      if(to.includes(sq)){onMove(sel,sq)}
      else{
        const nextSel=p&&p.color===game.turn()?sq:null;
        if(nextSel&&nextSel!==sel)playSelectSound();
        draw(el,game,flip,onMove,nextSel,null,customArrows);
      }
    };
    frag.append(b);
  }
  el.textContent='';
  el.append(frag);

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
  if(o.last&&last)arrowList.push({from:last.from,to:last.to,color:'#e4a84b',opacity:0.58});
  if(Array.isArray(customArrows))arrowList.push(...customArrows);
  drawArrows(el,arrowList,effectiveFlip);
}

// Fast tactical move suggestion using chess.js (no external engine needed)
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

// Puzzles (Cooked)
const P=[
  ['Dec 30. You’re Black. Stop the mate.','e4 e5 Bc4 Bc5 Qf3 Nf6 Nc3 b6 Nd5 Nxd5 Bxd5','safe'],
  ['Dec 13. You’re White. Don’t walk into mate.','c4 e5 e4 Bc5 d3 d6 h4 h6 g4 Qf6','safe'],
  ['Dec 17. You’re Black. Something is aimed at f7.','e4 g6 Bc4 b5 Bb3 Ba6 Qf3','safe'],
  ['Dec 24. You’re Black. Mate in one.','e4 d6 Nc3 e5 Nf3 Bg4 Bc4 c5 O-O Nf6 d3 Be7 h3 Bh5 g4 Nxg4 hxg4 Bxg4 Nb5 O-O Bd5 Qd7 Qd2 Bxf3 Bc4 Qg4+ Kh2','mate'],
  ['Dec 19. You’re Black. Finish it.','d4 f5 Nf3 c6 Nc3 d6 Bg5 c5 dxc5 g6 Nd5 Nf6 Nf4 h5 Nxg6 Ne4 Nd4 Nxg5 Nf3 Bh6 Nxh8 Ne4 cxd6 Qa5+ Nd2 Nxd2 Qxd2','mate']
];
let s={score:0,streak:0,again:0},i=0,g;
try{s=JSON.parse(localStorage.getItem('lab'))||s}catch(e){}
const mateIn1=x=>x.moves().some(m=>m.includes('#'));

function stats(){
  $('statScore').textContent=String(s.score);
  $('statStreak').textContent=String(s.streak);
  $('statAgain').textContent=String(s.again);
  $('score').textContent=`Score ${s.score}. Streak ${s.streak}. Same mistake again: ${s.again}.`;
  saveStore('lab',s);
}

let puzzleArrows=[],puzzleFlip=false,puzzleDone=false,puzzlePlay=null;
function updatePuzzleHeader(mode){
  const isBlack=g.turn()==='b';
  $('p1TurnDot').classList.toggle('is-black',isBlack);
  $('p1TurnText').textContent=(isBlack?'Black':'White')+' to move';
  const badge=$('p1Mode');
  badge.textContent=mode==='mate'?'Mate in 1':'Stop Mate';
  badge.className='mode-badge '+(mode==='mate'?'is-gold':'');
}

function load(){
  const [t,mv,mode]=P[i];
  g=new Chess();
  mv.split(' ').forEach(m=>g.move(m));
  puzzleArrows=[];
  puzzleFlip=g.turn()==='b';
  puzzleDone=false;
  $('task').textContent=`Position ${i+1} of ${P.length}: ${t}`;
  $('m1').textContent='Tap a piece, then choose its target square.';
  setMsgTone('m1Box','');
  updatePuzzleHeader(mode);
  puzzlePlay=(from,to)=>{
    if(puzzleDone)return;
    puzzleDone=true;
    const mvObj=g.move({from,to,promotion:'q'}),san=mvObj.san;
    sound(mvObj,g);
    const ok=mode==='mate'?g.in_checkmate():!mateIn1(g);
    puzzleArrows=[];
    if(ok){s.score++;s.streak++}else{
      s.streak=0;s.again++;
      if(mode==='safe'){
        const oppMate=g.moves({verbose:true}).find(m=>m.san.includes('#'));
        if(oppMate)puzzleArrows=[{from:oppMate.from,to:oppMate.to,color:'#ff5a43',opacity:0.95}];
      }else{
        g.undo();
        const kill=g.moves({verbose:true}).find(m=>m.san.includes('#'));
        if(kill)puzzleArrows=[{from:kill.from,to:kill.to,color:'#3cc47c',opacity:0.95}];
        g.move({from,to,promotion:'q'});
      }
    }
    setMsgTone('m1Box',ok?'is-ok':'is-bad');
    $('m1').textContent=ok?(mode==='mate'?`${san}. Checkmate. Chef, not cooked.`:`${san} stops mate in one. You survived.`):(mode==='mate'?`${san} isn’t mate. The winning shot was right there.`:`${san} allows mate in one. Cooked. Again.`);
    updatePuzzleHeader(mode);
    draw($('b1'),g,puzzleFlip,puzzlePlay,null,mvObj,puzzleArrows);
    stats();
  };
  draw($('b1'),g,puzzleFlip,puzzlePlay,null,null,puzzleArrows);
}
$('hint').onclick=()=>{
  if(!g||puzzleDone)return;
  const best=findSuggestedMove(g,P[i][2]);
  if(!best)return;
  puzzleArrows=[{from:best.from,to:best.to,color:'#3cc47c',opacity:0.95}];
  setMsgTone('m1Box','is-hint');
  $('m1').textContent=`Hint: look at the green arrow (${best.from} to ${best.to}).`;
  draw($('b1'),g,puzzleFlip,puzzlePlay,null,null,puzzleArrows);
};
$('retry').onclick=load;
$('next').onclick=()=>{i=(i+1)%P.length;load()};

// Evil Twin bot
let t;
let timer;
let twinArrows=[];

function updateTwinStatus(){
  if(!t)return;
  const isBlack=t.turn()==='b';
  $('twinTurnDot').classList.toggle('is-black',isBlack);
  const yourTurn=t.turn()===o.side;
  $('twinTurnText').textContent=t.game_over()?'Game over':yourTurn?'Your move':'Twin thinking';
  $('twinMoveCount').textContent='Move '+(Math.floor(t.history().length/2)+1);
  const lb=$('twinLevelBadge');
  lb.textContent=o.level;
  lb.className='mode-badge '+(o.level==='Hard'?'is-hot':o.level==='Easy'?'':'is-gold');
}

function twinDraw(animMove){
  updateTwinStatus();
  draw($('b2'),t,o.side==='b',(from,to)=>{
    if(t.turn()!==o.side)return;
    const mv=t.move({from,to,promotion:'q'});
    if(!mv)return;
    twinArrows=[];
    sound(mv,t);
    setMsgTone('m3Box','');
    twinDraw(mv);
    if(t.game_over()){end();return}
    wait();
  },null,animMove,twinArrows);
}
function wait(){clearTimeout(timer);timer=setTimeout(()=>{const mv=bot();twinDraw(mv)},+o.delay)}
function bot(){
  if(t.game_over()){end();return null}
  const ms=t.moves({verbose:true}),any=a=>a[Math.random()*a.length|0];
  const safe=ms.filter(m=>{t.move(m);const bad=mateIn1(t);t.undo();return!bad});
  const best=safe.filter(m=>m.captured).sort((a,b)=>PIECE_VAL[b.captured]-PIECE_VAL[a.captured])[0];
  const mate=ms.find(m=>m.san.includes('#')),wing=ms.filter(m=>m.piece==='p'&&'abgh'.includes(m.from[0])),cap=ms.filter(m=>m.captured);
  const m=mate||(t.history().length<12&&wing.length&&Math.random()<.6?any(wing):cap.length&&Math.random()<.8?any(cap):any(ms));
  const pick=mate||(o.level==='Easy'?any(ms):o.level==='Hard'?best||any(safe.length?safe:ms):m);
  const played=t.move(pick);
  twinArrows=[];
  sound(played,t);
  $('m3').textContent='Twin played '+pick.san+'.';
  setMsgTone('m3Box','');
  if(t.game_over())end();
  return played;
}
function end(){
  const lost=t.turn()===o.side;
  setMsgTone('m3Box',t.in_checkmate()?(lost?'is-bad':'is-ok'):'is-hint');
  $('m3').textContent=t.in_checkmate()?(lost?'The twin mated you. Embarrassing for both of you.':'Checkmate. You beat your worst habits.'):'Draw.';
  updateTwinStatus();
}
$('new').onclick=()=>{clearTimeout(timer);t=new Chess();twinArrows=[];setMsgTone('m3Box','');$('m3').textContent='Your move. Punish early wing pawns.';twinDraw();if(o.side==='b')wait()};
$('undo').onclick=()=>{clearTimeout(timer);if(!t.history().length)return;twinArrows=[];t.undo();if(t.turn()!==o.side)t.undo();setMsgTone('m3Box','');$('m3').textContent='Move taken back.';twinDraw();if(t.turn()!==o.side)wait()};
$('suggest').onclick=()=>{
  if(!t||t.game_over()){$('m3').textContent='Start a new game first.';return}
  if(t.turn()!==o.side){$('m3').textContent='Wait for the twin to move.';return}
  const best=findSuggestedMove(t,'safe');
  if(!best){$('m3').textContent='No legal moves found.';return}
  twinArrows=[{from:best.from,to:best.to,color:'#3cc47c',opacity:0.95}];
  setMsgTone('m3Box','is-hint');
  $('m3').textContent=`Suggested: ${best.san} (${best.from} to ${best.to}).`;
  twinDraw();
};

// Gemini coaching bridge via native Firebase AI Logic (no API key in app or assets)
let aiSeq=0;
const aiTargets=new Map();
function ask(out,prompt){
  if(!bridge||typeof bridge.askGemini!=='function'){
    out.textContent='Gemini coaching is available inside the Android app.';
    return;
  }
  const reqId='ai_'+(++aiSeq);
  aiTargets.set(reqId,out);
  out.textContent='Thinking...';
  try{
    bridge.askGemini(reqId,String(prompt).slice(0,12000));
  }catch(e){
    aiTargets.delete(reqId);
    out.textContent='No answer this time. Try again in a minute.';
  }
}
window.__cookedAiChunk=(reqId,text)=>{
  const out=aiTargets.get(reqId);
  if(out)out.textContent=text;
};
window.__cookedAiDone=(reqId,text)=>{
  const out=aiTargets.get(reqId);
  if(out){out.textContent=text;aiTargets.delete(reqId)}
};
window.__cookedAiError=(reqId,msg)=>{
  const out=aiTargets.get(reqId);
  if(out){out.textContent=msg||'No answer this time. Try again in a minute.';aiTargets.delete(reqId)}
};

const style='You coach a beginner rated about 500. Plain words, under 120 words, no em dashes, no markdown. Only state things you can verify from the moves. Give one lesson.';
$('go').onclick=()=>{
  const v=$('pgn').value.trim();
  if(!v){$('m2').textContent='Paste a PGN first.';return}
  const c=new Chess();
  if(!c.load_pgn(v,{sloppy:true})){$('m2').textContent='That PGN didn’t load. Copy the whole game again.';return}
  const player=o.user||'TheSilentAchiever';
  ask($('m2'),`${style} Roast the chess, playfully, never the person. The player is ${player} if named. Game:\n${v.slice(0,6000)}`);
};
$('clearPgn').onclick=()=>{$('pgn').value='';$('m2').textContent='Cleared. Paste another PGN anytime.'};
$('coach').onclick=()=>{
  if(!t.history().length){$('m3').textContent='Make a move first.';return}
  ask($('m3'),`${style} I am ${o.side==='w'?'White':'Black'} against a bot. Comment on my play. Current FEN: ${t.fen()}. Moves: ${t.pgn()}`);
};

function pasteInto(el,msgEl,label){
  if(bridge&&typeof bridge.readClipboard==='function'){
    const text=bridge.readClipboard();
    if(text){el.value=text;msgEl.textContent=label+' pasted.';return}
    msgEl.textContent='Clipboard is empty.';
    return;
  }
  if(navigator.clipboard?.readText){
    navigator.clipboard.readText().then(text=>{
      if(text){el.value=text;msgEl.textContent=label+' pasted.'}
      else msgEl.textContent='Clipboard is empty.';
    },()=>{msgEl.textContent='Long-press inside the box and tap Paste.'});
  }else{
    msgEl.textContent='Long-press inside the box and tap Paste.';
  }
}
$('pastePgn').onclick=()=>pasteInto($('pgn'),$('m2'),'PGN');
$('pasteJson').onclick=()=>pasteInto($('json'),$('m4'),'Data');

// Wrapped highlights Bento grid
const HIGHLIGHTS=[
  {title:'Rapid',val:'481',sub:'7 wins, 11 losses',icon:ICONS.clock,tone:''},
  {title:'Blitz',val:'561',sub:'4 wins, 7 losses',icon:ICONS.bolt,tone:''},
  {title:'Bullet',val:'130',sub:'8W 23L 2D. Please stop.',icon:ICONS.roast,tone:'is-hot'},
  {title:'Best puzzle',val:'1229',sub:'Brain works when asked',icon:ICONS.trophy,tone:'is-win'},
  {title:'Best finish',val:'Qg2#',sub:'Dec 24, 10 min game',icon:ICONS.cooked,tone:'is-win'},
  {title:'Worst collapse',val:'6 moves',sub:'Dec 13, mated by Qxf2',icon:ICONS.alert,tone:'is-hot'},
  {title:'Next target',val:'700 Rapid',sub:'By end of March',icon:ICONS.target,tone:'is-wide'}
];
const hlGrid=$('highlights');
HIGHLIGHTS.forEach(item=>{
  const card=document.createElement('div');
  card.className='bento-card'+(item.tone?' '+item.tone:'');
  const top=document.createElement('div');
  top.className='bento-top';
  const title=document.createElement('span');
  title.className='bento-title';
  title.textContent=item.title;
  const icon=document.createElement('span');
  icon.innerHTML=`<svg class="bento-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg>`;
  top.append(title,icon);
  const val=document.createElement('div');
  val.className='bento-val';
  val.textContent=item.val;
  const sub=document.createElement('div');
  sub.className='bento-sub';
  sub.textContent=item.sub;
  card.append(top,val,sub);
  hlGrid.append(card);
});

let db={games:{},stats:null,at:0};
try{db=JSON.parse(localStorage.getItem('games'))||db}catch(e){}
function formatSyncTime(ts){
  if(!ts)return'';
  try{return new Date(ts).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
  catch(e){return new Date(ts).toDateString()}
}
function keep(){return saveStore('games',db)}
function merge(j){
  let n=0;
  const me=(o.user||'').toLowerCase();
  if(j.saved){Object.assign(db.games,j.saved.games);db.stats=j.saved.stats||db.stats;return Object.keys(j.saved.games).length}
  if(j.chess_rapid||j.chess_blitz||j.chess_bullet||j.chess_daily){db.stats=j;return 0}
  if(!Array.isArray(j.games))throw new Error('Invalid games payload');
  for(const x of j.games){
    const side=['white','black'].find(c=>x[c]?.username?.toLowerCase()===me);
    if(!side||!x.uuid)continue;
    n++;
    db.games[x.uuid]={t:x.end_time,c:x.time_class,s:side,r:x[side].result,e:x[side].rating,p:(x.pgn||'').split('\n\n').pop().replace(/\{[^}]*\}/g,'').replace(/\s+/g,' ').trim()};
  }
  return n;
}
function show(){
  $('wrappedUserLabel').textContent='@'+(o.user||'TheSilentAchiever');
  const box=$('days');
  box.textContent='';
  if(db.stats){
    const card=document.createElement('div');
    card.className='day-card';
    const top=document.createElement('div');
    top.className='day-card-top';
    const tEl=document.createElement('span');tEl.className='day-title';tEl.textContent='Live ratings';
    const rEl=document.createElement('span');rEl.className='day-record';
    rEl.textContent=['rapid','blitz','bullet','daily'].map(k=>db.stats['chess_'+k]?.last?.rating??'-').join(' / ');
    top.append(tEl,rEl);
    const p=document.createElement('p');p.className='day-desc';p.textContent='Rapid / blitz / bullet / daily';
    card.append(top,p);
    box.append(card);
  }
  const days={},all=Object.values(db.games).sort((a,b)=>b.t-a.t);
  for(const x of all){
    const k=new Date(x.t*1000).toDateString(),d=days[k]||(days[k]={n:0,w:0,l:0,d:0,bullet:0,why:{},rate:{}});
    d.n++;
    if(x.r==='win')d.w++;else if(['checkmated','timeout','resigned','abandoned'].includes(x.r)){d.l++;d.why[x.r]=(d.why[x.r]||0)+1}else d.d++;
    if(x.c==='bullet')d.bullet++;
    d.rate[x.c]??=x.e;
  }
  if(all.length){
    const c=document.createElement('div');c.className='day-card';
    const top=document.createElement('div');top.className='day-card-top';
    const tt=document.createElement('span');tt.className='day-title';tt.textContent='Saved games';
    const rr=document.createElement('span');rr.className='day-record';rr.textContent=String(all.length);
    top.append(tt,rr);
    const desc=document.createElement('p');desc.className='day-desc';
    desc.textContent=db.at?`Kept on this device. Last synced ${formatSyncTime(db.at)}.`:'Kept on this device.';
    c.append(top,desc);
    box.append(c);
  }
  for(const[k,d]of Object.entries(days).slice(0,30)){
    const why=Object.entries(d.why).sort((a,b)=>b[1]-a[1])[0]?.[0];
    const tip=d.bullet?`${d.bullet} bullet games. Swap them for 15|10.`:why==='checkmated'?'Check every opponent check before you move.':why==='timeout'?'Play longer time controls.':d.l>d.w?'Stop after two losses in a row.':'Good day. Review one game anyway.';
    const c=document.createElement('div');c.className='day-card';
    const top=document.createElement('div');top.className='day-card-top';
    const tt=document.createElement('span');tt.className='day-title';tt.textContent=k;
    const rr=document.createElement('span');rr.className='day-record';rr.textContent=`${d.w}W ${d.l}L ${d.d}D`;
    top.append(tt,rr);
    const bar=document.createElement('div');bar.className='day-bar';
    const total=Math.max(1,d.n);
    const addSeg=(cls,n)=>{if(n>0){const seg=document.createElement('span');seg.className=cls;seg.style.width=(n/total*100)+'%';bar.append(seg)}};
    addSeg('seg-w',d.w);addSeg('seg-d',d.d);addSeg('seg-l',d.l);
    const desc=document.createElement('p');desc.className='day-desc';
    desc.textContent=`${d.n} games. ${why?'Most losses: '+why+'. ':''}Ratings: ${Object.entries(d.rate).map(e=>e.join(' ')).join(', ')}. ${tip}`;
    c.append(top,bar,desc);
    box.append(c);
  }
  if(!all.length&&!db.stats){
    const empty=document.createElement('div');empty.className='day-card';
    const desc=document.createElement('p');desc.className='day-desc';
    desc.textContent='No synced games yet. Tap Sync above or paste your Chess.com JSON.';
    empty.append(desc);
    box.append(empty);
  }
}
function done(msg){const ok=keep();show();$('m4').textContent=ok?msg:'Storage is full or blocked, so this was not saved.'}
$('read').onclick=()=>{
  try{
    const n=merge(JSON.parse($('json').value));
    $('json').value='';
    done(`Saved. ${n} games read.`);
  }catch(e){
    $('m4').textContent='That didn’t read. Copy the whole page and paste again.';
  }
};

let syncing=false;
function setSyncSpin(on){$('syncIcon')?.classList.toggle('spin',Boolean(on))}
window.__cookedSyncProgress=msg=>{$('m4').textContent=msg};
window.__cookedSyncSuccess=(statsJson,archivesJsonList,syncedAtMs)=>{
  syncing=false;setSyncSpin(false);
  try{
    let total=0;
    if(statsJson){merge(JSON.parse(statsJson))}
    const archives=JSON.parse(archivesJsonList||'[]');
    for(const raw of archives){if(raw){total+=merge(JSON.parse(raw))}}
    db.at=Number(syncedAtMs)||Date.now();
    done(`Synced (${total} games checked). Last synced ${formatSyncTime(db.at)}.`);
  }catch(e){
    const last=db.at?` Last synced ${formatSyncTime(db.at)}.`:'';
    $('m4').textContent='Could not read Chess.com response.'+last;
  }
};
window.__cookedSyncError=errMsg=>{
  syncing=false;setSyncSpin(false);
  const last=db.at?` Last synced ${formatSyncTime(db.at)}.`:'';
  $('m4').textContent=(errMsg||'Sync failed. Check your connection and try again.')+last;
};

async function sync(){
  if(syncing)return;
  const username=(o.user||'').trim();
  if(!username){$('m4').textContent='Enter your Chess.com username in Settings first.';return}
  syncing=true;setSyncSpin(true);
  $('m4').textContent='Syncing...';
  if(bridge&&typeof bridge.syncChessCom==='function'){
    try{bridge.syncChessCom(username,Number(db.at)||0);return}catch(e){}
  }
  const url='https://api.chess.com/pub/player/'+encodeURIComponent(username.toLowerCase());
  const get=async u=>{const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
  try{
    merge(await get(url+'/stats'));
    const{archives}=await get(url+'/games/archives');
    const cutoffDate=db.at?new Date(db.at-864e5*40):new Date(Date.now()-864e5*185);
    const from=cutoffDate.toISOString().slice(0,7).replace('-','/');
    let total=0;
    for(const a of archives){if(a.slice(-7)>=from)total+=merge(await get(a))}
    db.at=Date.now();
    syncing=false;setSyncSpin(false);
    done(`Synced (${total} games checked). Last synced ${formatSyncTime(db.at)}.`);
  }catch(e){
    syncing=false;setSyncSpin(false);
    const last=db.at?` Last synced ${formatSyncTime(db.at)}.`:'';
    $('m4').textContent='Auto sync is offline here. Paste your stats or games JSON instead.'+last;
  }
}
$('sync').onclick=sync;
$('backup').onclick=()=>{
  const payload=JSON.stringify({saved:db});
  $('json').value=payload;
  $('json').select();
  if(bridge&&typeof bridge.copyText==='function'){
    const ok=bridge.copyText(payload);
    $('m4').textContent=ok?'Backup copied.':'Copy the text in the box.';
    return;
  }
  navigator.clipboard?.writeText(payload).then(()=>$('m4').textContent='Backup copied.',()=>$('m4').textContent='Copy the text in the box.');
};

show();
if(db.at)$('m4').textContent=`Last synced ${formatSyncTime(db.at)}.`;
sync();
setInterval(sync,9e5);

// Grouped Settings UI
const redraw=()=>{load();twinDraw();show();window.OpeningsLab?.onTabActivated?.()};
const settingInputs={};
function syncSettingsControls(){
  if(settingInputs.sound)settingInputs.sound.checked=Boolean(o.sound);
}

const SETTING_GROUPS=[
  {title:'Board & Pieces',items:[
    ['theme','Board style',Object.keys(THEMES)],
    ['style','Piece style',['3D','2D']],
    ['pieces','Piece colours',Object.keys(SETS)],
    ['flip','Flip boards'],
    ['coords','Board letters & numbers'],
    ['dots','Show possible moves'],
    ['last','Highlight last move'],
    ['check','Highlight check']
  ]},
  {title:'Assists & Motion',items:[
    ['arrows','Move suggestion arrows'],
    ['anim','Smooth piece animations']
  ]},
  {title:'Audio',items:[
    ['sound','Wooden chess sounds'],
    ['volume','Volume','range']
  ]},
  {title:'Opponent & Sync',items:[
    ['side','Your colour vs twin',['w','b']],
    ['level','Twin level',['Easy','Normal','Hard']],
    ['delay','Twin speed',[150,400,1200]],
    ['user','Chess.com username','text']
  ]}
];

const settingsHost=$('settingsGroups');
SETTING_GROUPS.forEach(group=>{
  const card=document.createElement('div');
  card.className='settings-group';
  const heading=document.createElement('h2');
  heading.className='settings-group-title';
  heading.textContent=group.title;
  card.append(heading);
  group.items.forEach(([key,label,opts])=>{
    const row=document.createElement('label');
    row.className='setting-row';
    const text=document.createElement('span');
    text.textContent=label;
    row.append(text);

    if(Array.isArray(opts)){
      const sel=document.createElement('select');
      const names={w:'White',b:'Black',150:'Fast',400:'Normal',1200:'Slow'};
      opts.forEach(v=>sel.add(new Option(names[v]||v,v)));
      sel.value=o[key];
      sel.onchange=()=>{o[key]=sel.value;saveStore('opts',o);if(key==='side')$('new').onclick();redraw()};
      settingInputs[key]=sel;
      row.append(sel);
    }else if(opts==='range'){
      const wrap=document.createElement('div');wrap.className='range-wrap';
      const inp=document.createElement('input');
      inp.type='range';inp.min='0';inp.max='100';inp.value=o[key];
      const badge=document.createElement('span');badge.className='range-val';badge.textContent=o[key]+'%';
      inp.oninput=()=>{badge.textContent=inp.value+'%'};
      inp.onchange=()=>{o[key]=Number(inp.value);badge.textContent=o[key]+'%';saveStore('opts',o);if(o.sound)sound({flags:'n'},null)};
      settingInputs[key]=inp;
      wrap.append(inp,badge);
      row.append(wrap);
    }else if(opts==='text'){
      const inp=document.createElement('input');
      inp.type='text';inp.value=o[key]||'';inp.placeholder='Chess.com username';
      inp.onchange=()=>{o[key]=inp.value.trim();saveStore('opts',o);show()};
      settingInputs[key]=inp;
      row.append(inp);
    }else{
      const sw=document.createElement('span');sw.className='switch';
      const inp=document.createElement('input');inp.type='checkbox';inp.checked=Boolean(o[key]);
      const track=document.createElement('span');track.className='switch-track';
      inp.onchange=()=>{
        o[key]=inp.checked;
        saveStore('opts',o);
        if(key==='sound'){updateHeaderSoundIcon();if(o.sound)sound({flags:'n'},null)}
        redraw();
      };
      settingInputs[key]=inp;
      sw.append(inp,track);
      row.append(sw);
    }
    card.append(row);
  });
  settingsHost.append(card);
});

// App Updates section & in-app modal
const updateCard=document.createElement('div');
updateCard.className='settings-group';
const updTitle=document.createElement('h2');updTitle.className='settings-group-title';updTitle.textContent='App Updates';
const updBody=document.createElement('div');updBody.className='update-settings-body';
const verRow=document.createElement('div');verRow.className='update-ver-row';
const verLbl=document.createElement('span');verLbl.textContent='Installed version';
const verVal=document.createElement('b');verVal.textContent='v'+appVer;
verRow.append(verLbl,verVal);

const repoRow=document.createElement('label');repoRow.className='setting-row';
repoRow.style.padding='4px 0';repoRow.style.borderTop='0';
const repoLbl=document.createElement('span');repoLbl.textContent='GitHub repo';
const repoInput=document.createElement('input');
repoInput.type='text';
repoInput.placeholder=DEFAULT_UPDATE_REPO;
repoInput.setAttribute('aria-label','GitHub repository');
repoInput.value=(bridge&&typeof bridge.getUpdateRepo==='function'?bridge.getUpdateRepo():'')||DEFAULT_UPDATE_REPO;
repoInput.onchange=()=>{
  if(bridge&&typeof bridge.setUpdateRepo==='function'){
    const ok=bridge.setUpdateRepo(repoInput.value.trim());
    updateMsg.textContent=ok?'Update repo saved.':'Use format owner/repo.';
  }
};
repoRow.append(repoLbl,repoInput);

const updBtnRow=document.createElement('div');updBtnRow.className='update-btn-row';
const checkBtn=document.createElement('button');checkBtn.type='button';checkBtn.className='btn btn-primary';checkBtn.textContent='Check for updates';
const showModalBtn=document.createElement('button');showModalBtn.type='button';showModalBtn.className='btn btn-secondary';showModalBtn.textContent='Open update';showModalBtn.hidden=true;
updBtnRow.append(checkBtn,showModalBtn);

const updateMsg=document.createElement('p');
updateMsg.className='msg msg-compact';
updateMsg.setAttribute('aria-live','polite');
updateMsg.textContent='Updates are checked from GitHub Releases.';
updBody.append(verRow,repoRow,updBtnRow,updateMsg);
updateCard.append(updTitle,updBody);
settingsHost.append(updateCard);

let latestUpdate=null;
let autoShownVersion='';
let modalOpen=false;

function formatBytes(bytes){
  const n=Number(bytes)||0;
  if(n<=0)return'';
  if(n<1024*1024)return Math.round(n/1024)+' KB';
  return (n/(1024*1024)).toFixed(1)+' MB';
}

function setModalOpen(open){
  modalOpen=Boolean(open);
  $('updateModal').hidden=!modalOpen;
  try{bridge?.onOverlayStateChanged?.(modalOpen)}catch(e){}
}

function openReleaseUrl(url){
  if(!url)return;
  if(bridge&&typeof bridge.openReleaseUrl==='function'){
    const ok=bridge.openReleaseUrl(url);
    if(!ok)updateMsg.textContent='Could not open release link.';
  }else{
    window.open(url,'_blank','noopener,noreferrer');
  }
}

let dlState='idle'; // 'idle' | 'downloading' | 'completed' | 'needs_permission' | 'error'

function updateDownloadUi(opts){
  const box=$('modalDownloadBox');
  const btn=$('modalDownloadBtn');
  const lbl=$('modalDownloadLabel');
  const hint=$('modalDownloadHint');
  const fill=$('modalDlFill');
  const pctEl=$('modalDlPercent');
  const statusEl=$('modalDlStatus');
  const bytesEl=$('modalDlBytes');
  const track=$('modalDlTrack');
  const hasApk=Boolean(latestUpdate?.apkUrl);

  box.classList.remove('is-error');
  btn.className='btn btn-primary btn-full';

  if(dlState==='downloading'){
    box.hidden=false;
    const pct=Math.max(0,Math.min(100,Number(opts?.percent)||0));
    fill.style.width=pct+'%';
    pctEl.textContent=pct+'%';
    track.setAttribute('aria-valuenow',String(pct));
    statusEl.textContent=opts?.message||'Downloading update...';
    const doneTxt=formatBytes(opts?.downloadedBytes)||'0 KB';
    const totalTxt=formatBytes(opts?.totalBytes)||formatBytes(latestUpdate?.apkSizeBytes);
    bytesEl.textContent=totalTxt?`${doneTxt} / ${totalTxt}`:doneTxt;
    btn.className='btn btn-secondary btn-full';
    lbl.textContent='Cancel download';
    hint.textContent='Keep the app open while the update downloads.';
  }else if(dlState==='completed'){
    box.hidden=false;
    fill.style.width='100%';
    pctEl.textContent='100%';
    track.setAttribute('aria-valuenow','100');
    statusEl.textContent='Download complete';
    bytesEl.textContent=formatBytes(opts?.totalBytes||latestUpdate?.apkSizeBytes)||'Verified APK ready';
    lbl.textContent='Install update';
    hint.textContent='Tap Install update to open the Android installer.';
  }else if(dlState==='needs_permission'){
    box.hidden=false;
    fill.style.width='100%';
    pctEl.textContent='100%';
    track.setAttribute('aria-valuenow','100');
    statusEl.textContent='Permission needed to install';
    bytesEl.textContent=formatBytes(opts?.totalBytes||latestUpdate?.apkSizeBytes)||'APK downloaded';
    lbl.textContent='Allow & Install';
    hint.textContent='Enable "Install unknown apps" for Cooked Chess Lab, then return to install.';
  }else if(dlState==='error'){
    box.hidden=false;
    box.classList.add('is-error');
    fill.style.width='0%';
    pctEl.textContent='Error';
    track.setAttribute('aria-valuenow','0');
    statusEl.textContent=opts?.message||'Download failed';
    bytesEl.textContent='Check your connection or open the release on GitHub.';
    lbl.textContent='Retry download';
    hint.textContent='You can retry downloading in-app or open the release page directly.';
  }else{
    box.hidden=true;
    fill.style.width='0%';
    pctEl.textContent='0%';
    track.setAttribute('aria-valuenow','0');
    lbl.textContent=hasApk?'Download update':'Open release';
    hint.textContent=hasApk
      ?'Downloads the verified APK directly inside Cooked Chess Lab.'
      :'Opens the verified GitHub release page for this version.';
  }
}

function showUpdateModal(){
  if(!latestUpdate)return;
  $('updateModalTitle').textContent='Version '+latestUpdate.version;
  $('modalCurrentVer').textContent='v'+(latestUpdate.currentVersion||appVer);
  $('modalLatestVer').textContent=latestUpdate.version;

  const meta=$('modalMeta');
  meta.textContent='';
  const addMeta=txt=>{if(txt){const p=document.createElement('span');p.className='meta-pill';p.textContent=txt;meta.append(p)}};
  addMeta(latestUpdate.apkName);
  addMeta(formatBytes(latestUpdate.apkSizeBytes));
  addMeta(latestUpdate.publishedAt?'Released '+latestUpdate.publishedAt:'');

  $('modalNotes').textContent=latestUpdate.notes||'A newer build is available on GitHub Releases.';
  if(dlState!=='downloading'&&dlState!=='completed'&&dlState!=='needs_permission'){
    dlState='idle';
  }
  updateDownloadUi();
  setModalOpen(true);
}

window.__cookedDownloadProgress=(raw)=>{
  let data=null;
  if(typeof raw==='string'){try{data=JSON.parse(raw)}catch(e){return}}
  else if(raw&&typeof raw==='object'){data=raw}
  if(!data)return;
  if(data.state==='cancelled'){
    dlState='idle';
    updateDownloadUi();
    return;
  }
  dlState=data.state||'idle';
  updateDownloadUi(data);
};

window.__cookedInstallPermChanged=(allowed)=>{
  if(dlState==='needs_permission'&&allowed){
    dlState='completed';
    updateDownloadUi({totalBytes:latestUpdate?.apkSizeBytes});
  }
};

$('closeUpdateModal').onclick=()=>setModalOpen(false);
$('modalLaterBtn').onclick=()=>setModalOpen(false);
$('updateModal').onclick=e=>{if(e.target===$('updateModal'))setModalOpen(false)};
$('modalDownloadBtn').onclick=()=>{
  if(!latestUpdate)return;
  if(dlState==='downloading'){
    bridge?.cancelUpdateDownload?.();
    return;
  }
  if(dlState==='completed'){
    const ok=bridge?.installDownloadedApk?.();
    if(!ok){dlState='error';updateDownloadUi({message:'Could not launch installer.'})}
    return;
  }
  if(dlState==='needs_permission'){
    bridge?.openInstallPermissionSettings?.();
    return;
  }
  if(latestUpdate.apkUrl&&bridge&&typeof bridge.downloadUpdateApk==='function'){
    dlState='downloading';
    updateDownloadUi({percent:0,downloadedBytes:0,totalBytes:latestUpdate.apkSizeBytes,message:'Starting download...'});
    bridge.downloadUpdateApk(latestUpdate.apkUrl,Number(latestUpdate.apkSizeBytes)||0);
  }else{
    openReleaseUrl(latestUpdate.apkUrl||latestUpdate.url);
  }
};
$('modalReleaseBtn').onclick=()=>{
  if(!latestUpdate)return;
  openReleaseUrl(latestUpdate.url);
};
$('updatePill').onclick=showUpdateModal;
showModalBtn.onclick=showUpdateModal;

function triggerUpdateCheck(silent){
  if(!bridge||typeof bridge.checkForUpdate!=='function'){
    if(!silent)updateMsg.textContent='Update check is available inside the Android app.';
    return;
  }
  const repo=repoInput.value.trim()||DEFAULT_UPDATE_REPO;
  repoInput.value=repo;
  if(bridge.setUpdateRepo&&!bridge.setUpdateRepo(repo)){
    updateMsg.textContent='Use format owner/repo (example: Achiever10123/Chess).';
    return;
  }
  if(!silent)updateMsg.textContent='Checking GitHub Releases...';
  bridge.checkForUpdate(Boolean(silent));
}

checkBtn.onclick=()=>triggerUpdateCheck(false);
$('headerUpdateBtn').onclick=()=>{
  if(latestUpdate){showUpdateModal()}
  else{switchTab('set');triggerUpdateCheck(false)}
};

window.__cookedUpdateResult=(rawPayload)=>{
  let data=null;
  if(typeof rawPayload==='string'){
    try{data=JSON.parse(rawPayload)}catch(e){return}
  }else if(rawPayload&&typeof rawPayload==='object'){
    data=rawPayload;
  }
  if(!data)return;
  updateMsg.textContent=data.message||'';

  if(data.status==='available'&&data.url){
    latestUpdate=data;
    showModalBtn.hidden=false;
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
    showModalBtn.hidden=true;
    $('updatePill').hidden=true;
    $('headerUpdateDot').hidden=true;
    $('headerUpdateBtn').classList.remove('has-update');
  }
};

window.__cookedHandleBack=()=>{
  if(modalOpen){setModalOpen(false);return true}
  if(activeTab==='openings'&&window.OpeningsLab?.handleBack?.())return true;
  if(activeTab!=='cooked'){switchTab('cooked');return true}
  return false;
};

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&modalOpen)setModalOpen(false);
});

if(bridge&&typeof bridge.checkForUpdate==='function'){
  triggerUpdateCheck(true);
}

window.OpeningsLab?.init({$,draw,sound});
load();stats();$('new').onclick();
