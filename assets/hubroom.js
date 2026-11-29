/* 中継つきの部屋（PeerJS）。最初に入った人が中継役になり、みんなの状態を集めて配る。3Dカジノのオンラインと競馬で共用 */
const HubRoom=(()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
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
        c.on('data',d=>{if(d&&d.t==='p'&&d.s&&typeof d.s==='object'&&JSON.stringify(d.s).length<60000){states[c.peer]=d.s;seenAt[c.peer]=Date.now();broadcast();fire()}});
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
      get isHub(){return isHub},
      leave(){closed=true;clearInterval(beat);try{peer&&peer.destroy()}catch(e){}}
    };
    return connect(5).then(ok=>{if(!ok)throw new Error('fail');return api});
  }
  async function hashKey(p,ns='casino3d'){
    const s=ns+':'+p;
    try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,40)}
    catch(e){let h=5381;for(const ch of s)h=((h*33)^ch.codePointAt(0))>>>0;return h.toString(16)}
  }

  // PeerJS の読み込み（async）を少し待つ
  const ready=async()=>{for(let i=0;i<60&&typeof Peer!=='function';i++)await sleep(200);return typeof Peer==='function'};
  return{make:makeRoom,hash:hashKey,ready};
})();
