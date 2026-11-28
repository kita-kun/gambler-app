/* 売店：チップで小物を買う（アバターが身につける）。右手前の角にあるブース */
(()=>{
  const {THREE,scene,mat,canvasTex,say,addStation,addObstacle,dealer,ROOM}=C3D;
  const {fmt,esc}=Casino;
  const q=id=>document.getElementById(id);
  const X=14.6,Z=12.3;
  const gold=mat({color:0xd9b25f,metalness:.85,roughness:.28}),wood=mat({color:0x3a1d0c,roughness:.55});
  // カウンター
  const counter=new THREE.Mesh(new THREE.BoxGeometry(4.2,1.0,.7),wood);counter.position.set(X,.5,Z);scene.add(counter);
  const top=new THREE.Mesh(new THREE.BoxGeometry(4.4,.06,.85),mat({color:0x111114,roughness:.15,metalness:.3}));top.position.set(X,1.03,Z);scene.add(top);
  const glass=new THREE.Mesh(new THREE.BoxGeometry(4.0,.32,.6),new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.18,roughness:.02,clearcoat:1,depthWrite:false}));glass.position.set(X,1.22,Z);scene.add(glass);
  const trim=new THREE.Mesh(new THREE.BoxGeometry(4.25,.05,.05),gold);trim.position.set(X,.2,Z-.36);scene.add(trim);
  // 後ろの棚
  const shelfZ=ROOM.z-.35;
  const back=new THREE.Mesh(new THREE.BoxGeometry(4.6,3,.3),mat({color:0x1a0b0d,roughness:.7}));back.position.set(X,1.5,shelfZ+.1);scene.add(back);
  [.9,1.6,2.3].forEach(y=>{const s=new THREE.Mesh(new THREE.BoxGeometry(4.4,.04,.4),gold);s.position.set(X,y,shelfZ-.12);scene.add(s)});
  const light=new THREE.PointLight(0xfff0d0,.8,7,1.6);light.position.set(X,2.8,Z+.8);scene.add(light);
  // 棚の上の見本（ゆっくり回る）
  const samples=[];
  Avatar.ITEMS.filter(it=>it.slot!=='costume').forEach((it,i)=>{const m=Avatar.makeItem(it.id);const row=Math.floor(i/4),col=i%4;m.position.set(X-1.5+col*1.0,[1.6,2.3][row]+.06,shelfZ-.15);m.scale.setScalar(it.id==='suit'?1.2:1.6);scene.add(m);samples.push(m)});
  // 店員
  const clerk=dealer(X+1.45,Z+.95,Math.PI,0x1f3f7a);
  // 看板
  const signTex=canvasTex(512,160,(g,w,h)=>{g.fillStyle='#14090b';g.fillRect(0,0,w,h);g.strokeStyle='#7fd0ff';g.lineWidth=6;g.strokeRect(6,6,w-12,h-12);g.textAlign='center';g.textBaseline='middle';g.shadowColor='#7fd0ff';g.shadowBlur=16;g.fillStyle='#bfe8ff';g.font='900 62px Georgia,serif';g.fillText('SHOP',w/2,62);g.font='700 34px sans-serif';g.fillText('売店',w/2,118)});
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.75),new THREE.MeshBasicMaterial({map:signTex}));sg.position.set(X,3.4,shelfZ-.08);sg.rotation.y=Math.PI;scene.add(sg);
  addObstacle({x:X,z:Z,w:4.4,d:.85});addObstacle({x:X,z:shelfZ,w:4.6,d:.6});
  (function spin(){samples.forEach((m,i)=>m.rotation.y+=.008+(i%2)*.004);requestAnimationFrame(spin)})();

  let busy=false;
  const cost=it=>Math.round(it.price/Coins.RATE);
  function render(el){
    const inv=Avatar.inv;
    const cardOf=it=>{const own=inv.owned.includes(it.id),on=inv.equip[it.slot]===it.id;
      return `<div class="item${on?' on':''}"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small><span class="pr">景品コイン ${fmt(cost(it))}枚</span>${own?`<button class="btn mini${on?' main':''}" data-eq="${it.id}">${on?'身につけている（外す）':'身につける'}</button>`:`<button class="btn mini main" data-buy="${it.id}">コインで買う</button>`}</div>`};
    el.innerHTML=`<h3 class="shoph">動物の着ぐるみ（全身・各コイン1,000枚）</h3><div class="shopgrid">${Avatar.ITEMS.filter(it=>it.slot==='costume').map(cardOf).join('')}</div><h3 class="shoph">小物</h3><div class="shopgrid">${Avatar.ITEMS.filter(it=>it.slot!=='costume').map(cardOf).join('')}</div>
      <p class="note" style="text-align:center;margin:6px 0 0">景品コインは左奥の換金所でチップから替えられます（100チップ＝1枚）。買った物はアバターが身につけます。3人称視点（Vキー／上の「視点」）で見られます。帽子は1つ、ほかは場所ごとに1つずつ</p>`;
    el.querySelectorAll('[data-buy]').forEach(b=>{const it=Avatar.ITEMS.find(x=>x.id===b.dataset.buy);b.disabled=busy||Coins.get()<cost(it);b.onclick=()=>buy(it,el)});
    el.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{Avatar.equip(b.dataset.eq);render(el)});
  }
  function buy(it,el){
    if(busy)return;if(Coins.get()<cost(it)){say('景品コインが足りません',`${it.name}は コイン${fmt(cost(it))}枚です。左奥の換金所でチップをコインに替えられます`,'lose');return}
    busy=true;Coins.spend(cost(it));Avatar.buy(it.id);Rec.shop(cost(it),it.name);
    Fx.sound('coin');if(it.price>=10000){Fx.burst(60,{confetti:true});Fx.sound('big')}
    say(`${it.name}を買いました`,`景品コイン −${fmt(cost(it))}枚 ・ さっそく身につけました（上の「着せ替え」でいつでも着替えられます）`,'win');
    clerk.armR.rotation.x=-1.4;setTimeout(()=>clerk.armR.rotation.x=-.35,900);
    busy=false;render(el);
  }
  addStation({id:'shop',name:'売店',group:null,center:new THREE.Vector3(X,0,Z+5),radius:0,reach:1.6,
    approach:new THREE.Vector3(X,0,Z-1.45),
    seat:{pos:new THREE.Vector3(X,1.62,Z-1.0),look:new THREE.Vector3(X,1.5,shelfZ)},shift:.12,
    busy:()=>busy,
    enter(el){render(el);say('いらっしゃいませ',`景品コインで小物を買えます（持っているコイン：${fmt(Coins.get())}枚）`)},
    leave(){}
  });
  Coins.onChange(()=>{const el=q('gameUI');if(C3D.current&&C3D.current.id==='shop'&&el)el.querySelectorAll('[data-buy]').forEach(b=>{const it=Avatar.ITEMS.find(x=>x.id===b.dataset.buy);b.disabled=busy||Coins.get()<cost(it)})});
})();
