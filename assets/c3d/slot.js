/* 3D スロット：奥の壁に5台。台ごとに隠れた設定（1〜6、10〜40回ごとに切り替わる）。5ライン・確定・リーチ・ロングフリーズ */
(()=>{
  const {THREE,canvasTex,mat,tween,say,addStation,wait}=C3D;
  const {fmt}=Casino;
  const q=id=>document.getElementById(id);
  const rnd=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/2**32};
  const SYMS=['seven','bar','bell','melon','cherry','star'];
  const NAMES={seven:'セブン',bar:'BAR',bell:'ベル',melon:'スイカ',cherry:'チェリー',star:'スター'};
  const SETW={1:[1,2,2.798,4,3.597,6.242],2:[1,2,3.065,4,4.13,5.922],3:[1,2,3.276,4,4.553,5.668],4:[1,2,3.504,4,5.008,5.395],5:[1,2,3.706,4,5.412,5.153],6:[1,2,3.928,4,5.856,4.886]};
  const PAY=[['seven',3,150],['bar',3,60],['bell',3,25],['melon',3,12],['cherry',3,10],['star',3,6],['cherry',2,4],['cherry',1,2]];
  const LINES=[['top','①上の横',[[0,0],[1,0],[2,0]]],['mid','②中央',[[0,1],[1,1],[2,1]]],['bot','③下の横',[[0,2],[1,2],[2,2]]],['d1','④斜め↘',[[0,0],[1,1],[2,2]]],['d2','⑤斜め↗',[[0,2],[1,1],[2,0]]]];
  function pick(st){const w=SETW[st]||SETW[3],T=w.reduce((a,b)=>a+b,0);let r=rnd()*T;for(let i=0;i<6;i++){if((r-=w[i])<0)return SYMS[i]}return 'star'}
  function evaluate(line){for(let i=0;i<PAY.length;i++){const[s,n,m]=PAY[i];if(n===3&&line.every(x=>x===s))return{i,m};if(s==='cherry'&&n<3&&line.slice(0,n).every(x=>x==='cherry')&&(n===2?line[2]!=='cherry':line[1]!=='cherry'))return{i,m}}return null}
  function evalGrid(g,stake){const wins=[];let sum=0;for(const[id,name,cells]of LINES){const w=evaluate(cells.map(([r,k])=>g[r][k]));if(w){wins.push({id,name,cells,...w});sum+=w.m}}return{wins,back:Math.floor(stake*sum/LINES.length)}}

  // 絵柄の材質
  const symMat={};
  Kit.symReady.then(()=>{for(const s of SYMS){const t=canvasTex(128,128,(x,w,h)=>{const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#e6dfcc');gr.addColorStop(.5,'#fbf8ef');gr.addColorStop(1,'#e6dfcc');x.fillStyle=gr;x.fillRect(0,0,w,h);const im=Kit.symImg[s];if(im){const sc=s==='bar'?.95:.8;const iw=w*sc,ih=s==='bar'?iw*50/80:iw;x.drawImage(im,(w-iw)/2,(h-ih)/2,iw,ih)}});symMat[s].map=t;symMat[s].needsUpdate=true}});
  for(const s of SYMS)symMat[s]=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5});

  // [id, 中央の高さ, 傾き, 色, 番号, 左端の高さ, 右端の高さ]
  const LINE_DEF=[['top',.077,0,0xff6a5a,1,.077,.077],['mid',0,0,0xffd75a,2,0,0],['bot',-.077,0,0x5ac8ff,3,-.077,-.077],['d1',0,-1,0x7dff7a,4,.077,-.077],['d2',0,1,0xff7ad9,5,-.077,.077]];
  const LINE_IDLE=.22;
  const badgeCache={};
  function badgeTex(no,col){return badgeCache[no]||(badgeCache[no]=canvasTex(64,64,(x,w,h)=>{x.fillStyle='#'+col.toString(16).padStart(6,'0');x.beginPath();x.arc(32,32,30,0,7);x.fill();x.fillStyle='#1b0a0e';x.font='900 40px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillText(no,32,35)}))}
  const N=16,R=.2,STEP=Math.PI*2/N,PH=2*R*Math.tan(Math.PI/N)*1.02;
  const plateGeo=new THREE.PlaneGeometry(.17,PH);
  const machines=[];
  const bodyCol=[0x7a1f2b,0x1f3f7a,0x6a2a7a,0x1f6a4a,0x8a5a1a];
  for(let mi=0;mi<5;mi++){
    const X=-4+mi*2,Z=-13.2;
    const g=new THREE.Group();g.position.set(X,0,Z);
    const body=new THREE.Mesh(new THREE.BoxGeometry(.86,1.95,.5),mat({color:bodyCol[mi],roughness:.45,metalness:.2}));body.position.set(0,.975,-.33);g.add(body);
    const trim=mat({color:0xd9b25f,metalness:.85,roughness:.3});
    // 上の看板
    const topTex=canvasTex(256,96,(x,w,h)=>{x.fillStyle='#1b0a0e';x.fillRect(0,0,w,h);x.font='900 46px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.shadowColor='#ffd75a';x.shadowBlur=14;x.fillStyle='#ffd75a';x.fillText('LUCKY 7',w/2,h/2);x.font='700 18px sans-serif';x.shadowBlur=0;x.fillStyle='#f3d9dc';x.fillText(`${mi+1}番台`,w-36,h-14)});
    const topLight=new THREE.Mesh(new THREE.PlaneGeometry(.8,.3),new THREE.MeshBasicMaterial({map:topTex}));topLight.position.set(0,1.78,.345);g.add(topLight);
    const glowMat=new THREE.MeshBasicMaterial({color:0xffd75a});
    const glow=new THREE.Mesh(new THREE.BoxGeometry(.9,.04,.62),glowMat);glow.position.set(0,1.97,-.04);glow.scale.set(1,1,1.4);g.add(glow);
    // リール
    const reels=[];
    const back=new THREE.Mesh(new THREE.PlaneGeometry(.66,.5),mat({color:0x0d0405}));back.position.set(0,1.25,-.079);g.add(back);
    for(let r=0;r<3;r++){
      const reel=new THREE.Group();reel.position.set((r-1)*.19,1.25,.12);g.add(reel);
      const plates=[];for(let k=0;k<N;k++){const p=new THREE.Mesh(plateGeo,symMat[SYMS[k%6]]);const a=k*STEP;p.position.set(0,R*Math.sin(a),R*Math.cos(a));p.rotation.x=-a;reel.add(p);plates.push(p)}
      reels.push({reel,plates,rot:0,idx:0});
    }
    // 窓の枠（リールの上下を隠す）
    const fm=mat({color:bodyCol[mi],roughness:.45,metalness:.2});
    const FD=.42,FZ=.13,WH=.118;// 窓はちょうど3段ぶん
    const fTop=new THREE.Mesh(new THREE.BoxGeometry(.86,.5,FD),fm);fTop.position.set(0,1.25+WH+.25,FZ);g.add(fTop);
    const fBot=new THREE.Mesh(new THREE.BoxGeometry(.86,.5,FD),fm);fBot.position.set(0,1.25-WH-.25,FZ);g.add(fBot);
    [[-.36],[.36]].forEach(([x])=>{const s=new THREE.Mesh(new THREE.BoxGeometry(.14,WH*2,FD),fm);s.position.set(x,1.25,FZ);g.add(s)});
    [[0,WH],[0,-WH]].forEach(([x,y])=>{const b=new THREE.Mesh(new THREE.BoxGeometry(.6,.012,.012),trim);b.position.set(x,1.25+y,.345);g.add(b)});
    [-.29,.29].forEach(x=>{const b=new THREE.Mesh(new THREE.BoxGeometry(.012,WH*2,.012),trim);b.position.set(x,1.25,.345);g.add(b)});
    // 当たりライン（5本：横3本・斜め2本）。いつもうっすら見えていて、当たると光る
    const lines={};
    const D=Math.atan2(.154,.38);
    LINE_DEF.forEach(([id,y,rz,col,no,yl,yr])=>{
      const m=new THREE.Mesh(new THREE.PlaneGeometry(id.startsWith('d')?.6:.56,.007),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:LINE_IDLE,depthWrite:false}));
      m.position.set(0,1.25+y,.35);m.rotation.z=rz*D;m.userData.col=col;g.add(m);lines[id]=m;
      // 窓の左右に番号の札
      [[-1,yl],[1,yr]].forEach(([sd,yy])=>{const b=new THREE.Mesh(new THREE.PlaneGeometry(.042,.042),new THREE.MeshBasicMaterial({map:badgeTex(no,col)}));
        b.position.set(sd*(no>3?.392:.328),1.25+yy,.352);g.add(b)});
    });
    // 台の前の棚とボタン
    const shelf=new THREE.Mesh(new THREE.BoxGeometry(.86,.06,.3),trim);shelf.position.set(0,.86,.42);g.add(shelf);
    const btn=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.03,20),new THREE.MeshStandardMaterial({color:0xe8452c,emissive:0x5a0a00}));btn.position.set(.25,.905,.45);g.add(btn);
    const stool=new THREE.Mesh(new THREE.CylinderGeometry(.2,.16,.6,20),mat({color:0x2a1608}));stool.position.set(0,.3,1.05);g.add(stool);
    const M={g,reels,lines,glowMat,X,Z,st:1+Math.floor(rnd()*6),left:10+Math.floor(rnd()*31),party:0,rainbow:0};
    machines.push(M);
  }

  // 回転（target: 各リールの [上,中,下]）
  function setGrid(reel,idx,col){reel.plates[(idx+1)%N].material=symMat[col[0]];reel.plates[idx].material=symMat[col[1]];reel.plates[(idx-1+N)%N].material=symMat[col[2]]}
  function spinReel(M,r,col,ms,{reverse=false}={}){
    const R0=M.reels[r];R0.rot=((R0.rot%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
    const idx=Math.floor(rnd()*N);
    // 途中は適当な絵柄
    R0.plates.forEach((p,k)=>{if(Math.abs(k-idx)>1&&Math.abs(k-idx)<N-1)p.material=symMat[SYMS[Math.floor(rnd()*6)]]});
    setGrid(R0,idx,col);
    const end=idx*STEP;// 正面に来るのは角度が回転と同じ板（idx）
    let target=reverse?end+Math.PI*2*3:end-Math.PI*2*(4+r);
    if(!reverse)while(target>R0.rot-Math.PI*2*3)target-=Math.PI*2;else while(target<R0.rot+Math.PI*2*2)target+=Math.PI*2;
    const from=R0.rot;
    return tween(ms,k=>{const e=reverse?(k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2):1-Math.pow(1-k,3)+Math.sin(k*Math.PI)*.0;R0.rot=from+(target-from)*e;R0.reel.rotation.x=R0.rot}).then(()=>{R0.rot=target;R0.reel.rotation.x=target;Fx.sound('stop')});
  }

  let cur=null,busy=false,bet=Math.floor(+Casino.ls.get('slot3d-bet')||50);
  const BETS=[50,100,250,500];
  function ui(){
    if(!q('slBtn'))return;
    const c=Casino.chips();if(!busy&&bet>c&&c>0)bet=BETS.filter(v=>v<=c).pop()||c;
    document.querySelectorAll('#gameUI .bb').forEach(b=>{b.classList.toggle('on',+b.dataset.v===bet);b.disabled=busy||+b.dataset.v>c});
    q('slAmt').disabled=busy;q('slMax').disabled=busy||c<=0;
    q('slBtn').textContent=`回す（${fmt(bet)}）`;q('slBtn').disabled=busy||bet>c||bet<1;
  }
  async function spin(){
    const M=cur;if(!M||busy)return;
    if(bet>Casino.chips()){say('チップが足りません','奥の壁の「⛏ 地下労働」のドアから働きに行けます','lose');return}
    busy=true;const stake=bet;Casino.add(-stake);ui();
    Object.values(M.lines).forEach(l=>{l.material.opacity=LINE_IDLE;l.scale.y=1});M.party=0;
    const longFz=rnd()<1/10000;
    const grid=[0,1,2].map(()=>[pick(M.st),pick(M.st),pick(M.st)]);
    if(longFz)for(let r=0;r<3;r++)grid[r][1]='seven';
    const pre=evalGrid(grid,stake);
    const jp=pre.wins.some(w=>PAY[w.i][0]==='seven'&&PAY[w.i][1]===3);
    const kak=longFz?3:jp?2:pre.wins.some(w=>['bell','bar'].includes(PAY[w.i][0])&&PAY[w.i][1]===3)&&rnd()<.5?1:0;
    const reachIds=LINES.filter(([,,c])=>{const a=grid[c[0][0]][c[0][1]],b=grid[c[1][0]][c[1][1]];return a===b&&['seven','bar','bell'].includes(a)}).map(L=>L[0]);
    const reachHit=!kak&&pre.wins.some(w=>reachIds.includes(w.id)&&PAY[w.i][1]===3&&['seven','bar','bell'].includes(PAY[w.i][0]));
    const stage=q('fxStage');let stopRb=null;
    if(kak===3){say('……');await Fx.longFreeze();M.rainbow=1;stopRb=Fx.kakutei(stage,{premium:true,ms:900});await Promise.all([0,1,2].map(r=>spinReel(M,r,grid[r],3200+r*1300,{reverse:true})))}
    else{
      if(kak){M.rainbow=1;stopRb=Fx.kakutei(stage,{premium:kak===2})}
      if(kak===2)await wait(1000);
      say('回っています…');
      const p=[spinReel(M,0,grid[0],1100),spinReel(M,1,grid[1],1550)];
      let unreach=null;
      p[1].then(()=>{if(reachIds.length&&!kak)unreach=Fx.reach(stage)});
      p.push(spinReel(M,2,grid[2],2000+(reachIds.length&&!kak?1900:0)));
      await Promise.all(p);unreach&&unreach();
    }
    stopRb&&stopRb();M.rainbow=0;
    const{wins,back}=evalGrid(grid,stake);
    Rec.add('slot',{net:back-stake,stake,label:wins.length?`${M.X/2+3}番台 ${wins.length}ライン`:`${M.X/2+3}番台 ハズレ`});if(jp||kak===3)Rec.jp();
    if(--M.left<=0){M.st=1+Math.floor(rnd()*6);M.left=10+Math.floor(rnd()*31)}
    if(wins.length){
      if(back>0)Casino.add(back);
      Object.values(M.lines).forEach(l=>l.material.opacity=.06);wins.forEach(w=>{const l=M.lines[w.id];l.material.opacity=1;l.scale.y=2.2});
      const net=back-stake;
      say(`${wins.length}ライン当たり！　${net>=0?'+':'−'}${fmt(Math.abs(net))}`,wins.map(w=>`${w.name} ${NAMES[PAY[w.i][0]]}${PAY[w.i][1]<3?PAY[w.i][1]+'つ':'×3'}`).join(' ・ '),net>=0?'win':'');
      if(reachHit)Fx.reachWin(stage);
      if(net>0){M.party=2.5;(reachHit?f=>setTimeout(f,900):f=>f())(()=>Fx.win({net,stake,jackpot:jp||kak===3,label:kak===3?'ロングフリーズ！！':wins.length>1?`${wins.length}ライン同時！`:`${wins[0].name}で${NAMES[PAY[wins[0].i][0]]}`}))}
    }else say(`ハズレ　−${fmt(stake)}`,'もう一度どうぞ','lose');
    busy=false;ui();
  }

  machines.forEach((M,mi)=>{
    addStation({id:'slot'+mi,name:`スロット ${mi+1}番台`,group:M.g,center:new THREE.Vector3(M.X,0,M.Z),radius:.75,reach:.9,
      approach:new THREE.Vector3(M.X,0,M.Z+1.55),sign:mi===2?'SLOTS':null,
      seat:{pos:new THREE.Vector3(M.X,1.36,M.Z+1.15),look:new THREE.Vector3(M.X,1.25,M.Z+.3)},
      busy:()=>busy&&cur===M,
      enter(el){
        cur=M;
        el.innerHTML=`<div class="g-row" style="align-items:center"><span style="color:var(--muted);font-size:14px">1回の賭け</span>${BETS.map(v=>`<button class="bb" data-v="${v}" style="min-width:58px;min-height:44px;border-radius:10px;border:2px solid var(--brass);background:transparent;color:var(--ink);font:700 16px Georgia,serif">${v}</button>`).join('')}<span class="amtbox"><input class="amt" id="slAmt" type="number" inputmode="numeric" min="1" placeholder="金額" aria-label="賭け金を入力"><button class="maxb" id="slMax" type="button">全額</button></span></div>
          <div class="g-row" style="margin-top:8px"><button class="btn main" id="slBtn" style="min-width:220px;min-height:56px;font-size:19px">回す</button></div>
          <p class="note" style="text-align:center;margin:4px 0 0">横3本（①②③）・斜め2本（④⑤）の5ライン。窓の左右の番号札がラインの目印です。賭け金は5ラインに均等に分かれます。台ごとに見えない設定（1〜6）があり、ときどき変わります。</p>`;
        el.querySelectorAll('.bb').forEach(b=>b.onclick=()=>{if(busy)return;bet=+b.dataset.v;q('slAmt').value='';Casino.ls.set('slot3d-bet',bet);ui()});
        q('slAmt').oninput=()=>{const v=Math.floor(+q('slAmt').value);if(v>=1&&!busy){bet=Math.min(v,Math.max(1,Casino.chips()));ui()}};
        q('slMax').onclick=()=>{if(busy||Casino.chips()<=0)return;bet=Casino.chips();q('slAmt').value=bet;ui()};
        q('slBtn').onclick=spin;
        say('賭け金を選んで「回す」（スペースキーでも回せます）','横3本・斜め2本のどこかに3つそろえば当たり');ui();
      },
      leave(){cur=null},
      update(dt,now){
        const far=C3D.camera.position.distanceTo(new THREE.Vector3(M.X,1.25,M.Z))>11;if(M.reels[0].reel.visible===far)M.reels.forEach(r=>r.reel.visible=!far);
        if(M.rainbow){M.glowMat.color.setHSL((now/600)%1,1,.6)}
        else if(M.party>0){M.party-=dt;M.glowMat.color.set(Math.floor(now/120)%2?0xfff3b0:0xffd75a)}
        else M.glowMat.color.setHSL(.12,1,.45+.1*Math.sin(now/500+mi));
      }
    });
  });
  C3D.slotSettings=()=>machines.map(m=>m.st);// バーの常連が教えてくれるヒント用
  addEventListener('keydown',e=>{if(e.code==='Space'&&cur&&C3D.mode==='seated'&&!/INPUT|BUTTON/.test(e.target.tagName)){e.preventDefault();spin()}});
  Casino.onChips(ui);
})();
