/* 換金所：チップを景品コインに替える（100チップ＝1コイン）。景品コインは売店で使う */
const Coins=(()=>{
  const {THREE,say,addStation}=C3D;
  const {fmt,ls}=Casino;
  const RATE=100,KEY='c3d-coins';
  let coins=Math.max(0,Math.floor(+ls.get(KEY)||0));
  const subs=[];
  const paint=()=>{const el=document.getElementById('coinsHud');if(el)el.textContent=fmt(coins);subs.forEach(f=>f(coins))};
  const set=v=>{coins=Math.max(0,Math.floor(v));ls.set(KEY,coins);paint()};
  // HUD にコインの表示を足す
  const bank=document.querySelector('.hud .bank');
  if(bank)bank.insertAdjacentHTML('beforeend','<span style="margin-left:10px">景品コイン</span><b id="coinsHud" style="color:#f7d774">0</b>');
  paint();

  // 換金所（decor.js のブースと同じ位置・向き）
  const BX=-17.2,BZ=-12.4,R=.35,nx=Math.sin(R),nz=Math.cos(R);
  let busy=false;
  const q=id=>document.getElementById(id);
  function maxCoins(){return Math.floor(Casino.chips()/RATE)}
  function ui(){
    if(!q('exAmt'))return;
    const n=Math.max(0,Math.floor(+q('exAmt').value||0));
    q('exCost').textContent=fmt(n*RATE);
    q('exGo').disabled=busy||n<1||n>maxCoins();
    q('exMax').textContent=`全部替える（${fmt(maxCoins())}枚）`;q('exMax').disabled=busy||maxCoins()<1;
    q('exHave').textContent=fmt(coins);
  }
  function exchange(n){
    if(busy)return;n=Math.floor(n);
    if(n<1){say('枚数を入れてください','','lose');return}
    if(n>maxCoins()){say('チップが足りません',`${fmt(n)}枚には ${fmt(n*RATE)} チップが必要です`,'lose');return}
    busy=true;Casino.add(-n*RATE);set(coins+n);Rec.exchange(n*RATE,n);
    Fx.sound('coin');if(n>=50){Fx.burst(30)}
    say(`景品コイン ${fmt(n)}枚に替えました`,`−${fmt(n*RATE)} チップ ・ 売店で使えます`,'win');
    busy=false;ui();
  }
  addStation({id:'cashier',name:'換金所',group:null,center:new THREE.Vector3(BX,0,BZ),radius:0,reach:1.6,
    approach:new THREE.Vector3(BX+nx*1.9,0,BZ+nz*1.9),
    seat:{pos:new THREE.Vector3(BX+nx*1.25,1.62,BZ+nz*1.25),look:new THREE.Vector3(BX,1.55,BZ)},shift:.14,
    busy:()=>busy,
    enter(el){
      el.innerHTML=`<div class="exch">
        <p class="rate"><b>100 チップ ＝ 景品コイン 1枚</b><span>持っている景品コイン：<b id="exHave">0</b>枚</span></p>
        <div class="g-row" style="align-items:center">${[1,5,10,50,100].map(n=>`<button class="bb" data-n="${n}">${n}枚</button>`).join('')}</div>
        <div class="g-row" style="align-items:center;margin-top:8px"><label class="amtbox"><input class="amt" id="exAmt" type="number" inputmode="numeric" min="1" step="1" value="1" aria-label="替える枚数"><span style="color:var(--muted);font-size:14px">枚 ＝ <b id="exCost">100</b> チップ</span></label></div>
        <div class="g-row" style="margin-top:8px"><button class="btn" id="exMax">全部替える</button><button class="btn main" id="exGo">換金する</button></div>
        <p class="note" style="text-align:center;margin:6px 0 0">景品コインは右手前の売店で使えます。チップには戻せません</p></div>`;
      el.querySelectorAll('[data-n]').forEach(b=>{b.className='bb';b.style.cssText='min-width:58px;min-height:44px;border-radius:10px;border:2px solid var(--brass);background:transparent;color:var(--ink);font:700 15px sans-serif';b.onclick=()=>{q('exAmt').value=b.dataset.n;ui()}});
      q('exAmt').oninput=ui;q('exGo').onclick=()=>exchange(+q('exAmt').value);q('exMax').onclick=()=>exchange(maxCoins());
      say('換金所へようこそ','チップを景品コインに替えられます');ui();
    },
    leave(){}
  });
  Casino.onChips(ui);
  return{get:()=>coins,spend(n){if(n>coins)return false;set(coins-n);return true},RATE,onChange:f=>subs.push(f)};
})();
