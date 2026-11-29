/* 花札（こいこい）：2人。手札を場の同じ月の札と合わせて取り、役を作る。役ができたら「こいこい（続ける）」か「勝負（上がる）」。3か月（3局）の合計点で勝負 */
Arena.register((()=>{
  const MONTHS=['松','梅','桜','藤','菖蒲','牡丹','萩','芒','菊','紅葉','柳','桐'];
  const MCOL=['#2f7a4a','#d8647a','#f0a0b8','#8a6ad8','#4a6ad8','#c8406a','#b85a8a','#c8a050','#e0b030','#d8502a','#4a8a6a','#7a6a3a'];
  // 札：月ごとに4枚 [種類, 名前]。種類 L=光 T=タネ R=赤短 B=青短 P=短冊 K=カス
  const DEF=[[['L','鶴'],['R','赤短'],['K',''],['K','']],[['T','鶯'],['R','赤短'],['K',''],['K','']],[['L','幕'],['R','赤短'],['K',''],['K','']],[['T','不如帰'],['P','短冊'],['K',''],['K','']],[['T','八橋'],['P','短冊'],['K',''],['K','']],[['T','蝶'],['B','青短'],['K',''],['K','']],[['T','猪'],['P','短冊'],['K',''],['K','']],[['L','月'],['T','雁'],['K',''],['K','']],[['T','盃'],['B','青短'],['K',''],['K','']],[['T','鹿'],['B','青短'],['K',''],['K','']],[['L','小野道風'],['T','燕'],['P','短冊'],['K','']],[['L','鳳凰'],['K',''],['K',''],['K','']]];
  const C=id=>{const m=Math.floor(id/4),[t,nm]=DEF[m][id%4];return{id,m,t,nm}};
  const VAL={L:20,T:10,R:6,B:6,P:5,K:1};
  const SAKE=8*4+0,RAIN=10*4+0,MOON=7*4+0,SAKURA=2*4+0,BOAR=6*4+0,DEER=9*4+0,BUTTERFLY=5*4+0;
  function yaku(cards){
    const c=cards.map(C),has=id=>cards.includes(id),out=[];
    const L=c.filter(x=>x.t==='L'),nl=L.length,rain=has(RAIN);
    if(nl===5)out.push(['五光',10]);else if(nl===4)out.push(rain?['雨四光',7]:['四光',8]);else if(nl===3&&!rain)out.push(['三光',5]);
    if(has(BOAR)&&has(DEER)&&has(BUTTERFLY))out.push(['猪鹿蝶',5]);
    if(has(SAKE)&&has(SAKURA))out.push(['花見で一杯',5]);
    if(has(SAKE)&&has(MOON))out.push(['月見で一杯',5]);
    const R=c.filter(x=>x.t==='R').length,B=c.filter(x=>x.t==='B').length;
    if(R===3&&B===3)out.push(['赤短・青短',10]);else{if(R===3)out.push(['赤短',5]);if(B===3)out.push(['青短',5])}
    const T=c.filter(x=>x.t==='T').length;if(T>=5)out.push(['タネ',T-4]);
    const tan=c.filter(x=>'RBP'.includes(x.t)).length;if(tan>=5)out.push(['タン',tan-4]);
    const K=c.filter(x=>x.t==='K').length+(has(SAKE)?1:0);if(K>=10)out.push(['カス',K-9]);
    return out;
  }
  const score=cards=>yaku(cards).reduce((a,[,v])=>a+v,0);
  function shuffle(rnd){const d=[...Array(48).keys()];for(let i=47;i>0;i--){const j=Math.floor(rnd()*(i+1));[d[i],d[j]]=[d[j],d[i]]}return d}
  function deal(st,rnd){const d=shuffle(rnd);st.hand=[d.slice(0,8),d.slice(8,16)];st.field=d.slice(16,24);st.deck=d.slice(24);st.got=[[],[]];st.koi=[0,0];st.base=[0,0];st.cur=st.oya;st.stage='play';st.drawn=null;st.last=null}
  // 場から月が合う札を取る（3枚あれば全部）
  function take(st,s,card,pick){
    const mm=st.field.filter(f=>Math.floor(f/4)===Math.floor(card/4));
    if(!mm.length){st.field.push(card);return[]}
    let tk;if(mm.length===3)tk=mm;else if(mm.length===2)tk=[mm.includes(pick)?pick:mm.sort((a,b)=>VAL[C(b).t]-VAL[C(a).t])[0]];else tk=mm;
    st.field=st.field.filter(f=>!tk.includes(f));st.got[s].push(card,...tk);return tk;
  }
  function endHand(st,winner,pts){
    st.total[winner<0?0:winner]+=winner<0?0:pts;st.hist.push(winner<0?`${st.month+1}月：流れ`:`${st.month+1}月：${st.names[winner]} ${pts}点`);
    st.month++;st.oya=winner<0?1-st.oya:winner;st.stage=st.month>=st.months?'end':'next';
  }
  return{
    id:'koikoi',name:'花札（こいこい）',icon:'🎴',min:2,max:2,cpuDelay:1000,
    howto:['自分の番では、手札（いちばん下・緑の枠）の札をタップして出します。場に同じ月の札があれば取れて、なければ場に置かれます','場に同じ月の札が2枚あるときは、手札を選んだあと、取りたい場の札（光っている札）をタップ','出したあと山から1枚めくられ、合えば自動で取ります。札の色と漢字が月（1月 松・2月 梅・3月 桜・4月 藤・5月 菖蒲・6月 牡丹・7月 萩・8月 芒・9月 菊・10月 紅葉・11月 柳・12月 桐）','役ができると「勝負（上がる）」か「こいこい（続ける）」を選べます。取った札と役は自分の手札の上に表示されます','月が終わったら「次の月へ」。3か月の合計点で勝負です'],
    desc:'2人で月の札を合わせて役を作る。こいこいで攻めるか、勝負で上がるか',
    rules:`<p>手札を1枚出し、場の同じ月の札と合わせて取ります（合わなければ場に置く）。続けて山から1枚めくり、同じように合わせます。</p><ul><li>役：五光10、四光8、雨四光7、三光5、猪鹿蝶5、花見で一杯5、月見で一杯5、赤短5、青短5、赤短・青短10、タネ5枚で1（1枚ごと+1）、タン5枚で1、カス10枚で1</li><li>役ができたら「こいこい」（続けてもっと狙う）か「勝負」（ここで上がる）を選びます。相手がこいこいした後に上がると2倍、7点以上も2倍</li><li>手札がなくなったら流れ（0点）。3か月（3局）の合計点が多いほうの勝ち</li></ul>`,
    init(n,rnd,M){const st={n:2,oya:0,month:0,months:3,total:[0,0],hist:[],names:M.players.map(p=>p.nm)};deal(st,rnd);return st},
    turn(st){if(st.stage==='end')return -1;if(st.stage==='next')return st.oya;return st.cur},
    check(st,s,m){if(!m)return false;if(st.stage==='next')return m.t==='next';if(st.stage==='koi')return m.t==='koi'||m.t==='stop';return m.t==='play'&&st.hand[s].includes(m.c)},
    apply(st,s,m,rnd){
      if(st.stage==='next'){deal(st,rnd);return}
      if(st.stage==='koi'){if(m.t==='stop'){let p=score(st.got[s]);if(p>=7)p*=2;if(st.koi[1-s])p*=2;endHand(st,s,p);return}
        st.koi[s]++;st.base[s]=score(st.got[s]);st.stage='play';st.cur=1-s;if(!st.hand[0].length&&!st.hand[1].length)endHand(st,-1,0);return}
      st.hand[s]=st.hand[s].filter(c=>c!==m.c);const t1=take(st,s,m.c,m.p);
      const dr=st.deck.shift();st.drawn=dr;const t2=dr==null?[]:take(st,s,dr,null);
      st.last={s,c:m.c,t1,d:dr,t2};
      const sc=score(st.got[s]);
      if(sc>st.base[s]){st.stage='koi';return}
      st.cur=1-s;if(!st.hand[0].length&&!st.hand[1].length)endHand(st,-1,0);
    },
    cpu(st,s,rnd){
      if(st.stage==='next')return{t:'next'};
      if(st.stage==='koi'){const sc=score(st.got[s]),left=st.hand[s].length;return{t:sc>=5||left<=2||st.koi[1-s]||rnd()<.5?'stop':'koi'}}
      let best=null,bv=-1;
      for(const c of st.hand[s]){const mm=st.field.filter(f=>Math.floor(f/4)===Math.floor(c/4));let v;
        if(mm.length){const p=mm.sort((a,b)=>VAL[C(b).t]-VAL[C(a).t])[0];v=VAL[C(c).t]+(mm.length===3?mm.reduce((a,f)=>a+VAL[C(f).t],0):VAL[C(p).t])+100;if(v>bv){bv=v;best={t:'play',c,p}}}
        else{v=50-VAL[C(c).t]+rnd();if(v>bv){bv=v;best={t:'play',c}}}}
      return best;
    },
    result(st){const w=st.total[0]===st.total[1]?-1:st.total[0]>st.total[1]?0:1;return{winner:w<0?0:w,share:w<0?[.5,.5]:w===0?[1,0]:[0,1],text:`合計：${st.names[0]} ${st.total[0]}点 ・ ${st.names[1]} ${st.total[1]}点${w<0?'（引き分け）':''}`}},
    seatInfo(st,i){return `${i===st.oya?'親 ・ ':''}合計 ${st.total[i]}点 ・ 取り札 ${st.got?st.got[i].length:0}枚${st.koi&&st.koi[i]?` ・ こいこい${st.koi[i]}回`:''}`},
    statusText(st,t,me){if(st.stage==='koi')return t===me?'役ができました！ こいこい？ 勝負？':'相手が考えています（こいこい？勝負？）';if(st.stage==='next')return `${st.hist[st.hist.length-1]||''} ・ 次の月へ`;return `${st.month+1}月目 ・ 山の残り ${st.deck.length}枚`},
    view(el){
      const card=(id,opts='')=>{const c=C(id);return `<span class="hf${opts}" data-c="${id}" style="--mc:${MCOL[c.m]}"><b>${MONTHS[c.m]}</b><i>${c.t==='L'?'光':c.t==='T'?'タネ':c.t==='K'?'カス':'短'}</i><small>${c.nm}</small></span>`};
      el.innerHTML=`<style>.hf{display:inline-flex;flex-direction:column;align-items:center;justify-content:space-between;width:44px;height:66px;border-radius:6px;background:linear-gradient(#fff8ec,#f0e2c4);border:2px solid var(--mc);color:#2a1a10;padding:3px 0;margin:2px;font-size:11px;box-shadow:0 2px 4px rgba(0,0,0,.4);vertical-align:top;cursor:default}
.hf b{font-size:14px;color:var(--mc)}.hf i{font-style:normal;font-weight:900;font-size:10px;background:var(--mc);color:#fff;border-radius:4px;padding:0 4px}.hf small{font-size:9px;min-height:11px}
.hf.can{cursor:pointer;outline:3px solid #7dff9a}.hf.sel{transform:translateY(-6px);outline:3px solid #ffd75a}.hf.back{background:repeating-linear-gradient(45deg,#7a1f2b 0 6px,#5a1520 6px 12px);border-color:#3a0a10}
.hfz{display:flex;flex-wrap:wrap;justify-content:center;min-height:40px}.hfl{font-size:11px;opacity:.75;text-align:center;margin-top:4px}</style>
        <div class="hfl" data-v="opl"></div><div class="hfz" data-v="opp"></div><div class="hfz" data-v="ogot" style="transform:scale(.8)"></div>
        <div class="hfl">場</div><div class="hfz" data-v="field"></div>
        <div class="hfl" data-v="info"></div>
        <div class="hfz" data-v="mgot" style="transform:scale(.8)"></div><div class="hfl">あなたの手札</div><div class="hfz" data-v="hand"></div>
        <div style="display:flex;gap:6px;justify-content:center;margin-top:6px" data-v="act"></div>`;
      const v=k=>el.querySelector(`[data-v="${k}"]`);let ctxRef=null,stRef=null,sel=null,sig='';
      el.addEventListener('click',e=>{const ctx=ctxRef,st=stRef;if(!ctx||!ctx.canAct)return;
        const a=e.target.closest('[data-a]');if(a){ctx.act({t:a.dataset.a});return}
        const h=e.target.closest('.hf');if(!h)return;const id=+h.dataset.c;
        if(st.hand[ctx.me].includes(id)){const mm=st.field.filter(f=>Math.floor(f/4)===Math.floor(id/4));if(mm.length===2){sel=id;sig='';this_render();return}ctx.act({t:'play',c:id});sel=null;return}
        if(sel!=null&&st.field.includes(id)&&Math.floor(id/4)===Math.floor(sel/4)){ctx.act({t:'play',c:sel,p:id});sel=null}});
      let this_render=()=>{};
      return{render(st,ctx){ctxRef=ctx;stRef=st;this_render=()=>this.render(st,ctx);
        const me=ctx.me>=0?ctx.me:0,op=1-me,spect=ctx.me<0;
        const s=JSON.stringify([st.hand,st.field,st.got,st.stage,ctx.canAct,sel,st.total]);if(s===sig)return;sig=s;
        const yk=i=>yaku(st.got[i]).map(([n,p])=>`${n}${p}`).join('・')||'役なし';
        v('opl').textContent=`${ctx.players[op].nm} の手札 ${st.hand[op].length}枚 ・ ${yk(op)}`;
        v('opp').innerHTML=st.hand[op].map(id=>spect?card(id):`<span class="hf back"></span>`).join('');
        v('ogot').innerHTML=st.got[op].map(id=>card(id)).join('');
        v('field').innerHTML=st.field.map(id=>card(id,sel!=null&&Math.floor(id/4)===Math.floor(sel/4)?' can':'')).join('');
        v('info').innerHTML=`${st.month+1}/${st.months}月 ・ 山 ${st.deck.length}枚${st.last?` ・ 直前：${ctx.players[st.last.s].nm} が ${MONTHS[Math.floor(st.last.c/4)]}を出し${st.last.d!=null?`、山から${MONTHS[Math.floor(st.last.d/4)]}`:''}`:''}`;
        v('mgot').innerHTML=st.got[me].map(id=>card(id)).join('')+`<div class="hfl" style="width:100%">${spect?ctx.players[me].nm+'：':''}${yk(me)}</div>`;
        const can=ctx.canAct&&st.stage==='play';
        v('hand').innerHTML=st.hand[me].map(id=>card(id,(can?' can':'')+(sel===id?' sel':''))).join('');
        v('act').innerHTML=ctx.canAct&&st.stage==='koi'?`<button type="button" class="main" data-a="stop">勝負（${score(st.got[me])}点で上がる）</button><button type="button" data-a="koi">こいこい</button>`:ctx.canAct&&st.stage==='next'?`<button type="button" class="main" data-a="next">次の月へ</button>`:sel!=null?'<span class="hfl">場の光っている札から、取る札を選んでください</span>':'';
      }};
    },
  };
})());
