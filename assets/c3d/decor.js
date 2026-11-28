/* インテリアと装飾：椅子、噴水、バー、ラウンジ、換金所、柱、植物、絵、入口、壁の照明、影 */
(()=>{
  const {THREE,scene,canvasTex,mat,addObstacle,sign,ROOM}=C3D;
  const add=(m,x,y,z,ry=0)=>{m.position.set(x,y,z);m.rotation.y=ry;scene.add(m);return m};
  const M={
    gold:mat({color:0xd9b25f,metalness:.85,roughness:.28}),
    wood:mat({color:0x4a2810,roughness:.55}),
    dark:mat({color:0x1a0b0d,roughness:.7}),
    velvet:mat({color:0x8a1222,roughness:.85}),
    velvet2:mat({color:0x1f3f2a,roughness:.9}),
    leather:mat({color:0x3a1a10,roughness:.6}),
    marble:mat({map:canvasTex(256,256,(g,w,h)=>{g.fillStyle='#ece6da';g.fillRect(0,0,w,h);g.strokeStyle='rgba(120,110,100,.35)';g.lineWidth=1.5;for(let i=0;i<14;i++){g.beginPath();let x=Math.random()*w,y=0;g.moveTo(x,y);while(y<h){x+=(Math.random()-.5)*30;y+=12;g.lineTo(x,y)}g.stroke()}}),roughness:.25,metalness:.05}),
    pot:mat({color:0x2a2420,roughness:.4,metalness:.3}),
    leaf:mat({color:0x2f6b35,roughness:.8}),
    leaf2:mat({color:0x3f8a44,roughness:.8}),
  };
  /* 影（物の下のぼかし） */
  const shadowTex=canvasTex(128,128,(g,w,h)=>{const gr=g.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)});
  const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});
  const shadowGeo=new THREE.PlaneGeometry(1,1);
  function shadow(x,z,sx,sz=sx){const m=new THREE.Mesh(shadowGeo,shadowMat);m.rotation.x=-Math.PI/2;m.scale.set(sx,sz,1);m.position.set(x,.006,z);scene.add(m)}

  /* ---- テーブルの椅子 ---- */
  // 椅子はまとめて描く（InstancedMesh）ので軽い
  const chairParts=[
    {geo:new THREE.BoxGeometry(.48,.1,.46),mat:M.velvet,list:[[0,.5,0,0]]},
    {geo:new THREE.BoxGeometry(.48,.62,.08),mat:M.velvet,list:[[0,.84,.21,-.08]]},
    {geo:new THREE.BoxGeometry(.5,.04,.48),mat:M.gold,list:[[0,.44,0,0]]},
    {geo:new THREE.CylinderGeometry(.022,.018,.46,8),mat:M.gold,list:[[-.2,.22,-.19,0],[.2,.22,-.19,0],[-.2,.22,.19,0],[.2,.22,.19,0]]},
  ];
  const chairs=[];
  function chair(x,z,cx,cz){chairs.push([x,z,Math.atan2(-(cx-x),-(cz-z))]);shadow(x,z,.8);addObstacle({x,z,r:.28})}
  function buildChairs(){
    const o=new THREE.Object3D(),p=new THREE.Object3D();
    for(const part of chairParts){
      const im=new THREE.InstancedMesh(part.geo,part.mat,chairs.length*part.list.length);let i=0;
      for(const[x,z,ry]of chairs)for(const[lx,ly,lz,rx]of part.list){p.position.set(x,0,z);p.rotation.set(0,ry,0);p.updateMatrix();o.position.set(lx,ly,lz);o.rotation.set(rx,0,0);o.updateMatrix();im.setMatrixAt(i++,p.matrix.clone().multiply(o.matrix))}
      scene.add(im);
    }
  }
  const tables=[{c:[-8,-6],rx:2.2,rz:1.4,a:[30,70,110,150]},{c:[-8,6],rx:1.6,rz:1.6,a:[35,75,105,145]},{c:[8,6],rx:2.0,rz:1.3,a:[30,70,110,150]},{c:[8,-6],rx:2.0,rz:1.3,a:[25,60,90,120,155]}];
  tables.forEach(({c,rx,rz,a})=>{shadow(c[0],c[1],rx*1.9,rz*2);a.forEach(d=>{const t=d*Math.PI/180;chair(c[0]+Math.cos(t)*rx,c[1]+Math.sin(t)*rz,c[0],c[1])})});
  buildChairs();
  // スロットの影
  for(let i=0;i<5;i++)shadow(-4+i*2,-13.05,1.2,.9);

  /* ---- 中央の噴水 ---- */
  {
    const F=new THREE.Group();F.position.set(0,0,3);
    const floorRing=new THREE.Mesh(new THREE.CircleGeometry(2.4,48),M.marble);floorRing.rotation.x=-Math.PI/2;floorRing.position.y=.004;F.add(floorRing);
    const basin=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.6,.5,48,1,true),M.marble);basin.position.y=.25;F.add(basin);
    const lip=new THREE.Mesh(new THREE.TorusGeometry(1.52,.09,10,48),M.marble);lip.rotation.x=Math.PI/2;lip.position.y=.5;F.add(lip);
    const waterTex=canvasTex(256,256,(g,w,h)=>{const gr=g.createRadialGradient(w/2,h/2,10,w/2,h/2,w/2);gr.addColorStop(0,'#5fb6d6');gr.addColorStop(1,'#1f5f7a');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;for(let r=20;r<w/2;r+=18){g.beginPath();g.arc(w/2,h/2,r,0,7);g.stroke()}});
    const water=new THREE.Mesh(new THREE.CircleGeometry(1.5,48),new THREE.MeshStandardMaterial({map:waterTex,roughness:.05,metalness:.1,transparent:true,opacity:.85}));water.rotation.x=-Math.PI/2;water.position.y=.42;F.add(water);
    const col=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,1.3,20),M.marble);col.position.y=1.0;F.add(col);
    const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.75,.25,.25,32),M.gold);bowl.position.y=1.6;F.add(bowl);
    const bowlW=new THREE.Mesh(new THREE.CircleGeometry(.68,32),water.material);bowlW.rotation.x=-Math.PI/2;bowlW.position.y=1.71;F.add(bowlW);
    const top=new THREE.Mesh(new THREE.SphereGeometry(.18,20,14),M.gold);top.position.y=1.95;F.add(top);
    // 水の流れ（半透明の円錐）
    const fall=new THREE.Mesh(new THREE.CylinderGeometry(.72,1.25,1.2,32,1,true),new THREE.MeshBasicMaterial({color:0xbfe8ff,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}));fall.position.y=1.05;F.add(fall);
    const jet=new THREE.Mesh(new THREE.ConeGeometry(.05,.5,10,1,true),new THREE.MeshBasicMaterial({color:0xdff4ff,transparent:true,opacity:.5,depthWrite:false}));jet.position.y=2.3;F.add(jet);
    // 噴水の灯り
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;const l=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),new THREE.MeshBasicMaterial({color:0xfff0b0}));l.position.set(Math.cos(a)*1.52,.58,Math.sin(a)*1.52);F.add(l)}
    scene.add(F);shadow(0,3,4.4);addObstacle({x:0,z:3,r:1.65});
    let t=0;const tick=()=>{t+=.016;waterTex.offset.set(Math.sin(t)*.01,Math.cos(t*.7)*.01);waterTex.rotation=t*.05;waterTex.center.set(.5,.5);fall.material.opacity=.13+Math.sin(t*3)*.03;jet.scale.y=1+Math.sin(t*5)*.12;requestAnimationFrame(tick)};tick();
  }

  /* ---- バー（右の壁） ---- */
  {
    const X=17.4,Z0=-3.5,Z1=4.5,L=Z1-Z0,ZC=(Z0+Z1)/2;
    const counter=new THREE.Mesh(new THREE.BoxGeometry(.8,1.05,L),M.wood);add(counter,X,.525,ZC);
    const topB=new THREE.Mesh(new THREE.BoxGeometry(1.0,.06,L+.2),M.marble);add(topB,X,1.08,ZC);
    const rail=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,L),M.gold);add(rail,X-.45,.2,ZC);
    const panelTex=canvasTex(256,64,(g,w,h)=>{g.fillStyle='#3a1d0c';g.fillRect(0,0,w,h);g.strokeStyle='#d9b25f';g.lineWidth=2;for(let x=8;x<w;x+=40)g.strokeRect(x,8,32,h-16)},[L/2,1]);
    const front=new THREE.Mesh(new THREE.PlaneGeometry(L,.9),mat({map:panelTex,roughness:.6}));front.position.set(X-.41,.5,ZC);front.rotation.y=-Math.PI/2;scene.add(front);
    // 後ろの棚とボトル
    const shelfBack=new THREE.Mesh(new THREE.BoxGeometry(.3,2.4,L),M.dark);add(shelfBack,ROOM.x-.16,1.6,ZC);
    const mirror=new THREE.Mesh(new THREE.PlaneGeometry(L-.4,1.8),new THREE.MeshStandardMaterial({color:0x8a7a70,metalness:.9,roughness:.15}));mirror.position.set(ROOM.x-.32,1.7,ZC);mirror.rotation.y=-Math.PI/2;scene.add(mirror);
    const bottleCols=[0x2f6b35,0x7a1f2b,0xc9a24a,0x3a5f9a,0xe8e2d0,0x5a2a1a];
    const bGeo=new THREE.CylinderGeometry(.04,.045,.26,10),nGeo=new THREE.CylinderGeometry(.012,.02,.1,8);
    const spots=[];[1.0,1.55,2.1].forEach(y=>{const sh=new THREE.Mesh(new THREE.BoxGeometry(.32,.03,L-.2),M.gold);add(sh,ROOM.x-.4,y,ZC);for(let z=Z0+.3;z<Z1-.2;z+=.17)spots.push([y,z])});
    const bm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.12,metalness:.1});
    const bI=new THREE.InstancedMesh(bGeo,bm,spots.length),nI=new THREE.InstancedMesh(nGeo,bm,spots.length),o=new THREE.Object3D(),col=new THREE.Color();
    spots.forEach(([y,z],i)=>{col.set(bottleCols[Math.floor(Math.random()*bottleCols.length)]);o.position.set(ROOM.x-.4,y+.145,z);o.updateMatrix();bI.setMatrixAt(i,o.matrix);bI.setColorAt(i,col);o.position.y=y+.32;o.updateMatrix();nI.setMatrixAt(i,o.matrix);nI.setColorAt(i,col)});
    scene.add(bI,nI);
    // グラスとスツール
    for(let z=Z0+.6;z<Z1;z+=1.3){
      const st=new THREE.Group();const s=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.08,20),M.velvet);s.position.y=.78;st.add(s);const p=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.74,10),M.gold);p.position.y=.39;st.add(p);const b=new THREE.Mesh(new THREE.CylinderGeometry(.2,.22,.03,20),M.gold);b.position.y=.015;st.add(b);const r=new THREE.Mesh(new THREE.TorusGeometry(.15,.012,6,16),M.gold);r.rotation.x=Math.PI/2;r.position.y=.3;st.add(r);
      add(st,X-.95,0,z);shadow(X-.95,z,.6);
      const glass=new THREE.Mesh(new THREE.CylinderGeometry(.035,.025,.1,12),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.35,roughness:0}));add(glass,X-.15,1.16,z+.2);
    }
    sign('BAR',ROOM.x-.08,3.3,ZC,-Math.PI/2,'#7fd0ff',2.4);
    const barLight=new THREE.PointLight(0xffc890,.9,9,1.6);barLight.position.set(X-1,2.6,ZC);scene.add(barLight);
    addObstacle({x:X,z:ZC,w:1.0,d:L+.2});addObstacle({x:ROOM.x-.3,z:ZC,w:.6,d:L});
  }

  /* ---- ラウンジ（左の壁） ---- */
  {
    const Z=1,X=-16.8;
    const rug=new THREE.Mesh(new THREE.PlaneGeometry(5,4.2),mat({map:canvasTex(256,220,(g,w,h)=>{g.fillStyle='#1f2f4a';g.fillRect(0,0,w,h);g.strokeStyle='#d9b25f';g.lineWidth=6;g.strokeRect(10,10,w-20,h-20);g.lineWidth=2;g.strokeRect(24,24,w-48,h-48);g.fillStyle='#2f4a6a';g.beginPath();g.ellipse(w/2,h/2,60,44,0,0,7);g.fill();g.stroke()}),roughness:1}));
    rug.rotation.x=-Math.PI/2;rug.position.set(X,.008,Z);scene.add(rug);
    function sofa(x,z,ry){
      const g=new THREE.Group();
      const base=new THREE.Mesh(new THREE.BoxGeometry(2.2,.42,.9),M.velvet2);base.position.y=.31;g.add(base);
      const seat=new THREE.Mesh(new THREE.BoxGeometry(2.0,.14,.75),M.velvet2);seat.position.set(0,.58,-.05);g.add(seat);
      const back=new THREE.Mesh(new THREE.BoxGeometry(2.2,.65,.22),M.velvet2);back.position.set(0,.78,.36);g.add(back);
      [-1.05,1.05].forEach(ax=>{const a=new THREE.Mesh(new THREE.BoxGeometry(.2,.32,.9),M.velvet2);a.position.set(ax,.66,0);g.add(a)});
      [[-1,-.38],[1,-.38],[-1,.38],[1,.38]].forEach(([lx,lz])=>{const l=new THREE.Mesh(new THREE.CylinderGeometry(.03,.02,.12,8),M.gold);l.position.set(lx,.06,lz);g.add(l)});
      for(let i=-1;i<=1;i+=2){const c=new THREE.Mesh(new THREE.BoxGeometry(.4,.36,.12),M.velvet);c.position.set(i*.6,.78,.22);c.rotation.x=-.2;g.add(c)}
      g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);shadow(x,z,2.6,1.4);
    }
    sofa(-18.9,Z,Math.PI/2);sofa(-14.7,Z,-Math.PI/2);
    addObstacle({x:-18.9,z:Z,w:.9,d:2.2});addObstacle({x:-14.7,z:Z,w:.9,d:2.2});
    const tbl=new THREE.Group();const tt=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.05,32),M.marble);tt.position.y=.45;tbl.add(tt);const tl=new THREE.Mesh(new THREE.CylinderGeometry(.06,.18,.42,16),M.gold);tl.position.y=.21;tbl.add(tl);
    add(tbl,X,0,Z);shadow(X,Z,1.2);addObstacle({x:X,z:Z,r:.55});
    // テーブルの上：チップの山とグラス
    const chipCols=[0x3d6fb6,0xb5332b,0x222222,0x7b3fa0];
    chipCols.forEach((c,i)=>{const ch=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.013*(4+i),16),mat({color:c,roughness:.4}));ch.position.set(X-.2+i*.12,.475+.0065*(4+i),Z+.1);scene.add(ch)});
    // ランプ
    [[-19.3,Z+2.3],[-19.3,Z-2.3]].forEach(([x,z])=>{const g=new THREE.Group();const p=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,1.5,8),M.gold);p.position.y=.75;g.add(p);const b=new THREE.Mesh(new THREE.CylinderGeometry(.15,.2,.04,20),M.gold);b.position.y=.02;g.add(b);const sh=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,.32,20,1,true),new THREE.MeshStandardMaterial({color:0xf3e2c0,emissive:0xffd8a0,emissiveIntensity:.8,side:THREE.DoubleSide}));sh.position.y=1.55;g.add(sh);add(g,x,0,z);addObstacle({x,z,r:.25})});
    const ll=new THREE.PointLight(0xffd0a0,.7,7,1.8);ll.position.set(X,2,Z);scene.add(ll);
    sign('LOUNGE',-ROOM.x+.08,3.3,Z,Math.PI/2,'#9fd4a0',2.6);
  }

  /* ---- 換金所（左奥） ---- */
  {
    const X=-17.2,Z=-12.4;
    const booth=new THREE.Group();booth.position.set(X,0,Z);
    const wall=new THREE.Mesh(new THREE.BoxGeometry(4.2,1.1,.5),M.wood);wall.position.y=.55;booth.add(wall);
    const top=new THREE.Mesh(new THREE.BoxGeometry(4.4,.06,.7),M.marble);top.position.y=1.13;booth.add(top);
    for(let i=0;i<22;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1.4,6),M.gold);b.position.set(-2.05+i*.195,1.86,.15);booth.add(b)}
    const head=new THREE.Mesh(new THREE.BoxGeometry(4.4,.3,.6),M.gold);head.position.set(0,2.6,0);booth.add(head);
    const win1=new THREE.Mesh(new THREE.PlaneGeometry(.7,.35),new THREE.MeshBasicMaterial({color:0x1a0b0d}));win1.position.set(0,1.45,.16);booth.add(win1);
    const inside=new THREE.PointLight(0xfff0c0,.5,4);inside.position.set(0,2,-.8);booth.add(inside);
    booth.rotation.y=.35;scene.add(booth);
    const tex=canvasTex(512,128,(g,w,h)=>{g.fillStyle='#14090b';g.fillRect(0,0,w,h);g.font='900 60px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f7d774';g.shadowColor='#f7d774';g.shadowBlur=14;g.fillText('CASHIER',w/2,h/2)});
    const s=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.65),new THREE.MeshBasicMaterial({map:tex}));s.position.set(0,3.1,0);booth.add(s);
    // 係員
    C3D.dealer(X-.3,Z-.9,.35,0x2a2a33);
    addObstacle({x:X,z:Z,w:4.6,d:1.6});shadow(X,Z,4.8,1.6);
  }

  /* ---- 柱 ---- */
  [[-13.5,-10],[13.5,-10],[-13.5,10],[13.5,10]].forEach(([x,z])=>{
    const p=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,ROOM.h,24),M.marble);add(p,x,ROOM.h/2,z);
    [.3,ROOM.h-.4].forEach(y=>{const r=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.3,24),M.gold);add(r,x,y,z)});
    const r2=new THREE.Mesh(new THREE.TorusGeometry(.4,.03,8,24),M.gold);r2.rotation.x=Math.PI/2;add(r2,x,1.2,z);
    shadow(x,z,1.4);addObstacle({x,z,r:.5});
  });

  /* ---- 観葉植物 ---- */
  function plant(x,z,s=1){
    const g=new THREE.Group();
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(.32*s,.24*s,.6*s,20),M.pot);pot.position.y=.3*s;g.add(pot);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(.32*s,.025,6,20),M.gold);rim.rotation.x=Math.PI/2;rim.position.y=.6*s;g.add(rim);
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.04*s,.06*s,1.2*s,8),M.wood);trunk.position.y=1.1*s;g.add(trunk);
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2,leaf=new THREE.Mesh(new THREE.ConeGeometry(.12*s,.9*s,4),i%2?M.leaf:M.leaf2);leaf.position.set(Math.cos(a)*.32*s,1.6*s+Math.random()*.15,Math.sin(a)*.32*s);leaf.rotation.set(Math.sin(a)*1.1,0,-Math.cos(a)*1.1);g.add(leaf)}
    const bush=new THREE.Mesh(new THREE.IcosahedronGeometry(.32*s,0),M.leaf);bush.position.y=.78*s;g.add(bush);
    add(g,x,0,z,Math.random()*6);shadow(x,z,1.1*s);addObstacle({x,z,r:.35*s});
  }
  [[-19,14],[19,14],[19,-14],[-6.4,-13.4],[6.4,-13.4],[-3.2,14.2],[3.2,14.2],[12.6,0],[-12.6,-4],[-12.6,6],[19.1,-5],[19.1,6]].forEach(([x,z])=>plant(x,z));

  /* ---- 壁の絵（オリジナルの抽象画） ---- */
  const palettes=[['#1f3f7a','#d9b25f','#e8452c'],['#2f6b35','#f3e2c0','#7a1f2b'],['#6a2a7a','#f7d774','#4fc1e8'],['#14090b','#d9b25f','#c8202f'],['#3a5f9a','#e8e2d0','#f2b833'],['#7a1f2b','#2f9a4a','#f7d774']];
  function painting(x,y,z,ry,w,h,pi){
    const p=palettes[pi%palettes.length];
    const tex=canvasTex(256,Math.round(256*h/w),(g,W,H)=>{g.fillStyle=p[0];g.fillRect(0,0,W,H);
      for(let i=0;i<7;i++){g.fillStyle=p[1+i%2];g.globalAlpha=.55+Math.random()*.4;const kind=(pi+i)%3;
        if(kind===0){g.beginPath();g.arc(Math.random()*W,Math.random()*H,10+Math.random()*W*.25,0,7);g.fill()}
        else if(kind===1){g.save();g.translate(Math.random()*W,Math.random()*H);g.rotate(Math.random()*3);g.fillRect(-W*.2,-6,W*.4,12+Math.random()*30);g.restore()}
        else{g.beginPath();g.moveTo(Math.random()*W,Math.random()*H);g.lineTo(Math.random()*W,Math.random()*H);g.lineTo(Math.random()*W,Math.random()*H);g.closePath();g.fill()}}
      g.globalAlpha=1});
    const grp=new THREE.Group();
    const frame=new THREE.Mesh(new THREE.BoxGeometry(w+.16,h+.16,.06),M.gold);grp.add(frame);
    const art=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat({map:tex,roughness:.8}));art.position.z=.035;grp.add(art);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(w*.5,.04,.12),M.gold);lamp.position.set(0,h/2+.2,.08);grp.add(lamp);
    grp.position.set(x,y,z);grp.rotation.y=ry;scene.add(grp);
  }
  painting(-ROOM.x+.06,2.6,-7,Math.PI/2,1.8,1.2,0);painting(-ROOM.x+.06,2.6,7.5,Math.PI/2,1.4,1.8,1);painting(-ROOM.x+.06,2.8,-3.2,Math.PI/2,1.2,.9,4);
  painting(ROOM.x-.06,2.6,-9.5,-Math.PI/2,1.8,1.2,2);painting(ROOM.x-.06,2.6,10,-Math.PI/2,1.4,1.8,3);
  painting(-9,2.7,ROOM.z-.06,Math.PI,2.2,1.4,5);painting(9,2.7,ROOM.z-.06,Math.PI,2.2,1.4,0);
  painting(-12,3.0,-ROOM.z+.06,0,1.6,1.1,3);painting(12,3.0,-ROOM.z+.06,0,1.6,1.1,1);

  /* ---- 入口の扉（手前の壁） ---- */
  {
    const g=new THREE.Group();g.position.set(0,0,ROOM.z-.05);g.rotation.y=Math.PI;
    const frame=new THREE.Mesh(new THREE.BoxGeometry(3.2,3.4,.12),M.gold);frame.position.y=1.7;g.add(frame);
    const doorTex=canvasTex(128,256,(x,w,h)=>{x.fillStyle='#3a1d0c';x.fillRect(0,0,w,h);x.strokeStyle='#d9b25f';x.lineWidth=4;x.strokeRect(14,14,w-28,h*.45-14);x.strokeRect(14,h*.5,w-28,h*.5-14)});
    [-.72,.72].forEach(dx=>{const d=new THREE.Mesh(new THREE.BoxGeometry(1.4,3.1,.08),mat({map:doorTex,roughness:.6}));d.position.set(dx,1.58,.06);g.add(d);const h=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.5,8),M.gold);h.position.set(dx*.2,1.5,.13);g.add(h)});
    scene.add(g);
    sign('ENTRANCE',0,3.9,ROOM.z-.08,Math.PI,'#f3efe2',2.4);
  }
  /* ---- 入口からの赤いロープ ---- */
  {
    const ropeMat=M.velvet;
    [-1.7,1.7].forEach(x=>{
      const posts=[13.6,11.6,9.6];
      posts.forEach(z=>{const p=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,.04,16),M.gold);b.position.y=.02;p.add(b);const s=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.9,10),M.gold);s.position.y=.45;p.add(s);const t=new THREE.Mesh(new THREE.SphereGeometry(.06,12,8),M.gold);t.position.y=.93;p.add(t);add(p,x,0,z)});
      for(let i=0;i<posts.length-1;i++){const z=(posts[i]+posts[i+1])/2;const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,.85,posts[i]),new THREE.Vector3(x,.6,z),new THREE.Vector3(x,.85,posts[i+1]));const r=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.025,6),ropeMat);scene.add(r)}
      addObstacle({x,z:11.6,w:.2,d:4.2});
    });
  }

  /* ---- 壁の照明（ブラケット） ---- */
  const scGeo=new THREE.CylinderGeometry(.07,.11,.16,14,1,true),scMat=new THREE.MeshStandardMaterial({color:0xf3e2c0,emissive:0xffcf8a,emissiveIntensity:.9,side:THREE.DoubleSide}),bulbGeo=new THREE.SphereGeometry(.045,10,8),bulbMat=new THREE.MeshBasicMaterial({color:0xfff4d6});
  function sconce(x,z,ry){const g=new THREE.Group();const pl=new THREE.Mesh(new THREE.BoxGeometry(.12,.3,.04),M.gold);g.add(pl);const arm=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.22,6),M.gold);arm.rotation.x=Math.PI/2;arm.position.z=.11;g.add(arm);const c=new THREE.Mesh(scGeo,scMat);c.position.set(0,.14,.22);g.add(c);const bl=new THREE.Mesh(bulbGeo,bulbMat);bl.position.set(0,.09,.22);g.add(bl);g.position.set(x,2.5,z);g.rotation.y=ry;scene.add(g)}
  for(let z=-12;z<=12;z+=4.8){sconce(-ROOM.x+.04,z,Math.PI/2);if(z<-4||z>5)sconce(ROOM.x-.04,z,-Math.PI/2)}
  for(let x=-16;x<=16;x+=6.4){if(Math.abs(x)>2.2)sconce(x,ROOM.z-.04,Math.PI);if(Math.abs(x)>6)sconce(x,-ROOM.z+.04,0)}

  /* ---- 天井の格子 ---- */
  {const beamMat=mat({color:0x2a1215,roughness:.8});
    for(let x=-16;x<=16;x+=8){const b=new THREE.Mesh(new THREE.BoxGeometry(.25,.3,ROOM.z*2),beamMat);add(b,x,ROOM.h-.15,0)}
    for(let z=-12;z<=12;z+=6){const b=new THREE.Mesh(new THREE.BoxGeometry(ROOM.x*2,.3,.25),beamMat);add(b,0,ROOM.h-.15,z)}}
})();
