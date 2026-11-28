/* 3D シックボー */
(()=>{
  const {THREE,canvasTex,mat,tween,say,addStation,dealer}=C3D;
  const {fmt}=Casino;
  const C=new THREE.Vector3(-8,0,6);
  const SUMPAY={4:50,17:50,5:18,16:18,6:14,15:14,7:12,14:12,8:8,13:8,9:6,12:6,10:6,11:6};
  const g=new THREE.Group();g.position.copy(C);
  const felt=canvasTex(1024,1024,(x,w,h)=>{
    x.fillStyle='#17573e';x.fillRect(0,0,w,h);x.strokeStyle='#e9e2c8';x.lineWidth=4;x.textAlign='center';x.textBaseline='middle';
    x.beginPath();x.arc(w/2,h/2,170,0,7);x.stroke();
    x.font='900 120px "Zen Kaku Gothic New",sans-serif';x.fillStyle='#f3efe2';x.fillText('小',w/2-300,h/2-230);x.fillText('大',w/2+300,h/2-230);
    x.font='700 34px Georgia,serif';for(let n=4;n<=17;n++){const a=(n-4)/14*Math.PI+Math.PI*1.05,r=360;x.fillText(n,w/2+Math.cos(a)*-r,h/2+Math.sin(a)*-r+40)}
  });
  const top=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,.08,48),[mat({color:0x4a2c12}),mat({map:felt,roughness:.9}),mat({color:0x4a2c12})]);top.position.y=.86;g.add(top);
  const rail=new THREE.Mesh(new THREE.TorusGeometry(1.2,.07,10,64),mat({color:0x5a3417,roughness:.5}));rail.rotation.x=Math.PI/2;rail.position.y=.9;g.add(rail);
  const leg=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,.82,20),mat({color:0x2a1608}));leg.position.y=.41;g.add(leg);
  // サイコロとドーム
  const tray=new THREE.Mesh(new THREE.CylinderGeometry(.34,.36,.05,40),mat({color:0xd9b25f,metalness:.85,roughness:.3}));tray.position.y=.925;g.add(tray);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(.33,32,16,0,Math.PI*2,0,Math.PI/2),new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.18,roughness:.05,metalness:0,clearcoat:1}));dome.position.y=.95;g.add(dome);
  const dice=[0,1,2].map(i=>{const d=Kit.dieMesh(.13);const a=i/3*Math.PI*2;d.position.set(Math.cos(a)*.12,1.015,Math.sin(a)*.12);d.quaternion.copy(Kit.dieQuat(i+1,a));g.add(d);return d});
  dealer(C.x,C.z-1.55,0);

  async function roll(final){
    const start=dice.map(d=>d.quaternion.clone()),spinAx=dice.map(()=>new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize());
    const ends=final.map((v,i)=>Kit.dieQuat(v,Math.random()*Math.PI*2));
    const pos=dice.map((d,i)=>{const a=i/3*Math.PI*2+Math.random()*.8;return new THREE.Vector3(Math.cos(a)*(.1+Math.random()*.06),1.015,Math.sin(a)*(.1+Math.random()*.06))});
    const p0=dice.map(d=>d.position.clone());
    Fx.sound('tick');
    await tween(1600,k=>{
      dome.position.y=.95+Math.sin(k*Math.PI*10)*.02*(1-k);dome.rotation.z=Math.sin(k*40)*.04*(1-k);
      dice.forEach((d,i)=>{
        const sp=(1-k)*28;const q=new THREE.Quaternion().setFromAxisAngle(spinAx[i],sp*k*(1+i*.2));
        const free=start[i].clone().multiply(q);
        const t=Math.max(0,(k-.7)/.3);d.quaternion.copy(free).slerp(ends[i],t);
        d.position.lerpVectors(p0[i],pos[i],k);d.position.y=1.015+Math.abs(Math.sin(k*Math.PI*6+i))*.12*(1-k);
      });
    });
    dice.forEach((d,i)=>{d.quaternion.copy(ends[i]);d.position.copy(pos[i])});
    Fx.sound('stop');
  }
  function mult(id,d){
    const s=d[0]+d[1]+d[2],trip=d[0]===d[1]&&d[1]===d[2],cnt=n=>d.filter(x=>x===n).length;
    if(id==='small')return !trip&&s<=10?1:-1;if(id==='big')return !trip&&s>=11?1:-1;
    if(id==='odd')return !trip&&s%2?1:-1;if(id==='even')return !trip&&s%2===0?1:-1;
    if(id==='any3')return trip?24:-1;
    const k=id[0],v=+id.slice(1);
    if(k==='s')return s===v?SUMPAY[v]:-1;if(k==='d')return cnt(v)>=2?8:-1;if(k==='n'){const c=cnt(v);return c?c:-1}
    return -1;
  }
  let busy=false,board=null;
  const q=id=>document.getElementById(id);
  function ui(){if(!board)return;const none=board.total()===0;q('sRoll')&&(q('sRoll').disabled=busy||none);q('sUndo')&&(q('sUndo').disabled=busy||none);q('sClear')&&(q('sClear').disabled=busy||none);q('sRe')&&(q('sRe').disabled=busy||!none||!board.canRebet())}
  async function go(){
    if(busy||!board||board.total()===0)return;
    if(board.total()>Casino.chips()){say('チップが足りません','','lose');return}
    busy=true;board.lock(true);board.commit();ui();
    document.querySelectorAll('#gameUI .spot.hit').forEach(s=>s.classList.remove('hit'));
    const r6=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%6+1};
    const d=[r6(),r6(),r6()];say('サイコロを振っています…');
    await roll(d);
    let net=0;const bets=board.bets;for(const[id,v]of Object.entries(bets)){const m=mult(id,d);net+=m>0?v*m:-v}
    Casino.add(net);
    Rec.add('sicbo',{net,stake:board.total(),label:`${d.join('・')} 合計${d[0]+d[1]+d[2]}`});Rec.dice(d);
    document.querySelectorAll('#gameUI [data-bet]').forEach(el=>{if(mult(el.dataset.bet,d)>0)el.classList.add('hit')});
    const s=d[0]+d[1]+d[2],trip=d[0]===d[1]&&d[1]===d[2];
    say(`${d.join('・')}　合計${s}（${trip?'ゾロ目':s<=10?'小':'大'}）　${net>0?'+':net<0?'−':'±'}${fmt(Math.abs(net))}`,net>0?'当たり！':'当たりはありませんでした',net>0?'win':net<0?'lose':'');
    if(net>0)Fx.win({net,stake:board.total(),label:trip?`ゾロ目 ${d.join('・')}！`:`合計${s}`});
    board.clear();busy=false;board.lock(false);ui();
  }
  addStation({id:'sicbo',name:'シックボー',group:g,center:C,radius:1.6,reach:1.6,
    approach:new THREE.Vector3(C.x,0,C.z+2.2),sign:'SIC BO',signColor:'#7fe0a0',
    seat:{pos:new THREE.Vector3(C.x,1.42,C.z+.95),look:new THREE.Vector3(C.x,.97,C.z)},
    busy:()=>busy,
    enter(el){
      let sums='';for(let n=4;n<=17;n++)sums+=`<button class="spot" data-bet="s${n}">${n}<small>${SUMPAY[n]}倍</small></button>`;
      let singles='';for(let n=1;n<=6;n++)singles+=`<button class="spot" data-bet="n${n}">${n}の目<small>1〜3倍</small></button>`;
      let dbl='';for(let n=1;n<=6;n++)dbl+=`<button class="spot" data-bet="d${n}">${n}${n}<small>8倍</small></button>`;
      el.innerHTML=`<div class="g-spots" style="grid-template-columns:repeat(5,minmax(0,1fr))"><button class="spot" data-bet="small"><b>小</b><small>4〜10 1倍</small></button><button class="spot" data-bet="odd">奇数<small>1倍</small></button><button class="spot" data-bet="any3">ゾロ目<small>24倍</small></button><button class="spot" data-bet="even">偶数<small>1倍</small></button><button class="spot" data-bet="big"><b>大</b><small>11〜17 1倍</small></button></div>
        <div class="g-spots" style="grid-template-columns:repeat(7,minmax(0,1fr));margin-top:5px">${sums}</div>
        <div class="g-spots" style="grid-template-columns:repeat(6,minmax(0,1fr));margin-top:5px">${singles}${dbl}</div>
        <div class="g-row" style="margin-top:6px"><button class="btn" id="sUndo">1つ戻す</button><button class="btn" id="sClear">クリア</button><button class="btn" id="sRe">同じ賭け</button><button class="btn main" id="sRoll">振る</button></div>`;
      board=Kit.getBoard(ui);Kit.showChips(true);board.render();
      q('sRoll').onclick=go;q('sUndo').onclick=()=>board.undo();q('sClear').onclick=()=>board.clear();q('sRe').onclick=()=>board.rebet();
      say('チップを選んで置き、「振る」','まずは「大」か「小」がおすすめ');ui();
    },
    leave(){if(board){board.clear();board=null}Kit.showChips(false)},
    update(){}
  });
})();
