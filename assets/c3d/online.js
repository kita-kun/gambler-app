/* オンライン：合言葉が同じ人どうしで同じフロアに入る。ほかの人のアバター（名前・着せ替え）が見え、バーでおごり合える。
   PeerJS の中継役（最初に入った人）にみんなの状態を集めて配る仕組みは 2D の部屋と同じ */
const Online=(()=>{
  const {THREE,scene,mat,player}=C3D;
  const {ls,esc}=Casino;
  const $=id=>document.getElementById(id);
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));

  /* ---- 中継つきの部屋 ---- */
  function makeRoom(key,onConn){
    const HUB='gm-hub-'+key;
    let peer=null,me=null,isHub=false,hubConn=null,states={},myState={},handlers=[],closed=false,fireT=0,hubSeen=Date.now();
    const conns=new Map(),seenAt={};
    const all=()=>{const a={...states};if(me)a[me]=myState;return a};
    const fire=()=>{if(fireT)return;fireT=setTimeout(()=>{fireT=0;handlers.forEach(h=>h(all(),me))},0)};
    const broadcast=()=>{const msg={t:'peers',s:all()};for(const c of conns.values())if(c.open)try{c.send(msg)}catch(e){}};
    function becomeHub(){return new Promise((res,rej)=>{
      const p=new Peer(HUB);let ok=false;
      p.on('open',id=>{ok=true;peer=p;me=id;isHub=true;hubConn=null;states={};conns.clear();res()});
      p.on('error',e=>{if(!ok){p.destroy();rej(e)}});
      p.on('disconnected',()=>{if(!closed&&peer===p)setTimeout(()=>{try{p.reconnect()}catch(e){}},1000)});
      p.on('connection',c=>{
        c.on('open',()=>{conns.set(c.peer,c);seenAt[c.peer]=Date.now();try{c.send({t:'peers',s:all()})}catch(e){}});
        c.on('data',d=>{if(d&&d.t==='p'&&d.s&&typeof d.s==='object'&&JSON.stringify(d.s).length<8000){states[c.peer]=d.s;seenAt[c.peer]=Date.now();broadcast();fire()}});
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
    async function reconnect(){states={};fire();onConn('つなぎ直しています…');if(await connect(null)){onConn('');if(hubConn)hubConn.send({t:'p',s:myState});fire()}}
    const beat=setInterval(()=>{
      if(closed){clearInterval(beat);return}
      const now=Date.now();
      if(isHub){broadcast();for(const id of Object.keys(states))if(now-(seenAt[id]||now)>12000){conns.get(id)?.close();conns.delete(id);delete states[id];broadcast();fire()}}
      else if(hubConn&&hubConn.open){try{hubConn.send({t:'p',s:myState})}catch(e){}if(now-hubSeen>12000){const p=peer;peer=null;hubConn=null;try{p&&p.destroy()}catch(e){}reconnect()}}
    },3000);
    addEventListener('pagehide',()=>{try{peer&&peer.destroy()}catch(e){}});
    const api={
      set(s){myState=s;if(isHub)broadcast();else if(hubConn&&hubConn.open)try{hubConn.send({t:'p',s:myState})}catch(e){}},
      onPeers(h){handlers.push(h);fire()},
      get id(){return me},
      leave(){closed=true;clearInterval(beat);try{peer&&peer.destroy()}catch(e){}}
    };
    return connect(5).then(ok=>{if(!ok)throw new Error('fail');return api});
  }
  async function hashKey(p){
    const s='casino3d:'+p;
    try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,40)}
    catch(e){let h=5381;for(const ch of s)h=((h*33)^ch.codePointAt(0))>>>0;return h.toString(16)}
  }

  /* ---- ほかの人のアバター ---- */
  function nameSprite(){
    const cv=document.createElement('canvas');cv.width=512;cv.height=128;const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));s.scale.set(1.0,.25,1);
    s.userData.paint=t=>{const g=cv.getContext('2d');g.clearRect(0,0,512,128);g.font='700 52px "Zen Kaku Gothic New",sans-serif';const w=Math.min(500,g.measureText(t).width+60);
      Kit.rr(g,(512-w)/2,22,w,84,42);g.fillStyle='rgba(6,14,24,.78)';g.fill();g.strokeStyle='#7fd0ff';g.lineWidth=4;g.stroke();g.fillStyle='#e6f6ff';g.textAlign='center';g.textBaseline='middle';g.fillText(t,256,66,460);tex.needsUpdate=true};
    return s;
  }
  function bubbleSprite(){
    const cv=document.createElement('canvas');cv.width=640;cv.height=200;const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));sp.scale.set(.9,.28,1);sp.visible=false;sp.renderOrder=10;
    sp.userData.draw=text=>{const g=cv.getContext('2d');g.clearRect(0,0,640,200);g.fillStyle='rgba(255,255,255,.96)';Kit.rr(g,10,10,620,150,30);g.fill();g.strokeStyle='#7fd0ff';g.lineWidth=5;g.stroke();
      g.beginPath();g.moveTo(300,158);g.lineTo(320,195);g.lineTo(340,158);g.closePath();g.fill();
      g.fillStyle='#1b1b1f';g.font='700 32px "Zen Kaku Gothic New",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,320,85,590);tex.needsUpdate=true};
    return sp;
  }
  function makeRemote(){
    const A=new THREE.Group();scene.add(A);
    const shirt=mat({color:0x2a3f6a,roughness:.75}),pants=mat({color:0x1b1b22,roughness:.8}),skin=mat({color:0xe8c4a0,roughness:.6}),shoe=mat({color:0x111111,roughness:.4});
    const hips=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.18,14),pants);hips.position.y=.92;A.add(hips);
    const legs=[-1,1].map(s=>{const pv=new THREE.Group();pv.position.set(s*.1,.9,0);const l=new THREE.Mesh(new THREE.CylinderGeometry(.075,.065,.86,10),pants);l.position.y=-.43;pv.add(l);const sh=new THREE.Mesh(new THREE.BoxGeometry(.11,.07,.22),shoe);sh.position.set(0,-.86,.04);pv.add(sh);A.add(pv);return pv});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.24,.6,16),shirt);body.position.y=1.25;A.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.16,18,14),skin);head.position.y=1.74;A.add(head);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.165,18,12,0,Math.PI*2,0,Math.PI*.55),mat({color:0x2a1a12}));hair.position.y=1.76;hair.rotation.x=-.2;A.add(hair);
    const eyes=[-.055,.055].map(x=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.018,8,6),mat({color:0x1b1b1f}));e.position.set(x,1.76,.145);A.add(e);return e});
    const arms=[-1,1].map(s=>{const pv=new THREE.Group();pv.position.set(s*.28,1.5,0);const a=new THREE.Mesh(new THREE.CylinderGeometry(.06,.05,.56,10),shirt);a.position.y=-.28;pv.add(a);const h=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),skin);h.position.y=-.6;pv.add(h);pv.rotation.z=s*.08;A.add(pv);return pv});
    const anchors={hat:new THREE.Group(),eyes:new THREE.Group(),neck:new THREE.Group(),wrist:new THREE.Group(),hand:new THREE.Group()};
    anchors.hat.position.set(0,1.86,0);anchors.eyes.position.set(0,1.765,.15);anchors.neck.position.set(0,1.5,0);A.add(anchors.hat,anchors.eyes,anchors.neck);
    anchors.wrist.position.set(0,-.5,0);arms[0].add(anchors.wrist);anchors.hand.position.set(0,-.66,.02);arms[1].add(anchors.hand);
    const tag=nameSprite();tag.position.y=2.2;A.add(tag);
    const bubble=bubbleSprite();bubble.position.y=2.55;A.add(bubble);
    let costume=null,eqKey='';
    function equip(eq){
      const k=JSON.stringify(eq||{});if(k===eqKey)return;eqKey=k;eq=eq||{};
      for(const a of Object.values(anchors))a.clear();
      for(const[slot,id]of Object.entries(eq)){if(!id||slot==='body'||slot==='costume'||!Avatar.ITEMS.some(i=>i.id===id))continue;const it=Avatar.makeItem(id);if(slot==='hand'){it.rotation.x=.9;it.scale.setScalar(1.7)}anchors[slot]?.add(it)}
      shirt.color.set(eq.body==='suit'?0x9a1022:0x2a3f6a);hair.visible=!['silk','crown'].includes(eq.hat);
      if(costume){A.remove(costume);costume=null}
      const C=eq.costume&&Avatar.ITEMS.some(i=>i.id===eq.costume)?Costumes.build(eq.costume):null;
      body.material=C?C.fur:shirt;hips.material=C?C.fur:pants;
      legs.forEach(l=>{l.children[0].material=C?C.fur:pants;l.children[1].material=C?C.paw:shoe});
      arms.forEach(a=>{a.children[0].material=C?C.fur:shirt;a.children[1].material=C?C.paw:skin});
      head.material=C?C.face:skin;eyes.forEach(e=>e.visible=!C);
      if(C){hair.visible=false;costume=C.group;A.add(costume)}
    }
    let walkT=0,bubbleT=0;
    return{A,legs,arms,tag,equip,
      say(t,ms=5000){bubble.userData.draw(t);bubble.visible=true;bubbleT=performance.now()+ms},
      step(dt,st,target){
        // st.s==='bar' のときはスツールに座る
        const seated=st.s==='bar'&&typeof st.bz==='number';
        const tx=seated?17.4-.95:target.x,tz=seated?st.bz:target.z,ty=seated?Math.PI/2:target.yaw+Math.PI;
        const dx=tx-A.position.x,dz=tz-A.position.z,dist=Math.hypot(dx,dz);
        if(dist>4)A.position.set(tx,0,tz);else{A.position.x+=dx*Math.min(1,dt*8);A.position.z+=dz*Math.min(1,dt*8)}
        let dr=ty-A.rotation.y;dr=Math.atan2(Math.sin(dr),Math.cos(dr));A.rotation.y+=dr*Math.min(1,dt*8);
        const sp=dt>0?Math.min(6,dist*8):0;
        if(seated){A.position.y=-.08;legs.forEach(l=>l.rotation.x=-1.45);arms[0].rotation.x=-.5;if(!arms[1].userData.busy)arms[1].rotation.x=-.5}
        else{A.position.y=0;walkT+=dt*(sp>.4?sp*2.4:0);const sw=sp>.4?Math.sin(walkT)*.55:0;legs[0].rotation.x=sw;legs[1].rotation.x=-sw;arms[0].rotation.x=-sw*.8;if(!arms[1].userData.busy)arms[1].rotation.x=st.eq&&st.eq.hand==='trophy'?-.9:sw*.8}
        if(bubble.visible&&performance.now()>bubbleT)bubble.visible=false;
      },
      dispose(){scene.remove(A)}};
  }

  /* ---- 状態 ---- */
  let R=null,status='off',others={},myId=null,evs=[],seenEv=new Set(),key='';
  const remotes=new Map();// id -> {av,st,pos}
  const handlers={};// 種類ごとのイベント受け取り
  function myState(){
    const cur=C3D.current;
    const s={n:(Avatar.name||'名無し').slice(0,12),x:+player.pos.x.toFixed(2),z:+player.pos.z.toFixed(2),y:+player.yaw.toFixed(2),eq:Avatar.inv.equip||{},ev:evs};
    if(C3D.mode!=='walk'&&cur){s.s=cur.id;if(cur.id==='bar'&&typeof C3D.barSeatZ==='number')s.bz=C3D.barSeatZ}
    return s;
  }
  let lastSent='';
  function push(force){if(!R)return;const now=Date.now();evs=evs.filter(e=>now-e.t<20000);const s=myState();const k=JSON.stringify(s);if(!force&&k===lastSent)return;lastSent=k;R.set(s)}
  setInterval(()=>push(false),180);
  function onPeers(all,me){
    myId=me;const live=new Set();
    for(const[id,st]of Object.entries(all)){
      if(id===me||!st||typeof st!=='object')continue;live.add(id);
      let r=remotes.get(id);
      let fresh=false;
      if(!r){r={av:makeRemote(),st:{},name:''};r.av.A.position.set(+st.x||0,0,+st.z||0);remotes.set(id,r);fresh=true}
      r.st=st;const nm=String(st.n||'名無し').slice(0,12);if(nm!==r.name){r.name=nm;r.av.tag.userData.paint(nm)}
      r.av.equip(st.eq);
      for(const e of Array.isArray(st.ev)?st.ev:[]){
        if(!e||typeof e!=='object'||seenEv.has(id+':'+e.i))continue;seenEv.add(id+':'+e.i);
        if(fresh)continue;// 入った時点で残っていた古い出来事は流さない
        if(e.to===me||e.to==='*'){(handlers[e.k]||[]).forEach(h=>{try{h({...e,from:id,fromName:nm})}catch(err){console.error(err)}})}
        (handlers['any:'+e.k]||[]).forEach(h=>{try{h({...e,from:id,fromName:nm})}catch(err){console.error(err)}});
      }
    }
    for(const[id,r]of remotes)if(!live.has(id)){r.av.dispose();remotes.delete(id)}
    paint();
  }
  let last=performance.now();
  (function loop(now){const dt=Math.min(.1,(now-last)/1000);last=now;
    for(const r of remotes.values())r.av.step(dt,r.st,{x:+r.st.x||0,z:+r.st.z||0,yaw:+r.st.y||0});
    requestAnimationFrame(loop)})(performance.now());

  /* ---- 画面 ---- */
  const brand=document.querySelector('.hud .brand');
  const ob=document.createElement('button');ob.className='btn mini';ob.id='onlineBtn';ob.type='button';ob.onclick=e=>{e.stopPropagation();openDlg()};brand.appendChild(ob);
  document.body.insertAdjacentHTML('beforeend',`<div class="overlay hidden" id="onDlg" role="dialog" aria-modal="true" aria-labelledby="ont"><div class="panel">
    <h2 id="ont">オンライン</h2><p class="sub">同じ合言葉を入れた人と同じフロアに入れます。ほかの人のアバターが見えて、バーでおごり合えます（チップは各自のまま）</p>
    <div id="onIn"><label class="field"><span>合言葉（空欄なら、誰でも入れるみんなのフロア）</span><input id="onPass" maxlength="32" autocomplete="off" placeholder="例：さくら"></label>
    <div class="g-row"><button class="btn main" id="onGo">入る</button><button class="btn" id="onCancel">閉じる</button></div></div>
    <div id="onOut" class="hidden"><p id="onWho" class="note" style="text-align:center"></p><div class="g-row"><button class="btn" id="onLeave">オフラインにする</button><button class="btn main" id="onClose">閉じる</button></div></div>
    <p class="note" id="onMsg" style="text-align:center;min-height:1.4em"></p></div></div>`);
  function paint(){
    const n=remotes.size;
    ob.textContent=status==='on'?`オンライン：${n+1}人`:status==='wait'?'接続中…':'オンライン：オフ';
    ob.classList.toggle('main',status==='on');
    $('onIn').classList.toggle('hidden',status!=='off');$('onOut').classList.toggle('hidden',status==='off');
    if(status!=='off')$('onWho').innerHTML=`<b>${key?'合言葉の部屋':'みんなのフロア'}</b>にいます（自分を入れて${n+1}人）<br>${[...remotes.values()].map(r=>esc(r.name)).join('・')||'まだほかに誰もいません'}`;
  }
  function openDlg(){if(document.pointerLockElement)document.exitPointerLock();$('onMsg').textContent='';$('onPass').value=ls.get('c3d-pass')||'';paint();$('onDlg').classList.remove('hidden')}
  const closeDlg=()=>$('onDlg').classList.add('hidden');
  async function join(){
    if(status!=='off')return;
    if(typeof Peer!=='function'){$('onMsg').textContent='通信部品を読み込めませんでした。通信環境を確認してください';return}
    key=$('onPass').value.trim();ls.set('c3d-pass',key);status='wait';paint();$('onMsg').textContent='接続しています…';
    try{R=await makeRoom(await hashKey(key),m=>{$('onMsg').textContent=m});R.onPeers(onPeers);status='on';lastSent='';push(true);$('onMsg').textContent='';paint();C3D.say('オンラインになりました',key?'合言葉が同じ人が見えます':'みんなのフロアに入りました','win');setTimeout(closeDlg,900)}
    catch(e){status='off';R=null;$('onMsg').textContent='つながりませんでした。少し待ってもう一度試してください';paint()}
  }
  function leave(){if(R)R.leave();R=null;status='off';for(const r of remotes.values())r.av.dispose();remotes.clear();paint()}
  $('onGo').onclick=join;$('onCancel').onclick=closeDlg;$('onClose').onclick=closeDlg;$('onLeave').onclick=()=>{leave();closeDlg()};
  $('onPass').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')join();if(e.key==='Escape')closeDlg()});
  paint();

  return{
    get on(){return status==='on'},
    get id(){return myId},
    // ほかの人（id, 名前, 状態）
    people(){return [...remotes.entries()].map(([id,r])=>({id,name:r.name,st:r.st,av:r.av}))},
    // イベントを送る（to: 相手のid）
    send(k,to,data={}){if(!R)return;evs.push({i:Math.random().toString(36).slice(2,9),k,to,t:Date.now(),...data});push(true)},
    on(k,h){(handlers[k]=handlers[k]||[]).push(h)},
    push:()=>push(true),
  };
})();
