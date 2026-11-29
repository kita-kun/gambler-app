/* チンチロ：親（順番に交代）と子がサイコロ3つで勝負。子は張り（5・10・20点）を決め、親→子の順に最大3回振る */
Arena.register((()=>{
  const DIE=['','⚀','⚁','⚂','⚃','⚄','⚅'];
  function hand(d){
    const [a,b,c]=[...d].sort((x,y)=>x-y);
    if(a===1&&b===1&&c===1)return{k:'pin',r:100,mul:5,name:'ピンゾロ'};
    if(a===b&&b===c)return{k:'zoro',r:90+a,mul:3,name:`${a}のゾロ目`};
    if(a===4&&b===5&&c===6)return{k:'shigoro',r:80,mul:2,name:'シゴロ'};
    if(a===1&&b===2&&c===3)return{k:'hifumi',r:-10,mul:2,name:'ヒフミ'};
    if(a===b)return{k:'me',r:c,mul:1,name:`${c}の目`};
    if(b===c)return{k:'me',r:a,mul:1,name:`${a}の目`};
    return null;
  }
  const MENASHI={k:'menashi',r:0,mul:1,name:'目なし'};
  function newRound(st){const n=st.n;st.bank=st.round%n;st.stage='bet';st.bets=Array(n).fill(0);st.hands=Array(n).fill(null);st.tries=Array(n).fill(0);st.dice=Array(n).fill(null);st.done=Array(n).fill(false);st.msg=`第${st.round+1}局：親は ${st.names?st.names[st.bank]:''}`}
  const kids=st=>[...Array(st.n).keys()].filter(i=>i!==st.bank);
  function settleKid(st,i){const B=st.hands[st.bank],K=st.hands[i],v=st.bets[i];let d=0;
    if(['pin','zoro','shigoro'].includes(K.k))d=v*K.mul;else if(K.k==='hifumi')d=-v*2;else if(K.k==='menashi')d=-v;else if(K.r>B.r)d=v;else if(K.r<B.r)d=-v;
    st.pts[i]+=d;st.pts[st.bank]-=d;st.res[i]=d;}
  function endRound(st){st.round++;st.log.unshift(st.msg);if(st.round>=st.rounds){st.stage='end';return}newRound(st)}
  return{
    id:'chinchiro',name:'チンチロ',icon:'🎲',min:2,max:6,cpuDelay:900,stakes:[100,500,1000,5000],
    howto:['子は「5点・10点・20点 張る」のボタンで、その局に賭ける点数（張り）を決めます','全員が張ったら、親から「🎲 サイコロを振る」。役が出るまで最大3回振れます','親の目が「◯の目」なら、子が順番に振って目の大きさで勝負。ピンゾロ・ゾロ目・シゴロが出たら一発で勝ち、ヒフミは負け','全員が1回ずつ（2〜3人なら2回ずつ）親をやったら終わり。持ち点が多いほど取り分が増えます'],
    desc:'サイコロ3つの丁半ならぬ役勝負。親と子が交代で振る',
    rules:`<p>親を順番に交代しながら、子は親と1対1で勝負します（持ち点100から）。</p><ul><li>子は張り（5・10・20点）を決め、親が先に最大3回振ります</li><li>役：ピンゾロ（1-1-1）5倍、ゾロ目3倍、シゴロ（4-5-6）2倍、ヒフミ（1-2-3）は2倍払い、2つ同じ目＋1つで「目」（残りの数が強さ）、3回振っても役なしは「目なし」</li><li>親がピンゾロ・ゾロ目・シゴロなら子は全員払い、ヒフミ・目なしなら親が全員に払う。親が「目」なら子が振って目の大小で勝負（同じなら引き分け）</li><li>全員が親を回したら終わり。持ち点の割合で参加費の合計を分けます</li></ul>`,
    init(n,rnd,M){const st={n,pts:Array(n).fill(100),round:0,rounds:n<=3?n*2:n,log:[],res:Array(n).fill(0),names:M.players.map(p=>p.nm)};newRound(st);return st},
    turn(st){if(st.stage==='end')return -1;
      if(st.stage==='bet'){const k=kids(st).find(i=>!st.bets[i]);return k};
      if(st.stage==='broll')return st.bank;
      if(st.stage==='kroll'){const k=kids(st).find(i=>!st.done[i]);return k??-1}
      return -1},
    check(st,s,m){if(!m)return false;if(st.stage==='bet')return m.t==='bet'&&[5,10,20].includes(m.v);return m.t==='roll'},
    apply(st,s,m,rnd){
      if(st.stage==='bet'){st.bets[s]=Math.max(1,Math.min(m.v,Math.max(1,st.pts[s])));if(kids(st).every(i=>st.bets[i])){st.stage='broll';st.res=Array(st.n).fill(0)}return}
      const d=[1,2,3].map(()=>1+Math.floor(rnd()*6));st.dice[s]=d;st.tries[s]++;let h=hand(d);
      if(!h&&st.tries[s]>=3)h=MENASHI;
      if(!h)return;
      st.hands[s]=h;
      if(st.stage==='broll'){
        if(['pin','zoro','shigoro'].includes(h.k)){kids(st).forEach(i=>{const v=st.bets[i]*h.mul;st.pts[i]-=v;st.pts[st.bank]+=v;st.res[i]=-v});st.msg=`親 ${st.names[st.bank]} が ${h.name}！ 子は全員払い`;endRound(st);return}
        if(h.k==='hifumi'||h.k==='menashi'){const mul=h.k==='hifumi'?2:1;kids(st).forEach(i=>{const v=st.bets[i]*mul;st.pts[i]+=v;st.pts[st.bank]-=v;st.res[i]=v});st.msg=`親 ${st.names[st.bank]} が ${h.name}… 子の勝ち`;endRound(st);return}
        st.stage='kroll';return;
      }
      settleKid(st,s);st.done[s]=true;
      if(kids(st).every(i=>st.done[i])){st.msg=`親 ${st.names[st.bank]}（${st.hands[st.bank].name}）の局が終わりました`;endRound(st)}
    },
    cpu(st,s,rnd){if(st.stage==='bet'){const r=rnd();return{t:'bet',v:r<.3?5:r<.8?10:20}}return{t:'roll'}},
    result(st){const p=st.pts.map(v=>Math.max(0,v)),T=p.reduce((a,b)=>a+b,0)||1;const w=st.pts.indexOf(Math.max(...st.pts));return{winner:w,share:p.map(v=>v/T),text:`持ち点：${st.pts.map((v,i)=>`${st.names[i]} ${v}`).join(' ・ ')}`}},
    seatInfo(st,i){return `${i===st.bank?'親 ・ ':''}持ち点 ${st.pts[i]}${st.bets[i]&&i!==st.bank?` ・ 張り ${st.bets[i]}`:''}${st.hands[i]?` ・ ${st.hands[i].name}`:''}`},
    statusText(st,t,me){if(st.stage==='bet')return t===me?'張りを決めてください':'子が張りを決めています';if(st.stage==='broll')return `親が振っています（${st.tries[st.bank]}/3回）`;if(st.stage==='kroll')return `子が振っています（親は ${st.hands[st.bank].name}）`;return ''},
    view(el){
      el.innerHTML=`<div style="display:flex;flex-direction:column;gap:8px;align-items:center">
        <div data-v="dice" style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center"></div>
        <div data-v="act" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center"></div>
        <div data-v="log" style="font-size:12px;opacity:.8;text-align:center"></div></div>`;
      const v=k=>el.querySelector(`[data-v="${k}"]`);let sig='',lastRoll='';
      el.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b&&ctxRef)ctxRef.act(JSON.parse(b.dataset.m))});
      let ctxRef=null;
      return{render(st,ctx){ctxRef=ctx;
        const s=JSON.stringify([st.dice,st.hands,st.stage,st.round,ctx.canAct,st.pts]);if(s===sig)return;sig=s;
        v('dice').innerHTML=st.dice.map((d,i)=>d?`<div style="text-align:center;padding:6px 10px;border-radius:12px;background:rgba(0,0,0,.3);${i===st.bank?'border:1px solid #ffd75a':''}"><div style="font-size:40px;line-height:1">${d.map(x=>DIE[x]).join('')}</div><small>${ctx.players[i].nm}${i===st.bank?'（親）':''}<br><b>${st.hands[i]?st.hands[i].name:`${st.tries[i]}回目`}</b>${st.res[i]&&i!==st.bank&&st.hands[i]?` ・ ${st.res[i]>0?'+':''}${st.res[i]}`:''}</small></div>`:'').join('')||'<div style="font-size:40px;opacity:.4">⚀⚁⚂</div>';
        const ac=v('act');
        if(!ctx.canAct)ac.innerHTML='';
        else if(st.stage==='bet')ac.innerHTML=[5,10,20].map(x=>`<button type="button" data-m='{"t":"bet","v":${x}}'>${x}点 張る</button>`).join('');
        else ac.innerHTML=`<button type="button" class="main" data-m='{"t":"roll"}' style="min-height:44px;font-size:16px">🎲 サイコロを振る</button>`;
        v('log').innerHTML=st.log.slice(0,3).map(x=>`<div>${x}</div>`).join('');
        const k=JSON.stringify(st.dice);if(k!==lastRoll){lastRoll=k;try{Fx.sound('tick')}catch(e){}}
      }};
    },
  };
})());
