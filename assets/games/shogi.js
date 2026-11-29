/* 将棋：先手（1人目）・後手（2人目）。持ち駒・成り・二歩・行き所のない駒の禁止つき。詰み（指す手がない）で負け */
Arena.register((()=>{
  // 駒：FU KY KE GI KI KA HI OU と成駒 TO NY NK NG UM RY。盤は 81 マス、{t,s}（s=0 先手 1 後手）
  const KAN={FU:'歩',KY:'香',KE:'桂',GI:'銀',KI:'金',KA:'角',HI:'飛',OU:'玉',TO:'と',NY:'杏',NK:'圭',NG:'全',UM:'馬',RY:'龍'};
  const PROMO={FU:'TO',KY:'NY',KE:'NK',GI:'NG',KA:'UM',HI:'RY'},BASE={TO:'FU',NY:'KY',NK:'KE',NG:'GI',UM:'KA',RY:'HI'};
  const VAL={FU:100,KY:300,KE:350,GI:500,KI:550,KA:800,HI:950,OU:0,TO:550,NY:550,NK:550,NG:550,UM:1100,RY:1300};
  const HAND=['HI','KA','KI','GI','KE','KY','FU'];
  const rc=i=>[Math.floor(i/9),i%9],ix=(r,c)=>r*9+c,on=(r,c)=>r>=0&&r<9&&c>=0&&c<9;
  const GOLD=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,0]];
  function steps(t){switch(t){case'FU':return[[-1,0]];case'KE':return[[-2,-1],[-2,1]];case'GI':return[[-1,-1],[-1,0],[-1,1],[1,-1],[1,1]];case'KI':case'TO':case'NY':case'NK':case'NG':return GOLD;case'OU':return[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];case'UM':return[[-1,0],[0,-1],[0,1],[1,0]];case'RY':return[[-1,-1],[-1,1],[1,-1],[1,1]];default:return[]}}
  function slides(t){return t==='KY'?[[-1,0]]:t==='KA'||t==='UM'?[[-1,-1],[-1,1],[1,-1],[1,1]]:t==='HI'||t==='RY'?[[-1,0],[1,0],[0,-1],[0,1]]:[]}
  // s の駒が i から動けるマス
  function targets(b,i){const p=b[i],[r,c]=rc(i),f=p.s===0?1:-1,out=[];
    for(const[dr,dc]of steps(p.t)){const rr=r+dr*f,cc=c+dc*f;if(on(rr,cc)){const q=b[ix(rr,cc)];if(!q||q.s!==p.s)out.push(ix(rr,cc))}}
    for(const[dr,dc]of slides(p.t)){let rr=r+dr*f,cc=c+dc*f;while(on(rr,cc)){const q=b[ix(rr,cc)];if(q){if(q.s!==p.s)out.push(ix(rr,cc));break}out.push(ix(rr,cc));rr+=dr*f;cc+=dc*f}}
    return out}
  function attacked(b,sq,by){for(let i=0;i<81;i++){const p=b[i];if(p&&p.s===by&&targets(b,i).includes(sq))return true}return false}
  const zone=(s,r)=>s===0?r<=2:r>=6;
  const dead=(t,s,r)=>{const rr=s===0?r:8-r;return(t==='FU'||t==='KY')&&rr===0||t==='KE'&&rr<=1};
  function pseudo(st,s){const b=st.b,out=[];
    for(let i=0;i<81;i++){const p=b[i];if(!p||p.s!==s)continue;const[r]=rc(i);
      for(const j of targets(b,i)){const[tr]=rc(j);const can=PROMO[p.t]&&(zone(s,r)||zone(s,tr));
        if(!dead(p.t,s,tr))out.push({f:i,t:j});if(can)out.push({f:i,t:j,pr:1})}}
    const h=st.hand[s];for(const t of HAND){if(!h[t])continue;for(let j=0;j<81;j++){if(b[j])continue;const[r,c]=rc(j);if(dead(t,s,r))continue;
      if(t==='FU'){let two=false;for(let rr=0;rr<9;rr++){const q=b[ix(rr,c)];if(q&&q.s===s&&q.t==='FU'){two=true;break}}if(two)continue}
      out.push({d:t,t:j})}}
    return out}
  function doMove(st,m,s){const b=st.b;
    if(m.d){b[m.t]={t:m.d,s};st.hand[s][m.d]--;return null}
    const p=b[m.f],cap=b[m.t];if(cap)st.hand[s][BASE[cap.t]||cap.t]=(st.hand[s][BASE[cap.t]||cap.t]||0)+1;
    b[m.t]={t:m.pr?PROMO[p.t]:p.t,s};b[m.f]=null;return cap}
  const clone=st=>({b:st.b.map(p=>p&&{...p}),hand:st.hand.map(h=>({...h})),cur:st.cur,ply:st.ply,end:st.end,last:st.last});
  const king=(b,s)=>b.findIndex(p=>p&&p.t==='OU'&&p.s===s);
  function legal(st,s){return pseudo(st,s).filter(m=>{const t=clone(st);doMove(t,m,s);return !attacked(t.b,king(t.b,s),1-s)})}
  const same=(a,b)=>a.t===b.t&&(a.f??-1)===(b.f??-1)&&(a.d||'')===(b.d||'')&&!!a.pr===!!b.pr;
  function evalS(st,s){let v=0;for(const p of st.b)if(p)v+=(p.s===s?1:-1)*VAL[p.t];for(const t of HAND){v+=((st.hand[s][t]||0)-(st.hand[1-s][t]||0))*VAL[t]*1.1}return v}
  return{
    id:'shogi',name:'将棋',icon:'☗',min:2,max:2,cpuDelay:600,
    howto:['自分の駒（自分の駒は手前向き）をタップすると、動ける場所に緑の点が出ます。緑の点をタップで移動','敵陣に入る・出るときに成れる場合は「成る／成らない」を選びます。赤い字は成った駒','取った駒は自分の駒台（盤の下）に入ります。駒台の駒をタップしてから、打ちたいマスをタップ','相手の玉が逃げられなくなったら（詰み）勝ち。王手されると上に「王手！」と出ます'],
    desc:'1対1の頭脳戦。取った駒を使える。玉を詰ませたら勝ち',
    rules:`<p>1人目が先手（下）、2人目が後手。普通の将棋のルールです（持ち駒・成り・二歩の禁止・行き所のない駒の禁止）。打ち歩詰め・千日手は省略しています。</p><ul><li>駒をタップすると動ける場所が光ります。成れるときは「成る／成らない」を選べます</li><li>持ち駒は下の駒台からタップして、打つ場所をタップ</li><li>相手の玉を詰ませたら勝ち。300手で引き分け（賭け金は半分ずつ）</li></ul>`,
    init(){const b=Array(81).fill(null),back=['KY','KE','GI','KI','OU','KI','GI','KE','KY'];
      for(let c=0;c<9;c++){b[ix(0,c)]={t:back[c],s:1};b[ix(2,c)]={t:'FU',s:1};b[ix(8,c)]={t:back[c],s:0};b[ix(6,c)]={t:'FU',s:0}}
      b[ix(1,1)]={t:'HI',s:1};b[ix(1,7)]={t:'KA',s:1};b[ix(7,1)]={t:'KA',s:0};b[ix(7,7)]={t:'HI',s:0};
      return{b,hand:[{},{}],cur:0,ply:0,end:null,last:null}},
    turn(st){return st.end?-1:st.cur},
    check(st,s,m){return !!m&&legal(st,s).some(x=>same(x,m))},
    apply(st,s,m){const mv=legal(st,s).find(x=>same(x,m));if(!mv)return;doMove(st,mv,s);st.last={t:mv.t,f:mv.f};st.cur=1-s;st.ply++;
      if(!legal(st,st.cur).length)st.end={w:s,why:'詰み'};else if(st.ply>=300)st.end={w:-1,why:'300手で引き分け'}},
    cpu(st,s,rnd){const ms=legal(st,s);let best=null,bv=-1e9;
      for(const m of ms){const t=clone(st);doMove(t,m,s);
        // 相手のいちばん得する取り返しを引いて評価（2手読み・軽め）
        let worst=evalS(t,s);const opp=pseudo(t,1-s).filter(x=>!x.d&&t.b[x.t]);
        for(const o of opp){const cap=t.b[o.t];const v=evalS(t,s)-VAL[cap.t]*1.1-(cap.t==='OU'?1e6:0);if(v<worst)worst=v}
        if(!legal(t,1-s).length)worst+=1e6;
        const v=worst+rnd()*20+(m.pr?30:0);if(v>bv){bv=v;best=m}}
      const r={t:best.t};if(best.d)r.d=best.d;else r.f=best.f;if(best.pr)r.pr=1;return r},
    result(st){const w=st.end.w;return{winner:w<0?0:w,share:w<0?[.5,.5]:w===0?[1,0]:[0,1],text:st.end.why}},
    seatInfo(st,i){return `${i?'後手':'先手'}${st.cur===i&&!st.end&&attacked(st.b,king(st.b,i),1-i)?' ・ 王手！':''}`},
    statusText(st){return st.end?st.end.why:`${st.ply+1}手目${attacked(st.b,king(st.b,st.cur),1-st.cur)?' ・ 王手！':''}`},
    view(el){
      el.innerHTML=`<style>.sb{display:grid;grid-template-columns:repeat(9,1fr);width:min(100%,400px);aspect-ratio:1/1.08;margin:0 auto;background:#e8c27a;border:3px solid #5a3a1e;gap:1px;padding:1px}
.sb button,.sh button{all:unset;display:grid;place-items:center;background:#e8c27a;outline:1px solid #6a4a24;font:900 clamp(13px,3.6vw,20px) serif;color:#1a0a00;cursor:pointer;position:relative}
.sb .g{transform:rotate(180deg)}.sb .pm{color:#b01010}.sb .last{background:#f5d896}.sb .sel{background:#9ae09a}.sb .to::after{content:'';position:absolute;width:30%;height:30%;border-radius:50%;background:rgba(20,120,40,.5)}
.sh{display:flex;gap:4px;justify-content:center;min-height:34px;margin:4px 0;flex-wrap:wrap}.sh button{min-width:34px;height:34px;border-radius:4px;font-size:16px}.sh button small{font-size:10px;position:absolute;right:2px;bottom:0}.sh .sel{background:#9ae09a}
.sp{display:flex;gap:6px;justify-content:center;margin-top:6px}</style>
        <div class="sh" data-v="oh"></div><div class="sb" data-v="b"></div><div class="sh" data-v="mh"></div><div class="sp" data-v="pr"></div>`;
      const v=k=>el.querySelector(`[data-v="${k}"]`);let ctxRef=null,stRef=null,sel=null,ask=null,sig='';
      const draw=()=>{const st=stRef,ctx=ctxRef,me=ctx.me>=0?ctx.me:0,flip=me===1;
        const ms=sel&&ctx.canAct?legal(st,me).filter(m=>sel.d?m.d===sel.d:m.f===sel.f):[];
        let h='';for(let k=0;k<81;k++){const i=flip?80-k:k,p=st.b[i];h+=`<button type="button" data-i="${i}" class="${st.last&&(st.last.t===i||st.last.f===i)?'last':''}${sel&&sel.f===i?' sel':''}${ms.some(m=>m.t===i)?' to':''}"><span class="${p&&p.s!==me?'g':''}${p&&BASE[p.t]?' pm':''}">${p?KAN[p.t]:''}</span></button>`}
        v('b').innerHTML=h;
        const hand=s=>HAND.filter(t=>st.hand[s][t]).map(t=>`<button type="button" data-h="${t}" data-s="${s}" class="${sel&&sel.d===t&&s===me?'sel':''}">${KAN[t]}<small>${st.hand[s][t]}</small></button>`).join('')||'<span style="opacity:.5;font-size:12px">持ち駒なし</span>';
        v('oh').innerHTML=hand(1-me);v('mh').innerHTML=hand(me);
        v('pr').innerHTML=ask?`<button type="button" data-pr="1" class="main">成る</button><button type="button" data-pr="0">成らない</button>`:''};
      el.addEventListener('click',e=>{const ctx=ctxRef,st=stRef;if(!ctx||!ctx.canAct)return;const me=ctx.me;
        const pr=e.target.closest('[data-pr]');if(pr&&ask){ctx.act(pr.dataset.pr==='1'?{...ask,pr:1}:ask);ask=null;sel=null;draw();return}
        const hb=e.target.closest('[data-h]');if(hb){if(+hb.dataset.s===me){sel={d:hb.dataset.h};draw()}return}
        const b=e.target.closest('[data-i]');if(!b)return;const i=+b.dataset.i;
        if(sel){const ms=legal(st,me).filter(m=>(sel.d?m.d===sel.d:m.f===sel.f)&&m.t===i);
          if(ms.length){if(sel.d){ctx.act({d:sel.d,t:i});sel=null;draw();return}
            const np=ms.find(m=>!m.pr),pp=ms.find(m=>m.pr);if(np&&pp){ask={f:sel.f,t:i};draw();return}ctx.act(pp?{f:sel.f,t:i,pr:1}:{f:sel.f,t:i});sel=null;draw();return}}
        const p=st.b[i];sel=p&&p.s===me?{f:i}:null;ask=null;draw()});
      return{render(st,ctx){ctxRef=ctx;stRef=st;const s=JSON.stringify([st.b,st.hand,ctx.canAct,ctx.me]);if(s===sig)return;sig=s;if(!ctx.canAct){sel=null;ask=null}draw();try{Fx.sound('tick')}catch(e){}}};
    },
  };
})());
