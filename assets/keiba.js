/* 競馬：2D ページと 3D 競馬場で共用。
   ・レースは時計どおりに全員共通で進む（2分30秒ごと：受付90秒 → レース45秒 → 結果15秒）。馬・展開はレース番号から決まる
   ・単勝のパリミュチュエル方式。CPU とほかのユーザーの賭けが集まるほどオッズが動く（控除率20%）
   ・ほかのユーザーの賭けは HubRoom（PeerJS）で共有。合言葉が空欄なら「みんなの競馬場」 */
const Keiba=(()=>{
  const {fmt,esc,ls}=Casino;
  const BET=90,RACE=45,PERIOD=150,TAKE=.2,N=8;
  const EPOCH=Date.UTC(2026,0,1)/1000;
  let offset=0;// テスト用に時計をずらせる
  const now=()=>Date.now()/1000+offset;
  function phase(t=now()){
    const e=t-EPOCH,n=Math.floor(e/PERIOD),k=e-n*PERIOD;
    if(k<BET)return{n,ph:'bet',k,left:BET-k};
    if(k<BET+RACE)return{n,ph:'race',k,rt:k-BET,left:BET+RACE-k};
    return{n,ph:'result',k,rt:k-BET,left:PERIOD-k};
  }
  function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

  /* ---- 馬とレース ---- */
  const NAMES=['サクラブレイブ','ミラクルダッシュ','ゴールドシップス','トウカイスター','キタノカゼ','ハルウララン','ナイトクルーズ','シンボリアーク','メジロフラッシュ','ダイワバクシン','アカツキオー','ヤマノコマチ','スカイハヤテ','ベニバナ','コスモノヴァ','マチカネボーイ','ライデンキング','カゼノマタサブロウ','ツキノウサギ','ヒカリノミチ','オグリブルー','テイエムライト','シルバーアロー','ブラックパール','フジノシャトル','エアグルーヴィ','ニシノトップ','ワンダーホープ','ユメノツヅキ','サンダーボルト','モモイロハート','タマモクロッサ','ホッカイドウ','カワカミレディ','セイウンテンシ','グラスホッパー','ノーザンビート','マイネルハナコ','リュウセイグン','ハヤブサマル','ドリームジャーニ','アイネスフウジン','チョコレートケイ','ミスターシービ','ウインドボーイ','エルコンドル','マヤノトップ','ヨシノサクラ'];
  const TITLES=['ルビーステークス','さくら賞','ゴールドカップ','月見特別','ダイヤモンドS','ネオン記念','スターライト賞','カジノ大賞典','ジャックポットS','ラッキーセブン賞','ロイヤルフラッシュ杯','バカラ記念'];
  // JRA の枠色（1〜8）
  const SILKS=[['#f4f4f0','#1b1b1f'],['#1b1b1f','#f4f4f0'],['#d8262f','#fff'],['#2f62c8','#fff'],['#f2cf2b','#1b1b1f'],['#2f9a4a','#fff'],['#f08a24','#1b1b1f'],['#ec7fb0','#1b1b1f']];
  const STYLES=['逃げ','先行','差し','追込'];
  const cache=new Map();
  function race(n){
    if(cache.has(n))return cache.get(n);
    const r=rng(n*7919+13);
    const pool=[...NAMES];const horses=[];
    for(let i=0;i<N;i++){
      const nm=pool.splice(Math.floor(r()*pool.length),1)[0];
      horses.push({no:i+1,name:nm,rating:Math.round(55+r()*45),style:STYLES[Math.floor(r()*4)],cond:r(),silk:SILKS[i]});
    }
    const R={n,no:(n%12)+1,title:TITLES[Math.floor(r()*TITLES.length)],dist:[1200,1400,1600,1800,2000][Math.floor(r()*5)],horses};
    R.sim=simulate(R,rng(n*104729+7));
    R.cpu=cpuBets(R,rng(n*31337+5));
    cache.set(n,R);if(cache.size>12)cache.delete(cache.keys().next().value);
    return R;
  }
  // 展開を 0.1 秒ごとに計算。d は 0〜1（1周＝ゴール）
  function simulate(R,r){
    const DT=.1,T=RACE-1,steps=Math.round(T/DT);
    const H=R.horses.map(h=>({a:h.rating/100*(.9+h.cond*.22),d:0,w:0,ft:null,samp:[0]}));
    const style=(s,p)=>s==='逃げ'?(p<.55?.06:-.035):s==='先行'?(p<.6?.03:-.005):s==='差し'?(p<.6?-.02:.045):(p<.65?-.045:.075);
    for(let k=1;k<=steps;k++){
      H.forEach((h,i)=>{
        h.w=Math.max(-.05,Math.min(.05,h.w+(r()-.5)*.02));
        const v=(1/40)*(.86+.24*h.a)*(1+style(R.horses[i].style,h.d))*(1+h.w);
        const before=h.d;h.d+=v*DT;
        if(h.ft==null&&h.d>=1)h.ft=(k-1)*DT+DT*(1-before)/(h.d-before);
        h.samp.push(h.d);
      });
    }
    H.forEach(h=>{if(h.ft==null)h.ft=T+(1-h.d)*40});
    const order=H.map((h,i)=>i).sort((a,b)=>H[a].ft-H[b].ft);
    return{DT,H,order,ft:H.map(h=>h.ft)};
  }
  // レース中の位置（1を超えたら少し流してから止まる）
  function pos(R,i,rt){
    const S=R.sim,h=S.H[i];if(rt<=0)return 0;
    const f=rt/S.DT,a=Math.floor(f),b=Math.min(h.samp.length-1,a+1);
    if(a>=h.samp.length-1)return h.samp[h.samp.length-1];
    return h.samp[a]+(h.samp[b]-h.samp[a])*(f-a);
  }
  /* コース：直線2本と半円2つ（1周＝1レース）。スタート＝ゴールは正面の直線の真ん中。x が右、z が手前（スタンド側） */
  const TRACK={A:34,Ri:16,W:6};
  function point(p,lane){
    const {A,Ri}=TRACK,r=Ri+.7+lane*4.6,L=4*A+2*Math.PI*r;
    let u=((p%1)+1)%1*L,x,z;
    if(u<A){x=u;z=r}
    else if((u-=A)<Math.PI*r){const t=Math.PI/2-u/r;x=A+r*Math.cos(t);z=r*Math.sin(t)}
    else if((u-=Math.PI*r)<2*A){x=A-u;z=-r}
    else if((u-=2*A)<Math.PI*r){const t=-Math.PI/2-u/r;x=-A+r*Math.cos(t);z=r*Math.sin(t)}
    else{u-=Math.PI*r;x=-A+u;z=r}
    return{x,z};
  }
  const laneOf=(i,d)=>i/7*(1-.6*Math.min(1,Math.max(0,d)*3))+.04;
  function horseAt(R,i,rt){const d=pos(R,i,rt),pt=point(Math.min(d,1.12),laneOf(i,d)),pt2=point(Math.min(d,1.12)+.002,laneOf(i,d+.002));return{d,x:pt.x,z:pt.z,dir:Math.atan2(pt2.x-pt.x,pt2.z-pt.z)}}

  // CPU の賭け：見た目の強さ（レーティング）で人気が決まる。体調（cond）は見えないので穴馬が来ることも
  const CPU_NAMES=['タナカ','サトウ','スズキ','ヤマダ','ナカムラ','コバヤシ','カトウ','ヨシダ','イトウ','マツモト','老紳士','予想屋のテツ','OLのユキ','学生のリク','社長','大穴ハンター'];
  function cpuBets(R,r){
    const w=R.horses.map(h=>Math.exp(h.rating*.075));const W=w.reduce((a,b)=>a+b,0);
    const ev=[];
    for(let k=0;k<64;k++){
      let i;
      if(r()<.22)i=Math.floor(r()*N);else{let x=r()*W;i=0;while(i<N-1&&(x-=w[i])>0)i++}
      const amt=[100,100,200,300,500,500,1000,1000,2000,3000,5000][Math.floor(Math.pow(r(),1.6)*11)];
      ev.push({t:Math.pow(r(),.85)*(BET-3),name:CPU_NAMES[Math.floor(r()*CPU_NAMES.length)],no:i+1,amt});
    }
    // 最初からある程度の票（前売り）
    R.horses.forEach((h,i)=>ev.push({t:0,name:'前売り',no:i+1,amt:Math.round(w[i]/W*12000/100)*100+100,pre:true}));
    return ev.sort((a,b)=>a.t-b.t);
  }

  /* ---- みんなの賭けとオッズ ---- */
  let room=null,others={},myId=null,status='off',pass=ls.get('keiba-pass')||'';
  let my=ls.get('keiba-my');if(!my||typeof my!=='object'||!my.b)my={r:-1,b:{},odds:null,paid:true};
  const saveMy=()=>ls.set('keiba-my',my);
  const myName=()=>String(ls.get('bj-name')||'名無し').slice(0,12);
  function pools(R,P){
    const k=P.n===R.n&&P.ph==='bet'?P.k:BET;
    const p=Array(N).fill(0),users=Array(N).fill(0),who=Array.from({length:N},()=>[]);
    for(const e of R.cpu)if(e.t<=k)p[e.no-1]+=e.amt;
    const add=(st,name,me)=>{if(!st||st.r!==R.n||!st.b||typeof st.b!=='object')return;for(const[no,a]of Object.entries(st.b)){const i=+no-1,v=Math.max(0,Math.min(1e9,+a||0));if(i>=0&&i<N&&v>0){p[i]+=v;users[i]+=v;who[i].push({name,amt:v,me})}}};
    for(const[id,st]of Object.entries(others))add(st,String(st.nm||'名無し').slice(0,12),false);
    if(my.r===R.n)add({r:my.r,b:my.b},myName(),true);
    const total=p.reduce((a,b)=>a+b,0);
    const odds=p.map(v=>v>0?Math.max(1,Math.floor(total*(1-TAKE)/v*10)/10):999.9);
    const rank=odds.map(o=>1+odds.filter(x=>x<o).length);
    return{p,users,who,total,odds,rank};
  }
  function push(){if(room)room.set({nm:myName(),r:my.r,b:my.b})}
  async function connect(pw){
    if(room){room.leave();room=null;others={}}
    pass=String(pw||'').slice(0,32);ls.set('keiba-pass',pass);status='wait';tick();
    if(!(await HubRoom.ready())){status='off';tick();return false}
    try{room=await HubRoom.make(await HubRoom.hash(pass,'keiba'),()=>{});room.onPeers((all,me)=>{myId=me;const o={...all};delete o[me];others=o;tick()});status='on';push();tick();return true}
    catch(e){status='off';tick();return false}
  }

  /* ---- 自分の賭け・精算 ---- */
  const listeners=[],settleL=[];
  function place(no,amt){
    const P=phase();if(P.ph!=='bet')return '受付は締め切りました';
    amt=Math.floor(amt);if(!(amt>0))return '金額を入れてください';
    if(amt>Casino.chips())return 'チップが足りません';
    if(my.r!==P.n){my={r:P.n,b:{},odds:null,paid:false}}
    Casino.add(-amt);my.b[no]=(my.b[no]||0)+amt;saveMy();push();tick();return null;
  }
  function cancel(no){
    const P=phase();if(P.ph!=='bet'||my.r!==P.n||!my.b[no])return;
    Casino.add(my.b[no]);delete my.b[no];saveMy();push();tick();
  }
  function step(P){
    // 締切でオッズを確定
    if(my.r===P.n&&P.ph!=='bet'&&!my.odds){my.odds=pools(race(P.n),P).odds;saveMy()}
    // 結果が出たら払い戻し
    if(!my.paid&&(my.r<P.n||(my.r===P.n&&P.ph==='result'))){
      const R=race(my.r),win=R.sim.order[0]+1,stake=Object.values(my.b).reduce((a,b)=>a+b,0);
      const odds=my.odds||pools(R,{n:my.r+1,ph:'race'}).odds;
      const pay=Math.floor((my.b[win]||0)*odds[win-1]);
      my.paid=true;saveMy();
      if(stake>0){if(pay>0)Casino.add(pay);settleL.forEach(f=>f({R,win,stake,pay,odds:odds[win-1],net:pay-stake}))}
    }
  }
  let lastP=null;
  function tick(){const P=phase();step(P);lastP=P;listeners.forEach(f=>{try{f(P)}catch(e){console.error(e)}})}
  setInterval(tick,250);

  /* ---- 賭け画面（2Dページと3Dの観戦席で共用） ---- */
  const css=`.kb{display:flex;flex-direction:column;gap:8px;font-size:14px}
.kb-top{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;justify-content:space-between}
.kb-title b{font:900 18px "Zen Kaku Gothic New",sans-serif}.kb-title small{color:var(--muted,#c9b99a);margin-left:6px}
.kb-clock{font-weight:900;font-variant-numeric:tabular-nums}.kb-clock.bet{color:#7dff9a}.kb-clock.race{color:#ffd75a}.kb-clock.result{color:#ff9a7a}
.kb-net{font-size:12px;color:var(--muted,#c9b99a)}.kb-net button{font:inherit;font-size:12px;color:inherit;background:none;border:1px solid rgba(217,178,95,.5);border-radius:12px;padding:2px 8px;margin-left:4px;cursor:pointer}
.kb-tbl{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.kb-tbl th{font-size:11px;color:var(--muted,#c9b99a);font-weight:700;text-align:left;padding:2px 4px}
.kb-tbl td{padding:3px 4px;border-top:1px solid rgba(255,255,255,.08);vertical-align:middle}
.kb-no{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:5px;font-weight:900;border:1px solid rgba(0,0,0,.4)}
.kb-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:9.5em}.kb-name small{display:block;font-weight:500;font-size:11px;color:var(--muted,#c9b99a)}
.kb-odds{font:900 17px "Playfair Display",Georgia,serif;text-align:right}.kb-odds.fav{color:#ffd75a}
.kb-rank{font-size:11px;color:var(--muted,#c9b99a);text-align:center}
.kb-who{font-size:11px;color:#9fd8ff;max-width:8em}
.kb-mine{text-align:right;font-weight:900;color:#7dff9a;white-space:nowrap}
.kb-tbl button{font:inherit;font-weight:700;font-size:13px;min-height:32px;padding:0 10px;border-radius:16px;border:1px solid #d9b25f;background:rgba(217,178,95,.15);color:inherit;cursor:pointer}
.kb-tbl button.x{border-color:rgba(255,255,255,.3);background:none;font-size:12px;padding:0 8px}
.kb-tbl button:disabled{opacity:.35;cursor:default}
.kb-tbl tr.win td{background:rgba(255,215,90,.16)}
.kb-amt{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center}
.kb-amt button{font:inherit;font-weight:700;min-height:34px;min-width:58px;border-radius:17px;border:1px solid rgba(217,178,95,.6);background:none;color:inherit;cursor:pointer}
.kb-amt button.on{background:#d9b25f;color:#1c1405}
.kb-amt input{width:7em;min-height:34px;border-radius:17px;border:1px solid rgba(217,178,95,.6);background:rgba(0,0,0,.25);color:inherit;text-align:center;font:inherit}
.kb-feed{font-size:12px;color:var(--muted,#c9b99a);display:flex;flex-direction:column;gap:1px;max-height:6.6em;overflow:hidden}
.kb-tbl td:last-child{white-space:nowrap;text-align:right}
.kb-feed .u{color:#9fd8ff}.kb-feed .me{color:#7dff9a}
.kb-res{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.kb-res span{padding:4px 10px;border-radius:10px;background:rgba(0,0,0,.3)}
.kb-hide{display:none!important}
.kb-c{gap:5px}.kb-c .kb-tbl td{padding:1px 4px}.kb-c .kb-name small{display:inline;margin-left:6px}.kb-c .kb-no{width:22px;height:22px}.kb-c .kb-odds{font-size:15px}.kb-c .kb-tbl button{min-height:28px}.kb-c .kb-feed{max-height:3.4em}
@media(max-width:520px){.kb-tbl .kb-who,.kb-tbl th.kb-who{display:none}.kb-name{max-width:7em}}`;
  if(!document.getElementById('kbcss')){const st=document.createElement('style');st.id='kbcss';st.textContent=css;document.head.appendChild(st)}
  const mmss=s=>{s=Math.max(0,Math.ceil(s));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
  const PH_TXT={bet:'受付中',race:'レース中',result:'結果'};
  function mountUI(el,{onMsg,compact}={}){
    let amt=Math.max(100,+ls.get('keiba-amt')||100),sig='';
    el.innerHTML=`<div class="kb${compact?' kb-c':''}">
      <div class="kb-top"><div class="kb-title"><b data-k="title"></b><small data-k="sub"></small></div><div class="kb-clock" data-k="clock"></div></div>
      <div class="kb-net" data-k="net"></div>
      <table class="kb-tbl"><thead><tr><th>馬番</th><th>馬名 / 脚質</th><th class="kb-rank">人気</th><th style="text-align:right">単勝</th><th class="kb-who">ほかの人</th><th style="text-align:right">自分</th><th></th></tr></thead><tbody data-k="rows"></tbody></table>
      <div class="kb-amt" data-k="amt">${[100,500,1000,5000].map(v=>`<button type="button" data-a="${v}">${fmt(v)}</button>`).join('')}<input type="number" min="1" inputmode="numeric" placeholder="金額" data-k="ain"><button type="button" data-a="all">全額</button></div>
      <div class="kb-res kb-hide" data-k="res"></div>
      <div class="kb-feed" data-k="feed"></div></div>`;
    const q=k=>el.querySelector(`[data-k="${k}"]`);
    const paintAmt=()=>el.querySelectorAll('[data-a]').forEach(b=>b.classList.toggle('on',+b.dataset.a===amt));
    el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{if(b.dataset.a==='all'){amt=Casino.chips();q('ain').value=amt}else{amt=+b.dataset.a;q('ain').value=''}ls.set('keiba-amt',amt);paintAmt()});
    q('ain').addEventListener('input',()=>{const v=Math.floor(+q('ain').value);if(v>0){amt=v;ls.set('keiba-amt',amt)}paintAmt()});
    q('ain').addEventListener('keydown',e=>e.stopPropagation());
    paintAmt();
    el.addEventListener('click',e=>{
      const b=e.target.closest('[data-bet]');if(b){const no=+b.dataset.bet,err=place(no,Math.min(amt,Casino.chips()>0?amt:0));
        if(err)onMsg&&onMsg(err,'','lose');else{const R=race(phase().n);onMsg&&onMsg(`${no}番 ${R.horses[no-1].name} に ${fmt(my.b[no])} 賭けています`,'締切までなら追加・取り消しできます');typeof Fx!=='undefined'&&Fx.sound('coin')}}
      const c=e.target.closest('[data-cancel]');if(c){cancel(+c.dataset.cancel);onMsg&&onMsg('賭けを取り消しました','')}
      if(e.target.closest('[data-pass]')){const v=prompt('合言葉（空欄で「みんなの競馬場」）',pass);if(v!==null)connect(v.trim())}
    });
    const seenFeed=[];let lastUserB={};
    function render(P){
      if(!el.isConnected)return false;
      const R=race(P.n),pl=pools(R,P);
      q('title').textContent=`第${R.no}R ${R.title}`;q('sub').textContent=`${R.dist}m ・ 8頭 ・ 単勝`;
      const ck=q('clock');ck.className='kb-clock '+P.ph;
      ck.textContent=P.ph==='bet'?`受付中 締切まで ${mmss(P.left)}`:P.ph==='race'?`レース中（オッズ確定）`:`結果 ・ 次のレースまで ${mmss(P.left)}`;
      const nUsers=Object.keys(others).length;
      q('net').innerHTML=status==='on'?`🔗 ${pass?'合言葉の競馬場':'みんなの競馬場'}（ほかに${nUsers}人）<button type="button" data-pass>合言葉</button>`:status==='wait'?'接続中…':`オフライン（CPUとだけ）<button type="button" data-pass>つなぐ</button>`;
      const mine=my.r===P.n?my.b:{};
      const fin=P.ph==='result'?R.sim.order:null;
      const oddsShow=my.r===P.n&&my.odds&&P.ph!=='bet'?my.odds:pl.odds;
      const s=JSON.stringify([P.n,P.ph,oddsShow,pl.who.map(w=>w.map(x=>x.name+x.amt)),mine,fin,Casino.chips()<1]);
      if(s!==sig){sig=s;
        q('rows').innerHTML=R.horses.map((h,i)=>{
          const o=oddsShow[i],rk=1+oddsShow.filter(x=>x<o).length,others2=pl.who[i].filter(w=>!w.me);
          const place=fin?fin.indexOf(i)+1:0;
          return `<tr class="${place===1?'win':''}"><td><span class="kb-no" style="background:${h.silk[0]};color:${h.silk[1]}">${h.no}</span></td>
            <td class="kb-name">${esc(h.name)}<small>${h.style}${place?` ・ <b style="color:${place===1?'#ffd75a':'inherit'}">${place}着</b>`:''}</small></td>
            <td class="kb-rank">${rk}</td><td class="kb-odds${rk===1?' fav':''}">${o>=999?'—':o.toFixed(1)}</td>
            <td class="kb-who">${others2.slice(0,2).map(w=>`👤${esc(w.name)}`).join(' ')}${others2.length>2?` 他${others2.length-2}`:''}</td>
            <td class="kb-mine">${mine[h.no]?fmt(mine[h.no]):''}</td>
            <td>${P.ph==='bet'?`<button type="button" data-bet="${h.no}">賭ける</button>${mine[h.no]?` <button type="button" class="x" data-cancel="${h.no}">取消</button>`:''}`:''}</td></tr>`}).join('');
      }
      q('amt').classList.toggle('kb-hide',P.ph!=='bet');
      const res=q('res');res.classList.toggle('kb-hide',P.ph!=='result');
      if(P.ph==='result'){const o=my.r===P.n&&my.odds?my.odds:pl.odds;res.innerHTML=R.sim.order.slice(0,3).map((i,k)=>`<span>${k+1}着 <b>${i+1}</b> ${esc(R.horses[i].name)}${k===0?` ・ 単勝 ${o[i].toFixed(1)}倍`:''}</span>`).join('')}
      // 賭けの流れ（CPU とほかのユーザー）
      if(P.ph==='bet'){
        for(const[id,st]of Object.entries(others)){if(!st||st.r!==P.n||!st.b)continue;const prev=lastUserB[id]||{};for(const[no,a]of Object.entries(st.b)){const d=(+a||0)-(+prev[no]||0);if(d>0)seenFeed.push({u:1,txt:`👤${String(st.nm||'名無し').slice(0,12)} が ${no}番に ${fmt(d)}`,t:P.k})}lastUserB[id]={...st.b}}
        const cpu=R.cpu.filter(e=>!e.pre&&e.t<=P.k).slice(-5).map(e=>({txt:`${e.name} が ${e.no}番に ${fmt(e.amt)}`,t:e.t}));
        const us=seenFeed.filter(f=>P.k-f.t<20);
        q('feed').innerHTML=[...cpu,...us].sort((a,b)=>b.t-a.t).slice(0,4).map(f=>`<span class="${f.u?'u':''}">${esc(f.txt)}</span>`).join('')||'<span>まだ賭けがありません</span>';
      }else{lastUserB={};seenFeed.length=0;q('feed').innerHTML=P.ph==='race'?`<span>締切時の売上 ${fmt(pl.total)} ・ 控除率20%</span>`:''}
      return true;
    }
    const f=P=>{if(render(P)===false)listeners.splice(listeners.indexOf(f),1)};
    listeners.push(f);render(phase());
  }

  // 合言葉（空欄＝みんなの競馬場）で自動でつなぐ
  setTimeout(()=>{if(status==='off'&&!ls.get('keiba-offline'))connect(pass)},300);

  return{phase,race,pos,point,horseAt,TRACK,pools:(R,P)=>pools(R,P||phase()),mountUI,connect,
    onTick:f=>listeners.push(f),onSettle:f=>settleL.push(f),
    get my(){return my},get others(){return others},get status(){return status},get pass(){return pass},
    set offset(v){offset=v;tick()},get offset(){return offset},
    BET,RACE,PERIOD,N,SILKS,STYLES};
})();
