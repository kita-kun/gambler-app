/* 3D 遊技場：カジノ手前の壁（左）のドアから入る和風の別室。ゲームごとの特別ブースに座ると、Arena（assets/arena.js）でみんなと対戦して賭けられる。
   部屋（合言葉なし＝みんなの遊技場）は 2D の遊技場ページと共通 */
(()=>{
  const {THREE,scene,mat,canvasTex,addStation,dealer,say,player,ROOM}=C3D;
  const AZ=300,HX=16,HZ=11,H=5;
  const A=new THREE.Group();scene.add(A);

  /* ---- 部屋：畳・障子・柱・提灯 ---- */
  const tatami=canvasTex(256,512,(g,w,h)=>{g.fillStyle='#b7b46a';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=3){g.fillStyle=`rgba(${120+Math.random()*30},${120+Math.random()*30},60,.25)`;g.fillRect(0,y,w,1)}g.fillStyle='#2a3a2a';g.fillRect(0,0,10,h);g.fillRect(w-10,0,10,h)},[8,6]);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,HZ*2),mat({map:tatami,roughness:.95}));fl.rotation.x=-Math.PI/2;fl.position.set(0,0,AZ);A.add(fl);
  const ceil=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,HZ*2),mat({color:0x3a2a1a,roughness:1}));ceil.rotation.x=Math.PI/2;ceil.position.set(0,H,AZ);A.add(ceil);
  const shoji=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#f4eedc';g.fillRect(0,0,w,h);g.strokeStyle='#5a3a1e';g.lineWidth=6;for(let x=0;x<=w;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}for(let y=0;y<=h;y+=64){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}},[6,2]);
  const wallM=mat({map:shoji,roughness:.9,emissive:0x3a2a10,emissiveIntensity:.25});
  [[0,AZ-HZ,0,HX*2],[0,AZ+HZ,Math.PI,HX*2],[-HX,AZ,Math.PI/2,HZ*2],[HX,AZ,-Math.PI/2,HZ*2]].forEach(([x,z,ry,w])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,H),wallM);m.position.set(x,H/2,z);m.rotation.y=ry;A.add(m)});
  const woodM=mat({color:0x5a3a1e,roughness:.7});
  for(let x=-HX;x<=HX;x+=8)[AZ-HZ+.15,AZ+HZ-.15].forEach(z=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.3,H,.3),woodM);p.position.set(x,H/2,z);A.add(p)});
  [AZ-HZ+.1,AZ+HZ-.1].forEach(z=>{const b=new THREE.Mesh(new THREE.BoxGeometry(HX*2,.3,.25),woodM);b.position.set(0,H-.15,z);A.add(b)});
  A.add(new THREE.HemisphereLight(0xffe8c8,0x5a4a2a,.65));
  const lanterns=[];
  const lanTex=canvasTex(128,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#8a1010');gr.addColorStop(.5,'#e8402a');gr.addColorStop(1,'#8a1010');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='rgba(0,0,0,.35)';for(let y=10;y<h;y+=18){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}g.fillStyle='#1a0a05';g.font='900 64px serif';g.textAlign='center';g.fillText('遊',w/2,110);g.fillText('技',w/2,190)});
  [[-10,AZ-4],[0,AZ-4],[10,AZ-4],[-10,AZ+4],[0,AZ+4],[10,AZ+4]].forEach(([x,z])=>{const l=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.9,16),new THREE.MeshStandardMaterial({map:lanTex,emissive:0xff5030,emissiveIntensity:.6,roughness:.8}));l.position.set(x,H-1.1,z);A.add(l);
    const pl=new THREE.PointLight(0xffb070,.9,14,1.5);pl.position.set(x,H-1.4,z);A.add(pl);lanterns.push({l,pl,ph:Math.random()*6})});
  // 看板
  function board(text,sub,x,y,z,ry,w){const t=canvasTex(1024,256,(g,cw,ch)=>{g.fillStyle='#2a1a0e';g.fillRect(0,0,cw,ch);g.strokeStyle='#d9b25f';g.lineWidth=10;g.strokeRect(8,8,cw-16,ch-16);g.fillStyle='#f7d774';g.font='900 100px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,cw/2,sub?100:ch/2);if(sub){g.fillStyle='#e8dcc0';g.font='700 40px "Zen Kaku Gothic New",sans-serif';g.fillText(sub,cw/2,196)}});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:t}));m.position.set(x,y,z);m.rotation.y=ry;A.add(m);return m}
  board('遊技場','みんなで賭けて勝負',0,3.7,AZ-HZ+.12,0,6);

  /* ---- ブース ---- */
  // 小道具（ゲームごと）
  const PROPS={
    chinchiro(g){const b=new THREE.Mesh(new THREE.CylinderGeometry(.32,.2,.22,20,1,true),mat({color:0x7a1f1f,side:THREE.DoubleSide}));b.position.y=.86;g.add(b);for(let k=0;k<3;k++){const d=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,.07),mat({color:0xfaf6ea}));d.position.set(-.08+k*.08,.8,0);d.rotation.set(k,k*2,0);g.add(d)}},
    sugoroku(g){const t=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#f3e6c4';x.fillRect(0,0,w,h);for(let i=0;i<36;i++){const r=Math.floor(i/6),c=r%2?5-i%6:i%6;x.fillStyle=['#ffb0a0','#b8f0a8','#e0c8ff','#fffaf0'][i%4];x.beginPath();x.arc(24+c*42,24+r*42,16,0,7);x.fill()}});const b=new THREE.Mesh(new THREE.BoxGeometry(.9,.03,.9),mat({map:t}));b.position.y=.77;g.add(b)},
    koikoi(g){const cols=[0x2f7a4a,0xd8647a,0xc8a050,0x8a6ad8,0xd8502a];for(let k=0;k<8;k++){const c=new THREE.Mesh(new THREE.BoxGeometry(.1,.005,.15),mat({color:cols[k%5]}));c.position.set(-.3+(k%4)*.2,.77,-.12+Math.floor(k/4)*.24);c.rotation.y=(k-4)*.05;g.add(c)}},
    memory(g){for(let k=0;k<18;k++){const c=new THREE.Mesh(new THREE.BoxGeometry(.1,.005,.14),mat({color:k===7?0xfbf8ef:0x1f3a8a}));c.position.set(-.36+(k%6)*.14,.77,-.2+Math.floor(k/6)*.19);g.add(c)}},
    chess(g){const t=canvasTex(256,256,(x,w,h)=>{for(let i=0;i<8;i++)for(let j=0;j<8;j++){x.fillStyle=(i+j)%2?'#7a5a3a':'#f0dcb4';x.fillRect(i*32,j*32,32,32)}});const b=new THREE.Mesh(new THREE.BoxGeometry(.7,.06,.7),mat({map:t}));b.position.y=.79;g.add(b);
      for(let k=0;k<6;k++){const p=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.09,10),mat({color:k<3?0xf4f0e4:0x1b1b1f}));p.position.set(-.2+k%3*.2,.87,k<3?-.25:.25);g.add(p)}},
    shogi(g){const t=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#e8c27a';x.fillRect(0,0,w,h);x.strokeStyle='#3a2a14';for(let i=0;i<=9;i++){x.beginPath();x.moveTo(10+i*26,10);x.lineTo(10+i*26,244);x.stroke();x.beginPath();x.moveTo(10,10+i*26);x.lineTo(244,10+i*26);x.stroke()}});const b=new THREE.Mesh(new THREE.BoxGeometry(.7,.18,.7),mat({map:t}));b.position.y=.85;g.add(b)},
    go(g){const t=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#e0b060';x.fillRect(0,0,w,h);x.strokeStyle='#2a1a0a';for(let i=0;i<9;i++){x.beginPath();x.moveTo(20+i*27,20);x.lineTo(20+i*27,236);x.stroke();x.beginPath();x.moveTo(20,20+i*27);x.lineTo(236,20+i*27);x.stroke()}});const b=new THREE.Mesh(new THREE.BoxGeometry(.7,.2,.7),mat({map:t}));b.position.y=.86;g.add(b);
      for(let k=0;k<7;k++){const s=new THREE.Mesh(new THREE.SphereGeometry(.03,10,6),mat({color:k%2?0xf4f4f0:0x111111,roughness:.3}));s.scale.y=.5;s.position.set(-.2+Math.random()*.4,.97,-.2+Math.random()*.4);g.add(s)}},
    karuta(g){for(let k=0;k<14;k++){const c=new THREE.Mesh(new THREE.BoxGeometry(.1,.005,.14),mat({color:0xfaf4e2}));c.position.set(-.38+(k%7)*.13,.77,-.1+Math.floor(k/7)*.2);g.add(c)}},
  };
  const ORDER=['chinchiro','sugoroku','koikoi','memory','chess','shogi','go','karuta'];
  const NAMES={chinchiro:['チンチロ','🎲'],sugoroku:['双六','🎯'],koikoi:['花札','🎴'],memory:['トランプ','🃏'],chess:['チェス','♟️'],shogi:['将棋','☗'],go:['囲碁','⚫'],karuta:['かるた','📜']};
  const BOOTHS=ORDER.map((id,k)=>({id,x:-12+(k%4)*8,z:AZ+(k<4?-5:4.2)}));
  const tableM=mat({color:0x3a1a0a,roughness:.5}),zabuM=mat({color:0x8a1a2a,roughness:.9});
  const crowd=[];
  BOOTHS.forEach(b=>{
    const g=new THREE.Group();g.position.set(b.x,0,b.z);A.add(g);
    // 朱色の台と座布団
    const top=new THREE.Mesh(new THREE.BoxGeometry(1.6,.08,1.2),tableM);top.position.y=.72;g.add(top);
    [[-.7,-.5],[.7,-.5],[-.7,.5],[.7,.5]].forEach(([x,z])=>{const l=new THREE.Mesh(new THREE.BoxGeometry(.08,.7,.08),tableM);l.position.set(x,.35,z);g.add(l)});
    // 赤い敷物
    const rug=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.8),mat({color:0x7a1520,roughness:1}));rug.rotation.x=-Math.PI/2;rug.position.y=.01;g.add(rug);
    (PROPS[b.id]||(()=>{}))(g);
    // 看板
    const nm=NAMES[b.id];const t=canvasTex(512,160,(x,w,h)=>{x.fillStyle='#1a0e06';x.fillRect(0,0,w,h);x.strokeStyle='#d9b25f';x.lineWidth=8;x.strokeRect(6,6,w-12,h-12);x.fillStyle='#f7d774';x.font='900 72px serif';x.textAlign='center';x.textBaseline='middle';x.fillText(`${nm[1]} ${nm[0]}`,w/2,h/2+4)});
    const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.8,.56),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));sg.position.set(0,2.5,b.z<AZ?-.8:.8);g.add(sg);
    const post=new THREE.Mesh(new THREE.BoxGeometry(.08,2.3,.08),woodM);post.position.set(0,1.15,b.z<AZ?-.8:.8);g.add(post);
    // 向かい側に座る CPU のお客さん
    const ch=dealer(b.x,b.z+(b.z<AZ?-.95:.95),b.z<AZ?0:Math.PI,[0x2a3f6a,0x6a2a2a,0x2a5a3a,0x5a4a2a][crowd.length%4]);ch.y0=-.4;ch.g.position.y=-.4;A.attach(ch.g);crowd.push(ch);
    b.g=g;
  });

  /* ---- 出入り口 ---- */
  const DOOR_C={x:-9,z:ROOM.z-.06};
  const cd=C3D.makeDoor(DOOR_C.x,DOOR_C.z,Math.PI,'🎴 遊技場',false);C3D.addCasinoObj(cd);
  const DOOR_A={x:0,z:AZ+HZ-.06};
  C3D.makeDoor(DOOR_A.x,DOOR_A.z,Math.PI,'🎰 カジノへ',false,A);
  C3D.addArea('arena',{group:A,fog:new THREE.Fog(0x22180f,14,40),bg:new THREE.Color(0x1a1208),far:70,
    msg:['遊技場に来ました','ブースに座ると、みんなと対戦して賭けられます'],
    enter(){C3D.bounds={x0:-HX+.6,x1:HX-.6,z0:AZ-HZ+.8,z1:AZ+HZ-.6};player.pos.set(DOOR_A.x,1.6,DOOR_A.z-1.6);player.yaw=0},
    toCasino(){player.pos.set(DOOR_C.x,1.6,DOOR_C.z-1.6);player.yaw=0}});
  addStation({id:'door-arena',name:'遊技場へ',verb:'ドアを通る',group:null,center:new THREE.Vector3(DOOR_C.x,0,DOOR_C.z),radius:0,reach:1.8,
    approach:new THREE.Vector3(DOOR_C.x,0,DOOR_C.z-1.2),use:()=>C3D.goArea('arena')});
  addStation({id:'door-arena-out',name:'カジノへ戻る',verb:'ドアを通る',group:null,center:new THREE.Vector3(DOOR_A.x,0,DOOR_A.z),radius:0,reach:1.8,
    approach:new THREE.Vector3(DOOR_A.x,0,DOOR_A.z-1.2),use:()=>C3D.goArea('casino')});

  // ブースの席
  BOOTHS.forEach(b=>{
    const front=b.z<AZ?1:-1;let api=null;
    addStation({id:'arena-'+b.id,name:`${NAMES[b.id][1]} ${NAMES[b.id][0]}`,group:null,center:new THREE.Vector3(b.x,0,b.z),radius:1.1,reach:1.7,
      approach:new THREE.Vector3(b.x,0,b.z+front*1.6),
      seat:{pos:new THREE.Vector3(b.x,1.45,b.z+front*1.25),look:new THREE.Vector3(b.x,.6,b.z-front*.6)},shift:.34,
      enter(el){
        if(!Arena.GAMES[b.id]){el.innerHTML=`<p style="text-align:center">${NAMES[b.id][0]}のブースは準備中です</p>`;say(`${NAMES[b.id][0]}`,'もうすぐ遊べるようになります');return}
        api=Arena.mount(el,b.id,{onMsg:(t,s,c)=>say(t,s,c)});say(`${Arena.GAMES[b.id].name}のブース`,'席に座って「準備OK」。足りなければ空席にCPUを入れられます');
      },
      leave(){if(api){api.leave();api=null}},
    });
  });

  /* ---- 動き ---- */
  let t=0;
  (function loop(){requestAnimationFrame(loop);if(C3D.area&&C3D.area()!=='arena')return;t+=1/60;
    lanterns.forEach(o=>{o.l.rotation.z=Math.sin(t*.8+o.ph)*.04;o.pl.intensity=.9+Math.sin(t*2.3+o.ph)*.06});
    crowd.forEach((c,k)=>{c.auto=false;c.armR.rotation.x=-.9+Math.sin(t*1.5+k)*.25;c.armL.rotation.x=-.8})})();
})();
