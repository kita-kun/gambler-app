/* 双六：サイコロを振ってゴール（36マス目）をめざす。止まったマスの指示に従う。ぴったりでなければはね返る */
Arena.register((()=>{
  const GOAL=36;
  const EV={3:['2マス進む',2],6:['1回休み','rest'],8:['もう1回','again'],10:['4マス戻る',-4],13:['3マス進む',3],15:['1回休み','rest'],17:['6マス戻る',-6],20:['もう1回','again'],22:['5マス進む',5],25:['10マス戻る',-10],28:['3マス進む',3],30:['1回休み','rest'],32:['ふりだしに戻る','start'],34:['2マス戻る',-2]};
  const COLORS=['#ff5a5a','#5aa8ff','#7dff7a','#ffd75a','#ff7ad9','#ffffff'];
  const SHARE={2:[1,0],3:[.7,.3,0],4:[.6,.3,.1,0]};
  function next(st){for(let k=0;k<st.n*2;k++){st.cur=(st.cur+1)%st.n;if(st.rest[st.cur]>0){st.rest[st.cur]--;st.msg.unshift(`${st.names[st.cur]} は1回休み`);continue}return}}
  return{
    id:'sugoroku',name:'双六',icon:'🎯',min:2,max:4,cpuDelay:900,
    howto:['自分の番になったら「🎲 サイコロを振る」を押すだけ。駒は自動で進みます','止まったマスの色で何が起きるかわかります：緑＝進む、赤＝戻る、紫＝休み・もう1回、濃い赤＝ふりだし','ゴール（36マス目）はぴったりの目で。多すぎた分は戻ります','だれかがゴールした時点で終わり。順位で取り分が決まります'],
    desc:'サイコロでゴールをめざす。止まったマスで進む・戻る・休み',
    rules:`<p>順番にサイコロを振り、36マス目のゴールをめざします。</p><ul><li>止まったマスの指示（進む・戻る・1回休み・もう1回・ふりだしに戻る）に従います</li><li>ゴールはぴったりの目で。多い分ははね返ります</li><li>だれかがゴールしたら終了。残りはゴールに近い順の順位</li><li>取り分：2人なら1位が全部、3人なら70%・30%、4人なら60%・30%・10%</li></ul>`,
    init(n,rnd,M){return{n,pos:Array(n).fill(0),rest:Array(n).fill(0),cur:0,last:null,win:-1,msg:[],names:M.players.map(p=>p.nm)}},
    turn(st){return st.win>=0?-1:st.cur},
    check(st,s,m){return m&&m.t==='roll'},
    apply(st,s,m,rnd){
      const d=1+Math.floor(rnd()*6);let p=st.pos[s]+d;if(p>GOAL)p=GOAL-(p-GOAL);
      let line=`${st.names[s]}：${d}の目 → ${p}マス目`,again=false;
      const e=EV[p];
      if(e){line+=`「${e[0]}」`;if(typeof e[1]==='number')p=Math.max(0,Math.min(GOAL,p+e[1]));else if(e[1]==='rest')st.rest[s]=1;else if(e[1]==='again')again=true;else if(e[1]==='start')p=0}
      st.pos[s]=p;st.last={s,d};st.msg.unshift(line);st.msg=st.msg.slice(0,4);
      if(p===GOAL){st.win=s;st.msg.unshift(`🏁 ${st.names[s]} がゴール！`);return}
      if(!again)next(st);
    },
    cpu(){return{t:'roll'}},
    result(st){const order=[...Array(st.n).keys()].sort((a,b)=>st.pos[b]-st.pos[a]+(a===st.win?-1000:b===st.win?1000:0));const sh=Array(st.n).fill(0);(SHARE[st.n]||SHARE[4]).forEach((v,k)=>{if(order[k]!=null)sh[order[k]]=v});
      return{winner:st.win,share:sh,text:`順位：${order.map((i,k)=>`${k+1}位 ${st.names[i]}`).join(' ・ ')}`}},
    seatInfo(st,i){return `${st.pos[i]}マス目${st.rest[i]?' ・ 休み':''}`},
    statusText(st){return st.msg[0]||''},
    view(el){
      el.innerHTML=`<div style="display:flex;flex-direction:column;gap:8px;align-items:center"><canvas width="560" height="330" style="width:100%;max-width:560px;border-radius:12px;background:#f3e6c4"></canvas><div data-v="act"></div><div data-v="log" style="font-size:12px;opacity:.85;text-align:center"></div></div>`;
      const cv=el.querySelector('canvas'),g=cv.getContext('2d');let ctxRef=null,sig='',anim={};
      el.addEventListener('click',e=>{if(e.target.closest('[data-roll]')&&ctxRef)ctxRef.act({t:'roll'})});
      // マスの位置（蛇行）
      const cell=i=>{const row=Math.floor(i/9),col=i%9,x=row%2?8-col:col;return[34+x*61,40+row*62]};
      function draw(st){
        g.fillStyle='#f3e6c4';g.fillRect(0,0,560,330);
        g.strokeStyle='#b89a62';g.lineWidth=6;g.beginPath();for(let i=0;i<=GOAL;i++){const[x,y]=cell(i);i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
        for(let i=0;i<=GOAL;i++){const[x,y]=cell(i);const e=EV[i];
          g.fillStyle=i===0?'#9fd8ff':i===GOAL?'#ffd75a':e?(typeof e[1]==='number'?(e[1]>0?'#b8f0a8':'#ffb0a0'):e[1]==='start'?'#ff7a6a':'#e0c8ff'):'#fffaf0';
          g.beginPath();g.arc(x,y,24,0,7);g.fill();g.strokeStyle='#8a6a3a';g.lineWidth=2;g.stroke();
          g.fillStyle='#3a2a14';g.font='700 11px sans-serif';g.textAlign='center';g.fillText(i===0?'スタート':i===GOAL?'ゴール':i,x,y-6);
          if(e){g.font='700 9px sans-serif';g.fillText(e[0].replace('マス',''),x,y+8)}}
        st.pos.forEach((p,i)=>{const[x,y]=cell(p),k=st.pos.slice(0,i).filter(q=>q===p).length;g.fillStyle=COLORS[i];g.beginPath();g.arc(x-10+k*10,y+14,8,0,7);g.fill();g.strokeStyle='#222';g.lineWidth=2;g.stroke();g.fillStyle='#111';g.font='900 9px sans-serif';g.fillText(i+1,x-10+k*10,y+17)});
        if(st.last){g.fillStyle='rgba(0,0,0,.65)';g.fillRect(470,280,80,42);g.fillStyle='#fff';g.font='900 30px sans-serif';g.fillText(['','⚀','⚁','⚂','⚃','⚄','⚅'][st.last.d],510,312)}
      }
      return{render(st,ctx){ctxRef=ctx;const s=JSON.stringify([st.pos,st.cur,ctx.canAct,st.msg[0]]);if(s===sig)return;sig=s;draw(st);
        el.querySelector('[data-v="act"]').innerHTML=ctx.canAct?`<button type="button" class="main" data-roll style="min-height:44px;font-size:16px">🎲 サイコロを振る</button>`:'';
        el.querySelector('[data-v="log"]').innerHTML=st.msg.map(x=>`<div>${x}</div>`).join('')+`<div style="margin-top:4px">${ctx.players.map((p,i)=>`<span style="color:${COLORS[i]};text-shadow:0 0 2px #000">●</span>${p.nm}`).join(' ')}</div>`;
        try{Fx.sound('tick')}catch(e){}}};
    },
  };
})());
