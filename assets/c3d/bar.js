/* バー：カウンターに座ってチップでお酒を注文し、「ひと口飲む」で飲む。隣の常連客におごることもできる */
(()=>{
  const {THREE,scene,camera,mat,tween,say,addStation,dealer,wait}=C3D;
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
  const SIPS=3;
  const STOOLS=[-2.9,-1.6,-.3,1.0,2.3,3.6];// スツールの z（decor.js と同じ）
  let seatZ=1.0;

  /* ---- バーテンダー（カウンターの中、こちら向き） ---- */
  const bt=dealer(X+1.15,Z,-Math.PI/2,0xf3efe2);
  const vest=new THREE.Mesh(new THREE.CylinderGeometry(.226,.252,.5,16,1,true,-1.0,2.0),mat({color:0x1b1b1f,side:THREE.DoubleSide}));vest.position.y=1.2;bt.g.add(vest);
  const bow=new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.03),mat({color:0x1b1b1f}));bow.position.set(0,1.56,.22);bt.g.add(bow);
  const towel=new THREE.Mesh(new THREE.BoxGeometry(.1,.02,.16),mat({color:0xf3efe2}));towel.position.set(0,-.58,0);bt.armR.add(towel);
  const shaker=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.18,12),mat({color:0xcfd4d8,metalness:.9,roughness:.2}));shaker.position.set(0,-.62,.02);shaker.visible=false;bt.armL.add(shaker);
  bt.auto=false;let serving=false,wipeT=0;
  // 何もしていないときはグラスを拭く
  (function idle(){if(!serving){wipeT+=.016;bt.armR.rotation.x=-1.1+Math.sin(wipeT*4)*.18;bt.armR.rotation.z=.25+Math.sin(wipeT*2)*.1;bt.armL.rotation.x=-.9;bt.head.rotation.y=Math.sin(wipeT*.5)*.25}requestAnimationFrame(idle)})();

  /* ---- 吹き出し・名札 ---- */
  function bubbleSprite(){
    const cv=document.createElement('canvas');cv.width=640;cv.height=200;const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));sp.scale.set(.9,.28,1);sp.visible=false;sp.renderOrder=10;
    sp.userData.draw=(text,hl)=>{const g=cv.getContext('2d');g.clearRect(0,0,640,200);
      g.fillStyle=hl?'rgba(60,40,6,.94)':'rgba(255,255,255,.96)';Kit.rr(g,10,10,620,150,30);g.fill();g.strokeStyle='#d9b25f';g.lineWidth=5;g.stroke();
      g.beginPath();g.moveTo(300,158);g.lineTo(320,195);g.lineTo(340,158);g.closePath();g.fill();
      g.fillStyle=hl?'#ffe9a8':'#1b1b1f';g.font='700 32px "Zen Kaku Gothic New",sans-serif';g.textAlign='center';g.textBaseline='middle';
      const lines=[];let cur='';for(const ch of text){if(g.measureText(cur+ch).width>580){lines.push(cur);cur=ch}else cur+=ch}lines.push(cur);
      const L=lines.slice(0,3);L.forEach((l,i)=>g.fillText(l,320,85+(i-(L.length-1)/2)*38));tex.needsUpdate=true};
    return sp;
  }
  function nameSprite(t){const cv=document.createElement('canvas');cv.width=384;cv.height=96;const g=cv.getContext('2d');g.font='700 40px "Zen Kaku Gothic New",sans-serif';const w=Math.min(370,g.measureText(t).width+40);Kit.rr(g,(384-w)/2,14,w,66,33);g.fillStyle='rgba(12,5,6,.7)';g.fill();g.fillStyle='#fff3cf';g.textAlign='center';g.textBaseline='middle';g.fillText(t,192,48);const tx=new THREE.CanvasTexture(cv);tx.encoding=THREE.sRGBEncoding;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthWrite:false}));s.scale.set(.7,.175,1);return s}

  /* ---- 常連客（スツールの間でカウンターにもたれて立っている） ---- */
  const PATRONS=[
    {name:'常連のケン',z:1.65,color:0x2f4a6a,side:'右隣'},
    {name:'ミサキ',z:-.95,color:0x7a2f5a,side:'左隣'},
    {name:'ゴロウ',z:2.95,color:0x3a5f3a,side:'右の奥'},
  ];
  PATRONS.forEach(p=>{
    p.ch=dealer(X-.82,p.z,Math.PI/2,p.color);
    const tag=nameSprite(p.name);tag.position.set(X-.82,1.98,p.z);scene.add(tag);
    p.bubble=bubbleSprite();p.tag=tag;p.bubble.position.set(X-.82,2.02,p.z);scene.add(p.bubble);
    p.glass=null;p.treated=0;
  });

  /* ---- グラス ---- */
  const glassMat=new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.02,metalness:0,clearcoat:1,side:THREE.DoubleSide,depthWrite:false});
  function makeGlass(type,color){
    const g=new THREE.Group();let liquid,h,top;
    const liqMat=new THREE.MeshStandardMaterial({color,roughness:.15,transparent:true,opacity:.88,emissive:color,emissiveIntensity:.12});
    if(type==='mug'){h=.14;g.add(new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,h,20,1,true),glassMat));const hd=new THREE.Mesh(new THREE.TorusGeometry(.035,.008,6,12,Math.PI),glassMat);hd.position.set(.055,0,0);hd.rotation.z=-Math.PI/2;g.add(hd);liquid=new THREE.Mesh(new THREE.CylinderGeometry(.046,.046,h*.92,20),liqMat);top=new THREE.Mesh(new THREE.CylinderGeometry(.047,.047,.02,20),mat({color:0xfff8e8}))}
    else if(type==='tall'){h=.16;g.add(new THREE.Mesh(new THREE.CylinderGeometry(.034,.03,h,20,1,true),glassMat));liquid=new THREE.Mesh(new THREE.CylinderGeometry(.031,.028,h*.9,20),liqMat)}
    else if(type==='rocks'){h=.08;g.add(new THREE.Mesh(new THREE.CylinderGeometry(.045,.042,h,20,1,true),glassMat));liquid=new THREE.Mesh(new THREE.CylinderGeometry(.041,.039,h*.6,20),liqMat);top=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,.04),new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.5,roughness:.1}))}
    else{// 脚つき（ワイン・マティーニ・フルート）
      const stem=new THREE.Mesh(new THREE.CylinderGeometry(.005,.005,.09,8),glassMat);stem.position.y=-.02;g.add(stem);const foot=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.004,16),glassMat);foot.position.y=-.065;g.add(foot);
      if(type==='martini'){h=.07;const cup=new THREE.Mesh(new THREE.ConeGeometry(.06,h,20,1,true),glassMat);cup.rotation.x=Math.PI;cup.position.y=.06;g.add(cup);liquid=new THREE.Mesh(new THREE.ConeGeometry(.052,h*.85,20),liqMat);liquid.rotation.x=Math.PI}
      else if(type==='flute'){h=.12;const cup=new THREE.Mesh(new THREE.CylinderGeometry(.024,.018,h,16,1,true),glassMat);cup.position.y=.085;g.add(cup);liquid=new THREE.Mesh(new THREE.CylinderGeometry(.021,.016,h*.85,16),liqMat)}
      else{h=.08;const cup=new THREE.Mesh(new THREE.SphereGeometry(.045,20,12,0,Math.PI*2,Math.PI*.35,Math.PI*.65),glassMat);cup.position.y=.065;g.add(cup);liquid=new THREE.Mesh(new THREE.SphereGeometry(.041,20,10,0,Math.PI*2,Math.PI*.55,Math.PI*.45),liqMat)}
    }
    const base=type==='martini'?.06:type==='flute'?.08:type==='wine'?.065:0;
    liquid.position.y=base;liquid.userData.base=base;liquid.userData.h=h;g.add(liquid);
    if(top){top.visible=false;top.position.y=base+h*.46;g.add(top);g.userData.top=top}
    g.userData.liquid=liquid;g.userData.type=type;return g;
  }
  // k=1 で満杯、0 で空
  function setLevel(g,k){const L=g.userData.liquid,t=g.userData.type;L.visible=k>.02;L.scale.y=Math.max(.01,k);
    if(t!=='martini'&&t!=='wine')L.position.y=L.userData.base-L.userData.h*(1-k)*.45;
    if(g.userData.top)g.userData.top.visible=k>.3}
  const glassY=d=>1.11+({mug:.07,tall:.08,rocks:.04}[d.glass]??.067);

  /* バーテンダーが z の席に一杯出す */
  async function serve(d,z){
    serving=true;
    // 棚のほうを向いてボトルを取る
    await tween(420,k=>{bt.g.rotation.y=-Math.PI/2+Math.PI*k;bt.armL.rotation.x=-.4-k*.8;bt.armR.rotation.x=-.4-k*.8});
    await wait(300);
    // 向き直って、出す席の前まで移動
    const z0=bt.g.position.z;
    await tween(Math.max(420,Math.abs(z-z0)*260),k=>{bt.g.rotation.y=Math.PI/2-Math.PI*Math.min(1,k*1.6);bt.g.position.z=z0+(z-z0)*k});
    if(d.glass==='martini'||d.glass==='flute'){shaker.visible=true;await tween(900,k=>{bt.armL.rotation.x=-1.6+Math.sin(k*Math.PI*10)*.35;bt.armR.rotation.x=-1.6+Math.sin(k*Math.PI*10+1)*.35})}
    shaker.visible=false;
    const g=makeGlass(d.glass,d.color);g.position.set(X-.12,glassY(d),z);scene.add(g);setLevel(g,0);
    bt.armR.rotation.x=-1.4;bt.armR.rotation.z=.5;
    await tween(1000,k=>setLevel(g,k));
    bt.armR.rotation.z=.25;
    // 元の位置に戻る（待たない）
    const z1=bt.g.position.z;tween(Math.max(300,Math.abs(Z-z1)*260),k=>{bt.g.position.z=z1+(Z-z1)*k}).then(()=>{serving=false});
    return g;
  }

  /* ---- 自分の一杯 ---- */
  let mine=null,busy=false,mode='me',who=0;
  const tipsyText=()=>{const t=C3D.tipsy;return t>.6?'だいぶ酔ってきました……':t>.3?'ほろ酔いです。歩くと少しふらつきます':''};
  async function order(d){
    if(busy)return;
    if(Casino.chips()<d.price){say('チップが足りません',`${d.name}は ${fmt(d.price)} です`,'lose');return}
    busy=true;ui();Casino.add(-d.price);Fx.sound('coin');
    say(`${d.name}を注文しました`,`${d.desc} ・ −${fmt(d.price)}`);
    if(mine){scene.remove(mine.g);mine=null}
    const g=await serve(d,seatZ);mine={g,d,sips:SIPS};
    Rec.bar(d.price,d.name);
    if(d.id==='champagne'){Fx.burst(60,{confetti:true})}
    say(`${d.name}をどうぞ`,`「ひと口飲む」で飲めます（1杯で${SIPS}口${C3D.isTouch?'':'・スペースキーでもOK'}）`,'win');
    busy=false;ui();
  }
  async function sip(){
    if(busy||!mine||mine.sips<=0)return;busy=true;ui();
    const g=mine.g,p0=g.position.clone();
    const dir=new THREE.Vector3();camera.getWorldDirection(dir);
    const near=camera.position.clone().add(dir.multiplyScalar(.3)).add(new THREE.Vector3(0,-.1,0));
    const q0=camera.quaternion.clone(),q1=q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.3));
    const lv0=mine.sips/SIPS,lv1=(mine.sips-1)/SIPS;
    await tween(420,k=>{g.position.lerpVectors(p0,near,k);g.rotation.z=k*.35});
    Fx.sound('gulp');
    await tween(560,k=>{camera.quaternion.slerpQuaternions(q0,q1,Math.sin(k*Math.PI));g.rotation.z=.35+Math.sin(k*Math.PI)*.4;setLevel(g,lv0+(lv1-lv0)*k)});
    camera.quaternion.copy(q0);
    await tween(420,k=>{g.position.lerpVectors(near,p0,k);g.rotation.z=(1-k)*.35});
    g.position.copy(p0);g.rotation.z=0;
    mine.sips--;C3D.tipsy+=mine.d.tipsy/SIPS;
    if(mine.sips>0)say('ごくっ……',tipsyText()||`あと${mine.sips}口`);
    else{const m=mine;say(`${m.d.name}を飲みほしました`,tipsyText()||'おかわりもどうぞ','win');setTimeout(()=>{if(mine===m){scene.remove(m.g);mine=null;ui()}},1500)}
    busy=false;ui();
  }

  /* ---- 隣の人におごる ---- */
  // お礼にスロット台の“本当の”調子を教えてくれる
  function hintLine(){
    const st=C3D.slotSettings?C3D.slotSettings():[];if(!st.length)return null;
    const best=Math.max(...st),idx=st.indexOf(best);
    if(best>=5)return `ここだけの話、スロットの${idx+1}番台は今かなり出やすいらしいよ`;
    if(best>=4)return `スロットなら${idx+1}番台がまだマシって聞いたな`;
    return '今はどのスロット台も渋いらしい。テーブルで遊ぶのがいいかもね';
  }
  function lookTo(target,ms=500){
    const q0=camera.quaternion.clone(),m=new THREE.Matrix4().lookAt(camera.position,target,new THREE.Vector3(0,1,0)),q1=new THREE.Quaternion().setFromRotationMatrix(m);
    return tween(ms,k=>camera.quaternion.slerpQuaternions(q0,q1,k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2));
  }
  const THANKS=['ありがとう！乾杯！','おっ、いいの？いただきます！','ごちそうさま、うれしいね！','気前がいいねえ、乾杯！'];
  async function treatNpc(d,p){
    if(busy)return;
    if(Casino.chips()<d.price){say('チップが足りません',`${d.name}は ${fmt(d.price)} です`,'lose');return}
    busy=true;ui();Casino.add(-d.price);Fx.sound('coin');
    say(`${p.name}に${d.name}をおごりました`,`−${fmt(d.price)}`);
    const home=camera.quaternion.clone();
    lookTo(new THREE.Vector3(X-.35,1.72,p.z),600);
    if(p.glass){scene.remove(p.glass);p.glass=null}
    const g=await serve(d,p.z);p.glass=g;
    // こちらを向いて乾杯
    const ch=p.ch;ch.auto=false;ch.head.rotation.y=(seatZ<p.z?-1:1)*.7;
    p.bubble.userData.draw(THANKS[p.treated%THANKS.length]);p.bubble.visible=true;p.tag.visible=false;Fx.sound('cheers');
    await tween(500,k=>{ch.armR.rotation.x=-.35-k*1.3});
    const g0=g.position.clone(),hand=new THREE.Vector3(X-.55,1.58,p.z);
    await tween(450,k=>g.position.lerpVectors(g0,hand,k));
    Fx.sound('gulp');
    await tween(700,k=>{g.rotation.z=Math.sin(k*Math.PI)*.7;setLevel(g,1-k*.6)});
    await tween(450,k=>{g.position.lerpVectors(hand,g0,k);ch.armR.rotation.x=-1.65+k*1.3});
    p.treated++;
    const hint=(d.price>=120||Math.random()<.35)?hintLine():null;
    if(hint){await wait(700);p.bubble.userData.draw(hint,true);say(`${p.name}「${hint}」`,'お礼に耳よりな話を教えてくれました','win');Fx.sound('coin')}
    else say(`${p.name}が喜んでいます`,'高いお酒をおごると、耳よりな話を聞けることも','win');
    Rec.bar(d.price,`${p.name}におごり（${d.name}）`);
    const pb=p.bubble,pt=p.treated;setTimeout(()=>{if(p.treated===pt){pb.visible=false;p.tag.visible=true;ch.auto=true}},hint?8000:4000);
    await wait(900);await lookTo(camera.position.clone().add(new THREE.Vector3(0,0,-1).applyQuaternion(home)),500);camera.quaternion.copy(home);
    busy=false;ui();
  }

  /* ---- おごる相手（常連客＋バーに座っているほかのユーザー） ---- */
  let whoKey='n0';
  function targets(){
    const ts=PATRONS.map((p,i)=>({key:'n'+i,name:p.name,label:`${p.name}（${p.side}）`,npc:p}));
    for(const u of Online.people())if(u.st.s==='bar'&&typeof u.st.bz==='number')ts.push({key:'u'+u.id,name:u.name,label:`${u.name}さん（${Math.abs(u.st.bz-seatZ)<1.4?'隣':'バーの席'}）`,user:u});
    return ts;
  }
  const target=()=>targets().find(t=>t.key===whoKey)||null;
  let whoSig='';
  function renderWho(){
    const el=q('who');if(!el)return;const ts=targets();
    const sig=ts.map(t=>t.key+t.label).join('|')+whoKey+busy;if(sig===whoSig)return;whoSig=sig;
    el.innerHTML=ts.map(t=>`<button type="button" class="btn mini${t.key===whoKey?' on':''}${t.user?' user':''}" data-w="${esc(t.key)}"${busy?' disabled':''}>${t.user?'👤 ':''}${esc(t.label)}</button>`).join('')
      +(Online.on?'':'<span class="note" style="width:100%;text-align:center">右上の「オンライン」に入ると、バーに座っているほかの人にもおごれます</span>');
    el.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{whoKey=b.dataset.w;ui()});
  }
  setInterval(()=>{if(q('who')&&mode==='treat'){const k=whoKey;if(!target())whoKey='n0';renderWho();if(k!==whoKey)ui();else{const t=target();q('menuHead').textContent=t?`メニュー（${t.name}${t.user?'さん':''}におごる）`:''}}},800);
  function treat(d){const t=target();if(!t){say('相手が見つかりません','バーを離れたようです','lose');whoKey='n0';ui();return}t.user?treatUser(d,t.user):treatNpc(d,t.npc)}
  const userGlasses=new Map();
  async function treatUser(d,u){
    if(busy)return;
    if(Casino.chips()<d.price){say('チップが足りません',`${d.name}は ${fmt(d.price)} です`,'lose');return}
    const z=+u.st.bz;busy=true;ui();Casino.add(-d.price);Fx.sound('coin');
    Online.send('treat',u.id,{d:d.id});
    say(`${u.name}さんに${d.name}をおごりました`,`−${fmt(d.price)} ・ 相手の画面にも届きます`);
    const home=camera.quaternion.clone();
    lookTo(new THREE.Vector3(X-.35,1.55,z),600);
    if(userGlasses.has(u.id))scene.remove(userGlasses.get(u.id));
    const g=await serve(d,z);userGlasses.set(u.id,g);
    setTimeout(()=>{if(userGlasses.get(u.id)===g){scene.remove(g);userGlasses.delete(u.id)}},40000);
    Rec.bar(d.price,`${u.name}さんにおごり（${d.name}）`);
    await wait(1600);await lookTo(camera.position.clone().add(new THREE.Vector3(0,0,-1).applyQuaternion(home)),500);camera.quaternion.copy(home);
    busy=false;ui();
  }
  /* おごってもらったとき */
  let pending=null;
  const until=f=>new Promise(r=>{const t=setInterval(()=>{if(f()){clearInterval(t);r()}},120)});
  Online.on('treat',async e=>{
    const d=DRINKS.find(x=>x.id===e.d);if(!d)return;
    Fx.sound('cheers');
    Online.send('thanks',e.from,{d:d.id});
    const atBar=C3D.mode==='seated'&&C3D.current&&C3D.current.id==='bar';
    if(!atBar){pending=d;say(`${e.fromName}さんから${d.name}のおごり！`,'バーに座ると飲めます','win');Fx.burst(30,{confetti:true});return}
    say(`${e.fromName}さんから${d.name}のおごり！`,'バーテンダーが注いでくれます','win');Fx.burst(30,{confetti:true});
    await until(()=>!busy&&!serving);
    busy=true;ui();if(mine){scene.remove(mine.g);mine=null}
    const g=await serve(d,seatZ);mine={g,d,sips:SIPS};
    say(`${e.fromName}さんからの${d.name}です`,'「ひと口飲む」で飲めます','win');busy=false;ui();
  });
  Online.on('thanks',e=>{
    const u=Online.people().find(p=>p.id===e.from);const d=DRINKS.find(x=>x.id===e.d);
    if(u){u.av.say('ありがとう！乾杯！');const a=u.av.arms[1];a.userData.busy=true;tween(500,k=>a.rotation.x=-.5-k*1.6).then(()=>wait(1200)).then(()=>tween(500,k=>a.rotation.x=-2.1+k*1.6)).then(()=>{a.userData.busy=false})}
    say(`${e.fromName}さんが喜んでいます`,d?`${d.name}で乾杯してくれました`:'','win');
  });
  async function servePending(){
    if(!pending)return;const d=pending;pending=null;await until(()=>!busy&&!serving);
    busy=true;ui();if(mine){scene.remove(mine.g);mine=null}
    const g=await serve(d,seatZ);mine={g,d,sips:SIPS};say(`おごってもらった${d.name}です`,'「ひと口飲む」で飲めます','win');busy=false;ui();
  }

  function ui(){
    if(!q('menu'))return;
    q('menu').querySelectorAll('button').forEach(b=>{const d=DRINKS.find(x=>x.id===b.dataset.d);b.disabled=busy||Casino.chips()<d.price});
    const sb=q('sipBtn');sb.disabled=busy||!mine||mine.sips<=0;
    sb.textContent=mine&&mine.sips>0?`🍸 ひと口飲む（${mine.d.name}・あと${mine.sips}口）`:'グラスが空です（下のメニューから注文）';
    q('modeMe').classList.toggle('on',mode==='me');q('modeTreat').classList.toggle('on',mode==='treat');
    q('who').classList.toggle('hidden',mode!=='treat');q('sipRow').classList.toggle('hidden',mode!=='me');
    renderWho();
    q('modeMe').disabled=q('modeTreat').disabled=busy;
    const t=target();q('menuHead').textContent=mode==='me'?'メニュー（自分に注文）':t?`メニュー（${t.name}${t.user?'さん':''}におごる）`:'メニュー（おごる相手を選んでください）';
  }
  addStation({id:'bar',name:'バー',group:null,center:new THREE.Vector3(X,0,.35),radius:0,reach:1.5,
    dist:p=>Math.hypot(p.x-(X-1.75),Math.max(0,Math.abs(p.z-.35)-3.5)),
    approach:new THREE.Vector3(X-1.75,0,.35),
    seat:{pos:new THREE.Vector3(X-.95,1.5,Z),look:new THREE.Vector3(X+1.6,1.3,Z)},shift:.16,
    busy:()=>busy,
    enter(el){
      el.innerHTML=`<div class="seg"><button type="button" id="modeMe">自分に注文</button><button type="button" id="modeTreat">隣の人におごる</button></div>
        <div class="g-row" id="sipRow" style="margin:8px 0;justify-content:center"><button type="button" class="btn main" id="sipBtn" style="min-width:260px;min-height:50px">ひと口飲む</button></div>
        <div class="g-row hidden" id="who" style="margin:8px 0;justify-content:center;gap:6px;flex-wrap:wrap"></div>
        <h3 class="shoph" id="menuHead" style="margin:6px 0"></h3>
        <div class="menu" id="menu">${DRINKS.map(d=>`<button type="button" data-d="${d.id}"><span class="dot" style="--c:#${d.color.toString(16).padStart(6,'0')}"></span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small><em>${fmt(d.price)}</em></button>`).join('')}</div>
        <p class="note" style="text-align:center;margin:6px 0 0">注文すると目の前のグラスに注がれます。「ひと口飲む」で飲み、1杯で${SIPS}口。飲むほどほろ酔いになり、歩くと視界がゆれます。隣の人におごると喜んで、ときどき耳よりな話を教えてくれます</p>`;
      q('modeMe').onclick=()=>{mode='me';ui()};q('modeTreat').onclick=()=>{mode='treat';ui()};
      q('menu').querySelectorAll('button').forEach(b=>b.onclick=()=>{const d=DRINKS.find(x=>x.id===b.dataset.d);mode==='me'?order(d):treat(d)});
      q('sipBtn').onclick=sip;whoSig='';Online.push();
      say('いらっしゃいませ',mine&&mine.sips>0?`${mine.d.name}がまだ残っています`:'お好きな一杯をどうぞ（チップで支払い）');ui();
      servePending();
    },
    leave(){C3D.barSeatZ=null;Online.push()},
    // 座るとき：近くの空いているスツールを選ぶ（ほかの人が座っている席はとばす）
    beforeSit(){
      const taken=Online.people().filter(p=>p.st.s==='bar').map(p=>+p.st.bz);
      const free=STOOLS.filter(z=>!taken.some(t=>Math.abs(t-z)<.3));
      if(!free.length){say('バーは満席です','少ししてからまた来てください','lose');return false}
      seatZ=free.reduce((a,z)=>Math.abs(z-C3D.player.pos.z)<Math.abs(a-C3D.player.pos.z)?z:a);
      this.seat.pos.z=seatZ;this.seat.look.z=seatZ;C3D.barSeatZ=seatZ;
      if(mine&&Math.abs(mine.g.position.z-seatZ)>.1){scene.remove(mine.g);mine=null}
    },
  });
  addEventListener('keydown',e=>{if(e.code==='Space'&&C3D.mode==='seated'&&C3D.current&&C3D.current.id==='bar'&&!/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)){e.preventDefault();sip()}});
  Casino.onChips(ui);
})();
