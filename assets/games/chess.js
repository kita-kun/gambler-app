/* チェス：先手（白）と後手（黒）。キャスリング・アンパッサン・昇格つき。チェックメイトで勝ち、ステイルメイト・200手で引き分け */
Arena.register((()=>{
  const G={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
  const VAL={p:100,n:300,b:320,r:500,q:900,k:0};
  const isW=c=>c&&c===c.toUpperCase(),side=c=>!c?-1:isW(c)?0:1;
  const rc=i=>[i>>3,i&7],ix=(r,c)=>r*8+c,on=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
  function attacked(b,sq,by){// by: 0=白 1=黒
    const [r,c]=rc(sq);
    const pr=by===0?1:-1;for(const dc of[-1,1]){const rr=r+pr,cc=c+dc;if(on(rr,cc)&&b[ix(rr,cc)]===(by===0?'P':'p'))return true}
    for(const[dr,dc]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]){const rr=r+dr,cc=c+dc;if(on(rr,cc)&&b[ix(rr,cc)]===(by===0?'N':'n'))return true}
    for(const[dr,dc]of[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]){let rr=r+dr,cc=c+dc,first=true;
      while(on(rr,cc)){const p=b[ix(rr,cc)];if(p){if(side(p)===by){const t=p.toLowerCase(),diag=dr&&dc;if(t==='q'||(diag&&t==='b')||(!diag&&t==='r')||(first&&t==='k'))return true}break}rr+=dr;cc+=dc;first=false}}
    return false;
  }
  function pseudo(st,s){const b=st.b,out=[];
    for(let i=0;i<64;i++){const p=b[i];if(side(p)!==s)continue;const t=p.toLowerCase(),[r,c]=rc(i);
      const add=(j,extra={})=>{const[tr]=rc(j);if(t==='p'&&(tr===0||tr===7))for(const pp of'qrbn')out.push({f:i,t:j,p:pp,...extra});else out.push({f:i,t:j,...extra})};
      if(t==='p'){const d=s===0?-1:1,start=s===0?6:1;const r1=r+d;
        if(on(r1,c)&&!b[ix(r1,c)]){add(ix(r1,c));if(r===start&&!b[ix(r+2*d,c)])add(ix(r+2*d,c),{dbl:1})}
        for(const dc of[-1,1]){const cc=c+dc;if(!on(r1,cc))continue;const j=ix(r1,cc);if(b[j]&&side(b[j])!==s)add(j);else if(st.ep===j)add(j,{ep:1})}}
      else{const dirs=t==='n'?[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]:t==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:t==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
        const slide=t==='b'||t==='r'||t==='q';
        for(const[dr,dc]of dirs){let rr=r+dr,cc=c+dc;while(on(rr,cc)){const j=ix(rr,cc);if(b[j]){if(side(b[j])!==s)add(j);break}add(j);if(!slide)break;rr+=dr;cc+=dc}}
        if(t==='k'){const row=s===0?7:0,K=st.castle;
          if(r===row&&c===4&&!attacked(b,i,1-s)){
            if(K[s*2]&&!b[ix(row,5)]&&!b[ix(row,6)]&&b[ix(row,7)]===(s?'r':'R')&&!attacked(b,ix(row,5),1-s)&&!attacked(b,ix(row,6),1-s))add(ix(row,6),{cs:1});
            if(K[s*2+1]&&!b[ix(row,3)]&&!b[ix(row,2)]&&!b[ix(row,1)]&&b[ix(row,0)]===(s?'r':'R')&&!attacked(b,ix(row,3),1-s)&&!attacked(b,ix(row,2),1-s))add(ix(row,2),{cl:1})}}}}
    return out;
  }
  function doMove(st,m){const b=st.b,p=b[m.f],s=side(p),cap=b[m.t];b[m.t]=m.p?(s?m.p:m.p.toUpperCase()):p;b[m.f]=null;
    if(m.ep){b[m.t+(s===0?8:-8)]=null}
    if(m.cs){const row=s?0:7;b[ix(row,5)]=b[ix(row,7)];b[ix(row,7)]=null}
    if(m.cl){const row=s?0:7;b[ix(row,3)]=b[ix(row,0)];b[ix(row,0)]=null}
    st.ep=m.dbl?(m.f+m.t)/2:-1;
    const lo=p.toLowerCase();if(lo==='k'){st.castle[s*2]=st.castle[s*2+1]=0}
    [[63,0],[56,1],[7,2],[0,3]].forEach(([sq,k])=>{if(m.f===sq||m.t===sq)st.castle[k]=0});
    return cap;
  }
  const clone=st=>({b:[...st.b],castle:[...st.castle],ep:st.ep,cur:st.cur,ply:st.ply,end:st.end,last:st.last});
  const kingSq=(b,s)=>b.indexOf(s?'k':'K');
  function legal(st,s){return pseudo(st,s).filter(m=>{const t=clone(st);doMove(t,m);return !attacked(t.b,kingSq(t.b,s),1-s)})}
  function finish(st){const s=st.cur,lm=legal(st,s);if(!lm.length){st.end=attacked(st.b,kingSq(st.b,s),1-s)?{w:1-s,why:'チェックメイト'}:{w:-1,why:'ステイルメイト'}}else if(st.ply>=200)st.end={w:-1,why:'200手で引き分け'}}
  function evalB(b){let v=0;for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const t=p.toLowerCase(),[r,c]=rc(i);let x=VAL[t];if(t==='p')x+=(isW(p)?6-r:r-1)*8;if(t==='n'||t==='b')x+=(3.5-Math.abs(3.5-c))*4+(3.5-Math.abs(3.5-r))*4;v+=isW(p)?x:-x}return v}
  function search(st,s,d,a,bb){if(d===0)return(s===0?1:-1)*evalB(st.b);const ms=legal(st,s);if(!ms.length)return attacked(st.b,kingSq(st.b,s),1-s)?-99999:0;
    ms.sort((x,y)=>(st.b[y.t]?VAL[st.b[y.t].toLowerCase()]:0)-(st.b[x.t]?VAL[st.b[x.t].toLowerCase()]:0));
    let best=-1e9;for(const m of ms){const t=clone(st);doMove(t,m);const v=-search(t,1-s,d-1,-bb,-a);if(v>best)best=v;if(v>a)a=v;if(a>=bb)break}return best}
  const same=(a,b)=>a.f===b.f&&a.t===b.t&&(a.p||'')===(b.p||'');
  return{
    id:'chess',name:'チェス',icon:'♟️',min:2,max:2,cpuDelay:600,
    howto:['自分の駒（1人目は白・2人目は黒。自分の駒が手前になります）をタップすると、動ける場所に緑の点が出ます','緑の点をタップで移動。別の駒をタップすると選び直せます','ポーンが最後の段に着いたら、下に出るボタンで昇格する駒を選びます','キングをチェックメイトしたら勝ち。チェックされると上に「チェック！」と出ます'],
    desc:'1対1の頭脳戦。チェックメイトで勝ち',
    rules:`<p>1人目が白（先手）、2人目が黒。普通のチェスのルールです（キャスリング・アンパッサン・昇格あり）。</p><ul><li>駒をタップすると動ける場所が光ります。もう一度タップで移動</li><li>チェックメイトで勝ち。ステイルメイトや200手で引き分け（賭け金は半分ずつ）</li></ul>`,
    init(){const b=Array(64).fill(null),back='rnbqkbnr';for(let c=0;c<8;c++){b[c]=back[c];b[8+c]='p';b[48+c]='P';b[56+c]=back[c].toUpperCase()}return{b,castle:[1,1,1,1],ep:-1,cur:0,ply:0,end:null,last:null}},
    turn(st){return st.end?-1:st.cur},
    check(st,s,m){return !!m&&legal(st,s).some(x=>same(x,m))},
    apply(st,s,m){const mv=legal(st,s).find(x=>same(x,m));if(!mv)return;doMove(st,mv);st.last={f:mv.f,t:mv.t};st.cur=1-s;st.ply++;finish(st)},
    cpu(st,s,rnd){const ms=legal(st,s);let best=null,bv=-1e9;for(const m of ms){const t=clone(st);doMove(t,m);const v=-search(t,1-s,1,-1e9,1e9)+rnd()*12;if(v>bv){bv=v;best=m}}const{f,t,p}=best;return p?{f,t,p}:{f,t}},
    result(st){const w=st.end.w;return{winner:w<0?0:w,share:w<0?[.5,.5]:w===0?[1,0]:[0,1],text:st.end.why}},
    seatInfo(st,i){return `${i?'黒':'白'}${st.cur===i&&!st.end&&attacked(st.b,kingSq(st.b,i),1-i)?' ・ チェック！':''}`},
    statusText(st){return st.end?st.end.why:`${st.ply+1}手目${attacked(st.b,kingSq(st.b,st.cur),1-st.cur)?' ・ チェック！':''}`},
    view(el){
      el.innerHTML=`<style>.cb{display:grid;grid-template-columns:repeat(8,1fr);width:min(100%,420px);aspect-ratio:1;margin:0 auto;border:3px solid #5a3a1e;border-radius:4px;overflow:hidden}
.cb button{all:unset;display:grid;place-items:center;font-size:clamp(20px,5.5vw,38px);line-height:1;cursor:pointer;position:relative}.cb .l{background:#f0dcb4}.cb .d{background:#b58863}
.cb .last{box-shadow:inset 0 0 0 100px rgba(255,215,90,.35)}.cb .sel{box-shadow:inset 0 0 0 100px rgba(125,255,154,.5)}.cb .to::after{content:'';position:absolute;width:28%;height:28%;border-radius:50%;background:rgba(20,120,40,.55)}
.cb .w{color:#fff;text-shadow:0 0 2px #000,0 0 2px #000}.cb .k{color:#111}.cp{display:flex;gap:6px;justify-content:center;margin-top:6px}</style><div class="cb" data-v="b"></div><div class="cp" data-v="promo"></div>`;
      const bd=el.querySelector('[data-v="b"]'),pr=el.querySelector('[data-v="promo"]');let ctxRef=null,stRef=null,sel=-1,promo=null,sig='';
      const draw=()=>{const st=stRef,ctx=ctxRef,flip=ctx.me===1;const ms=sel>=0&&ctx.canAct?legal(st,ctx.me).filter(m=>m.f===sel):[];
        let h='';for(let k=0;k<64;k++){const i=flip?63-k:k,[r,c]=rc(i),p=st.b[i];h+=`<button type="button" data-i="${i}" class="${(r+c)%2?'d':'l'}${st.last&&(st.last.f===i||st.last.t===i)?' last':''}${sel===i?' sel':''}${ms.some(m=>m.t===i)?' to':''}"><span class="${p&&isW(p)?'w':'k'}">${p?G[p.toLowerCase()]:''}</span></button>`}
        bd.innerHTML=h;pr.innerHTML=promo?`昇格：${'qrbn'.split('').map(x=>`<button type="button" data-p="${x}">${G[x]}</button>`).join('')}`:''};
      bd.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b||!ctxRef||!ctxRef.canAct)return;const i=+b.dataset.i,st=stRef,me=ctxRef.me;
        if(sel>=0){const ms=legal(st,me).filter(m=>m.f===sel&&m.t===i);if(ms.length){if(ms[0].p){promo={f:sel,t:i};draw();return}ctxRef.act({f:sel,t:i});sel=-1;draw();return}}
        sel=side(st.b[i])===me?i:-1;draw()});
      pr.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b&&promo){ctxRef.act({...promo,p:b.dataset.p});promo=null;sel=-1;draw()}});
      return{render(st,ctx){ctxRef=ctx;stRef=st;const s=JSON.stringify([st.b,ctx.canAct,ctx.me]);if(s===sig)return;sig=s;if(!ctx.canAct){sel=-1;promo=null}draw();try{Fx.sound('tick')}catch(e){}}};
    },
  };
})());
