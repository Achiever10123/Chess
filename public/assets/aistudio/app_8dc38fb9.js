const $=id=>document.getElementById(id);
const tabs={cooked:'Cooked',roast:'Roast',twin:'Evil twin',wrapped:'Wrapped',set:'Settings'};
for(const k in tabs){const b=document.createElement('button');b.textContent=tabs[k];b.setAttribute('aria-selected',k==='cooked');
b.onclick=()=>{for(const j in tabs)$(j).hidden=j!==k;[...$('nav').children].forEach(x=>x.setAttribute('aria-selected',x===b))};$('nav').append(b)}

const G={p:'<circle cx="22.5" cy="13" r="6"/><path d="M15 36Q17 23 22.5 19Q28 23 30 36Z"/>',r:'<path d="M12 8h5v4h3V8h5v4h3V8h5v11l-4 3v14H16V22l-4-3Z"/>',n:'<path d="M14 36C14 26 22 25 22 20L13 24L9 19L20 9L22 4L26 9C35 13 35 25 32 36Z"/><circle cx="21" cy="14" r="1.5"/>',b:'<circle cx="22.5" cy="8" r="3"/><path d="M22.5 11C12 20 14 28 18 31L15 36h15l-3-5C31 28 33 20 22.5 11Z"/>',q:'<path d="M8 13l8 12 1-16 5.5 15L28 9l1 16 8-12-5 23H13Z"/><circle cx="8" cy="12" r="2.5"/><circle cx="17" cy="8" r="2.5"/><circle cx="28" cy="8" r="2.5"/><circle cx="37" cy="12" r="2.5"/>',k:'<path d="M20 3h5v5h5v5h-5v6h-5v-6h-5V8h5Z"/><path d="M13 36C4 22 16 14 22.5 23C29 14 41 22 32 36Z"/>'};
const THEMES={Felt:['#e9dfc4','#4f7a63'],Walnut:['#f0d9b5','#a0714f'],Ocean:['#dde7ee','#5b82a6'],Slate:['#d9d9de','#70707c'],Candy:['#fde3ec','#c96f98']};
const SETS={Classic:['#fff','#222'],Wood:['#f6dfb4','#6b3a1e'],Neon:['#aef6ff','#4b1d7a']};
let o={style:'3D',theme:'Felt',pieces:'Classic',coords:true,dots:true,last:true,check:true,sound:true,volume:60,side:'w',level:'Normal',flip:false,delay:400,user:'TheSilentAchiever'};
try{o={...o,...JSON.parse(localStorage.getItem('opts'))}}catch(e){}
function draw(el,game,flip,onMove,sel){el.textContent='';
if(o.flip)flip=!flip;el.classList.toggle('s3',o.style==='3D');const[L,D]=THEMES[o.theme],[W,B]=SETS[o.pieces],last=game.history({verbose:true}).pop(),to=sel?game.moves({square:sel,verbose:true}).map(m=>m.to):[];
for(let i=0;i<64;i++){const n=flip?63-i:i,f=n%8,r=8-Math.floor(n/8),sq='abcdefgh'[f]+r,p=game.get(sq),b=document.createElement('button');
b.style.backgroundColor=(f+r)%2?D:L;
if(p)b.innerHTML=`<svg viewBox="0 0 45 45" fill="${p.color==='w'?W:B}" stroke="${p.color==='w'?'#222':'#eee'}" stroke-width="1.5" stroke-linejoin="round">${G[p.type]}<rect x="10" y="35" width="25" height="6" rx="2"/>${o.style==='3D'?`<g fill="url(#sh)" stroke="none">${G[p.type]}<rect x="10" y="35" width="25" height="6" rx="2"/></g><path d="M13 35Q22.5 38 32 35M11 39Q22.5 42 34 39" fill="none" stroke="#0007"/>`:''}</svg>`;
if(sq===sel)b.classList.add('sel');if(o.dots&&to.includes(sq))b.classList.add('dot');
if(o.last&&last&&(last.from===sq||last.to===sq))b.classList.add('last');
if(o.check&&p&&p.type==='k'&&p.color===game.turn()&&game.in_check())b.classList.add('chk');
if(o.coords){const add=(c,x)=>{const s=document.createElement('small');s.className=c;s.textContent=x;b.append(s)};if(i%8===0)add('rk',r);if(i>55)add('fl','abcdefgh'[f])}
b.setAttribute('aria-label',sq+(p?' '+p.color+p.type:''));
b.onclick=()=>{if(to.includes(sq))onMove(sel,sq);else draw(el,game,flip!==o.flip,onMove,p&&p.color===game.turn()?sq:null)};
el.append(b)}}
let ac;
function sound(m,game){if(!o.sound)return;try{ac=ac||new AudioContext();ac.resume();const notes=game.in_checkmate()?[523,659,784,1047]:game.in_check()?[880,880]:m.captured?[220,150]:[420];
notes.forEach((hz,k)=>{const a=ac.createOscillator(),v=ac.createGain(),at=ac.currentTime+k*.09;a.type='triangle';a.frequency.value=hz;v.gain.setValueAtTime(o.volume/300+.001,at);v.gain.exponentialRampToValueAtTime(.001,at+.08);a.connect(v).connect(ac.destination);a.start(at);a.stop(at+.09)})}catch(e){}}

const P=[
['Dec 30. You’re Black. Stop the mate.','e4 e5 Bc4 Bc5 Qf3 Nf6 Nc3 b6 Nd5 Nxd5 Bxd5','safe'],
['Dec 13. You’re White. Don’t walk into mate.','c4 e5 e4 Bc5 d3 d6 h4 h6 g4 Qf6','safe'],
['Dec 17. You’re Black. Something is aimed at f7.','e4 g6 Bc4 b5 Bb3 Ba6 Qf3','safe'],
['Dec 24. You’re Black. Mate in one.','e4 d6 Nc3 e5 Nf3 Bg4 Bc4 c5 O-O Nf6 d3 Be7 h3 Bh5 g4 Nxg4 hxg4 Bxg4 Nb5 O-O Bd5 Qd7 Qd2 Bxf3 Bc4 Qg4+ Kh2','mate'],
['Dec 19. You’re Black. Finish it.','d4 f5 Nf3 c6 Nc3 d6 Bg5 c5 dxc5 g6 Nd5 Nf6 Nf4 h5 Nxg6 Ne4 Nd4 Nxg5 Nf3 Bh6 Nxh8 Ne4 cxd6 Qa5+ Nd2 Nxd2 Qxd2','mate']];
let s={score:0,streak:0,again:0},i=0,g;
try{s=JSON.parse(localStorage.getItem('lab'))||s}catch(e){}
const mateIn1=x=>x.moves().some(m=>m.includes('#'));
function stats(){$('score').textContent=`Score ${s.score}. Streak ${s.streak}. Same mistake again: ${s.again}.`;try{localStorage.setItem('lab',JSON.stringify(s))}catch(e){}}
function load(){const [t,mv]=P[i];g=new Chess();mv.split(' ').forEach(m=>g.move(m));$('task').textContent=`${i+1} of ${P.length}. ${t}`;$('m1').textContent='Tap a piece, then a square.';
const flip=g.turn()==='b';let done=false;
const play=(from,to)=>{if(done)return;done=true;const mv=g.move({from,to,promotion:'q'}),san=mv.san;sound(mv,g);
const ok=P[i][2]==='mate'?g.in_checkmate():!mateIn1(g);
if(ok){s.score++;s.streak++}else{s.streak=0;s.again++}
$('m1').textContent=ok?(P[i][2]==='mate'?`${san}. Checkmate. Chef, not cooked.`:`${san} stops the mate in one. It may not be the best move, but you survived.`):(P[i][2]==='mate'?`${san} isn’t mate. The kill was right there.`:`${san} allows mate in one. Cooked. Again.`);
draw($('b1'),g,flip,play);stats()};
draw($('b1'),g,flip,play)}
$('retry').onclick=load;$('next').onclick=()=>{i=(i+1)%P.length;load()};

let t;
let timer;
function twinDraw(){draw($('b2'),t,o.side==='b',(from,to)=>{if(t.turn()!==o.side)return;sound(t.move({from,to,promotion:'q'}),t);twinDraw();wait()})}
function wait(){clearTimeout(timer);timer=setTimeout(()=>{bot();twinDraw()},+o.delay)}
function bot(){if(t.game_over())return end();const ms=t.moves({verbose:true}),any=a=>a[Math.random()*a.length|0];
const safe=ms.filter(m=>{t.move(m);const bad=mateIn1(t);t.undo();return!bad}),val={p:1,n:3,b:3,r:5,q:9},best=safe.filter(m=>m.captured).sort((a,b)=>val[b.captured]-val[a.captured])[0];
const mate=ms.find(m=>m.san.includes('#')),wing=ms.filter(m=>m.piece==='p'&&'abgh'.includes(m.from[0])),cap=ms.filter(m=>m.captured);
const m=mate||(t.history().length<12&&wing.length&&Math.random()<.6?any(wing):cap.length&&Math.random()<.8?any(cap):any(ms));
const pick=mate||(o.level==='Easy'?any(ms):o.level==='Hard'?best||any(safe.length?safe:ms):m);
sound(t.move(pick),t);$('m3').textContent='Twin played '+pick.san;if(t.game_over())end()}
function end(){$('m3').textContent=t.in_checkmate()?(t.turn()===o.side?'The twin mated you. Embarrassing for both of you.':'Checkmate. You beat your worst habits.'):'Draw.'}
$('new').onclick=()=>{clearTimeout(timer);t=new Chess();$('m3').textContent='Your move.';twinDraw();if(o.side==='b')wait()};
$('undo').onclick=()=>{clearTimeout(timer);if(!t.history().length)return;t.undo();if(t.turn()!==o.side)t.undo();twinDraw();if(t.turn()!==o.side)wait()};

const ready=window.claude?claude.use('sample'):Promise.resolve(null);
async function ask(out,prompt){const ai=await ready;if(!ai){out.textContent='AI isn’t available in this view.';return}
out.textContent='Thinking...';try{const r=await ai(prompt,{onText:({text})=>out.textContent=text});out.textContent=r.text}catch(e){out.textContent='No answer this time. Try again in a minute.'}}
const style='You coach a beginner rated about 500. Plain words, under 120 words, no em dashes, no markdown. Only state things you can verify from the moves. Give one lesson.';
$('go').onclick=()=>{const v=$('pgn').value.trim();if(!v){$('m2').textContent='Paste a PGN first.';return}
const c=new Chess();if(!c.load_pgn(v,{sloppy:true})){$('m2').textContent='That PGN didn’t load. Copy the whole game again.';return}
ask($('m2'),`${style} Roast the chess, playfully, never the person. The player is TheSilentAchiever if named. Game:\n${v.slice(0,6000)}`)};
$('coach').onclick=()=>{if(!t.history().length){$('m3').textContent='Make a move first.';return}ask($('m3'),`${style} I am ${o.side==='w'?'White':'Black'} against a bot. Comment on my play. Current FEN: ${t.fen()}. Moves: ${t.pgn()}`)};

[['Rapid','481','7 wins, 11 losses'],['Blitz','561','4 wins, 7 losses'],['Bullet','130','8 wins, 23 losses, 2 draws. Please stop.'],['Best puzzle rating','1229','Your brain works when you let it.'],['Best finish','Qg2#','Dec 24, ten minute game'],['Worst collapse','6 moves','Dec 13, mated by Qxf2'],['Next target','700','Rapid, by end of March']]
.forEach(([a,b,c])=>{const d=document.createElement('div');d.className='card';d.textContent=a;const n=document.createElement('b');n.textContent=b;d.append(n,c);$('wrapped').append(d)});
$('wrapped').append($('days'));
function add(title,big,text){const d=document.createElement('div');d.className='card';d.textContent=title;const n=document.createElement('b');n.textContent=big;d.append(n,text);$('days').append(d)}
let db={games:{},stats:null,at:0};
try{db=JSON.parse(localStorage.getItem('games'))||db}catch(e){}
function keep(){try{localStorage.setItem('games',JSON.stringify(db));return true}catch(e){return false}}
function merge(j){let n=0;const me=o.user.toLowerCase();
if(j.saved){Object.assign(db.games,j.saved.games);db.stats=j.saved.stats||db.stats;return Object.keys(j.saved.games).length}
if(j.chess_rapid||j.chess_blitz||j.chess_bullet){db.stats=j;return 0}
if(!j.games)throw 0;
for(const x of j.games){const side=['white','black'].find(c=>x[c].username.toLowerCase()===me);if(!side)continue;n++;
db.games[x.uuid]={t:x.end_time,c:x.time_class,s:side,r:x[side].result,e:x[side].rating,p:(x.pgn||'').split('\n\n').pop().replace(/\{[^}]*\}/g,'').replace(/\s+/g,' ').trim()}}return n}
function show(){$('days').textContent='';
if(db.stats)add('Current ratings',['rapid','blitz','bullet','daily'].map(k=>db.stats['chess_'+k]?.last.rating??'-').join(' / '),'Rapid / blitz / bullet / daily');
const days={},all=Object.values(db.games).sort((a,b)=>b.t-a.t);
for(const x of all){const k=new Date(x.t*1000).toDateString(),d=days[k]||(days[k]={n:0,w:0,l:0,d:0,bullet:0,why:{},rate:{}});d.n++;
if(x.r==='win')d.w++;else if(['checkmated','timeout','resigned','abandoned'].includes(x.r)){d.l++;d.why[x.r]=(d.why[x.r]||0)+1}else d.d++;
if(x.c==='bullet')d.bullet++;d.rate[x.c]??=x.e}
if(all.length)add('Saved games',all.length,'Kept on this device.');
for(const[k,d]of Object.entries(days).slice(0,30)){const why=Object.entries(d.why).sort((a,b)=>b[1]-a[1])[0]?.[0];
const tip=d.bullet?`${d.bullet} bullet games. Swap them for 15|10.`:why==='checkmated'?'Check every opponent check before you move.':why==='timeout'?'Play longer time controls.':d.l>d.w?'Stop after two losses in a row.':'Good day. Review one game anyway.';
add(k,`${d.w}W ${d.l}L ${d.d}D`,`${d.n} games. ${why?'Most losses: '+why+'. ':''}Ratings: ${Object.entries(d.rate).map(e=>e.join(' ')).join(', ')}. ${tip}`)}}
function done(msg){const ok=keep();show();$('m4').textContent=ok?msg:'Storage is full or blocked, so this was not saved.'}
$('read').onclick=()=>{try{const n=merge(JSON.parse($('json').value));$('json').value='';done(`Saved. ${n} games read.`)}catch(e){$('m4').textContent='That didn’t read. Copy the whole page and paste again.'}};
async function sync(){const url='https://api.chess.com/pub/player/'+encodeURIComponent(o.user.toLowerCase()),get=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r.json()};
$('m4').textContent='Syncing...';
try{merge(await get(url+'/stats'));const{archives}=await get(url+'/games/archives'),from=db.at?new Date(db.at-864e5*40).toISOString().slice(0,7).replace('-','/'):'';
for(const a of archives)if(a.slice(-7)>=from)merge(await get(a));db.at=Date.now();done('Synced.')}
catch(e){$('m4').textContent='Auto sync is blocked or offline here. Paste your stats or games page instead.'}}
$('sync').onclick=sync;
$('backup').onclick=()=>{$('json').value=JSON.stringify({saved:db});$('json').select();navigator.clipboard?.writeText($('json').value).then(()=>$('m4').textContent='Backup copied.',()=>$('m4').textContent='Copy the text in the box.')};
show();sync();setInterval(sync,9e5);
const redraw=()=>{load();twinDraw()};
for(const[key,label,opts]of[['theme','Board style',Object.keys(THEMES)],['style','Piece style',['3D','2D']],['pieces','Piece colours',Object.keys(SETS)],['coords','Board letters and numbers'],['dots','Show possible moves'],['last','Highlight last move'],['check','Highlight check'],['flip','Flip boards'],['sound','Sound'],['volume','Volume','range'],['side','Your colour vs twin',['w','b']],['level','Twin level',['Easy','Normal','Hard']],['delay','Twin speed',[150,400,1200]],['user','Chess.com username','text']]){
const l=document.createElement('label'),c=document.createElement(Array.isArray(opts)?'select':'input');l.textContent=label;
if(Array.isArray(opts))for(const v of opts){const names={w:'White',b:'Black',150:'Fast',400:'Normal',1200:'Slow'};c.add(new Option(names[v]||v,v))}else c.type=opts||'checkbox';
if(c.type==='checkbox')c.checked=o[key];else c.value=o[key];
c.onchange=()=>{o[key]=c.type==='checkbox'?c.checked:c.value;try{localStorage.setItem('opts',JSON.stringify(o))}catch(e){}if(key==='side')$('new').onclick();redraw()};
l.append(c);$('set').append(l)}
load();stats();$('new').onclick();
