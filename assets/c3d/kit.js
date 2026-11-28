/* 3Dゲーム共通の部品：トランプ、サイコロ、スロットの絵柄、賭け盤 */
const Kit=(()=>{
  const {THREE,canvasTex,mat,tween}=C3D;
  const $=id=>document.getElementById(id);
  const SYM={s:'♠',h:'♥',d:'♦',c:'♣'};

  /* トランプ */
  const cache={};
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
  function cardTex(code){
    if(cache[code])return cache[code];
    const r=code.slice(0,-1),s=code.slice(-1),red='hd'.includes(s),col=red?'#c0392b':'#1b1b1f';
    return cache[code]=canvasTex(256,358,(g,w,h)=>{
      g.clearRect(0,0,w,h);rr(g,2,2,w-4,h-4,22);g.fillStyle='#fbf8ef';g.fill();g.strokeStyle='#d8d2c0';g.lineWidth=3;g.stroke();
      g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';
      g.font='700 54px "Playfair Display",Georgia,serif';g.fillText(r,40,46);g.font='44px serif';g.fillText(SYM[s],40,94);
      g.save();g.translate(w-40,h-46);g.rotate(Math.PI);g.font='700 54px "Playfair Display",Georgia,serif';g.fillText(r,0,0);g.font='44px serif';g.fillText(SYM[s],0,-48);g.restore();
      g.font='130px serif';g.fillText(SYM[s],w/2,h/2+6);
    });
  }
  const backTex=canvasTex(256,358,(g,w,h)=>{
    rr(g,2,2,w-4,h-4,22);g.fillStyle='#fbf8ef';g.fill();
    rr(g,14,14,w-28,h-28,14);g.fillStyle='#7a1f2b';g.fill();g.save();g.clip();
    g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=6;for(let i=-h;i<w+h;i+=18){g.beginPath();g.moveTo(i,0);g.lineTo(i+h,h);g.stroke();g.beginPath();g.moveTo(i,h);g.lineTo(i+h,0);g.stroke()}
    g.restore();g.strokeStyle='#d9b25f';g.lineWidth=4;rr(g,24,24,w-48,h-48,10);g.stroke();
  });
  const CW=.115,CH=.16;
  const cardGeo=new THREE.PlaneGeometry(CW,CH);
  function cardMesh(code){
    const g=new THREE.Group(),inner=new THREE.Group();
    const front=new THREE.Mesh(cardGeo,new THREE.MeshStandardMaterial({map:cardTex(code),roughness:.55,transparent:true}));
    const back=new THREE.Mesh(cardGeo,new THREE.MeshStandardMaterial({map:backTex,roughness:.55,transparent:true}));back.rotation.y=Math.PI;
    inner.add(front,back);g.add(inner);g.rotation.x=-Math.PI/2;g.userData.inner=inner;
    inner.rotation.y=Math.PI;// 最初は伏せる
    return g;
  }
  /* from から to へ配る（faceUp=true なら途中でめくる） */
  function deal(scene,code,from,to,{faceUp=true,yaw=0,side=false,ms=480}={}){
    const c=cardMesh(code);c.position.copy(from);scene.add(c);
    const inner=c.userData.inner,start=from.clone();
    const endRotZ=yaw+(side?Math.PI/2:0);
    return tween(ms,k=>{
      const e=1-Math.pow(1-k,3);
      c.position.lerpVectors(start,to,e);c.position.y=THREE.MathUtils.lerp(start.y,to.y,e)+Math.sin(k*Math.PI)*.12;
      c.rotation.z=endRotZ*e;
      if(faceUp)inner.rotation.y=Math.PI*(1-Math.min(1,Math.max(0,(k-.35)/.65)));
    }).then(()=>{C3D.isTouch||Fx.sound('tick');return c});
  }
  function flip(c,ms=350){const inner=c.userData.inner,y0=c.position.y;return tween(ms,k=>{inner.rotation.y=Math.PI*(1-k);c.position.y=y0+Math.sin(k*Math.PI)*.06}).then(()=>{c.position.y=y0})}
  function clearCards(scene,list){list.forEach(c=>scene.remove(c));list.length=0}
  function shoe(){const d=[];for(let n=0;n<6;n++)for(const s of 'shdc')for(const r of ['A','2','3','4','5','6','7','8','9','10','J','Q','K'])d.push(r+s);for(let i=d.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[d[i],d[j]]=[d[j],d[i]]}return d}

  /* サイコロ */
  const PIPS={1:[5],2:[3,7],3:[3,5,7],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]};
  const dieMats={};
  function dieMat(n){
    return dieMats[n]||(dieMats[n]=new THREE.MeshStandardMaterial({roughness:.35,map:canvasTex(128,128,(g,w,h)=>{
      g.fillStyle='#fbf8ef';g.fillRect(0,0,w,h);g.fillStyle=(n===1||n===4)?'#c8202f':'#1b1b1f';
      for(const p of PIPS[n]){const x=((p-1)%3)*36+28,y=Math.floor((p-1)/3)*36+28;g.beginPath();g.arc(x,y,n===1?18:12,0,7);g.fill()}
    })}));
  }
  // 面の並び（BoxGeometry：+x,-x,+y,-y,+z,-z）
  const FACE=[3,4,1,6,2,5];
  function dieMesh(size=.16){return new THREE.Mesh(new THREE.BoxGeometry(size,size,size),FACE.map(dieMat))}
  // 値 v が上に来る向き
  function dieQuat(v,yaw){
    const e={1:[0,0,0],6:[Math.PI,0,0],2:[-Math.PI/2,0,0],5:[Math.PI/2,0,0],3:[0,0,Math.PI/2],4:[0,0,-Math.PI/2]}[v];
    const qf=new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0],e[1],e[2]));
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw).multiply(qf);
  }

  /* スロットの絵柄（SVG） */
  const SVG={
    seven:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><text x="30" y="50" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="58" fill="#c0392b" stroke="#8f6a26" stroke-width="2">7</text></svg>',
    bar:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 50"><rect x="2" y="8" width="76" height="34" rx="6" fill="#1b1b1f"/><text x="40" y="34" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="24" fill="#f3efe2">BAR</text></svg>',
    bell:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path d="M30 6c-11 0-17 9-17 20v10l-6 8h46l-6-8V26C47 15 41 6 30 6z" fill="#e8b830" stroke="#9a7417" stroke-width="2"/><circle cx="30" cy="50" r="5" fill="#9a7417"/></svg>',
    melon:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path d="M4 22a26 26 0 0 0 52 0z" fill="#2f9a4a"/><path d="M8 22a22 22 0 0 0 44 0z" fill="#e8f2d2"/><path d="M11 22a19 19 0 0 0 38 0z" fill="#e2433a"/><g fill="#1b1b1f"><ellipse cx="22" cy="30" rx="1.6" ry="2.6"/><ellipse cx="30" cy="34" rx="1.6" ry="2.6"/><ellipse cx="38" cy="30" rx="1.6" ry="2.6"/></g></svg>',
    cherry:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path d="M22 40C24 26 30 14 42 8M38 42C38 28 40 16 42 8" stroke="#2f7a3a" stroke-width="3" fill="none"/><circle cx="20" cy="44" r="10" fill="#c8202f"/><circle cx="39" cy="46" r="10" fill="#d42a38"/></svg>',
    star:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><polygon points="30,4 37,22 56,22 41,34 47,53 30,42 13,53 19,34 4,22 23,22" fill="#f2c94c" stroke="#b8901f" stroke-width="2"/></svg>'
  };
  const symImg={};
  const symReady=Promise.all(Object.entries(SVG).map(([k,v])=>new Promise(res=>{const im=new Image();im.onload=()=>{symImg[k]=im;res()};im.onerror=()=>res();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(v)})));

  /* 賭け盤（チップ選択は #chips を共通で使う） */
  let board=null;
  function getBoard(onChange){
    if(!board){board=Casino.Board({chipsEl:$('chips'),onChange:()=>{board._cb&&board._cb()}});board.onFlash(t=>C3D.say(t,'','lose'))}
    board._cb=onChange;return board;
  }
  function showChips(on){$('chips').classList.toggle('hidden',!on)}

  return{cardMesh,deal,flip,clearCards,shoe,dieMesh,dieQuat,SVG,symImg,symReady,getBoard,showChips,rr};
})();
