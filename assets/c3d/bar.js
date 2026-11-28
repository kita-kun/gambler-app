/* バー：カウンターに座ってチップでお酒を買う。バーテンダーが用意して目の前のグラスに注ぐ */
(()=>{
  const {THREE,scene,mat,tween,say,addStation,dealer,wait,ROOM}=C3D;
  const {fmt,esc}=Casino;
  const q=id=>document.getElementById(id);
  const X=17.4,Z=.5;// カウンター（decor.js と同じ位置）
  const DRINKS=[
    {id:'beer',name:'ビール',price:50,color:0xe8a92a,glass:'mug',tipsy:.12,desc:'冷えた生ビール'},
    {id:'highball',name:'ハイボール',price:80,color:0xf2d48a,glass:'tall',tipsy:.14,desc:'ウイスキーのソーダ割り'},
    {id:'wine',name:'赤ワイン',price:120,color:0x7a1022,glass:'wine',tipsy:.18,desc:'フルボディの一杯'},
    {id:'cocktail',name:'カクテル',price:150,color:0x3fb0d8,glass:'martini',tipsy:.2,desc:'ブルーのショートカクテル'},
    {id:'whisky',name:'ウイスキー',price:250,color:0xb8641e,glass:'rocks',tipsy:.28,desc:'ロックで、氷ひとつ'},
    {id:'champagne',name:'シャンパン',price:500,color:0xf3df9a,glass:'flute',tipsy:.22,desc:'勝った夜の乾杯に'},
  ];
  /* バーテンダー（カウンターの中、こちら向き） */
  const bt=dealer(X+1.15,Z,-Math.PI/2,0xf3efe2);
  bt.g.scale.set(1,1.02,1);
  const vest=new THREE.Mesh(new THREE.CylinderGeometry(.226,.252,.5,16,1,true,-1.0,2.0),mat({color:0x1b1b1f,side:THREE.DoubleSide}));vest.position.y=1.2;bt.g.add(vest);
  const bow=new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.03),mat({color:0x1b1b1f}));bow.position.set(0,1.56,.22);bt.g.add(bow);
  const towel=new THREE.Mesh(new THREE.BoxGeometry(.1,.02,.16),mat({color:0xf3efe2}));towel.position.set(0,-.58,0);bt.armR.add(towel);
  const shaker=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.18,12),mat({color:0xcfd4d8,metalness:.9,roughness:.2}));shaker.position.set(0,-.62,.02);shaker.visible=false;bt.armL.add(shaker);
  let wipeT=0;
  // 何もしていないときはグラスを拭く
  (function idle(){if(bt.auto===false&&!serving){wipeT+=.016;bt.armR.rotation.x=-1.1+Math.sin(wipeT*4)*.18;bt.armR.rotation.z=.25+Math.sin(wipeT*2)*.1;bt.armL.rotation.x=-.9;bt.head.rotation.y=Math.sin(wipeT*.5)*.25}requestAnimationFrame(idle)})();
  bt.auto=false;let serving=false;

  /* グラス */
  const glassMat=new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.02,metalness:0,clearcoat:1,side:THREE.DoubleSide,depthWrite:false});
  function makeGlass(type,color){
    const g=new THREE.Group();let liquid,h,top;
    const liqMat=new THREE.MeshStandardMaterial({color,roughness:.15,transparent:true,opacity:.88,emissive:color,emissiveIntensity:.12});
    if(type==='mug'){h=.14;g.add(new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,h,20,1,true),glassMat));const hd=new THREE.Mesh(new THREE.TorusGeometry(.035,.008,6,12,Math.PI),glassMat);hd.position.set(.055,0,0);hd.rotation.z=-Math.PI/2;g.add(hd);liquid=new THREE.Mesh(new THREE.CylinderGeometry(.046,.046,h*.92,20),liqMat);top=new THREE.Mesh(new THREE.CylinderGeometry(.047,.047,.02,20),mat({color:0xfff8e8}))}
    else if(type==='tall'){h=.16;g.add(new THREE.Mesh(new THREE.CylinderGeometry(.034,.03,h,20,1,true),glassMat));liquid=new THREE.Mesh(new THREE.CylinderGeometry(.031,.028,h*.9,20),liqMat)}
    else if(type==='rocks'){h=.08;g.add(new THREE.Mesh(new THREE.CylinderGeometry(.045,.042,h,20,1,true),glassMat));liquid=new THREE.Mesh(new THREE.CylinderGeometry(.041,.039,h*.6,20),liqMat);top=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,.04),new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.5,roughness:.1}))}
    else{// 脚つき（ワイン・マティーニ・フルート）
      const stem=new THREE.Mesh(new THREE.CylinderGeometry(.005,.005,.09,8),glassMat);stem.position.y=-.02;g.add(stem);const foot=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.004,16),glassMat);foot.position.y=-.065;g.add(foot);
      if(type==='martini'){h=.07;const cup=new THREE.Mesh(new THREE.ConeGeometry(.06,h,20,1,true),glassMat);cup.rotation.x=Math.PI;cup.position.y=.06;g.add(cup);liquid=new THREE.Mesh(new THREE.ConeGeometry(.052,h*.85,20),liqMat);liquid.rotation.x=Math.PI;liquid.userData.cone=true}
      else if(type==='flute'){h=.12;const cup=new THREE.Mesh(new THREE.CylinderGeometry(.024,.018,h,16,1,true),glassMat);cup.position.y=.085;g.add(cup);liquid=new THREE.Mesh(new THREE.CylinderGeometry(.021,.016,h*.85,16),liqMat)}
      else{h=.08;const cup=new THREE.Mesh(new THREE.SphereGeometry(.045,20,12,0,Math.PI*2,Math.PI*.35,Math.PI*.65),glassMat);cup.position.y=.065;g.add(cup);liquid=new THREE.Mesh(new THREE.SphereGeometry(.041,20,10,0,Math.PI*2,Math.PI*.55,Math.PI*.45),liqMat)}
    }
    const base=type==='martini'?.058:type==='flute'?.03:type==='wine'?.065:0;
    liquid.userData.base=base;liquid.userData.h=h;g.add(liquid);if(top){top.visible=false;g.add(top);g.userData.top=top}
    g.userData.liquid=liquid;g.userData.type=type;return g;
  }
  let served=null;
  async function serve(d){
    serving=true;bt.auto=false;
    // 棚のほうを向いてボトルを取る
    await tween(450,k=>{bt.g.rotation.y=-Math.PI/2+Math.PI*k;bt.armL.rotation.x=-.4-k*.8;bt.armR.rotation.x=-.4-k*.8});
    await wait(350);
    await tween(450,k=>{bt.g.rotation.y=Math.PI/2-Math.PI*k});
    if(d.glass==='martini'||d.glass==='flute'){shaker.visible=true;await tween(900,k=>{bt.armL.rotation.x=-1.6+Math.sin(k*Math.PI*10)*.35;bt.armR.rotation.x=-1.6+Math.sin(k*Math.PI*10+1)*.35})}
    shaker.visible=false;
    if(served){scene.remove(served)}
    const g=makeGlass(d.glass,d.color);g.position.set(X-.12,1.11+({mug:.07,tall:.08,rocks:.04}[d.glass]??.067),Z);
    scene.add(g);served=g;
    const L=g.userData.liquid,base=L.userData.base,h=L.userData.h;
    L.scale.y=.01;
    // 注ぐ
    bt.armR.rotation.x=-1.4;bt.armR.rotation.z=.5;
    await tween(1100,k=>{L.scale.y=Math.max(.01,k);if(L.userData.cone)L.position.y=.06+0;else L.position.y=base-(h*(1-k))*.45})
    if(g.userData.top)g.userData.top.visible=true,g.userData.top.position.y=(L.userData.base||0)+h*.46;
    bt.armR.rotation.z=.25;serving=false;
  }

  let busy=false;
  async function buy(d){
    if(busy)return;
    if(Casino.chips()<d.price){say('チップが足りません',`${d.name}は ${fmt(d.price)} です`,'lose');return}
    busy=true;ui();Casino.add(-d.price);
    say(`${d.name}を注文しました`,`${d.desc} ・ −${fmt(d.price)}`);
    Fx.sound('coin');
    await serve(d);
    C3D.tipsy+=d.tipsy;
    say(`${d.name}をどうぞ`,C3D.tipsy>.6?'だいぶ酔ってきました……':C3D.tipsy>.3?'ほろ酔いです。立ち上がると少しふらつきます':'ごゆっくり','win');
    if(d.id==='champagne'){Fx.burst(80,{confetti:true});Fx.sound('big')}
    Rec.bar(d.price,d.name);
    busy=false;ui();
  }
  function ui(){if(!q('menu'))return;q('menu').querySelectorAll('button').forEach(b=>{const d=DRINKS.find(x=>x.id===b.dataset.d);b.disabled=busy||Casino.chips()<d.price})}

  addStation({id:'bar',name:'バー',group:null,center:new THREE.Vector3(X,0,Z),radius:0,reach:1.5,
    approach:new THREE.Vector3(X-1.75,0,Z),
    seat:{pos:new THREE.Vector3(X-.95,1.5,Z),look:new THREE.Vector3(X+1.6,1.3,Z)},shift:.16,
    busy:()=>busy,
    enter(el){
      el.innerHTML=`<div class="menu" id="menu">${DRINKS.map(d=>`<button type="button" data-d="${d.id}"><span class="dot" style="--c:#${d.color.toString(16).padStart(6,'0')}"></span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small><em>${fmt(d.price)}</em></button>`).join('')}</div>
        <p class="note" style="text-align:center;margin:6px 0 0">飲むと少しの間ほろ酔いになり、歩くと視界がゆれます（時間がたつと元に戻ります）</p>`;
      q('menu').querySelectorAll('button').forEach(b=>b.onclick=()=>buy(DRINKS.find(x=>x.id===b.dataset.d)));
      say('いらっしゃいませ','お好きな一杯をどうぞ（チップで支払い）');ui();
    },
    leave(){},
  });
  Casino.onChips(ui);
})();
