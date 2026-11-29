/* 地下労働：チップが尽きたら働いて稼ぐ。3つの作業（掘削・積み上げ・仕分け）は1シフト30秒前後で、成績に応じて日当（チップ）が出る。
   2D の地下労働ページと 3D の地下労働施設で共用 */
const Labor=(()=>{
  const {fmt,esc,ls}=Casino;
  const JOBS=[
    {id:'dig',name:'掘削作業',icon:'⛏️',desc:'岩壁をツルハシで掘る。連打しすぎるとへばるので、リズムよく。たまにお宝が出る',how:'タップ / クリック / スペースキーで掘る',wage:'10cmごとに2チップ',time:30},
    {id:'stack',name:'積み上げ作業',icon:'🧱',desc:'左右に動く資材を、下の段にぴったり重ねて積む。ずれた分は切り落とされる',how:'タップ / クリック / スペースキーで落とす',wage:'1段12チップ・ぴったりで+8',time:0},
    {id:'sort',name:'仕分け作業',icon:'📦',desc:'流れてくる荷物を左右の箱へ。途中で班長がルールを変えるので注意',how:'画面の左右をタップ / ←→キー',wage:'正解1個8チップ・間違い−10',time:30},
  ];
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
  function stats(){let s=ls.get('labor-stats');if(!s||typeof s!=='object')s={};if(s.day!==today()){s.day=today();s.earned=0;s.shifts=0}s.best=s.best||{};s.total=s.total||0;return s}
  const save=s=>ls.set('labor-stats',s);

  const css=`.lb{display:flex;flex-direction:column;gap:10px}
.lb-head{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px}
.lb-head b{font:900 18px "Zen Kaku Gothic New",sans-serif;color:#e9d9a8}.lb-head span{font-size:13px;color:#b9b0a0}
.lb-jobs{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
.lb-job{text-align:left;font:inherit;color:inherit;background:#2a2723;border:1px solid #5a5246;border-radius:12px;padding:10px 12px;cursor:pointer;display:flex;flex-direction:column;gap:4px}
.lb-job:hover{border-color:#e0b84a}.lb-job b{font-size:16px}.lb-job small{color:#b9b0a0;font-size:12px;line-height:1.5}.lb-job em{font-style:normal;color:#e0b84a;font-size:12px;font-weight:700}
.lb-play{display:flex;flex-direction:column;gap:6px;align-items:center}
.lb-bar{display:flex;gap:14px;justify-content:center;font-weight:900;font-variant-numeric:tabular-nums;font-size:15px}.lb-bar .w{color:#7dff9a}
.lb-cv{width:100%;max-width:420px;aspect-ratio:7/6;border-radius:12px;border:2px solid #5a5246;background:#1b1916;touch-action:manipulation;cursor:pointer;display:block}
.lb-play button,.lb-res button{font:inherit;font-weight:700;min-height:38px;padding:0 16px;border-radius:19px;border:1px solid #e0b84a;background:rgba(224,184,74,.15);color:inherit;cursor:pointer}
.lb-res{text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center}.lb-res .big{font:900 28px "Playfair Display",Georgia,serif;color:#7dff9a}
.lb-hide{display:none!important}
.lb-ov{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.72);display:grid;place-items:center;padding:16px}
.lb-dlg{width:min(420px,100%);background:#1d1a16;border:2px solid #e0b84a;border-radius:18px;padding:18px;color:#efe6d0;text-align:center;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.lb-dlg .who{font-weight:900;color:#e0b84a}.lb-dlg .say{font:700 17px "Zen Kaku Gothic New",sans-serif;line-height:1.6}.lb-dlg .lb-amt{font:900 30px "Playfair Display",Georgia,serif;color:#7dff9a}
.lb-dlg .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.lb-dlg button{font:inherit;font-weight:900;min-height:44px;padding:0 20px;border-radius:22px;border:1px solid #e0b84a;background:rgba(224,184,74,.15);color:inherit;cursor:pointer}
.lb-dlg button.main{background:#e0b84a;color:#1c1405}.lb-dice{font-size:64px;line-height:1;letter-spacing:.1em;min-height:70px}`;
  if(!document.getElementById('lbcss')){const st=document.createElement('style');st.id='lbcss';st.textContent=css;document.head.appendChild(st)}

  /* ---- ミニゲーム ---- */
  const CW=420,CH=360;
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
  const snd=n=>{try{typeof Fx!=='undefined'&&Fx.sound(n)}catch(e){}};

  // 掘削：スタミナ制。リズムよく掘ると深く掘れる
  function dig(){
    let depth=0,stam=100,stun=0,last=0,combo=0,bonus=0,shake=0,msg='',msgT=0,chips=[];
    return{
      wage:()=>Math.floor(depth/10)*2+bonus,
      input(){const now=performance.now();if(stun>0){msg='へばってる…';msgT=.6;return}
        if(stam<8){stun=1.3;msg='へばった！ 少し休め';msgT=1.3;snd('lose');return}
        const iv=now-last;last=now;combo=iv>150&&iv<420?Math.min(10,combo+1):0;
        stam-=9;depth+=5+combo*.6;shake=.12;snd('tick');
        for(let k=0;k<4;k++)chips.push({x:210+(Math.random()-.5)*80,y:180+(Math.random()-.5)*60,vx:(Math.random()-.5)*160,vy:-60-Math.random()*120,t:.6});
        if(Math.random()<.035){const b=[20,30,50,100][Math.floor(Math.pow(Math.random(),2)*4)];bonus+=b;msg=`お宝発見！ 古いコイン +${b}`;msgT=1.6;snd('coin')}},
      step(dt){stam=Math.min(100,stam+dt*(stun>0?40:28));if(stun>0)stun-=dt;shake=Math.max(0,shake-dt);msgT-=dt;chips.forEach(c=>{c.x+=c.vx*dt;c.y+=c.vy*dt;c.vy+=500*dt;c.t-=dt});chips=chips.filter(c=>c.t>0)},
      draw(g){
        g.fillStyle='#2b241d';g.fillRect(0,0,CW,CH);
        const sx=(Math.random()-.5)*shake*30;
        // 岩壁
        g.save();g.translate(sx,0);
        for(let y=0;y<CH;y+=30)for(let x=(y/30)%2*25;x<CW;x+=50){g.fillStyle=`hsl(28,14%,${22+((x*7+y*3)%9)}%)`;rr(g,x+1,y+1,48,28,6);g.fill()}
        // 掘った穴
        const r=Math.min(150,30+depth*.25);const gr=g.createRadialGradient(210,190,r*.2,210,190,r);gr.addColorStop(0,'#000');gr.addColorStop(1,'rgba(0,0,0,.2)');g.fillStyle=gr;g.beginPath();g.ellipse(210,190,r,r*.8,0,0,7);g.fill();
        g.restore();
        chips.forEach(c=>{g.fillStyle='#8a7a62';g.fillRect(c.x,c.y,5,5)});
        // ツルハシ
        const sw=last&&performance.now()-last<140?-.9:.2;g.save();g.translate(330,250);g.rotate(sw);g.fillStyle='#7a5a32';g.fillRect(-5,-90,10,110);g.fillStyle='#aab';g.beginPath();g.moveTo(-50,-90);g.quadraticCurveTo(0,-120,50,-90);g.lineTo(0,-98);g.closePath();g.fill();g.restore();
        // メーター
        g.fillStyle='rgba(0,0,0,.6)';rr(g,12,12,170,58,10);g.fill();
        g.fillStyle='#e9d9a8';g.font='900 22px sans-serif';g.textAlign='left';g.fillText(`${(depth/100).toFixed(2)} m`,24,40);
        g.fillStyle='#444';rr(g,24,50,146,10,5);g.fill();g.fillStyle=stun>0?'#ff6a5a':stam<25?'#ffb34a':'#7dff9a';rr(g,24,50,146*stam/100,10,5);g.fill();
        g.fillStyle='#b9b0a0';g.font='700 11px sans-serif';g.fillText('スタミナ',120,40);
        if(combo>2){g.fillStyle='#ffd75a';g.font='900 18px sans-serif';g.textAlign='right';g.fillText(`リズム ×${combo}`,CW-16,34)}
        if(msgT>0){g.fillStyle='rgba(0,0,0,.7)';rr(g,60,CH-70,300,40,12);g.fill();g.fillStyle='#fff';g.font='900 17px sans-serif';g.textAlign='center';g.fillText(msg,210,CH-44)}
      }};
  }
  // 積み上げ：ずれた分は切り落とし。外したら終わり
  function stack(){
    const BH=22;let tower=[{x:110,w:200}],cur={x:0,w:200,dir:1},speed=150,over=false,perfect=0,cut=[],cam=0,msg='',msgT=0;
    const top=()=>tower[tower.length-1];
    return{
      wage:()=>(tower.length-1)*12+perfect*8,
      done:()=>over,
      input(){if(over)return;const t=top(),l=Math.max(cur.x,t.x),r=Math.min(cur.x+cur.w,t.x+t.w);
        if(r-l<=0){over=true;cut.push({x:cur.x,w:cur.w,y:tower.length,vy:0});msg='崩れた！ 作業終了';msgT=3;snd('lose');return}
        if(Math.abs(cur.x-t.x)<5){cur.x=t.x;perfect++;msg='ぴったり！ +8';msgT=.8;snd('win')}
        else{const off=cur.x<t.x?{x:cur.x,w:t.x-cur.x}:{x:r,w:cur.x+cur.w-r};cut.push({...off,y:tower.length,vy:0});cur.x=l;cur.w=r-l;snd('tick')}
        tower.push({x:cur.x,w:cur.w});cur={x:tower.length%2?-cur.w:CW,w:cur.w,dir:tower.length%2?1:-1};speed=Math.min(420,speed+14)},
      step(dt){if(!over){cur.x+=cur.dir*speed*dt;if(cur.x+cur.w>CW+20&&cur.dir>0)cur.dir=-1;if(cur.x<-20&&cur.dir<0)cur.dir=1}
        cut.forEach(c=>{c.vy+=600*dt;c.y-=c.vy*dt/BH});cut=cut.filter(c=>c.y>-20);
        const want=Math.max(0,tower.length-9)*BH;cam+=(want-cam)*Math.min(1,dt*5);msgT-=dt},
      draw(g){
        const gr=g.createLinearGradient(0,0,0,CH);gr.addColorStop(0,'#3a3530');gr.addColorStop(1,'#1d1a17');g.fillStyle=gr;g.fillRect(0,0,CW,CH);
        const Y=i=>CH-30-(i+1)*BH+cam;
        g.fillStyle='#4a4038';g.fillRect(0,CH-30+cam,CW,30);
        tower.forEach((b,i)=>{g.fillStyle=`hsl(${28+i*7%40},35%,${38+(i%2)*6}%)`;g.fillRect(b.x,Y(i),b.w,BH-2);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(b.x,Y(i),b.w,3)});
        cut.forEach(c=>{g.fillStyle='rgba(160,120,80,.7)';g.fillRect(c.x,Y(c.y),c.w,BH-2)});
        if(!over){g.fillStyle='#e0b84a';g.fillRect(cur.x,Y(tower.length),cur.w,BH-2);
          // クレーンのワイヤー
          g.strokeStyle='#777';g.beginPath();g.moveTo(cur.x+cur.w/2,0);g.lineTo(cur.x+cur.w/2,Y(tower.length));g.stroke()}
        g.fillStyle='rgba(0,0,0,.6)';rr(g,12,12,150,40,10);g.fill();g.fillStyle='#e9d9a8';g.font='900 20px sans-serif';g.textAlign='left';g.fillText(`${tower.length-1} 段`,24,40);
        if(msgT>0){g.fillStyle='rgba(0,0,0,.7)';rr(g,80,70,260,40,12);g.fill();g.fillStyle='#fff';g.font='900 17px sans-serif';g.textAlign='center';g.fillText(msg,210,96)}
      }};
  }
  // 仕分け：赤いもの／青いものを左右へ。15秒で班長がルールを入れ替える
  function sort(){
    const KINDS=[{n:'赤い缶',c:'#d8392f',s:'can',k:0},{n:'赤い箱',c:'#c0392b',s:'box',k:0},{n:'青い缶',c:'#2f6ad8',s:'can',k:1},{n:'青い箱',c:'#2b5cb8',s:'box',k:1}];
    let items=[],spawn=0,el=0,swap=false,ok=0,ng=0,miss=0,msg='赤 → 左　青 → 右',msgT=2.5,flash=null;
    const lane=x=>x<CW/2?0:1;
    return{
      wage:()=>Math.max(0,ok*8-ng*10-miss*4),
      input(x){const it=items.find(i=>!i.gone&&i.y>40);if(!it)return;const side=x==null?0:lane(x);
        const want=swap?1-it.k.k:it.k.k;it.gone=true;it.to=side;
        if(side===want){ok++;snd('coin');flash={c:'rgba(125,255,154,.25)',t:.15}}else{ng++;snd('lose');flash={c:'rgba(255,80,80,.3)',t:.25}}},
      key(k){this.input(k==='left'?0:CW)},
      step(dt){el+=dt;spawn-=dt;
        if(spawn<=0){items.push({k:KINDS[Math.floor(Math.random()*4)],y:-30,gone:false,to:0,x:CW/2});spawn=Math.max(.42,1-el*.02)}
        if(!swap&&el>=15){swap=true;msg='班長「ルール変更！ 赤 → 右　青 → 左」';msgT=3;snd('reach')}
        const sp=90+el*5;
        items.forEach(i=>{if(i.gone){i.x+=(i.to?1:-1)*500*dt;i.y+=60*dt}else{i.y+=sp*dt;if(i.y>CH-40){i.gone=true;i.to=2;miss++;flash={c:'rgba(255,180,60,.25)',t:.2}}}});
        items=items.filter(i=>i.x>-60&&i.x<CW+60&&i.y<CH+40);msgT-=dt;if(flash){flash.t-=dt;if(flash.t<=0)flash=null}},
      draw(g){
        g.fillStyle='#24211d';g.fillRect(0,0,CW,CH);
        // 箱
        const L=swap?'青':'赤',Rr=swap?'赤':'青';
        [[0,L],[1,Rr]].forEach(([s,t])=>{const x=s?CW-110:10;g.fillStyle='#6b5134';g.fillRect(x,CH-90,100,80);g.fillStyle=t==='赤'?'#d8392f':'#2f6ad8';g.fillRect(x+8,CH-82,84,18);g.fillStyle='#fff';g.font='900 14px sans-serif';g.textAlign='center';g.fillText(`${t}いもの`,x+50,CH-68)});
        // コンベア
        g.fillStyle='#3a3a3a';g.fillRect(CW/2-40,0,80,CH-40);g.strokeStyle='#555';for(let y=(el*120)%24;y<CH-40;y+=24){g.beginPath();g.moveTo(CW/2-40,y);g.lineTo(CW/2+40,y);g.stroke()}
        items.forEach(i=>{g.fillStyle=i.k.c;if(i.k.s==='can'){g.beginPath();g.ellipse(i.x,i.y,18,22,0,0,7);g.fill();g.fillStyle='rgba(255,255,255,.35)';g.fillRect(i.x-10,i.y-14,5,26)}else{g.fillRect(i.x-20,i.y-18,40,36);g.strokeStyle='rgba(0,0,0,.4)';g.strokeRect(i.x-20,i.y-18,40,36)}});
        if(flash){g.fillStyle=flash.c;g.fillRect(0,0,CW,CH)}
        g.fillStyle='rgba(0,0,0,.6)';rr(g,12,12,140,52,10);g.fill();g.fillStyle='#7dff9a';g.font='900 15px sans-serif';g.textAlign='left';g.fillText(`正解 ${ok}`,24,34);g.fillStyle='#ff8a7a';g.fillText(`ミス ${ng+miss}`,24,54);
        g.fillStyle='rgba(255,255,255,.12)';g.font='900 46px sans-serif';g.textAlign='center';g.fillText('←',60,CH/2);g.fillText('→',CW-60,CH/2);
        if(msgT>0){g.fillStyle='rgba(0,0,0,.75)';rr(g,20,80,CW-40,40,12);g.fill();g.fillStyle='#ffd75a';g.font='900 16px sans-serif';g.textAlign='center';g.fillText(msg,CW/2,106)}
      }};
  }
  const MAKERS={dig,stack,sort};
  let session=0;// この来場で稼いだ日当（出るときに班長が勝負を持ちかける）

  /* ---- 班長の勝負：帰りぎわに、今回の稼ぎ全額で丁半を持ちかけてくる ---- */
  function offer(onDone){
    const amt=session;if(amt<=0){onDone&&onDone();return}
    if(document.pointerLockElement)document.exitPointerLock();
    const ov=document.createElement('div');ov.className='lb-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
    const D=['','⚀','⚁','⚂','⚃','⚄','⚅'];
    const close=()=>{ov.remove();session=0;removeEventListener('keydown',stop,true);onDone&&onDone()};
    const stop=e=>{e.stopPropagation()};addEventListener('keydown',stop,true);
    const page=(html)=>{ov.innerHTML=`<div class="lb-dlg"><div class="who">👷 班長</div>${html}</div>`};
    page(`<div class="say">おう、もう上がりか。<br>どうだ、今日の稼ぎ全部で、ひと勝負していかないか？</div>
      <div class="lb-amt">${fmt(amt)}</div><div style="font-size:13px;opacity:.8">丁（偶数）か半（奇数）か。当たれば日当は2倍だ</div>
      <div class="row"><button type="button" class="main" data-g="yes">勝負する</button><button type="button" data-g="no">断って帰る</button></div>`);
    document.body.appendChild(ov);
    ov.addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;const g=b.dataset.g;
      if(g==='no'){page(`<div class="say">……ふん、つまらん奴だ。<br>まあいい、気をつけて上がれよ。</div><div class="row"><button type="button" class="main" data-g="end">カジノへ戻る</button></div>`);return}
      if(g==='end'){close();return}
      if(g==='yes'){page(`<div class="say">よし。壺を振るぞ。<br>丁か、半か。</div><div class="lb-dice">🏺</div><div class="row"><button type="button" class="main" data-g="cho">丁（偶数）</button><button type="button" data-g="han">半（奇数）</button></div>`);return}
      if(g==='cho'||g==='han'){
        // 班長が8割勝つ（画面には出さない）
        const win=Math.random()<.2,wantEven=(g==='cho')===win;let a,b2;do{a=1+Math.floor(Math.random()*6);b2=1+Math.floor(Math.random()*6)}while(((a+b2)%2===0)!==wantEven);
        page(`<div class="say">勝負……！</div><div class="lb-dice" data-d>⚀⚀</div>`);
        const el=ov.querySelector('[data-d]');let k=0;const iv=setInterval(()=>{el.textContent=D[1+Math.floor(Math.random()*6)]+D[1+Math.floor(Math.random()*6)];snd('tick');if(++k>14){clearInterval(iv);el.textContent=D[a]+D[b2];
          const sum=a+b2,res=sum%2===0?'丁':'半';
          if(win){Casino.add(amt);snd('win');const s=stats();s.earned+=amt;save(s);
            page(`<div class="lb-dice">${D[a]}${D[b2]}</div><div class="say">${a}・${b2} の${res}……<br>ちっ、持ってるな。持っていけ。</div><div class="lb-amt">+${fmt(amt)}</div><div style="font-size:13px;opacity:.8">日当が2倍の ${fmt(amt*2)} になりました</div><div class="row"><button type="button" class="main" data-g="end">カジノへ戻る</button></div>`);
            try{typeof Fx!=='undefined'&&Fx.win({net:amt,stake:amt,label:'班長に勝った！'})}catch(e){}}
          else{const lose=Math.min(amt,Casino.chips());Casino.add(-lose);snd('lose');const s=stats();s.earned=Math.max(0,s.earned-amt);save(s);
            page(`<div class="lb-dice">${D[a]}${D[b2]}</div><div class="say">${a}・${b2} の${res}。<br>残念だったな。今日の稼ぎは、全部いただいておく。</div><div class="lb-amt" style="color:#ff8a7a">−${fmt(lose)}</div><div class="row"><button type="button" class="main" data-g="end">カジノへ戻る</button></div>`)}
        }},90)}
    });
  }

  function mount(el,{onMsg,onPay,only}={}){
    let game=null,job=null,left=0,raf=0;
    el.innerHTML=`<div class="lb">
      <div class="lb-head"><b>地下労働施設</b><span data-k="st"></span></div>
      <div class="lb-jobs" data-k="jobs"></div>
      <div class="lb-play lb-hide" data-k="play"><div class="lb-bar"><span data-k="name"></span><span data-k="time"></span><span class="w" data-k="wage"></span></div><canvas class="lb-cv" width="${CW}" height="${CH}" data-k="cv" aria-label="作業画面"></canvas><div style="font-size:12px;color:#b9b0a0" data-k="how"></div><button type="button" data-k="quit">作業をやめる（ここまでの日当をもらう）</button></div>
      <div class="lb-res lb-hide" data-k="res"></div></div>`;
    const q=k=>el.querySelector(`[data-k="${k}"]`);const cv=q('cv'),g=cv.getContext('2d');
    function paintHead(){const s=stats();q('st').textContent=`今日の稼ぎ ${fmt(s.earned)} ・ ${s.shifts}シフト`}
    function paintJobs(){const s=stats();q('jobs').innerHTML=JOBS.filter(j=>!only||j.id===only).map(j=>`<button type="button" class="lb-job" data-job="${j.id}"><b>${j.icon} ${j.name}</b><small>${esc(j.desc)}</small><em>${esc(j.wage)}${s.best[j.id]?` ・ 最高 ${fmt(s.best[j.id])}`:''}</em></button>`).join('')}
    function start(id){
      job=JOBS.find(j=>j.id===id);game=MAKERS[id]();left=job.time||999;
      q('jobs').classList.add('lb-hide');q('res').classList.add('lb-hide');q('play').classList.remove('lb-hide');
      q('name').textContent=`${job.icon} ${job.name}`;q('how').textContent=job.how;
      onMsg&&onMsg(`${job.name}を始めました`,job.how);
      let lt=performance.now();cancelAnimationFrame(raf);
      const loop=now=>{if(!el.isConnected){game=null;return}const dt=Math.min(.05,(now-lt)/1000);lt=now;if(!game)return;
        game.step(dt);if(job.time)left-=dt;game.draw(g);
        q('time').textContent=job.time?`のこり ${Math.max(0,Math.ceil(left))}秒`:'外したら終了';q('wage').textContent=`日当 ${fmt(game.wage())}`;
        if(left<=0||(game.done&&game.done()))return finish();
        raf=requestAnimationFrame(loop)};
      raf=requestAnimationFrame(loop);
    }
    function finish(){
      if(!game)return;const w=game.wage(),j=job;game=null;cancelAnimationFrame(raf);
      setTimeout(()=>{
        session+=w;const s=stats();s.earned+=w;s.shifts++;s.total+=w;const best=w>(s.best[j.id]||0);if(best)s.best[j.id]=w;save(s);
        if(w>0){Casino.add(w);snd('coin')}
        q('play').classList.add('lb-hide');const r=q('res');r.classList.remove('lb-hide');
        r.innerHTML=`<div>${j.icon} ${j.name} おつかれさん</div><div class="big">+${fmt(w)}</div><div style="font-size:13px;color:#b9b0a0">${best&&w>0?'自己ベスト！ ・ ':''}今日の稼ぎ ${fmt(s.earned)}</div><div style="display:flex;gap:8px"><button type="button" data-again="${j.id}">もう一度</button><button type="button" data-back>ほかの作業</button></div>`;
        paintHead();onPay&&onPay(w,j);onMsg&&onMsg(w>0?`日当 ${fmt(w)} チップを受け取りました`:'日当なし…',w>0?'カジノで取り返そう':'もう一度挑戦しよう',w>0?'win':'lose');
      },j.id==='stack'?700:0);
    }
    el.addEventListener('click',e=>{
      const b=e.target.closest('[data-job]');if(b)start(b.dataset.job);
      const a=e.target.closest('[data-again]');if(a)start(a.dataset.again);
      if(e.target.closest('[data-back]')){q('res').classList.add('lb-hide');q('jobs').classList.remove('lb-hide');paintJobs()}
      if(e.target.closest('[data-k="quit"]'))finish();
    });
    cv.addEventListener('pointerdown',e=>{if(!game)return;e.preventDefault();const r=cv.getBoundingClientRect();game.input((e.clientX-r.left)/r.width*CW)});
    const onKey=e=>{if(!el.isConnected){removeEventListener('keydown',onKey,true);return}if(!game)return;
      if(e.code==='Space'){e.preventDefault();e.stopPropagation();game.input(null)}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();game.key?game.key(e.key==='ArrowLeft'?'left':'right'):game.input(null)}};
    addEventListener('keydown',onKey,true);
    paintHead();paintJobs();
    if(only)start(only);
    return{start,busy:()=>!!game};
  }
  return{mount,JOBS,stats,offer,get session(){return session}};
})();
