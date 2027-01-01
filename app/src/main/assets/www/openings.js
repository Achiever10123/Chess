(function(){
  const OPENINGS=[
    {
      id:'italian',name:'Italian Game',eco:'C50',cat:'e4',side:'w',level:'Beginner',
      stats:{white:38,draw:31,black:31,games:'18.4M'},
      summary:'Rapid piece development aimed directly at the weak f7 square.',
      trap:'Watch for 3...Nd4? or early Qxf7 blunders. Always castle safely before attacking.',
      moves:[
        ['e4','Claim the center and free the queen and f1 bishop.'],
        ['e5','Black fights back symmetrically for central space.'],
        ['Nf3','Develop the knight with tempo by attacking e5.'],
        ['Nc6','Solid defense protecting e5 and eyeing d4.'],
        ['Bc4','Target f7, Black’s weakest early square.'],
        ['Bc5','Classical Giuoco Piano reply mirroring pressure on f2.'],
        ['c3','Prepare a strong d4 central pawn strike.'],
        ['Nf6','Develop and attack e4; classic Italian tension.']
      ]
    },
    {
      id:'ruy-lopez',name:'Ruy Lopez',eco:'C60',cat:'e4',side:'w',level:'Club',
      stats:{white:39,draw:35,black:26,games:'14.1M'},
      summary:'Timeless strategic pressure against the knight defending e5.',
      trap:'After 3...a6 4. Ba4 Nf6 5. O-O Be7, avoid grabbing e5 blindly without checking ...Qd4.',
      moves:[
        ['e4','Take the center and open lines for both pieces.'],
        ['e5','Black mirrors to keep equal central footing.'],
        ['Nf3','Develop with a direct threat on the e5 pawn.'],
        ['Nc6','Defend e5 while bringing the queenside knight out.'],
        ['Bb5','Pin-pressure on the defender of e5 (the Spanish opening).'],
        ['a6','Ask the bishop immediately if it wants to trade or retreat.'],
        ['Ba4','Keep the bishop active along the strong a4-e8 diagonal.'],
        ['Nf6','Develop and counterattack the white e4 pawn.'],
        ['O-O','Tuck the king away and prepare a rook lift on e1.'],
        ['Be7','Unpin the e-file so Black can castle safely next.']
      ]
    },
    {
      id:'sicilian',name:'Sicilian Defense',eco:'B20',cat:'e4',side:'b',level:'Sharp',
      stats:{white:34,draw:32,black:34,games:'24.8M'},
      summary:'Asymmetrical fight for the center using the c-pawn for winning chances.',
      trap:'Do not neglect king safety or fall behind in development after trading on d4.',
      moves:[
        ['e4','White stakes out classic central space.'],
        ['c5','Stop d4 from forming an uncontested duo and create imbalance.'],
        ['Nf3','Prepare the open d4 pawn break.'],
        ['d6','Control e5 and clear a diagonal for the c8 bishop.'],
        ['d4','Break open the center immediately.'],
        ['cxd4','Trade a wing pawn for a central pawn.'],
        ['Nxd4','Recapture centrally with the active knight.'],
        ['Nf6','Attack e4 immediately with development.'],
        ['Nc3','Defend e4 and control d5.'],
        ['a6','Najdorf setup: prevent Bb5/Nb5 and prepare ...e5 or ...b5.']
      ]
    },
    {
      id:'french',name:'French Defense',eco:'C00',cat:'e4',side:'b',level:'Club',
      stats:{white:37,draw:34,black:29,games:'9.6M'},
      summary:'Rock-solid pawn chain built to counterattack White’s center.',
      trap:'Your c8 bishop can get cramped behind e6. Always plan ...c5 to undermine d4.',
      moves:[
        ['e4','White claims open space with the king pawn.'],
        ['e6','Prepare ...d5 while keeping the king shielded.'],
        ['d4','Grab full central control with two pawns.'],
        ['d5','Challenge e4 immediately.'],
        ['Nc3','Defend e4 and add pressure on d5.'],
        ['Nf6','Attack e4 and force White to declare the center.'],
        ['Bg5','Pin the knight supporting d5.'],
        ['Be7','Calmly break the pin and get ready to castle.'],
        ['e5','Gain space and kick the f6 knight.'],
        ['Nfd7','Reroute the knight while keeping eyes on c5 and f6.']
      ]
    },
    {
      id:'caro-kann',name:'Caro-Kann Defense',eco:'B10',cat:'e4',side:'b',level:'Beginner',
      stats:{white:35,draw:36,black:29,games:'11.2M'},
      summary:'Safe, reliable answer to 1. e4 that keeps your light-squared bishop free.',
      trap:'Avoid passive moves after 4...Bf5. Remember to create a retreat square with ...h6 if needed.',
      moves:[
        ['e4','White takes immediate central space.'],
        ['c6','Support ...d5 without blocking the c8 bishop.'],
        ['d4','Build a broad pawn center.'],
        ['d5','Strike right at the heart of White’s center.'],
        ['Nc3','Develop and defend the e4 pawn.'],
        ['dxe4','Trade to open the diagonal for the c8 bishop.'],
        ['Nxe4','Recapture with an active central knight.'],
        ['Bf5','Develop the bishop outside the pawn chain with tempo.'],
        ['Ng3','Chase the bishop to win space.'],
        ['Bg6','Keep the bishop active along the h7-b1 diagonal.']
      ]
    },
    {
      id:'london',name:'London System',eco:'D02',cat:'d4',side:'w',level:'Beginner',
      stats:{white:38,draw:34,black:28,games:'13.9M'},
      summary:'Flexible pyramid setup that works safely against almost any reply.',
      trap:'If Black plays an early ...Qb6 attacking b2, answer calmly with Qc1 or Qb3.',
      moves:[
        ['d4','Claim the center with the protected queen pawn.'],
        ['d5','Stake out equal room in the middle.'],
        ['Bf4','Bring the dark-squared bishop out before closing the chain.'],
        ['Nf6','Develop toward the center and control e4.'],
        ['e3','Support d4 and open the path for the f1 bishop.'],
        ['c5','Challenge White’s center immediately.'],
        ['c3','Complete the sturdy London pawn pyramid.'],
        ['Nc6','Add pressure on d4 while developing smoothly.'],
        ['Nd2','Natural knight square backing up e4 and f3.'],
        ['e6','Solidify d5 and prepare ...Bd6.']
      ]
    },
    {
      id:'queens-gambit',name:'Queen’s Gambit',eco:'D06',cat:'d4',side:'w',level:'Club',
      stats:{white:40,draw:36,black:24,games:'15.5M'},
      summary:'Classic offer of the c-pawn to dominate the center and activate pieces.',
      trap:'Black cannot easily hold the c4 pawn if they accept it; e3/e4 regains it fast.',
      moves:[
        ['d4','Occupy the center safely.'],
        ['d5','Stop an unchecked e4 advance.'],
        ['c4','Offer a wing pawn to deflect Black’s d5 pawn.'],
        ['e6','Decline solidly and keep a pawn on d5.'],
        ['Nc3','Develop and increase tension on d5.'],
        ['Nf6','Support d5 and control e4.'],
        ['Bg5','Pin the knight that helps defend the center.'],
        ['Be7','Unpin cleanly and prepare kingside castling.'],
        ['e3','Strengthen d4 and open the light-squared bishop.'],
        ['O-O','Secure the king before opening the position.']
      ]
    },
    {
      id:'kings-indian',name:'King’s Indian Defense',eco:'E60',cat:'d4',side:'b',level:'Sharp',
      stats:{white:38,draw:32,black:30,games:'8.9M'},
      summary:'Hypermodern counterattack letting White build space before striking back.',
      trap:'Do not delay ...e5 or ...c5 too long, or White’s queenside attack arrives first.',
      moves:[
        ['d4','Start with solid central presence.'],
        ['Nf6','Control e4 flexibly before committing pawns.'],
        ['c4','Expand on the queenside and fight for d5.'],
        ['g6','Prepare to fianchetto the bishop onto the long diagonal.'],
        ['Nc3','Claim space and support e4.'],
        ['Bg7','Aim the monster bishop straight down h8-a1.'],
        ['e4','Take the full classical center.'],
        ['d6','Stop e5 from kicking the knight and prepare ...e5.'],
        ['Nf3','Develop smoothly to reinforce d4 and e5.'],
        ['O-O','Castle fast before launching the counterattack.']
      ]
    },
    {
      id:'scandinavian',name:'Scandinavian Defense',eco:'B01',cat:'e4',side:'b',level:'Beginner',
      stats:{white:41,draw:27,black:32,games:'7.4M'},
      summary:'Direct challenge to 1. e4 that opens the board right away.',
      trap:'Tuck the queen back to a5 or d6 quickly so White knights do not win free tempos.',
      moves:[
        ['e4','Open with the king pawn.'],
        ['d5','Immediately contest e4 on move one.'],
        ['exd5','White accepts the challenge and opens the e-file.'],
        ['Qxd5','Recapture right away with active centralization.'],
        ['Nc3','Develop while attacking the exposed queen.'],
        ['Qa5','Step safely to the side and pin-eye the knight.'],
        ['d4','Claim the open central square.'],
        ['Nf6','Develop and keep watch on e4 and d5.'],
        ['Nf3','Calm development preparing Bc4 or Bd2.'],
        ['c6','Give the queen a clean c7 retreat and blunt Nc3 jumps.']
      ]
    },
    {
      id:'english',name:'English Opening',eco:'A10',cat:'Flank',side:'w',level:'Club',
      stats:{white:38,draw:35,black:27,games:'10.2M'},
      summary:'Flexible flank opening controlling d5 from the side with positional depth.',
      trap:'Be ready to transpose into reversed Sicilian lines with an extra tempo.',
      moves:[
        ['c4','Control d5 from the flank without moving a central pawn yet.'],
        ['e5','Black grabs central space immediately (reversed Sicilian).'],
        ['Nc3','Add a second attacker to the d5 square.'],
        ['Nf6','Develop cleanly and prepare ...d5.'],
        ['Nf3','Attack e5 while preparing a kingside fianchetto.'],
        ['Nc6','Defend e5 and echo the four-knights setup.'],
        ['g3','Prepare Bg2 to intensify pressure across the long diagonal.'],
        ['d5','Strike early in the center to open lines.'],
        ['cxd5','Trade off the flank pawn for Black’s central pawn.'],
        ['Nxd5','Active knight recapture creating dynamic play.']
      ]
    }
  ];

  const SVG_NS={
    search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    back:'<path d="M15 18l-6-6 6-6"/>',
    prev:'<path d="M15 18l-6-6 6-6"/>',
    next:'<path d="M9 18l6-6-6-6"/>',
    first:'<path d="M18 18l-6-6 6-6"/><path d="M8 6v12"/>',
    play:'<polygon points="7 4 19 12 7 20 7 4" fill="currentColor" stroke="none"/>',
    pause:'<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
    hint:'<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.3 1 2.1V17h6v-.2c0-.8.3-1.6 1-2.1A7 7 0 0 0 12 2z"/>',
    flip:'<path d="M7 16V4m0 0L3 8m4-4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/>',
    reset:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    alert:'<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    check:'<path d="M20 6L9 17l-5-5"/>'
  };

  let deps=null;
  let filterCat='All';
  let searchQ='';
  let activeOpening=null;
  let mode='explore'; // 'explore' | 'practice'
  let ply=0;
  let practiceFlip=false;
  let exploreFlip=false;
  let autoTimer=null;
  let replyTimer=null;
  let mastered={};
  let practiceArrows=[];
  let practiceDone=false;

  try{mastered=JSON.parse(localStorage.getItem('openings_mastered'))||{}}catch(e){mastered={}}

  function saveMastered(){
    try{localStorage.setItem('openings_mastered',JSON.stringify(mastered))}catch(e){}
  }

  function svgIcon(name){
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_NS[name]||''}</svg>`;
  }

  function buildGameAtPly(op,count){
    const g=new Chess();
    let lastMv=null;
    const lim=Math.max(0,Math.min(count,op.moves.length));
    for(let k=0;k<lim;k++){
      lastMv=g.move(op.moves[k][0],{sloppy:true});
    }
    return {game:g,lastMv};
  }

  function stopTimers(){
    if(autoTimer){clearInterval(autoTimer);autoTimer=null}
    if(replyTimer){clearTimeout(replyTimer);replyTimer=null}
    const playBtn=deps?.$('opPlayBtn');
    if(playBtn){
      playBtn.setAttribute('aria-label','Auto play');
      playBtn.innerHTML=svgIcon('play')+'<span>Play</span>';
    }
  }

  function buildWdlBar(stats,large){
    const wrap=document.createElement('div');
    wrap.className='wdl-wrap'+(large?' is-large':'');
    const bar=document.createElement('div');
    bar.className='wdl-bar';
    const mk=(cls,pct)=>{
      const s=document.createElement('span');
      s.className=cls;
      s.style.width=pct+'%';
      return s;
    };
    bar.append(mk('wdl-w',stats.white),mk('wdl-d',stats.draw),mk('wdl-b',stats.black));
    const legend=document.createElement('div');
    legend.className='wdl-legend';
    const items=[
      ['wdl-dot-w',`W ${stats.white}%`],
      ['wdl-dot-d',`D ${stats.draw}%`],
      ['wdl-dot-b',`B ${stats.black}%`]
    ];
    items.forEach(([cls,txt])=>{
      const sp=document.createElement('span');
      sp.className='wdl-item';
      const dot=document.createElement('i');dot.className=cls;
      sp.append(dot,document.createTextNode(txt));
      legend.append(sp);
    });
    if(large&&stats.games){
      const vol=document.createElement('span');
      vol.className='wdl-games';
      vol.textContent=stats.games+' games';
      legend.append(vol);
    }
    wrap.append(bar,legend);
    return wrap;
  }

  const previewCache=new Map();
  let catalogDirty=true;
  let lastThemeKey='';

  function getPreviewGame(op){
    let cached=previewCache.get(op.id);
    if(!cached){
      cached=buildGameAtPly(op,Math.min(6,op.moves.length)).game;
      previewCache.set(op.id,cached);
    }
    return cached;
  }

  function renderCatalog(){
    const host=deps.$('openingsList');
    if(!host)return;
    const themeKey=typeof deps.getThemeKey==='function'?deps.getThemeKey():'';
    if(themeKey!==lastThemeKey){
      lastThemeKey=themeKey;
      catalogDirty=true;
    }
    const q=searchQ.trim().toLowerCase();
    const list=OPENINGS.filter(op=>{
      if(filterCat!=='All'&&op.cat!==filterCat)return false;
      if(q&&!(op.name.toLowerCase().includes(q)||op.eco.toLowerCase().includes(q)||op.summary.toLowerCase().includes(q)))return false;
      return true;
    });

    const frag=document.createDocumentFragment();
    if(!list.length){
      const empty=document.createElement('div');
      empty.className='surface-box';
      const p=document.createElement('p');
      p.className='msg msg-compact';
      p.textContent='No openings match that filter.';
      empty.append(p);
      frag.append(empty);
      host.textContent='';
      host.append(frag);
      catalogDirty=false;
      return;
    }

    list.forEach(op=>{
      const card=document.createElement('button');
      card.type='button';
      card.className='opening-card';

      const head=document.createElement('div');
      head.className='opening-card-head';

      if(typeof deps.renderMiniBoard==='function'){
        const thumb=document.createElement('div');
        thumb.className='mini-board-thumb';
        thumb.setAttribute('aria-hidden','true');
        thumb.innerHTML=deps.renderMiniBoard(getPreviewGame(op),op.side==='b');
        head.append(thumb);
      }

      const meta=document.createElement('div');
      meta.className='opening-card-meta';

      const top=document.createElement('div');
      top.className='opening-card-top';
      const left=document.createElement('div');
      left.className='opening-title-wrap';
      const eco=document.createElement('span');
      eco.className='eco-badge';
      eco.textContent=op.eco;
      const name=document.createElement('span');
      name.className='opening-name';
      name.textContent=op.name;
      left.append(eco,name);

      const chip=document.createElement('span');
      const isDone=Boolean(mastered[op.id]);
      chip.className='tag'+(isDone?' is-accent':op.level==='Sharp'?' is-hot':'');
      chip.textContent=isDone?'Practiced':op.level;
      top.append(left,chip);

      const sum=document.createElement('p');
      sum.className='opening-summary';
      sum.textContent=op.summary;

      meta.append(top,sum);
      head.append(meta);

      const linePreview=document.createElement('div');
      linePreview.className='opening-line-preview';
      linePreview.textContent=formatLinePreview(op.moves.slice(0,6));

      card.append(head,buildWdlBar(op.stats,false),linePreview);
      card.onclick=()=>openDetail(op,'explore');
      frag.append(card);
    });
    host.textContent='';
    host.append(frag);
    catalogDirty=false;
  }

  function formatLinePreview(movePairs){
    let out=[];
    for(let i=0;i<movePairs.length;i+=2){
      const num=Math.floor(i/2)+1;
      const w=movePairs[i][0];
      const b=movePairs[i+1]?(' '+movePairs[i+1][0]):'';
      out.push(`${num}. ${w}${b}`);
    }
    return out.join('  ');
  }

  function updateMovePills(){
    const strip=deps.$('opMoveStrip');
    if(!strip||!activeOpening)return;
    strip.textContent='';
    activeOpening.moves.forEach((pair,idx)=>{
      if(idx%2===0){
        const num=document.createElement('span');
        num.className='ply-num';
        num.textContent=(Math.floor(idx/2)+1)+'.';
        strip.append(num);
      }
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='ply-btn'+(idx+1===ply?' is-active':'')+(mode==='practice'&&idx+1>ply?' is-hidden-ply':'');
      btn.textContent=(mode==='practice'&&idx+1>ply)?'???':pair[0];
      btn.disabled=mode==='practice';
      btn.onclick=()=>{
        if(mode!=='explore')return;
        stopTimers();
        ply=idx+1;
        practiceArrows=[];
        const {game,lastMv}=buildGameAtPly(activeOpening,ply);
        deps.sound(lastMv,game);
        renderBoardAndInfo(lastMv);
      };
      strip.append(btn);
    });
  }

  function setOpMsg(text,tone){
    deps.$('mOp').textContent=text;
    const box=deps.$('mOpBox');
    if(!box)return;
    box.classList.remove('is-ok','is-bad','is-hint');
    if(tone)box.classList.add(tone);
  }

  function getBookMoveObj(op,index){
    if(!op||index<0||index>=op.moves.length)return null;
    const {game}=buildGameAtPly(op,index);
    return game.move(op.moves[index][0],{sloppy:true});
  }

  function renderBoardAndInfo(animMove){
    if(!activeOpening)return;
    const op=activeOpening;
    const {game}=buildGameAtPly(op,ply);
    const isBlackTurn=game.turn()==='b';
    deps.$('opTurnDot').classList.toggle('is-black',isBlackTurn);
    deps.$('opTurnText').textContent=ply>=op.moves.length?'Line complete':(isBlackTurn?'Black':'White')+' to move';
    deps.$('opPlyMeta').textContent=`Move ${ply} / ${op.moves.length}`;

    let arrows=[...practiceArrows];
    if(mode==='explore'&&ply<op.moves.length&&!arrows.length){
      // Show subtle green preview arrow for the next book move while exploring
      const nextBook=getBookMoveObj(op,ply);
      if(nextBook)arrows.push({from:nextBook.from,to:nextBook.to,color:'#3cc47c',opacity:0.78});
    }

    const onMove=(from,to)=>{
      if(mode!=='practice'||practiceDone)return;
      if(game.turn()!==op.side)return;
      const expected=getBookMoveObj(op,ply);
      if(!expected)return;
      if(from===expected.from&&to===expected.to){
        const mv=game.move({from,to,promotion:'q'});
        deps.sound(mv,game);
        ply++;
        practiceArrows=[];
        const note=op.moves[ply-1][1];
        if(ply>=op.moves.length){
          practiceDone=true;
          mastered[op.id]=true;
          catalogDirty=true;
          saveMastered();
          setOpMsg(`Mastered ${op.name}. ${note}`,'is-ok');
          renderBoardAndInfo(mv);
        }else{
          setOpMsg(`Good move (${mv.san}). ${note}`,'is-ok');
          renderBoardAndInfo(mv);
          scheduleOpponentReply();
        }
      }else{
        const tried=game.move({from,to,promotion:'q'});
        const label=tried?tried.san:(from+to);
        practiceArrows=[{from:expected.from,to:expected.to,color:'#3cc47c',opacity:0.95}];
        setOpMsg(`Off book (${label}). Follow the green arrow for ${expected.san}.`,'is-bad');
        renderBoardAndInfo(null);
      }
    };

    const flip=mode==='practice'?practiceFlip:exploreFlip;
    deps.draw(deps.$('b3'),game,flip,onMove,null,animMove,arrows);
    updateMovePills();

    if(mode==='explore'){
      if(ply===0){
        setOpMsg(`${op.summary} Tap Next or Play to walk the main line.`,'');
      }else{
        const [san,note]=op.moves[ply-1];
        const moveNum=Math.floor((ply-1)/2)+1;
        const prefix=(ply-1)%2===0?`${moveNum}. ${san}`:`${moveNum}... ${san}`;
        setOpMsg(`${prefix}: ${note}`,ply===op.moves.length?'is-ok':'');
      }
    }
  }

  function scheduleOpponentReply(){
    if(replyTimer)clearTimeout(replyTimer);
    replyTimer=setTimeout(()=>{
      if(!activeOpening||mode!=='practice'||ply>=activeOpening.moves.length)return;
      const {game}=buildGameAtPly(activeOpening,ply);
      if(game.turn()===activeOpening.side)return;
      const reply=getBookMoveObj(activeOpening,ply);
      if(!reply)return;
      const played=game.move(reply.san,{sloppy:true});
      deps.sound(played,game);
      ply++;
      practiceArrows=[];
      if(ply>=activeOpening.moves.length){
        practiceDone=true;
        mastered[activeOpening.id]=true;
        catalogDirty=true;
        saveMastered();
        setOpMsg(`Line complete! You finished ${activeOpening.name}.`,'is-ok');
      }else{
        setOpMsg(`Opponent played ${played.san}. Your turn.`,'');
      }
      renderBoardAndInfo(played);
    },480);
  }

  function setMode(nextMode){
    stopTimers();
    mode=nextMode;
    practiceArrows=[];
    practiceDone=false;
    const isPractice=mode==='practice';
    deps.$('opModeExplore').setAttribute('aria-selected',String(!isPractice));
    deps.$('opModePractice').setAttribute('aria-selected',String(isPractice));
    deps.$('opExploreControls').hidden=isPractice;
    deps.$('opPracticeControls').hidden=!isPractice;

    if(isPractice&&activeOpening){
      ply=0;
      practiceFlip=activeOpening.side==='b';
      const sideName=activeOpening.side==='w'?'White':'Black';
      setOpMsg(`Practice as ${sideName}. Play the book moves on the board.`,'is-hint');
      renderBoardAndInfo(null);
      if(activeOpening.side==='b'){
        scheduleOpponentReply();
      }
    }else{
      renderBoardAndInfo(null);
    }
  }

  function openDetail(op,initialMode){
    stopTimers();
    activeOpening=op;
    ply=0;
    practiceFlip=op.side==='b';
    exploreFlip=op.side==='b';
    practiceArrows=[];
    practiceDone=false;

    deps.$('openingsCatalog').hidden=true;
    deps.$('openingsDetail').hidden=false;
    deps.$('opDetailEco').textContent=op.eco;
    deps.$('opDetailName').textContent=op.name;
    deps.$('opDetailSummary').textContent=op.summary;
    deps.$('opTrapText').textContent=op.trap;

    const statsHost=deps.$('opDetailStats');
    statsHost.textContent='';
    statsHost.append(buildWdlBar(op.stats,true));

    setMode(initialMode||'explore');
  }

  function closeDetail(){
    stopTimers();
    activeOpening=null;
    deps.$('openingsDetail').hidden=true;
    deps.$('openingsCatalog').hidden=false;
    const themeKey=typeof deps.getThemeKey==='function'?deps.getThemeKey():'';
    if(catalogDirty||themeKey!==lastThemeKey){renderCatalog()}
  }

  function stepNext(){
    if(!activeOpening||ply>=activeOpening.moves.length){stopTimers();return}
    ply++;
    practiceArrows=[];
    const {game,lastMv}=buildGameAtPly(activeOpening,ply);
    deps.sound(lastMv,game);
    renderBoardAndInfo(lastMv);
    if(ply>=activeOpening.moves.length)stopTimers();
  }

  function toggleAutoPlay(){
    if(!activeOpening)return;
    if(autoTimer){stopTimers();return}
    if(ply>=activeOpening.moves.length)ply=0;
    const playBtn=deps.$('opPlayBtn');
    playBtn.setAttribute('aria-label','Pause auto play');
    playBtn.innerHTML=svgIcon('pause')+'<span>Pause</span>';
    stepNext();
    autoTimer=setInterval(stepNext,1150);
  }

  function init(sharedDeps){
    deps=sharedDeps;

    // Filter chips
    const cats=['All','e4','d4','Flank'];
    const labels={All:'All',e4:'1. e4',d4:'1. d4',Flank:'Flank'};
    const bar=deps.$('openingsFilterBar');
    if(bar){
      bar.textContent='';
      cats.forEach(c=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='filter-chip';
        btn.setAttribute('aria-pressed',String(c===filterCat));
        btn.textContent=labels[c];
        btn.onclick=()=>{
          filterCat=c;
          Array.from(bar.children).forEach(el=>el.setAttribute('aria-pressed','false'));
          btn.setAttribute('aria-pressed','true');
          renderCatalog();
        };
        bar.append(btn);
      });
    }

    const search=deps.$('openingsSearch');
    if(search){
      search.oninput=()=>{searchQ=search.value;renderCatalog()};
    }

    deps.$('opBackBtn').onclick=closeDetail;
    deps.$('opModeExplore').onclick=()=>setMode('explore');
    deps.$('opModePractice').onclick=()=>setMode('practice');

    deps.$('opStartBtn').onclick=()=>{stopTimers();deps.playTick?.();ply=0;practiceArrows=[];renderBoardAndInfo(null)};
    deps.$('opPrevBtn').onclick=()=>{
      stopTimers();
      if(ply<=0)return;
      ply--;
      practiceArrows=[];
      const {game,lastMv}=buildGameAtPly(activeOpening,ply);
      deps.sound(lastMv,game);
      renderBoardAndInfo(null);
    };
    deps.$('opNextBtn').onclick=()=>{stopTimers();stepNext()};
    deps.$('opPlayBtn').onclick=toggleAutoPlay;

    deps.$('opHintBtn').onclick=()=>{
      if(!activeOpening||mode!=='practice'||practiceDone)return;
      const expected=getBookMoveObj(activeOpening,ply);
      if(!expected)return;
      deps.playTick?.();
      practiceArrows=[{from:expected.from,to:expected.to,color:'#3cc47c',opacity:0.95}];
      setOpMsg(`Hint: play ${expected.san} (${expected.from} to ${expected.to}).`,'is-hint');
      renderBoardAndInfo(null);
    };
    deps.$('opFlipBtn').onclick=()=>{deps.playTick?.();practiceFlip=!practiceFlip;renderBoardAndInfo(null)};
    const opHeaderFlip=deps.$('opHeaderFlipBtn');
    if(opHeaderFlip)opHeaderFlip.onclick=()=>{
      deps.playTick?.();
      if(mode==='practice')practiceFlip=!practiceFlip;
      else exploreFlip=!exploreFlip;
      renderBoardAndInfo(null);
    };
    deps.$('opRestartBtn').onclick=()=>{deps.playTick?.();setMode('practice')};

    catalogDirty=true;
  }

  function handleBack(){
    if(activeOpening){closeDetail();return true}
    return false;
  }

  function onTabActivated(){
    if(activeOpening){renderBoardAndInfo(null)}
    else{
      const themeKey=typeof deps.getThemeKey==='function'?deps.getThemeKey():'';
      if(catalogDirty||themeKey!==lastThemeKey){renderCatalog()}
    }
  }

  window.OpeningsLab={init,handleBack,onTabActivated,OPENINGS};
})();
