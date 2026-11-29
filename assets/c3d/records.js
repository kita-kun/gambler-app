/* 記録：3Dカジノで遊んだ結果を保存し、フロアの大型ボードに表示する */
const Rec=(()=>{
  const {THREE,canvasTex,mat,addStation,addObstacle,say}=C3D;
  const {fmt,esc,ls}=Casino;
  const KEY='c3d-rec';
  const GAMES=[['roulette','ルーレット'],['sicbo','シックボー'],['baccarat','バカラ'],['blackjack','ブラックジャック'],['slot','スロット'],['keiba','競馬']];
  const blank=()=>({games:{},recent:[],rou:[],bac:[],dice:[],jp:0,bar:{n:0,spent:0,last:''},peak:Casino.chips(),since:Date.now()});
  let D=ls.get(KEY);if(!D||typeof D!=='object'||!D.games)D=blank();
  const subs=[];
  const save=()=>{ls.set(KEY,D);draw();subs.forEach(f=>f())};
  function add(g,{net=0,stake=0,label=''}){
    const r=D.games[g]||(D.games[g]={plays:0,wins:0,net:0,best:0,bet:0});
    r.plays++;r.bet+=stake;r.net+=net;if(net>0){r.wins++;r.best=Math.max(r.best,net)}
    D.recent.unshift({g,label:String(label).slice(0,24),net,t:Date.now()});D.recent=D.recent.slice(0,30);
    save();
  }
  const push=(k,v,n)=>{D[k].push(v);D[k]=D[k].slice(-n);save()};
  Casino.onChips(c=>{if(c>(D.peak||0)){D.peak=c;ls.set(KEY,D)}});
  const tot=()=>Object.values(D.games).reduce((a,r)=>({plays:a.plays+r.plays,wins:a.wins+r.wins,net:a.net+r.net}),{plays:0,wins:0,net:0});
  const nm=g=>g==='cashier'?'換金所':g==='shop'?'売店':g==='bar'?'バー':(GAMES.find(x=>x[0]===g)||[g,g])[1];
  const sg=n=>(n>0?'+':n<0?'−':'±')+fmt(Math.abs(n));
  const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

  /* 3Dのボード */
  const W=1280,H=720;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=8;
  function draw(){
    const bg=x.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#14080a');bg.addColorStop(1,'#220c10');x.fillStyle=bg;x.fillRect(0,0,W,H);
    x.strokeStyle='#d9b25f';x.lineWidth=4;x.strokeRect(14,14,W-28,H-28);
    x.textBaseline='alphabetic';x.textAlign='left';
    x.fillStyle='#f7d774';x.font='900 54px Georgia,serif';x.fillText('RECORDS',44,84);
    x.fillStyle='#e9d9b0';x.font='700 28px sans-serif';x.fillText('記録ボード',300,80);
    const t=tot();
    // 左：チップ
    x.fillStyle='#b9a98a';x.font='700 24px sans-serif';x.fillText('所持チップ',44,140);
    x.fillStyle='#fff3cf';x.font='900 64px Georgia,serif';x.fillText(fmt(Casino.chips()),44,206);
    x.fillStyle='#b9a98a';x.font='700 22px sans-serif';x.fillText(`最高 ${fmt(D.peak||0)}`,44,244);
    x.fillText(`通算 ${t.plays}回 ・ 勝ち ${t.wins}回`,44,278);
    x.fillStyle=t.net>0?'#7be07b':t.net<0?'#f2a49b':'#e9d9b0';x.font='900 34px Georgia,serif';x.fillText('通算 '+sg(t.net),44,322);
    x.fillStyle='#b9a98a';x.font='700 20px sans-serif';x.fillText(`スロットの777：${D.jp||0}回`,44,358);
    const B=D.bar||{n:0,spent:0};x.fillText(`バー：${B.n}杯（${fmt(B.spent)}） ・ 換金：コイン${fmt(D.exCoins||0)}枚 ・ 売店：${D.shopN||0}点`,44,388);
    // 中：ゲーム別
    const tx=430;x.fillStyle='#f7d774';x.font='700 24px sans-serif';x.fillText('ゲーム別',tx,140);
    x.font='700 18px sans-serif';x.fillStyle='#b9a98a';['回数','勝率','通算','最大の勝ち'].forEach((h,i)=>x.fillText(h,tx+200+i*95,140));
    GAMES.forEach(([g,n],i)=>{const r=D.games[g]||{plays:0,wins:0,net:0,best:0};const y=184+i*44;
      x.fillStyle='rgba(255,255,255,.06)';if(i%2===0)x.fillRect(tx-8,y-30,600,40);
      x.fillStyle='#f3efe2';x.font='700 22px sans-serif';x.fillText(n,tx,y);
      x.font='700 22px Georgia,serif';x.fillText(r.plays,tx+200,y);x.fillText(r.plays?Math.round(r.wins/r.plays*100)+'%':'–',tx+295,y);
      x.fillStyle=r.net>0?'#7be07b':r.net<0?'#f2a49b':'#f3efe2';x.fillText(sg(r.net),tx+390,y);x.fillStyle='#f7d774';x.fillText(r.best?'+'+fmt(r.best):'–',tx+485,y)});
    // 右：最近
    const rx=1060;x.fillStyle='#f7d774';x.font='700 24px sans-serif';x.fillText('最近の結果',rx-20,140);
    D.recent.slice(0,9).forEach((e,i)=>{const y=180+i*36;x.font='700 18px sans-serif';x.fillStyle='#b9a98a';x.fillText(nm(e.g).slice(0,5),rx-20,y);x.fillStyle=e.net>0?'#7be07b':e.net<0?'#f2a49b':'#f3efe2';x.textAlign='right';x.font='700 20px Georgia,serif';x.fillText(sg(e.net),W-40,y);x.textAlign='left'});
    // 下：ルーレット出目とバカラ罫線
    x.fillStyle='#f7d774';x.font='700 22px sans-serif';x.fillText('ルーレットの出目',44,440);
    D.rou.slice(-16).reverse().forEach((n,i)=>{const cx=64+i*44,cy=480;x.beginPath();x.arc(cx,cy,19,0,7);x.fillStyle=n===0?'#1f8a4c':REDS.has(n)?'#b5332b':'#111';x.fill();x.strokeStyle='#d9b25f';x.lineWidth=2;x.stroke();x.fillStyle='#fff';x.font='700 16px Georgia,serif';x.textAlign='center';x.fillText(n,cx,cy+6);x.textAlign='left'});
    x.fillStyle='#f7d774';x.font='700 22px sans-serif';x.fillText('バカラの罫線',44,548);
    x.fillStyle='#fbf8ef';x.fillRect(44,560,560,120);
    D.bac.slice(-60).forEach((r,i)=>{const col=Math.floor(i/6),row=i%6,cx=56+col*19,cy=572+row*19;x.beginPath();x.arc(cx,cy,8,0,7);x.fillStyle=r==='P'?'#2f6fc6':r==='B'?'#c43a2e':'#2b9a5d';x.fill()});
    x.fillStyle='#f7d774';x.font='700 22px sans-serif';x.fillText('シックボーの出目',660,548);
    D.dice.slice(-6).reverse().forEach((d,i)=>{const y=588+Math.floor(i/2)*40,xx=660+(i%2)*290;x.fillStyle='#f3efe2';x.font='700 22px Georgia,serif';x.fillText(`${d.join('・')}　合計${d[0]+d[1]+d[2]}`,xx,y)});
    tex.needsUpdate=true;
  }
  draw();Casino.onChips(()=>draw());

  // ボード本体（フロア中央の奥、入口から正面に見える位置）
  const P=new THREE.Vector3(0,0,-5.4);
  const g=new THREE.Group();g.position.copy(P);
  const gold=mat({color:0xd9b25f,metalness:.85,roughness:.3}),dark=mat({color:0x1a0b0d,roughness:.6});
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(3.6,2.025),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,2.05,.1);g.add(screen);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(3.8,2.2,.1),gold);frame.position.y=2.05;g.add(frame);
  const back=new THREE.Mesh(new THREE.BoxGeometry(3.7,2.1,.12),dark);back.position.set(0,2.05,.01);g.add(back);
  [-1.5,1.5].forEach(px=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,1.0,16),gold);post.position.set(px,.5,0);g.add(post);const ft=new THREE.Mesh(new THREE.CylinderGeometry(.28,.32,.06,24),gold);ft.position.set(px,.03,0);g.add(ft)});
  const glow=new THREE.PointLight(0xffd8a0,.5,4,2);glow.position.set(0,2,1);g.add(glow);
  addObstacle({x:P.x,z:P.z,w:3.9,d:.6});

  addStation({id:'records',name:'記録ボード',group:g,center:new THREE.Vector3(P.x,0,P.z-4),radius:0,reach:1.8,
    approach:new THREE.Vector3(P.x,0,P.z+1.6),
    seat:{pos:new THREE.Vector3(P.x,1.75,P.z+2.6),look:new THREE.Vector3(P.x,2.0,P.z)},shift:.08,
    enter(el){
      const t=tot();
      const rows=GAMES.map(([gk,n])=>{const r=D.games[gk]||{plays:0,wins:0,net:0,best:0,bet:0};return `<tr><td>${n}</td><td>${r.plays}</td><td>${r.plays?Math.round(r.wins/r.plays*100)+'%':'–'}</td><td class="${r.net>0?'win':r.net<0?'lose':''}">${sg(r.net)}</td><td>${r.best?'+'+fmt(r.best):'–'}</td></tr>`}).join('');
      const recent=D.recent.slice(0,15).map(e=>`<tr><td>${esc(nm(e.g))}</td><td>${esc(e.label)}</td><td class="${e.net>0?'win':e.net<0?'lose':''}">${sg(e.net)}</td></tr>`).join('')||'<tr><td colspan="3">まだ記録がありません。台に座って遊ぶとここに残ります</td></tr>';
      el.innerHTML=`<div class="rec"><p><b>所持 ${fmt(Casino.chips())}</b> ・ 最高 ${fmt(D.peak||0)} ・ 通算 ${t.plays}回（勝ち ${t.wins}回） ・ <span class="${t.net>0?'win':t.net<0?'lose':''}">通算 ${sg(t.net)}</span> ・ 777 ${D.jp||0}回</p>
        <table><thead><tr><th>ゲーム</th><th>回数</th><th>勝率</th><th>通算</th><th>最大の勝ち</th></tr></thead><tbody>${rows}</tbody></table>
        <p>換金：${fmt(D.exChips||0)} チップ → 景品コイン ${fmt(D.exCoins||0)}枚 ・ 売店：${D.shopN||0}点（コイン${fmt(D.shopCoins||0)}枚）</p>
        <p>バー：${(D.bar||{n:0}).n}杯 ・ 使った額 ${fmt((D.bar||{spent:0}).spent)}${(D.bar||{}).last?` ・ 最後の一杯：${esc(D.bar.last)}`:''}</p>
        <h3>最近の結果</h3><table><tbody>${recent}</tbody></table>
        <div class="g-row" style="margin-top:8px"><button class="btn mini" id="recReset">記録を消す</button></div></div>`;
      const rb=document.getElementById('recReset');let armed=false;
      rb.onclick=()=>{if(!armed){armed=true;rb.textContent='本当に消す（もう一度押す）';rb.classList.add('main');return}D=blank();save();say('記録を消しました','');this.enter(el)};
      say('記録ボード','3Dカジノで遊んだ結果がここに残ります（この端末に保存）');
    },
    leave(){}
  });

  function shop(coins,name){D.shopN=(D.shopN||0)+1;D.shopCoins=(D.shopCoins||0)+coins;D.recent.unshift({g:'shop',label:`${name}（コイン${coins}枚）`,net:0,t:Date.now()});D.recent=D.recent.slice(0,30);save()}
  function exchange(chips,coins){D.exChips=(D.exChips||0)+chips;D.exCoins=(D.exCoins||0)+coins;D.recent.unshift({g:'cashier',label:`コイン${coins}枚に換金`,net:-chips,t:Date.now()});D.recent=D.recent.slice(0,30);save()}
  function bar(price,name){D.bar=D.bar||{n:0,spent:0,last:''};D.bar.n++;D.bar.spent+=price;D.bar.last=name;D.recent.unshift({g:'bar',label:name,net:-price,t:Date.now()});D.recent=D.recent.slice(0,30);save()}
  return{exchange,shop,bar,add,rou:n=>push('rou',n,60),bac:r=>push('bac',r,120),dice:d=>push('dice',d,30),jp:()=>{D.jp=(D.jp||0)+1;save()},onChange:f=>subs.push(f)};
})();
