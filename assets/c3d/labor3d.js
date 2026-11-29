/* 3D 地下労働施設：カジノ奥の壁（左側）のドアから階段を下りた先。
   掘削・積み上げ・仕分けの3つの作業場があり、座ると Labor（assets/labor.js）のミニゲームで日当（チップ）を稼げる */
(()=>{
  const {THREE,scene,mat,canvasTex,addStation,dealer,say,player,ROOM}=C3D;
  const LZ=150,HX=13,HZ=9,H=4.6;// 部屋の中心 z と大きさ
  const L=new THREE.Group();scene.add(L);

  /* ---- 部屋 ---- */
  const concTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#6d6a64';g.fillRect(0,0,w,h);for(let k=0;k<5000;k++){const c=90+Math.random()*40;g.fillStyle=`rgba(${c},${c},${c-6},.35)`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}
    g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=2;g.strokeRect(0,0,w,h);for(let k=0;k<6;k++){g.strokeStyle='rgba(40,30,20,.25)';g.beginPath();let x=Math.random()*w,y=Math.random()*h;g.moveTo(x,y);for(let j=0;j<5;j++){x+=(Math.random()-.5)*40;y+=Math.random()*30;g.lineTo(x,y)}g.stroke()}},[4,2]);
  const floorTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#4a4741';g.fillRect(0,0,w,h);for(let k=0;k<4000;k++){const c=60+Math.random()*40;g.fillStyle=`rgba(${c},${c},${c},.3)`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}for(let k=0;k<5;k++){g.fillStyle='rgba(20,18,15,.25)';g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,20+Math.random()*30,10+Math.random()*16,0,0,7);g.fill()}},[6,4]);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,HZ*2),mat({map:floorTex,roughness:1}));fl.rotation.x=-Math.PI/2;fl.position.set(0,0,LZ);L.add(fl);
  const cl=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,HZ*2),mat({color:0x2a2825,roughness:1}));cl.rotation.x=Math.PI/2;cl.position.set(0,H,LZ);L.add(cl);
  const wallM=mat({map:concTex,roughness:.95});
  [[0,LZ-HZ,0,HX*2],[0,LZ+HZ,Math.PI,HX*2],[-HX,LZ,Math.PI/2,HZ*2],[HX,LZ,-Math.PI/2,HZ*2]].forEach(([x,z,ry,w])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,H),wallM);m.position.set(x,H/2,z);m.rotation.y=ry;L.add(m)});
  // 黄色と黒の注意帯
  const hz=canvasTex(256,32,(g,w,h)=>{for(let x=-32;x<w+32;x+=32){g.fillStyle='#e0b84a';g.beginPath();g.moveTo(x,h);g.lineTo(x+16,h);g.lineTo(x+32,0);g.lineTo(x+16,0);g.closePath();g.fill()}g.globalCompositeOperation='destination-over';g.fillStyle='#1b1916';g.fillRect(0,0,w,h)},[8,1]);
  [[0,LZ-HZ+.02,0,HX*2],[-HX+.02,LZ,Math.PI/2,HZ*2],[HX-.02,LZ,-Math.PI/2,HZ*2]].forEach(([x,z,ry,w])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,.25),mat({map:hz}));m.position.set(x,.5,z);m.rotation.y=ry;L.add(m)});
  // 配管
  const pipeM=mat({color:0x6a4a32,metalness:.6,roughness:.5});
  [-1.2,-.6,.4].forEach((o,i)=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.08+i*.03,.08+i*.03,HX*2,10),pipeM);p.rotation.z=Math.PI/2;p.position.set(0,H-.3-i*.25,LZ-HZ+.4+Math.abs(o));L.add(p)});
  // 柱
  [-6.5,6.5].forEach(x=>[LZ-2.5,LZ+3].forEach(z=>{const c=new THREE.Mesh(new THREE.BoxGeometry(.6,H,.6),wallM);c.position.set(x,H/2,z);L.add(c)}));
  // 裸電球
  L.add(new THREE.HemisphereLight(0x9a8f80,0x2a2520,.38));
  const bulbs=[];
  [[-8,LZ-3],[0,LZ-3],[8,LZ-3],[-4,LZ+4],[4,LZ+4]].forEach(([x,z])=>{
    const w=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.7,4),mat({color:0x222}));w.position.set(x,H-.35,z);L.add(w);
    const b=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),new THREE.MeshBasicMaterial({color:0xffe2a0}));b.position.set(x,H-.75,z);L.add(b);
    const l=new THREE.PointLight(0xffc878,1.1,15,1.6);l.position.set(x,H-.85,z);L.add(l);bulbs.push({l,b,ph:Math.random()*9});
  });
  // 看板
  const sign=(text,sub,x,y,z,ry,w=6,col='#e0b84a')=>{const t=canvasTex(1024,256,(g,cw,ch)=>{g.fillStyle='#1b1916';g.fillRect(0,0,cw,ch);g.strokeStyle=col;g.lineWidth=10;g.strokeRect(8,8,cw-16,ch-16);g.fillStyle=col;g.font='900 96px "Zen Kaku Gothic New",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,cw/2,sub?100:ch/2+4);if(sub){g.fillStyle='#cfc6b4';g.font='700 40px "Zen Kaku Gothic New",sans-serif';g.fillText(sub,cw/2,190)}});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:t}));m.position.set(x,y,z);m.rotation.y=ry;L.add(m);return m};
  sign('地下労働施設','働いた分だけ、日当（チップ）を払う',-2.3,3.3,LZ-HZ+.05,0,5.2);
  sign('本日の作業','⛏ 掘削 ・ 🧱 積み上げ ・ 📦 仕分け',-HX+.05,2.6,LZ+3.5,Math.PI/2,4.2,'#cfc6b4');

  /* ---- 作業場 ---- */
  // 掘削：ごつごつした岩壁
  const DIG={x:-8,z:LZ-HZ+1.2};
  const rockM=mat({color:0x5e5244,roughness:1,flatShading:true});
  for(let k=0;k<16;k++){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(.5+Math.random()*.6,0),rockM);r.position.set(DIG.x-2.2+Math.random()*4.4,.3+Math.random()*2.6,LZ-HZ+.3+Math.random()*.5);r.rotation.set(Math.random()*3,Math.random()*3,0);L.add(r)}
  const hole=new THREE.Mesh(new THREE.CircleGeometry(.7,20),new THREE.MeshBasicMaterial({color:0x050505}));hole.position.set(DIG.x,1.2,LZ-HZ+1.05);L.add(hole);
  const cart=new THREE.Group();cart.position.set(DIG.x+2.6,0,DIG.z+.6);L.add(cart);
  {const b=new THREE.Mesh(new THREE.BoxGeometry(1,.5,.7),mat({color:0x5a4a3a,metalness:.5}));b.position.y=.45;cart.add(b);[[-.35,-.3],[.35,-.3],[-.35,.3],[.35,.3]].forEach(([x,z])=>{const w=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.06,10),mat({color:0x222}));w.rotation.x=Math.PI/2;w.position.set(x,.14,z);cart.add(w)});
   for(let k=0;k<6;k++){const s=new THREE.Mesh(new THREE.DodecahedronGeometry(.13,0),rockM);s.position.set((Math.random()-.5)*.7,.75,(Math.random()-.5)*.4);cart.add(s)}}
  // 積み上げ：クレーンと資材の塔
  const STK={x:2.6,z:LZ-3.2};
  const crane=new THREE.Group();crane.position.set(STK.x,0,STK.z-1.4);L.add(crane);
  {const ym=mat({color:0xd8a62a,metalness:.4,roughness:.5});const p=new THREE.Mesh(new THREE.BoxGeometry(.25,H-.4,.25),ym);p.position.set(-1.6,(H-.4)/2,0);crane.add(p);const arm=new THREE.Mesh(new THREE.BoxGeometry(3.4,.2,.2),ym);arm.position.set(0,H-.5,0);crane.add(arm);}
  const hook=new THREE.Group();crane.add(hook);
  {const w=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,1.6,4),mat({color:0x333}));w.position.y=H-1.3;hook.add(w);const blk=new THREE.Mesh(new THREE.BoxGeometry(.9,.25,.6),mat({color:0xc08a4a}));blk.position.y=H-2.2;hook.add(blk)}
  const stackM=[0x9a6a3a,0xb07a42,0x8a5c30].map(c=>mat({color:c,roughness:.9}));
  for(let k=0;k<7;k++){const b=new THREE.Mesh(new THREE.BoxGeometry(1-k*.06,.25,.6),stackM[k%3]);b.position.set(STK.x+(Math.random()-.5)*.1,.13+k*.25,STK.z-1.4);L.add(b)}
  // 仕分け：ベルトコンベアと箱
  const SRT={x:8,z:LZ-3.2};
  const belt=new THREE.Mesh(new THREE.BoxGeometry(5,.12,.9),mat({map:canvasTex(256,32,(g,w,h)=>{g.fillStyle='#2a2a2a';g.fillRect(0,0,w,h);g.fillStyle='#3d3d3d';for(let x=0;x<w;x+=16)g.fillRect(x,0,6,h)},[4,1]),roughness:.8}));
  belt.position.set(SRT.x,.85,SRT.z-1.3);L.add(belt);
  [-2.3,2.3].forEach(o=>[-.4,.4].forEach(z=>{const l=new THREE.Mesh(new THREE.BoxGeometry(.08,.8,.08),mat({color:0x555}));l.position.set(SRT.x+o,.4,SRT.z-1.3+z);L.add(l)}));
  const parcels=[];const pm=[mat({color:0xd8392f}),mat({color:0x2f6ad8})];
  for(let k=0;k<6;k++){const p=new THREE.Mesh(new THREE.BoxGeometry(.4,.3,.4),pm[k%2]);p.position.set(SRT.x-2.4+k*.9,1.06,SRT.z-1.3);L.add(p);parcels.push(p)}
  [[-1,'#d8392f'],[1,'#2f6ad8']].forEach(([s,c])=>{const b=new THREE.Mesh(new THREE.BoxGeometry(.8,.6,.8),mat({color:0x6b5134}));b.position.set(SRT.x+s*3.1,.3,SRT.z-1.3);L.add(b);const t=new THREE.Mesh(new THREE.BoxGeometry(.82,.12,.82),mat({color:new THREE.Color(c)}));t.position.set(SRT.x+s*3.1,.56,SRT.z-1.3);L.add(t)});

  /* ---- 働いている人たちと班長（このアプリのオリジナルデザイン） ---- */
  const workers=[];
  const suitM=mat({color:0x5a6068,roughness:.95}),helmetM=mat({color:0xd8b040,roughness:.6}),towelM=mat({color:0xe8e4d8,roughness:1});
  // 胸と背中の番号ワッペン
  const patch=no=>new THREE.MeshBasicMaterial({map:canvasTex(128,64,(g,w,h)=>{g.fillStyle='#d8d4c4';g.fillRect(0,0,w,h);g.strokeStyle='#333';g.lineWidth=4;g.strokeRect(2,2,w-4,h-4);g.fillStyle='#1b1916';g.font='900 34px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(String(no).padStart(3,'0'),w/2,h/2+2)})});
  // ディーラーの人形から、ベストとネクタイを外して作業着にする
  function strip(w,suit){w.g.traverse(o=>{if(!o.isMesh)return;const c=o.material.color&&o.material.color.getHex();if(c===0x7a1f2b||c===0xc8202f)o.visible=false;else if(o.geometry.type==='CylinderGeometry'&&c===0x6a6e5a)o.material=suit})}
  function worker(x,z,ry,kind){
    const w=dealer(x,z,ry,0x6a6e5a);L.attach(w.g);w.auto=false;strip(w,suitM);
    const hm=new THREE.Mesh(new THREE.SphereGeometry(.18,14,10,0,Math.PI*2,0,Math.PI/2),helmetM);hm.position.y=1.76;w.g.add(hm);
    const tw=new THREE.Mesh(new THREE.TorusGeometry(.17,.045,8,16),towelM);tw.rotation.x=Math.PI/2;tw.position.y=1.52;w.g.add(tw);
    const no=100+Math.floor(Math.random()*900),pm=patch(no);
    [[.26,0],[-.26,Math.PI]].forEach(([z2,r])=>{const pl=new THREE.Mesh(new THREE.PlaneGeometry(.2,.1),pm);pl.position.set(0,1.28,z2);pl.rotation.y=r;w.g.add(pl)});
    if(kind==='dig'){const pk=new THREE.Group();const h=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.8,6),mat({color:0x7a5a32}));h.position.y=-.4;pk.add(h);const hd=new THREE.Mesh(new THREE.BoxGeometry(.5,.05,.05),mat({color:0x999,metalness:.7}));hd.position.y=-.8;pk.add(hd);pk.position.y=-.55;w.armR.add(pk)}
    if(kind==='carry'){const sack=new THREE.Mesh(new THREE.BoxGeometry(.5,.28,.34),mat({color:0x8a7a5a,roughness:1}));sack.position.set(.12,1.72,0);sack.rotation.z=-.2;w.g.add(sack)}
    if(kind==='rest'){w.g.position.y=-.45;const crate=new THREE.Mesh(new THREE.BoxGeometry(.6,.45,.5),mat({color:0x6b5134}));crate.position.set(x,.22,z-.05);L.add(crate);w.g.rotation.x=.25;w.head.rotation.x=.5}
    const o={w,kind,ph:Math.random()*6,x0:x,z0:z,ry};workers.push(o);return w;
  }
  worker(DIG.x-1.6,DIG.z+.9,Math.PI,'dig');worker(DIG.x+1.2,DIG.z+1.1,Math.PI*.9,'dig');
  worker(STK.x+1.4,STK.z-.4,-Math.PI/2,'carry');
  worker(SRT.x-.8,SRT.z-.5,Math.PI,'sort');worker(SRT.x+1.2,SRT.z-.5,Math.PI,'sort');
  worker(-HX+1.4,LZ-.5,Math.PI/2,'rest');worker(HX-1.4,LZ+2.5,-Math.PI/2,'rest');
  // 班長：がっしりした体、白いヘルメットに赤い線、「班長」の腕章、バインダーと笛と拡声器。作業場を見回る
  const boss=dealer(-6,LZ+1.6,0,0x3a2e24);L.attach(boss.g);boss.auto=false;strip(boss,mat({color:0x3a2e24,roughness:.9}));
  boss.g.scale.set(1.22,1.05,1.22);
  {const hb=new THREE.Mesh(new THREE.SphereGeometry(.19,14,10,0,Math.PI*2,0,Math.PI/2),mat({color:0xf2f0ea,roughness:.4}));hb.position.y=1.76;boss.g.add(hb);
   const st=new THREE.Mesh(new THREE.TorusGeometry(.17,.02,6,20),mat({color:0xc8202f}));st.rotation.x=Math.PI/2;st.position.y=1.8;boss.g.add(st);
   const band=new THREE.Mesh(new THREE.CylinderGeometry(.062,.062,.1,10,1,true),new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:canvasTex(128,32,(g,w,h)=>{g.fillStyle='#c8202f';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='900 24px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('班長 班長',w/2,h/2+1)})}));band.position.y=-.15;boss.armL.add(band);
   const clip=new THREE.Mesh(new THREE.BoxGeometry(.2,.28,.02),mat({color:0x6a4a2a}));clip.position.set(0,-.6,.08);clip.rotation.x=-.5;boss.armL.add(clip);
   const paper=new THREE.Mesh(new THREE.PlaneGeometry(.17,.22),mat({color:0xf4f0e4}));paper.position.set(0,-.6,.095);paper.rotation.x=-.5;boss.armL.add(paper);
   const wh=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.08,8),mat({color:0xc0c0c0,metalness:.8}));wh.rotation.z=Math.PI/2;wh.position.set(.06,1.36,.24);boss.g.add(wh);
   const mg=new THREE.Group();const cone=new THREE.Mesh(new THREE.CylinderGeometry(.12,.05,.3,12,1,true),mat({color:0xf2f0ea,side:THREE.DoubleSide}));cone.rotation.x=Math.PI/2;cone.position.z=.15;mg.add(cone);mg.position.set(0,-.6,.05);boss.armR.add(mg)}
  const bubble=(()=>{const cv=document.createElement('canvas');cv.width=640;cv.height=160;const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sp.scale.set(2.2,.55,1);sp.position.set(-6,2.55,LZ+1.6);L.add(sp);
    sp.userData.say=t=>{const g=cv.getContext('2d');g.clearRect(0,0,640,160);g.fillStyle='rgba(255,255,255,.95)';Kit.rr(g,8,8,624,120,24);g.fill();g.beginPath();g.moveTo(300,126);g.lineTo(320,156);g.lineTo(340,126);g.fill();g.fillStyle='#1b1916';g.font='900 34px "Zen Kaku Gothic New",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,320,70,600);tex.needsUpdate=true};
    return sp})();
  const BOSS_LINES=['手を止めるな、日当が逃げるぞ','汗は裏切らん。チップもな','ノルマまであと少しだ','休憩はまだ先だぞ','掘れ掘れ、地上の灯りが待ってるぞ','サボった分は日当から引くからな','リズムよく掘れ、連打は損だ'];
  bubble.userData.say(BOSS_LINES[0]);let bossT=0,bossI=0;
  // 舞う土ぼこり
  const dustN=260,dp=new Float32Array(dustN*3);for(let k=0;k<dustN;k++){dp[k*3]=(Math.random()-.5)*HX*2;dp[k*3+1]=Math.random()*H;dp[k*3+2]=LZ+(Math.random()-.5)*HZ*2}
  const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));
  const dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xd8c8a0,size:.035,transparent:true,opacity:.5,depthWrite:false}));L.add(dust);

  /* ---- 出入り口（カジノ ⇄ 地下） ---- */
  const DOOR_C={x:-12,z:-ROOM.z+.06};
  const cd=C3D.makeDoor(DOOR_C.x,DOOR_C.z,0,'⛏ 地下労働',false);C3D.addCasinoObj(cd);
  const DOOR_L={x:0,z:LZ+HZ-.06};
  C3D.makeDoor(DOOR_L.x,DOOR_L.z,Math.PI,'🎰 カジノへ',false,L);
  // 階段（雰囲気）
  {const sm=mat({color:0x55524c,roughness:1});for(let k=0;k<5;k++){const s=new THREE.Mesh(new THREE.BoxGeometry(2,.18*(k+1),.35),sm);s.position.set(DOOR_L.x+2.6,.09*(k+1),DOOR_L.z-.2-(4-k)*.35);L.add(s)}}

  C3D.addArea('labor',{group:L,fog:new THREE.Fog(0x14120f,10,32),bg:new THREE.Color(0x0c0b0a),far:60,
    msg:['地下労働施設に来ました','作業場に座ると働けます（掘削・積み上げ・仕分け）'],
    enter(){C3D.bounds={x0:-HX+.6,x1:HX-.6,z0:LZ-HZ+.8,z1:LZ+HZ-.6};player.pos.set(DOOR_L.x,1.6,DOOR_L.z-1.6);player.yaw=0},
    toCasino(){player.pos.set(DOOR_C.x,1.6,DOOR_C.z+1.6);player.yaw=Math.PI}});
  addStation({id:'door-labor',name:'地下労働施設へ',verb:'階段を下りる',group:null,center:new THREE.Vector3(DOOR_C.x,0,DOOR_C.z),radius:0,reach:1.8,
    approach:new THREE.Vector3(DOOR_C.x,0,DOOR_C.z+1.2),use:()=>C3D.goArea('labor')});
  addStation({id:'door-up',name:'カジノへ戻る',verb:'階段を上がる',group:null,center:new THREE.Vector3(DOOR_L.x,0,DOOR_L.z),radius:0,reach:1.8,
    approach:new THREE.Vector3(DOOR_L.x,0,DOOR_L.z-1.2),use:()=>Labor.offer(()=>C3D.goArea('casino'))});

  // 作業場の席（座ると目の前の作業ができる）
  const JOB_POS={dig:DIG,stack:STK,sort:SRT};
  for(const j of Labor.JOBS){
    const P=JOB_POS[j.id];let api=null;
    addStation({id:'labor-'+j.id,name:`${j.icon} ${j.name}`,verb:'働く',group:null,center:new THREE.Vector3(P.x,0,P.z-1),radius:0,reach:1.6,
      approach:new THREE.Vector3(P.x,0,P.z+.9),
      seat:{pos:new THREE.Vector3(P.x,1.9,P.z+2.8),look:new THREE.Vector3(P.x,1.3,P.z-2)},shift:.3,
      busy:()=>!!(api&&api.busy()),
      enter(el){api=Labor.mount(el,{onMsg:(t,s,c)=>say(t,s,c),onPay:w=>{bubble.userData.say(w>=200?'ほう、なかなかやるじゃないか':w>0?'よし、次の作業だ':'それじゃ日当は出せんな')}});
        say(`${j.name}の現場です`,j.desc);},
      leave(){api=null},
    });
  }

  /* ---- 動き ---- */
  let t=0;
  (function loop(){
    requestAnimationFrame(loop);
    if(C3D.area&&C3D.area()!=='labor')return;
    t+=1/60;
    workers.forEach(o=>{const{w,kind,ph}=o,s=Math.sin(t*(kind==='dig'?4:2.5)+ph);
      if(kind==='dig'){w.armR.rotation.x=-1.6-s*.9;w.armL.rotation.x=-1.4-s*.7;w.g.rotation.x=s*.04}
      else if(kind==='sort'){w.armR.rotation.x=-1.2+s*.4;w.armL.rotation.x=-1.2-s*.4}
      else if(kind==='carry'){// 資材を担いで行ったり来たり
        const k=(Math.sin(t*.35+ph)+1)/2;w.g.position.x=o.x0-k*3.2;w.g.rotation.y=Math.cos(t*.35+ph)>0?Math.PI/2:-Math.PI/2;w.g.position.y=Math.abs(Math.sin(t*5))*.03;w.armR.rotation.x=-2.6;w.armL.rotation.x=Math.sin(t*5)*.4}
      else{// 休憩：ときどき汗をぬぐう
        const wipe=Math.sin(t*.6+ph)>.7;w.armR.rotation.x=wipe?-2.4:-.3;w.armR.rotation.z=wipe?-.6:.12;w.head.rotation.x=wipe?.15:.5}});
    // 班長の見回り
    {const k=Math.sin(t*.18),x=-6+k*7,dir=Math.cos(t*.18)>0?1:-1,stop=Math.abs(Math.cos(t*.18))<.25;
     boss.g.position.x=x;boss.g.rotation.y=stop?Math.PI:dir>0?Math.PI/2:-Math.PI/2;boss.g.position.y=stop?0:Math.abs(Math.sin(t*4))*.02;
     boss.armR.rotation.x=stop?-1.9:-.3+Math.sin(t*4)*.3;boss.armL.rotation.x=-1.1;bubble.position.x=x}
    {const a=dust.geometry.attributes.position.array;for(let k=0;k<dustN;k++){a[k*3+1]+=Math.sin(t+k)*.002-.001;a[k*3]+=Math.cos(t*.5+k)*.002;if(a[k*3+1]<0)a[k*3+1]=H}dust.geometry.attributes.position.needsUpdate=true}
    hook.position.x=Math.sin(t*.7)*1.2;
    parcels.forEach(p=>{p.position.x+=1/60*.7;if(p.position.x>SRT.x+2.5)p.position.x-=5.4});
    bulbs.forEach(b=>{const f=Math.random()<.008?.25:1;b.l.intensity=1.1*f+Math.sin(t*3+b.ph)*.04});
    if((bossT-=1/60)<=0){bossT=6;bossI=(bossI+1)%BOSS_LINES.length;bubble.userData.say(BOSS_LINES[bossI])}
  })();
})();
