/* 競馬：2D ページと 3D 競馬場で共用。
   ・レースは時計どおりに全員共通で進む（2分30秒ごと：受付90秒 → レース45秒 → 結果15秒）。馬・展開はレース番号から決まる
   ・単勝・複勝・馬連・ワイド・馬単・3連複・3連単のパリミュチュエル方式。CPU とほかのユーザーの賭けでオッズが動く
   ・ほかのユーザーの賭けは HubRoom（PeerJS）で共有。合言葉が空欄なら「みんなの競馬場」 */
const Keiba=(()=>{
  const {fmt,esc,ls}=Casino;
  const BET=90,RACE=45,PERIOD=150,N=8;
  const EPOCH=Date.UTC(2026,0,1)/1000;
  let offset=0;// テスト用に時計をずらせる
  let skew=0,synced=false;// サーバーの時刻とのずれ（秒）
  const now=()=>Date.now()/1000+skew+offset;
  function phase(t=now()){
    const e=t-EPOCH,n=Math.floor(e/PERIOD),k=e-n*PERIOD;
    if(k<BET)return{n,ph:'bet',k,left:BET-k};
    if(k<BET+RACE)return{n,ph:'race',k,rt:k-BET,left:BET+RACE-k};
    return{n,ph:'result',k,rt:k-BET,left:PERIOD-k};
  }
  function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

  /* ---- 馬とレース ---- */
  // 馬名はすべてこのアプリのオリジナル（実在の馬名やそのもじり、実在の冠名は使っていません）
  const NAMES=['チップノヤマ','ネオンパレード','ジャックポッター','ダイスノオウサマ','スロットマジシャン','カードシャッフル','コインシャワー','ミッドナイトディーラー','ハイローラーキッド','ギンガノチップ','ポケットエース','ルーレットボーイ','バカラノキシ','シックボーダンス','セブンノヒカリ','トランプタワー','ベットマックス','オールインハート','ブラックジャッキー','フルハウスガール','ダブルダウン','スプリットアロー','チンチロリンゴ','ハナフダムーン','カジノノアサ','ネオンカメレオン','ゴールドチップス','シャンパンタワー','ハイボールジェット','カクテルグラス','バーテンダーズ','コインランドリー','ガチャガチャボーイ','タコヤキダッシュ','メロンパンナイト','オムライスヒーロー','プリンノトウ','ワタアメクラウド','カキゴオリブルー','ラムネスパーク','タイヤキランナー','ダンゴローラー','モチモチロケット','ヨモギモチマル','オハギノキミ','センベイボンバー','ナポリタンエース','カレーライスター'];
  const TITLES=['ルビーステークス','さくら賞','ゴールドカップ','月見特別','ダイヤモンドS','ネオン記念','スターライト賞','カジノ大賞典','ジャックポットS','ラッキーセブン賞','ロイヤルフラッシュ杯','バカラ記念'];
  // JRA の枠色（1〜8）
  const SILKS=[['#f4f4f0','#1b1b1f'],['#1b1b1f','#f4f4f0'],['#d8262f','#fff'],['#2f62c8','#fff'],['#f2cf2b','#1b1b1f'],['#2f9a4a','#fff'],['#f08a24','#1b1b1f'],['#ec7fb0','#1b1b1f']];
  const STYLES=['逃げ','先行','差し','追込'];
  /* ---- レース条件：距離・芝/ダート・天候・馬場状態・芝の状態 ---- */
  // 距離はスタートが直線になるものだけ（1周＝1600m として描く）
  const DISTS=[[1000,'短距離'],[1400,'短距離'],[1600,'マイル'],[1800,'マイル'],[2400,'中距離'],[2500,'中距離'],[3000,'長距離'],[3200,'長距離']];
  const WEATHERS=[['晴','☀️',.5],['曇','☁️',.25],['小雨','🌦️',.15],['雨','🌧️',.1]];
  const GOINGS=['良','稍重','重','不良'];
  // 芝の状態：内・外のどちらが伸びるか、前・後ろのどちらが有利か
  const TURFS=[{name:'絶好',note:'内・前が有利',lane:.6,late:-.4},{name:'良好',note:'有利不利なし',lane:0,late:0},{name:'やや荒れ',note:'外・差しが有利',lane:-.5,late:.4},{name:'荒れ',note:'外・追込が有利',lane:-1,late:.8}];
  const pick=(r,arr,w)=>{let x=r()*w.reduce((a,b)=>a+b,0);for(let i=0;i<arr.length;i++)if((x-=w[i])<0)return arr[i];return arr[arr.length-1]};
  function conditions(n){
    const r=rng(n*5003+11);
    const [dist,cat]=DISTS[Math.floor(r()*DISTS.length)];
    const surface=r()<.62?'芝':'ダート';
    const wi=WEATHERS.indexOf(pick(r,WEATHERS,WEATHERS.map(w=>w[2]))),[weather,icon]=WEATHERS[wi];
    const gi=Math.min(3,[0,0,1,2][wi]+(r()<(wi===0?.12:.35)?1:0));
    const turf=surface==='芝'?TURFS[Math.floor(r()*TURFS.length)]:null;
    return{dist,cat,laps:dist/1600,surface,weather,icon,going:GOINGS[gi],gi,turf};
  }
  // 見えている適性（距離・芝ダート・道悪）からの補正。人気（CPU の賭け）もこれを見て決まる
  function aptitude(h,C){
    const dd=Math.abs(C.dist-h.best)/900,dist=1-.1*Math.min(1,dd*dd);
    const surf=1+.045*h.surf*(C.surface==='芝'?1:-1);
    const mud=1+(h.mud-.5)*.035*C.gi;
    return dist*surf*mud;
  }
  const mark=v=>v>=.66?'◎':v>=.33?'○':'△';
  function apMarks(h,C){
    const dd=Math.abs(C.dist-h.best);
    return{dist:dd<350?'◎':dd<800?'○':'△',surf:mark(.5+.5*h.surf*(C.surface==='芝'?1:-1)),mud:C.gi>0?mark(h.mud):''};
  }
  // 48頭はずっと同じ馬：能力・脚質・得意距離・芝ダート・道悪はそれぞれ固定
  const HORSES=NAMES.map((name,i)=>{const r=rng(i*9973+101);return{name,base:Math.round(58+r()*40),style:STYLES[Math.floor(r()*4)],best:Math.round((1000+r()*2400)/100)*100,surf:Math.round((r()*2-1)*100)/100,mud:r()}});
  const cache=new Map();
  function race(n){
    if(cache.has(n))return cache.get(n);
    const r=rng(n*7919+13);
    const pool=[...HORSES.keys()];const horses=[];
    for(let i=0;i<N;i++){
      const id=pool.splice(Math.floor(r()*pool.length),1)[0],B=HORSES[id];
      // その日の出来（レーティングの上下）と調子（見えない）
      horses.push({no:i+1,id,name:B.name,rating:Math.max(50,Math.min(100,B.base+Math.round((r()-.5)*10))),style:B.style,cond:r(),silk:SILKS[i],best:B.best,surf:B.surf,mud:B.mud});
    }
    const C=conditions(n);
    const R={n,no:(n%12)+1,title:TITLES[Math.floor(r()*TITLES.length)],...C,cond:C,horses};
    horses.forEach(h=>{h.ap=aptitude(h,C);h.marks=apMarks(h,C)});
    R.sim=simulate(R,rng(n*104729+7));
    R.cpu=cpuBets(R,rng(n*31337+5));
    cache.set(n,R);if(cache.size>12)cache.delete(cache.keys().next().value);
    return R;
  }
  // 展開を 0.1 秒ごとに計算。d は 0〜1（1周＝ゴール）
  function simulate(R,r){
    const DT=.1,T=RACE-1,steps=Math.round(T/DT),C=R.cond;
    // 基準タイム：距離が長いほど、馬場が重いほど、ダートほどかかる
    const base=27.5+C.dist/3600*12.5+C.gi*.45+(C.surface==='ダート'?.5:0);
    const tb=C.turf||{lane:0,late:0};
    const H=R.horses.map(h=>({a:h.rating/100*(.87+h.cond*.3)*h.ap,d:0,w:0,ft:null,samp:[0]}));
    // 脚質（長い距離ほど前の馬はばてやすい）と芝の状態（荒れると差しが届く）
    const long=(C.dist-1600)/1600;
    const style=(s,p)=>s==='逃げ'?(p<.55?.06:-.035-.02*long-.02*tb.late):s==='先行'?(p<.6?.03:-.005-.01*tb.late):s==='差し'?(p<.6?-.02:.045+.015*tb.late):(p<.65?-.045:.075+.025*tb.late+.01*long);
    for(let k=1;k<=steps;k++){
      H.forEach((h,i)=>{
        h.w=Math.max(-.05,Math.min(.05,h.w+(r()-.5)*.02));
        const lane=laneOf(i,h.d),bias=1+tb.lane*(.35-lane)*.04;
        const v=(1/base)*(.86+.24*h.a)*(1+style(R.horses[i].style,h.d))*(1+h.w)*bias;
        const before=h.d;h.d+=v*DT;
        if(h.ft==null&&h.d>=1)h.ft=(k-1)*DT+DT*(1-before)/(h.d-before);
        h.samp.push(h.d);
      });
    }
    H.forEach(h=>{if(h.ft==null)h.ft=T+(1-h.d)*40});
    const order=H.map((h,i)=>i).sort((a,b)=>H[a].ft-H[b].ft);
    return{DT,H,order,ft:H.map(h=>h.ft),base};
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
  // スタート位置：ゴール（p=0）から距離ぶん戻ったところ
  const startP=R=>((1-R.laps%1)%1);
  function horseAt(R,i,rt){const d=pos(R,i,rt),dc=Math.min(d,1.08),p=startP(R)+dc*R.laps,p2=p+.002;
    const pt=point(p,laneOf(i,d)),pt2=point(p2,laneOf(i,d+.002/R.laps));return{d,x:pt.x,z:pt.z,dir:Math.atan2(pt2.x-pt.x,pt2.z-pt.z)}}
  /* ---- 戦績：過去のレースをさかのぼって、その馬が出たレースを集める ---- */
  const sums=new Map();
  function summary(n){
    if(sums.has(n))return sums.get(n);
    const R=race(n),p=Array(N).fill(0);for(const e of R.cpu)p[e.no-1]+=e.amt;const T=p.reduce((a,b)=>a+b,0);
    const odds=p.map(v=>Math.max(1,Math.floor(T*.8/v*10)/10)),rank=odds.map(o=>1+odds.filter(x=>x<o).length);
    const S={n,no:R.no,title:R.title,dist:R.dist,cat:R.cat,surface:R.surface,icon:R.icon,weather:R.weather,going:R.going,turf:R.turf&&R.turf.name,
      ids:R.horses.map(h=>h.id),order:R.sim.order,ft:R.sim.ft,base:R.sim.base,odds,rank};
    sums.set(n,S);if(sums.size>3000)sums.delete(sums.keys().next().value);return S;
  }
  // 実際の競馬っぽいタイム（秒）に直す
  // 勝ち馬のタイムを基準に、着差はぎゅっと縮めて実際のレースくらいに
  const realTime=(S,i)=>{const w=S.order[0],tw=S.ft[w]*1.05*S.dist/(16.6*S.base);return tw+(S.ft[i]-S.ft[w])*.32};
  function margin(sec){// 着差（秒）を競馬の言い方に
    if(sec<.04)return 'ハナ';if(sec<.08)return 'アタマ';if(sec<.12)return 'クビ';
    const b=Math.round(sec/.17*2)/2;if(b>10)return '大差';
    const w=Math.floor(b),h=b-w;return `${w?w:''}${h?(w?' ':'')+'1/2':''}馬身`;
  }
  const fmtTime=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
  function history(id,max=10){
    const P=phase(),from=P.ph==='result'?P.n:P.n-1,out=[];
    for(let n=from;n>from-500&&out.length<max;n--){
      const S=summary(n),i=S.ids.indexOf(id);if(i<0)continue;
      const place=S.order.indexOf(i)+1,win=S.order[0],sec=S.order[1];
      const prev=place===1?sec:S.order[place-2];
      const gap=Math.abs(realTime(S,i)-realTime(S,prev));
      out.push({n,ago:Math.round((P.n-n)*PERIOD/60),S,no:i+1,place,pop:S.rank[i],odds:S.odds[i],time:realTime(S,i),margin:margin(gap),behind:place===1?0:realTime(S,i)-realTime(S,win)});
    }
    return out;
  }
  const condText=R=>`${R.surface} ${R.dist}m（${R.cat}）・ ${R.icon} ${R.weather} ・ 馬場 ${R.going}${R.turf?` ・ 芝 ${R.turf.name}（${R.turf.note}）`:''}`;

  // CPU の賭け：見た目の強さ（レーティング）で人気が決まる。体調（cond）は見えないので穴馬が来ることも
  const CPU_NAMES=['タナカ','サトウ','スズキ','ヤマダ','ナカムラ','コバヤシ','カトウ','ヨシダ','イトウ','マツモト','老紳士','予想屋のテツ','OLのユキ','学生のリク','社長','大穴ハンター'];
  function cpuBets(R,r){
    const w=R.horses.map(h=>Math.exp(h.rating*h.ap*.075));const W=w.reduce((a,b)=>a+b,0);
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

  /* ---- 賭け式 ---- */
  // mult: CPU の売上（単勝に対する割合）、win: 当たりの組数、take: 控除率
  const TYPES=[
    {id:'tan',name:'単勝',n:1,ord:false,win:1,take:.2,mult:1,desc:'1着になる馬を当てる'},
    {id:'fuku',name:'複勝',n:1,ord:false,win:3,take:.2,mult:.6,desc:'3着までに入る馬を当てる（当たりやすい）'},
    {id:'umaren',name:'馬連',n:2,ord:false,win:1,take:.225,mult:.8,desc:'1着と2着の2頭を当てる（順番はどちらでも）'},
    {id:'wide',name:'ワイド',n:2,ord:false,win:3,take:.225,mult:.5,desc:'3着までに入る2頭を当てる（順番はどちらでも）'},
    {id:'umatan',name:'馬単',n:2,ord:true,win:1,take:.225,mult:.6,desc:'1着→2着を順番どおりに当てる'},
    {id:'trio',name:'3連複',n:3,ord:false,win:1,take:.25,mult:.9,desc:'1〜3着の3頭を当てる（順番はどれでも）'},
    {id:'tri',name:'3連単',n:3,ord:true,win:1,take:.25,mult:1.4,desc:'1着→2着→3着を順番どおりに当てる（大穴）'}];
  const TY=Object.fromEntries(TYPES.map(t=>[t.id,t]));
  const comboKey=(t,h)=>(TY[t].ord?h:[...h].sort((a,b)=>a-b)).join('-');
  function parseKey(k){// "tan:3"（古い形式の "3" は単勝）
    k=String(k);if(/^[1-8]$/.test(k))k='tan:'+k;
    const m=/^([a-z]+):([1-8](?:-[1-8]){0,2})$/.exec(k);if(!m||!TY[m[1]])return null;
    const t=m[1],h=m[2].split('-').map(Number);if(h.length!==TY[t].n||new Set(h).size!==h.length)return null;
    return{t,h,c:comboKey(t,h),k:t+':'+comboKey(t,h)};
  }
  const label=(t,c)=>`${TY[t].name} ${c.replace(/-/g,TY[t].ord?'→':'-')}`;
  function winners(order){
    const [a,b,c]=order.slice(0,3).map(i=>i+1),s=x=>[...x].sort((p,q)=>p-q).join('-');
    return{tan:[`${a}`],fuku:[a,b,c].map(String),umaren:[s([a,b])],wide:[s([a,b]),s([a,c]),s([b,c])],umatan:[`${a}-${b}`],trio:[s([a,b,c])],tri:[`${a}-${b}-${c}`]};
  }
  // 見た目の強さから、みんなが思う確率（各組み合わせ）。CPU の賭けはこれにばらつきを足して分ける
  function publicProb(R){
    if(R.pub)return R.pub;
    const w=R.horses.map(h=>Math.exp(h.rating*h.ap*.075)),W=w.reduce((a,b)=>a+b,0),p=w.map(v=>v/W*.9+.1/N);
    const out={};TYPES.forEach(t=>out[t.id]={});
    const add=(t,k,v)=>out[t][k]=(out[t][k]||0)+v;
    const s=x=>[...x].sort((a,b)=>a-b).join('-');
    for(let i=0;i<N;i++)for(let j=0;j<N;j++)if(j!==i)for(let k=0;k<N;k++)if(k!==i&&k!==j){
      const pr=p[i]*p[j]/(1-p[i])*p[k]/(1-p[i]-p[j]),a=i+1,b=j+1,c=k+1;
      add('tri',`${a}-${b}-${c}`,pr);add('trio',s([a,b,c]),pr);add('fuku',`${a}`,pr);add('fuku',`${b}`,pr);add('fuku',`${c}`,pr);
      add('wide',s([a,b]),pr);add('wide',s([a,c]),pr);add('wide',s([b,c]),pr);
    }
    for(let i=0;i<N;i++){add('tan',`${i+1}`,p[i]);for(let j=0;j<N;j++)if(j!==i){const v=p[i]*p[j]/(1-p[i]);add('umatan',`${i+1}-${j+1}`,v);add('umaren',s([i+1,j+1]),v)}}
    // ばらつき（固定の乱数）
    const r=rng(R.n*7177+3);
    for(const t of TYPES){let sum=0;for(const k of Object.keys(out[t.id])){out[t.id][k]*=.55+r()*.9;sum+=out[t.id][k]}for(const k of Object.keys(out[t.id]))out[t.id][k]/=sum}
    return R.pub=out;
  }

  /* ---- みんなの賭けとオッズ ---- */
  let room=null,others={},myId=null,status='off',pass=ls.get('keiba-pass')||'';
  let my=ls.get('keiba-my');if(!my||typeof my!=='object'||!my.b)my={r:-1,b:{},paid:true};
  const saveMy=()=>ls.set('keiba-my',my);
  const myName=()=>String(ls.get('bj-name')||'名無し').slice(0,12);
  // 締切後の売上は固定（途中でだれかが抜けてもオッズが変わらないように）
  const frozen=new Map();{const f=ls.get('keiba-fz');if(f&&f.n!=null&&f.d)frozen.set(f.n,f.d)}
  function livePools(R,P){
    const k=P.n===R.n&&P.ph==='bet'?P.k:BET;
    const T={},Pm={},U={},who={};
    TYPES.forEach(t=>{T[t.id]=0;Pm[t.id]={};U[t.id]={}});
    let tanCpu=0;
    for(const e of R.cpu)if(e.t<=k){Pm.tan[e.no]=(Pm.tan[e.no]||0)+e.amt;tanCpu+=e.amt}
    const pub=publicProb(R);
    for(const t of TYPES)if(t.id!=='tan'){const tot=tanCpu*t.mult;for(const[key,pr]of Object.entries(pub[t.id]))Pm[t.id][key]=Math.max(10,Math.round(tot*pr/10)*10)}
    const add=(st,name,me)=>{if(!st||st.r!==R.n||!st.b||typeof st.b!=='object')return;
      for(const[key,a]of Object.entries(st.b)){const q=parseKey(key),v=Math.max(0,Math.min(1e9,Math.floor(+a||0)));if(!q||!v)continue;
        Pm[q.t][q.c]=(Pm[q.t][q.c]||0)+v;U[q.t][q.c]=(U[q.t][q.c]||0)+v;(who[q.k]=who[q.k]||[]).push({name,amt:v,me})}};
    for(const st of Object.values(others))add(st,String(st&&st.nm||'名無し').slice(0,12),false);
    if(my.r===R.n)add({r:my.r,b:my.b},myName(),true);
    for(const t of TYPES)T[t.id]=Object.values(Pm[t.id]).reduce((a,b)=>a+b,0);
    return{T,P:Pm,U,who};
  }
  function pools(R,P){
    let d;
    if(P.n>R.n||P.ph!=='bet'){d=frozen.get(R.n);if(!d){d=livePools(R,P);const{who,...keep}=d;frozen.set(R.n,{...keep,who});if(my.r===R.n)ls.set('keiba-fz',{n:R.n,d:{...keep,who:{}}});if(frozen.size>4)frozen.delete(frozen.keys().next().value)}}
    else d=livePools(R,P);
    if(!d.who)d.who={};
    // 単勝だけの形（3Dのビジョンなど用）
    const odds=Array.from({length:N},(_,i)=>oddsOf(d,'tan',`${i+1}`));
    const users=Array.from({length:N},(_,i)=>d.U.tan[`${i+1}`]||0);
    return{...d,odds,users,total:d.T.tan,rank:odds.map(o=>1+odds.filter(x=>x<o).length)};
  }
  const fl=v=>Math.max(1,Math.floor(v*10)/10);
  // 1組だけ当たる式のオッズ
  function oddsOf(d,t,c){const p=d.P[t][c]||0;return p>0?fl(d.T[t]*(1-TY[t].take)/p):999.9}
  // 3組当たる式（複勝・ワイド）：ほかの当たり次第で変わるので幅で出す
  function placeOdds(d,t,c,W){const p=d.P[t][c]||0;if(!p)return 999.9;const net=d.T[t]*(1-TY[t].take);return fl(1+Math.max(0,(net-W)/3)/p)}
  function oddsRange(d,t,c){
    if(TY[t].win===1){const o=oddsOf(d,t,c);return[o,o]}
    const h=c.split('-').map(Number),rest=[...Array(N).keys()].map(i=>i+1).filter(x=>!h.includes(x));
    const pool=k=>d.P[t][k]||0,s=x=>[...x].sort((a,b)=>a-b).join('-');
    let Ws=[];
    if(t==='fuku'){for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++)Ws.push(pool(c)+pool(`${rest[i]}`)+pool(`${rest[j]}`))}
    else for(const x of rest)Ws.push(pool(c)+pool(s([h[0],x]))+pool(s([h[1],x])));
    const os=Ws.map(W=>placeOdds(d,t,c,W));return[Math.min(...os),Math.max(...os)];
  }
  // 結果が出たときの払い戻し倍率
  function payOdds(d,t,c,order){
    const w=winners(order)[t];if(!w.includes(c))return 0;
    if(TY[t].win===1)return oddsOf(d,t,c);
    return placeOdds(d,t,c,w.reduce((a,k)=>a+(d.P[t][k]||0),0));
  }
  function push(){if(room)room.set({nm:myName(),r:my.r,b:my.b})}
  async function connect(pw){
    if(room){room.leave();room=null;others={}}
    pass=String(pw||'').slice(0,32);ls.set('keiba-pass',pass);status='wait';tick();
    if(!(await HubRoom.ready())){status='off';tick();return false}
    try{room=await HubRoom.make(await HubRoom.hash(pass,'keiba'),()=>{});room.onPeers((all,me)=>{myId=me;const o={...all};delete o[me];others=o;tick()});status='on';push();tick();return true}
    catch(e){status='off';tick();return false}
  }

  /* ---- 時計あわせ：サイトのサーバーの時刻（Date ヘッダー）に合わせる ---- */
  async function syncClock(){
    if(!/^https?:/.test(location.protocol))return;
    const url=location.pathname;let prev=null,prevMid=0,est=null,last=null;
    for(let i=0;i<16;i++){
      const a=Date.now();let r;try{r=await fetch(url+'?clock='+a+i,{method:'HEAD',cache:'no-store'})}catch(e){return}
      const b=Date.now(),d=Date.parse(r.headers.get('date')||'')/1000;if(!isFinite(d))return;
      const mid=(a+b)/2/1000;last={d,mid,rtt:b-a};
      if(prev!=null&&d>prev&&(b-a)<1500){est=d-(prevMid+mid)/2;break}// 秒が切り替わった瞬間
      prev=d;prevMid=mid;await new Promise(r=>setTimeout(r,110));
    }
    if(est==null&&last)est=last.d+.5-last.mid;
    if(est!=null&&Math.abs(est)<3600){skew=est;synced=true;tick()}
  }
  setTimeout(syncClock,200);setInterval(syncClock,5*60*1000);

  /* ---- 自分の賭け・精算 ---- */
  const listeners=[],settleL=[];
  function place(key,amt){
    const P=phase();if(P.ph!=='bet')return '受付は締め切りました';
    const q=parseKey(key);if(!q)return '馬を選んでください';
    amt=Math.floor(amt);if(!(amt>0))return '金額を入れてください';
    if(amt>Casino.chips())return 'チップが足りません';
    if(my.r!==P.n){my={r:P.n,b:{},paid:false}}
    if(Object.keys(my.b).length>=40&&!my.b[q.k])return '1レースに賭けられるのは40点までです';
    Casino.add(-amt);my.b[q.k]=(my.b[q.k]||0)+amt;saveMy();push();tick();return null;
  }
  function cancel(key){
    const P=phase();if(P.ph!=='bet'||my.r!==P.n||!my.b[key])return;
    Casino.add(my.b[key]);delete my.b[key];saveMy();push();tick();
  }
  function step(P){
    if(my.r===P.n&&P.ph!=='bet')pools(race(P.n),P);// 締切で固定
    if(!my.paid&&(my.r<P.n||(my.r===P.n&&P.ph==='result'))){
      const R=race(my.r),d=pools(R,{n:my.r+1,ph:'bet'}),order=R.sim.order;
      let stake=0,pay=0;const hits=[];
      for(const[key,amt]of Object.entries(my.b)){const q=parseKey(key);if(!q)continue;stake+=amt;const o=payOdds(d,q.t,q.c,order);if(o>0){const v=Math.floor(amt*o);pay+=v;hits.push({key:q.k,label:label(q.t,q.c),amt,odds:o,pay:v})}}
      my.paid=true;saveMy();
      if(stake>0){if(pay>0)Casino.add(pay);const win=order[0]+1;settleL.forEach(f=>f({R,win,stake,pay,net:pay-stake,hits,odds:hits.length?hits[0].odds:0}))}
    }
  }
  function tick(){const P=phase();step(P);listeners.forEach(f=>{try{f(P)}catch(e){console.error(e)}})}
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
.kb-hn{font:inherit;font-weight:700;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-decoration:underline dotted rgba(217,178,95,.7);text-underline-offset:3px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kb>*{min-width:0}.kb-prof{min-width:0;border:1px solid rgba(217,178,95,.6);border-radius:12px;padding:8px 10px;background:rgba(0,0,0,.3);display:flex;flex-direction:column;gap:5px}
.kb-ph{display:flex;align-items:center;gap:8px}.kb-ph b{font-size:17px;flex:1}.kb-ph .x{font:inherit;font-size:12px;font-weight:700;min-height:30px;padding:0 12px;border-radius:15px;border:1px solid rgba(255,255,255,.3);background:none;color:inherit;cursor:pointer}
.kb-hwrap{overflow-x:auto}.kb-hist{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.kb-hist th{color:var(--muted,#c9b99a);font-weight:700;text-align:left;padding:2px 5px}.kb-hist td{padding:3px 5px;border-top:1px solid rgba(255,255,255,.08)}
.kb-hist tr.p1 td{background:rgba(255,215,90,.18)}.kb-hist tr.p2 td,.kb-hist tr.p3 td{background:rgba(255,255,255,.06)}
.kb-c{gap:5px}.kb-c .kb-tbl td{padding:1px 4px}.kb-c .kb-name small{display:inline;margin-left:6px}.kb-c .kb-no{width:22px;height:22px}.kb-c .kb-odds{font-size:15px}.kb-c .kb-tbl button{min-height:28px}.kb-c .kb-feed{max-height:3.4em}
.kb-tabs{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}
.kb-tabs button{font:inherit;font-weight:700;font-size:13px;min-height:32px;padding:0 10px;border-radius:16px;border:1px solid rgba(217,178,95,.5);background:none;color:inherit;cursor:pointer}
.kb-tabs button.on{background:#d9b25f;color:#1c1405}
.kb-desc{font-size:12px;color:var(--muted,#c9b99a);text-align:center}
.kb-tbl button.sel{background:#7dff9a;color:#0b2a14;border-color:#7dff9a}
.kb-combo{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:center;padding:6px;border-radius:12px;background:rgba(0,0,0,.25)}
.kb-combo b{font:900 18px "Playfair Display",Georgia,serif}.kb-combo .o{color:#ffd75a}
.kb-combo button,.kb-pop button,.kb-my button{font:inherit;font-weight:700;font-size:13px;min-height:32px;padding:0 12px;border-radius:16px;border:1px solid #d9b25f;background:rgba(217,178,95,.15);color:inherit;cursor:pointer}
.kb-combo button.main{background:#d9b25f;color:#1c1405}.kb-combo button:disabled{opacity:.35}
.kb-pop{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;font-size:12px}.kb-pop span{color:var(--muted,#c9b99a);align-self:center}
.kb-pop button{min-height:28px;font-size:12px;padding:0 8px;border-color:rgba(217,178,95,.4);background:none}
.kb-my{display:flex;flex-direction:column;gap:3px;font-size:13px}.kb-my div{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:3px 8px;border-radius:8px;background:rgba(0,0,0,.2)}
.kb-my .hit{background:rgba(125,255,154,.18)}.kb-my button{min-height:26px;font-size:12px;padding:0 8px;border-color:rgba(255,255,255,.3);background:none}
.kb-pay{width:100%;border-collapse:collapse;font-size:13px}.kb-pay td{padding:2px 6px;border-top:1px solid rgba(255,255,255,.08)}.kb-pay td:last-child{text-align:right;font-weight:900;color:#ffd75a}.kb-pay th{text-align:left;font-size:12px;color:var(--muted,#c9b99a);padding:2px 6px;white-space:nowrap}
@media(max-width:520px){.kb-tbl .kb-who,.kb-tbl th.kb-who{display:none}.kb-name{max-width:7em}}`;
  if(!document.getElementById('kbcss')){const st=document.createElement('style');st.id='kbcss';st.textContent=css;document.head.appendChild(st)}
  const mmss=s=>{s=Math.max(0,Math.ceil(s));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
  const fo=o=>o>=999?'—':o.toFixed(1);
  const fr=([a,b])=>a===b?fo(a):`${fo(a)}〜${fo(b)}`;
  // 結果の払戻表
  function payTable(R,d){
    const order=R.sim.order,w=winners(order);
    return `<table class="kb-pay">${TYPES.map(t=>w[t.id].map((c,i)=>`<tr>${i===0?`<th rowspan="${w[t.id].length}">${t.name}</th>`:''}<td>${c.replace(/-/g,t.ord?'→':'-')}</td><td>${fmt(Math.floor(payOdds(d,t.id,c,order)*100))}円</td></tr>`).join('')).join('')}</table><div class="kb-desc">払戻は100チップあたり</div>`;
  }
  function mountUI(el,{onMsg,compact}={}){
    let amt=Math.max(100,+ls.get('keiba-amt')||100),sig='',type=TY[ls.get('keiba-type')]?ls.get('keiba-type'):'tan',sel=[];
    el.innerHTML=`<div class="kb${compact?' kb-c':''}">
      <div class="kb-top"><div class="kb-title"><b data-k="title"></b><small data-k="sub"></small></div><div class="kb-clock" data-k="clock"></div></div>
      <div class="kb-net" data-k="net"></div>
      <div class="kb-tabs" data-k="tabs">${TYPES.map(t=>`<button type="button" data-type="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="kb-desc" data-k="desc"></div>
      <table class="kb-tbl"><thead><tr><th>馬番</th><th>馬名 / 脚質</th><th class="kb-rank">人気</th><th style="text-align:right" data-k="oh">単勝</th><th class="kb-who">ほかの人</th><th style="text-align:right">自分</th><th></th></tr></thead><tbody data-k="rows"></tbody></table>
      <div class="kb-combo kb-hide" data-k="combo"></div>
      <div class="kb-pop kb-hide" data-k="pop"></div>
      <div class="kb-amt" data-k="amt">${[100,500,1000,5000].map(v=>`<button type="button" data-a="${v}">${fmt(v)}</button>`).join('')}<input type="number" min="1" inputmode="numeric" placeholder="金額" data-k="ain"><button type="button" data-a="all">全額</button></div>
      <div class="kb-my" data-k="my"></div>
      <div class="kb-prof kb-hide" data-k="prof"></div>
      <div class="kb-res kb-hide" data-k="res"></div>
      <div class="kb-feed" data-k="feed"></div></div>`;
    const q=k=>el.querySelector(`[data-k="${k}"]`);
    const paintAmt=()=>el.querySelectorAll('[data-a]').forEach(b=>b.classList.toggle('on',+b.dataset.a===amt));
    el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{if(b.dataset.a==='all'){amt=Casino.chips();q('ain').value=amt}else{amt=+b.dataset.a;q('ain').value=''}ls.set('keiba-amt',amt);paintAmt()});
    q('ain').addEventListener('input',()=>{const v=Math.floor(+q('ain').value);if(v>0){amt=v;ls.set('keiba-amt',amt)}paintAmt()});
    q('ain').addEventListener('keydown',e=>e.stopPropagation());
    paintAmt();
    const bet=key=>{const err=place(key,amt);const p=parseKey(key);
      if(err)onMsg&&onMsg(err,'','lose');else{onMsg&&onMsg(`${label(p.t,p.c)} に ${fmt(my.b[p.k])} 賭けています`,'締切までなら追加・取り消しできます');typeof Fx!=='undefined'&&Fx.sound('coin')}};
    el.addEventListener('click',e=>{
      const tb=e.target.closest('[data-type]');if(tb){type=tb.dataset.type;sel=[];ls.set('keiba-type',type);sig='';render(phase());return}
      const b=e.target.closest('[data-bet]');if(b){bet(b.dataset.bet);if(TY[type].n>1){sel=[];sig=''}render(phase());return}
      const s=e.target.closest('[data-sel]');if(s){const no=+s.dataset.sel,i=sel.indexOf(no);if(i>=0)sel.splice(i,1);else if(sel.length<TY[type].n)sel.push(no);else{sel[sel.length-1]=no}sig='';render(phase());return}
      const hb=e.target.closest('[data-horse]');if(hb){showProf(+hb.dataset.horse);return}
      if(e.target.closest('[data-profx]')){q('prof').classList.add('kb-hide');return}
      if(e.target.closest('[data-clear]')){sel=[];sig='';render(phase());return}
      const pk=e.target.closest('[data-pick]');if(pk){sel=pk.dataset.pick.split('-').map(Number);sig='';render(phase());return}
      const c=e.target.closest('[data-cancel]');if(c){cancel(c.dataset.cancel);onMsg&&onMsg('賭けを取り消しました','');return}
      if(e.target.closest('[data-pass]')){const v=prompt('合言葉（空欄で「みんなの競馬場」）',pass);if(v!==null)connect(v.trim())}
    });
    function showProf(i){
      const P=phase(),R=race(P.n),h=R.horses[i],B=HORSES[h.id],hs=history(h.id,10);
      const cnt=[1,2,3].map(k=>hs.filter(x=>x.place===k).length),out=hs.length-cnt[0]-cnt[1]-cnt[2];
      const surfT=B.surf>.35?'芝向き':B.surf<-.35?'ダート向き':'芝・ダートどちらも',mudT=B.mud>=.66?'得意':B.mud>=.33?'ふつう':'苦手';
      const el2=q('prof');el2.classList.remove('kb-hide');
      el2.innerHTML=`<div class="kb-ph"><span class="kb-no" style="background:${h.silk[0]};color:${h.silk[1]}">${h.no}</span><b>${esc(h.name)}</b><button type="button" class="x" data-profx aria-label="閉じる">閉じる</button></div>
        <div class="kb-desc" style="text-align:left">${h.style} ・ 得意距離 ${B.best}m前後 ・ ${surfT} ・ 道悪 ${mudT}</div>
        <div class="kb-desc" style="text-align:left">直近${hs.length}戦：<b>${cnt[0]}-${cnt[1]}-${cnt[2]}-${out}</b>（1着-2着-3着-着外）${hs.length?` ・ 平均 ${(hs.reduce((a,x)=>a+x.place,0)/hs.length).toFixed(1)}着`:''}</div>
        ${hs.length?`<div class="kb-hwrap"><table class="kb-hist"><thead><tr><th>いつ</th><th>着順</th><th>人気</th><th>単勝</th><th>条件</th><th>レース</th><th>タイム</th><th>着差</th></tr></thead><tbody>${hs.map(x=>`<tr class="p${x.place<=3?x.place:''}"><td>${x.ago<60?x.ago+'分前':Math.floor(x.ago/60)+'時間前'}</td><td><b>${x.place}</b>/8</td><td>${x.pop}</td><td>${x.odds.toFixed(1)}</td><td>${x.S.surface==='芝'?'芝':'ダ'}${x.S.dist} ${x.S.icon}${x.S.going}</td><td>第${x.S.no}R ${esc(x.S.title)}</td><td>${fmtTime(x.time)}</td><td>${x.place===1?`<b>${x.margin}</b>`:x.margin}${x.place>1?` <small style="opacity:.7">(+${x.behind.toFixed(1)})</small>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="kb-desc">まだ戦績がありません</div>'}`;
      el2.scrollIntoView({block:'nearest',behavior:'smooth'});
    }
    const seenFeed=[];let lastUserB={};
    function render(P){
      if(!el.isConnected)return false;
      const R=race(P.n),d=pools(R,P),T=TY[type];
      q('title').textContent=`第${R.no}R ${R.title}`;q('sub').textContent=condText(R);
      const ck=q('clock');ck.className='kb-clock '+P.ph;
      ck.textContent=P.ph==='bet'?`受付中 締切まで ${mmss(P.left)}`:P.ph==='race'?`レース中（オッズ確定）`:`結果 ・ 次のレースまで ${mmss(P.left)}`;
      const nUsers=Object.keys(others).length;
      q('net').innerHTML=(status==='on'?`🔗 ${pass?'合言葉の競馬場':'みんなの競馬場'}（ほかに${nUsers}人）<button type="button" data-pass>合言葉</button>`:status==='wait'?'接続中…':`オフライン（CPUとだけ）<button type="button" data-pass>つなぐ</button>`)+(synced?` ・ 🕒 時計合わせ済み`:'');
      el.querySelectorAll('[data-type]').forEach(b=>b.classList.toggle('on',b.dataset.type===type));
      q('desc').textContent=T.desc+(T.n>1&&P.ph==='bet'?`。下の表で${T.n}頭を${T.ord?'1着から順に':''}選んでください`:'');
      const mine=my.r===P.n?my.b:{};
      const fin=P.ph==='result'?R.sim.order:null;
      q('oh').textContent=type==='fuku'?'複勝':'単勝';
      const odds=R.horses.map((h,i)=>type==='fuku'?fr(oddsRange(d,'fuku',`${i+1}`)):fo(oddsOf(d,'tan',`${i+1}`)));
      const tanO=R.horses.map((h,i)=>oddsOf(d,'tan',`${i+1}`));
      const whoOf=no=>Object.entries(d.who).filter(([k])=>{const p=parseKey(k);return p&&p.t===type&&p.h.includes(no)}).flatMap(([,v])=>v).filter(w=>!w.me);
      const mineOf=no=>Object.entries(mine).filter(([k])=>{const p=parseKey(k);return p&&p.t===type&&p.h.includes(no)}).reduce((a,[,v])=>a+v,0);
      const s=JSON.stringify([P.n,P.ph,type,sel,odds,R.horses.map((h,i)=>whoOf(i+1).map(w=>w.name+w.amt)),mine,fin]);
      if(s!==sig){sig=s;
        q('rows').innerHTML=R.horses.map((h,i)=>{
          const no=i+1,rk=1+tanO.filter(x=>x<tanO[i]).length,ow=whoOf(no),place=fin?fin.indexOf(i)+1:0,mm=mineOf(no);
          let act='';
          if(P.ph==='bet'){
            if(T.n===1){const key=`${type}:${no}`;act=`<button type="button" data-bet="${key}">賭ける</button>${mine[key]?` <button type="button" class="x" data-cancel="${key}">取消</button>`:''}`}
            else{const si=sel.indexOf(no);act=`<button type="button" class="${si>=0?'sel':''}" data-sel="${no}">${si>=0?(T.ord?['1着','2着','3着'][si]:'✓ 選択'):'選ぶ'}</button>`}
          }
          return `<tr class="${place===1?'win':''}"><td><span class="kb-no" style="background:${h.silk[0]};color:${h.silk[1]}">${h.no}</span></td>
            <td class="kb-name"><button type="button" class="kb-hn" data-horse="${i}" title="直近10レースの戦績">${esc(h.name)}</button><small>${h.style} ・ 距${h.marks.dist} ${R.surface==='芝'?'芝':'ダ'}${h.marks.surf}${h.marks.mud?` 重${h.marks.mud}`:''}${place&&place<=3?` ・ <b style="color:${place===1?'#ffd75a':'inherit'}">${place}着</b>`:''}</small></td>
            <td class="kb-rank">${rk}</td><td class="kb-odds${rk===1&&type!=='fuku'?' fav':''}" style="${type==='fuku'?'font-size:14px;white-space:nowrap':''}">${odds[i]}</td>
            <td class="kb-who">${ow.slice(0,2).map(w=>`👤${esc(w.name)}`).join(' ')}${ow.length>2?` 他${ow.length-2}`:''}</td>
            <td class="kb-mine">${mm?fmt(mm):''}</td><td>${act}</td></tr>`}).join('');
        // 組み合わせ
        const cb=q('combo'),pop=q('pop');
        cb.classList.toggle('kb-hide',!(T.n>1&&P.ph==='bet'));pop.classList.toggle('kb-hide',!(T.n>1&&P.ph==='bet'));
        if(T.n>1&&P.ph==='bet'){
          const done=sel.length===T.n,c=done?comboKey(type,sel):'',key=done?`${type}:${c}`:'';
          cb.innerHTML=`<span>選んだ馬：<b>${sel.length?sel.join(T.ord?' → ':' - '):'—'}</b></span>`+(done?`<span>オッズ <b class="o">${fr(oddsRange(d,type,c))}</b>倍</span><button type="button" class="main" data-bet="${key}">${fmt(amt)} 賭ける</button>`:`<span>あと${T.n-sel.length}頭</span>`)+(sel.length?`<button type="button" data-clear>選び直す</button>`:'');
          const top=Object.entries(d.P[type]).sort((a,b)=>b[1]-a[1]).slice(0,6);
          pop.innerHTML=`<span>人気の組み合わせ：</span>`+top.map(([c])=>`<button type="button" data-pick="${c}">${c.replace(/-/g,T.ord?'→':'-')} <b>${fr(oddsRange(d,type,c))}</b></button>`).join('');
        }
        // 自分の賭け
        const ent=Object.entries(mine).map(([k,v])=>({p:parseKey(k),v})).filter(x=>x.p);
        const wn=fin?winners(fin):null;
        q('my').innerHTML=ent.length?ent.map(({p,v})=>{const hit=wn&&wn[p.t].includes(p.c),o=fin?payOdds(d,p.t,p.c,fin):0;
          return `<div class="${hit?'hit':''}"><span>${esc(label(p.t,p.c))}</span><span>${fmt(v)}</span><span>${fin?(hit?`的中 ${fo(o)}倍 → +${fmt(Math.floor(v*o))}`:'はずれ'):`${fr(oddsRange(d,p.t,p.c))}倍`}</span>${P.ph==='bet'?`<button type="button" data-cancel="${p.k}">取消</button>`:''}</div>`}).join(''):'';
      }
      q('amt').classList.toggle('kb-hide',P.ph!=='bet');
      const res=q('res');res.classList.toggle('kb-hide',P.ph!=='result');
      if(P.ph==='result'&&res.dataset.n!==String(R.n)){res.dataset.n=R.n;res.innerHTML=payTable(R,d)}
      // 賭けの流れ（CPU とほかのユーザー）
      if(P.ph==='bet'){
        res.dataset.n='';
        for(const[id,st]of Object.entries(others)){if(!st||st.r!==P.n||!st.b)continue;const prev=lastUserB[id]||{};for(const[k,a]of Object.entries(st.b)){const dd=(+a||0)-(+prev[k]||0),p=parseKey(k);if(dd>0&&p)seenFeed.push({u:1,txt:`👤${String(st.nm||'名無し').slice(0,12)} が ${label(p.t,p.c)} に ${fmt(dd)}`,t:P.k})}lastUserB[id]={...st.b}}
        const cpu=R.cpu.filter(e=>!e.pre&&e.t<=P.k).slice(-5).map(e=>({txt:`${e.name} が 単勝 ${e.no}番に ${fmt(e.amt)}`,t:e.t}));
        const us=seenFeed.filter(f=>P.k-f.t<20);
        q('feed').innerHTML=[...cpu,...us].sort((a,b)=>b.t-a.t).slice(0,4).map(f=>`<span class="${f.u?'u':''}">${esc(f.txt)}</span>`).join('')||'<span>まだ賭けがありません</span>';
      }else{lastUserB={};seenFeed.length=0;q('feed').innerHTML=P.ph==='race'?`<span>締切時の売上 単勝 ${fmt(d.T.tan)} ・ 3連単 ${fmt(d.T.tri)}</span>`:''}
      return true;
    }
    const f=P=>{if(render(P)===false)listeners.splice(listeners.indexOf(f),1)};
    listeners.push(f);render(phase());
  }

  // 合言葉（空欄＝みんなの競馬場）で自動でつなぐ
  setTimeout(()=>{if(status==='off'&&!ls.get('keiba-offline'))connect(pass)},300);

  return{phase,race,pos,point,horseAt,startP,condText,history,HORSES,TRACK,TYPES,pools:(R,P)=>pools(R,P||phase()),oddsRange:(d,t,c)=>oddsRange(d,t,c),payOdds,winners,mountUI,connect,place,cancel,
    get skew(){return skew},get synced(){return synced},syncClock,
    onTick:f=>listeners.push(f),onSettle:f=>settleL.push(f),
    get my(){return my},get others(){return others},get status(){return status},get pass(){return pass},
    set offset(v){offset=v;tick()},get offset(){return offset},
    BET,RACE,PERIOD,N,SILKS,STYLES};
})();
