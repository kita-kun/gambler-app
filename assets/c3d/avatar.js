/* 自分のアバター：1人称/3人称の切り替え、頭の上の名前、身につける小物（売店で買う） */
const Avatar=(()=>{
  const {THREE,scene,camera,mat,player,ROOM}=C3D;
  const {ls,esc,fmt}=Casino;
  const $=id=>document.getElementById(id);

  /* ---- 小物（売店の商品） ---- */
  const ITEMS=[
    {id:'cap',name:'キャップ',price:300,slot:'hat',desc:'赤いベースボールキャップ'},
    {id:'shades',name:'サングラス',price:500,slot:'eyes',desc:'勝負師の黒いサングラス'},
    {id:'chain',name:'金のネックレス',price:1000,slot:'neck',desc:'太めの金のチェーン'},
    {id:'silk',name:'シルクハット',price:2000,slot:'hat',desc:'赤いリボンのシルクハット'},
    {id:'watch',name:'高級腕時計',price:3000,slot:'wrist',desc:'文字盤が光る金の時計'},
    {id:'suit',name:'赤いスーツ',price:5000,slot:'body',desc:'ベルベットの真っ赤なスーツ'},
    {id:'crown',name:'王冠',price:10000,slot:'hat',desc:'宝石つきの金の王冠'},
    {id:'trophy',name:'金のトロフィー',price:30000,slot:'hand',desc:'大勝ちの証。手に持って歩ける'},
    ...Costumes.ITEMS,
  ];
  const gold=()=>mat({color:0xd9b25f,metalness:.9,roughness:.22});
  function makeItem(id){
    const g=new THREE.Group();
    if(id==='cap'){const c=new THREE.Mesh(new THREE.SphereGeometry(.17,20,10,0,Math.PI*2,0,Math.PI/2),mat({color:0xc8202f,roughness:.7}));g.add(c);const b=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.015,20,1,false,-Math.PI/2,Math.PI),mat({color:0xa81a28}));b.position.set(0,.005,.12);g.add(b)}
    else if(id==='silk'){const t=new THREE.Mesh(new THREE.CylinderGeometry(.13,.14,.3,24),mat({color:0x111114,roughness:.4}));t.position.y=.15;g.add(t);const br=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.015,28),t.material);g.add(br);const band=new THREE.Mesh(new THREE.CylinderGeometry(.142,.142,.05,24),mat({color:0xc8202f}));band.position.y=.05;g.add(band)}
    else if(id==='crown'){const r=new THREE.Mesh(new THREE.CylinderGeometry(.15,.14,.1,24,1,true),gold());r.position.y=.05;g.add(r);for(let i=0;i<8;i++){const a=i/8*Math.PI*2,s=new THREE.Mesh(new THREE.ConeGeometry(.028,.09,6),gold());s.position.set(Math.cos(a)*.145,.14,Math.sin(a)*.145);g.add(s);const gem=new THREE.Mesh(new THREE.SphereGeometry(.018,8,6),mat({color:[0xc8202f,0x3f8ae0,0x2fbf6a][i%3],roughness:.1,metalness:.3,emissive:[0x400000,0x001040,0x003010][i%3]}));gem.position.set(Math.cos(a)*.152,.05,Math.sin(a)*.152);g.add(gem)}}
    else if(id==='shades'){const m=mat({color:0x0a0a0c,roughness:.1,metalness:.6});[-.065,.065].forEach(x=>{const l=new THREE.Mesh(new THREE.BoxGeometry(.1,.05,.015),m);l.position.x=x;g.add(l)});const br=new THREE.Mesh(new THREE.BoxGeometry(.04,.012,.012),m);g.add(br);[-.12,.12].forEach(x=>{const a=new THREE.Mesh(new THREE.BoxGeometry(.01,.012,.16),m);a.position.set(x,0,-.08);g.add(a)})}
    else if(id==='chain'){const t=new THREE.Mesh(new THREE.TorusGeometry(.17,.018,8,28),gold());t.rotation.x=Math.PI/2+.35;g.add(t);const p=new THREE.Mesh(new THREE.SphereGeometry(.035,10,8),gold());p.position.set(0,-.1,.15);g.add(p)}
    else if(id==='watch'){const b=new THREE.Mesh(new THREE.TorusGeometry(.055,.016,8,20),gold());b.rotation.x=Math.PI/2;g.add(b);const f=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.015,16),new THREE.MeshStandardMaterial({color:0xffffff,emissive:0x88aaff,emissiveIntensity:.6}));f.position.set(0,0,.062);f.rotation.x=Math.PI/2;g.add(f)}
    else if(id==='trophy'){const cup=new THREE.Mesh(new THREE.CylinderGeometry(.09,.04,.14,20,1,true),gold());cup.position.y=.16;g.add(cup);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.015,.02,.08,8),gold());stem.position.y=.05;g.add(stem);const base=new THREE.Mesh(new THREE.BoxGeometry(.1,.03,.1),mat({color:0x1a0b0d}));g.add(base);[-1,1].forEach(s=>{const h=new THREE.Mesh(new THREE.TorusGeometry(.04,.008,6,12,Math.PI),gold());h.position.set(s*.09,.17,0);h.rotation.z=s>0?-Math.PI/2:Math.PI/2;g.add(h)})}
    else if(id==='suit'){const s=new THREE.Mesh(new THREE.BoxGeometry(.34,.08,.26),mat({color:0x9a1022,roughness:.8}));g.add(s);const s2=new THREE.Mesh(new THREE.BoxGeometry(.32,.06,.24),mat({color:0x111114}));s2.position.y=.07;g.add(s2)}
    return g;
  }
  let inv=ls.get('c3d-items');if(!inv||!Array.isArray(inv.owned))inv={owned:[],equip:{}};
  const saveInv=()=>{ls.set('c3d-items',inv);applyEquip()};

  /* ---- アバター ---- */
  const A=new THREE.Group();scene.add(A);
  const shirt=mat({color:0x2a3f6a,roughness:.75}),pants=mat({color:0x1b1b22,roughness:.8}),skin=mat({color:0xe8c4a0,roughness:.6});
  const hips=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.18,14),pants);hips.position.y=.92;A.add(hips);
  const legs=[-1,1].map(s=>{const pv=new THREE.Group();pv.position.set(s*.1,.9,0);const l=new THREE.Mesh(new THREE.CylinderGeometry(.075,.065,.86,10),pants);l.position.y=-.43;pv.add(l);const shoe=new THREE.Mesh(new THREE.BoxGeometry(.11,.07,.22),mat({color:0x111111,roughness:.4}));shoe.position.set(0,-.86,.04);pv.add(shoe);A.add(pv);return pv});
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.24,.6,16),shirt);body.position.y=1.25;A.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.16,18,14),skin);head.position.y=1.74;A.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.165,18,12,0,Math.PI*2,0,Math.PI*.55),mat({color:0x2a1a12}));hair.position.y=1.76;hair.rotation.x=-.2;A.add(hair);
  const eyes=[-.055,.055].map(x=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.018,8,6),mat({color:0x1b1b1f}));e.position.set(x,1.76,.145);A.add(e);return e});
  const arms=[-1,1].map(s=>{const pv=new THREE.Group();pv.position.set(s*.28,1.5,0);const a=new THREE.Mesh(new THREE.CylinderGeometry(.06,.05,.56,10),shirt);a.position.y=-.28;pv.add(a);const h=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),skin);h.position.y=-.6;pv.add(h);pv.rotation.z=s*.08;A.add(pv);return pv});
  const shoeMat=legs[0].children[1].material;
  const costumeCache={};let costumeGroup=null;
  const anchors={hat:new THREE.Group(),eyes:new THREE.Group(),neck:new THREE.Group(),wrist:new THREE.Group(),hand:new THREE.Group()};
  anchors.hat.position.set(0,1.86,0);anchors.eyes.position.set(0,1.765,.15);anchors.neck.position.set(0,1.5,0);A.add(anchors.hat,anchors.eyes,anchors.neck);
  anchors.wrist.position.set(0,-.5,0);arms[0].add(anchors.wrist);anchors.hand.position.set(0,-.66,.02);arms[1].add(anchors.hand);
  function applyEquip(){
    for(const k of Object.keys(anchors))anchors[k].clear();
    for(const[slot,id]of Object.entries(inv.equip||{})){if(!id||!inv.owned.includes(id))continue;if(slot==='body')continue;const it=makeItem(id);if(slot==='hand'){it.rotation.x=.9;it.scale.setScalar(1.7)}anchors[slot]?.add(it)}
    const red=inv.equip.body==='suit'&&inv.owned.includes('suit');shirt.color.set(red?0x9a1022:0x2a3f6a);
    hair.visible=!['silk','crown'].includes(inv.equip.hat);
    // 全身コスチューム
    if(costumeGroup){A.remove(costumeGroup);costumeGroup=null}
    const cid=inv.equip.costume&&inv.owned.includes(inv.equip.costume)?inv.equip.costume:null;
    const C=cid?(costumeCache[cid]||(costumeCache[cid]=Costumes.build(cid))):null;
    const furM=C?C.fur:null;
    body.material=C?furM:shirt;hips.material=C?furM:pants;
    legs.forEach(l=>{l.children[0].material=C?furM:pants;l.children[1].material=C?C.paw:shoeMat});
    arms.forEach(a=>{a.children[0].material=C?furM:shirt;a.children[1].material=C?C.paw:skin});
    head.material=C?C.face:skin;
    eyes.forEach(e=>e.visible=!C);
    if(C){hair.visible=false;costumeGroup=C.group;A.add(costumeGroup)}
  }
  applyEquip();

  /* ---- 頭の上の名前 ---- */
  let name=ls.get('bj-name')||'';
  const tagCv=document.createElement('canvas');tagCv.width=512;tagCv.height=128;
  const tagTex=new THREE.CanvasTexture(tagCv);tagTex.encoding=THREE.sRGBEncoding;
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tagTex,transparent:true,depthWrite:false}));tag.scale.set(1.0,.25,1);tag.position.y=2.2;A.add(tag);
  function paintTag(){
    const g=tagCv.getContext('2d'),t=name||'あなた';g.clearRect(0,0,512,128);
    g.font='700 52px "Zen Kaku Gothic New",sans-serif';const w=Math.min(500,g.measureText(t).width+60);
    Kit.rr(g,(512-w)/2,22,w,84,42);g.fillStyle='rgba(12,5,6,.75)';g.fill();g.strokeStyle='#d9b25f';g.lineWidth=4;g.stroke();
    g.fillStyle='#fff3cf';g.textAlign='center';g.textBaseline='middle';g.fillText(t,256,66,460);tagTex.needsUpdate=true;
    $('nameBtn')&&($('nameBtn').textContent='名前：'+(name||'未設定'));
  }
  paintTag();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(paintTag);

  /* ---- 視点 ---- */
  let view=ls.get('c3d-view')==='third'?'third':'first';
  const camPos=new THREE.Vector3(),lookAt=new THREE.Vector3();let walkT=0,prev=player.pos.clone();
  function setView(v){view=v;ls.set('c3d-view',v);document.body.classList.toggle('third',v==='third');$('viewBtn')&&($('viewBtn').textContent=v==='third'?'視点：3人称':'視点：1人称');if(v==='third')snap=true}
  let snap=true,preview=false;
  C3D.camHook=dt=>{
    // アバターの位置と歩く動き
    A.visible=view==='third';
    A.position.set(player.pos.x,0,player.pos.z);A.rotation.y=player.yaw+Math.PI;
    const moved=Math.hypot(player.pos.x-prev.x,player.pos.z-prev.z);prev.copy(player.pos);
    const sp=dt>0?moved/dt:0;walkT+=dt*(sp>.3?sp*2.4:0);
    const sw=sp>.3?Math.sin(walkT)*.55:0;
    legs[0].rotation.x=sw;legs[1].rotation.x=-sw;arms[0].rotation.x=-sw*.8;arms[1].rotation.x=inv.equip.hand==='trophy'?-.9:sw*.8;
    A.position.y=sp>.3?Math.abs(Math.sin(walkT))*.03:0;
    if(preview){A.visible=true;const fx2=-Math.sin(player.yaw),fz2=-Math.cos(player.yaw);camPos.set(player.pos.x+fx2*2.3,1.55,player.pos.z+fz2*2.3);camera.position.copy(camPos);lookAt.set(player.pos.x,1.25,player.pos.z);camera.lookAt(lookAt);snap=true;return true}
    if(view!=='third')return false;
    // カメラは後ろ上から
    const back=2.7,fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
    const up=2.05-player.pitch*1.8;
    const want=new THREE.Vector3(player.pos.x-fx*back,Math.max(.6,Math.min(4.5,up)),player.pos.z-fz*back);
    {const B=C3D.bounds;// 競馬場・地下・遊技場などでは、そのエリアの範囲で
      if(B){want.x=Math.max(B.x0-.4,Math.min(B.x1+.4,want.x));want.z=Math.max(B.z0-.4,Math.min(B.z1+.4,want.z))}
      else{want.x=Math.max(-ROOM.x+.3,Math.min(ROOM.x-.3,want.x));want.z=Math.max(-ROOM.z+.3,Math.min(ROOM.z-.3,want.z))}}
    if(snap){camPos.copy(want);snap=false}else camPos.lerp(want,Math.min(1,dt*10));
    camera.position.copy(camPos);
    lookAt.set(player.pos.x+fx*1.2,1.45+player.pitch*1.2,player.pos.z+fz*1.2);camera.lookAt(lookAt);
    return true;
  };
  // 座っているあいだはアバターを隠す
  setInterval(()=>{if(C3D.mode!=='walk')A.visible=false},200);
  addEventListener('keydown',e=>{if(e.code==='KeyV'&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&C3D.mode==='walk')setView(view==='third'?'first':'third')});

  /* ---- HUDのボタンと名前の入力 ---- */
  const brand=document.querySelector('.hud .brand');
  const vb=document.createElement('button');vb.className='btn mini';vb.id='viewBtn';vb.type='button';vb.onclick=e=>{e.stopPropagation();setView(view==='third'?'first':'third')};brand.appendChild(vb);
  const nb=document.createElement('button');nb.className='btn mini';nb.id='nameBtn';nb.type='button';nb.onclick=e=>{e.stopPropagation();openName()};brand.appendChild(nb);
  document.body.insertAdjacentHTML('beforeend',`<div class="overlay hidden" id="nameDlg" role="dialog" aria-modal="true" aria-labelledby="nt"><div class="panel"><h2 id="nt">あなたの名前</h2><p class="sub">頭の上に表示されます（3人称視点で見えます）</p><label class="field"><span>名前（12文字まで）</span><input id="nameIn3" maxlength="12" autocomplete="nickname" placeholder="例：たろう"></label><div class="g-row"><button class="btn main" id="nameOk">決定</button><button class="btn" id="nameCancel">あとで</button></div></div></div>`);
  function openName(){if(document.pointerLockElement)document.exitPointerLock();$('nameIn3').value=name;$('nameDlg').classList.remove('hidden');setTimeout(()=>$('nameIn3').focus(),50)}
  function closeName(){$('nameDlg').classList.add('hidden')}
  $('nameOk').onclick=()=>{const v=$('nameIn3').value.trim().slice(0,12);if(v){name=v;ls.set('bj-name',v)}paintTag();closeName()};
  $('nameCancel').onclick=closeName;
  $('nameIn3').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('nameOk').click();if(e.key==='Escape')closeName()});
  /* ---- 着せ替え（ワンタップで開く） ---- */
  const wb=document.createElement('button');wb.className='btn mini main';wb.id='wardBtn';wb.type='button';wb.textContent='着せ替え';
  wb.onclick=e=>{e.stopPropagation();openWard()};brand.appendChild(wb);
  document.body.insertAdjacentHTML('beforeend',`<section class="ward hidden" id="ward" aria-label="着せ替え"><div class="phead"><h2>着せ替え</h2><div class="g-row"><button class="btn mini" id="wardOff">全部外す</button><button class="btn mini" id="wardClose">閉じる</button></div></div><div id="wardBody"></div></section>`);
  function renderWard(){
    const own=ITEMS.filter(it=>inv.owned.includes(it.id));
    const acc=own.filter(it=>it.slot!=='costume'),cos=own.filter(it=>it.slot==='costume');
    const card=it=>{const on=inv.equip[it.slot]===it.id;return `<button type="button" class="wcard${on?' on':''}" data-w="${it.id}"><b>${esc(it.name)}</b><small>${on?'着ている（タップで外す）':'タップで着る'}</small></button>`};
    $('wardBody').innerHTML=!own.length?'<p class="note" style="text-align:center">まだ何も持っていません。左奥の換金所でチップを景品コインに替えて、右手前の売店で買えます。</p>'
      :(cos.length?`<h3>動物コスチューム</h3><div class="wgrid">${cos.map(card).join('')}</div>`:'')+(acc.length?`<h3>小物</h3><div class="wgrid">${acc.map(card).join('')}</div>`:'');
    $('wardBody').querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{equipToggle(b.dataset.w);renderWard()});
  }
  function equipToggle(id){const it=ITEMS.find(x=>x.id===id);if(!it||!inv.owned.includes(id))return;inv.equip[it.slot]=inv.equip[it.slot]===id?null:id;saveInv()}
  function openWard(){if(C3D.mode!=='walk'){Fx.sound('tick');return}if(document.pointerLockElement)document.exitPointerLock();renderWard();$('ward').classList.remove('hidden');preview=true;document.body.classList.add('warding')}
  function closeWard(){$('ward').classList.add('hidden');preview=false;snap=true;document.body.classList.remove('warding')}
  $('wardClose').onclick=closeWard;$('wardOff').onclick=()=>{inv.equip={};saveInv();renderWard()};
  addEventListener('keydown',e=>{if(e.code==='Escape'&&preview)closeWard();if(e.code==='KeyC'&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&C3D.mode==='walk')preview?closeWard():openWard()});
  setView(view);paintTag();
  if(!name)setTimeout(openName,800);

  return{group:A,ITEMS,makeItem,get inv(){return inv},buy(id){const it=ITEMS.find(x=>x.id===id);if(!it||inv.owned.includes(id))return false;inv.owned.push(id);inv.equip[it.slot]=id;saveInv();return true},
    equip:equipToggle,openWard,
    get view(){return view},setView,get name(){return name}};
})();
