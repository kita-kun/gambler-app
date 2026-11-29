/* かるた（このアプリのオリジナル「カジノいろはかるた」）：読み札が少しずつ表示されるので、合う取り札を早い者勝ちで取る。お手つきはその札の間お休み */
Arena.register((()=>{
  const CARDS=[
    ['い','いちかばちか　ルーレットの　赤と黒','🎡'],['ろ','ろうそくの　灯りで数える　夜の札','🕯️'],['は','花札の　月がまるくて　芒照る','🌕'],
    ['に','逃げるより　降りる勇気が　勝ちを呼ぶ','🏃'],['ほ','ほしいのは　あと一枚の　ハートのエース','♥️'],['へ','へそくりを　にぎりしめては　ルーレット','👛'],
    ['と','捕らぬ狸の　皮算用は　ほどほどに','🦝'],['ち','チップの山も　崩れるときは　いっしゅんで','🪙'],['り','リーチきて　胸が鳴るよ　スロット台','🎰'],
    ['ぬ','ぬか喜び　ゾロ目と思えば　ヒフミかな','🎲'],['る','ルールを守って　楽しく遊ぼう　カジノの夜','📜'],['を','乙女座の　星に願った　七並べ','⭐'],
    ['わ','笑う門には　福来たる　大当たり','🎉'],['か','回転の　はやさにくらむ　ルーレット','🌀'],['よ','夜ふけまで　双六すすみ　ふりだしへ','🎯'],
    ['た','大穴の　馬がくるくる　ゴール前','🐎'],['れ','冷静に　読みあう将棋　王手かな','☗'],['そ','揃った揃った　ベルが三つで　鐘が鳴る','🔔'],
    ['つ','月見酒　盃ならべて　こいこいだ','🍶'],['ね','寝る前に　もう一勝負と　また明日','😴']];
  const ROUNDS=12,CPS=6;// 1秒に読む文字数
  return{
    id:'karuta',name:'かるた',icon:'📜',min:2,max:4,simTimeout:22000,
    howto:['上の白い枠に、読み札が1文字ずつ出てきます','読み札の最初の文字と同じひらがなの取り札を、だれよりも早くタップ！','違う札を取ると「お手つき」。その1枚の間はタップできなくなります','12枚読んだら終わり。取った枚数がいちばん多い人の勝ち'],
    desc:'オリジナル「カジノいろはかるた」。読み札に合う札を早い者勝ちで取る',
    rules:`<p>このアプリのオリジナル「カジノいろはかるた」（20枚）で遊びます。</p><ul><li>読み札が1文字ずつ表示されます。読み札の最初の文字と同じ取り札を、だれよりも早くタップ</li><li>違う札を取ると「お手つき」で、その札の間はお休み</li><li>12枚読んだら終わり。取った枚数がいちばん多い人の勝ち（同じ枚数なら分け合い）</li></ul>`,
    init(n,rnd){const order=[...Array(CARDS.length).keys()];for(let i=order.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      const field=[...Array(CARDS.length).keys()];return{n,order,field,round:0,got:Array(n).fill(0),lock:Array(n).fill(-1),last:null,mine:Array.from({length:n},()=>[])}},
    turn(st){return st.round>=ROUNDS||!st.field.length?-1:-2},
    check(st,s,m){return s>=0&&!!m&&m.t==='grab'&&st.field.includes(m.c)&&st.lock[s]!==st.round},
    apply(st,s,m){
      const cur=st.order[st.round];
      if(s<0){st.field=st.field.filter(c=>c!==cur);st.last={s:-1,c:cur};st.round++;return}
      if(m.c===cur){st.field=st.field.filter(c=>c!==cur);st.got[s]++;st.mine[s].push(cur);st.last={s,c:cur};st.round++}
      else{st.lock[s]=st.round;st.last={s,c:m.c,miss:true}}
    },
    simCpu(st,rnd,players){const cpus=players.map((p,i)=>p.cpu&&st.lock[i]!==st.round?i:-1).filter(i=>i>=0);if(!cpus.length)return null;
      const s=cpus[Math.floor(rnd()*cpus.length)],cur=st.order[st.round];const wrong=rnd()<.1;let c=cur;
      if(wrong){const others=st.field.filter(x=>x!==cur);if(others.length)c=others[Math.floor(rnd()*others.length)]}
      return{s,m:{t:'grab',c},ms:2200+rnd()*3800}},
    result(st){const mx=Math.max(...st.got),ws=st.got.map((g,i)=>g===mx?i:-1).filter(i=>i>=0);return{winner:ws[0],share:st.got.map(g=>g===mx?1/ws.length:0),text:`取った札：${st.got.join(' ・ ')}${ws.length>1?'（同点で山分け）':''}`}},
    seatInfo(st,i){return `取った札 ${st.got[i]}枚${st.lock[i]===st.round?' ・ お手つき':''}`},
    statusText(st){return `${Math.min(st.round+1,ROUNDS)}/${ROUNDS}枚目`},
    view(el){
      el.innerHTML=`<style>.kr-read{min-height:52px;text-align:center;font:700 clamp(16px,4vw,22px) serif;letter-spacing:.06em;background:#f7f0dc;color:#2a1a0a;border-radius:10px;padding:8px 10px;border:2px solid #8a6a3a}
.kr-f{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:6px;margin-top:8px}
.kr-f button{all:unset;cursor:pointer;aspect-ratio:3/4;background:#fffaf0;border:2px solid #8a6a3a;border-radius:6px;display:grid;place-items:center;grid-template-rows:auto auto;color:#7a1010;box-shadow:0 2px 4px rgba(0,0,0,.35)}
.kr-f button b{font:900 clamp(22px,6vw,30px) serif}.kr-f button span{font-size:20px}.kr-f button:disabled{opacity:.5;cursor:default}.kr-f .miss{background:#ffd0c8}.kr-last{text-align:center;font-size:12px;opacity:.85;margin-top:4px}</style>
        <div class="kr-read" data-v="read"></div><div class="kr-last" data-v="last"></div><div class="kr-f" data-v="f"></div>`;
      const v=k=>el.querySelector(`[data-v="${k}"]`);let ctxRef=null,stRef=null,sig='',t0=0,round=-1,raf=0;
      v('f').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b&&ctxRef&&ctxRef.canAct)ctxRef.act({t:'grab',c:+b.dataset.c})});
      const tick=()=>{if(!el.isConnected)return;const st=stRef;if(st&&st.round<ROUNDS&&st.field.length){const txt=CARDS[st.order[st.round]][1],n=Math.min(txt.length,Math.floor((performance.now()-t0)/1000*CPS));v('read').textContent=txt.slice(0,n)||'……'}raf=requestAnimationFrame(tick)};
      return{render(st,ctx){ctxRef=ctx;stRef=st;if(st.round!==round){round=st.round;t0=performance.now();try{Fx.sound('tick')}catch(e){}}if(!raf)tick();
        const s=JSON.stringify([st.field,st.round,ctx.canAct,st.last]);if(s===sig)return;sig=s;
        const L=st.last;v('last').innerHTML=L?(L.s<0?`だれも取れず「${CARDS[L.c][0]}」`:L.miss?`${ctx.players[L.s].nm} がお手つき！`:`${ctx.players[L.s].nm} が「${CARDS[L.c][0]}」を取った！`):'読み札に合う札をタップ';
        v('f').innerHTML=st.field.map(c=>`<button type="button" data-c="${c}"${ctx.canAct?'':' disabled'}><b>${CARDS[c][0]}</b><span>${CARDS[c][2]}</span></button>`).join('');
        if(st.round>=ROUNDS)v('read').textContent='おしまい'}};
    },
  };
})());
