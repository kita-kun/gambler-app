/* 3D ルーレット */
(()=>{
  const {THREE,scene,canvasTex,mat,tween,say,addStation,dealer}=C3D;
  const {fmt}=Casino;
  const ORDER=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
  const colorOf=n=>n===0?'G':REDS.has(n)?'R':'K';
  const C=new THREE.Vector3(-8,0,-6);

  const g=new THREE.Group();g.position.copy(C);
  // 台
  const felt=canvasTex(1024,512,(x,w,h)=>{
    x.fillStyle='#17573e';x.fillRect(0,0,w,h);
    x.strokeStyle='#e9e2c8';x.lineWidth=3;x.font='700 22px Georgia,serif';x.textAlign='center';x.textBaseline='middle';
    const ox=430,oy=120,cw=44,ch=60;
    x.fillStyle='#1f8a4c';x.fillRect(ox-50,oy,46,ch*3);x.strokeRect(ox-50,oy,46,ch*3);x.fillStyle='#fff';x.fillText('0',ox-27,oy+ch*1.5);
    for(let c=0;c<12;c++)for(let r=0;r<3;r++){const n=c*3+(3-r);x.fillStyle=colorOf(n)==='R'?'#a52d25':'#1b1b1f';x.fillRect(ox+c*cw,oy+r*ch,cw,ch);x.strokeRect(ox+c*cw,oy+r*ch,cw,ch);x.fillStyle='#fff';x.fillText(n,ox+c*cw+cw/2,oy+r*ch+ch/2)}
    ['1st 12','2nd 12','3rd 12'].forEach((t,i)=>{x.strokeRect(ox+i*cw*4,oy+ch*3,cw*4,44);x.fillStyle='#f3efe2';x.fillText(t,ox+i*cw*4+cw*2,oy+ch*3+22)});
    ['1-18','EVEN','RED','BLACK','ODD','19-36'].forEach((t,i)=>{x.strokeRect(ox+i*cw*2,oy+ch*3+44,cw*2,44);x.fillStyle=t==='RED'?'#e0685c':'#f3efe2';x.fillText(t,ox+i*cw*2+cw,oy+ch*3+66)});
  });
  const top=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.08,48),[mat({color:0x4a2c12,roughness:.6}),mat({map:felt,roughness:.9}),mat({color:0x4a2c12})]);
  top.scale.set(1.8,1,.95);top.position.y=.86;g.add(top);
  const rail=new THREE.Mesh(new THREE.TorusGeometry(1,.06,10,64),mat({color:0x5a3417,roughness:.5}));rail.rotation.x=Math.PI/2;rail.scale.set(1.8,.95,1);rail.position.y=.9;g.add(rail);
  const leg=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,.82,20),mat({color:0x2a1608}));leg.position.y=.41;g.add(leg);
  // ホイール
  const wheel=new THREE.Group();wheel.position.set(-1.15,.92,0);g.add(wheel);
  const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.6,.52,.16,48),mat({color:0x5a3417,roughness:.45}));bowl.position.y=.04;wheel.add(bowl);
  const track=new THREE.Mesh(new THREE.TorusGeometry(.54,.03,8,64),mat({color:0x8a5a2b,metalness:.2,roughness:.35}));track.rotation.x=Math.PI/2;track.position.y=.13;wheel.add(track);
  const rotor=new THREE.Group();rotor.position.y=.12;wheel.add(rotor);
  const pocketTex=canvasTex(1024,1024,(x,w,h)=>{
    const cx=w/2,cy=h/2;x.clearRect(0,0,w,h);
    const step=Math.PI*2/37;
    ORDER.forEach((n,i)=>{const a0=i*step-Math.PI/2,a1=a0+step;x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,500,a0,a1);x.closePath();x.fillStyle={G:'#1f8a4c',R:'#b5332b',K:'#141414'}[colorOf(n)];x.fill();x.strokeStyle='#d9b25f';x.lineWidth=3;x.stroke();
      const am=a0+step/2;x.save();x.translate(cx+Math.cos(am)*440,cy+Math.sin(am)*440);x.rotate(am+Math.PI/2);x.fillStyle='#fff';x.font='700 40px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillText(n,0,0);x.restore()});
    const gr=x.createRadialGradient(cx,cy,10,cx,cy,330);gr.addColorStop(0,'#f0d68a');gr.addColorStop(1,'#8f6a26');x.beginPath();x.arc(cx,cy,330,0,7);x.fillStyle=gr;x.fill();
    x.beginPath();x.arc(cx,cy,230,0,7);x.fillStyle='#5a3a16';x.fill();
  });
  const disk=new THREE.Mesh(new THREE.CircleGeometry(.46,72),mat({map:pocketTex,roughness:.4,metalness:.1}));disk.rotation.x=-Math.PI/2;rotor.add(disk);
  for(let k=0;k<4;k++){const b=new THREE.Mesh(new THREE.BoxGeometry(.2,.014,.014),mat({color:0xd9b25f,metalness:.9,roughness:.25}));b.position.y=.035;b.rotation.y=k*Math.PI/4;rotor.add(b)}
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.05,16,12),mat({color:0xe7c77a,metalness:.9,roughness:.2}));knob.position.y=.06;rotor.add(knob);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.018,16,12),mat({color:0xffffff,roughness:.15}));ball.position.set(.5,.15,0);wheel.add(ball);
  dealer(C.x+.55,C.z-1.3,0);

  // 回転
  let rot=0,ballLanded=-1,spinning=false;
  const pocketAngle=i=>(i+.5)*Math.PI*2/37-Math.PI/2;
  function placeBall(phi,r,y){ball.position.set(Math.cos(phi)*r,y,Math.sin(phi)*r)}
  async function spinTo(n){
    spinning=true;ballLanded=-1;
    const i=ORDER.indexOf(n),target=pocketAngle(i);
    const th0=rot,TH=Math.PI*2*(2.2+Math.random()),D=Math.PI*2*(7+Math.random()*2);
    await tween(5200,k=>{
      const e=1-Math.pow(1-k,3);
      rot=th0+TH*e;rotor.rotation.y=rot;
      const rel=target-D*(1-(1-Math.pow(1-k,2.2)));
      const r=k<.68?.53:THREE.MathUtils.lerp(.53,.37,Math.min(1,(k-.68)/.22));
      const y=.15+(k>.68&&k<.92?Math.abs(Math.sin((k-.68)*60))*.025*(1-(k-.68)/.24):0);
      placeBall(rel-rot,r,y);
    });
    ballLanded=i;spinning=false;
  }

  // 賭け
  function wins(id,n){
    if(id.startsWith('n'))return +id.slice(1)===n?35:-1;
    if(n===0)return -1;
    if(id.startsWith('doz'))return Math.ceil(n/12)===+id.slice(3)?2:-1;
    if(id.startsWith('col'))return ((n-1)%3)+1===+id.slice(3)?2:-1;
    return({low:n<=18,high:n>=19,even:n%2===0,odd:n%2===1,red:REDS.has(n),black:!REDS.has(n)}[id])?1:-1;
  }
  let busy=false,board=null;
  function ui(){if(!board)return;const none=board.total()===0;const q=id=>document.getElementById(id);
    q('rSpin')&&(q('rSpin').disabled=busy||none);q('rUndo')&&(q('rUndo').disabled=busy||none);q('rClear')&&(q('rClear').disabled=busy||none);q('rRe')&&(q('rRe').disabled=busy||!none||!board.canRebet())}
  async function spin(){
    if(busy||!board||board.total()===0)return;
    if(board.total()>Casino.chips()){say('チップが足りません','','lose');return}
    busy=true;board.lock(true);board.commit();ui();
    document.querySelectorAll('#gameUI .spot.hit').forEach(s=>s.classList.remove('hit'));
    const a=new Uint32Array(1);crypto.getRandomValues(a);const n=ORDER[a[0]%37];
    say('回っています…');Fx.sound('tick');
    await spinTo(n);
    let net=0;const bets=board.bets;for(const[id,v]of Object.entries(bets)){const m=wins(id,n);net+=m>0?v*m:-v}
    Casino.add(net);
    Rec.add('roulette',{net,stake:board.total(),label:`${n}（${({G:'緑',R:'赤',K:'黒'})[colorOf(n)]}）`});Rec.rou(n);
    document.querySelector(`#gameUI [data-bet="n${n}"]`)?.classList.add('hit');
    const name={G:'緑',R:'赤',K:'黒'}[colorOf(n)];
    say(`${n}（${name}）　${net>0?'+':net<0?'−':'±'}${fmt(Math.abs(net))}`,net>0?'当たり！':'当たりはありませんでした',net>0?'win':net<0?'lose':'');
    if(net>0)Fx.win({net,stake:board.total(),label:bets['n'+n]?`${n} ストレート的中！`:`${n}（${name}）`});
    board.clear();busy=false;board.lock(false);ui();
  }

  addStation({id:'roulette',name:'ルーレット',group:g,center:C,radius:2.0,reach:1.7,
    approach:new THREE.Vector3(C.x-.4,0,C.z+2.4),sign:'ROULETTE',signColor:'#ff8a7a',
    seat:{pos:new THREE.Vector3(C.x-1.1,1.5,C.z+1.0),look:new THREE.Vector3(C.x-1.15,.92,C.z-.05)},
    busy:()=>busy,
    enter(el){
      let nums='';for(let n=1;n<=36;n++)nums+=`<button class="spot ${colorOf(n)}" data-bet="n${n}">${n}</button>`;
      el.innerHTML=`<div class="g-spots" style="grid-template-columns:repeat(6,minmax(0,1fr))">
        <button class="spot" data-bet="red" style="background:#a52d25">赤</button><button class="spot" data-bet="black" style="background:#1b1b1f">黒</button>
        <button class="spot" data-bet="even">偶数</button><button class="spot" data-bet="odd">奇数</button>
        <button class="spot" data-bet="low">1〜18</button><button class="spot" data-bet="high">19〜36</button>
        <button class="spot" data-bet="doz1">1〜12<small>2倍</small></button><button class="spot" data-bet="doz2">13〜24<small>2倍</small></button><button class="spot" data-bet="doz3">25〜36<small>2倍</small></button>
        <button class="spot" data-bet="col1">1列目<small>2倍</small></button><button class="spot" data-bet="col2">2列目<small>2倍</small></button><button class="spot" data-bet="col3">3列目<small>2倍</small></button></div>
        <div class="numgrid" style="margin-top:6px"><button class="spot" data-bet="n0" style="background:#1f7f47;grid-column:1/-1">0<small>35倍</small></button>${nums}</div>
        <div class="g-row" style="margin-top:6px"><button class="btn" id="rUndo">1つ戻す</button><button class="btn" id="rClear">クリア</button><button class="btn" id="rRe">同じ賭け</button><button class="btn main" id="rSpin">回す</button></div>`;
      board=Kit.getBoard(ui);Kit.showChips(true);board.render();
      document.getElementById('rSpin').onclick=spin;document.getElementById('rUndo').onclick=()=>board.undo();document.getElementById('rClear').onclick=()=>board.clear();document.getElementById('rRe').onclick=()=>board.rebet();
      say('チップを選んで置き、「回す」','数字1つは35倍、色や偶数奇数は1倍');ui();
    },
    leave(){if(board){board.clear();board=null}Kit.showChips(false)},
    update(dt){if(!spinning){rot+=dt*.25;rotor.rotation.y=rot;if(ballLanded>=0)placeBall(pocketAngle(ballLanded)-rot,.37,.15)}}
  });
  placeBall(0,.53,.15);
})();
