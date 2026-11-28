/* 動物の全身コスチューム（16種）。アバターの毛の色・模様・頭・しっぽを丸ごと変える */
const Costumes=(()=>{
  const {THREE,canvasTex,mat}=C3D;
  const M=(color,o={})=>mat({color,roughness:o.r??.85,metalness:o.m??0,...(o.map?{map:o.map}:{})});
  // 模様
  const spots=(base,spot,n=26,r=[10,26])=>canvasTex(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);g.fillStyle=spot;for(let i=0;i<n;i++){g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,r[0]+Math.random()*(r[1]-r[0]),r[0]+Math.random()*(r[1]-r[0])*.7,Math.random()*3,0,7);g.fill()}});
  const stripes=(base,line)=>canvasTex(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);g.fillStyle=line;for(let x=0;x<w;x+=34){g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x+18,h*.5,x+4,h);g.lineTo(x+14,h);g.quadraticCurveTo(x+26,h*.5,x+12,0);g.fill()}});
  const patches=cols=>canvasTex(256,256,(g,w,h)=>{g.fillStyle=cols[0];g.fillRect(0,0,w,h);for(let i=0;i<9;i++){g.fillStyle=cols[1+i%(cols.length-1)];g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,30+Math.random()*40,24+Math.random()*30,Math.random()*3,0,7);g.fill()}});
  const wool=()=>canvasTex(256,256,(g,w,h)=>{g.fillStyle='#ece6d6';g.fillRect(0,0,w,h);for(let i=0;i<220;i++){g.fillStyle=`rgba(${190+Math.random()*50|0},${185+Math.random()*45|0},${170+Math.random()*40|0},.7)`;g.beginPath();g.arc(Math.random()*w,Math.random()*h,6+Math.random()*8,0,7);g.fill()}});

  /* 部品づくりの道具（座標はアバターの足元が原点、前が +z、頭の中心は y=1.74） */
  function kit(g){
    const add=(m,x,y,z,rx=0,ry=0,rz=0)=>{m.position.set(x,y,z);m.rotation.set(rx,ry,rz);g.add(m);return m};
    return{
      sph:(r,m,x,y,z,sx=1,sy=1,sz=1,seg=14)=>{const o=add(new THREE.Mesh(new THREE.SphereGeometry(r,seg,Math.max(8,seg*.7|0)),m),x,y,z);o.scale.set(sx,sy,sz);return o},
      cone:(r,h,m,x,y,z,rx=0,ry=0,rz=0,seg=10)=>add(new THREE.Mesh(new THREE.ConeGeometry(r,h,seg),m),x,y,z,rx,ry,rz),
      cyl:(r1,r2,h,m,x,y,z,rx=0,ry=0,rz=0,seg=12)=>add(new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg),m),x,y,z,rx,ry,rz),
      box:(w,h,d,m,x,y,z,rx=0,ry=0,rz=0)=>add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m),x,y,z,rx,ry,rz),
      tor:(r,t,m,x,y,z,rx=0,ry=0,rz=0,arc=Math.PI*2)=>add(new THREE.Mesh(new THREE.TorusGeometry(r,t,8,20,arc),m),x,y,z,rx,ry,rz),
      tube:(pts,r,m)=>{const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));return add(new THREE.Mesh(new THREE.TubeGeometry(c,20,r,8),m),0,0,0)},
    };
  }
  const black=M(0x141414,{r:.3}),white=M(0xf3efe6),pink=M(0xf2a0b0),nose=M(0x2a1a1a,{r:.3});
  const eyesAt=(k,dx=.06,y=1.78,z=.14)=>{[-dx,dx].forEach(x=>{k.sph(.024,black,x,y,z);k.sph(.008,white,x+.008,y+.01,z+.02)})};

  /* 16種 */
  const DEF={
    mouse:{name:'ネズミ',fur:0x9a9aa2,face:0xb8b8c0,paw:0xf2b8c0,build(k,F){k.sph(.1,F.fur,-.14,1.92,0,1,1,.35);k.sph(.1,F.fur,.14,1.92,0,1,1,.35);k.sph(.07,pink,-.14,1.92,.03,1,1,.2);k.sph(.07,pink,.14,1.92,.03,1,1,.2);k.sph(.09,F.face,0,1.7,.13,1,.8,1.2);k.sph(.022,pink,0,1.72,.24);[-1,1].forEach(s=>[0,.02].forEach(d=>k.box(.14,.004,.004,black,s*.1,1.7+d,.2,0,0,s*.1)));eyesAt(k);k.tube([[0,.95,-.2],[0,.7,-.4],[.1,.4,-.5],[.2,.3,-.7]],.015,pink)}},
    cow:{name:'ウシ',fur:0xf3efe6,map:()=>spots('#f3efe6','#1b1b1f',14,[14,34]),face:0xf3efe6,paw:0x2a2a2a,build(k,F){k.box(.22,.11,.14,pink,0,1.67,.15);[-.05,.05].forEach(x=>k.sph(.016,nose,x,1.68,.22));[-1,1].forEach(s=>{k.cone(.025,.12,M(0xe8e0c8,{r:.4}),s*.13,1.9,0,0,0,-s*.7);k.sph(.06,F.fur,s*.2,1.8,0,1.4,.6,.6)});eyesAt(k,.07,1.8);k.tube([[0,1.0,-.2],[0,.8,-.32],[0,.55,-.35]],.015,F.fur);k.sph(.04,black,0,.52,-.35)}},
    tiger:{name:'トラ',fur:0xe8892a,map:()=>stripes('#e8892a','#1b1b1f'),face:0xf3e2c0,paw:0xf3efe6,build(k,F){[-1,1].forEach(s=>{k.sph(.06,F.fur,s*.12,1.9,0,1,1,.5);k.sph(.03,black,s*.12,1.9,.02,1,1,.3)});k.sph(.09,M(0xf3efe6),0,1.68,.12,1.2,.8,1);k.sph(.022,nose,0,1.71,.21);eyesAt(k,.065,1.79);k.tube([[0,.95,-.2],[0,.85,-.45],[.05,1.1,-.6],[.05,1.3,-.55]],.03,F.fur)}},
    rabbit:{name:'ウサギ',fur:0xf3efe6,face:0xf3efe6,paw:0xf3efe6,build(k,F){[-1,1].forEach(s=>{k.sph(.06,F.fur,s*.07,2.06,0,.8,2.8,.5);k.sph(.04,pink,s*.07,2.06,.02,.6,2.4,.3)});k.sph(.022,pink,0,1.72,.16);k.sph(.06,F.face,0,1.68,.12,1.3,.8,1);eyesAt(k,.065,1.79,.13);k.sph(.08,F.fur,0,.98,-.24)}},
    horse:{name:'ウマ',fur:0x8a5a32,face:0x8a5a32,paw:0x2a1a12,build(k,F){k.box(.14,.13,.26,F.face,0,1.66,.18);k.box(.12,.06,.06,M(0x5a3a22),0,1.62,.31);[-.03,.03].forEach(x=>k.sph(.012,nose,x,1.64,.34));[-1,1].forEach(s=>k.cone(.035,.12,F.fur,s*.08,1.94,0,0,0,-s*.2));k.box(.05,.24,.34,M(0x2a1a12),0,1.82,-.06);k.box(.05,.4,.06,M(0x2a1a12),0,1.45,-.24);eyesAt(k,.085,1.78,.1);k.tube([[0,1.0,-.2],[0,.9,-.35],[0,.6,-.42]],.04,M(0x2a1a12))}},
    sheep:{name:'ヒツジ',fur:0xece6d6,map:wool,face:0x3a2a22,paw:0x2a2a2a,build(k,F){for(let i=0;i<10;i++){const a=i/10*Math.PI*2;k.sph(.07,F.fur,Math.cos(a)*.15,1.85+Math.sin(a*2)*.03,Math.sin(a)*.12-.02)}k.sph(.09,F.face,0,1.7,.1,1,1.1,1.1);[-1,1].forEach(s=>{k.sph(.05,F.face,s*.19,1.76,0,1.5,.5,.6);k.tor(.06,.022,M(0xc8b89a,{r:.5}),s*.15,1.82,-.02,0,Math.PI/2,0)});eyesAt(k,.05,1.75,.18);k.sph(.06,F.fur,0,.98,-.24)}},
    monkey:{name:'サル',fur:0x6a4024,face:0xe8c0a0,paw:0xe8c0a0,build(k,F){k.sph(.13,F.face,0,1.72,.06,1,1,.9);[-1,1].forEach(s=>{k.sph(.06,F.face,s*.19,1.76,0,.5,1,1);k.sph(.065,F.fur,s*.2,1.76,-.01,.4,1.05,1.05)});k.sph(.06,M(0xd8a888),0,1.66,.15,1.4,.8,.8);eyesAt(k,.05,1.78,.17);k.sph(.13,F.fur,0,1.8,-.03,1.05,.75,1.0);k.tube([[0,.95,-.2],[.05,.7,-.45],[.25,.6,-.6],[.35,.9,-.6],[.25,1.05,-.55]],.02,F.fur)}},
    dog:{name:'イヌ',fur:0xc8904a,face:0xc8904a,paw:0xf3efe6,build(k,F){k.box(.14,.1,.16,M(0xf3e2c0),0,1.68,.15);k.sph(.028,nose,0,1.72,.24);[-1,1].forEach(s=>k.box(.06,.17,.04,M(0x7a4a22),s*.16,1.72,0,0,0,s*.25));eyesAt(k,.06,1.79);k.tube([[0,1.0,-.2],[0,1.15,-.35],[0,1.3,-.3]],.025,F.fur)}},
    boar:{name:'イノシシ',fur:0x4a3020,face:0x4a3020,paw:0x1b1b1f,build(k,F){k.cyl(.07,.08,.12,F.face,0,1.69,.17,Math.PI/2);k.cyl(.065,.065,.01,M(0xc89a8a),0,1.69,.235,Math.PI/2);[-.025,.025].forEach(x=>k.sph(.012,nose,x,1.69,.24));[-1,1].forEach(s=>{k.cone(.012,.09,M(0xf3efe6,{r:.3}),s*.07,1.68,.2,-.5,0,s*.4);k.cone(.04,.07,F.fur,s*.11,1.9,0,0,0,-s*.3)});for(let i=0;i<6;i++)k.cone(.03,.1,M(0x2a1a12),0,1.9-i*.12,-.12-i*.025,-.6);eyesAt(k,.07,1.8,.12);k.tube([[0,1.0,-.22],[0,.85,-.3]],.012,F.fur)}},
    cat:{name:'ネコ',fur:0xe8a24a,map:()=>stripes('#e8a24a','#c8782a'),face:0xe8a24a,paw:0xf3efe6,build(k,F){[-1,1].forEach(s=>{k.cone(.06,.13,F.fur,s*.1,1.92,0,0,0,-s*.15,4);k.cone(.035,.08,pink,s*.1,1.9,.02,0,0,-s*.15,4)});k.sph(.06,M(0xf3efe6),0,1.69,.13,1.3,.8,1);k.sph(.016,pink,0,1.71,.19);[-1,1].forEach(s=>[0,.02].forEach(d=>k.box(.16,.003,.003,black,s*.11,1.69+d,.15,0,0,s*.08)));eyesAt(k,.06,1.79);k.tube([[0,.95,-.2],[0,.9,-.45],[0,1.2,-.55],[.05,1.4,-.5]],.025,F.fur)}},
    pig:{name:'ブタ',fur:0xf2b0b8,face:0xf2b0b8,paw:0xd88a98,build(k,F){k.cyl(.075,.075,.07,M(0xe898a8),0,1.7,.17,Math.PI/2);[-.025,.025].forEach(x=>k.sph(.014,M(0x7a3a4a),x,1.7,.205));[-1,1].forEach(s=>k.cone(.05,.09,F.fur,s*.11,1.88,.05,.6,0,-s*.3,4));eyesAt(k,.065,1.79,.13);k.tor(.04,.01,F.fur,0,.95,-.27,0,Math.PI/2,0)}},
    goat:{name:'ヤギ',fur:0xe0dcd2,face:0xe0dcd2,paw:0x4a4440,build(k,F){k.box(.12,.12,.16,F.face,0,1.66,.13);k.cone(.03,.12,M(0xb8b0a0),0,1.55,.17,Math.PI);[-1,1].forEach(s=>{k.tube([[s*.06,1.86,-.02],[s*.1,1.98,-.1],[s*.12,1.94,-.22]],.022,M(0x6a5a4a,{r:.5}));k.sph(.05,F.fur,s*.18,1.78,0,1.5,.5,.6)});eyesAt(k,.07,1.79,.12);k.cone(.04,.1,F.fur,0,1.0,-.24,-1.8)}},
    deer:{name:'シカ',fur:0xa8683a,map:()=>spots('#a8683a','#f3e2c0',30,[5,9]),face:0xa8683a,paw:0x2a1a12,build(k,F){k.box(.11,.1,.15,F.face,0,1.67,.15);k.sph(.02,nose,0,1.69,.23);const ant=M(0x8a6a4a,{r:.6});[-1,1].forEach(s=>{k.tube([[s*.06,1.88,0],[s*.14,2.08,-.02],[s*.2,2.24,-.06]],.016,ant);k.tube([[s*.12,2.02,-.01],[s*.06,2.16,.02]],.012,ant);k.tube([[s*.17,2.15,-.04],[s*.26,2.22,0]],.012,ant);k.sph(.05,F.fur,s*.18,1.82,0,1.5,.6,.5)});eyesAt(k,.07,1.8,.12);k.sph(.05,M(0xf3efe6),0,.98,-.24)}},
    weasel:{name:'イタチ',fur:0x8a5a2a,face:0xf3e2c0,paw:0x5a3a1a,build(k,F){k.sph(.14,M(0x8a5a2a),0,1.8,-.02,1.05,.7,1.05);[-1,1].forEach(s=>k.sph(.045,F.fur,s*.13,1.9,0,1,1,.5));k.sph(.06,F.face,0,1.69,.12,1.2,.8,1.1);k.sph(.016,nose,0,1.71,.19);eyesAt(k,.06,1.79,.12);k.box(.28,.5,.02,M(0xf3e2c0),0,1.25,.23);k.tube([[0,.95,-.2],[0,.8,-.45],[0,.55,-.7],[0,.4,-.85]],.045,F.fur)}},
    guinea:{name:'モルモット',fur:0xf3efe6,map:()=>patches(['#f3efe6','#8a5a2a','#e89a3a']),face:0xf3efe6,paw:0xf2b8c0,build(k,F){k.sph(.17,M(0xe89a3a),0,1.78,-.02,1.05,.85,1.1);[-1,1].forEach(s=>k.sph(.04,pink,s*.14,1.88,0,1,.7,.4));k.sph(.07,F.face,0,1.7,.13,1.2,.9,1);k.sph(.016,pink,0,1.72,.2);eyesAt(k,.08,1.79,.11)}},
    chicken:{name:'ニワトリ',fur:0xf6f3ea,face:0xf6f3ea,paw:0xe8b02a,build(k,F){const red=M(0xd8202a);for(let i=0;i<4;i++)k.sph(.035,red,0,1.92-Math.abs(i-1.5)*.02,.05-i*.05);k.cone(.04,.1,M(0xf2b030,{r:.4}),0,1.72,.19,Math.PI/2);k.sph(.03,red,0,1.62,.15,.6,1.2,.6);eyesAt(k,.08,1.79,.11);[-1,1].forEach(s=>k.sph(.13,F.fur,s*.25,1.25,-.02,.35,1,1));for(let i=0;i<5;i++)k.cone(.04,.32,F.fur,(i-2)*.05,1.25,-.28,-.8,0,(i-2)*.25)}},
  };
  const IDS=['mouse','cow','tiger','rabbit','horse','sheep','monkey','dog','boar','cat','pig','goat','deer','weasel','guinea','chicken'];
  const ITEMS=IDS.map(id=>({id:'cos_'+id,name:DEF[id].name+'の着ぐるみ',price:100000,slot:'costume',desc:'全身コスチューム',animal:id}));
  // 1つのコスチュームを作る
  function build(id){
    const d=DEF[id.replace('cos_','')];if(!d)return null;
    const tex=d.map?d.map():null;
    const F={fur:M(d.fur,tex?{map:tex}:{}),face:M(d.face),paw:M(d.paw,{r:.6})};
    const g=new THREE.Group();d.build(kit(g),F);
    return{group:g,fur:F.fur,face:F.face,paw:F.paw};
  }
  return{ITEMS,build,DEF};
})();
