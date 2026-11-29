/* 3Dカジノの土台：フロア・照明・1人称操作・台に座る/立つ・HUD。Three.js r128（UMD）と casino.js / fx.js のあとに読み込む */
const C3D=(()=>{
  const $=id=>document.getElementById(id);
  const {fmt,esc}=Casino;
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch=matchMedia('(pointer: coarse)').matches||'ontouchstart' in window;

  /* ---- レンダラー・シーン ---- */
  const canvas=$('view');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,isTouch?1.5:2));
  renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x0b0607);
  scene.fog=new THREE.Fog(0x0b0607,18,46);
  const camera=new THREE.PerspectiveCamera(70,1,.03,120);
  let shift=0;// 座っているときは画面の中心を上へずらして、下の操作パネルに隠れないようにする
  function applyShift(){const w=innerWidth,h=innerHeight;if(shift>0)camera.setViewOffset(w,h,0,h*shift,w,h);else camera.clearViewOffset()}
  function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?82:70;camera.updateProjectionMatrix();applyShift()}
  addEventListener('resize',resize);resize();

  /* ---- テクスチャ用ヘルパー ---- */
  function canvasTex(w,h,draw,repeat){
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);
    const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat[0],repeat[1])}
    return t;
  }
  const mat=(o)=>new THREE.MeshStandardMaterial(o);

  /* ---- 部屋 ---- */
  const ROOM={x:20,z:15,h:6.5};
  const carpet=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#4a0f1a';g.fillRect(0,0,w,h);
    g.strokeStyle='#c9a24a';g.lineWidth=3;
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){const cx=i*128+64,cy=j*128+64;g.beginPath();g.moveTo(cx,cy-46);g.lineTo(cx+46,cy);g.lineTo(cx,cy+46);g.lineTo(cx-46,cy);g.closePath();g.stroke();g.fillStyle='#6b1625';g.fill();g.fillStyle='#d9b25f';g.beginPath();g.arc(cx,cy,7,0,7);g.fill()}
    g.fillStyle='rgba(0,0,0,.18)';for(let k=0;k<1400;k++)g.fillRect(Math.random()*w,Math.random()*h,1,1);
  },[18,14]);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x*2,ROOM.z*2),mat({map:carpet,roughness:.95}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  const ceil=new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x*2,ROOM.z*2),mat({color:0x140a0c,roughness:1}));
  ceil.rotation.x=Math.PI/2;ceil.position.y=ROOM.h;scene.add(ceil);
  const wallTex=canvasTex(256,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#2a0d12');gr.addColorStop(1,'#3d1219');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='rgba(217,178,95,.35)';g.lineWidth=2;for(let x=0;x<w;x+=64){g.beginPath();g.moveTo(x+32,0);g.lineTo(x+32,h);g.stroke()}},[10,1.6]);
  const wallMat=mat({map:wallTex,roughness:.9});
  const trimMat=mat({color:0xd9b25f,metalness:.8,roughness:.3});
  [[0,-ROOM.z,0],[0,ROOM.z,Math.PI],[-ROOM.x,0,Math.PI/2],[ROOM.x,0,-Math.PI/2]].forEach(([x,z,r])=>{
    const len=Math.abs(r)===Math.PI/2?ROOM.z*2:ROOM.x*2;
    const w=new THREE.Mesh(new THREE.PlaneGeometry(len,ROOM.h),wallMat);w.position.set(x,ROOM.h/2,z);w.rotation.y=r;scene.add(w);
    const t=new THREE.Mesh(new THREE.BoxGeometry(len,.12,.08),trimMat);t.position.set(x,1.1,z);t.rotation.y=r;t.translateZ(.04);scene.add(t);
    const t2=t.clone();t2.position.y=ROOM.h-.4;scene.add(t2);
  });

  /* ---- 照明 ---- */
  scene.add(new THREE.HemisphereLight(0xffe3c0,0x2a0a10,.55));
  scene.add(new THREE.AmbientLight(0xffffff,.12));
  const chand=[];
  [[-8,-6,1],[8,-6,1],[-8,6,1],[8,6,1],[0,-11,0],[0,2,0]].forEach(([x,z,spot])=>{
    if(spot){const l=new THREE.SpotLight(0xffe2b0,2.4,16,.62,.55,1.2);l.position.set(x,ROOM.h-1.4,z);l.target.position.set(x,0,z);scene.add(l,l.target)}
    else{const l=new THREE.PointLight(0xffd8a0,1.15,18,1.5);l.position.set(x,ROOM.h-1.3,z);scene.add(l)}
    const g=new THREE.Group();g.position.set(x,ROOM.h-1.2,z);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.28,16,12),new THREE.MeshBasicMaterial({color:0xfff0c8}));g.add(bulb);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.7,.04,8,32),trimMat);ring.rotation.x=Math.PI/2;g.add(ring);
    for(let i=0;i<8;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(.06,.22,6),new THREE.MeshBasicMaterial({color:0xffe9b0}));const a=i/8*Math.PI*2;c.position.set(Math.cos(a)*.7,-.15,Math.sin(a)*.7);c.rotation.x=Math.PI;g.add(c)}
    const rod=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,1.2),trimMat);rod.position.y=.6;g.add(rod);
    scene.add(g);chand.push(g);
  });

  /* 看板 */
  function sign(text,x,y,z,ry=0,color='#f7d774',w=3.2){
    const tex=canvasTex(512,128,(g,W,H)=>{g.fillStyle='rgba(20,6,8,.9)';g.fillRect(0,0,W,H);g.strokeStyle=color;g.lineWidth=6;g.strokeRect(6,6,W-12,H-12);g.font='900 64px "Playfair Display",Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.shadowColor=color;g.shadowBlur=18;g.fillStyle=color;g.fillText(text,W/2,H/2+4)});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:tex,transparent:true}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m);return m;
  }
  sign('カジノの王様',0,4.6,-ROOM.z+.06,0,'#f7d774',7);

  /* ---- 台（ステーション）と障害物 ---- */
  const stations=[],obstacles=[];
  function addObstacle(o){obstacles.push(o);return o}// {x,z,r} 円 か {x,z,w,d} 箱
  function addStation(st){
    // st: {id,name,group,center:Vector3,radius,approach:Vector3,seat:{pos,look},enter(),leave(),update(dt)}
    stations.push(st);if(st.group)scene.add(st.group);
    if(st.sign)sign(st.sign,st.center.x,3.4,st.center.z,st.signRot||0,st.signColor);
    return st;
  }

  /* ---- ディーラー（飾り） ---- */
  function dealer(x,z,ry,color=0x1b1b1f){
    const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,1.0,16),mat({color,roughness:.7}));body.position.y=1.05;g.add(body);
    const vest=new THREE.Mesh(new THREE.CylinderGeometry(.225,.25,.5,16,1,true,-.6,1.2),mat({color:0x7a1f2b,side:THREE.DoubleSide}));vest.position.y=1.2;g.add(vest);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),mat({color:0xe8c4a0,roughness:.6}));head.position.y=1.72;g.add(head);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.165,16,12,0,Math.PI*2,0,Math.PI/2),mat({color:0x2a1a12}));hair.position.y=1.74;g.add(hair);
    const tie=new THREE.Mesh(new THREE.BoxGeometry(.12,.05,.02),mat({color:0xc8202f}));tie.position.set(0,1.5,.22);g.add(tie);
    // 腕（肩を支点に動かせる）
    const arms=[-1,1].map(side=>{const pv=new THREE.Group();pv.position.set(side*.27,1.48,0);
      const up=new THREE.Mesh(new THREE.CylinderGeometry(.055,.05,.5,10),mat({color,roughness:.7}));up.position.y=-.25;pv.add(up);
      const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.06,10),mat({color:0xf3efe2}));cuff.position.y=-.5;pv.add(cuff);
      const hand=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),mat({color:0xe8c4a0,roughness:.6}));hand.position.y=-.56;pv.add(hand);
      pv.rotation.x=-.35;pv.rotation.z=side*.12;g.add(pv);return pv});
    g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
    const ch={g,armL:arms[0],armR:arms[1],head,ry,ph:Math.random()*6,auto:true};chars.push(ch);return ch;
  }
  const chars=[];
  function animChars(now){for(const c of chars){if(!c.auto)continue;const t=now/1000+c.ph;c.armL.rotation.x=-.35+Math.sin(t*1.3)*.06;c.armR.rotation.x=-.35+Math.sin(t*1.1+1)*.06;c.head.rotation.y=Math.sin(t*.4)*.35;c.g.position.y=(c.y0||0)+Math.sin(t*1.8)*.006}}

  /* ---- プレイヤー・操作 ---- */
  const player={pos:new THREE.Vector3(0,1.6,11),yaw:0,pitch:-.05};
  let mode='walk',current=null,keys={},tweenCam=null,locked=false,tipsy=0;
  const look=new THREE.Vector3();
  let camHook=null,bounds=null;// bounds: 歩ける範囲（競馬場など別のエリア用）
  function applyCam(dt){
    if(mode!=='walk'||tweenCam)return;
    if(camHook&&camHook(dt))return;
    camera.position.copy(player.pos);
    const tt=performance.now()/1000,sw=reduce()?0:tipsy;
    const yaw=player.yaw+Math.sin(tt*.9)*.05*sw,pitch=player.pitch+Math.sin(tt*1.3)*.03*sw;
    const cp=Math.cos(pitch);look.set(player.pos.x-Math.sin(yaw)*cp,player.pos.y+Math.sin(pitch)+Math.sin(tt*.7)*.02*sw,player.pos.z-Math.cos(yaw)*cp);
    camera.lookAt(look);
  }
  addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName))return;keys[e.code]=true;
    if(e.code==='KeyE'&&mode==='walk'&&near)sit(near);
    if((e.code==='Escape'||e.code==='KeyQ')&&mode==='seated'&&!busyNow())stand();});
  addEventListener('keyup',e=>{keys[e.code]=false});
  // マウス：ポインタロック（PC）、だめならドラッグ
  canvas.addEventListener('click',()=>{if(mode==='walk'&&!isTouch&&canvas.requestPointerLock)try{canvas.requestPointerLock()}catch(e){}});
  document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;$('hint').classList.toggle('hidden',locked||mode!=='walk'||hintDone)});
  let hintDone=false;
  addEventListener('mousemove',e=>{if(locked&&mode==='walk'){player.yaw-=e.movementX*.0022;player.pitch=Math.max(-1.2,Math.min(1.2,player.pitch-e.movementY*.0022));hintDone=true}});
  // ドラッグで見回す（タッチ・ロックなし）
  let drag=null,joy=null;
  const joyEl=$('joy'),knob=$('knob');
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='walk')return;
    if(isTouch&&e.clientX<innerWidth*.45&&e.clientY>innerHeight*.35){joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};joyEl.style.left=(e.clientX-60)+'px';joyEl.style.top=(e.clientY-60)+'px';joyEl.classList.add('on');}
    else if(!locked)drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    hintDone=true;$('hint').classList.add('hidden');
  });
  addEventListener('pointermove',e=>{
    if(joy&&e.pointerId===joy.id){let dx=e.clientX-joy.x,dy=e.clientY-joy.y;const l=Math.hypot(dx,dy),m=50;if(l>m){dx*=m/l;dy*=m/l}joy.dx=dx/m;joy.dy=dy/m;knob.style.transform=`translate(${dx}px,${dy}px)`}
    else if(drag&&e.pointerId===drag.id){player.yaw-=(e.clientX-drag.x)*.005;player.pitch=Math.max(-1.1,Math.min(1.1,player.pitch-(e.clientY-drag.y)*.005));drag.x=e.clientX;drag.y=e.clientY}
  });
  const endPtr=e=>{if(joy&&e.pointerId===joy.id){joy=null;knob.style.transform='';joyEl.classList.remove('on')}if(drag&&e.pointerId===drag.id)drag=null};
  addEventListener('pointerup',endPtr);addEventListener('pointercancel',endPtr);

  function move(dt){
    if(mode!=='walk'||tweenCam)return;
    let f=0,s=0;
    if(keys.KeyW||keys.ArrowUp)f+=1;if(keys.KeyS||keys.ArrowDown)f-=1;if(keys.KeyA||keys.ArrowLeft)s-=1;if(keys.KeyD||keys.ArrowRight)s+=1;
    if(joy){f-=joy.dy;s+=joy.dx}
    const l=Math.hypot(f,s);if(l>1){f/=l;s/=l}
    if(!l)return;
    const sp=(keys.ShiftLeft?5.5:3.4)*dt;
    const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
    const nx=player.pos.x+(fx*f+(-fz)*s)*sp, nz=player.pos.z+(fz*f+fx*s)*sp;
    const B=bounds||{x0:-ROOM.x+.6,x1:ROOM.x-.6,z0:-ROOM.z+.6,z1:ROOM.z-.6};
    const p=new THREE.Vector2(Math.max(B.x0,Math.min(B.x1,nx)),Math.max(B.z0,Math.min(B.z1,nz)));
    for(const st of stations){const c=new THREE.Vector2(st.center.x,st.center.z);const d=p.distanceTo(c);if(d<st.radius){p.sub(c).setLength(st.radius).add(c)}}
    for(const o of obstacles){
      if(o.r){const c=new THREE.Vector2(o.x,o.z),rr=o.r+.3;if(p.distanceTo(c)<rr)p.sub(c).setLength(rr).add(c)}
      else{const hw=o.w/2+.3,hd=o.d/2+.3,dx=p.x-o.x,dy=p.y-o.z;if(Math.abs(dx)<hw&&Math.abs(dy)<hd){const ox=hw-Math.abs(dx),oy=hd-Math.abs(dy);if(ox<oy)p.x=o.x+Math.sign(dx||1)*hw;else p.y=o.z+Math.sign(dy||1)*hd}}
    }
    player.pos.x=p.x;player.pos.z=p.y;
  }
  /* 近くの台 */
  let near=null;
  function checkNear(){
    if(mode!=='walk'){near=null;return}
    let best=null,bd=1e9;
    for(const st of stations){const d=st.dist?st.dist(player.pos):Math.hypot(player.pos.x-st.approach.x,player.pos.z-st.approach.z);if(d<st.reach&&d<bd){best=st;bd=d}}
    if(best!==near){near=best;const p=$('prompt');p.classList.toggle('hidden',!near);if(near){const v=near.verb||'座る';p.innerHTML=`<b>${esc(near.name)}</b><span>${isTouch?'タップして'+v:'クリックかEキーで'+v}</span>`}}
  }
  $('prompt').addEventListener('click',()=>{if(near)sit(near)});

  /* カメラの移動（座る・立つ） */
  function camTween(toPos,toLook,ms=900,shiftTo=0){
    const fromPos=camera.position.clone(),dir=new THREE.Vector3();camera.getWorldDirection(dir);
    const fromLook=camera.position.clone().add(dir.multiplyScalar(2));
    return new Promise(res=>{tweenCam={t:0,ms:reduce()?1:ms,fromPos,toPos:toPos.clone(),fromLook,toLook:toLook.clone(),res,s0:shift,s1:shiftTo}});
  }
  function stepCam(dt){
    if(!tweenCam)return;tweenCam.t+=dt*1000;const k=Math.min(1,tweenCam.t/tweenCam.ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    camera.position.lerpVectors(tweenCam.fromPos,tweenCam.toPos,e);
    const l=new THREE.Vector3().lerpVectors(tweenCam.fromLook,tweenCam.toLook,e);camera.lookAt(l);
    shift=tweenCam.s0+(tweenCam.s1-tweenCam.s0)*e;applyShift();
    if(k>=1){const r=tweenCam.res;tweenCam=null;r()}
  }
  async function sit(st){
    if(mode!=='walk')return;
    if(st.use){st.use();return}// ドアなど：座らずに使う
    if(st.beforeSit&&st.beforeSit()===false)return;
    if(document.pointerLockElement)document.exitPointerLock();
    mode='sitting';current=st;$('prompt').classList.add('hidden');$('hint').classList.add('hidden');
    await camTween(st.seat.pos,st.seat.look,900,st.shift??(innerWidth<innerHeight?.24:.2));
    mode='seated';seatLook.copy(st.seat.look);
    $('panel').classList.remove('hidden');$('ptitle').textContent=st.name;$('gameUI').innerHTML='';say('','');
    st.enter&&st.enter($('gameUI'));
    document.body.classList.add('seated');
  }
  async function stand(){
    if(mode!=='seated'||!current)return;
    const st=current;st.leave&&st.leave();
    $('panel').classList.add('hidden');document.body.classList.remove('seated');
    mode='sitting';
    const back=new THREE.Vector3(st.approach.x,1.6,st.approach.z);
    const dir=new THREE.Vector3(st.center.x-back.x,0,st.center.z-back.z).normalize();
    player.pos.copy(back);player.yaw=Math.atan2(-dir.x,-dir.z);player.pitch=-.15;
    const lk=back.clone().add(new THREE.Vector3(dir.x,-.15,dir.z));
    await camTween(back,lk,700,0);
    mode='walk';current=null;
  }
  $('standBtn').onclick=()=>{if(!busyNow())stand()};
  const seatLook=new THREE.Vector3();
  const busyNow=()=>!!(current&&current.busy&&current.busy());

  /* メッセージ */
  function say(t,sub='',cls=''){const p=$('msg');p.className=cls;p.innerHTML=esc(t)+(sub?`<small>${esc(sub)}</small>`:'')}

  /* 補間（ゲーム演出用） */
  const tweens=[];
  function tween(ms,fn){return new Promise(res=>{if(reduce()||ms<=0){fn(1);res();return}tweens.push({t:0,ms,fn,res})})}
  const wait=ms=>new Promise(r=>setTimeout(r,reduce()?0:ms));

  /* ---- ループ ---- */
  let last=performance.now();
  function loop(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;
    move(dt);applyCam(dt);stepCam(dt);checkNear();
    for(let i=tweens.length-1;i>=0;i--){const tw=tweens[i];tw.t+=dt*1000;const k=Math.min(1,tw.t/tw.ms);tw.fn(k);if(k>=1){tweens.splice(i,1);tw.res()}}
    for(const st of stations)st.update&&st.update(dt,now);
    chand.forEach((c,i)=>c.rotation.y+=dt*.05*(i%2?1:-1));
    animChars(now);
    if(tipsy>0)tipsy=Math.max(0,tipsy-dt*.006);
    renderer.render(scene,camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  $('hint').innerHTML=isTouch?'<b>左下をドラッグで歩く ・ 右側をドラッグで見回す</b><span>台に近づくと「座る」が出ます</span>':'<b>画面をクリックすると見回せます（WASDで移動・Shiftで走る）</b><span>台に近づいて Eキー で座る ・ Escキー で立つ</span>';

  return{THREE,scene,camera,renderer,canvasTex,mat,addStation,addObstacle,stations,ROOM,dealer,sign,tween,wait,say,isTouch,reduce,stand,player,
    get tipsy(){return tipsy},set bounds(b){bounds=b},get bounds(){return bounds},set camHook(f){camHook=f},set tipsy(v){tipsy=Math.max(0,Math.min(1,v))},
    get mode(){return mode},get current(){return current}};
})();
