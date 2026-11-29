/* トランプ（神経衰弱）：伏せた52枚から2枚ずつめくり、同じ数字ならもらってもう一度。いちばん多く取った人の勝ち */
Arena.register((()=>{
  const SUIT=['♠','♥','♦','♣'],RANK=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const N=36;// 遊びやすいように 9 種 × 4 枚
  const rankOf=c=>c>>2;
  return{
    id:'memory',name:'トランプ（神経衰弱）',icon:'🃏',min:2,max:4,cpuDelay:1100,
    howto:['自分の番では、伏せたカードを2枚タップしてめくります','同じ数字ならもらえて、もう一度めくれます。違ったら次の人の番','めくられたカードの位置を覚えておくのがコツ。CPUもけっこう覚えています','全部なくなったら、取った枚数がいちばん多い人の勝ち'],
    desc:'伏せたカードを2枚めくって同じ数字を当てる。記憶力勝負',
    rules:`<p>伏せた36枚（A〜9の4スート）から、順番に2枚めくります。</p><ul><li>同じ数字ならその2枚をもらい、もう一度めくれます</li><li>違ったら元に戻して次の人の番</li><li>全部なくなったら、取った枚数がいちばん多い人の勝ち（同じ枚数なら分け合い）</li></ul>`,
    init(n,rnd){const d=[...Array(N).keys()];for(let i=N-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[d[i],d[j]]=[d[j],d[i]]}return{n,cards:d,gone:Array(N).fill(-1),open:[],cur:0,got:Array(n).fill(0),seen:{},last:null}},
    turn(st){return st.gone.every(g=>g>=0)?-1:st.cur},
    check(st,s,m){return m&&m.t==='flip'&&m.i>=0&&m.i<N&&st.gone[m.i]<0&&!st.open.includes(m.i)},
    apply(st,s,m){
      if(st.open.length===2)st.open=[];
      st.open.push(m.i);st.seen[m.i]=st.cards[m.i];
      if(st.open.length===2){const[a,b]=st.open;
        if(rankOf(st.cards[a])===rankOf(st.cards[b])){st.gone[a]=st.gone[b]=s;st.got[s]+=2;st.last={s,ok:true,r:RANK[rankOf(st.cards[a])]};st.open=[]}
        else{st.last={s,ok:false,pair:[a,b]};st.cur=(st.cur+1)%st.n}}
    },
    cpu(st,s,rnd){
      const alive=i=>st.gone[i]<0&&!st.open.includes(i);
      // 覚えている札から組を探す（たまに忘れる）
      const mem=Object.entries(st.seen).filter(([i])=>alive(+i)&&rnd()<.75);
      if(st.open.length===1){const r=rankOf(st.cards[st.open[0]]);const hit=mem.find(([i,c])=>rankOf(c)===r&&+i!==st.open[0]);if(hit)return{t:'flip',i:+hit[0]}}
      else{const by={};for(const[i,c]of mem){const r=rankOf(c);if(by[r]!=null)return{t:'flip',i:by[r]};by[r]=+i}}
      const cand=[...Array(N).keys()].filter(i=>alive(i)&&st.seen[i]==null);const pool=cand.length?cand:[...Array(N).keys()].filter(alive);
      return{t:'flip',i:pool[Math.floor(rnd()*pool.length)]};
    },
    result(st){const mx=Math.max(...st.got),ws=st.got.map((g,i)=>g===mx?i:-1).filter(i=>i>=0);return{winner:ws[0],share:st.got.map(g=>g===mx?1/ws.length:0),text:`取った枚数：${st.got.join(' ・ ')}${ws.length>1?'（同点で山分け）':''}`}},
    seatInfo(st,i){return `取った札 ${st.got[i]}枚`},
    statusText(st){return st.last?(st.last.ok?`${st.last.r} のペア！ もう一度`:'はずれ'):'2枚めくってください'},
    view(el){
      el.innerHTML=`<style>.mm{display:grid;grid-template-columns:repeat(9,1fr);gap:4px;max-width:520px;margin:0 auto}.mm button{aspect-ratio:5/7;min-height:0!important;padding:0!important;border-radius:6px!important;font:900 15px Georgia,serif!important;border:1px solid #333!important}
.mm .bk{background:repeating-linear-gradient(45deg,#1f3a8a 0 5px,#16306f 5px 10px)!important}.mm .up{background:#fbf8ef!important;color:#1b1b1f}.mm .red{color:#c0392b!important}.mm .gone{visibility:hidden}</style><div class="mm" data-v="g"></div>`;
      const g=el.querySelector('[data-v="g"]');let ctxRef=null,sig='';
      g.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b&&ctxRef&&ctxRef.canAct)ctxRef.act({t:'flip',i:+b.dataset.i})});
      return{render(st,ctx){ctxRef=ctx;const shown=[...st.open,...(st.last&&!st.last.ok&&st.open.length===0?st.last.pair:[])];
        const s=JSON.stringify([st.gone,shown,ctx.canAct]);if(s===sig)return;sig=s;
        g.innerHTML=st.cards.map((c,i)=>{if(st.gone[i]>=0)return `<button class="gone" disabled></button>`;const up=shown.includes(i);const su=c&3;
          return `<button type="button" data-i="${i}" class="${up?'up'+(su===1||su===2?' red':''):'bk'}"${!ctx.canAct||up?' disabled':''}>${up?RANK[c>>2]+SUIT[su]:''}</button>`}).join('');
        try{Fx.sound('tick')}catch(e){}}};
    },
  };
})());
