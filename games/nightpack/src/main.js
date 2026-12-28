(function(){

  'use strict';
  const E=window.PackEngine, A=window.PackArt, S=window.PackAudio, app=document.querySelector('#app');
  const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
  const modal=$('#modal'), toast=$('#toast'), world=$('#world'), ghost=$('#float');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const svg=(id,fit)=>A.icon(id,fit?'fit':undefined);
  const icon=id=>`<i aria-hidden="true" class="ic ${id==='reroll'?'renew':id}">${svg(id)}</i>`;
  const line=name=>`<svg viewBox="0 0 24 24" width="22" height="22" class="line" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${({
    sound:'M3 9H7L12 5V19L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19',
    muted:'M3 9H7L12 5V19L7 15H3Z M16 9L22 15M22 9L16 15',
    help:'M3 6Q8 4 12 7Q16 4 21 6V19Q16 17 12 20Q8 17 3 19Z M12 7V20 M6 10H9 M15 10H18 M6 13H9 M15 13H18',
    settings:'M4 6H10M14 6H20M4 12H14M18 12H20M4 18H6M10 18H20 M10 4H14V8H10Z M14 10H18V14H14Z M6 16H10V20H6Z',
    close:'M6 6L18 18M18 6L6 18',
    rotate:'M19.5 9.5A8 8 0 1 0 19.2 15 M19.5 4.5V10H14 M9 9H15V15H9Z',
    undo:'M9 5L3 11L9 17 M3 11H14Q21 11 21 19',
    speed:'M4 5L12 12L4 19Z M13 5L21 12L13 19Z',
    pause:'M7 5V19 M17 5V19',
    play:'M7 4L20 12L7 20Z',
    bolt:'M14 2L4 14H11L10 22L20 9H13Z',
    armor:'M12 2L20 5L19 14Q18 19 12 22Q6 19 5 14L4 5Z M12 6V17',
    link:'M10.5 7L13 4.5A4.6 4.6 0 1 1 19.5 11L17 13.5 M7 10.5L4.5 13A4.6 4.6 0 1 0 11 19.5L13.5 17 M8 16L16 8',
    star:'M12 2L14.8 8.4L22 9L16.4 13.6L18.2 21L12 17L5.8 21L7.6 13.6L2 9L9.2 8.4Z',
    eye:'M2 12Q12-2 22 12Q12 26 2 12Z M9 12A3 3 0 1 1 15 12A3 3 0 1 1 9 12',
    check:'M4 13L9 18L20 6',restart:'M5 8A8 8 0 1 1 4 15 M5 3V9H11',
    skip:'M4 6L16 12L4 18Z M19 6V18',
    lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10 M12 14V17',
    grid:'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z'
  })[name]}"/></svg>`;
  const SAVE='midnight.pack.v1';
  function saved(){try{return JSON.parse(localStorage.getItem(SAVE))||{}}catch{return {}}}
  const last=saved();
  let run;try{if(last.run&&E.restore)run=E.restore(last.run)}catch{}
  if(!run || run.done)run=E.newRun();
  let locale=last.locale==='en'?'en':'ru', best=Number.isInteger(last.best)?Math.max(0,Math.min(10,last.best)):0;
  let speed=[1,2,4].includes(last.speed)?last.speed:1, phase='shop',sel=null,preview=null, undo=[],drag=null, outcome=null,clock=0,next=0,paused=false, raf=0,t0=0,notice=0, muteClickAt=0,choiceMemo='';
  let portraitMode=matchMedia('(max-width: 760px)').matches;
  const t=(ru,en)=>locale==='ru'?ru:en;
  const local=(o,k='name')=>esc((locale==='en'&&o['en'+k[0].toUpperCase()+k.slice(1)])||o[k]||'');
  const name=id=>local(E.ITEMS[id]), item=id=>E.ITEMS[id], me=()=>t('Вы','You');
  const price=(v,minus=false)=>`<span class="price ${minus?'expense':''}">${icon('coin')}<span>${v}</span></span>`;
  let warned=false;
  function save(){try{localStorage.setItem(SAVE,JSON.stringify({run:run.done?null:run,locale,best,speed}))}catch{if(!warned){warned=true;say(t("Без сохранений: игра до закрытия вкладки","Saving unavailable: this tab only"),"bad")}}}
  function say(msg,style=''){clearTimeout(notice);toast.textContent=msg;toast.className='show '+style;notice=setTimeout(()=>toast.className='',2450)}
  function fail(msg){say(msg,'bad');S.play('reject')}
  function btn(action,content,label,cls='',attr=''){return `<button type="button" data-do="${action}" ${attr} class="${cls}" aria-label="${esc(label)}" title="${esc(label)}">${content}</button>`}
  function bg(){world.innerHTML=A.background(portraitMode)}
  function header(){
    const h=Array.from({length:3},(_,i)=>`<span class="${i<run.hearts?'':'lost'}">${icon('heart')}</span>`).join('');
    return `<header>
      <div class="brand"><div class="emblem" aria-hidden="true">${A.mark()}</div><h1>${t('Лавка полуночи','Nightpack Bazaar')}</h1></div>
      <div class="score" aria-label="${t('Состояние забега','Run progress')}">
        <div class="round">${t('Раунд','Round')} <b>${phase==='result'?pageBattle.round:run.round}</b></div>
        <span class="win" title="${t('Цель: 10 побед','Goal: 10 wins')}">${icon('trophy')} ${run.wins}<small>/10</small></span>
        <div class="hearts" aria-label="${t('Жизни','Lives')}: ${run.hearts}">${h}</div>
        <span class="gold" title="${t('Золото','Gold')}">${price(run.gold)}</span>
      </div>
      <nav>${btn('sound',line(S.enabled?'sound':'muted'),S.enabled?t('Выключить звук','Mute'):t('Включить звук','Sound on'),'tool',`aria-pressed="${S.enabled}"`)}${btn('guide',line('help'),t('Правила игры','How to play'),'tool')}${btn('settings',line('settings'),t('Настройки','Settings'),'tool')}</nav>
    </header>`;
  }
  function shape(id,r=0){const u=item(id);return r%2?[u.h,u.w]:[u.w,u.h]}
  function sizeBadge(id){
    const u=item(id);
    return `<span class="shape" aria-label="${u.w}×${u.h}" style="--cols:${u.w}">${u.shape.map(()=>'<i></i>').join('')}</span>`;
  }
  const hpBonus=n=>t(`+${n} к макс. ОЗ`,`+${n} max HP`);
  const gearHp=s=>Math.max(0,s.maxHp-E.BASE_HP);
  const hpBreakdown=s=>t(`Максимум здоровья: ${s.maxHp} (${E.BASE_HP} базовых + ${gearHp(s)} от вещей)`,`Maximum health: ${s.maxHp} (${E.BASE_HP} base + ${gearHp(s)} from gear)`);
  const hpShift=(before,after)=>before===after?'':t(`Макс. ОЗ: ${before} → ${after}`,`Max HP: ${before} → ${after}`);
  const hpStat=s=>`<span class="hpStat" role="img" data-max-hp="${s.maxHp}" aria-label="${hpBreakdown(s)}" title="${hpBreakdown(s)}">${icon('heart')}<span aria-hidden="true">${s.maxHp} <small>${t('ОЗ','HP')}</small></span></span>`;
  const describeGear=(u,hp=u.hp)=>local(u,'desc')+(hp?' · '+hpBonus(hp):'');
  function shopItem(id,i){
    if(!id)return `<div class="sold"><span>${line('check')}</span>${t('Куплено','Sold')}</div>`;
    const it=item(id),active=sel?.shop===i;
    return btn('pick',`<span class="ticket">${sizeBadge(id)}</span><span class="merch" aria-hidden="true">${svg(id)}</span><span class="storeLabel">${name(id)}</span>${price(it.price,it.price>run.gold)}`,`${name(id)} · ${it.price} ${t('монет','gold')} · ${describeGear(it)}`,`offer loot-${it.kind} ${active?'selected':''} ${it.price>run.gold?'costly':''}`,`data-shop="${i}" aria-pressed="${!!active}"`);
  }
  function store(){
    return `<aside class="rack pane">
       <div class="rackTop"><div class="awning" aria-hidden="true">${Array.from({length:11},()=>'<i></i>').join('')}</div>
        <h2>${t('Прилавок','Market')}</h2>
        ${btn('reroll',`${icon('reroll')}<span>${t('Обновить','Reroll')}</span>${price(2,run.gold<2)}`,t('Обновить прилавок за 2 монеты','Reroll for 2 coins'),'reroll',run.gold<2?'disabled':'')}</div>
       <div class="wares">${run.shop.map(shopItem).join('')}</div>
       <div class="rackFoot">${t('Золото между раундами сохраняется','Unused gold carries over')}</div>
      </aside>`;
  }
  function fusions(board){return E.fusions?E.fusions(board):[]}
  function boardPiece(p,staticBoard=false){
    const [w,h]=shape(p.id,p.r),u=item(p.id);
    return `<div class="piece loot-${u.kind} ${!staticBoard&&sel?.uid===p.uid?'selected':''}" data-piece="${esc(p.uid)}" style="left:${20*p.x}%;top:${20*p.y}%;width:${20*w}%;height:${20*h}%" aria-hidden="true">
      <span class="tile"></span>
      <span class="fit" style="width:${u.w/w*100}%;height:${u.h/h*100}%;transform:translate(-50%,-50%) rotate(${p.r*90}deg)">${svg(p.id,true)}</span>
      ${p.star?`<span class="plus">${line('star')}</span>`:''}
    </div>`;
  }
  function boardView(board,stats,combatSide){
    const interactive=combatSide===undefined, taken=new Map();
    for(const p of board) for(const [x,y]of E.cells(p.id,p.x,p.y,p.r))taken.set(x+5*y,p);
    const slots=Array.from({length:25},(_,k)=>{
      const p=taken.get(k);
      const label=String.fromCharCode(65+k%5)+(1+Math.floor(k/5))+' · '+(p?name(p.id):t('Пусто','Empty'));
      return interactive?btn('cell','',label,`slot ${p?'busy':''}`,`data-cell="${k}" ${p?'data-uid="'+esc(p.uid)+'"':''} tabindex="${k===0?0:-1}"`):`<i class="slot ${p?'busy':''}"></i>`
    }).join('');
    const linkids=new Set(stats.links.flatMap(l=>[l.from,l.to]));
    const fuseids=new Set(fusions(board).flat());
    const markers=board.map(p=>{
      const s=stats.items[p.uid], [w,h]=shape(p.id,p.r);
      if(!interactive&&(!s?.cd||combatSide===-1))return '';
      return `<span data-pin="${esc(p.uid)}" class="pin" style="left:${20*p.x}%;top:${20*p.y}%;width:${20*w}%;height:${20*h}%">
       ${interactive&&linkids.has(p.uid)?`<i class="happy">${line('link')}</i>`:''}
       ${interactive&&fuseids.has(p.uid)?`<i class="fusing">${line('star')}</i>`:''}
       ${!interactive?`<i class="cd" data-cd="${esc(p.uid)}" data-secs="${s.cd}"><i></i></i>`:''}</span>`;
    }).join('');
    return `<div class="leather"><div class="buckles"><i></i><i></i></div><div class="board" ${interactive?`id="grid" role="group" aria-label="${t('Рюкзак 5 на 5','Pack 5 by 5')}"`:`data-side="${combatSide}"`}>
      <div class="slots">${slots}</div>${board.map(p=>boardPiece(p,!interactive)).join('')}${markers}${interactive?'<div id="suggest"></div>':''}
    </div></div>`;
  }
  function statline(stats){
    return `<span class="miniStats">${hpStat(stats)}<span title="${t('Стартовая броня','Initial armor')}">${line('armor')}${stats.armor}</span><span title="${t('Запас сил','Stamina')}">${line('bolt')}${stats.maxStamina}</span></span>`;
  }
  function challenger(stats){
    const foe=run.enemy;
    return `<aside class="rival pane">
      <div class="rivalScene"><div class="botTag">${t('Соперник · бот','Rival · bot')}</div>
        <div class="enemyPortrait">${A.hero(foe.id)}</div></div>
      <div class="identity"><h2>${local(foe)}</h2><span class="rivalSubtitle">${local(foe,'title')}</span><span class="mobileHp">${hpStat(stats)}</span></div>
      ${statline(stats)}
      <div class="enemyKit">${foe.board.slice(0,5).map(p=>`<span class="kitItem loot-${item(p.id).kind}" title="${name(p.id)}${stats.items[p.uid].hp?' · '+hpBonus(stats.items[p.uid].hp):''}">${svg(p.id)}</span>`).join('')}${foe.board.length>5?`<span>+${foe.board.length-5}</span>`:''}</div>
      ${btn('enemy',`${line('eye')}<span>${t('Осмотреть','Inspect')}</span>`,t('Осмотреть соперника','Inspect rival'),'scout')}
      ${btn('fight',`${icon('swords')}<strong>${t('В бой','Battle')}</strong>`,t('В бой','Battle'),'cta fight')}
    </aside>`;
  }


  const starter=()=>run.round===1&&!run.roll&&run.board.length===1&&run.shop[0]==='stone';
  const pickStart=()=>starter()?{shop:0,id:'stone',r:0}:null;
  const getPiece=(uid,bd=run.board)=>bd.find(p=>p.uid===uid);
  const noneFit=()=>t('Нет места. Поверни предмет или освободи клетки.','No room. Rotate the item or free up space.');
  function simulate(x,y){
    if(!sel||!E.canPlace(run.board,sel.id,x,y,sel.r,sel.uid))return null;
    const uid=sel.uid||'suggest';
    const board=sel.uid?run.board.map(p=>p.uid===uid?{...p,x,y,r:sel.r}:p):[...run.board,{uid,id:sel.id,x,y,r:sel.r}];
    const stats=E.stats(board,run.round), buffs=stats.links.filter(a=>a.from===uid||a.to===uid);
    const fusion=fusions(board).find(a=>a.includes(uid));
    const increase=!!fusion&&!run.done;
    const affected=new Set(buffs.flatMap(a=>[a.from,a.to]).concat(fusion||[]));
    affected.delete(uid);
    return {x,y,stats,board,buffs,fusion,increase,affected,uid};
  }
  function suggest(){
    if(!sel)return null;
    const src=getPiece(sel.uid);
    if(src&&E.canPlace(run.board,src.id,src.x,src.y,sel.r,src.uid))return simulate(src.x,src.y);
    let best=null, high=-Infinity;
    for(let y=0;y<5;y++)for(let x=0;x<5;x++){
      const s=simulate(x,y);if(!s)continue;
      const [w,h]=shape(sel.id,sel.r);
      const weight=s.buffs.length*30+Number(s.increase)*60-(Math.abs(2-y)+Math.abs(2-x))*.25+Number(x===0||x+w===5)+Number(y===0||y+h===5);
      if(weight>high){high=weight;best=s}
    }
    return best;
  }
  function anchor(x,y,dx=0,dy=0){
    const [w,h]=shape(sel.id,sel.r);
    return [Math.max(0,Math.min(5-w,x-dx)),Math.max(0,Math.min(5-h,y-dy))];
  }
  function detailInfo(p){
    if(!sel)return '';
    const u=item(sel.id),s=p?.stats.items[p.uid], src=getPiece(sel.uid);
    if(starter()&&sel.id==='stone')return t('Положи точило слева или справа от меча.','Place it to the left or right of your sword.');
    if(!p||u.kind==='mod')return describeGear(u,src?E.stats(run.board).items[src.uid].hp:u.hp);
    const bits=[];
    if(s.damage)bits.push(t(`${s.damage} урона`,`${s.damage} damage`));
    if(s.heal)bits.push(t(`+${s.heal} здоровья`,`+${s.heal} health`));
    if(s.initial)bits.push(t(`${s.initial} брони на старте`,`${s.initial} starting armor`));
    if(s.armor)bits.push(t(`+${s.armor} брони`,`+${s.armor} armor`));
    if(s.energy)bits.push(t(`+${s.energy} энергии`,`+${s.energy} energy`));
    if(s.poison)bits.push(t(`+${s.poison} яд через броню`,`+${s.poison} poison through armor`));
    if(s.cd)bits[bits.length-1]+=t(` / ${String(s.cd).replace('.',',')} с`,` / ${s.cd}s`);
    if(s.stamina)bits.push(t(`−${String(s.stamina).replace('.',',')} энергии`,`−${s.stamina} energy`));
    if(s.hp)bits.unshift(hpBonus(s.hp));
    return bits.join(' · ');
  }
  function explain(p){
    if(!p)return noneFit();
    if(!sel.uid&&run.gold<item(sel.id).price)return t('Не хватает монет','Not enough gold');
    if(starter()&&sel.id==='stone'&&p.buffs.length){
      const before=item('sword').damage, after=p.stats.items[p.buffs[0].to].damage;
      return t(`Меч: ${before} → ${after} урона за удар`,`Sword: ${before} → ${after} damage per hit`);
    }
    const hp=hpShift(E.stats(run.board).maxHp,p.stats.maxHp);
    if(p.increase)return [hp,t('★ Слияние после боя','★ Fuse after battle')].filter(Boolean).join(' · ');
    if(hp)return hp;
    if(p.buffs.length){
      const bonus=p.buffs.map(a=>`${name(getPiece(a.to,p.board).id)} ${local(a,'text')}`);
      if(bonus.length>1)return `${bonus[0]} · ${t('связей','links')}: ${bonus.length}`;
      return bonus[0];
    }
    if(item(sel.id).kind==='mod')return t('Нет связи с соседями','No adjacent bonus');
    return sel.uid?t('Нажми на клетку, чтобы переместить','Tap a cell to move'):t('Выбери клетку в рюкзаке','Choose a cell in the pack');
  }
  function detail(){
    const links=E.stats(run.board,run.round).links.length, pairs=fusions(run.board).length;
    if(!sel)return `<div class="infoText"><h3>${t('Выбери предмет','Pick an item')}</h3>
       <p>${t('Перетащи в рюкзак или коснись вещи, затем клетки.','Drag to your pack or tap an item, then a cell.')}</p>
       <div class="effect">${pairs?`★ ${t('Пар для слияния','Pairs to fuse')}: ${pairs}`:links?`${line('link')} ${t('Связей','Links')}: ${links}`:t('Две одинаковые вещи рядом станут одной сильнее.','Place two identical non-mods side by side to fuse.')}</div></div>
       ${btn('guide',`${line('help')}${t('Правила','Rules')}`,t('Правила','Rules'),'secondary')}`;
    const piece=getPiece(sel.uid), u=item(sel.id),[w,h]=shape(sel.id,sel.r);
    const sale=E.sale(sel.id,piece?.star);
    let actions='';
    if(u.w!==u.h)actions+=btn('rotate',line('rotate'),t('Повернуть (R)','Rotate (R)'),'tool rotate');
    if(piece){
      if(preview&&(piece.x!==preview.x||piece.y!==preview.y||piece.r!==sel.r))
        actions+=btn('apply',line('check'),t('Переместить','Move'),'tool apply');
      actions+=btn('sell',`${t('Продать','Sell')} ${price('+'+sale)}`,t(`Продать за ${sale}`,`Sell for ${sale}`),'secondary sell');
    }else actions+=btn('apply',`${t('Купить','Buy')} ${price(u.price)}`,t(`Купить за ${u.price}`,`Buy for ${u.price}`),'secondary buy',!preview||u.price>run.gold?'disabled':'');
    return `<div class="detailIcon" aria-hidden="true">${svg(sel.id)}</div>
      <div class="infoText"><h3>${piece?.star?'★ ':''}${name(sel.id)} <small>${w}×${h}</small></h3>
      <p id="itemInfo">${detailInfo(preview)}</p><div id="effect" class="effect">${explain(preview)}</div></div>
      <div class="actions">${actions}</div>`;
  }
  function indicate(p,invalid=false){
    const holder=$('#suggest');if(!holder)return;
    $$('#grid .piece').forEach(n=>n.classList.toggle('linked',!!p?.affected?.has(n.dataset.piece)));
    if(!sel||!p){holder.innerHTML='';return}
    const src=getPiece(sel.uid);
    const ghosted=src&&p.x===src.x&&p.y===src.y&&sel.r===src.r;
    const [w,h]=shape(sel.id,sel.r),color=invalid?'bad':p.increase?'fuse':p.buffs.length?'good':'';
    const tile=`<div class="target ${color}" style="left:${20*p.x}%;top:${20*p.y}%;width:${20*w}%;height:${20*h}%">${!invalid?boardPiece({uid:'ghost',id:sel.id,x:0,y:0,r:sel.r},true):''}</div>`;
    holder.innerHTML=ghosted?'':tile;
    const explainNode=$('#effect');
    if(explainNode){
      explainNode.classList.toggle('inactive',invalid||(!sel.uid&&run.gold<item(sel.id).price));
      explainNode.textContent=invalid?t('Клетки заняты','Space occupied'):explain(p);
      if(!invalid)$('#itemInfo').textContent=detailInfo(p);
    }
  }
  function workshop(){
    const stats=E.stats(run.board,run.round), foe=E.stats(run.enemy.board,run.round);
    return `<main class="workshop">
      ${store()}
      <section class="pack">
        <div class="packTop"><div class="portrait">${A.hero('player')}</div><h2>${t('Рюкзак','Pack')}</h2>${statline(stats)}
        ${btn('undo',line('undo'),t('Отменить последнее действие','Undo last move'),'tool',!undo.length?'disabled':'')}</div>
        ${boardView(run.board,stats)}
      </section>
      <section class="detail pane" aria-live="polite">${detail()}</section>
      ${challenger(foe)}
      </main>`;
  }
  function render(){
    document.documentElement.lang=locale;
    document.title=t('Лавка полуночи','Nightpack Bazaar');
    app.className=phase;
    if(phase==='shop')preview=suggest();
    app.innerHTML=header()+(phase==='shop'?workshop():phase==='battle'?duel():finale());
    if(phase==='shop')indicate(preview);
    if(phase==='battle')syncBattle();
  }
  function repick(){
    preview=suggest();
    $$('.offer').forEach(b=>{
      const active=sel?.shop===+b.dataset.shop;
      b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));
    });
    $$('#grid .piece').forEach(n=>n.classList.toggle('selected',sel?.uid===n.dataset.piece));
    $('.detail').innerHTML=detail();indicate(preview);
  }
  function pick(b){
    if(b.dataset.do==='pick'){
      const i=+b.dataset.shop, id=run.shop[i];
      if(!id)return;
      sel={shop:i,id,r:0};
      const fit=E.findSpace(run.board,id);if(fit)sel.r=fit.r;
    }else{
      const p=getPiece(b.dataset.uid);if(!p)return;
      sel={uid:p.uid,id:p.id,r:p.r};
    }
    repick();
  }
  function finishMove(before, sound, msg){
    if(undo.length>35)undo.shift();
    undo.push(before);sel=null;save();render();
    if(msg)say(msg);
    S.play(sound);
  }
  const snapshot=()=>JSON.stringify(run);
  function place(p){
    if(!sel)return;
    const u=item(sel.id),orig=getPiece(sel.uid);
    if(!p)return fail(noneFit());
    if(!orig&&run.gold<u.price)return fail(t('Не хватает монет','Not enough coins'));
    const before=snapshot(), bonus=p.buffs.length;
    const msg=p.increase||bonus||(!orig&&u.hp)?explain(p):'';
    const ok=orig?E.move(run,sel.uid,p.x,p.y,sel.r):E.buy(run,sel.shop,p.x,p.y,sel.r);
    if(!ok){fail(t('Место занято','Space occupied'));return}
    if(snapshot()===before){sel=null;repick();return}
    const target=orig?orig.uid:ok.uid;
    finishMove(before,(p.increase||bonus)?'synergy':orig?'place':'buy',msg);
    const n=$$('#grid .piece').find(n=>n.dataset.piece===target);if(n)n.classList.add('landed');
  }
  function rotate(){
    if(!sel||item(sel.id).h===item(sel.id).w)return;
    const prev=sel.r,old=preview;sel.r=(sel.r+1)%4;
    const src=getPiece(sel.uid);
    const p=src?simulate(...anchor(src.x,src.y)):(old&&simulate(...anchor(old.x,old.y))||suggest());
    if(!p&&src){sel.r=prev;return fail(t('Повороту мешает сосед. Перемести предмет.','Rotation blocked. Move the item first.'))}
    if(src){place(p);return}
    S.play('rotate');repick();
    if(p){preview=p;indicate(p)}
  }


  function pointerTarget(e){
    const r=$('#grid').getBoundingClientRect(), x=Math.floor((e.clientX-r.left)*5/r.width), y=Math.floor((e.clientY-r.top)*5/r.height);
    return x<0||y<0||x>=5||y>=5?null:anchor(x,y,drag?.dx||0,drag?.dy||0);
  }
  function clearDrag(){
    ghost.innerHTML='';ghost.className='';drag=null;app.classList.remove('dragging');
  }
  document.addEventListener('pointerdown',e=>{
    if(phase!=='shop'||!e.isPrimary||e.button!==0||modal.open||drag)return;
    const b=e.target.closest('[data-shop],[data-cell][data-uid]');if(!b)return;
    const p=getPiece(b.dataset.uid);
    const k=+b.dataset.cell;
    drag={startX:e.clientX,startY:e.clientY,b,ptr:e.pointerId,dx:p?k%5-p.x:0,dy:p?Math.floor(k/5)-p.y:0};
    try{b.setPointerCapture(e.pointerId)}catch{}
  });
  document.addEventListener('pointermove',e=>{
    if(phase!=='shop'||modal.open)return;
    if(!drag){
      if(!sel||e.pointerType==='touch')return;
      const xy=pointerTarget(e);
      const key=xy?.join('-')||'out';
      if(choiceMemo===key)return;choiceMemo=key;
      if(!xy||e.target.closest('.busy')){indicate(preview);return}
      const [x,y]=xy, p=simulate(x,y);indicate(p||{x,y},!p);return;
    }
    if(drag.ptr!==e.pointerId)return;
    if(!drag.active){
      if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6)return;
      if(!sel||sel.shop===undefined||sel.shop!==+drag.b.dataset.shop)pick(drag.b);
      if(!sel){clearDrag();return}
      drag.active=true;app.classList.add('dragging');
      ghost.innerHTML=svg(sel.id);ghost.className='lifted';
    }
    ghost.style.transform=`translate(${e.clientX}px,${e.clientY}px) translate(-50%,-100%)`;
    const xy=pointerTarget(e), key=xy?.join('-')||'out';if(key===drag.key)return;
    drag.key=key;
    if(!xy){indicate(preview);return}
    const [x,y]=xy,p=simulate(x,y);indicate(p||{x,y},!p);
  });
  document.addEventListener('pointerup',e=>{
    if(!drag||drag.ptr!==e.pointerId)return;
    if(!drag.active){clearDrag();return}
    const xy=pointerTarget(e);
    clearDrag();muteClickAt=performance.now();indicate(preview);
    if(!xy)return;
    const p=simulate(...xy);
    if(!p)return fail(t('Клетки заняты','Space occupied'));
    place(p);
  });
  function cancel(){
    if(drag){clearDrag();if(phase==='shop')indicate(preview)}
    t0=0;
  }
  window.addEventListener('blur',cancel);
  document.addEventListener('pointercancel',cancel);
  document.addEventListener('visibilitychange',cancel);
  window.addEventListener('resize',()=>{
    cancel();
    const narrow=matchMedia('(max-width: 760px)').matches;
    if(narrow!==portraitMode){portraitMode=narrow;bg()}
  });
  function focusCell(k){
    const b=$(`[data-cell="${Math.max(0,Math.min(24,k))}"]`);if(!b)return;
    $$('.slot[tabindex="0"]').forEach(a=>a.tabIndex=-1);
    b.tabIndex=0;b.focus({preventScroll:true});
  }
  document.addEventListener('keydown',e=>{
    if(modal.open||e.ctrlKey||e.metaKey||e.altKey||drag)return;
    if(phase==='battle'&&e.key==='Escape'){e.preventDefault();togglePause();return}
    if(phase!=='shop')return;
    if(e.key==='Escape'){sel=null;repick();return}
    if(e.key.toLowerCase()==='r'||e.key.toLowerCase()==='к'){e.preventDefault();rotate();return}
    const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    const k=+(document.activeElement?.dataset.cell??-1);
    if(d&&(sel||k>=0)){
      e.preventDefault();
      if(k<0&&preview){focusCell(preview.x+preview.y*5);return}
      const x=Math.min(4,Math.max(0,(k<0?0:k%5)+d[0])),y=Math.min(4,Math.max(0,(k<0?0:Math.floor(k/5))+d[1]));
      focusCell(x+5*y);
      if(sel){const [a,b]=anchor(x,y),p=simulate(a,b);indicate(p||{x:a,y:b},!p)}
    }
  });
  function sheet(title,body){
    cancel();S.stop();
    modal.innerHTML=`<div class="sheetTitle"><h2>${title}</h2>${btn('close',line('close'),t('Закрыть','Close'),'tool')}</div>${body}`;
    if(!modal.open)modal.showModal();
  }
  modal.addEventListener('close',()=>{t0=0});
  modal.addEventListener('click',e=>{
    if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}
  });
  function guide(){
    const tip=(id,text)=>`<div class="rule">${icon(id)}<p>${text}</p></div>`;
    sheet(t('Как играть','How to play'),
    tip('trophy',t('<b>Цель: 10 побед.</b> Три поражения завершают забег. Соперники — боты с готовыми рюкзаками.','<b>Win 10 fights.</b> Three losses end your run. Opponents are bots with preset bags.'))+
    tip('bag',t('Перетаскивай предметы или нажми на вещь и свободную клетку. Кнопка «Купить» примет предложенное место. Поворот: ↻ или R. Можно играть стрелками и Enter.','Drag items or tap one, then a cell. Buy accepts the suggested spot. Press ↻ or R to rotate. Arrow keys and Enter also work.'))+
    tip('stone',t('<b>Точило</b> усиливает оружие слева и справа. <b>Кристалл</b> усиливает соседнюю защиту. <b>Руна</b> ускоряет активные вещи. Касайся стороной, не углом.','<b>Whetstones</b> buff weapons left and right. <b>Crystals</b> boost nearby defenses. <b>Runes</b> speed up active items. Share edges, not corners.'))+
    tip('sword',t('Одинаковые вещи рядом сливаются перед следующим раундом: сила ×1,8 с округлением вверх. Звёздные предметы, точила, руны и кристаллы не сливаются.','Matching neighbors fuse before the next round: ×1.8 power rounded up. Starred gear, runes, whetstones and crystals never fuse.'))+
    tip('banana',t('Бой автоматический. Энергия растёт на 1 в секунду. Если её мало, оружие ждёт. После 20 с усталость бьёт обоих. При ничьей ты побеждаешь.','Battles are automatic. You recover 1 energy per second. Weapons wait if drained. After 20s, fatigue hurts both sides. You win ties.'))+
    tip('heart',t(`У каждого ${E.BASE_HP} базовых ОЗ. Шлем, щит и доспех повышают максимум на старте боя. Броня и лечение считаются отдельно.`,`Everyone starts with ${E.BASE_HP} base HP. Helmets, shields and armor add starting max HP. Armor and healing are separate.`))+
    tip('coin',t('Монеты копятся. Обновление стоит 2. Нажми на вещь в рюкзаке, чтобы продать. Последнее оружие остаётся.','Gold carries over. Reroll costs 2. Tap equipped gear to sell it. Keep one weapon.'))+
    btn('close',t('Понятно','Got it'),t('Понятно','Got it'),'cta wide'));
  }
  function settings(){
    sheet(t('Настройки','Settings'),`<div class="prefs"><div>${t('Язык','Language')}</div>${btn('lang',locale==='ru'?'English':'Русский',t('Сменить язык','Change language'),'secondary')}</div>
      <div class="prefs"><div>${t('Лучший результат','Best record')}</div><b>${best} / 10</b></div>
      <div class="prefs">${btn('restart',line('restart')+t('Начать заново','Restart run'),t('Начать заново','Restart run'),'secondary')}</div>`);
  }
  function rivalInfo(){
    const b=run.enemy.board,s=E.stats(b,run.round);
    sheet(`${local(run.enemy)} · ${t('бот','bot')}`,`<div class="peek">${boardView(b,s,-1)}</div><div class="peekStats">${statline(s)}</div><p class="hpBreakdown">${hpBreakdown(s)}</p>
      ${b.map(p=>`<div class="rule">${icon(p.id)}<p><b>${p.star?'★ ':''}${name(p.id)}.</b> ${describeGear(item(p.id),s.items[p.uid].hp)}</p></div>`).join('')}
      ${s.links.map(a=>`<p class="effect">${name(getPiece(a.to,b).id)} ${local(a,'text')}</p>`).join('')}`);
  }


  let cooldowns=[],pageBattle={},lastFrames=0;
  const battlerName=i=>i?local(run.enemy):me();
  function fighter(i){
    const board=i?run.enemy.board:run.board, stats=E.stats(board);
    return `<section class="fighter side${i}" id="actor${i}">
        <div class="faceWrap"><div class="aura"></div><div class="face">${A.hero(i?run.enemy.id:'player')}</div><div class="hits"></div></div>
        <div class="meters">
          <div class="idLine"><h2>${battlerName(i)}</h2><small class="affliction"></small></div>
          <div class="lifeBar" title="${hpBreakdown(stats)}"><i></i>${icon('heart')} <b></b></div>
          <div class="levels"><span class="armorStat">${line('armor')}<b></b></span><div class="energyBar"><i></i>${line('bolt')}<b></b></div></div>
        </div>
        ${boardView(board,stats,i)}
      </section>`;
  }
  function duel(){
    return `<main class="arena">
     <div class="arenaDeck">${fighter(0)}
        <div class="duelMid"><div class="versus">${icon('swords')}</div><div class="timer"></div>
          <div class="log" aria-live="off"></div>
        </div>
        ${fighter(1)}</div>
     <div class="controls pane">
        ${btn('pause',line(paused?'play':'pause'),paused?t('Продолжить','Resume'):t('Пауза','Pause'),'tool')}
        ${btn('speed',`×${speed}`,t('Скорость боя','Battle speed'),'tool')}
        <span class="phaseName">${t('Автобой','Auto battle')}</span>
        ${btn('skip',`${t('Итог','Skip')} ${line('skip')}`,t('Показать итог боя','Skip to results'),'secondary')}
     </div>
     </main>`;
  }
  function hpRender(actors){
    actors.forEach((a,i)=>{
      const q=s=>$('#actor'+i+' '+s);
      q('.lifeBar i').style.width=`${100*a.hp/a.maxHp}%`;
      q('.lifeBar b').textContent=`${a.hp} / ${a.maxHp}`;

      q('.armorStat b').textContent=a.armor;
      q('.affliction').textContent=a.poison?t(`Яд ${a.poison}`,`Poison ${a.poison}`):i?t('бот','bot'):'';
    });
  }
  function log(){
    const events=outcome.events.slice(Math.max(0,next-4),next);
    $('.log').innerHTML=events.map(e=>`<div class="event side${e.side}"><strong>${battlerName(e.side)}</strong> ${local(e,'text')}</div>`).join('')||
      `<div class="event">${t('Предмет сработает, когда заполнится шкала.','Items activate when their bars fill.')}</div>`;
  }
  function recentSideEvent(q){
    const prev=outcome.events.slice(0,next).reverse().find(e=>e.side===q.side&&e.uid===q.uid);
    q.last=prev?.t||0;q.tired=prev?.kind==='tired';
  }
  function syncBattle(){
    cooldowns=$$('[data-cd]').map(bar=>({bar:bar.firstElementChild,side:+bar.closest('.board').dataset.side,uid:bar.dataset.cd,sec:+bar.dataset.secs}));
    cooldowns.forEach(recentSideEvent);
    hpRender(next?outcome.events[next-1].actors:outcome.initial);log();meter();
  }
  function meter(){
    const event=outcome.events[next-1];
    const regen=Math.floor(10*Math.max(0,Math.min(outcome.duration,clock)-(event?.t||0)))/10;
    (event?.actors||outcome.initial).forEach((a,i)=>{
      const energy=Math.min(a.maxStamina,a.stamina+regen);
      $('#actor'+i+' .energyBar i').style.width=`${100*energy/a.maxStamina}%`;
      $('#actor'+i+' .energyBar b').textContent=`${energy.toFixed(1)} / ${a.maxStamina}`;
    });
    for(const q of cooldowns){
      q.bar.style.transform=`scaleX(${q.tired?1:Math.min(1,Math.max(0,(clock-q.last)/q.sec))})`;q.bar.classList.toggle('tired',q.tired);
    }
    $('.timer').textContent=`${Math.floor(clock)} ${t('с','s')}`;
    $('.phaseName').textContent=paused?t('Пауза','Paused'):clock>=20?t('Усталость','Fatigue'):t('Автобой','Auto battle');
  }
  function animateOnce(n,c){
    if(!n)return;
    n.classList.remove(c);
    void n.offsetWidth;
    n.classList.add(c);
  }
  function cue(e){
    const opposite=['attack','venom','poison'].includes(e.kind);
    const dest=opposite?1-e.side:e.side;
    const launcher=$$('#actor'+e.side+' .piece').find(n=>n.dataset.piece===e.uid);
    const q=cooldowns.find(q=>q.side===e.side&&q.uid===e.uid);
    if(q){q.last=e.t;q.tired=e.kind==='tired'}
    if(e.kind==='attack')animateOnce($('#actor'+e.side+' .face'),'thrust');
    launcher?.classList.remove('drained','fired');
    animateOnce(launcher,e.kind==='tired'?'drained':'fired');
    const good=['heal','armor','energy'].includes(e.kind), block=e.kind==='attack'&&e.blocked&&!e.amount;
    if(!good&&e.amount)animateOnce($('#actor'+dest+' .faceWrap'),'shake');
    const spot=$('#actor'+dest+' .hits');
    if(e.kind!=='tired'&&(e.amount||block)){
      const n=document.createElement('span');n.className='popNum '+(block?'blocked':good?'bonus':'');
      n.textContent=block?t('Блок','Block'):e.kind==='venom'?('+'+e.amount+t(' яд',' venom')):(good?'+':'−')+e.amount;
      n.style.left=30+19*(spot.children.length%3)+'%';spot.appendChild(n);
      setTimeout(()=>n.remove(),720);
    }
    S.play(block||e.kind==='armor'?'block':good?'heal':e.kind==='poison'||e.kind==='venom'?'poison':e.kind==='tired'?'tap':'hit');
  }
  function animate(now){
    if(phase!=='battle')return;
    if(paused||document.hidden||modal.open)t0=0;
    else{
      if(t0)clock+=Math.min(.11,(now-t0)*.001)*speed;
      t0=now;
      const start=next;
      while(next<outcome.events.length&&outcome.events[next].t<=clock)cue(outcome.events[next++]);
      if(start!==next){hpRender(outcome.events[next-1].actors);log()}
      if(start!==next||now-lastFrames>55){lastFrames=now;meter()}
      if(clock>=outcome.duration+.7*speed){finishFight();return}
    }
    raf=requestAnimationFrame(animate);
  }
  function togglePause(){
    paused=!paused;t0=0;
    if(paused)S.stop();
    const n=$('[data-do="pause"]');n.innerHTML=line(paused?'play':'pause');
    n.setAttribute('aria-label',n.title=paused?t('Продолжить','Resume'):t('Пауза','Pause'));meter();
  }
  function startFight(){
    if(!E.canFight(run))return fail(t('Добавь оружие','Equip a weapon'));
    outcome=E.fight(run);
    phase='battle';sel=null;clock=next=t0=lastFrames=0;paused=false;undo=[];
    clearTimeout(notice);toast.className='';
    S.play('battle');save();render();
    window.scrollTo(0,0);
    raf=requestAnimationFrame(animate);
  }
  function finishFight(){
    if(phase!=='battle')return;
    cancelAnimationFrame(raf);
    pageBattle={round:run.round,enemy:run.enemy,gear:outcome.summary[0].mvp?{...getPiece(outcome.summary[0].mvp)}:null,merges:fusions(run.board).map(([uid])=>getPiece(uid).id)};
    if(!E.advance(run,outcome)){phase='shop';render();return fail(t('Бой не засчитан','Battle not recorded'))}
    phase='result';best=Math.max(best,run.wins);save();render();
    window.scrollTo(0,0);
    S.play(outcome.won?run.done?'complete':'win':'loss');
  }
  function mvpText(gear){
    if(!gear)return '';
    const entries=outcome.events.filter(e=>e.uid===gear.uid&&e.side===0&&e.kind!=='tired');
    const n=Math.round(10*entries.reduce((sum,e)=>sum+e.amount,0))/10;
    const kind=entries[0]?.kind;
    const absorbed=entries.reduce((sum,e)=>sum+e.blocked,0);
    return ({attack:t(n+' урона',n+' damage')+(absorbed?t(' · '+absorbed+' в броню',' · '+absorbed+' blocked'):''),
      armor:t('+'+n+' брони','+'+n+' armor'),heal:t('+'+n+' здоровья','+'+n+' health'),energy:t('+'+n+' энергии','+'+n+' energy'),
      venom:t('+'+n+' яда на враге','+'+n+' poison on rival')})[kind]||'';
  }
  function finale(){
    const {won,draw,reward,summary,final}=outcome, {gear,enemy,merges}=pageBattle;
    const title=run.done?won?t('Чемпион полуночи','Midnight champion'):t('Забег окончен','Run over'):won?t('Победа!','Victory!'):draw?t('Ничья','Draw'):t('Поражение','Defeat');
    const stats=(key,title)=>`<div class="outLine"><b>${summary[0][key]}</b><span>${title}</span><b>${summary[1][key]}</b></div>`;
    const nextLabel=run.done?t('Ещё забег','Play again'):t(`К раунду ${run.round}`,`Round ${run.round}`);
    return `<main class="endPane pane ${won?'victory':'defeat'}">
      <div class="crown">${won?icon('trophy'):icon('bag')}</div>
      <div class="endText"><span class="eyebrow">${t('Раунд','Round')} ${pageBattle.round} · ${run.wins}/10</span>
      <h2>${title}</h2>
      <div class="rewards">${run.done?`${t('Рекорд','Best')}: ${best} / 10`:`${price('+'+reward)} ${won?'':`<span>−1 ${icon('heart')}</span>`}`}</div></div>
      <div class="outStats"><div class="outLine heads"><b>${me()}</b><span>${outcome.duration} ${t('с','s')}</span><b>${local(enemy)}</b></div>
      <div class="outLine"><b>${final[0].hp}/${final[0].maxHp}</b><span>${t('Остаток ОЗ','HP left')}</span><b>${final[1].hp}/${final[1].maxHp}</b></div>
      ${stats('damage',t('Урон','Damage'))}${stats('blocked',t('Блок','Blocked'))}${stats('healed',t('Лечение','Healing'))}${stats('starved',t('Задержки атак','Attacks delayed'))}</div>
      ${gear?`<div class="mvp">${icon(gear.id)}<div><b>${gear.star?'★ ':''}${name(gear.id)} · ${mvpText(gear)}</b>
      <p>${local(outcome,'tip').replace(/^(?:Ключевой предмет|Key item): [^.]+\. /,'')}</p></div></div>`:`<p>${local(outcome,'tip')}</p>`}
      ${merges.length&&!run.done?`<div class="effect">★ ${t('Слияние','Fused')}: ${merges.map(name).join(', ')}</div>`:''}
      ${btn('next',nextLabel,nextLabel,'cta wide')}
    </main>`;
  }


  function reset(){run=E.newRun();enterShop()}
  function enterShop(){phase='shop';undo=[];outcome=null;sel=pickStart();save();render();window.scrollTo(0,0)}
  document.addEventListener('click',e=>{
    if(e.detail&&muteClickAt&&performance.now()-muteClickAt<100){muteClickAt=0;return}
    muteClickAt=0;choiceMemo='';
    const b=e.target.closest('button[data-do]');if(!b||b.disabled||drag?.active)return;
    const action=b.dataset.do;
    if(modal.open&&!modal.contains(b))return;
    const keyboard=e.detail===0;
    if(action==='sound'){
      if(!S.available)return fail(t('Звук недоступен в этом браузере','Audio unavailable in this browser'));
      const on=S.toggle();b.innerHTML=line(on?'sound':'muted');
      b.setAttribute('aria-label',b.title=on?t('Выключить звук','Mute'):t('Включить звук','Sound on'));b.setAttribute('aria-pressed',String(on));return;
    }
    if(action==='guide'){guide();return}
    if(action==='settings'){settings();return}
    if(action==='lang'){locale=locale==='ru'?'en':'ru';save();render();settings();return}
    if(action==='close'){modal.close();return}
    if(action==='restart'){
      sheet(t('Начать заново?','Start over?'),`<p>${t('Текущий рюкзак и золото пропадут. Рекорд сохранится.','You will lose your current items and gold, but keep your best record.')}</p>
      <div class="resetBtns">${btn('close',t('Отмена','Cancel'),t('Отмена','Cancel'),'secondary')}${btn('new',t('Новый забег','New run'),t('Новый забег','New run'),'cta')}</div>`);return;
    }
    if(action==='new'){modal.close();cancelAnimationFrame(raf);S.stop();reset();return}
    if(phase==='battle'){
      switch(action){
        case 'pause':togglePause();break;
        case 'speed':speed=speed===4?1:speed*2;b.textContent='×'+speed;save();break;
        case 'skip':finishFight();break;
      }
      return;
    }
    if(phase==='result'){
      if(action==='next')run.done?reset():enterShop();
      return;
    }
    if(phase!=='shop')return;
    switch(action){
      case 'pick':pick(b);S.play('tap');break;
      case 'cell':{
        const k=+b.dataset.cell;
        if(b.dataset.uid){
          if(sel?.uid===b.dataset.uid){sel=null;repick()}
          else pick(b);
          S.play('tap');
        }else if(sel){
          const p=simulate(...anchor(k%5,Math.floor(k/5)));
          if(p)place(p);else fail(t('Нужны свободные клетки','Free up more cells'));
        }else say(t('Сначала выбери предмет','Pick an item first'));
        if(keyboard)focusCell(k);break;
      }
      case 'enemy':rivalInfo();break;
      case 'apply':place(preview);break;
      case 'rotate':rotate();break;
      case 'sell':{
        if(!sel?.uid)return;
        const before=snapshot(), oldHp=E.stats(run.board).maxHp;
        if(E.sell(run,sel.uid))finishMove(before,'sell',hpShift(oldHp,E.stats(run.board).maxHp));
        else fail(t('Оставь хотя бы одно оружие','Keep at least one weapon'));
        break;
      }
      case 'reroll':{
        const before=snapshot();
        if(E.reroll(run))finishMove(before,'reroll');else fail(t('Нужно 2 монеты','You need 2 coins'));
        break;
      }
      case 'undo':if(undo.length){const oldHp=E.stats(run.board).maxHp;run=JSON.parse(undo.pop());sel=pickStart();S.play('tap');save();render();say(hpShift(oldHp,E.stats(run.board).maxHp)||t('Действие отменено','Move undone'))}break;
      case 'fight':startFight();return;
    }
    if(keyboard&&!document.contains(b)){
      const next=$(`[data-do="${action}"]:not(:disabled)`)||$('.offer')||$('[data-do="fight"]');
      next?.focus({preventScroll:true});
    }
  });
  $('#sky').innerHTML=Array.from({length:28},(_,i)=>`<i style="left:${i*73%100}%;top:${i*37%95}%;animation-duration:${4+i%5}s;animation-delay:-${i%6}s"></i>`).join('');
  bg();sel=pickStart();render();save();


})();
