/* 囲碁（9路盤）：1人目が黒（先手）、2人目が白（コミ6目半）。2人続けてパスで終局し、石と地を数える（中国ルール風） */
Arena.register((()=>{
  const S=9,N=S*S,KOMI=6.5;
  const nb=i=>{const r=Math.floor(i/S),c=i%S,o=[];if(r)o.push(i-S);if(r<S-1)o.push(i+S);if(c)o.push(i-1);if(c<S-1)o.push(i+1);return o};
  const NB=[...Array(N).keys()].map(nb);
  function group(b,i){const col=b[i],seen=new Set([i]),st=[i],libs=new Set();while(st.length){const k=st.pop();for(const j of NB[k]){if(b[j]===0)libs.add(j);else if(b[j]===col&&!seen.has(j)){seen.add(j);st.push(j)}}}return{stones:[...seen],libs}}
  // 石を置く（1=黒 2=白）。置けなければ null
  function play(b,i,col,prev){if(b[i])return null;const nbd=[...b];nbd[i]=col;let cap=0;
    for(const j of NB[i])if(nbd[j]===3-col){const g=group(nbd,j);if(!g.libs.size){g.stones.forEach(k=>nbd[k]=0);cap+=g.stones.length}}
    if(!group(nbd,i).libs.size)return null;// 自殺手
    if(prev&&nbd.join('')===prev)return null;// コウ
    return{b:nbd,cap}}
  function score(b){let bl=0,wh=0;const seen=new Set();
    for(let i=0;i<N;i++){if(b[i]===1)bl++;else if(b[i]===2)wh++;else if(!seen.has(i)){const reg=[i],st=[i],bd=new Set();seen.add(i);while(st.length){const k=st.pop();for(const j of NB[k]){if(b[j]===0&&!seen.has(j)){seen.add(j);reg.push(j);st.push(j)}else if(b[j])bd.add(b[j])}}if(bd.size===1){if(bd.has(1))bl+=reg.length;else wh+=reg.length}}}
    return{bl,wh:wh+KOMI}}
  const eyeOf=(b,i,col)=>NB[i].every(j=>b[j]===col);
  return{
    id:'go',name:'囲碁（9路盤）',icon:'⚫',min:2,max:2,cpuDelay:500,
    howto:['自分の番に、盤の交点（線が交わるところ）をタップすると石を置けます。1人目が黒、2人目が白','相手の石を囲んで逃げ道（呼吸点）をなくすと取れます。打てない場所をタップしても何も起きません','打つところがなくなったら「パス」。2人続けてパスすると終局です','上の数え（石＋囲んだ地）が多いほうが勝ち。白には6目半が足されます'],
    desc:'9路盤で陣地を囲み合う。2人続けてパスで終局',
    rules:`<p>1人目が黒（先手）、2人目が白。9路盤で交互に石を置き、囲んだ相手の石は取れます。</p><ul><li>自殺手（置いた石がすぐ取られる形）と、すぐ取り返すコウは打てません</li><li>2人続けてパスすると終局。盤上の自分の石＋自分だけが囲んだ空きマスの数で比べます（白にはコミ6目半）</li><li>死んでいる石は自動では取り除かないので、取れる石は取ってから終わりましょう。200手で強制終局</li></ul>`,
    init(){return{b:Array(N).fill(0),cur:0,prev:null,pass:0,ply:0,end:null,last:-1,cap:[0,0]}},
    turn(st){return st.end?-1:st.cur},
    check(st,s,m){if(!m)return false;if(m.pass)return true;return Number.isInteger(m.p)&&m.p>=0&&m.p<N&&!!play(st.b,m.p,s+1,st.prev)},
    apply(st,s,m){
      if(m.pass){st.pass++;st.last=-1}else{const r=play(st.b,m.p,s+1,st.prev);if(!r)return;st.prev=st.b.join('');st.b=r.b;st.cap[s]+=r.cap;st.pass=0;st.last=m.p}
      st.cur=1-s;st.ply++;
      if(st.pass>=2||st.ply>=200){const sc=score(st.b);st.end={sc,w:sc.bl>sc.wh?0:1}}
    },
    cpu(st,s,rnd){const col=s+1,opp=3-col;let best=null,bv=-1e9;
      for(let i=0;i<N;i++){if(st.b[i]||eyeOf(st.b,i,col))continue;const r=play(st.b,i,col,st.prev);if(!r)continue;
        let v=r.cap*30;const g=group(r.b,i);if(g.libs.size===1)v-=25+g.stones.length*8;
        for(const j of NB[i]){if(st.b[j]===opp){const og=group(r.b,j);if(og.libs.size===1)v+=12+og.stones.length*4}if(st.b[j]===col){const mg=group(st.b,j);if(mg.libs.size===1)v+=18}}
        const rr=Math.floor(i/S),cc=i%S,edge=Math.min(rr,cc,S-1-rr,S-1-cc);v+=edge===0?-6:edge===1?2:edge===2?5:3;
        if(st.b.some(x=>x))v+=NB[i].filter(j=>st.b[j]).length*1.5;
        v+=rnd()*6;if(v>bv){bv=v;best=i}}
      if(best==null||(st.ply>60&&bv<1))return{pass:true};return{p:best}},
    result(st){const{sc,w}=st.end;return{winner:w,share:w===0?[1,0]:[0,1],text:`黒 ${sc.bl}目 ・ 白 ${sc.wh}目（コミ${KOMI}込み）`}},
    seatInfo(st,i){return `${i?'白':'黒'} ・ アゲハマ ${st.cap[i]}`},
    statusText(st){if(st.end)return '終局';const sc=score(st.b);return `${st.ply+1}手目${st.pass?' ・ 相手はパス':''} ・ いまの数え：黒${sc.bl} 白${sc.wh}`},
    view(el){
      el.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><svg viewBox="0 0 100 100" style="width:min(100%,400px);background:#e0b060;border-radius:6px;touch-action:manipulation" data-v="b"></svg><div data-v="act"></div></div>`;
      const svg=el.querySelector('svg'),act=el.querySelector('[data-v="act"]');let ctxRef=null,sig='';
      const P=k=>6+k*11;
      svg.addEventListener('click',e=>{if(!ctxRef||!ctxRef.canAct)return;const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;const c=Math.round((x-6)/11),rr=Math.round((y-6)/11);if(c<0||c>=S||rr<0||rr>=S)return;ctxRef.act({p:rr*S+c})});
      act.addEventListener('click',e=>{if(e.target.closest('[data-pass]')&&ctxRef&&ctxRef.canAct)ctxRef.act({pass:true})});
      return{render(st,ctx){ctxRef=ctx;const s=JSON.stringify([st.b,ctx.canAct,st.last]);if(s===sig)return;sig=s;
        let h='';for(let k=0;k<S;k++){h+=`<line x1="${P(0)}" y1="${P(k)}" x2="${P(8)}" y2="${P(k)}" stroke="#3a2a10" stroke-width=".4"/><line x1="${P(k)}" y1="${P(0)}" x2="${P(k)}" y2="${P(8)}" stroke="#3a2a10" stroke-width=".4"/>`}
        for(const[a,b]of[[2,2],[2,6],[6,2],[6,6],[4,4]])h+=`<circle cx="${P(b)}" cy="${P(a)}" r=".9" fill="#3a2a10"/>`;
        st.b.forEach((v,i)=>{if(!v)return;const r=Math.floor(i/S),c=i%S;h+=`<circle cx="${P(c)}" cy="${P(r)}" r="5" fill="${v===1?'#111':'#f6f6f0'}" stroke="#000" stroke-width=".3"/>`;if(i===st.last)h+=`<circle cx="${P(c)}" cy="${P(r)}" r="1.6" fill="${v===1?'#f6f6f0':'#111'}"/>`});
        svg.innerHTML=h;act.innerHTML=ctx.canAct?`<button type="button" data-pass>パス</button>`:'';try{Fx.sound('tick')}catch(e){}}};
    },
  };
})());
