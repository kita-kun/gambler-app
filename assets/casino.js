/* 共通：チップ残高（全ゲーム共有）、ルール画面、チップ選択と賭け盤 */
const Casino=(()=>{
  const KEY='gambler-chips',START=1000;
  const ls={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
  const fmt=n=>(+n||0).toLocaleString('ja-JP');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let chips=ls.get(KEY);if(typeof chips!=='number'||!isFinite(chips))chips=START;
  const listeners=[];
  function paint(){document.querySelectorAll('[data-chips]').forEach(e=>e.textContent=fmt(chips));listeners.forEach(f=>f(chips))}
  function set(v){chips=Math.max(0,Math.round(v));ls.set(KEY,chips);paint()}
  const $=id=>document.getElementById(id);

  function initPage(opts={}){
    const open=()=>{$('rules').classList.remove('hidden');$('rulesClose')?.focus()};
    const close=()=>$('rules').classList.add('hidden');
    $('rulesBtn')?.addEventListener('click',open);
    $('rulesClose')?.addEventListener('click',close);
    $('rules')?.addEventListener('click',e=>{if(e.target===$('rules'))close()});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
    $('reset')?.addEventListener('click',()=>{set(START);opts.onReset&&opts.onReset()});
    addEventListener('storage',e=>{if(e.key===KEY){const v=ls.get(KEY);if(typeof v==='number'){chips=v;paint()}}});
    paint();
  }
  const rulesOpen=()=>!$('rules')||$('rules').classList.contains('hidden')?false:true;

  /* 賭け盤：chipsEl にチップを並べ、[data-bet] の要素をクリックで賭ける */
  const CHIPS=[[10,'#3d6fb6'],[50,'#b5332b'],[100,'#222'],[500,'#7b3fa0'],[1000,'#a8781e']];
  function Board({chipsEl,onChange}){
    let sel=10,bets={},history=[],last=null,locked=false;
    const total=()=>Object.values(bets).reduce((a,b)=>a+b,0);
    chipsEl.innerHTML=CHIPS.map(([v,c])=>`<button class="chip" data-v="${v}" style="--c:${c}" aria-label="${v}のチップを選ぶ">${v>=1000?'1k':v}</button>`).join('');
    chipsEl.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;sel=+b.dataset.v;render()});
    document.addEventListener('click',e=>{
      const s=e.target.closest('[data-bet]');if(!s||locked||s.disabled)return;
      const id=s.dataset.bet;
      if(total()+sel>chips){flash('チップが足りません');return}
      bets[id]=(bets[id]||0)+sel;history.push([id,sel]);changed();
    });
    let flashFn=null;function flash(t){flashFn&&flashFn(t)}
    function changed(){render();onChange&&onChange();api.onChanged&&api.onChanged()}
    function render(){
      const avail=chips-total();
      if(sel>avail){const ok=CHIPS.map(c=>c[0]).filter(v=>v<=avail);if(ok.length)sel=ok[ok.length-1]}
      chipsEl.querySelectorAll('.chip').forEach(b=>{const v=+b.dataset.v;b.classList.toggle('sel',v===sel);b.disabled=locked||v>avail});
      document.querySelectorAll('[data-bet]').forEach(el=>{
        let st=el.querySelector(':scope>.stake');const v=bets[el.dataset.bet];
        if(v){if(!st){st=document.createElement('span');st.className='stake';el.appendChild(st)}st.textContent=v>=1000?(v/1000).toFixed(v%1000?1:0)+'k':v}
        else if(st)st.remove();
        el.disabled=locked;
      });
    }
    listeners.push(()=>render());
    const api={
      get bets(){return bets},total,
      undo(){const h=history.pop();if(!h)return;bets[h[0]]-=h[1];if(bets[h[0]]<=0)delete bets[h[0]];changed()},
      clear(){bets={};history=[];changed()},
      rebet(){if(!last)return;const t=Object.values(last).reduce((a,b)=>a+b,0);if(t>chips){flash('チップが足りません');return}bets={...last};history=Object.entries(bets);changed()},
      canRebet:()=>!!last&&Object.values(last).reduce((a,b)=>a+b,0)<=chips,
      commit(){last={...bets}},
      lock(v){locked=v;render()},
      onFlash(f){flashFn=f},render
    };
    return api;
  }
  return{chips:()=>chips,add:d=>set(chips+d),set,reset:()=>set(START),START,fmt,esc,initPage,Board,rulesOpen,ls,onChips:f=>listeners.push(f)};
})();
