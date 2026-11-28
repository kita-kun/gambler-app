/* BGM：音源ファイルを使わず、その場でラウンジジャズを生成して流す（ピアノ・ウッドベース・ブラシドラム・メロディー） */
const BGM=(()=>{
  const {ls}=Casino;
  let on=ls.get('c3d-bgm');if(typeof on!=='boolean')on=true;
  let ac=null,master=null,delay=null,timer=null,next=0,step=0,started=false,noise=null;
  const BPM=88,BEAT=60/BPM;
  const N=m=>440*Math.pow(2,(m-69)/12);
  // コード進行（F調）：各小節 [ルート, コードトーン]
  const PROG=[
    [55,[55,58,62,65]],[48,[52,55,58,62]],[53,[57,60,64,65]],[50,[53,57,60,64]],
    [55,[55,58,62,65]],[48,[52,55,58,62]],[57,[60,64,67,69]],[50,[54,57,60,64]],
    [46,[50,53,57,60]],[45,[48,52,55,60]],[55,[55,58,62,65]],[48,[52,55,58,64]],
    [53,[57,60,64,65]],[50,[53,57,60,65]],[55,[58,62,65,67]],[48,[52,55,58,62]]
  ];
  const SCALE=[65,67,69,72,74,77,79,81,84];
  function setup(){
    ac=new (window.AudioContext||window.webkitAudioContext)();
    master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
    // 簡単な残響（フィードバック付きディレイ）
    delay=ac.createDelay(1);delay.delayTime.value=BEAT*.75;const fb=ac.createGain();fb.gain.value=.28;const wet=ac.createGain();wet.gain.value=.22;
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2200;
    delay.connect(lp);lp.connect(fb);fb.connect(delay);lp.connect(wet);wet.connect(master);
    const len=ac.sampleRate*.5;noise=ac.createBuffer(1,len,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  }
  function voice(f,t,dur,{type='sine',vol=.1,attack=.01,release=.25,detune=0,toDelay=false,lpf=0}={}){
    const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;o.detune.value=detune;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.setTargetAtTime(0,t+dur,release/3);
    let out=g;if(lpf){const f2=ac.createBiquadFilter();f2.type='lowpass';f2.frequency.value=lpf;g.connect(f2);out=f2}
    o.connect(g);out.connect(master);if(toDelay)out.connect(delay);
    o.start(t);o.stop(t+dur+release+.1);
  }
  function piano(m,t,dur,vol=.05){voice(N(m),t,dur,{type:'sine',vol,attack:.005,release:.6,toDelay:true});voice(N(m),t,dur*.6,{type:'triangle',vol:vol*.35,attack:.005,release:.3,detune:6,toDelay:true})}
  function bass(m,t){voice(N(m-12),t,BEAT*.85,{type:'triangle',vol:.16,attack:.01,release:.12,lpf:600});voice(N(m),t,BEAT*.4,{type:'sine',vol:.04,attack:.005,release:.08})}
  function brush(t,vol=.035,len=.12){const s=ac.createBufferSource();s.buffer=noise;const f=ac.createBiquadFilter();f.type='highpass';f.frequency.value=6000;const g=ac.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0005,t+len);s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random()*.3,len+.05)}
  function kick(t){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g);g.connect(master);o.start(t);o.stop(t+.25)}
  // 1拍ずつ予約する（スイングした8分音符）
  function schedule(){
    while(next<ac.currentTime+.25){
      const bar=Math.floor(step/4)%PROG.length,beat=step%4,[root,chord]=PROG[bar],t=next;
      // ベース：ルート→コードトーン→経過音
      const nextRoot=PROG[(bar+1)%PROG.length][0];
      const walk=[root,chord[1]-12+(Math.random()<.5?0:12),chord[2]-12,nextRoot+(Math.random()<.5?1:-1)][beat];
      bass(walk,t);
      // ブラシ：4分＋スイングの裏
      brush(t,beat%2?.03:.02,.18);brush(t+BEAT*.66,.018,.08);
      if(beat===0)kick(t);
      // ピアノのコンピング：2拍目の裏と4拍目
      if(beat===1&&Math.random()<.85)chord.forEach(m=>piano(m+12,t+BEAT*.66,BEAT*1.1,.022));
      if(beat===3&&Math.random()<.6)chord.forEach(m=>piano(m+12,t,BEAT*.6,.018));
      // メロディー（ときどき）
      if(bar%4!==3){[0,.66].forEach(off=>{if(Math.random()<.32){const m=SCALE[Math.floor(Math.random()*SCALE.length)];piano(m,t+BEAT*off,BEAT*.5,.032)}})}
      next+=BEAT;step++;
    }
  }
  function start(){
    if(!on)return;
    try{if(!ac)setup();if(ac.state==='suspended')ac.resume()}catch(e){return}
    if(!started){started=true;next=ac.currentTime+.1;timer=setInterval(schedule,60)}
    master.gain.cancelScheduledValues(ac.currentTime);master.gain.setTargetAtTime(.55,ac.currentTime,.8);
  }
  function stop(){if(!ac)return;master.gain.cancelScheduledValues(ac.currentTime);master.gain.setTargetAtTime(0,ac.currentTime,.3)}
  function toggle(){on=!on;ls.set('c3d-bgm',on);on?start():stop();paint()}
  // 最初の操作で再生開始（ブラウザの自動再生の決まりのため）
  const kick0=()=>{if(on)start()};
  addEventListener('pointerdown',kick0,{once:true});addEventListener('keydown',kick0,{once:true});
  document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend();else if(on)ac.resume()});
  // ボタン
  const btn=document.createElement('button');btn.className='btn mini';btn.type='button';
  function paint(){btn.textContent=on?'BGM：オン':'BGM：オフ';btn.setAttribute('aria-pressed',String(on))}
  btn.onclick=e=>{e.stopPropagation();toggle()};paint();
  document.querySelector('.hud .brand')?.appendChild(btn);
  return{start,stop,toggle,duck(v){if(ac&&on&&master)master.gain.setTargetAtTime(v,ac.currentTime,.4)}};
})();
