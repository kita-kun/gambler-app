/* 3D カードゲーム：バカラとブラックジャック */
(()=>{
  const {THREE,scene,canvasTex,mat,say,addStation,dealer,wait}=C3D;
  const {fmt}=Casino;
  const q=id=>document.getElementById(id);

  function cardTable(C,label,lines){
    const g=new THREE.Group();g.position.copy(C);
    const felt=canvasTex(1024,512,(x,w,h)=>{
      x.fillStyle='#17573e';x.fillRect(0,0,w,h);x.strokeStyle='rgba(233,226,200,.8)';x.lineWidth=4;x.textAlign='center';x.textBaseline='middle';
      x.font='900 46px "Playfair Display",Georgia,serif';x.fillStyle='rgba(243,239,226,.85)';x.fillText(label,w/2,h*.2);
      lines(x,w,h);
    });
    const top=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.08,48),[mat({color:0x4a2c12}),mat({map:felt,roughness:.9}),mat({color:0x4a2c12})]);top.scale.set(1.6,1,.9);top.position.y=.86;g.add(top);
    const rail=new THREE.Mesh(new THREE.TorusGeometry(1,.07,10,64),mat({color:0x5a3417,roughness:.5}));rail.rotation.x=Math.PI/2;rail.scale.set(1.6,.9,1);rail.position.y=.9;g.add(rail);
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,.82,20),mat({color:0x2a1608}));leg.position.y=.41;g.add(leg);
    const shoeM=new THREE.Mesh(new THREE.BoxGeometry(.2,.1,.3),mat({color:0x3a1d0c,roughness:.5}));shoeM.position.set(.85,.95,-.35);shoeM.rotation.y=-.3;g.add(shoeM);
    return g;
  }
  const P=(C,x,z,i=0)=>new THREE.Vector3(C.x+x,.905+i*.0015,C.z+z);
  const isTen=r=>['10','J','Q','K'].includes(r);

  /* ================= バカラ ================= */
  {
    const C=new THREE.Vector3(8,0,6);
    const g=cardTable(C,'BACCARAT',(x,w,h)=>{
      x.strokeStyle='#6fa0e6';x.strokeRect(w*.18,h*.36,w*.28,h*.4);x.strokeStyle='#e0685c';x.strokeRect(w*.54,h*.36,w*.28,h*.4);
      x.font='700 36px Georgia,serif';x.fillStyle='#9fc0ec';x.fillText('PLAYER',w*.32,h*.84);x.fillStyle='#f0a39a';x.fillText('BANKER',w*.68,h*.84);
    });
    dealer(C.x,C.z-1.35,0,0x14141a);
    const cards=[];let shoe=Kit.shoe(),busy=false,board=null;
    const draw=()=>{if(shoe.length<20)shoe=Kit.shoe();return shoe.pop()};
    const pt=c=>{const r=c.slice(0,-1);return r==='A'?1:isTen(r)?0:+r};
    const tot=h=>h.reduce((a,c)=>a+pt(c),0)%10;
    const rank=c=>c.slice(0,-1);
    const from=()=>P(C,.85,-.35,6);
    function ui(){if(!board)return;const none=board.total()===0;q('bDeal')&&(q('bDeal').disabled=busy||none);q('bUndo')&&(q('bUndo').disabled=busy||none);q('bClear')&&(q('bClear').disabled=busy||none);q('bRe')&&(q('bRe').disabled=busy||!none||!board.canRebet())}
    async function go(){
      if(busy||!board||board.total()===0)return;
      if(board.total()>Casino.chips()){say('チップが足りません','','lose');return}
      busy=true;board.lock(true);board.commit();ui();Kit.clearCards(scene,cards);
      document.querySelectorAll('#gameUI .spot.hit').forEach(s=>s.classList.remove('hit'));
      const Pl=[],B=[];say('カードを配っています…');
      const put=async(h,side)=>{const c=draw();h.push(c);const xb=side==='P'?-.42:.28,i=h.length-1;
        const m=await Kit.deal(scene,c,from(),P(C,xb+(i<2?i*.13:.3),i<2?.05:.05,i),{side:i===2});cards.push(m);
        say(`プレイヤー ${tot(Pl)} ・ バンカー ${tot(B)}`);await wait(160)};
      await put(Pl,'P');await put(B,'B');await put(Pl,'P');await put(B,'B');
      let p=tot(Pl),b=tot(B);
      if(p<8&&b<8){let p3=null;if(p<=5){await put(Pl,'P');p3=pt(Pl[2]);p=tot(Pl)}
        const bd=p3===null?b<=5:b<=2||(b===3&&p3!==8)||(b===4&&p3>=2&&p3<=7)||(b===5&&p3>=4&&p3<=7)||(b===6&&p3>=6&&p3<=7);if(bd){await put(B,'B');b=tot(B)}}
      const res=p>b?'P':b>p?'B':'T',pp=rank(Pl[0])===rank(Pl[1]),bp=rank(B[0])===rank(B[1]);
      let net=0;const bets=board.bets;
      for(const[k,v]of Object.entries(bets)){
        if(k==='p')net+=res==='P'?v:res==='T'?0:-v;else if(k==='b')net+=res==='B'?Math.floor(v*.95):res==='T'?0:-v;
        else if(k==='t')net+=res==='T'?v*8:-v;else if(k==='pp')net+=pp?v*11:-v;else if(k==='bp')net+=bp?v*11:-v;}
      Casino.add(net);
      Rec.add('baccarat',{net,stake:board.total(),label:{P:'プレイヤー',B:'バンカー',T:'タイ'}[res]+` ${p}対${b}`});Rec.bac(res);
      q('gameUI').querySelector(`[data-bet="${{P:'p',B:'b',T:'t'}[res]}"]`)?.classList.add('hit');
      const head={P:'プレイヤーの勝ち',B:'バンカーの勝ち',T:'タイ'}[res];
      say(`${head}　${net>0?'+':net<0?'−':'±'}${fmt(Math.abs(net))}`,`プレイヤー ${p} ・ バンカー ${b}${pp?' ・ Pペア':''}${bp?' ・ Bペア':''}`,net>0?'win':net<0?'lose':'');
      if(net>0)Fx.win({net,stake:board.total(),label:head});
      board.clear();busy=false;board.lock(false);ui();
    }
    addStation({id:'baccarat',name:'バカラ',group:g,center:C,radius:1.75,reach:1.6,
      approach:new THREE.Vector3(C.x,0,C.z+2.3),sign:'BACCARAT',signColor:'#9fc0ec',
      seat:{pos:new THREE.Vector3(C.x,1.32,C.z+.85),look:new THREE.Vector3(C.x,.9,C.z+.05)},
      busy:()=>busy,
      enter(el){
        el.innerHTML=`<div class="g-spots" style="grid-template-columns:1fr 1.6fr 1.2fr 1.6fr 1fr"><button class="spot" data-bet="pp" style="border-color:#6fa0e6">Pペア<small>11倍</small></button><button class="spot" data-bet="p" style="border-color:#6fa0e6"><b>PLAYER</b><small>1倍</small></button><button class="spot" data-bet="t" style="border-color:#4cbf80"><b>TIE</b><small>8倍</small></button><button class="spot" data-bet="b" style="border-color:#e0685c"><b>BANKER</b><small>0.95倍</small></button><button class="spot" data-bet="bp" style="border-color:#e0685c">Bペア<small>11倍</small></button></div>
          <div class="g-row" style="margin-top:6px"><button class="btn" id="bUndo">1つ戻す</button><button class="btn" id="bClear">クリア</button><button class="btn" id="bRe">同じ賭け</button><button class="btn main" id="bDeal">配る</button></div>`;
        board=Kit.getBoard(ui);Kit.showChips(true);board.render();
        q('bDeal').onclick=go;q('bUndo').onclick=()=>board.undo();q('bClear').onclick=()=>board.clear();q('bRe').onclick=()=>board.rebet();
        say('勝つと思うほうにチップを置いて「配る」','9に近いほうが勝ち');ui();
      },
      leave(){if(board){board.clear();board=null}Kit.showChips(false)},
    });
  }

  /* ================= ブラックジャック ================= */
  {
    const C=new THREE.Vector3(8,0,-6);
    const g=cardTable(C,'BLACKJACK PAYS 3 TO 2',(x,w,h)=>{
      x.font='700 28px Georgia,serif';x.fillStyle='rgba(243,239,226,.7)';x.fillText('DEALER MUST STAND ON 17',w/2,h*.3);
      x.beginPath();x.arc(w/2,h*.74,46,0,7);x.strokeStyle='#d9b25f';x.stroke();
    });
    dealer(C.x,C.z-1.35,0,0x1b1b1f);
    const cards=[];let shoe=Kit.shoe(),busy=false,phase='bet',PH=[],DH=[],hole=null,bet=0,board=null;
    const draw=()=>{if(shoe.length<30)shoe=Kit.shoe();return shoe.pop()};
    function value(h){let t=0,a=0;for(const c of h){const r=c.slice(0,-1);if(r==='A'){t+=11;a++}else if(isTen(r))t+=10;else t+=+r}while(t>21&&a){t-=10;a--}return{t,soft:a>0}}
    const bj=h=>h.length===2&&value(h).t===21;
    const from=()=>P(C,.85,-.35,6);
    async function give(h,who,faceUp=true){const c=draw();h.push(c);const i=h.length-1;
      const to=who==='D'?P(C,-.065+i*.13,-.33,i):P(C,-.065+i*.13,.2,i);
      const m=await Kit.deal(scene,c,from(),to,{faceUp});cards.push(m);if(!faceUp)hole=m;return m}
    function show(){q('bjBtns').classList.toggle('hidden',phase!=='play');q('bjBet').classList.toggle('hidden',phase!=='bet');
      if(q('jDouble'))q('jDouble').disabled=!(PH.length===2&&Casino.chips()>=bet*2);if(q('jDeal'))q('jDeal').disabled=busy||!board||board.total()===0}
    function ui(){if(q('jDeal'))show()}
    async function start(){
      if(busy||phase!=='bet'||!board||board.total()===0)return;
      bet=board.total();if(bet>Casino.chips()){say('チップが足りません','','lose');return}
      busy=true;board.lock(true);board.commit();Kit.clearCards(scene,cards);PH=[];DH=[];hole=null;
      say('カードを配っています…');
      await give(PH,'P');await give(DH,'D');await give(PH,'P');await give(DH,'D',false);
      busy=false;
      if(bj(PH)||bj(DH)){await reveal();return finish(bj(PH)&&bj(DH)?'push':bj(PH)?'bj':'lose')}
      phase='play';say(`あなた ${value(PH).t}`,'ヒットかスタンドか？');show();
    }
    async function reveal(){if(hole){await Kit.flip(hole);hole=null}}
    async function hit(){if(busy||phase!=='play')return;busy=true;await give(PH,'P');busy=false;const v=value(PH).t;if(v>21){await reveal();return finish('bust')}if(v===21)return stand();say(`あなた ${v}`,'ヒットかスタンドか？');show()}
    async function stand(){if(phase!=='play')return;phase='dealer';busy=true;show();await reveal();
      while(value(DH).t<17){say(`ディーラー ${value(DH).t}`,'ディーラーが引いています');await wait(350);await give(DH,'D')}
      busy=false;const p=value(PH).t,d=value(DH).t;finish(d>21?'win':p>d?'win':p<d?'lose':'push')}
    async function dbl(){if(busy||phase!=='play'||PH.length!==2||Casino.chips()<bet*2)return;bet*=2;busy=true;await give(PH,'P');busy=false;if(value(PH).t>21){await reveal();return finish('bust')}phase='play';stand()}
    function finish(r){
      phase='bet';const net=r==='bj'?Math.floor(bet*1.5):r==='win'?bet:r==='push'?0:-bet;Casino.add(net);
      const p=value(PH).t,d=value(DH).t;
      const head={bj:'ブラックジャック！',win:d>21?'勝ち（ディーラーがバースト）':'勝ち',push:'引き分け',lose:bj(DH)?'負け（ディーラーBJ）':'負け',bust:'バースト'}[r];
      say(`${head}　${net>0?'+':net<0?'−':'±'}${fmt(Math.abs(net))}`,`あなた ${p} ・ ディーラー ${d}`,net>0?'win':net<0?'lose':'');
      Rec.add('blackjack',{net,stake:bet,label:`${head} ${p}対${d}`});
      if(net>0)Fx.win({net,stake:bet,label:head});
      board.clear();board.lock(false);show();
    }
    addStation({id:'blackjack',name:'ブラックジャック',group:g,center:C,radius:1.75,reach:1.6,
      approach:new THREE.Vector3(C.x,0,C.z+2.3),sign:'BLACKJACK',signColor:'#f7d774',
      seat:{pos:new THREE.Vector3(C.x,1.32,C.z+.85),look:new THREE.Vector3(C.x,.9,C.z-.08)},
      busy:()=>busy||phase==='play'||phase==='dealer',
      enter(el){
        el.innerHTML=`<div id="bjBet"><div class="g-spots" style="grid-template-columns:1fr"><button class="spot" data-bet="bj"><b>賭け金</b><small>チップを選んで、ここを押して置く</small></button></div>
          <div class="g-row" style="margin-top:6px"><button class="btn" id="jClear">クリア</button><button class="btn" id="jRe">同じ賭け</button><button class="btn main" id="jDeal">配る</button></div></div>
          <div class="g-row hidden" id="bjBtns"><button class="btn main" id="jHit">ヒット</button><button class="btn" id="jStand">スタンド</button><button class="btn" id="jDouble">ダブル</button></div>`;
        board=Kit.getBoard(ui);Kit.showChips(true);board.render();
        q('jDeal').onclick=start;q('jHit').onclick=hit;q('jStand').onclick=stand;q('jDouble').onclick=dbl;q('jClear').onclick=()=>board.clear();q('jRe').onclick=()=>board.rebet();
        phase='bet';say('賭け金を置いて「配る」','21に近づけてディーラーより高ければ勝ち');show();
      },
      leave(){if(board){board.clear();board=null}Kit.showChips(false)},
    });
  }
})();
