/* 3D 競馬場：カジノ右奥のドアから行ける屋外の競馬場。スタンドの観戦席に座って賭け、目の前のコースを8頭が走る。
   レース・オッズは Keiba（assets/keiba.js）と共通なので、2D の競馬ページとも同じレース */
(()=>{
  const {THREE,scene,camera,mat,canvasTex,addStation,dealer,say,player,ROOM}=C3D;
  const {fmt,esc}=Casino;
  const {A,Ri,W}=Keiba.TRACK;
  const TZ=-120;// コース中心の z（x は 0）
  const ZS=TZ+Ri+W;// 外ラチの z（スタンド側）
  const G=new THREE.Group();G.visible=false;scene.add(G);
  // カジノ側のもの（あとで隠す）。自分のアバターは両方で見せる
  const casinoObjs=scene.children.filter(o=>o!==G&&o!==Avatar.group);

  /* ---- 空・光 ---- */
  const sun=new THREE.DirectionalLight(0xfff1d6,1.25);sun.position.set(40,70,TZ+60);sun.target.position.set(0,0,TZ);G.add(sun,sun.target);
  const hemi=new THREE.HemisphereLight(0xd6ecff,0x5a7a3a,.85);G.add(hemi);
  const skyTex=(a,b,c)=>canvasTex(16,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,a);gr.addColorStop(.48,b);gr.addColorStop(.52,c);gr.addColorStop(1,c);g.fillStyle=gr;g.fillRect(0,0,w,h)});
  const SKY={'晴':skyTex('#4f93d8','#a9d3f2','#dfeef7'),'曇':skyTex('#8a96a3','#b9c2cb','#cfd6dc'),'小雨':skyTex('#6f7b88','#9aa5b0','#b4bcc4'),'雨':skyTex('#4f5966','#78838f','#929ca6')};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(150,24,12),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,map:SKY['晴']}));
  sky.position.set(0,0,TZ);G.add(sky);
  // 雲
  const cloudTex=canvasTex(256,128,(g,w,h)=>{for(let i=0;i<14;i++){const x=40+Math.random()*176,y=50+Math.random()*30,r=18+Math.random()*26;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.95)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)}});
  for(let i=0;i<9;i++){const c=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudTex,transparent:true,depthWrite:false,fog:false}));const a=i/9*Math.PI*2;c.position.set(Math.cos(a)*110,32+Math.random()*16,TZ+Math.sin(a)*110);c.scale.set(40+Math.random()*20,16,1);G.add(c)}
  // 遠くの山
  const hill=mat({color:0x5f8a6a,roughness:1});
  for(let i=0;i<10;i++){const a=Math.PI*(1.05+i*.09),m=new THREE.Mesh(new THREE.ConeGeometry(14+Math.random()*14,10+Math.random()*12,7),hill);m.position.set(Math.cos(a)*120,4,TZ+Math.sin(a)*95);G.add(m)}

  /* ---- 地面・コース ---- */
  const grassTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#4f8f3e';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=32){g.fillStyle=(y/32)%2?'rgba(255,255,255,.05)':'rgba(0,0,0,.04)';g.fillRect(0,y,w,32)}for(let k=0;k<2500;k++){g.fillStyle=`rgba(${20+Math.random()*40},${70+Math.random()*60},20,.35)`;g.fillRect(Math.random()*w,Math.random()*h,1,2)}},[30,30]);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(300,300),mat({map:grassTex,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.02,TZ);G.add(ground);
  const pts=(r,n=96)=>{const out=[];const L=4*A+2*Math.PI*r;for(let k=0;k<n;k++){let u=k/n*L,x,z;
    if(u<2*A){x=-A+u;z=r}else if((u-=2*A)<Math.PI*r){const t=Math.PI/2-u/r;x=A+r*Math.cos(t);z=r*Math.sin(t)}else if((u-=Math.PI*r)<2*A){x=A-u;z=-r}else{u-=2*A;const t=-Math.PI/2-u/r;x=-A+r*Math.cos(t);z=r*Math.sin(t)}
    out.push([x,z])}return out};
  function flat(r,inner,color,map,y){
    const sh=new THREE.Shape(pts(r).map(([x,z])=>new THREE.Vector2(x,-z)));
    if(inner)sh.holes.push(new THREE.Path(pts(inner).reverse().map(([x,z])=>new THREE.Vector2(x,-z))));
    const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),mat({color,map,roughness:1}));m.rotation.x=-Math.PI/2;m.position.set(0,y,TZ);G.add(m);return m;
  }
  const dirtTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#b98f5f';g.fillRect(0,0,w,h);for(let k=0;k<4000;k++){const c=150+Math.random()*60;g.fillStyle=`rgba(${c},${c*.75},${c*.5},.5)`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}},[.2,.2]);
  dirtTex.repeat.set(.12,.12);
  const turfTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#5aa648';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=32){g.fillStyle=(y/32)%2?'rgba(255,255,255,.06)':'rgba(0,0,0,.05)';g.fillRect(0,y,w,32)}for(let k=0;k<3000;k++){g.fillStyle=`rgba(${30+Math.random()*40},${100+Math.random()*60},30,.4)`;g.fillRect(Math.random()*w,Math.random()*h,1,2)}});turfTex.repeat.set(.12,.12);
  const course=flat(Ri+W,Ri,0xffffff,dirtTex,.01);
  // 芝が荒れた内側（茶色く見える）
  const worn=flat(Ri+W*.4,Ri,0x9a7a48,null,.014);worn.material.transparent=true;worn.material.opacity=.55;worn.visible=false;
  // 雨
  const rainN=1400,rainPos=new Float32Array(rainN*6);
  for(let k=0;k<rainN;k++){const x=(Math.random()-.5)*60,y=Math.random()*20,z=(Math.random()-.5)*60;rainPos.set([x,y,z,x-.05,y-.7,z],k*6)}
  const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
  const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xdfe8f2,transparent:true,opacity:.5}));rain.visible=false;rain.frustumCulled=false;G.add(rain);
  let condN=-1;
  function applyConditions(R){
    if(condN===R.n)return;condN=R.n;
    const turf=R.surface==='芝',wet=R.gi/3;
    course.material.map=turf?turfTex:dirtTex;course.material.color.setRGB(1-wet*(turf?.3:.45),1-wet*(turf?.3:.45),1-wet*(turf?.25:.4));course.material.needsUpdate=true;
    worn.visible=turf&&R.turf.lane<0;if(worn.visible)worn.material.opacity=R.turf.lane<-.7?.7:.45;
    sky.material.map=SKY[R.weather];sky.material.needsUpdate=true;
    const dim={'晴':1,'曇':.6,'小雨':.45,'雨':.35}[R.weather];sun.intensity=1.25*dim;hemi.intensity=.85*(.7+.3*dim);
    trackFog.color.set({'晴':0xcfe6f5,'曇':0xc3cad1,'小雨':0xa9b2bb,'雨':0x8f99a3}[R.weather]);trackFog.near=R.weather==='雨'?40:R.weather==='小雨'?60:90;
    trackBg.copy(trackFog.color);
    rain.visible=R.weather.includes('雨');rain.material.opacity=R.weather==='雨'?.55:.3;
    // ゲートをスタート地点へ（直線のどちらか）
    const p=Keiba.point(Keiba.startP(R),.5),back=p.z<0;
    gate.position.set(p.x,0,TZ+p.z);gate.rotation.y=back?Math.PI:0;
  }
  flat(Ri-.02,0,0x5aa24a,null,.008);
  // 内側の池と木
  const pond=new THREE.Mesh(new THREE.CircleGeometry(5,32),new THREE.MeshStandardMaterial({color:0x3f7fb8,roughness:.15,metalness:.2}));pond.rotation.x=-Math.PI/2;pond.scale.set(2.2,1,1);pond.position.set(-14,.03,TZ-6);G.add(pond);
  const trunkM=mat({color:0x5a3a20}),leafM=mat({color:0x2f6e34,roughness:.9});
  [[-22,TZ-2],[18,TZ-8],[22,TZ+3],[-6,TZ-10],[8,TZ-11]].forEach(([x,z])=>{const t=new THREE.Mesh(new THREE.CylinderGeometry(.25,.35,3,8),trunkM);t.position.set(x,1.5,z);G.add(t);const l=new THREE.Mesh(new THREE.SphereGeometry(2.2,12,10),leafM);l.position.set(x,4,z);G.add(l)});
  // ラチ（白い柵）
  const railM=mat({color:0xf8f8f4,roughness:.4});
  [Ri-.1,Ri+W+.1].forEach(r=>{
    const c=new THREE.CatmullRomCurve3(pts(r,160).map(([x,z])=>new THREE.Vector3(x,1.0,TZ+z)),true);
    G.add(new THREE.Mesh(new THREE.TubeGeometry(c,320,.06,6,true),railM));
    const ps=pts(r,80),inst=new THREE.InstancedMesh(new THREE.CylinderGeometry(.04,.04,1,6),railM,ps.length),m4=new THREE.Matrix4();
    ps.forEach(([x,z],i)=>{m4.makeTranslation(x,.5,TZ+z);inst.setMatrixAt(i,m4)});G.add(inst);
  });
  // ゴール板
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,3.2,8),railM);post.position.set(0,1.6,ZS+.5);G.add(post);
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.06,24),new THREE.MeshBasicMaterial({map:canvasTex(128,128,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#d8262f';g.beginPath();g.arc(64,64,52,0,7);g.fill();g.fillStyle='#fff';g.font='900 34px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('GOAL',64,66)})}));
  disc.rotation.x=Math.PI/2;disc.position.set(0,3.3,ZS+.5);G.add(disc);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(.05,W),new THREE.MeshBasicMaterial({color:0xffffff}));fl.rotation.x=-Math.PI/2;fl.position.set(0,.02,TZ+Ri+W/2);G.add(fl);
  // ゲート（受付中だけ）
  const gate=new THREE.Group();G.add(gate);
  {const gm=mat({color:0x2f7a4a,roughness:.6});const top=new THREE.Mesh(new THREE.BoxGeometry(1.6,.3,W),gm);top.position.set(.4,2.6,0);gate.add(top);
   for(let k=0;k<=8;k++){const z=-W/2+.48+k*.6;const p=new THREE.Mesh(new THREE.BoxGeometry(1.6,2.5,.06),gm);p.position.set(.4,1.25,z-.3);gate.add(p)}
   const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.28),new THREE.MeshBasicMaterial({map:canvasTex(256,48,(g,w,h)=>{g.fillStyle='#1f5a36';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='900 30px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('START',w/2,h/2+2)})}));sg.material.side=THREE.DoubleSide;sg.position.set(.4,2.6,W/2+.01);gate.add(sg)}

  /* ---- 馬 ---- */
  const COATS=[0x6b3a1e,0x8a4a22,0x3a2416,0x1c1410,0x9a6a3a,0x7a3218,0x5a4030,0xb08050];
  function numTex(no,silk){return canvasTex(64,64,(g,w,h)=>{g.fillStyle=silk[0];g.fillRect(0,0,w,h);g.fillStyle=silk[1];g.font='900 44px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(no,32,35)})}
  function makeHorse(h,i){
    const g=new THREE.Group();const coat=mat({color:COATS[(i*3+h.name.length)%COATS.length],roughness:.55});const dark=mat({color:0x15100c,roughness:.6});
    const body=new THREE.Group();body.position.y=1.32;g.add(body);
    const torso=new THREE.Mesh(new THREE.CylinderGeometry(.36,.38,1.25,14),coat);torso.rotation.x=Math.PI/2;body.add(torso);
    [[.62,.38],[-.62,.4]].forEach(([z,r])=>{const s=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),coat);s.position.z=z;s.scale.set(1,1,.9);body.add(s)});
    const neck=new THREE.Mesh(new THREE.CylinderGeometry(.16,.26,.9,10),coat);neck.position.set(0,.45,.95);neck.rotation.x=.75;body.add(neck);
    const head=new THREE.Mesh(new THREE.BoxGeometry(.2,.24,.6),coat);head.position.set(0,.8,1.32);head.rotation.x=.5;body.add(head);
    const mane=new THREE.Mesh(new THREE.BoxGeometry(.06,.12,.8),dark);mane.position.set(0,.58,.86);mane.rotation.x=.75;body.add(mane);
    [-.07,.07].forEach(x=>{const e=new THREE.Mesh(new THREE.ConeGeometry(.04,.14,6),coat);e.position.set(x,1.02,1.18);body.add(e)});
    const tail=new THREE.Mesh(new THREE.CylinderGeometry(.03,.09,.75,6),dark);tail.position.set(0,.1,-1.05);tail.rotation.x=-.6;body.add(tail);
    // ゼッケン（両側）
    const cloth=new THREE.Mesh(new THREE.BoxGeometry(.8,.42,.6),new THREE.MeshStandardMaterial({color:0xf4f4f0,roughness:.8}));cloth.position.set(0,.12,.05);body.add(cloth);
    const nt=numTex(h.no,h.silk);[-1,1].forEach(s=>{const n=new THREE.Mesh(new THREE.PlaneGeometry(.3,.3),new THREE.MeshBasicMaterial({map:nt}));n.position.set(s*.405,.12,.05);n.rotation.y=s*Math.PI/2;body.add(n)});
    // 騎手
    const silkM=mat({color:h.silk[0],roughness:.6}),silk2=mat({color:h.silk[1]==='#fff'?h.silk[0]:h.silk[1],roughness:.5});
    const jk=new THREE.Group();jk.position.set(0,.52,.15);body.add(jk);
    const jb=new THREE.Mesh(new THREE.BoxGeometry(.34,.42,.24),silkM);jb.position.set(0,.22,.05);jb.rotation.x=.7;jk.add(jb);
    const jh=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),silk2);jh.position.set(0,.5,.28);jk.add(jh);
    [-1,1].forEach(s=>{const a=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.4,6),silkM);a.position.set(s*.2,.2,.32);a.rotation.x=1.2;jk.add(a);const lg=new THREE.Mesh(new THREE.BoxGeometry(.09,.3,.28),mat({color:0xf4f4f0}));lg.position.set(s*.25,-.08,.12);jk.add(lg)});
    // 脚
    const legs=[[.2,.58],[-.2,.58],[.2,-.6],[-.2,-.6]].map(([x,z],k)=>{const pv=new THREE.Group();pv.position.set(x,1.22,z);
      const up=new THREE.Mesh(new THREE.CylinderGeometry(.08,.06,.62,8),coat);up.position.y=-.31;pv.add(up);
      const kn=new THREE.Group();kn.position.y=-.62;pv.add(kn);
      const lo=new THREE.Mesh(new THREE.CylinderGeometry(.05,.045,.55,8),coat);lo.position.y=-.27;kn.add(lo);
      const hf=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,.08,8),dark);hf.position.y=-.56;kn.add(hf);
      g.add(pv);return{pv,kn,ph:[0,.35,1.6,1.95][k]}});
    // 頭上の番号札
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:nt,depthWrite:false}));tag.scale.set(.55,.55,1);tag.position.y=3.05;g.add(tag);
    G.add(g);
    let t=Math.random()*6;
    return{g,step(dt,speed){// speed: 0（止まる）〜1（全力）
      t+=dt*(speed>.05?6.5+speed*4:1.2);
      legs.forEach(L=>{const a=Math.sin(t+L.ph*Math.PI);L.pv.rotation.x=a*.65*speed;L.kn.rotation.x=Math.max(0,-Math.cos(t+L.ph*Math.PI))*1.1*speed+.02});
      body.position.y=1.32+Math.abs(Math.sin(t))*.09*speed;body.rotation.x=Math.sin(t)*.05*speed;jk.position.y=.52+Math.sin(t+1)*.05*speed;
      tail.rotation.x=-.6-speed*.5+Math.sin(t*.7)*.1;head.rotation.x=.5+Math.sin(t)*.08*speed}};
  }
  let horses=[],raceN=-1;
  function buildHorses(R){horses.forEach(h=>G.remove(h.g));horses=R.horses.map((h,i)=>makeHorse(h,i));raceN=R.n}

  /* ---- 大型ビジョン ---- */
  const VW=1024,VH=512,vc=document.createElement('canvas');vc.width=VW;vc.height=VH;const vx=vc.getContext('2d');
  const vtex=new THREE.CanvasTexture(vc);vtex.encoding=THREE.sRGBEncoding;vtex.anisotropy=8;
  const vis=new THREE.Group();vis.position.set(0,0,TZ+4);G.add(vis);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(17,8.5),new THREE.MeshBasicMaterial({map:vtex,fog:false}));scr.position.y=7.2;vis.add(scr);
  const fr=new THREE.Mesh(new THREE.BoxGeometry(17.8,9.3,.5),mat({color:0x22262c,roughness:.5}));fr.position.set(0,7.2,-.3);vis.add(fr);
  [-6,6].forEach(x=>{const l=new THREE.Mesh(new THREE.BoxGeometry(.6,3,.6),mat({color:0x3a3f46}));l.position.set(x,1.5,-.3);vis.add(l)});
  function drawVision(P){
    const R=Keiba.race(P.n),pl=Keiba.pools(R,P),my=Keiba.my;
    vx.fillStyle='#0b1220';vx.fillRect(0,0,VW,VH);
    vx.fillStyle='#16233a';vx.fillRect(0,0,VW,64);
    vx.fillStyle='#ffd75a';vx.font='900 38px "Zen Kaku Gothic New",sans-serif';vx.textAlign='left';vx.textBaseline='middle';vx.fillText(`第${R.no}R ${R.title}`,24,34);vx.font='700 22px "Zen Kaku Gothic New",sans-serif';vx.fillStyle='#cfe0ff';vx.fillText(`${R.surface}${R.dist}m ${R.icon}${R.weather} 馬場${R.going}${R.turf?' 芝'+R.turf.name:''}`,330,34);
    vx.textAlign='right';vx.font='900 32px "Zen Kaku Gothic New",sans-serif';
    const L=Math.ceil(P.left);vx.fillStyle=P.ph==='bet'?'#7dff9a':P.ph==='race'?'#ffd75a':'#ff9a7a';
    vx.fillText(P.ph==='bet'?`発走まで ${Math.floor(L/60)}:${String(L%60).padStart(2,'0')}`:P.ph==='race'?'レース中':'確定',VW-24,34);
    const odds=my.r===P.n&&my.odds&&P.ph!=='bet'?my.odds:pl.odds;
    if(P.ph==='bet'){
      vx.textAlign='left';vx.font='700 22px "Zen Kaku Gothic New",sans-serif';vx.fillStyle='#9fb3d6';vx.fillText('単勝オッズ（賭けで変わります）',24,88);
      R.horses.forEach((h,i)=>{const col=i<4?0:1,row=i%4,x=24+col*500,y=120+row*92;
        vx.fillStyle=h.silk[0];vx.fillRect(x,y,64,72);vx.fillStyle=h.silk[1];vx.font='900 46px sans-serif';vx.textAlign='center';vx.fillText(h.no,x+32,y+38);
        vx.textAlign='left';vx.fillStyle='#fff';vx.font='700 30px "Zen Kaku Gothic New",sans-serif';vx.fillText(h.name,x+80,y+22);
        vx.fillStyle='#9fb3d6';vx.font='500 20px "Zen Kaku Gothic New",sans-serif';const rk=1+odds.filter(o=>o<odds[i]).length;vx.fillText(`${h.style} ・ ${rk}番人気 ・ 距${h.marks.dist} ${R.surface==='芝'?'芝':'ダ'}${h.marks.surf}${h.marks.mud?' 重'+h.marks.mud:''}${pl.users[i]?' ・ 👤':''}`,x+80,y+56);
        vx.textAlign='right';vx.fillStyle=rk===1?'#ffd75a':'#fff';vx.font='900 48px Georgia,serif';vx.fillText(odds[i]>=999?'—':odds[i].toFixed(1),x+470,y+40)});
    }else{
      const order=P.ph==='result'?R.sim.order:[...R.horses.keys()].sort((a,b)=>Keiba.pos(R,b,P.rt)-Keiba.pos(R,a,P.rt));
      vx.textAlign='left';vx.font='700 22px "Zen Kaku Gothic New",sans-serif';vx.fillStyle='#9fb3d6';vx.fillText(P.ph==='race'?'いまの順位':'着順',24,88);
      order.forEach((i,k)=>{const h=R.horses[i],x=24+(k<4?0:500),y=114+(k%4)*94;
        vx.fillStyle=k===0?'#ffd75a':'#fff';vx.font='900 44px Georgia,serif';vx.textAlign='left';vx.fillText(k+1,x,y+38);
        vx.fillStyle=h.silk[0];vx.fillRect(x+52,y+2,64,72);vx.fillStyle=h.silk[1];vx.font='900 46px sans-serif';vx.textAlign='center';vx.fillText(h.no,x+84,y+40);
        vx.textAlign='left';vx.fillStyle='#fff';vx.font='700 30px "Zen Kaku Gothic New",sans-serif';vx.fillText(h.name,x+130,y+26);
        if(P.ph==='result'&&k===0){vx.fillStyle='#ffd75a';vx.font='900 26px "Zen Kaku Gothic New",sans-serif';const o3=R.sim.order.slice(0,3).map(j=>j+1).join('-');vx.fillText(`単勝 ${odds[i].toFixed(1)}倍 ・ 3連単 ${fmt(Math.floor(Keiba.payOdds(pl,'tri',o3,R.sim.order)*100))}円`,x+130,y+60)}
        else{vx.fillStyle='#9fb3d6';vx.font='500 20px "Zen Kaku Gothic New",sans-serif';vx.fillText(`${odds[i].toFixed(1)}倍`,x+130,y+60)}});
    }
    vtex.needsUpdate=true;
  }

  /* ---- スタンド ---- */
  const standZ=ZS+4.2,ROWS=8,RD=.95,RH=.48,SX=24;
  const concrete=mat({color:0xc9c4ba,roughness:.9}),seatCols=[0xc8202f,0x2f62c8,0xf2cf2b,0x2f9a4a];
  for(let r=0;r<ROWS;r++){const st=new THREE.Mesh(new THREE.BoxGeometry(SX*2,RH*(r+1),RD),concrete);st.position.set(0,RH*(r+1)/2,standZ+r*RD+RD/2);G.add(st)}
  {const n=ROWS*44,inst=new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.42,.42),mat({color:0xffffff,roughness:.6}),n),m4=new THREE.Matrix4(),c=new THREE.Color();let k=0;
   for(let r=0;r<ROWS;r++)for(let j=0;j<44;j++){const x=-SX+.6+j*((SX*2-1.2)/43);m4.makeTranslation(x,RH*(r+1)+.21,standZ+r*RD+.35);inst.setMatrixAt(k,m4);c.setHex(seatCols[(r+(j>>3))%4]);inst.setColorAt(k,c);k++}
   G.add(inst)}
  const roofM=mat({color:0xe8e4dc,roughness:.7,side:THREE.DoubleSide});
  const roof=new THREE.Mesh(new THREE.PlaneGeometry(SX*2+2,ROWS*RD+3),roofM);roof.rotation.x=-Math.PI/2+.12;roof.position.set(0,RH*ROWS+4.2,standZ+ROWS*RD/2-.6);G.add(roof);
  for(let x=-SX;x<=SX;x+=8){const p=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,RH*ROWS+4.4,8),mat({color:0x9a9a9a,metalness:.5,roughness:.4}));p.position.set(x,(RH*ROWS+4.4)/2,standZ+ROWS*RD-.2);G.add(p)}
  const back=new THREE.Mesh(new THREE.BoxGeometry(SX*2+2,RH*ROWS+4.6,.4),concrete);back.position.set(0,(RH*ROWS+4.6)/2,standZ+ROWS*RD+.2);G.add(back);
  [-1,1].forEach(s=>{const w=new THREE.Mesh(new THREE.BoxGeometry(.4,RH*ROWS+4.6,ROWS*RD+.6),concrete);w.position.set(s*(SX+.9),(RH*ROWS+4.6)/2,standZ+ROWS*RD/2);G.add(w)});
  const signTex=canvasTex(1024,128,(g,w,h)=>{g.fillStyle='#14361f';g.fillRect(0,0,w,h);g.strokeStyle='#d9b25f';g.lineWidth=6;g.strokeRect(6,6,w-12,h-12);g.fillStyle='#f7d774';g.font='900 64px "Zen Kaku Gothic New",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('GAMBLER 競馬場',w/2,h/2+4)});
  const ss=new THREE.Mesh(new THREE.PlaneGeometry(14,1.75),new THREE.MeshBasicMaterial({map:signTex}));ss.position.set(0,RH*ROWS+3.6,standZ-.7);ss.rotation.x=.12;ss.rotation.y=Math.PI;G.add(ss);
  ss.rotation.y=0;ss.position.z=standZ-.7;ss.lookAt(0,RH*ROWS+3.6,TZ);
  // 前の広場（エプロン）
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(SX*2+2,standZ-ZS-.3),mat({color:0x9a958c,roughness:.95}));apron.rotation.x=-Math.PI/2;apron.position.set(0,.015,(ZS+.3+standZ)/2);G.add(apron);

  // 観客（CPU）
  const crowd=[];
  const CP=[0x2a3f6a,0x7a1f2b,0x3a5f3a,0x6a2a7a,0x8a5a1a,0x1f6a6a,0x444,0xa83a3a];
  for(let k=0;k<24;k++){const r=5+k%3,x=-SX+2+((k*7.3)%(SX*2-4));const ch=dealer(x,standZ+r*RD+.55,Math.PI,CP[k%CP.length]);ch.y0=RH*(r+1)-.55;ch.g.position.y=ch.y0;G.attach(ch.g);crowd.push(ch)}

  /* ---- ドア（カジノ ⇄ 競馬場） ---- */
  function door(x,z,ry,label,inG,parent){
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;(parent||(inG?G:scene)).add(g);
    const fm=mat({color:0xd9b25f,metalness:.8,roughness:.3});
    [-1,1].forEach(s=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.16,2.7,.2),fm);p.position.set(s*.92,1.35,.08);g.add(p)});
    const tp=new THREE.Mesh(new THREE.BoxGeometry(2,.18,.2),fm);tp.position.set(0,2.7,.08);g.add(tp);
    const pan=mat({color:0x3a1a10,roughness:.5});[-1,1].forEach(s=>{const d=new THREE.Mesh(new THREE.BoxGeometry(.84,2.55,.08),pan);d.position.set(s*.43,1.28,.02);g.add(d);const kn=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),fm);kn.position.set(s*.12,1.2,.1);g.add(kn)});
    const lt=canvasTex(512,128,(c,w,h)=>{c.fillStyle='#14361f';c.fillRect(0,0,w,h);c.strokeStyle='#d9b25f';c.lineWidth=6;c.strokeRect(5,5,w-10,h-10);c.fillStyle='#f7d774';c.font='900 52px "Zen Kaku Gothic New",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(label,w/2,h/2+3)});
    const sg=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.55),new THREE.MeshBasicMaterial({map:lt}));sg.position.set(0,3.15,.1);g.add(sg);
    return g;
  }
  const DOOR_C={x:12,z:-ROOM.z+.06};
  casinoObjs.push(door(DOOR_C.x,DOOR_C.z,0,'🐎 競馬場',false));
  const DOOR_T={x:-SX+3,z:standZ-.02};
  {const wall=new THREE.Mesh(new THREE.BoxGeometry(3,3,.3),concrete);wall.position.set(DOOR_T.x,1.5,standZ+.12);G.add(wall)}
  door(DOOR_T.x,DOOR_T.z,Math.PI,'🎰 カジノへ',true);

  /* ---- 移動 ---- */
  let area='casino';
  const fade=document.createElement('div');fade.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s;z-index:8';document.body.appendChild(fade);
  const casinoFog=scene.fog,casinoBg=scene.background;
  const trackFog=new THREE.Fog(0xcfe6f5,90,240),trackBg=new THREE.Color(0xa9d3f2);
  // ほかのエリア（地下労働施設など）はあとから登録できる：{group, fog, bg, far, enter(), toCasino(), msg:[見出し,説明]}
  const extra={};
  C3D.addArea=(name,def)=>{extra[name]=def;def.group.visible=false};
  C3D.addCasinoObj=o=>{casinoObjs.push(o);o.visible=area==='casino'};
  async function go(to){
    if(document.pointerLockElement)document.exitPointerLock();
    fade.style.opacity='1';await new Promise(r=>setTimeout(r,C3D.reduce()?0:380));
    const from=area;area=to;const T=to==='track',X=extra[to];
    casinoObjs.forEach(o=>o.visible=to==='casino');G.visible=T;for(const[k,d]of Object.entries(extra))d.group.visible=k===to;
    scene.fog=X?X.fog:T?trackFog:casinoFog;scene.background=X?X.bg:T?trackBg:casinoBg;camera.far=X?X.far:T?300:120;camera.updateProjectionMatrix();
    if(X)X.enter();
    else if(T){C3D.bounds={x0:-SX+.6,x1:SX-.6,z0:ZS+.7,z1:standZ-.5};player.pos.set(DOOR_T.x+.4,1.6,standZ-1.5);player.yaw=-.5}
    else{C3D.bounds=null;if(extra[from])extra[from].toCasino();else{player.pos.set(DOOR_C.x,1.6,DOOR_C.z+1.6);player.yaw=Math.PI}}
    player.pitch=-.05;Online.push&&Online.push();
    setTimeout(()=>fade.style.opacity='0',60);
    Fx.sound('stop');
    if(X)toast(...X.msg);else toast(T?'競馬場に来ました':'カジノに戻りました',T?'スタンド前の「観戦席」に座ると賭けられます':'');
  }
  addStation({id:'door-track',name:'競馬場へ',verb:'ドアを通る',group:null,center:new THREE.Vector3(DOOR_C.x,0,DOOR_C.z),radius:0,reach:1.8,
    approach:new THREE.Vector3(DOOR_C.x,0,DOOR_C.z+1.2),use:()=>go('track')});
  addStation({id:'door-casino',name:'カジノへ戻る',verb:'ドアを通る',group:null,center:new THREE.Vector3(DOOR_T.x,0,DOOR_T.z),radius:0,reach:1.8,
    approach:new THREE.Vector3(DOOR_T.x,0,DOOR_T.z-1.2),use:()=>go('casino')});

  /* ---- お知らせ（歩いているとき） ---- */
  const tw=document.createElement('div');tw.style.cssText='position:fixed;left:50%;top:76px;translate:-50% 0;z-index:7;background:rgba(10,24,16,.9);border:1px solid #d9b25f;border-radius:14px;padding:8px 16px;color:#fff3cf;font:700 15px "Zen Kaku Gothic New",sans-serif;text-align:center;pointer-events:none;opacity:0;transition:opacity .3s;max-width:90vw';document.body.appendChild(tw);
  let twT=0;function toast(t,sub=''){tw.innerHTML=esc(t)+(sub?`<br><small style="font-weight:500;opacity:.85">${esc(sub)}</small>`:'');tw.style.opacity='1';clearTimeout(twT);twT=setTimeout(()=>tw.style.opacity='0',3800)}

  /* ---- 観戦席 ---- */
  let follow=true,seatX=0;
  const seatRow=5,seatY=RH*(seatRow+1)+1.15,seatZ=standZ+seatRow*RD+.35;
  const lookAt=new THREE.Vector3(0,1,TZ+6),lookCur=new THREE.Vector3(0,1,TZ+6);
  const st=addStation({id:'stand',name:'観戦席',group:null,center:new THREE.Vector3(0,0,ZS),radius:0,reach:1.4,
    dist:p=>p.z<ZS?99:Math.hypot(Math.max(0,Math.abs(p.x)-(SX-2)),p.z-(standZ-.9))*(p.z>ZS?1:9),
    approach:new THREE.Vector3(0,0,standZ-.9),
    seat:{pos:new THREE.Vector3(0,seatY,seatZ),look:new THREE.Vector3(0,1,TZ+6)},shift:innerWidth<innerHeight?.3:.24,
    beforeSit(){seatX=Math.max(-SX+2,Math.min(SX-2,player.pos.x));this.seat.pos.x=seatX;this.seat.look.set(seatX*.4,2.2,TZ+6);lookCur.copy(this.seat.look);this.approach.x=seatX},
    enter(el){
      el.innerHTML=`<div class="g-row" style="justify-content:center;gap:8px;margin-bottom:2px"><button type="button" class="btn mini" id="kbFollow"></button></div><div id="kbUI"></div>`;
      const paintF=()=>{const b=document.getElementById('kbFollow');if(b)b.textContent=follow?'🎥 レースを目で追う：オン':'🎥 レースを目で追う：オフ'};paintF();
      document.getElementById('kbFollow').onclick=()=>{follow=!follow;paintF()};
      Keiba.mountUI(document.getElementById('kbUI'),{compact:true,onMsg:(t,s,c)=>say(t,s,c)});
      const P=Keiba.phase();say(P.ph==='bet'?'賭け方を選んで、馬に賭けましょう':P.ph==='race'?'レース中です':'結果が出ました',P.ph==='bet'?Keiba.condText(Keiba.race(P.n)):'次のレースの受付をお待ちください');
    },
    leave(){},
    update(dt){
      if(area!=='track')return;
      const P=Keiba.phase(),R=Keiba.race(P.n);
      if(R.n!==raceN)buildHorses(R);
      applyConditions(R);
      if(rain.visible){rain.position.set(camera.position.x,camera.position.y-8,camera.position.z);const a=rain.geometry.attributes.position.array;for(let k=0;k<rainN;k++){const o=k*6;let y=a[o+1]-dt*24;if(y<0)y+=20;a[o+1]=y;a[o+4]=y-.7}rain.geometry.attributes.position.needsUpdate=true}
      const rt=P.ph==='bet'?0:P.rt;
      let lead=null,ld=-1;
      horses.forEach((h,i)=>{
        const a=Keiba.horseAt(R,i,rt),b=Keiba.horseAt(R,i,rt-.2);
        h.g.position.set(a.x,0,TZ+a.z);h.g.rotation.y=a.dir;
        const sp=P.ph==='bet'?0:Math.min(1,Math.hypot(a.x-b.x,a.z-b.z)/.2/7);
        h.step(dt,sp);
        if(a.d>ld&&a.d<1.02){ld=a.d;lead=a}
      });
      gate.visible=P.ph==='bet';
      // 座っていて、レース中は先頭あたりを目で追う
      if(C3D.mode==='seated'&&C3D.current===st){
        if(follow&&P.ph==='race'&&lead)lookAt.set(lead.x*.92,1,TZ+lead.z);else lookAt.copy(st.seat.look);
        lookCur.lerp(lookAt,Math.min(1,dt*2.2));camera.lookAt(lookCur);
      }
    },
  });
  // 観客のしぐさ（レース中は立って腕を上げる）
  let visT=0,lastPh='',lastLeft=0;
  (function loop(){
    requestAnimationFrame(loop);
    const P=Keiba.phase();
    if(area==='track'){
      visT-=1/60;if(visT<=0){visT=.5;drawVision(P)}
      const hot=P.ph==='race'&&P.rt>28||P.ph==='result'&&P.k-Keiba.BET-Keiba.RACE<5;
      const now=performance.now()/1000;
      crowd.forEach((c,k)=>{c.auto=!hot;if(hot){c.armL.rotation.x=-2.6+Math.sin(now*6+k)*.3;c.armR.rotation.x=-2.6+Math.sin(now*6+k+1)*.3;c.g.position.y=c.y0+Math.abs(Math.sin(now*5+k))*.12}});
    }
    if(lastPh&&P.ph!==lastPh){
      const R=Keiba.race(P.n);
      if(P.ph==='race'&&area==='track'){Fx.sound('gate');toast('スタート！',`第${R.no}R ${R.title}`)}
      if(P.ph==='result'&&area==='track'){const w=R.sim.order[0];toast(`1着 ${w+1}番 ${R.horses[w].name}`,'次のレースの受付がまもなく始まります')}
      if(P.ph==='bet'&&area==='track')toast('次のレースの受付が始まりました','観戦席で賭けられます');
    }
    if(area==='track'&&P.ph==='bet'&&Math.ceil(P.left)===8&&lastLeft!==8)Fx.sound('fanfare');
    lastLeft=Math.ceil(P.left);lastPh=P.ph;
  })();

  // 払い戻し（どこにいても）
  Keiba.onSettle(({R,win,stake,pay,net,hits})=>{
    const h=R.horses[win-1],hl=hits.map(x=>`${x.label} ${x.odds.toFixed(1)}倍`).join(' ・ ');
    Rec.add('keiba',{net,stake,label:pay>0?`${hits[0].label} 的中`:`はずれ（1着 ${win}番）`});
    if(pay>0){Fx.win({net,stake,label:hits[0].label});toast(`競馬 的中！ +${fmt(pay)}`,hl)}
    else toast(`競馬 はずれ（−${fmt(stake)}）`,`1着は ${win}番 ${h.name}`);
    if(C3D.current===st)pay>0?say(`的中！ +${fmt(pay)}`,hl,'win'):say(`はずれ　1着は ${win}番 ${h.name}`,`賭け合計 ${fmt(stake)}`,'lose');
  });
  C3D.area=()=>area;C3D.goArea=go;C3D.toast=toast;C3D.makeDoor=door;
})();
