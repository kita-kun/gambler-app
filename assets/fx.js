/* 当たり演出：金額のカウントアップ、コイン・紙吹雪、光と揺れ、効果音。単体で動く（ほかの部品に依存しない） */
const Fx=(()=>{
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let muted=false;try{muted=localStorage.getItem('fx-muted')==='1'}catch(e){}
  let ac=null;
  function audio(){if(muted)return null;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();return ac}catch(e){return null}}
  function tone(f,t0,d,type='sine',vol=.18,slide=0){
    const a=audio();if(!a)return;const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+t0;
    o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+d);
    o.connect(g).connect(a.destination);o.start(t);o.stop(t+d+.05);
  }
  const N=n=>440*Math.pow(2,(n-69)/12);
  const sounds={
    tick(){tone(1400,0,.05,'square',.05)},
    stop(){tone(180,0,.09,'triangle',.22,.6)},
    reach(){for(let i=0;i<6;i++)tone(N(72+i*2),i*.07,.12,'square',.07)},
    coin(){tone(N(88),0,.09,'square',.08);tone(N(95),.07,.35,'square',.08)},
    win(){[76,79,84].forEach((n,i)=>tone(N(n),i*.09,.28,'triangle',.18));sounds.coin()},
    big(){[72,76,79,84,79,84,88].forEach((n,i)=>tone(N(n),i*.11,.3,'square',.09));[48,55,60].forEach((n,i)=>tone(N(n),i*.33,.5,'triangle',.2));for(let i=0;i<8;i++)setTimeout(sounds.coin,300+i*140)},
    kakutei(){[60,64,67,72,76,79,84,88].forEach((n,i)=>tone(N(n),i*.045,.22,'square',.07));setTimeout(()=>{tone(N(96),0,.9,'sine',.22);tone(N(103),0,.9,'sine',.12)},380)},
    reachwin(){tone(N(40),0,.5,'sawtooth',.18,.4);tone(N(28),0,.6,'square',.12,.5);setTimeout(()=>{[79,83,86,91,95,98].forEach((n,i)=>tone(N(n),i*.05,.35,'square',.09));tone(N(103),.32,.8,'sine',.2)},180)},
    fanfare(){[[67,0,.16],[72,.18,.16],[76,.36,.16],[79,.54,.5],[76,.98,.16],[79,1.16,.8]].forEach(([n,t,d])=>{tone(N(n),t,d,'sawtooth',.07);tone(N(n+12),t,d,'square',.03)})},
    gate(){tone(90,0,.25,'square',.2,.5);tone(140,.02,.2,'sawtooth',.12,.4)},
    lose(){tone(160,0,.18,'square',.08,.4);tone(110,.12,.25,'square',.07,.4)},
    gulp(){tone(260,0,.12,'sine',.22,.5);tone(220,.16,.14,'sine',.2,.5)},
    cheers(){tone(N(96),0,.5,'sine',.12);tone(N(100),.05,.5,'sine',.1);tone(N(103),.1,.6,'triangle',.06)},
    heart(){tone(55,0,.18,'sine',.35);tone(50,.2,.22,'sine',.28)},
    siren(){tone(N(60),0,1.6,'sawtooth',.06,4);tone(N(67),0,1.6,'square',.04,4)},
    premium(){tone(N(36),0,.7,'sawtooth',.12,.5);setTimeout(()=>sounds.kakutei(),650);setTimeout(()=>{[84,88,91,96,100].forEach((n,i)=>tone(N(n),i*.08,.5,'triangle',.14))},1200)},
    mega(){sounds.big();setTimeout(()=>{[84,88,91,96].forEach((n,i)=>tone(N(n),i*.1,.6,'square',.08));tone(N(36),0,1.2,'sawtooth',.08)},850);for(let i=0;i<14;i++)setTimeout(sounds.coin,900+i*110)},
  };

  /* 画面 */
  let layer=null,canvas=null,ctx=null,parts=[],raf=0;
  function mount(){
    if(layer)return;
    const st=document.createElement('style');st.textContent=`
.fx-layer{position:fixed;inset:0;pointer-events:none;z-index:60;display:grid;place-items:center;overflow:hidden}
.fx-layer canvas{position:absolute;inset:0;width:100%;height:100%}
.fx-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,rgba(255,236,150,.85),rgba(255,200,60,.25) 40%,transparent 70%);animation:fxflash .7s ease-out forwards}
@keyframes fxflash{from{opacity:1}to{opacity:0}}
.fx-banner{position:relative;text-align:center;animation:fxpop .55s cubic-bezier(.2,1.6,.4,1) both;padding:22px 34px;filter:drop-shadow(0 10px 30px rgba(0,0,0,.55))}
.fx-banner.out{animation:fxout .35s ease-in forwards}
@keyframes fxpop{from{transform:scale(.2) rotate(-8deg);opacity:0}to{transform:none;opacity:1}}
@keyframes fxout{to{transform:scale(1.25);opacity:0}}
.fx-rays{position:absolute;left:50%;top:50%;width:min(160vw,1100px);aspect-ratio:1;translate:-50% -50%;background:repeating-conic-gradient(rgba(255,215,90,.34) 0 9deg,transparent 9deg 18deg);border-radius:50%;mask:radial-gradient(circle,#000 18%,transparent 62%);-webkit-mask:radial-gradient(circle,#000 18%,transparent 62%);animation:fxspin 6s linear infinite;z-index:-1}
@keyframes fxspin{to{rotate:360deg}}
.fx-title{font:900 clamp(44px,13vw,110px)/.95 "Playfair Display",Georgia,serif;letter-spacing:.02em;background:linear-gradient(180deg,#fff7cf 0%,#ffd75a 38%,#e0952a 62%,#fff1b0 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px rgba(90,40,0,.55);white-space:nowrap}
.fx-tier-win .fx-title{font-size:clamp(36px,9vw,64px)}
.fx-tier-mega .fx-title,.fx-tier-jackpot .fx-title{animation:fxpulse .5s ease-in-out infinite alternate}
@keyframes fxpulse{to{transform:scale(1.07);filter:brightness(1.25)}}
.fx-label{font:900 clamp(18px,4.4vw,28px)/1.2 "Zen Kaku Gothic New",system-ui,sans-serif;color:#fff;margin-top:6px;text-shadow:0 2px 0 rgba(0,0,0,.5)}
.fx-amt{font:900 clamp(34px,9vw,72px)/1 "Playfair Display",Georgia,serif;color:#fff;margin-top:8px;text-shadow:0 0 18px rgba(255,215,90,.9),0 3px 0 rgba(0,0,0,.45);font-variant-numeric:tabular-nums;white-space:nowrap}
.fx-shake{animation:fxshake .5s linear 2}
@keyframes fxshake{0%,100%{transform:none}20%{transform:translate(-7px,3px)}40%{transform:translate(6px,-4px)}60%{transform:translate(-5px,-2px)}80%{transform:translate(5px,4px)}}
.fx-mute{min-height:40px;min-width:44px;padding:0 10px;border-radius:12px;border:2px solid #d9b25f;background:transparent;color:#f3efe2;font:700 14px "Zen Kaku Gothic New",sans-serif;cursor:pointer;white-space:nowrap;flex:none}
.fx-reach{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:4}
.fx-reach b{font:900 clamp(34px,8vw,60px) "Zen Kaku Gothic New",sans-serif;color:#fff;background:linear-gradient(90deg,#e8452c,#f7c948);padding:4px 22px;border-radius:14px;box-shadow:0 0 30px rgba(247,201,72,.8);animation:fxreach .35s ease-in-out infinite alternate}
@keyframes fxreach{from{transform:scale(.92) rotate(-3deg)}to{transform:scale(1.06) rotate(3deg)}}
.fx-kakutei{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:6;border-radius:inherit;overflow:hidden}
.fx-kakutei::before{content:"";position:absolute;inset:-40%;background:conic-gradient(#ff3b3b,#ffb02e,#fff23a,#3bff7a,#3bd8ff,#7a5bff,#ff3bd2,#ff3b3b);animation:fxspin 1.2s linear infinite;opacity:.55;mix-blend-mode:screen}
.fx-kakutei::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,rgba(255,255,255,.95),rgba(255,255,255,0) 60%);animation:fxflash .9s ease-out forwards}
.fx-kakutei b{position:relative;font:900 clamp(44px,12vw,84px)/1 "Zen Kaku Gothic New",sans-serif;color:#fff;-webkit-text-stroke:3px #c8202f;text-shadow:0 0 24px #fff,0 0 40px #ffd75a;animation:fxpop .45s cubic-bezier(.2,1.8,.4,1) both,fxpulse .35s ease-in-out .45s infinite alternate;white-space:nowrap}
.fx-kakutei.premium{background:rgba(0,0,0,.65)}
.fx-kakutei.premium b{-webkit-text-stroke:3px #7a5bff;font-size:clamp(36px,10vw,70px)}
.fx-rwin{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:7;overflow:hidden;border-radius:inherit}
.fx-rwin::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,240,120,.0) 0 18px,rgba(255,240,120,.55) 18px 26px);animation:fxbolt .12s steps(2) 8;mix-blend-mode:screen}
.fx-rwin::after{content:"";position:absolute;inset:0;background:#fff;animation:fxflash .35s ease-out forwards}
.fx-rwin b{position:relative;background:rgba(20,8,10,.78);padding:6px 18px;border-radius:14px;box-shadow:0 0 0 3px #ffe24a,0 0 30px rgba(255,226,74,.8);font:900 clamp(38px,10vw,72px)/1 "Zen Kaku Gothic New",sans-serif;color:#ffe24a;-webkit-text-stroke:3px #1b1b1f;text-shadow:0 0 22px #ffe24a,0 6px 0 #c8202f;animation:fxslam .4s cubic-bezier(.2,1.9,.4,1) both,fxpulse .3s ease-in-out .4s infinite alternate;white-space:nowrap}
.allm .fx-rwin b{font-size:22px;-webkit-text-stroke:1.5px #1b1b1f}
@keyframes fxbolt{50%{opacity:.2}}
@keyframes fxslam{from{transform:scale(3) rotate(-10deg);opacity:0}to{transform:none;opacity:1}}
.fx-freeze{position:fixed;inset:0;z-index:70;background:#000;display:grid;place-items:center;animation:fxdark .25s ease-out both;pointer-events:auto}
.fx-freeze.out{animation:fxundark .6s ease-in forwards}
.fx-freeze b{font:900 clamp(28px,8vw,56px) "Zen Kaku Gothic New",sans-serif;color:#fff;opacity:0;letter-spacing:.3em;animation:fxflicker 3.2s steps(1) forwards}
.fx-freeze i{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(200,30,40,.0),rgba(200,30,40,.35));animation:fxheart .8s ease-in-out infinite;font-style:normal}
@keyframes fxdark{from{opacity:0}to{opacity:1}}
@keyframes fxundark{to{opacity:0}}
@keyframes fxflicker{0%,55%{opacity:0}57%{opacity:1}60%{opacity:0}66%{opacity:1}70%{opacity:0}76%,100%{opacity:1}}
@keyframes fxheart{0%,100%{opacity:.2}15%{opacity:1}30%{opacity:.3}45%{opacity:.9}}
.fx-reverse .strip{filter:brightness(.55) saturate(1.4)}
.fx-rainbow{animation:fxrainbow .6s linear infinite!important}
@keyframes fxrainbow{0%{border-color:#ff3b3b;box-shadow:0 0 30px #ff3b3b}25%{border-color:#fff23a;box-shadow:0 0 30px #fff23a}50%{border-color:#3bff7a;box-shadow:0 0 30px #3bff7a}75%{border-color:#3bd8ff;box-shadow:0 0 30px #3bd8ff}100%{border-color:#ff3bd2;box-shadow:0 0 30px #ff3bd2}}
@media(prefers-reduced-motion:reduce){.fx-rwin::before,.fx-rwin b,.fx-rays,.fx-title,.fx-reach b,.fx-kakutei::before,.fx-kakutei b,.fx-rainbow{animation:none!important}}`;
    document.head.appendChild(st);
    layer=document.createElement('div');layer.className='fx-layer';layer.setAttribute('aria-hidden','true');
    canvas=document.createElement('canvas');layer.appendChild(canvas);document.body.appendChild(layer);
    ctx=canvas.getContext('2d');
  }
  function size(){const d=devicePixelRatio||1;canvas.width=innerWidth*d;canvas.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0)}
  const COLORS=['#ffd75a','#ff5d73','#4fc1e8','#7be07b','#b07ce8','#fff'];
  function burst(n,{x=innerWidth/2,y=innerHeight*.55,confetti=false,spread=1}={}){
    if(reduce())return;size();
    for(let i=0;i<n;i++){
      const a=-Math.PI/2+(Math.random()-.5)*Math.PI*1.3*spread,sp=6+Math.random()*10*spread;
      const coin=!confetti||Math.random()<.4;
      parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-3,g:.32+Math.random()*.1,r:coin?7+Math.random()*7:5+Math.random()*5,rot:Math.random()*6,vr:(Math.random()-.5)*.4,coin,c:COLORS[i%COLORS.length],life:0,max:110+Math.random()*60});
    }
    if(!raf)raf=requestAnimationFrame(step);
  }
  function rain(n){if(reduce())return;size();for(let i=0;i<n;i++)parts.push({x:Math.random()*innerWidth,y:-20-Math.random()*innerHeight*.6,vx:(Math.random()-.5)*2,vy:2+Math.random()*3,g:.08,r:5+Math.random()*6,rot:Math.random()*6,vr:(Math.random()-.5)*.3,coin:Math.random()<.35,c:COLORS[i%COLORS.length],life:0,max:260});if(!raf)raf=requestAnimationFrame(step)}
  function step(){
    ctx.clearRect(0,0,innerWidth,innerHeight);
    parts=parts.filter(p=>p.life<p.max&&p.y<innerHeight+40);
    for(const p of parts){
      p.life++;p.vy+=p.g;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;
      ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=Math.min(1,(p.max-p.life)/30);
      if(p.coin){const w=Math.abs(Math.cos(p.rot))*p.r+1;const gr=ctx.createLinearGradient(-w,-p.r,w,p.r);gr.addColorStop(0,'#fff3b0');gr.addColorStop(.5,'#f2b833');gr.addColorStop(1,'#a86f12');ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(0,0,w,p.r,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(120,70,0,.6)';ctx.lineWidth=1.2;ctx.stroke()}
      else{ctx.rotate(p.rot);ctx.fillStyle=p.c;ctx.fillRect(-p.r/2,-p.r*.8,p.r,p.r*1.6)}
      ctx.restore();
    }
    raf=parts.length?requestAnimationFrame(step):0;
    if(!raf)ctx.clearRect(0,0,innerWidth,innerHeight);
  }
  let bannerEl=null,bannerT=0;
  function countUp(el,to,ms){
    if(reduce()||ms<=0){el.textContent='+'+to.toLocaleString('ja-JP');return}
    const t0=performance.now();let lastTick=0;
    const f=now=>{const k=Math.min(1,(now-t0)/ms),e=1-Math.pow(1-k,3),v=Math.round(to*e);el.textContent='+'+v.toLocaleString('ja-JP');
      if(now-lastTick>70&&k<1){sounds.tick();lastTick=now}if(k<1)requestAnimationFrame(f)};
    requestAnimationFrame(f);
  }
  /* 当たり演出。net＝増えたチップ、stake＝賭けた額 */
  function win({net,stake=1,label='',jackpot=false,from=null}){
    if(!(net>0))return;mount();
    const r=net/Math.max(1,stake);
    const tier=jackpot?'jackpot':r>=15?'mega':r>=4?'big':'win';
    const title={win:'WIN',big:'BIG WIN',mega:'MEGA WIN',jackpot:'JACKPOT'}[tier];
    let x=innerWidth/2,y=innerHeight*.55;
    if(from){const b=from.getBoundingClientRect();if(b.width){x=b.left+b.width/2;y=b.top+b.height/2}}
    if(bannerEl){bannerEl.remove();clearTimeout(bannerT)}
    const fl=document.createElement('div');fl.className='fx-flash';layer.appendChild(fl);setTimeout(()=>fl.remove(),800);
    const bn=document.createElement('div');bn.className='fx-banner fx-tier-'+tier;
    bn.innerHTML=(tier==='win'?'':'<div class="fx-rays"></div>')+`<div class="fx-title">${title}</div>`+(label?`<div class="fx-label"></div>`:'')+`<div class="fx-amt">+0</div>`;
    if(label)bn.querySelector('.fx-label').textContent=label;
    layer.appendChild(bn);bannerEl=bn;
    const dur={win:900,big:1600,mega:2400,jackpot:3000}[tier];
    countUp(bn.querySelector('.fx-amt'),Math.round(net),dur);
    if(tier==='win'){sounds.win();burst(26,{x,y})}
    else if(tier==='big'){sounds.big();burst(70,{x,y,confetti:true});setTimeout(()=>burst(40,{confetti:true,spread:1.3}),500)}
    else{sounds.mega();burst(110,{confetti:true,spread:1.4});rain(140);setTimeout(()=>burst(80,{x:innerWidth*.2,confetti:true}),400);setTimeout(()=>burst(80,{x:innerWidth*.8,confetti:true}),700);
      if(!reduce()){document.body.classList.remove('fx-shake');void document.body.offsetWidth;document.body.classList.add('fx-shake');setTimeout(()=>document.body.classList.remove('fx-shake'),1100)}
      setTimeout(()=>{const f2=document.createElement('div');f2.className='fx-flash';layer.appendChild(f2);setTimeout(()=>f2.remove(),800)},900)}
    navigator.vibrate&&tier!=='win'&&navigator.vibrate(tier==='big'?[60,40,60]:[80,50,80,50,200]);
    bannerT=setTimeout(()=>{bn.classList.add('out');setTimeout(()=>{bn.remove();if(bannerEl===bn)bannerEl=null},400)},dur+({win:700,big:1200,mega:1800,jackpot:2400}[tier]));
    return tier;
  }
  /* スロットのリーチ */
  function reach(container){
    mount();sounds.reach();
    const d=document.createElement('div');d.className='fx-reach';d.innerHTML='<b>リーチ！</b>';
    container.appendChild(d);return()=>d.remove();
  }
  /* 確定演出：当たりが決まっているときだけ呼ぶ */
  function kakutei(container,{premium=false,ms=1300,quiet=false}={}){
    mount();if(!quiet)sounds[premium?'premium':'kakutei']();
    const d=document.createElement('div');d.className='fx-kakutei'+(premium?' premium':'');d.innerHTML=`<b>${premium?'プレミア確定':'確定！'}</b>`;
    if(getComputedStyle(container).position==='static')container.style.position='relative';
    container.appendChild(d);container.classList.add('fx-rainbow');
    navigator.vibrate&&!quiet&&navigator.vibrate(premium?[120,60,120,60,300]:[60,40,120]);
    setTimeout(()=>d.remove(),premium?ms+900:ms);
    return()=>container.classList.remove('fx-rainbow');
  }
  /* リーチから当たったときの演出 */
  function reachWin(container,{quiet=false,ms=1300}={}){
    mount();if(!quiet){sounds.reachwin();navigator.vibrate&&navigator.vibrate([40,30,40,30,200])}
    const d=document.createElement('div');d.className='fx-rwin';d.innerHTML='<b>リーチ成功！</b>';
    if(getComputedStyle(container).position==='static')container.style.position='relative';
    container.appendChild(d);
    if(!reduce()&&!quiet){document.body.classList.remove('fx-shake');void document.body.offsetWidth;document.body.classList.add('fx-shake');setTimeout(()=>document.body.classList.remove('fx-shake'),1100)}
    setTimeout(()=>d.remove(),ms);
  }
  /* ロングフリーズ：画面が真っ暗になって止まる。終わると解決するPromiseを返す */
  function longFreeze({ms=3600,quiet=false}={}){
    mount();
    return new Promise(res=>{
      const d=document.createElement('div');d.className='fx-freeze';d.innerHTML='<i></i><b>フ リ ー ズ</b>';
      document.body.appendChild(d);
      if(!quiet){navigator.vibrate&&navigator.vibrate([400,200,400,200,800]);for(let i=0;i<4;i++)setTimeout(sounds.heart,200+i*800);setTimeout(sounds.siren,ms-1500)}
      const end=reduce()?600:ms;
      setTimeout(()=>{d.classList.add('out');setTimeout(()=>{d.remove();res()},600)},end);
    });
  }
  function muteButton(){
    const b=document.createElement('button');b.className='fx-mute';b.type='button';
    const paint=()=>{b.textContent=muted?'音：オフ':'音：オン';b.setAttribute('aria-pressed',String(!muted))};
    b.onclick=()=>{muted=!muted;try{localStorage.setItem('fx-muted',muted?'1':'0')}catch(e){}paint();if(!muted)sounds.coin()};
    paint();return b;
  }
  function addMute(){mount();const host=document.querySelector('.brand');if(host&&!host.querySelector('.fx-mute'))host.appendChild(muteButton())}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addMute);else addMute();
  return{win,reach,reachWin,kakutei,longFreeze,sound:k=>sounds[k]&&sounds[k](),burst:(n,o)=>{mount();burst(n,o)}};
})();
