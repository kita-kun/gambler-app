/* 部屋（合言葉で対戦）・CPU補充・ラウンド進行の共通部品。casino.js と PeerJS のあとに読み込む */
const Table=(()=>{
  const {esc,fmt,ls}=Casino;
  const $=id=>document.getElementById(id);
  const SEATS=4,CPU_NAMES=['CPU ハル','CPU ナツ','CPU アキ'];
  let cfg=null,mode='lobby',R=null,peers=[],myPid='me',joined=null,connState='',local=null,lastSeen=null,hosting=false,roomKey='';
  let myName=ls.get('bj-name')||'',mine={},spec=false,focus=null;
  let cpuOn=ls.get('tb-cpu');if(typeof cpuOn!=='boolean')cpuOn=true;
  const subs=[];
  const emit=()=>{paintBar();subs.forEach(f=>{try{f()}catch(e){console.error(e)}})};
  const rid=()=>Math.random().toString(36).slice(2,8);

  /* ---- PeerJS：合言葉から決まるIDを最初に取った人が中継役 ---- */
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function makePeerRoom(key){
    const HUB='gm-hub-'+key;
    let peer=null,me=null,isHub=false,hubConn=null,states={},myState={},handlers=[],closed=false,fireT=0,hubSeen=Date.now();
    const conns=new Map(),seenAt={};
    const all=()=>{const a={...states};if(me)a[me]=myState;return a};
    const fire=()=>{if(fireT)return;fireT=setTimeout(()=>{fireT=0;const ps=Object.entries(all()).map(([id,st])=>({peer:id,sameTab:id===me,presence:st&&typeof st==='object'?st:{}}));handlers.forEach(h=>h(ps))},0)};
    const broadcast=()=>{const msg={t:'peers',s:all()};for(const c of conns.values())if(c.open)try{c.send(msg)}catch(e){}};
    const setConn=s=>{connState=s;emit()};
    function becomeHub(){return new Promise((res,rej)=>{
      const p=new Peer(HUB);let ok=false;
      p.on('open',id=>{ok=true;peer=p;me=id;isHub=true;hubConn=null;states={};conns.clear();res()});
      p.on('error',e=>{if(!ok){p.destroy();rej(e)}});
      p.on('disconnected',()=>{if(!closed&&peer===p)setTimeout(()=>{try{p.reconnect()}catch(e){}},1000)});
      p.on('connection',c=>{
        c.on('open',()=>{conns.set(c.peer,c);seenAt[c.peer]=Date.now();try{c.send({t:'peers',s:all()})}catch(e){}});
        c.on('data',d=>{if(d&&d.t==='p'&&d.s&&typeof d.s==='object'&&JSON.stringify(d.s).length<16000){states[c.peer]=d.s;seenAt[c.peer]=Date.now();broadcast();fire()}});
        const gone=()=>{if(!conns.has(c.peer)&&!states[c.peer])return;conns.delete(c.peer);delete states[c.peer];broadcast();fire()};
        c.on('close',gone);c.on('error',gone);
      });
    })}
    function becomeClient(){return new Promise((res,rej)=>{
      const p=new Peer();let ok=false,to=null;
      const fail=e=>{if(ok)return;clearTimeout(to);p.destroy();rej(e)};
      p.on('error',e=>{if(!ok)fail(e)});
      p.on('open',id=>{
        to=setTimeout(()=>fail(new Error('timeout')),9000);
        const c=p.connect(HUB,{reliable:true});
        c.on('open',()=>{ok=true;clearTimeout(to);peer=p;me=id;isHub=false;hubConn=c;states={};hubSeen=Date.now();c.send({t:'p',s:myState});res()});
        c.on('data',d=>{if(d&&d.t==='peers'&&d.s&&typeof d.s==='object'){hubSeen=Date.now();const s={...d.s};delete s[me];states=s;fire()}});
        const lost=()=>{if(peer===p&&!closed){peer=null;hubConn=null;try{p.destroy()}catch(e){}reconnect()}};
        c.on('close',lost);c.on('error',lost);
      });
    })}
    async function connect(tries){
      for(let i=0;!closed&&(tries==null||i<tries);i++){
        try{await becomeHub();return true}catch(e){if(e&&e.type&&!['unavailable-id','server-error','socket-error','network'].includes(e.type))throw e}
        if(closed)return false;
        try{await becomeClient();return true}catch(e){}
        await sleep(1200+Math.random()*1500);
      }
      return false;
    }
    async function reconnect(){
      states={};fire();setConn('ホストとの接続が切れました。つなぎ直しています…');
      if(await connect(null)){setConn('');if(hubConn)hubConn.send({t:'p',s:myState});fire()}
    }
    const beat=setInterval(()=>{
      if(closed){clearInterval(beat);return}
      const now=Date.now();
      if(isHub){broadcast();for(const id of Object.keys(states))if(now-(seenAt[id]||now)>12000){conns.get(id)?.close();conns.delete(id);delete states[id];broadcast();fire()}}
      else if(hubConn&&hubConn.open){try{hubConn.send({t:'p',s:myState})}catch(e){}if(now-hubSeen>12000){const p=peer;peer=null;hubConn=null;try{p&&p.destroy()}catch(e){}reconnect()}}
    },3000);
    addEventListener('pagehide',()=>{try{peer&&peer.destroy()}catch(e){}});
    const api={
      presence(patch){for(const k in patch){if(patch[k]===null)delete myState[k];else myState[k]=patch[k]}
        if(isHub)broadcast();else if(hubConn&&hubConn.open)try{hubConn.send({t:'p',s:myState})}catch(e){}
        fire()},
      onPeers(h){handlers.push(h);fire()},
      leave(){closed=true;try{peer&&peer.destroy()}catch(e){}}
    };
    return connect(5).then(ok=>{if(!ok)throw new Error('fail');return api});
  }

  /* ---- 参加者・ホスト ---- */
  function humans(){
    if(mode!=='multi')return mode==='solo'?[{pid:myPid,name:myName,chips:Casino.chips(),me:true,p:mine}]:[];
    return peers.filter(p=>p.presence.tb===1&&!p.presence.spec&&typeof p.presence.joined==='number')
      .sort((a,b)=>a.presence.joined-b.presence.joined||(a.peer<b.peer?-1:1))
      .map(p=>({pid:p.peer,name:String(p.presence.name||'ゲスト').slice(0,12),chips:Math.max(0,+p.presence.chips||0),me:p.sameTab,p:p.sameTab?mine:p.presence}));
  }
  const spectators=()=>mode!=='multi'?[]:peers.filter(p=>p.presence.tb===1&&p.presence.spec===1).map(p=>({pid:p.peer,name:String(p.presence.name||'ゲスト').slice(0,12),me:p.sameTab}));
  const hostPid=()=>mode==='solo'?myPid:(humans()[0]?.pid||null);
  const isHost=()=>mode==='solo'||(mode==='multi'&&!spec&&hostPid()===myPid&&!!joined);
  function state(){
    if(mode==='lobby')return null;
    if(isHost())return local;
    const h=peers.find(p=>p.peer===hostPid());const g=h?.presence?.game;
    return g&&typeof g==='object'&&cfg.valid(g)?g:null;
  }
  function publish(s){local=s;if(mode==='multi'&&R)R.presence({game:s});emit()}
  function pushMe(){if(mode==='multi'&&R)R.presence({...mine,tb:1,spec:spec?1:null,name:myName,joined,chips:Casino.chips()})}
  function setMine(patch){Object.assign(mine,patch);pushMe();emit()}
  function onPeers(ps){
    peers=ps;const m=ps.find(p=>p.sameTab);if(m)myPid=m.peer;
    if(isHost()){if(!hosting){hosting=true;local=cfg.initState(lastSeen);ensureCpus(local);publish(local);return}
      if(local&&(local.phase!=='result')&&ensureCpus(local)){publish(local);return}}
    else{hosting=false;local=null;const s=state();if(s)lastSeen=s}
    emit();
  }

  /* ---- CPU（4席に満たないぶんを補充） ---- */
  function ensureCpus(s){
    if(!s)return false;
    s.cpus=s.cpus&&typeof s.cpus==='object'?s.cpus:{};
    const want=cpuOn?Math.max(0,SEATS-humans().length):0;
    let changed=s.cpuOn!==cpuOn;s.cpuOn=cpuOn;
    for(let i=0;i<CPU_NAMES.length;i++){const k='cpu'+(i+1);
      if(i<want&&!s.cpus[k]){s.cpus[k]={n:CPU_NAMES[i],chips:1000};changed=true}
      if(i>=want&&s.cpus[k]){delete s.cpus[k];changed=true}}
    return changed;
  }
  const cpus=s=>Object.entries((s||state())?.cpus||{}).map(([k,v])=>({pid:k,name:String(v.n||'CPU').slice(0,12),chips:+v.chips||0,cpu:true,v}));
  function toggleCpu(){if(!isHost())return;cpuOn=!cpuOn;ls.set('tb-cpu',cpuOn);if(local&&ensureCpus(local))publish(local);else emit()}

  /* ---- 画面：入室・部屋バー ---- */
  function paintBar(){
    const bar=$('tbBar');if(!bar)return;
    if(mode==='lobby'){bar.innerHTML='';return}
    const hs=humans(),cs=cpus(),hp=hostPid(),s=state(),sp=spectators();
    document.body.classList.toggle('spectating',mode==='multi'&&spec);
    if(focus&&!hs.some(h=>h.pid===focus&&!h.me)&&!cs.some(c=>c.pid===focus))focus=null;
    if(!focus&&spec&&mode==='multi'&&hs.length)focus=hs[0].pid;
    const label=mode==='solo'?'ひとりで遊んでいます':connState||(spec?'観戦中':isHost()?'あなたがホスト':'部屋で対戦中');
    const fp=pid=>pid===focus?' focus':'';
    bar.innerHTML=`<span>${esc(label)}</span>`+hs.map(h=>`<button type="button" class="pill${h.me?' me':''}${fp(h.pid)}" data-pid="${h.me?'':esc(h.pid)}" title="${h.me?'':'この人を観戦'}">${esc(h.me?'あなた':h.name)} ${fmt(h.me?Casino.chips():h.chips)}${mode==='multi'&&h.pid===hp?'<em>ホスト</em>':''}</button>`).join('')
      +cs.map(c=>`<button type="button" class="pill cpu${fp(c.pid)}" data-pid="${esc(c.pid)}" title="この人を観戦">${esc(c.name)} ${fmt(c.chips)}</button>`).join('')
      +sp.map(x=>`<span class="pill spec${x.me?' me':''}">${esc(x.me?'あなた':x.name)}<em>観戦</em></span>`).join('')
      +(isHost()?`<button class="btn mini" id="tbCpu">CPU：${cpuOn?'あり':'なし'}</button>`:`<span>CPU：${s&&s.cpuOn?'あり':'なし'}</span>`)
      +`<button class="btn mini" id="tbLeave">${mode==='solo'?'みんなで遊ぶ':'退出'}</button>`;
    $('tbCpu')&&($('tbCpu').onclick=toggleCpu);
    $('tbLeave').onclick=leave;
    paintFocus();
  }
  /* 観戦：名前をタップした人をフォロー */
  function setFocus(pid){focus=pid&&pid!==myPid&&pid!==focus?pid:null;emit()}
  function paintFocus(){
    let fb=$('tbFocus');
    if(!fb){fb=document.createElement('div');fb.id='tbFocus';fb.className='focusbar hidden';$('tbBar').after(fb)}
    const t=focus&&mode!=='lobby'?[...humans(),...cpus()].find(x=>x.pid===focus):null;
    fb.classList.toggle('hidden',!t);
    if(!t){fb.innerHTML='';return}
    const extra=cfg.focusExtra?cfg.focusExtra(focus):'';
    fb.innerHTML=`<span class="eye"></span><b>${esc(t.name)}</b><span>さんを観戦中</span><span>チップ ${fmt(t.chips)}</span>${extra?`<span>${esc(extra)}</span>`:''}`+(spec?'<span class="hint">ほかの人の名前をタップで切り替え</span>':'<button type="button" class="btn mini" id="tbUnfocus">観戦をやめる</button>');
    $('tbUnfocus')&&($('tbUnfocus').onclick=()=>setFocus(null));
  }
  document.addEventListener('click',e=>{const el=e.target.closest('#tbBar [data-pid],#tbSeats [data-pid]');if(!el||mode==='lobby')return;const pid=el.dataset.pid;if(pid)setFocus(pid)});
  function lobbyHTML(){return `<div class="overlay" id="tbLobby"><div class="panel">
    <h2>${esc(cfg.title)}</h2><p class="sub">ひとりでも、合言葉を決めてみんなでも遊べます。<br><a href="./" style="color:var(--brass)">← ゲーム一覧に戻る</a></p>
    <label class="field"><span>あなたの名前</span><input id="tbName" maxlength="12" autocomplete="nickname" placeholder="例：たろう"></label>
    <label class="check"><input type="checkbox" id="tbCpuIn"> 人数が4人に足りないときはCPUを入れる</label>
    <button class="btn wide" id="tbSolo">ひとりで遊ぶ</button>
    <div class="or">みんなで遊ぶ</div>
    <label class="field"><span>部屋の合言葉（同じ合言葉の人と同じテーブルになります）</span><input id="tbPass" type="password" maxlength="40" autocomplete="off" placeholder="4文字以上"></label>
    <label class="check"><input type="checkbox" id="tbSpecIn"> 観戦だけする（賭けずに見るだけ）</label>
    <button class="btn main wide" id="tbJoin">部屋に入る</button>
    <p class="err" id="tbErr"></p>
    <p class="note">部屋では参加者の名前をタップすると、その人の画面（賭けた場所や結果）を観戦できます。</p>
    <p class="note">一緒に遊ぶ人にこのページのURLを送り、同じ合言葉を入れてもらってください。登録は不要です。最初に入った人がホストになり、CPUの有無もホストの設定で決まります。チップは全ゲーム共通です。</p>
    <p class="note"><button class="btn mini" id="tbRules">ルールを見る</button></p></div></div>`}
  async function hashPass(p){
    try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cfg.game+':'+p));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,40)}
    catch(e){let h=5381;for(const ch of cfg.game+':'+p)h=((h*33)^ch.codePointAt(0))>>>0;return h.toString(16)}
  }
  function readLobby(){myName=$('tbName').value.trim();cpuOn=$('tbCpuIn').checked;ls.set('tb-cpu',cpuOn);if(myName)ls.set('bj-name',myName);spec=$('tbSpecIn').checked}
  function solo(){
    readLobby();if(!myName)myName='あなた';
    mode='solo';myPid='me';hosting=true;mine={};joined=1;spec=false;focus=null;
    local=cfg.initState(null);ensureCpus(local);
    $('tbLobby').classList.add('hidden');emit();
  }
  async function join(){
    readLobby();const pass=$('tbPass').value,err=$('tbErr');
    if(!myName){err.textContent='名前を入れてください';return}
    if(pass.length<4){err.textContent='合言葉は4文字以上にしてください';return}
    err.textContent='部屋に接続しています…';$('tbJoin').disabled=true;
    try{if(typeof Peer!=='function')throw 0;roomKey=await hashPass(pass);R=await makePeerRoom(roomKey)}
    catch(e){err.textContent='部屋に接続できませんでした。インターネット接続を確認して、もう一度お試しください。';$('tbJoin').disabled=false;R=null;return}
    mode='multi';hosting=false;local=null;lastSeen=null;peers=[];mine={};joined=null;myPid='?';focus=null;
    R.onPeers(onPeers);pushMe();
    setTimeout(()=>{if(mode!=='multi')return;const js=humans().filter(h=>!h.me).map(h=>+h.p.joined||0);joined=Math.max(Date.now(),...js.map(j=>j+1));pushMe();onPeers(peers)},1500);
    $('tbLobby').classList.add('hidden');$('tbJoin').disabled=false;err.textContent='';emit();
  }
  function leave(){
    if(R)try{R.leave()}catch(e){}
    R=null;mode='lobby';local=null;hosting=false;peers=[];connState='';focus=null;document.body.classList.remove('spectating');
    $('tbName').value=myName;$('tbCpuIn').checked=cpuOn;$('tbLobby').classList.remove('hidden');emit();
  }

  function init(c){
    cfg={valid:()=>true,initState:()=>({id:rid(),cpus:{}}),...c};
    document.body.insertAdjacentHTML('beforeend',lobbyHTML());
    $('tbName').value=myName;$('tbCpuIn').checked=cpuOn;
    $('tbSolo').onclick=solo;$('tbJoin').onclick=join;
    $('tbPass').addEventListener('keydown',e=>{if(e.key==='Enter')join()});
    $('tbRules').onclick=()=>$('rulesBtn')?.click();
    Casino.onChips(()=>{if(mode==='multi')pushMe();paintBar()});
  }

  /* ---- ラウンド制（バカラ・ルーレット・シックボー） ---- */
  function round(o){
    let animKey='',busy=false,firstReady=0,resultAt=0;
    const key=s=>s?s.id+':'+s.round:'';
    cfg.initState=prev=>({id:rid(),round:(prev?.round||0)+1,phase:'bet',outcome:null,seats:{},cpus:prev?.cpus||{},cpuOn});
    cfg.valid=g=>typeof g.id==='string'&&(g.phase==='bet'||g.phase==='result')&&g.seats&&typeof g.seats==='object';
    const okBets=b=>b&&typeof b==='object'&&Object.entries(b).every(([k,v])=>typeof k==='string'&&k.length<12&&Number.isFinite(v)&&v>0);
    const sum=b=>Object.values(b||{}).reduce((a,v)=>a+v,0);

    function start(){
      const s=state();if(!isHost()||!s||s.phase!=='bet'||busy)return;
      ensureCpus(s);
      const seats={};
      if(o.board.total()>0&&o.board.total()<=Casino.chips())seats[myPid]={n:myName,bets:{...o.board.bets}};
      if(mode==='multi')for(const h of humans()){if(h.me)continue;const b=h.p.bets;if(h.p.ready===key(s)&&okBets(b)&&sum(b)<=h.chips)seats[h.pid]={n:h.name,bets:b}}
      if(!Object.keys(seats).length){o.say('先にチップを置いてください','','lose');return}
      for(const c of cpus(s)){const b=o.cpuBets(c.chips);if(sum(b)>0)seats[c.pid]={n:c.name,bets:b,cpu:true}}
      const outcome=o.outcome();
      for(const[pid,st]of Object.entries(seats)){st.net=o.net(st.bets,outcome);if(st.cpu){const v=s.cpus[pid];v.chips+=st.net;if(v.chips<10)v.chips=1000}}
      firstReady=0;
      publish({...s,phase:'result',outcome,seats,at:Date.now()});
    }
    function nextBet(){const s=state();if(!isHost()||!s||s.phase!=='result')return;ensureCpus(s);publish({...s,phase:'bet',round:s.round+1,outcome:null,seats:{}})}
    function toggleReady(){
      const s=state();if(isHost()||!s||s.phase!=='bet'||busy)return;
      if(mine.ready===key(s))setMine({ready:''});
      else{if(o.board.total()<=0){o.say('先にチップを置いてください','','lose');return}setMine({ready:key(s),bets:{...o.board.bets}})}
    }
    // 自分の賭けは常にみんなに見せる（準備OK後に変えたら準備OKを取り消す）
    o.board.onChanged=()=>{const b={...o.board.bets};if(mine.ready)setMine({ready:'',bets:b});else if(mode==='multi')setMine({bets:b});else ui()};
    const COLORS=['#4fc1e8','#f28b30','#b07ce8','#3fbf7f','#e85d9b','#e0c040','#7fb2ff'];
    function colorMap(s){const m={};[...humans().map(h=>h.pid),...cpus(s).map(c=>c.pid)].forEach((id,i)=>m[id]=COLORS[i%COLORS.length]);return m}
    function paintOthers(s){
      document.querySelectorAll('.ob').forEach(e=>e.remove());
      if(!s||mode==='lobby'||o.showOthers===false)return;
      const cm=colorMap(s);let list=[];
      if(s.phase==='result')for(const[pid,st]of Object.entries(s.seats))if(pid!==myPid)list.push({pid,name:String(st.n||''),bets:st.bets});
      if(s.phase==='bet'&&mode==='multi')for(const h of humans())if(!h.me&&okBets(h.p.bets))list.push({pid:h.pid,name:h.name,bets:h.p.bets});
      if(focus)list=list.filter(e=>e.pid===focus);
      for(const e of list)for(const[id,v]of Object.entries(e.bets||{})){
        if(!/^[a-z0-9]{1,12}$/.test(id)||!(v>0))continue;
        const el=document.querySelector(`[data-bet="${id}"]`);if(!el)continue;
        let box=el.querySelector(':scope>.ob');if(!box){box=document.createElement('span');box.className='ob';el.appendChild(box)}
        const i=document.createElement('i');i.style.setProperty('--c',cm[e.pid]||'#888');i.textContent=([...e.name.replace(/^CPU\s*/,'')][0]||'?')+(v>=1000?(v/1000).toFixed(v%1000?1:0)+'k':v);i.title=`${e.name} ${fmt(v)}`;if(focus)i.className='f';box.appendChild(i);
      }
    }

    async function onState(){
      const s=state();
      if(s&&s.phase==='result'&&key(s)!==animKey){
        animKey=key(s);busy=true;o.board.lock(true);ui();
        try{await o.play(s.outcome)}catch(e){console.error(e)}
        const my=s.seats[myPid];let net=0;
        if(my){net=o.net(my.bets,s.outcome);Casino.add(net);o.board.commit();o.board.clear()}
        if(mine.ready)setMine({ready:''});
        o.result(s.outcome,my?net:null,s.seats);resultAt=Date.now();
        if(my&&net>0&&typeof Fx!=='undefined')Fx.win({net,stake:sum(my.bets),label:o.winLabel?o.winLabel(s.outcome,my.bets):''});
        busy=false;o.board.lock(false);
        if(isHost())setTimeout(nextBet,mode==='multi'?3500:200);
      }
      ui();
    }
    function seatsHTML(s){
      if(!s||mode==='lobby')return '';
      const meP=myPid;
      const cm=colorMap(s),dot=pid=>pid===meP?'':`<i class="dot" style="--c:${cm[pid]||'#888'}"></i>`;
      const fc=pid=>pid===focus?' focus':'',dp=pid=>pid===meP?'':` data-pid="${esc(pid)}"`;
      if(s.phase==='result'&&busy)return Object.entries(s.seats).map(([pid,st])=>`<div class="s${pid===meP?' me':''}${st.cpu?' cpu':''}${fc(pid)}"${dp(pid)}><b>${dot(pid)}${esc(pid===meP?'あなた':String(st.n||'').slice(0,12))}</b><span>賭け ${fmt(sum(st.bets))}</span><span>結果は…</span></div>`).join('');
      if(s.phase==='result')return Object.entries(s.seats).map(([pid,st])=>`<div class="s${pid===meP?' me':''}${st.cpu?' cpu':''}${fc(pid)}"${dp(pid)}><b>${dot(pid)}${esc(pid===meP?'あなた':String(st.n||'').slice(0,12))}</b><span>賭け ${fmt(sum(st.bets))}</span><span class="${st.net>0?'win':st.net<0?'lose':''}">${st.net>0?'+':st.net<0?'−':'±'}${fmt(Math.abs(+st.net||0))}</span></div>`).join('');
      const k=key(s);
      return humans().map(h=>{const r=mode==='solo'?'':h.pid===hostPid()?'ホスト':h.p.ready===k?'準備OK':'賭け中';
        return `<div class="s${h.me?' me':''}${fc(h.pid)}"${dp(h.pid)}><b>${dot(h.pid)}${esc(h.me?'あなた':h.name)}</b><span>賭け ${fmt(h.me?o.board.total():sum(h.p.bets))}</span><span class="${r==='準備OK'?'win':''}">${r}</span></div>`}).join('')
        +cpus(s).map(c=>`<div class="s cpu${fc(c.pid)}"${dp(c.pid)}><b>${dot(c.pid)}${esc(c.name)}</b><span>${fmt(c.chips)}</span><span>CPU</span></div>`).join('');
    }
    function ui(){
      const s=state();
      $('tbSeats')&&($('tbSeats').innerHTML=mode==='solo'&&!cpus(s).length?'':seatsHTML(s));
      paintOthers(s);
      const host=isHost(),bet=s&&s.phase==='bet'&&!busy;
      o.startBtn.classList.toggle('hidden',!host);o.readyBtn.classList.toggle('hidden',host||mode!=='multi');
      o.startBtn.disabled=!bet||(o.board.total()===0&&!(mode==='multi'&&humans().some(h=>!h.me&&h.p.ready===key(s))));
      o.readyBtn.disabled=!bet||o.board.total()===0;
      o.readyBtn.firstChild.textContent=mine.ready&&mine.ready===key(s)?'取り消す':'準備OK';
      o.ui&&o.ui({busy,phase:s?.phase});
      if(!busy&&s&&s.phase==='bet'&&mode==='multi'&&Date.now()-resultAt>7000){
        const n=humans().filter(h=>!h.me&&h.p.ready===key(s)).length;
        if(spec){}
        else if(host)o.status(`準備OK ${n}人`,'自分も賭けて「'+o.startLabel+'」で始めます（準備OKの人が揃ったら自動で始まります）');
        else if(mine.ready===key(s))o.status('準備OK！','ホストが始めるのを待っています');
        else o.status('チップを置いて「準備OK」を押してください','全員の準備ができたら始まります');
      }
      if(spec&&mode==='multi'&&!busy&&s&&s.phase==='bet'&&Date.now()-resultAt>7000)o.status('観戦中','名前をタップすると、その人の賭けた場所を大きく表示します');
      if(!s&&mode==='multi')o.status(spec?'観戦の準備中…':'部屋に接続しています…',spec&&!humans().length?'まだ遊んでいる人がいません':'ホストの準備を待っています');
    }
    // 準備OKが揃ったら（または最初の準備OKから25秒で）自動スタート
    setInterval(()=>{
      if(mode==='multi')ui();
      const s=state();if(mode!=='multi'||!isHost()||!s||s.phase!=='bet'||busy)return;
      const others=humans().filter(h=>!h.me);if(!others.length)return;
      const ready=others.filter(h=>h.p.ready===key(s));
      if(!ready.length){firstReady=0;return}
      if(!firstReady)firstReady=Date.now();
      if(ready.length===others.length&&o.board.total()>0||Date.now()-firstReady>25000)start();
    },1000);
    cfg.focusExtra=pid=>{const s=state();if(!s)return '';
      if(s.phase==='result'&&s.seats[pid]){const st=s.seats[pid];return busy?`賭け ${fmt(sum(st.bets))}`:`賭け ${fmt(sum(st.bets))} → ${st.net>0?'+':st.net<0?'−':'±'}${fmt(Math.abs(+st.net||0))}`}
      const h=humans().find(x=>x.pid===pid);if(h&&okBets(h.p.bets))return `賭け ${fmt(sum(h.p.bets))}${h.p.ready===key(s)?'（準備OK）':''}`;
      return s.phase==='result'?'このゲームは不参加':'まだ賭けていません'};
    o.startBtn.onclick=start;o.readyBtn.onclick=toggleReady;
    subs.push(onState);
    return{start:()=>isHost()?start():toggleReady(),busy:()=>busy};
  }

  return{init,round,state,publish,isHost,humans,cpus,ensureCpus,focus:()=>focus,setFocus,spectating:()=>mode==='multi'&&spec,myPid:()=>myPid,mode:()=>mode,name:()=>myName,setMine,mine:()=>mine,onChange:f=>subs.push(f),cpuOn:()=>cpuOn,rid};
})();
