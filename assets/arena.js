/* 遊技場：双六・ポーカー・チェスなどの対戦ゲームを、みんなで（足りなければ CPU と）遊んでチップを賭ける共通の仕組み。
   ・部屋は HubRoom（PeerJS）。中継役（hub）が「親」になり、席・試合・手の記録（log）を持って配る
   ・盤面は「乱数の種（seed）＋手の記録」から全員が同じように計算する（ゲームごとの init/apply）
   ・対戦者は参加費（stake）を出し合い、結果の取り分（share）で分ける。観戦者は勝者に賭ける（パリミュチュエル、控除15%） */
const Arena=(()=>{
  const {fmt,esc,ls}=Casino;
  const GAMES={};
  const register=def=>{GAMES[def.id]=def};
  function rngOf(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
  const mix=(a,b)=>(Math.imul((a^0x9e3779b9)>>>0,2654435761)^Math.imul(b+1,40503))>>>0;
  function replay(def,M){const st=def.init(M.players.length,rngOf(M.seed),M);for(let i=0;i<M.log.length;i++){const e=M.log[i];def.apply(st,e.s,e.m,rngOf(mix(M.seed,i+1)))}return st}
  const FAST=typeof window!=='undefined'&&window.ARENA_FAST;// テスト用
  const TAKE=.15,BET_SEC=FAST?1:15,OVER_SEC=FAST?2:14,TURN_SEC=45;
  const CPU_NAMES=['CPU タナカ','CPU スズキ','CPU ヤマダ','CPU サトウ','CPU イトウ','CPU ナカムラ'];
  const myName=()=>String(ls.get('bj-name')||'名無し').slice(0,12);
  let paid=ls.get('arena-paid');if(!paid||typeof paid!=='object')paid={};
  const savePaid=()=>{const ks=Object.keys(paid);if(ks.length>60)ks.slice(0,ks.length-60).forEach(k=>delete paid[k]);ls.set('arena-paid',paid)};

  const css=`.ar{display:flex;flex-direction:column;gap:8px;font-size:14px}
.ar-top{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;justify-content:space-between}
.ar-top b{font:900 18px "Zen Kaku Gothic New",sans-serif}.ar-net{font-size:12px;color:var(--muted,#c9b99a)}
.ar button{font:inherit;font-weight:700;font-size:13px;min-height:32px;padding:0 12px;border-radius:16px;border:1px solid #d9b25f;background:rgba(217,178,95,.15);color:inherit;cursor:pointer}
.ar button.main{background:#d9b25f;color:#1c1405}.ar button:disabled{opacity:.35;cursor:default}.ar button.ghost{border-color:rgba(255,255,255,.3);background:none}
.ar-seats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.ar-seat{display:flex;flex-direction:column;gap:4px;padding:7px 9px;border-radius:10px;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.1)}
.ar-seat.me{border-color:#7dff9a}.ar-seat.turn{box-shadow:0 0 0 2px #ffd75a}.ar-seat b{font-size:14px}.ar-seat small{font-size:11px;color:var(--muted,#c9b99a)}
.ar-seat .row{display:flex;gap:4px;flex-wrap:wrap}.ar-seat button{min-height:26px;font-size:12px;padding:0 8px}
.ar-line{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center}
.ar-status{text-align:center;font-weight:700}.ar-status small{display:block;font-weight:500;color:var(--muted,#c9b99a);font-size:12px}
.ar-bets{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:6px;border-radius:12px;background:rgba(0,0,0,.25)}
.ar-bets .o{color:#ffd75a;font-weight:900}
.ar-view{min-height:40px}
.ar-res{text-align:center;padding:8px;border-radius:12px;background:rgba(0,0,0,.3)}.ar-res b{font-size:17px}.ar-res .plus{color:#7dff9a}.ar-res .minus{color:#ff8a7a}
.ar-hide{display:none!important}
.ar-how{padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.35);border:1px solid rgba(217,178,95,.5);font-size:13px;line-height:1.65;max-height:60vh;overflow:auto}
.ar-how h4{margin:4px 0;font-size:15px;color:#f7d774}.ar-how ol{margin:4px 0 8px;padding-left:1.4em}.ar-how li{margin:2px 0}
.ar-how details{margin:6px 0;padding:6px 8px;border-radius:8px;background:rgba(0,0,0,.25)}.ar-how summary{cursor:pointer;font-weight:700}.ar-how details ul{padding-left:1.3em}
.ar-top b button{font-size:12px!important;min-height:26px!important;padding:0 10px!important;margin-left:6px;vertical-align:middle}
.ar select{font:inherit;border-radius:14px;padding:3px 8px;background:rgba(0,0,0,.3);color:inherit;border:1px solid rgba(217,178,95,.5)}`;
  if(!document.getElementById('arcss')){const st=document.createElement('style');st.id='arcss';st.textContent=css;document.head.appendChild(st)}

  /* ---- 観客（CPU）の賭け：試合ごとに決まる ---- */
  function crowd(M){const r=rngOf(mix(M.seed,999)),n=M.players.length;return M.players.map((p,i)=>Math.round((300+r()*1500)*(p.cpu?.8:1)/n*4/10)*10+50)}
  function odds(M,pool){const t=pool.t,T=pool.T;return t.map(v=>v>0?Math.max(1,Math.floor(T*(1-TAKE)/v*10)/10):99.9)}

  function mount(el,gid,{onMsg,pass:pw0}={}){
    const def=GAMES[gid];if(!def){el.textContent='ゲームが見つかりません';return}
    let room=null,status='off',pass=pw0!=null?pw0:(ls.get('arena-pass')||''),myId='local',peers={},H=null,hostV=0,me={want:-1,ready:false,pend:null,bets:null};
    let betAmt=Math.max(10,+ls.get('arena-bet')||100),hostTimers={},betSeenAt=0,overSeenAt=0,lastLogLen=-1,view=null,state=null,stateKey='';
    const isHost=()=>!room||room.isHub;
    el.innerHTML=`<div class="ar">
      <div class="ar-top"><b>${def.icon} ${esc(def.name)} <button type="button" class="ghost" data-k="howbtn" aria-expanded="false">❓ 遊び方</button></b><span class="ar-net" data-k="net"></span></div>
      <div class="ar-how ar-hide" data-k="how">
        <h4>${def.icon} ${esc(def.name)}の遊び方</h4>
        <ol>${(def.howto||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
        <details><summary>ルールをくわしく</summary>${def.rules||''}</details>
        <h4>始め方と賭け方（全ゲーム共通）</h4>
        <ol><li>空いている席の「座る」→「準備OK」。席の全員が準備OKになると始まります（${def.min}〜${def.max}人）</li><li>人数が足りなければ、空席に「CPUを入れる」（席の人ならだれでも）。入れなくても、全員が準備OKになると足りない分は自動でCPUが入ります</li><li>賭け金（1人あたり）は、席にいる人ならだれでも好きな金額に変えられます。変えると全員の準備OKはやり直し</li><li>全員の賭け金の合計を、結果に応じて分けます。観戦している人は、始まる前の15秒間に勝つと思う人に賭けられます</li><li>自分の番で45秒なにもしないと、CPUが代わりに打ちます</li></ol>
        <div style="text-align:center"><button type="button" data-k="howclose">閉じる</button></div>
      </div>
      <div class="ar-seats" data-k="seats"></div>
      <div class="ar-line" data-k="host"></div>
      <div class="ar-status" data-k="status"></div>
      <div class="ar-bets ar-hide" data-k="bets"></div>
      <div class="ar-view" data-k="view"></div>
      <div class="ar-res ar-hide" data-k="res"></div></div>`;
    const q=k=>el.querySelector(`[data-k="${k}"]`);
    const setHtml=(n,h)=>{if(n._h!==h){n._h=h;n.innerHTML=h}};
    // 遊び方：初めてのゲームでは最初から開いておく
    const howOpen=on=>{q('how').classList.toggle('ar-hide',!on);q('howbtn').setAttribute('aria-expanded',on);q('howbtn').textContent=on?'❓ 遊び方を閉じる':'❓ 遊び方'};
    q('howbtn').onclick=()=>howOpen(q('how').classList.contains('ar-hide'));q('howclose').onclick=()=>howOpen(false);
    {const seen=ls.get('arena-howto')||{};if(!seen[gid]){howOpen(true);seen[gid]=1;ls.set('arena-howto',seen)}}
    const say=(t,s='',c='')=>onMsg&&onMsg(t,s,c);

    /* ---- 通信 ---- */
    function publish(){
      const s={nm:myName(),want:me.want,ready:me.ready,pend:me.pend,bets:me.bets,sr:me.sr,cr:me.cr};
      if(isHost()&&H)s.H=H;
      if(room)room.set(s);
      render();
    }
    async function connect(pw){
      if(room){room.leave();room=null;peers={}}
      pass=String(pw||'').slice(0,32);ls.set('arena-pass',pass);status='wait';render();
      if(typeof HubRoom==='undefined'||!(await HubRoom.ready())){status='off';hostInit();render();return}
      try{room=await HubRoom.make(await HubRoom.hash(pass,'arena-'+gid),()=>{});myId=room.id;
        room.onPeers((all,mid)=>{myId=mid;const o={...all};delete o[mid];peers=o;absorbHost();hostTick();render()});
        status='on';absorbHost();hostInit();publish()}
      catch(e){status='off';room=null;myId='local';hostInit();render()}
    }
    // いちばん新しい親の状態を取りこむ
    function absorbHost(){for(const st of Object.values(peers)){const h=st&&st.H;if(h&&typeof h==='object'&&Array.isArray(h.seats)&&(h.v||0)>(H?H.v||0:-1))H=h}}
    function hostInit(){if(!H)H={v:1,seats:Array(def.max).fill(null),stake:def.stakes?def.stakes[1]:500,match:null,round:0}}
    const everyone=()=>{const a={[myId]:{nm:myName(),want:me.want,ready:me.ready,pend:me.pend,bets:me.bets,sr:me.sr,cr:me.cr}};for(const[k,v]of Object.entries(peers))if(v)a[k]=v;return a};
    const bump=()=>{H.v=(H.v||0)+1};

    /* ---- 親の仕事 ---- */
    function hostTick(){
      if(!isHost()||!H)return;let ch=false;const all=everyone(),M=H.match;
      // 席の希望（試合中は変えない）
      if(!M){
        for(const[pid,st]of Object.entries(all)){const w=+st.want;const cur=H.seats.findIndex(s=>s&&s.pid===pid);
          if(w>=0&&w<def.max&&cur!==w&&(!H.seats[w]||H.seats[w].cpu)){if(cur>=0)H.seats[cur]=null;H.seats[w]={pid,nm:String(st.nm||'名無し').slice(0,12)};ch=true}
          else if(w<0&&cur>=0){H.seats[cur]=null;ch=true}
          else if(cur>=0&&H.seats[cur].nm!==String(st.nm||'').slice(0,12)){H.seats[cur].nm=String(st.nm||'名無し').slice(0,12);ch=true}}
        H.seats.forEach((s,i)=>{if(s&&!s.cpu&&!all[s.pid]){H.seats[i]=null;ch=true}});
        // 参加費の変更（席の人ならだれでも。変えたら全員の「準備OK」はやり直し）
        for(const[pid,st]of Object.entries(all)){const r=st.sr;if(!r||typeof r!=='object')continue;const v=Math.floor(+r.v),seated=H.seats.some(x=>x&&x.pid===pid);
          if(seated&&v>=10&&v<=1e7&&(r.t||0)>(H.srT||0)&&v!==H.stake){H.stake=v;H.srT=r.t;H.round=(H.round||0)+1;H.stakeBy=String(st.nm||'').slice(0,12);ch=true}else if((r.t||0)>(H.srT||0))H.srT=r.t}
        // CPU の出し入れ（席の人ならだれでも。部屋の親がいなくても始められるように）
        for(const[pid,st]of Object.entries(all)){const r=st.cr;if(!r||typeof r!=='object'||(r.t||0)<=(H.crT||0))continue;H.crT=r.t;const i=+r.i;
          if(H.seats.some(x=>x&&x.pid===pid)&&i>=0&&i<def.max){if(H.seats[i]&&H.seats[i].cpu)H.seats[i]=null;else if(!H.seats[i])H.seats[i]={cpu:true,nm:CPU_NAMES[i%CPU_NAMES.length]};ch=true}}
        // 開始：席の人が全員「準備OK」。人数が足りなければ空席に CPU を自動で入れる
        const humans=H.seats.filter(s=>s&&!s.cpu);let n=H.seats.filter(Boolean).length;
        const allReady=humans.length&&humans.every(s=>all[s.pid]&&all[s.pid].ready===H.round);
        if(allReady&&n<def.min){for(let i=0;i<def.max&&n<def.min;i++)if(!H.seats[i]){H.seats[i]={cpu:true,nm:CPU_NAMES[i%CPU_NAMES.length]};n++}ch=true}
        if(allReady&&n>=def.min){
          const seats=H.seats.map((s,i)=>s?{...s,i}:null).filter(Boolean);
          H.match={id:Math.random().toString(36).slice(2,10),seed:Math.floor(Math.random()*2**31),players:seats.map(s=>({nm:s.nm,pid:s.cpu?null:s.pid,cpu:!!s.cpu})),stake:H.stake,phase:'bet',log:[],t0:Date.now(),pool:null,result:null,round:H.round};
          // 観戦している人がいなければ、賭けの受付を待たずにすぐ始める
          const watchers=Object.entries(all).filter(([pid])=>!H.seats.some(x=>x&&x.pid===pid)).length;H.match.betSec=watchers?BET_SEC:2;
          hostTimers.bet=Date.now();ch=true;
        }
      }else{
        if(M.phase==='bet'&&Date.now()-(hostTimers.bet||0)>(M.betSec||BET_SEC)*1000){
          const t=crowd(M);for(const st of Object.values(all)){const b=st.bets;if(b&&b.mid===M.id&&b.b)for(const[k,v]of Object.entries(b.b)){const i=+k;if(i>=0&&i<t.length)t[i]+=Math.max(0,Math.min(1e9,Math.floor(+v||0)))}}
          M.pool={t,T:t.reduce((a,b)=>a+b,0)};M.phase='play';hostTimers.turn=Date.now();ch=true;
        }
        if(M.phase==='play'){
          const st=replay(def,M);let turn=def.turn(st);
          // 人の手（pend）を受け取る
          if(turn>=0){const P=M.players[turn];
            if(P&&!P.cpu){const src=all[P.pid];const pd=src&&src.pend;
              if(pd&&pd.mid===M.id&&pd.k===M.log.length&&def.check(st,turn,pd.m)){M.log.push({s:turn,m:pd.m});ch=true;hostTimers.turn=Date.now()}
              else if(Date.now()-hostTimers.turn>TURN_SEC*1000){M.log.push({s:turn,m:def.cpu(st,turn,rngOf(mix(M.seed,M.log.length+5000)))});M.timeouts=(M.timeouts||0)+1;ch=true;hostTimers.turn=Date.now()}}
            else if(!hostTimers.cpuAt){hostTimers.cpuAt=Date.now()+(FAST?30:def.cpuDelay||800)}
            else if(Date.now()>=hostTimers.cpuAt){hostTimers.cpuAt=0;M.log.push({s:turn,m:def.cpu(st,turn,rngOf(mix(M.seed,M.log.length+5000)))});ch=true;hostTimers.turn=Date.now()}}
          else if(turn===-2){// 早い者勝ち（かるた）：だれでも取れる
            if(hostTimers.simK!==M.log.length){hostTimers.simK=M.log.length;hostTimers.simAt=Date.now();hostTimers.plan=def.simCpu?def.simCpu(st,rngOf(mix(M.seed,M.log.length+7000)),M.players):null}
            let done=false;
            for(let i=0;i<M.players.length&&!done;i++){const P=M.players[i];if(P.cpu)continue;const pd=all[P.pid]&&all[P.pid].pend;
              if(pd&&pd.mid===M.id&&pd.k===M.log.length&&def.check(st,i,pd.m)){M.log.push({s:i,m:pd.m});done=true}}
            const pl=hostTimers.plan;
            if(!done&&pl&&Date.now()-hostTimers.simAt>=pl.ms&&def.check(st,pl.s,pl.m)){M.log.push({s:pl.s,m:pl.m});done=true}
            if(!done&&Date.now()-hostTimers.simAt>(def.simTimeout||20000)){M.log.push({s:-1,m:{t:'skip'}});done=true}
            if(done)ch=true}
          if(ch){const s2=replay(def,M);turn=def.turn(s2)}
          if(turn===-1){M.result=def.result(replay(def,M));M.phase='over';hostTimers.over=Date.now();ch=true}
        }
        if(M.phase==='over'&&Date.now()-hostTimers.over>OVER_SEC*1000){H.match=null;H.round=(H.round||0)+1;ch=true}
      }
      if(ch){bump();publish()}
    }

    /* ---- 自分の精算 ---- */
    function settle(){
      const M=H&&H.match;
      // 席にいて試合が始まったら参加費
      if(M&&M.phase!=='lobby'){const mi=M.players.findIndex(p=>p.pid===myId);
        if(mi>=0&&!paid[M.id+':s']){paid[M.id+':s']={amt:M.stake,at:Date.now()};Casino.add(-M.stake);savePaid();say(`参加費 ${fmt(M.stake)} を払いました`,'勝てば取り分がもらえます')}}
      if(M&&M.phase==='over'&&M.result){
        const r=M.result,pot=M.stake*M.players.length;
        const mi=M.players.findIndex(p=>p.pid===myId);
        if(mi>=0&&paid[M.id+':s']&&!paid[M.id+':r']){const got=Math.floor(pot*(r.share[mi]||0));paid[M.id+':r']=1;savePaid();if(got>0)Casino.add(got);
          const net=got-M.stake;say(net>0?`${def.name}で勝ち！ +${fmt(got)}`:got>0?`取り分 ${fmt(got)}`:`${def.name}で負け…`,r.text||'',net>0?'win':net<0?'lose':'');
          if(net>0&&typeof Fx!=='undefined')Fx.win({net,stake:M.stake,label:def.name})}
        if(me.bets&&me.bets.mid===M.id&&!paid[M.id+':b']&&M.pool){paid[M.id+':b']=1;const o=odds(M,M.pool),w=r.winner;let got=0;for(const[k,v]of Object.entries(me.bets.b))if(+k===w)got+=Math.floor(v*o[w]);savePaid();if(got>0){Casino.add(got);say(`賭けが当たり！ +${fmt(got)}`,`${M.players[w].nm} の勝ち（${o[w].toFixed(1)}倍）`,'win')}}
      }
      // 試合が消えた（親が落ちた等）のに精算していない参加費は返す
      for(const[k,v]of Object.entries(paid)){if(!v||typeof v!=='object')continue;const bt=k.endsWith(':bt');if(!bt&&!k.endsWith(':s'))continue;const id=k.slice(0,bt?-3:-2),done=id+(bt?':b':':r'),x=k+'x';if(paid[done]||paid[x])continue;
        if((!M||M.id!==id)&&Date.now()-v.at>20000&&H){paid[x]=1;Casino.add(v.amt);savePaid();say(bt?'試合が中断されたので賭け金を返しました':'試合が中断されたので参加費を返しました','')}}
    }

    /* ---- 操作 ---- */
    function act(m){
      const M=H&&H.match;if(!M||M.phase!=='play')return;const mi=M.players.findIndex(p=>p.pid===myId);if(mi<0)return;
      const st=replay(def,M),tn=def.turn(st);if((tn!==mi&&tn!==-2)||!def.check(st,mi,m))return;
      if(isHost()){M.log.push({s:mi,m});hostTimers.turn=Date.now();bump();hostTick();publish()}
      else{me.pend={mid:M.id,k:M.log.length,m};publish()}
    }
    el.addEventListener('click',e=>{
      const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,v=b.dataset.v;
      if(a==='sit'){if(Casino.chips()<H.stake){say('チップが足りません',`参加費は ${fmt(H.stake)} です`,'lose');return}me.want=+v;me.ready=false;publish();if(!room)hostSelf()}
      if(a==='stand'){me.want=-1;me.ready=false;publish();if(!room)hostSelf()}
      if(a==='ready'){const on=me.ready!==H.round;if(on&&Casino.chips()<H.stake){say('チップが足りません',`参加費は ${fmt(H.stake)} です`,'lose');return}me.ready=on?H.round:false;publish();hostTick()}
      if(a==='cpu'&&!H.match){const i=+v;if(isHost()){H.seats[i]=H.seats[i]?null:{cpu:true,nm:CPU_NAMES[i%CPU_NAMES.length]};bump();publish()}else if(H.seats.some(x=>x&&x.pid===myId)){me.cr={i,t:Date.now()};publish()}else say('席に座るとCPUを出し入れできます','','lose')}
      if(a==='pass'){const p=prompt('合言葉（空欄で「みんなの遊技場」）',pass);if(p!==null)connect(p.trim())}
      if(a==='bet'){const M=H.match;if(!M||M.phase!=='bet')return;const amt=Math.min(betAmt,Casino.chips());if(amt<=0){say('チップが足りません','','lose');return}
        if(M.players[+v].pid===myId){say('自分には賭けられません','','lose');return}
        if(!me.bets||me.bets.mid!==M.id)me.bets={mid:M.id,b:{}};Casino.add(-amt);const bk=M.id+':bt';paid[bk]={amt:((paid[bk]&&paid[bk].amt)||0)+amt,at:Date.now()};savePaid();me.bets.b[v]=(me.bets.b[v]||0)+amt;say(`${M.players[+v].nm} に ${fmt(me.bets.b[v])} 賭けています`,'');publish()}
      if(a==='amt'){betAmt=+v;ls.set('arena-bet',betAmt);render()}
    });
    q('host').addEventListener('change',e=>{if(e.target.dataset.k==='stake'&&!H.match){const v=Math.floor(+e.target.value);if(!(v>=10)){say('参加費は10以上にしてください','','lose');render();return}me.sr={v,t:Date.now()};publish();hostTick()}});
    function hostSelf(){hostTick();render()}
    el.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')e.stopPropagation()});

    /* ---- 描画 ---- */
    function render(){
      if(!el.isConnected)return;if(!H)hostInit();
      const M=H.match,all=everyone();
      setHtml(q('net'),(status==='on'?`🔗 ${pass?'合言葉の部屋':'みんなの遊技場'}（ほかに${Object.keys(peers).length}人）`:status==='wait'?'接続中…':'オフライン（CPUと対戦）')+` <button type="button" class="ghost" data-a="pass">${status==='on'?'合言葉':'つなぐ'}</button>`);
      const mySeat=H.seats.findIndex(s=>s&&s.pid===myId),inMatch=M?M.players.findIndex(p=>p.pid===myId):-1;
      let turn=-1;if(M&&M.phase!=='bet'){const k=M.id+':'+M.log.length;if(k!==stateKey){state=replay(def,M);stateKey=k}turn=def.turn(state)}
      // 席
      const seatsShow=M?M.players.map((p,i)=>({...p,i})):H.seats.map((s,i)=>s?{...s,i}:{empty:true,i});
      const seatsHtml=seatsShow.map(s=>{
        if(s.empty)return `<div class="ar-seat"><b style="opacity:.5">空席 ${s.i+1}</b><div class="row">${mySeat<0?`<button type="button" data-a="sit" data-v="${s.i}">座る</button>`:''}${isHost()||mySeat>=0?`<button type="button" class="ghost" data-a="cpu" data-v="${s.i}">CPUを入れる</button>`:''}</div></div>`;
        const mine=s.pid===myId,rd=!M&&!s.cpu&&all[s.pid]&&all[s.pid].ready===H.round;
        const info=M&&state&&def.seatInfo?def.seatInfo(state,s.i):'';
        return `<div class="ar-seat${mine?' me':''}${M&&turn===s.i?' turn':''}"><b>${s.cpu?'🤖 ':'👤 '}${esc(s.nm)}${mine?'（あなた）':''}</b><small>${M?esc(info):s.cpu?'CPU':rd?'✅ 準備OK':'準備中'}</small>
          <div class="row">${!M&&mine?`<button type="button" class="${me.ready===H.round?'':'main'}" data-a="ready">${me.ready===H.round?'準備を取り消す':'準備OK'}</button><button type="button" class="ghost" data-a="stand">立つ</button>`:''}${!M&&s.cpu&&(isHost()||mySeat>=0)?`<button type="button" class="ghost" data-a="cpu" data-v="${s.i}">CPUを外す</button>`:''}</div></div>`}).join('');
      setHtml(q('seats'),seatsHtml);
      // 親の設定
      const hk=JSON.stringify([!!M,H.stake,mySeat,isHost(),H.stakeBy]);
      if(q('host').dataset.sig!==hk&&document.activeElement?.dataset?.k!=='stake'){q('host').dataset.sig=hk;
        q('host').innerHTML=!M?`<span>賭け金（1人あたり）</span>${mySeat>=0?`<input type="number" min="10" step="10" inputmode="numeric" data-k="stake" value="${H.stake}" style="width:7em;font:inherit;text-align:center;border-radius:14px;border:1px solid rgba(217,178,95,.6);background:rgba(0,0,0,.3);color:inherit;min-height:30px">`:`<b>${fmt(H.stake)}</b>`}<span style="font-size:12px;opacity:.75">${def.min}〜${def.max}人 ・ 席の人ならだれでも金額を変えられます（変えると全員の準備OKはやり直し）${H.stakeBy?` ・ 最後に決めた人：${esc(H.stakeBy)}`:''}${isHost()?' ・ あなたが部屋の親（CPUの出し入れ）':''}</span>`:''}
      // 状態
      let st='',sub='';
      if(!M){const n=H.seats.filter(Boolean).length;st=mySeat>=0?(me.ready===H.round?'ほかの人の準備を待っています':'「準備OK」を押すと始まります'):'空いている席に座ると参加できます';sub=`${n}/${def.max}人（${def.min}人から）・ 席の全員が準備OKで開始（足りない分はCPUが入ります）・ 勝ったら賭け金の合計から取り分`}
      else if(M.phase==='bet'){if(!betSeenAt)betSeenAt=Date.now();const left=Math.max(0,(M.betSec||BET_SEC)-Math.floor((Date.now()-betSeenAt)/1000));st=`まもなく開始（あと${left}秒）`;sub='観戦の人は、勝つと思うプレイヤーに賭けられます'}
      else if(M.phase==='play'){betSeenAt=0;const P=M.players[turn];st=turn===-2?'早い者勝ち！':turn===inMatch?'あなたの番です':P?`${P.nm} の番`:'';sub=def.statusText?def.statusText(state,turn,inMatch):''}
      else{st='試合終了';sub=M.result&&M.result.text||''}
      setHtml(q('status'),`${esc(st)}<small>${esc(sub)}</small>`);
      // 観戦の賭け
      const bets=q('bets');const showB=M&&(M.phase==='bet'||(M.pool&&me.bets&&me.bets.mid===M.id));bets.classList.toggle('ar-hide',!showB);
      if(showB){const pool=M.pool||(()=>{const t=crowd(M);for(const s2 of Object.values(all)){const b=s2.bets;if(b&&b.mid===M.id&&b.b)for(const[k,v]of Object.entries(b.b))t[+k]+=+v||0}return{t,T:t.reduce((a,b)=>a+b,0)}})(),o=odds(M,pool);
        const mb=me.bets&&me.bets.mid===M.id?me.bets.b:{};
        setHtml(bets,M.phase==='bet'?`<span style="width:100%;text-align:center;font-size:12px">勝者に賭ける（${[50,100,500,1000].map(v=>`<button type="button" class="${v===betAmt?'main':'ghost'}" data-a="amt" data-v="${v}">${fmt(v)}</button>`).join(' ')}）</span>`+M.players.map((p,i)=>`<button type="button" data-a="bet" data-v="${i}"${p.pid===myId?' disabled':''}>${esc(p.nm)} <span class="o">${o[i].toFixed(1)}倍</span>${mb[i]?` ・ ${fmt(mb[i])}`:''}</button>`).join('')
          :`あなたの賭け：${Object.entries(mb).map(([k,v])=>`${esc(M.players[+k].nm)} ${fmt(v)}（${o[+k].toFixed(1)}倍）`).join(' ・ ')}`)}
      // 盤面
      const vEl=q('view');
      if(M&&M.phase!=='bet'&&state){if(!view||view.mid!==M.id){vEl.innerHTML='';view=def.view(vEl);view.mid=M.id}
        view.render(state,{me:inMatch,turn,players:M.players,canAct:M.phase==='play'&&(turn===inMatch||turn===-2)&&inMatch>=0&&!(me.pend&&me.pend.mid===M.id&&me.pend.k===M.log.length),act,phase:M.phase})}
      else if(!M&&view){view=null;vEl.innerHTML=def.lobbyHtml?def.lobbyHtml():''}
      else if(!M&&!vEl.innerHTML&&def.lobbyHtml)vEl.innerHTML=def.lobbyHtml();
      // 結果
      const res=q('res');res.classList.toggle('ar-hide',!(M&&M.phase==='over'));
      if(M&&M.phase==='over'&&M.result){const pot=M.stake*M.players.length;res.dataset.h=res.dataset.h;setHtml(res,`<b>🏆 ${esc(M.players[M.result.winner].nm)} の勝ち</b><div>${M.players.map((p,i)=>{const g=Math.floor(pot*(M.result.share[i]||0));return `${esc(p.nm)} <span class="${g>=M.stake?'plus':'minus'}">${g>=M.stake?'+':'−'}${fmt(Math.abs(g-M.stake))}</span>`}).join(' ・ ')}</div><small>次の試合の準備に戻ります</small>`)}
      // 自分の pend を片づける
      if(me.pend&&(!M||M.id!==me.pend.mid||M.log.length>me.pend.k)){me.pend=null;publish()}
      settle();
    }
    const iv=setInterval(()=>{if(!el.isConnected){clearInterval(iv);if(room)room.leave();if(isHost()&&H&&H.match){}return}hostTick();render()},400);
    hostInit();render();
    if(ls.get('arena-offline'))hostSelf();else connect(pass);
    return{get host(){return isHost()},get H(){return H},get me(){return myId},act,leave(){clearInterval(iv);if(room)room.leave()}};
  }
  return{register,mount,GAMES,rngOf,replay};
})();
