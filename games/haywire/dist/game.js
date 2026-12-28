'use strict';
const $=id=>document.getElementById(id),H=Hay,can=$('scene'),view=new FarmView(can),dlg=$('dialog'),fmt=n=>Math.floor(n).toLocaleString(lang==='ru'?'ru-RU':'en-US'),key='haywire-mega-v4';
const dualKey=key+'dualFarmV9';
let dualFarm=null,g;
try{const d=JSON.parse(localStorage.getItem(dualKey));if(d&&H.validate(d.active?.game)&&H.validate(d.alternate?.game)){dualFarm=d;g=H.validate(d.active.game)}else g=H.validate(JSON.parse(localStorage.getItem(key)))}catch{try{g=H.validate(JSON.parse(localStorage.getItem(key)))}catch{}}
g=g||(H.createGolden?H.createGolden():H.create());
let lastAudio=0;let p=restorePosition(),lang='ru',sound=false,ctx=null,hold=false,keys={},joy=[0,0],look=null,collectPointer=null,joystickPointer=null,last=performance.now(),lastDraw=0,lastHUD=0,lastPose='',saveTime=0,carry=0,target=-1,lastToast=0,lastFX=0,lastBeep=0,mode='intro',shopTab=0,jump=0,wasPhase=g.phase,wasWin=g.won,viewportScale=1,viewportFrame=0,priorFocus=null,lastGain=0,gainAmount=0,holdStarted=0,actionSerial=0;
try{lang=localStorage.getItem(key+'lang')==='en'?'en':'ru';sound=localStorage.getItem(key+'sound')==='1';let q=localStorage.getItem(key+'graphics');view.graphics=['auto','eco','high'].includes(q)?q:'auto'}catch{view.graphics='auto'}
const L=(a,b)=>lang==='ru'?a:b, ts=()=>performance.now()/1000;
// Choose a real safe approach to the current, saved heap. A new player can
// start harvesting immediately; reloads no longer send players to the gate.
function startPosition(state=g){
 const reach=H.tools[state.selected][5],fresh=state.remaining===H.TOTAL;let usable=null;
 for(const z of [-23,-24,-22,-20,-18.5,-16.9])for(const x of [8,7,6,9,4,2,0,-2,-4,-6]){
  if(H.sceneryBlocked(x,z)||H.height(state,H.at(x,z))>.15)continue;
  for(const towards of [.84,.65,0])for(const pitch of [0,-.06,-.13,-.20,-.28,.06,.15]){
   // Aim at a nearer shoulder, rather than enclosing the view in a flat wall.
   const q={x,z,y:0,yaw:Math.atan2(x*(towards-1),-10-z),pitch,vy:0};
   const hit=H.aim(state,q,reach);
   if(hit>=0){
    if(!usable)usable=q;
    if(!fresh)return q;
    // A fresh player should be able to earn and use the first tool without
    // losing contact with a wafer-thin front cell. Test a private mass copy.
    if(state.pile[hit]>=5000){const preview={...state,pile:state.pile.slice()};preview.pile[hit]=Math.max(0,preview.pile[hit]-2500);if(H.aim(preview,q,reach)>=0)return q;}
   }
  }
 }
 if(usable)return usable;
 // Late-game saves can be sparse. Approach one remaining exposed patch,
 // without selecting the needle specifically or clearing any mass.
 for(const [i,n] of state.pile.entries())if(n){
  const X=H.cx(i),Z=H.cz(i);
  for(const a of [Math.PI,0,Math.PI*.5,-Math.PI*.5,Math.PI*.75,Math.PI*1.25]){
   const x=X+Math.sin(a)*3.7,z=Z+Math.cos(a)*3.7,ground=H.height(state,H.at(x,z));
   if(H.sceneryBlocked(x,z)||ground>.3)continue;
   const q={x,z,y:ground,yaw:Math.atan2(X-x,Z-z),pitch:Math.atan2(Math.min(H.height(state,i)*.6,2.4)-(ground+1.64),3.7),vy:0};
   if(H.aim(state,q,reach)>=0)return q;
  }
 }
 return{x:0,z:-26,y:0,yaw:0,pitch:-.06,vy:0};
}
function restorePosition(){
 try{
  const q=dualFarm?dualFarm.active.position:JSON.parse(localStorage.getItem(key+'position'));
  if(q&&q.seed===g.seed&&['x','z','yaw','pitch'].every(k=>Number.isFinite(q[k]))&&Math.abs(q.x)<=53&&Math.abs(q.z)<=53&&!H.sceneryBlocked(q.x,q.z))return{x:q.x,z:q.z,y:H.height(g,H.at(q.x,q.z)),yaw:q.yaw%(Math.PI*2),pitch:H.clamp(q.pitch,-1.05,1.05),vy:0};
 }catch{}
 return startPosition();
}
function aimTarget(){
 const reach=H.tools[g.selected][5],actual=H.aim(g,p,reach);
 if(actual>=0)return actual;
 // Thumb input has a small snap cone (under 3°) so the reticle need not
 // align to an individual thin edge exactly. Never extend tool range.
 if(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches)for(const [dy,dp] of [[0,-.035],[0,.035],[-.045,0],[.045,0]]){
  const idx=H.aim(g,{...p,yaw:p.yaw+dy,pitch:p.pitch+dp},reach);
  if(idx>=0)return idx;
 }
 return -1;
}
function nextEquipment(){
 if(g.phase)return null;
 for(let i=1;i<=5;i++)if(!g.owned[i])return{i,cost:H.cost(g,i)};
 return null;
}
const actionNames=[['Собирать','Harvest','Собираю','Gathering'],['Вилы','Fork','Разгребаю','Pitching'],['Грабли','Rake','Гребу','Raking'],['Вакуум','Vacuum','Втягиваю','Vacuuming'],['Косить','Mow','Кошу','Mowing'],['Комбайн','Harvest','Убираю','Harvesting'],['Сканировать','Scan','Сканирую','Scanning']];
function driveActive(){return(g.selected===4||g.selected===5)&&!!(keys.KeyW||keys.ArrowUp||joy[1]>.35)}
function updateActionState(now=ts()){
 const active=!dlg.open&&!g.won&&!document.hidden&&(hold||driveActive()||now<(view.pulseUntil||0)),working=active&&target>=0;
 if(view.lastInputActive!==active||view.lastInputTool!==g.selected||view.lastInputBackend!==view.gpu){
  view.gpu?.setToolActivity?.(active,g.selected);
  view.lastInputActive=active;view.lastInputTool=g.selected;view.lastInputBackend=view.gpu;
 }
 view.toolActive=active;view.actionSerial=actionSerial;view.toolContact=working;
 if(active)view.moving=true;
 const signature=[+active,+working,+hold,g.selected,lang].join(':');
 if(signature===view.actionHUDSignature)return;
 view.actionHUDSignature=signature;
 const hud=document.querySelector('.hud');
 hud.classList.toggle('harvesting',working);hud.classList.toggle('actionLive',active);
 hud.classList.toggle('actionEmpty',active&&!working);
 $('collect').classList.toggle('isHeld',hold);$('collect').classList.toggle('working',working);
 $('toolVisual').classList.toggle('active',active);
 const words=actionNames[g.selected]||actionNames[0];
 setText('collectLabel',active?L(words[2],words[3]):L(words[0],words[1]));
 setText('collectHint',active&&hold?L('Отпусти','Release'):L('Удерживай','Hold'));
}

const words={
  toolEn:['Collect straw by hand.','Clear layers faster with forged steel tines.','Reverse-air rake combs across the heap.','A high-powered turbine sucks in a full patch.','Drive the rotary cutter forward to harvest.','Industrial-scale collection from the cab.','Pinpoint the needle with the detector.'],
  helperRu:['Пасутся на краях кучи.','Вручную разбирают сено.','Механизированный сбор.','Автономный сбор с воздуха.'],
  helperEn:['Graze around the edges of the heap.','Harvest straw from the edges.','Automated mechanical harvesting.','Autonomous aerial gathering.']
};
const toolMarks=['✋','♜','≋','◉','✹','▦','◎'],helperMarks=['♧','●','⚙','✛'];
// A dual-profile record is one atomic storage write. The legacy key is only a
// mirror for older builds; it cannot destroy the second run if a write fails.
function farmSnapshot(game,position){return{game,position:{seed:game.seed,x:position.x,z:position.z,yaw:position.yaw,pitch:position.pitch}}}
function save(){try{
  const snap=farmSnapshot(g,p);
  if(dualFarm){const updated={active:snap,alternate:dualFarm.alternate};localStorage.setItem(dualKey,JSON.stringify(updated));dualFarm=updated;}
  localStorage.setItem(key,JSON.stringify(g));localStorage.setItem(key+'lang',lang);localStorage.setItem(key+'sound',sound?'1':'0');localStorage.setItem(key+'position',JSON.stringify(snap.position));
 }catch{}}
function otherFarm(){
 if(dualFarm)return dualFarm.alternate;
 // Read the previous development layout only if present; no deletion.
 try{const value=JSON.parse(localStorage.getItem(key+'otherFarm'));if(value&&H.validate(value.game))return value}catch{}
 return null;
}
function switchFarm(){
 const alternate=otherFarm();
 if(g.layout==='golden'&&!alternate)return;
 const nextGame=alternate?H.validate(alternate.game):H.createGolden();
 if(!nextGame)return;
 const q=alternate?.position;
 const nextPosition=q&&q.seed===nextGame.seed&&['x','z','yaw','pitch'].every(k=>Number.isFinite(q[k]))&&Math.abs(q.x)<=53&&Math.abs(q.z)<=53&&!H.sceneryBlocked(q.x,q.z)?{x:q.x,z:q.z,y:H.height(nextGame,H.at(q.x,q.z)),yaw:q.yaw,pitch:H.clamp(q.pitch,-1.05,1.05),vy:0}:startPosition(nextGame);
 const record={active:farmSnapshot(nextGame,nextPosition),alternate:farmSnapshot(g,p)};
 // Freeze both save states into one record before changing any live fields.
 try{const encoded=JSON.stringify(record);localStorage.setItem(dualKey,encoded);if(localStorage.getItem(dualKey)!==encoded)throw Error('dual save not written');}
 catch{toast(L('Не удалось сохранить второй слот. Текущая ферма не изменена.','Could not save both slots. Your current farm is unchanged.'));return}
 dualFarm=record;release();g=nextGame;p=nextPosition;if(view.legacyRenderer){view.lastPileMass=undefined;view.lastPileBuild=-Infinity;view.lastHelperCounts=null;}view.lastTool=-1;
 carry=0;wasPhase=g.phase;wasWin=g.won;target=aimTarget();lastPose='';save();closeModal();setIcon();update();
 toast(g.layout==='golden'?L('Новый высокий стог · сохранение предыдущей фермы осталось','New tall heap · previous farm saved'):L('Предыдущая ферма загружена','Previous farm restored'));
}
function toast(str){$('toast').textContent=str;$('toast').classList.add('visible');lastToast=ts()}
function soundContext(){if(!sound)return null;try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}catch{return null}}
function beep(freq=260,vol=.025,dur=.07,type='triangle'){if(!sound)return;try{if(!soundContext())return;let o=ctx.createOscillator(),a=ctx.createGain();o.type=type;o.frequency.value=freq;a.gain.setValueAtTime(vol,ctx.currentTime);a.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+dur);o.connect(a);a.connect(ctx.destination);o.start();o.stop(ctx.currentTime+dur)}catch{}}
const artNames=[['Медный жетон','Copper token','+15% к ручному сбору','+15% manual harvest'],['Старые часы','Old clock','+25% помощникам','+25% helpers'],['Латунный ключ','Brass key','+10% к доходу','+10% income'],['Фермерская медаль','Farmer medal','Коллекционная находка','Collectible']];
function label(id,ru,en){let el=$(id),s=L(ru,en);if(el.textContent!==s)el.textContent=s}
function setText(id,s){let a=$(id);s=String(s);if(a.textContent!==s)a.textContent=s}
function buttonLabel(id,s){$(id).setAttribute('title',s);$(id).setAttribute('aria-label',s)}
function update(){
 let phase=g.phase,percent=(1-g.remaining/H.TOTAL)*100,rate=H.rate(g),aimed=target>=0;
 setText('remain',fmt(g.remaining));setText('money',fmt(g.cash));
 setText('income',phase?L('Поиск иглы','Needle search'):('+'+fmt(H.helperRate(g))+L(' / сек',' / sec')));
 $('progress').style.width=percent+'%';$('progress').parentNode.setAttribute('aria-valuenow',percent.toFixed(2));setText('cleared',percent.toFixed(percent<10?2:1)+'%');
 label('lRemaining','СЕНО · ОСТАЛОСЬ','STRAW · REMAINING');label('lCash','МОНЕТЫ','COINS');label('hayUnit','соломинок','strands');label('lEquip','В РУКАХ','EQUIPPED');
 setText('selected',H.tools[g.selected][lang==='ru'?0:1]+(g.selected!==0&&g.selected!==6?' · '+g.owned[g.selected]:''));
 setText('speed',fmt(rate)+L(' / сек',' / sec'));
 let objective=g.won?L('Игла найдена! Ферма спасена.','Needle recovered! Farm saved.'):phase?L('Последние 10% · следуй за сигналом','Final 10% · follow the detector'):H.breeze(g)?L('Попутный ветер · ×1,5 скорость','Tailwind · ×1.5 harvest speed'):L('Разбери кучу · найди иглу','Clear the heap · find the needle');
 const upcoming=nextEquipment();
 if(upcoming&&!g.won&&!g.phase&&!H.breeze(g)){
  if(g.cash>=upcoming.cost)objective=L('Можно купить · ','Ready to buy · ')+H.tools[upcoming.i][lang==='ru'?0:1];
  else objective=L('Цель: ','Goal: ')+H.tools[upcoming.i][lang==='ru'?0:1]+' · '+fmt(upcoming.cost-g.cash)+L(' монет',' coins');
 }
 setText('objectiveText',objective);document.querySelector('.hud').classList.toggle('breeze',H.breeze(g));document.querySelector('.hud').classList.toggle('final',!!phase);
 $('signal').hidden=!phase||g.won;if(phase&&!g.won){let s=H.signal(g,p);$('signal').innerHTML=L('СИГНАЛ ','SIGNAL ')+s+'%<span class="signalTrack"><i style="width:'+s+'%"></i></span>'}
 const active=!!view.toolActive;
 setText('target',g.won?L('Игла найдена!','Needle found!'):aimed?(active?L('СОБИРАЕТСЯ  ·  ','HARVESTING  ·  '):L('СЕНО  ·  ','STRAW  ·  '))+fmt(g.pile[target]):active?L('Сено вне досягаемости','Straw out of reach'):L('Наведи прицел на солому','Aim at the straw'));
 $('target').classList.toggle('targetReady',aimed);$('target').classList.toggle('targetEmpty',active&&!aimed);

 $('reticle').classList.toggle('aim',aimed);$('collect').classList.toggle('aimReady',aimed);updateActionState();
 label('shopLabel','Мастерская','Workshop');label('jumpLabel','Прыжок','Jump');label('moveLabel','Движение','Move');
 let affordable=!phase&&(H.tools.some((t,k)=>k>0&&k<6&&g.owned[k]<4&&g.cash>=H.cost(g,k))||H.helpers.some((t,k)=>g.helpers[k]<8&&g.cash>=H.helperCost(g,k)));$('shopBadge').hidden=!affordable;setText('shopHint',affordable?L('Есть покупка!','Upgrade ready!'):L('Прокачка · Tab','Upgrades · Tab'));
 $('lang').textContent=lang==='ru'?'EN':'RU';buttonLabel('lang',lang==='ru'?'English':'Русский');$('sound').classList.toggle('on',sound);buttonLabel('sound',sound?L('Выключить звук','Mute sound'):L('Включить звук','Enable sound'));buttonLabel('guide',L('Как играть','How to play'));buttonLabel('resetView',L('Подогнать экран и камеру','Fit screen & camera'));buttonLabel('jump',L('Прыжок · Space','Jump · Space'));buttonLabel('collect',L('Удерживай для сбора сена','Hold to harvest straw'));buttonLabel('shop',L('Мастерская','Workshop'));
 label('hint','WASD — движение · мышь — взгляд · пробел — прыжок · удерживай ЛКМ или E · Tab — мастерская','WASD — move · mouse — look · Space — jump · hold LMB or E · Tab — workshop');
}
function showGain(n){gainAmount+=n||0;if(!gainAmount)return;let now=performance.now();if(now-lastGain<360)return;lastGain=now;setText('gain','+'+fmt(gainAmount));gainAmount=0;let el=$('gain');el.classList.remove('visible');void el.offsetWidth;el.classList.add('visible')}
function vacuumSprite(){return "<svg viewBox=\"0 0 470 310\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\">\n  <defs>\n    <linearGradient id=\"vacMetal\" x1=\"0\" y1=\"0\" x2=\".1\" y2=\"1\"><stop stop-color=\"#f7e8c4\"/><stop offset=\".16\" stop-color=\"#c4c5ae\"/><stop offset=\".35\" stop-color=\"#8d9890\"/><stop offset=\".52\" stop-color=\"#5f6b67\"/><stop offset=\".76\" stop-color=\"#b0b2a0\"/><stop offset=\"1\" stop-color=\"#3a4540\"/></linearGradient>\n    <linearGradient id=\"vacSteelDark\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#a6b3a8\"/><stop offset=\".34\" stop-color=\"#596964\"/><stop offset=\".72\" stop-color=\"#293b38\"/><stop offset=\"1\" stop-color=\"#849087\"/></linearGradient>\n    <radialGradient id=\"vacMouth\" cx=\".58\" cy=\".39\" r=\".73\"><stop stop-color=\"#15231e\"/><stop offset=\".62\" stop-color=\"#26332d\"/><stop offset=\".83\" stop-color=\"#6b7769\"/><stop offset=\"1\" stop-color=\"#aab19f\"/></radialGradient>\n    <linearGradient id=\"vacBrass\" x1=\"0\" y1=\"0\" x2=\".25\" y2=\"1\"><stop stop-color=\"#f5d994\"/><stop offset=\".19\" stop-color=\"#cfaa62\"/><stop offset=\".41\" stop-color=\"#967043\"/><stop offset=\".62\" stop-color=\"#644825\"/><stop offset=\".84\" stop-color=\"#c59c59\"/><stop offset=\"1\" stop-color=\"#8e632e\"/></linearGradient>\n    <radialGradient id=\"vacBronze\" cx=\".32\" cy=\".24\" r=\".9\"><stop stop-color=\"#f6d68f\"/><stop offset=\".27\" stop-color=\"#d9ac64\"/><stop offset=\".6\" stop-color=\"#ad7837\"/><stop offset=\".86\" stop-color=\"#734d29\"/><stop offset=\"1\" stop-color=\"#b99351\"/></radialGradient>\n    <linearGradient id=\"vacOlive\" x1=\"0\" y1=\"0\" x2=\".15\" y2=\"1\"><stop stop-color=\"#adc19a\"/><stop offset=\".19\" stop-color=\"#648c6b\"/><stop offset=\".42\" stop-color=\"#3a705a\"/><stop offset=\".8\" stop-color=\"#315746\"/><stop offset=\"1\" stop-color=\"#1d3b30\"/></linearGradient>\n    <radialGradient id=\"vacOliveSide\" cx=\".26\" cy=\".16\" r=\".95\"><stop stop-color=\"#a3b890\"/><stop offset=\".33\" stop-color=\"#648c68\"/><stop offset=\".76\" stop-color=\"#3c6951\"/><stop offset=\"1\" stop-color=\"#28533e\"/></radialGradient>\n    <linearGradient id=\"vacTube\" x1=\"0\" y1=\"0\" x2=\".1\" y2=\"1\"><stop stop-color=\"#a3a28a\"/><stop offset=\".24\" stop-color=\"#55645a\"/><stop offset=\".54\" stop-color=\"#1d312a\"/><stop offset=\".8\" stop-color=\"#909580\"/><stop offset=\"1\" stop-color=\"#263932\"/></linearGradient>\n    <linearGradient id=\"vacGrip\" x1=\"0\" y1=\"0\" x2=\".1\" y2=\"1\"><stop stop-color=\"#cf9f6c\"/><stop offset=\".2\" stop-color=\"#a77344\"/><stop offset=\".64\" stop-color=\"#70472b\"/><stop offset=\"1\" stop-color=\"#3f2d1f\"/></linearGradient>\n    <linearGradient id=\"vacGlove\" x1=\"0\" y1=\".1\" x2=\".75\" y2=\"1\"><stop stop-color=\"#d1b78a\"/><stop offset=\".2\" stop-color=\"#a68b5f\"/><stop offset=\".47\" stop-color=\"#8e714a\"/><stop offset=\".75\" stop-color=\"#6a5235\"/><stop offset=\"1\" stop-color=\"#9b7950\"/></linearGradient>\n    <linearGradient id=\"vacFinger\" x1=\"0\" y1=\"0\" x2=\".15\" y2=\"1\"><stop stop-color=\"#c4a678\"/><stop offset=\".52\" stop-color=\"#9d7b4e\"/><stop offset=\"1\" stop-color=\"#5a432c\"/></linearGradient>\n    <linearGradient id=\"vacSkin\" x1=\"0\" y1=\"0\" x2=\".65\" y2=\"1\"><stop stop-color=\"#e0b38d\"/><stop offset=\".5\" stop-color=\"#bf8d69\"/><stop offset=\"1\" stop-color=\"#886345\"/></linearGradient>\n    <radialGradient id=\"vacLamp\" cx=\".45\" cy=\".35\" r=\".72\"><stop stop-color=\"#ffffcf\"/><stop offset=\".5\" stop-color=\"#ffe3a2\"/><stop offset=\".8\" stop-color=\"#f7bd55\"/><stop offset=\"1\" stop-color=\"#c77627\"/></radialGradient>\n    <linearGradient id=\"vacGlass\" x1=\"0\" y1=\"0\" x2=\".6\" y2=\"1\"><stop stop-color=\"#fff3c4\"/><stop offset=\".68\" stop-color=\"#c8bf95\"/><stop offset=\"1\" stop-color=\"#7e886e\"/></linearGradient>\n  </defs>\n  <!-- Forearm and stitched working sleeve, behind the grip. -->\n  <path d=\"M385 248Q413 256 448 279L470 294V310H410L364 278Z\" fill=\"url(#vacSkin)\" stroke=\"#604730\" stroke-width=\"2\"/>\n  <path d=\"M385 257q30 9 55 28m-31-14 32 29M431 283l38 17\" stroke=\"#b2815c\" stroke-width=\"1.1\" fill=\"none\" opacity=\".6\"/>\n  <path d=\"M354 236q12-10 34 0l25 14-21 42-40-18-6-23Z\" fill=\"url(#vacGlove)\" stroke=\"#55432d\" stroke-width=\"2.7\"/>\n  <path d=\"m367 240 36 19-13 25-36-18\" fill=\"none\" stroke=\"#d2b883\" stroke-width=\"1.4\"/>\n  <path d=\"m369 245 27 15-9 19-27-16\" fill=\"none\" stroke=\"#6c5335\" stroke-width=\"2\" stroke-dasharray=\"2 3\"/>\n  <!-- The barrel runs from upper-left nozzle to the player's right grip. -->\n  <g transform=\"translate(63 71) rotate(27)\">\n    <!-- Flexible power hose and lower motor bracket -->\n    <path d=\"M148 40q20 31 54 33l23 1q24 2 34 22\" fill=\"none\" stroke=\"#22342a\" stroke-width=\"22\" stroke-linecap=\"round\"/>\n    <path d=\"M148 40q20 31 54 33l23 1q24 2 34 22\" fill=\"none\" stroke=\"url(#vacTube)\" stroke-width=\"15\" stroke-linecap=\"round\" stroke-dasharray=\"3.7 4.2\"/>\n    <path d=\"M202 44 235 36l25 19-4 25-19 12-23-11-16-23Z\" fill=\"url(#vacSteelDark)\" stroke=\"#253c32\" stroke-width=\"2\"/>\n\n    <!-- Engine cylinder: tapered olive housing, bronze rear flange, silver rear cap. -->\n    <path d=\"M108-39Q118-54 139-56L208-52Q232-50 243-38L243 39Q231 51 204 55L139 57Q118 54 108 39Z\" fill=\"url(#vacOlive)\" stroke=\"#263e32\" stroke-width=\"3\" stroke-linejoin=\"round\"/>\n    <path d=\"M117-38q18-13 31-11l59 2q21 1 32 11l-13 4q-6-8-22-9l-54-3q-21-1-32 10Z\" fill=\"#c2c9a2\" opacity=\".48\"/>\n    <path d=\"M130-48q-16 4-19 19M139 53q-15-2-25-13M224-46q13 7 16 20\" fill=\"none\" stroke=\"#e1d6ac\" stroke-width=\"1.4\" opacity=\".73\"/>\n    <path d=\"M134-28q28-11 58-7l32 4 6 41-17 21-52 10q-21-1-29-15Z\" fill=\"url(#vacOliveSide)\" stroke=\"#2d5944\" stroke-width=\"1.5\"/>\n    <path d=\"M134-23q21-9 40-10m13 0 26 3m2 54-14 6m-24 5-14 2\" stroke=\"#b7ce9e\" stroke-width=\"1.4\" fill=\"none\" opacity=\".55\"/>\n    <path d=\"M138-24q9-5 14-5m-11 7 7-2m58-14 8 1m-62 83 15-3m-6 7 9-2\" stroke=\"#e1dcb5\" stroke-width=\".8\" fill=\"none\" opacity=\".7\"/>\n    <!-- Rear bronze end cap with thick axial brass ring -->\n    <path d=\"M220-47q18-4 35 7l11 11v56l-8 15q-20 13-38 5Q232 22 232 0q0-24-12-47Z\" fill=\"url(#vacBrass)\" stroke=\"#4e402c\" stroke-width=\"2.5\"/>\n    <ellipse cx=\"250\" cy=\"0\" rx=\"23\" ry=\"43\" fill=\"url(#vacBronze)\" stroke=\"#5a452d\" stroke-width=\"2.6\"/>\n    <ellipse cx=\"255\" cy=\"0\" rx=\"17\" ry=\"32\" fill=\"url(#vacSteelDark)\" stroke=\"#263b33\" stroke-width=\"2.3\"/>\n    <ellipse cx=\"258\" cy=\"0\" rx=\"10\" ry=\"23\" fill=\"#243a30\" stroke=\"#9aab98\" stroke-width=\"2\"/>\n    <ellipse cx=\"259\" cy=\"0\" rx=\"5\" ry=\"15\" fill=\"#142d24\" stroke=\"#526d5f\" stroke-width=\"1.4\"/>\n    <g fill=\"#7d5d35\" stroke=\"#5a442b\" stroke-width=\"1\">\n      <circle cx=\"241\" cy=\"-32\" r=\"3.7\"/><circle cx=\"241\" cy=\"31\" r=\"3.7\"/><circle cx=\"231\" cy=\"0\" r=\"3.5\"/>\n    </g>\n    <path d=\"m239-33 4 2m-4 61 4 2m-13-2 3-3M222-42l4 5m-5 72 5-4\" stroke=\"#e3c88e\" stroke-width=\"1.1\" fill=\"none\"/>\n    <!-- Bolt plate mounted on rear top, with pressure gauge -->\n    <path d=\"m210-40 18-15 34 12 17 16-12 19-26-9-11-10-15 1Z\" fill=\"url(#vacMetal)\" stroke=\"#35483f\" stroke-width=\"2.3\"/>\n    <path d=\"m216-40 13-10 30 11 13 12-8 12-22-7\" stroke=\"#e6ddbc\" stroke-width=\"1.5\" fill=\"none\"/>\n    <ellipse cx=\"249\" cy=\"-38\" rx=\"12\" ry=\"8\" fill=\"url(#vacBrass)\" stroke=\"#4f4932\" stroke-width=\"1.6\"/>\n    <ellipse cx=\"249\" cy=\"-38\" rx=\"9\" ry=\"6\" fill=\"url(#vacGlass)\" stroke=\"#716e54\" stroke-width=\"1\"/>\n    <path d=\"m244-39 10 4m-4-3 4-4\" fill=\"none\" stroke=\"#81613a\" stroke-width=\".95\" stroke-linecap=\"round\"/>\n    <!-- Circular visible turbine side plate and amber working ring -->\n    <path d=\"M140-7q22-13 43-6l19 12 9 25-10 24-20 11-30-4-17-20Z\" fill=\"url(#vacSteelDark)\" stroke=\"#273e35\" stroke-width=\"2.4\"/>\n    <ellipse cx=\"160\" cy=\"23\" rx=\"32\" ry=\"36\" fill=\"url(#vacBronze)\" stroke=\"#594829\" stroke-width=\"2.3\"/>\n    <ellipse cx=\"156\" cy=\"22\" rx=\"27\" ry=\"30\" fill=\"#8e6638\" stroke=\"#e6c684\" stroke-width=\"1.2\"/>\n    <ellipse cx=\"154\" cy=\"22\" rx=\"23\" ry=\"26\" fill=\"url(#vacLamp)\" stroke=\"#c87d32\" stroke-width=\"1.8\" class=\"vacGlow\"/>\n    <ellipse cx=\"154\" cy=\"22\" rx=\"18\" ry=\"21\" fill=\"url(#vacSteelDark)\" stroke=\"#fbe0a3\" stroke-width=\"1.45\"/>\n    <ellipse cx=\"153\" cy=\"22\" rx=\"12\" ry=\"15\" fill=\"#525f54\" stroke=\"#1f352d\" stroke-width=\"2\"/>\n    <ellipse cx=\"153\" cy=\"22\" rx=\"7.5\" ry=\"10\" fill=\"#292f29\" stroke=\"#a9ae94\" stroke-width=\"1.1\"/>\n    <path d=\"M145 7q-7 6-7 13m37-14q8 8 8 17m-12 25q-14 9-25 3\" fill=\"none\" stroke=\"#f8e0ac\" stroke-width=\"1.7\" stroke-linecap=\"round\"/>\n    <g fill=\"#947149\" stroke=\"#664e31\" stroke-width=\"1\">\n     <circle cx=\"161\" cy=\"-9\" r=\"3.5\"/><circle cx=\"182\" cy=\"8\" r=\"3.1\"/><circle cx=\"185\" cy=\"36\" r=\"3.4\"/><circle cx=\"163\" cy=\"54\" r=\"3.4\"/><circle cx=\"136\" cy=\"43\" r=\"3.2\"/>\n    </g>\n    <path d=\"m159-10 4 2m17 15 3 2m0 26 4 2m-25 15 3 2m-30-12 2 2\" fill=\"none\" stroke=\"#e8d199\" stroke-width=\"1.0\" stroke-linecap=\"round\"/>\n    <!-- Ribbed intake neck and two axial bronze collars -->\n    <path d=\"M47-27Q57-33 75-31L116-34Q126-32 130-23V23Q123 32 116 34L75 31Q57 32 47 27Z\" fill=\"url(#vacTube)\" stroke=\"#33483b\" stroke-width=\"2.4\"/>\n    <g fill=\"none\" stroke-linecap=\"round\">\n      <path d=\"M70-30q7 30 0 60M77-30q8 30 0 60M85-31q8 31 0 62M93-31q8 31 0 62M101-32q8 32 0 64M109-33q8 33 0 66\" stroke=\"#273a31\" stroke-width=\"5.5\"/>\n      <path d=\"M69-29q6 28 0 57M76-29q7 29 0 58M84-30q7 29 0 59M92-30q7 29 0 59M100-31q7 30 0 61M108-32q7 31 0 62\" stroke=\"#a6ab94\" stroke-width=\"2\" opacity=\".85\"/>\n    </g>\n    <path d=\"M57-33q11-4 17 0 8 30 0 64-9 7-17 0 6-33 0-64Z\" fill=\"url(#vacBrass)\" stroke=\"#6d512f\" stroke-width=\"1.8\"/>\n    <path d=\"M112-38q13-6 21-1 12 37 0 77-10 8-21 1 7-37 0-77Z\" fill=\"url(#vacBrass)\" stroke=\"#61482d\" stroke-width=\"2.1\"/>\n    <path d=\"M62-29q6 28 0 56m54-62q9 36 0 66\" stroke=\"#f0d7a3\" stroke-width=\"1.6\" fill=\"none\" opacity=\".87\"/>\n    <!-- Flared metal nozzle with worn silver-and-bronze lip -->\n    <path d=\"M0-53Q16-52 29-44L57-28Q62-2 57 28L29 44Q16 52 0 53Q17 0 0-53Z\" fill=\"url(#vacMetal)\" stroke=\"#4e5b50\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/>\n    <path d=\"M10-46Q33-38 51-26M11 45Q35 36 51 24\" fill=\"none\" stroke=\"#eddfb3\" stroke-width=\"2\" opacity=\".83\"/>\n    <path d=\"M15-37 45-20m-23 48 25-14m-4-48 7 3\" stroke=\"#6a7166\" stroke-width=\"1.4\" fill=\"none\" opacity=\".6\"/>\n    <ellipse cx=\"0\" cy=\"0\" rx=\"24\" ry=\"55\" fill=\"url(#vacBrass)\" stroke=\"#544735\" stroke-width=\"2.8\"/>\n    <ellipse cx=\"-1.2\" cy=\"0\" rx=\"20.8\" ry=\"51\" fill=\"url(#vacMetal)\" stroke=\"#f0ddad\" stroke-width=\"1.4\"/>\n    <ellipse cx=\"-3\" cy=\"0\" rx=\"17.4\" ry=\"44\" fill=\"url(#vacMouth)\" stroke=\"#334138\" stroke-width=\"2.3\"/>\n    <path d=\"M-7-38Q-17-13-14 9Q-14 27-7 38M3-34Q11-18 10 3Q9 23 3 33\" fill=\"none\" stroke=\"#7e8b7a\" stroke-width=\"1.4\" opacity=\".6\"/>\n    <path d=\"M-8-49Q-21-35-21-10m9 55q14 5 19-10\" fill=\"none\" stroke=\"#fff0bd\" stroke-width=\"2.1\" stroke-linecap=\"round\"/>\n    <circle cx=\"5\" cy=\"-47\" r=\"3.1\" fill=\"#7c7560\" stroke=\"#4a5045\" stroke-width=\".9\"/><circle cx=\"10\" cy=\"44\" r=\"3.1\" fill=\"#a59b7c\" stroke=\"#505044\" stroke-width=\".9\"/>\n    <path d=\"m3.5-48 3 2m1 89 3.7 2\" stroke=\"#dfd9b3\" stroke-width=\".95\" fill=\"none\"/>\n    <!-- Raised steel carry handle with worn leather grip, in front of housing. -->\n    <path d=\"M142-46 137-72q-2-13 9-15l43 1q10 0 13 14l6 25\" fill=\"none\" stroke=\"#35483d\" stroke-width=\"13\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <path d=\"M142-46 137-72q-2-13 9-15l43 1q10 0 13 14l6 25\" fill=\"none\" stroke=\"url(#vacMetal)\" stroke-width=\"8.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <path d=\"m144-86 45 1q8 1 9 8l-2 5-50-1q-7-1-7-6 0-6 5-7Z\" fill=\"url(#vacGrip)\" stroke=\"#533d2a\" stroke-width=\"2\"/>\n    <path d=\"m148-83 40 1m-24-2v9m15-8v8\" stroke=\"#e5bb83\" stroke-width=\"1.2\" fill=\"none\" opacity=\".72\"/>\n    <path d=\"m134-50 14-5 5 9-7 9-14-4Z\" fill=\"url(#vacBrass)\" stroke=\"#5d4c30\" stroke-width=\"1.7\"/>\n    <path d=\"m201-50 14 3 4 9-13 5-7-8Z\" fill=\"url(#vacBrass)\" stroke=\"#5d4c30\" stroke-width=\"1.6\"/>\n    <!-- Inspection window, shell rivets and small weathering marks -->\n    <ellipse cx=\"174\" cy=\"-42\" rx=\"18\" ry=\"8.5\" fill=\"url(#vacBrass)\" stroke=\"#435a43\" stroke-width=\"1.6\"/>\n    <ellipse cx=\"173\" cy=\"-43\" rx=\"13\" ry=\"5.5\" fill=\"#ffe2a1\" stroke=\"#af8644\" stroke-width=\"1\"/>\n    <path d=\"m163-44 10 1m2 0 7 2\" stroke=\"#fff4c8\" stroke-width=\"1.2\"/>\n    <g fill=\"#b7b2a0\" stroke=\"#465d4e\" stroke-width=\"1.2\"><circle cx=\"131\" cy=\"-18\" r=\"4\"/><circle cx=\"126\" cy=\"1\" r=\"3.2\"/><circle cx=\"201\" cy=\"-24\" r=\"4.1\"/><circle cx=\"213\" cy=\"17\" r=\"4\"/><circle cx=\"205\" cy=\"40\" r=\"3.6\"/></g>\n    <path d=\"m129-19 4 2m-9 0 3 2m72-26 4 2m8 40 4 2m-13 21 3 2\" stroke=\"#4e6252\" stroke-width=\"1.1\" fill=\"none\"/>\n    <path d=\"M184-25q2-5 7-3m-7 2-5-3m20 26 5 1m-4 4 4 2m-2 41 5-2m-77-32-5 4\" stroke=\"#bad0a3\" stroke-width=\"1.05\" fill=\"none\" opacity=\".75\"/>\n  </g>\n  <!-- Rear pistol grip descends behind the closed fingers. -->\n  <path d=\"M286 173q17-8 28 3l20 35 10 45-7 15-15 2-16-19-9-34-20-29Z\" fill=\"url(#vacSteelDark)\" stroke=\"#2b3b31\" stroke-width=\"2.7\"/>\n  <path d=\"m294 201 17 12 8 33-8 5-10-35m14 28 13 15\" fill=\"#293f35\" stroke=\"#879081\" stroke-width=\"1.2\"/>\n  <path d=\"m303 235 12-4m-10 10 12-4m-10 11 12-5\" stroke=\"#b8b5a0\" stroke-width=\"1.2\" opacity=\".5\" fill=\"none\"/>\n  <!-- Right hand wraps around the rear pistol grip; shaped fingers and seams. -->\n  <path d=\"M308 173Q319 174 329 181L348 194Q358 201 368 212L388 238q-3 18-15 27l-28-9Q326 248 314 231L301 219q-8-9-4-18 3-4 9-4l-5-6q-7-9 7-18Z\" fill=\"url(#vacGlove)\" stroke=\"#4d432d\" stroke-width=\"2.6\"/>\n  <path d=\"M303 190q8-11 20-7l17 10 14 17-13 4-18-12-12 1Z\" fill=\"url(#vacFinger)\" stroke=\"#5e5036\" stroke-width=\"1.8\"/>\n  <path d=\"M301 207q9-6 18 0l16 9q5 4 2 10-3 4-10 2l-19-7q-9-4-7-14Z\" fill=\"url(#vacFinger)\" stroke=\"#58462d\" stroke-width=\"1.7\"/>\n  <path d=\"M309 225q6-4 13-1l15 6q5 4 1 10-3 3-9 1l-12-5q-7-4-8-11Z\" fill=\"url(#vacFinger)\" stroke=\"#55442d\" stroke-width=\"1.5\"/>\n  <path d=\"M323 241q6-3 12 0l13 6q4 4 0 8-4 3-11-1l-12-5q-5-3-2-8Z\" fill=\"url(#vacFinger)\" stroke=\"#54442e\" stroke-width=\"1.5\"/>\n  <path d=\"M351 208q16 10 27 27l8 12-9 15-22-7-14-15 3-10Z\" fill=\"url(#vacGlove)\" stroke=\"#614d33\" stroke-width=\"1.5\"/>\n  <path d=\"M344 199q5 1 11 7l14 20m-12-12 9 10m-14 6q8 0 17 6l8 10m-15 6 11 4\" fill=\"none\" stroke=\"#6a5337\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>\n  <path d=\"M309 185q10-3 18 4m-23 20q8-3 17 3m-7 16 16 6m-3 10 11 5\" fill=\"none\" stroke=\"#dfc595\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>\n  <path d=\"M343 201q18 15 33 31l9 13-9 15-7-7 9-10-32-33Z\" fill=\"none\" stroke=\"#c9b185\" stroke-width=\"1.6\" stroke-dasharray=\"2 2.7\" opacity=\".95\"/>\n  <path d=\"M356 239q-5 7-4 13m10-9q-4 5-3 10\" fill=\"none\" stroke=\"#5b4932\" stroke-width=\"1.4\"/>\n  <path d=\"M381 244q10 0 18 7l-14 29-17-8Z\" fill=\"url(#vacGlove)\" stroke=\"#5c4930\" stroke-width=\"2\"/>\n  <path d=\"m385 253 10 7-9 15-12-5\" fill=\"none\" stroke=\"#c9ab7c\" stroke-width=\"1.5\"/>\n</svg>"}
function icon(k){
 if(k===3)return vacuumSprite();
 const defs='<defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f4cb86"/><stop offset=".32" stop-color="#bb8246"/><stop offset=".7" stop-color="#7c4d29"/><stop offset="1" stop-color="#c79456"/></linearGradient><linearGradient id="steel" x1="0" x2="1" y1="0" y2=".85"><stop stop-color="#e3eee5"/><stop offset=".28" stop-color="#8fa9a4"/><stop offset=".52" stop-color="#4c6b65"/><stop offset=".66" stop-color="#aac1b8"/><stop offset="1" stop-color="#263d3a"/></linearGradient><linearGradient id="black" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="#6b8a7f"/><stop offset=".22" stop-color="#354e47"/><stop offset=".75" stop-color="#1b2e28"/><stop offset="1" stop-color="#0f201a"/></linearGradient><linearGradient id="green" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#b5cc94"/><stop offset=".25" stop-color="#759f67"/><stop offset=".63" stop-color="#3f704d"/><stop offset="1" stop-color="#244832"/></linearGradient><linearGradient id="gold" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#ffe9a7"/><stop offset=".27" stop-color="#e8b54e"/><stop offset=".7" stop-color="#ad6f27"/><stop offset="1" stop-color="#dfac55"/></linearGradient><linearGradient id="glove" x1="0" x2=".85" y1="0" y2="1"><stop stop-color="#f1d49e"/><stop offset=".38" stop-color="#c29c6a"/><stop offset=".85" stop-color="#967048"/><stop offset="1" stop-color="#6f5034"/></linearGradient><linearGradient id="cloth" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#8caa75"/><stop offset=".36" stop-color="#507952"/><stop offset=".8" stop-color="#30543e"/><stop offset="1" stop-color="#254330"/></linearGradient><radialGradient id="dial"><stop stop-color="#e4ebcf"/><stop offset=".78" stop-color="#c3d2a4"/><stop offset="1" stop-color="#849c7c"/></radialGradient></defs>';
 let arm='<path d="M150 307 194 248 235 249 306 306Z" fill="#263b2d" stroke="#23362a" stroke-width="3"/><path d="M165 308 195 257 238 251 308 305Z" fill="url(#cloth)" stroke="#294734" stroke-width="2"/><path d="M184 282q18-13 35-17l46 26M202 266l19 33M240 270l21 20" fill="none" stroke="#b7c897" stroke-width="1.3" opacity=".45"/>';
 let grip='<path d="M181 250c-10-12-16-23-21-41-2-8 2-15 8-15 4 0 8 5 12 11l-1-9c-1-10 5-15 11-13 5 2 7 7 9 13 0-10 7-15 12-11 4 3 6 8 6 16 4-8 12-7 15-1 3 5 2 13 0 21l-4 18c-4 11 0 15 7 24l-40 8Z" fill="url(#glove)" stroke="#664b32" stroke-width="2.1"/><path d="M180 205q9 14 9 26m10-35 5 19m13-15 2 16m-42 27q14 8 31 5l17-8" fill="none" stroke="#7e5738" stroke-width="1.6" stroke-linecap="round"/><path d="M170 204c0-5 2-7 5-6l5 8m9-16c2-3 5-2 7 1m13-1q3-3 5 1m12 10q4-4 6 1" stroke="#f3dfb2" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M190 257q21 1 37-9l8 11-40 12Z" fill="#755b3f" stroke="#523c2b" stroke-width="1.1"/><path d="M192 260 229 252l4 5-37 10" stroke="#d4b37f" fill="none" stroke-dasharray="2 2"/>';
 let openHand='<path d="M184 260q-16-19-28-37l-29-35c-8-12-5-20 3-21 7-1 18 10 24 17l-3-54q0-13 10-13t12 13l4 36 3-61q1-15 12-14 10 1 10 14l-2 61 13-47q4-12 13-9 10 3 6 16l-8 46 19-21q10-11 18-3 8 8-2 21l-20 31q-4 8-5 19l-5 22-35 16Z" fill="url(#glove)" stroke="#76573b" stroke-width="2.7" stroke-linejoin="round"/><path d="M162 134l8 38m22-66-2 62m29-44-10 54m36-15-18 22m-73 10q19 9 26 26m19-38q-13 18-10 31m-20 23q25 9 52-8" fill="none" stroke="#8e6846" stroke-width="1.7" stroke-linecap="round"/><path d="M164 127q4-7 8 1m19-20q3-8 8 0m20 17q5-7 10-1m20 39q6-7 9-2" stroke="#f6dda5" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M180 249q23 3 46-11l13 17-43 16Z" fill="#785a3f" stroke="#4d3e2b" stroke-width="2"/><path d="M184 253 228 242" stroke="#d9be8b" stroke-dasharray="3 2" fill="none"/>';
 let tool='';
 if(k===0)return '<svg viewBox="0 0 300 300" aria-hidden="true">'+defs+arm+openHand+'</svg>';
 if(k===1){
   tool='<path d="M224 273 67 91" stroke="#583f26" stroke-width="18" stroke-linecap="round"/><path d="M224 269 67 88" stroke="url(#wood)" stroke-width="13" stroke-linecap="round"/><path d="M221 266 72 91M224 260 75 87" stroke="#ebc184" stroke-width=".9" fill="none" opacity=".65"/><path d="M82 103 61 80 70 71l23 22Z" fill="url(#steel)" stroke="#374b43" stroke-width="1.7"/><path d="M69 79 40 57Q34 53 34 47L40 43l47 39-6 9Z" fill="url(#steel)" stroke="#344b45" stroke-width="1.7"/><path d="M38 56 17 35 10 20q6 1 13 9l23 21M48 64 29 38 26 22q7 6 11 15l19 23M59 72 45 43 45 29q6 5 10 15l11 25" fill="none" stroke="#3e5a53" stroke-width="7" stroke-linecap="round"/><path d="M35 55 14 32 10 20m35 40L30 36 26 22m30 46L47 40l-2-11" fill="none" stroke="url(#steel)" stroke-width="4.4" stroke-linecap="round"/><circle cx="72" cy="83" r="3.2" fill="#d2dfc7" stroke="#394e44"/>';
 }else if(k===2){
   tool='<path d="M225 274 84 101" stroke="#3d4938" stroke-width="17" stroke-linecap="round"/><path d="M225 272 84 101" stroke="url(#steel)" stroke-width="11" stroke-linecap="round"/><path d="M217 252 200 232M211 244l-17-22" stroke="#20352d" stroke-width="14" stroke-linecap="round"/><path d="M74 105 68 83 80 75l19 20Z" fill="url(#green)" stroke="#294c39" stroke-width="2"/><path d="m80 78-30-24-22-2-17 11 5 9 25-7 34 22 28 6 18-10-2-12-18 5Z" fill="url(#steel)" stroke="#2e4a40" stroke-width="2"/><path d="M15 71 10 91l7 5 8-22m4-6-3 25 7 5 8-25m1-6 4 25 8 3 1-25m9 7 12 25 8 1-5-23m13 6 15 19 7-3-10-19" fill="url(#steel)" stroke="#456258" stroke-width="1.6" stroke-linejoin="round"/><path d="m46 56 9 17 16 8-2-17" fill="#b8d58d" stroke="#396347" stroke-width="1.5"/><circle cx="84" cy="87" r="4" fill="#efd38c" stroke="#62714e"/>';
 }else if(k===3){
   tool='<path d="M215 269q-24-36-2-54l-15-44q-6-17-24-25L96 98" fill="none" stroke="#192f25" stroke-width="25" stroke-linecap="round"/><path d="M212 265q-23-35-2-53l-16-41q-8-15-22-22L94 101" fill="none" stroke="#567569" stroke-width="15" stroke-linecap="round" stroke-dasharray="3 5"/><path d="M82 114 46 91 54 69 85 75q21 7 42 27l-12 33Z" fill="url(#steel)" stroke="#37584b" stroke-width="2"/><path d="M55 68 33 47 10 63l7 30 27 9 19-21Z" fill="url(#black)" stroke="#203a2c" stroke-width="3"/><path d="m33 53-16 12 8 23 18 6 14-14Z" fill="#1c3024" stroke="#9bb9a5" stroke-width="2"/><path d="M122 113q18-15 45 1l57 35 12 44-37 28-40-24-38-37Z" fill="url(#green)" stroke="#2d503b" stroke-width="3"/><path d="m133 118 33 1 46 28-24-8-36-3-16 14-9-9Z" fill="#a9c487"/><path d="M184 148 224 169 221 184l-35-17Z" fill="url(#gold)" stroke="#84632d" stroke-width="1.5"/><path d="m151 150 25 12-9 16-23-13" fill="#2b4c3c"/><path d="m151 157 15 9m-18-3 15 9" stroke="#93ad92" stroke-width="1.6"/><circle cx="196" cy="187" r="9" fill="url(#dial)" stroke="#344b36" stroke-width="2"/><path d="m196 187 5-5" stroke="#8d4f22" stroke-width="1.5"/><path d="m188 209 15 27 28-10-10-22" fill="url(#black)" stroke="#1f342a" stroke-width="3"/>';
 }else if(k===4||k===5){
   const big=k===5;
   tool='<g transform="'+(big?'translate(-7 0) scale(1.05)':'translate(0 9)')+'"><path d="M17 176 60 160 111 180 258 156 283 174 299 295H0Z" fill="url(#black)" stroke="#21372b" stroke-width="3"/><path d="m17 177 54-10 45 17 111-15 54 8 5 27-50 26-147-1L9 203Z" fill="url(#gold)" stroke="#7c602f" stroke-width="2"/><path d="m34 188 63 10 159-15 10 9-25 12-142 17-58-14Z" fill="#283e2d"/><path d="m48 194 54 11 145-15m-189 13 44 9 127-14" fill="none" stroke="#a1b99b" stroke-width="2.2"/><path d="M76 229 110 208l63 4 35 36-23 52H42Z" fill="url(#green)" stroke="#244533" stroke-width="3"/><path d="m105 227 57 2 20 20-20 18-68-7-8-17Z" fill="#172b20" stroke="#9ab68f" stroke-width="2"/><circle cx="112" cy="246" r="12" fill="url(#dial)" stroke="#4e7054" stroke-width="2"/><circle cx="151" cy="247" r="12" fill="url(#dial)" stroke="#4e7054" stroke-width="2"/><path d="m112 246 6-6m33 7-4-7" stroke="#a95f27" stroke-width="1.4"/><path d="M91 280 178 284m-76 5 59 3" stroke="#96ac83" stroke-width="1.6" fill="none"/><path d="M148 270q-22-39-4-50t57 4q19 23-13 47m-43-42 46 30m-7-35-29 35" fill="none" stroke="#10231a" stroke-width="11" stroke-linecap="round"/><path d="M148 270q-22-39-4-50t57 4q19 23-13 47" fill="none" stroke="#647c67" stroke-width="5"/><path d="M162 266l-1 35" stroke="#253e2e" stroke-width="16"/><path d="M8 215 8 300m272-88 12 88" stroke="#304f38" stroke-width="9"/>'+(big?'<path d="M6 173 16 61l12-14 8 126M284 172l-9-116-12-18-11 137" stroke="#244432" stroke-width="6" fill="none"/><path d="m26 63 240-22 8 15-247 18Z" fill="url(#green)" stroke="#294834" stroke-width="2"/><path d="m12 172 16-98 235-18 16 118" fill="#aebfa40b" stroke="#d0dbc02c" stroke-width="2"/><path d="M32 92 118 83m-91 23 61-8m177-25-48 6" stroke="#f2eed945" stroke-width="2"/><path d="M11 179 35 163l27 8-8 19 18 11-48 9-17-9Z" fill="url(#gold)" stroke="#815928" stroke-width="2"/><path d="M244 190 260 168l27-2 9 35-22 4Z" fill="url(#gold)" stroke="#815928" stroke-width="2"/><path d="M40 166 41 89m210 75 2-101" stroke="#385745" stroke-width="3"/><path d="m111 46 38-5 15 16-56 5Z" fill="url(#black)" stroke="#143526" stroke-width="2"/>':'<path d="M13 181q25-47 58-49l32 7 21 44m91-12 17-33 28-2 28 42" fill="none" stroke="#6c8b65" stroke-width="8"/><path d="m16 193 64-20 16 16-63 24-19-4Z" fill="url(#steel)" stroke="#405749" stroke-width="2"/>')+'</g>';
   return '<svg viewBox="0 0 300 300" aria-hidden="true">'+defs+tool+'<g transform="translate(-16 40) scale(.73)">'+arm+grip+'</g></svg>';
 }else{
   tool='<path d="M223 268 103 142 52 93" stroke="#1a3229" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M222 265 103 141 53 91" stroke="url(#steel)" stroke-width="10" fill="none" stroke-linecap="round"/><ellipse cx="49" cy="88" rx="41" ry="24" fill="#152e2570" stroke="#233c30" stroke-width="11" transform="rotate(-27 49 88)"/><ellipse cx="49" cy="88" rx="41" ry="24" fill="none" stroke="url(#green)" stroke-width="6" transform="rotate(-27 49 88)"/><path d="m18 83 59 10m-42-25 27 39" stroke="#658d72" stroke-width="4"/><path d="m111 138 16-17 53 35 6 23-27 19-47-35Z" fill="url(#black)" stroke="#163a2b" stroke-width="2.5"/><path d="m130 132 43 28-13 19-37-27Z" fill="#afe6ac" stroke="#426d53" stroke-width="2"/><path d="m132 144 31 19m-34-12 22 13" stroke="#3e8050" stroke-width="2"/><circle cx="154" cy="183" r="4" fill="#f2d794" stroke="#416542"/><circle cx="169" cy="174" r="4" fill="#91da93" stroke="#416542"/><path d="m187 199 19 31" stroke="#294635" stroke-width="14" stroke-linecap="round"/>';
 }
 return '<svg viewBox="0 0 300 300" aria-hidden="true">'+defs+tool+arm+grip+'</svg>';
}
let currentIcon=-1;function setIcon(){if(currentIcon!==g.selected){currentIcon=g.selected;$('toolVisual').innerHTML=icon(g.selected);$('toolVisual').classList.toggle('machine',g.selected===4||g.selected===5);$('toolVisual').classList.toggle('vacuum',g.selected===3);$('equipMini').innerHTML=g.selected===0?miniArt('tool',0):'<img src="ui/tool-'+g.selected+'.webp" alt="">'}}
let mouseHeld=false,blockedWalk=0,lastBlockedToast=-Infinity;
// Safari/WKWebView can cancel captured PointerEvents when it adjusts the
// viewport or when a second finger touches. On actual touch devices native
// TouchEvents own gameplay gestures, while mouse/stylus still use pointers.
// Never count the same touch twice.
const nativeTouch=typeof navigator!=='undefined'&&navigator.maxTouchPoints>0&&('ontouchstart' in window);
const ignoreTouchPointer=e=>nativeTouch&&e.pointerType==='touch';
function refreshHold(){
 const previous=hold;hold=!!(mouseHeld||collectPointer!==null||keys.KeyE);
 if(hold&&!previous){holdStarted=ts();actionSerial++;if(sound)soundContext()}
 if(previous&&!hold&&ts()-holdStarted>.36)view.pulseUntil=Math.min(view.pulseUntil||0,ts()+.15);
 updateActionState();
}
function capture(el,id){try{el.setPointerCapture(id)}catch{}}
function releaseCapture(el,id){if(id===null||id===undefined)return;try{if(el.hasPointerCapture(id))el.releasePointerCapture(id)}catch{}}
function release(){
 let oldLook=look?.id,oldJoy=joystickPointer,oldCollect=collectPointer;
 look=null;joystickPointer=null;collectPointer=null;mouseHeld=false;blockedWalk=0;keys={};joy=[0,0];hold=false;view.pulseUntil=0;view.toolActive=false;view.toolContact=false;view.moving=false;carry=0;
 releaseCapture(can,oldLook);releaseCapture($('joystick'),oldJoy);releaseCapture($('collect'),oldCollect);
 $('joystick').firstElementChild.style.transform='';updateActionState();
}
// iOS Safari can ignore user-scalable=no. Fit our complete game shell *inside*
// the current VisualViewport, even if Safari/its accessibility settings allow
// a pinch or double-tap. Browser chrome and Safari's real page zoom remain
// outside our control, but the game and the reset control stay reachable.
// Keep nominal pixel sizes by applying the reciprocal of browser zoom.
// The game canvas reads its untransformed clientWidth/clientHeight;
// the touch deltas below compensate for the reciprocal transform.
function syncViewport(){
 const vv=window.visualViewport,raw=vv?.scale;
 let s=Number.isFinite(raw)&&raw>0?raw:1;
 const w=Math.max(1,Math.round((vv?.width||window.innerWidth)*s));
 const h=Math.max(1,Math.round((vv?.height||window.innerHeight)*s));
 const x=vv?.offsetLeft||0,y=vv?.offsetTop||0;
 const shell=$('gameShell');
 shell.style.setProperty('--vw',w+'px');shell.style.setProperty('--vh',h+'px');shell.style.setProperty('--vx',x+'px');shell.style.setProperty('--vy',y+'px');shell.style.setProperty('--invzoom',String(1/s));
 if(Math.abs(s-viewportScale)>.012)release();
 viewportScale=s;$('resetView').classList.toggle('zoomed',Math.abs(s-1)>.025);lastPose='';
}
function queueViewport(){if(viewportFrame)return;viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;syncViewport()})}
window.addEventListener('resize',queueViewport,{passive:true});
window.addEventListener('orientationchange',()=>{release();queueViewport();setTimeout(queueViewport,200)},{passive:true});
if(window.visualViewport){visualViewport.addEventListener('resize',queueViewport,{passive:true});visualViewport.addEventListener('scroll',queueViewport,{passive:true})}
// Gesture veto is confined to gameplay: dialogs retain native scrolling and
// accessibility zoom. Do not suppress one-finger scrolling on the shop.
for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>{if(!dlg.open&&e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('touchmove',e=>{if(!dlg.open&&e.touches.length>1&&e.cancelable&&(e.scale===undefined||Math.abs(e.scale-1)>.001))e.preventDefault()},{passive:false});
document.addEventListener('dblclick',e=>{if(!dlg.open&&e.cancelable&&e.target.closest('#gameLayer'))e.preventDefault()});
document.addEventListener('contextmenu',e=>{if(!dlg.open&&e.target.closest('#gameLayer'))e.preventDefault()});
function resetScreen(){
 release();syncViewport();
 if(document.pointerLockElement===can)document.exitPointerLock();
 // Recenter view on the remaining heap, without moving or resetting player.
 if(Math.hypot(p.x,p.z)>.5)p.yaw=Math.atan2(-p.x,-p.z);p.pitch=-.04;
 lastPose='';target=aimTarget();update();
 toast(Math.abs(viewportScale-1)>.025?L('Экран подогнан · камера выровнена','Screen fitted · camera centered'):L('Камера выровнена','Camera centered'));
}
function returnToHeap(){
 release();p=startPosition(g);jump=0;lastPose='';target=aimTarget();save();closeModal();update();
 toast(L('Вернулся к стогу · прогресс сохранён','Returned to heap · progress saved'));
}
function miniArt(kind,k){
 const line='stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"';
 const gear=[
 '<path d="M6 15V8a1 1 0 0 1 2 0v4-7a1 1 0 0 1 2 0v6-7a1 1 0 0 1 2 0v7-5a1 1 0 0 1 2 0v8l2-2q3-1 4 1-2 6-6 8H9Z"/>',
 '<path d="M9 10 19 21M4 4l3 3m0-5 2 4m1-5 1 5M4 9l8 1 3 4m-5-4 3-4"/>',
 '<path d="m9 11 10 10M4 5l10 3-4 4-8-2Zm0 5-1 5m4-4-1 5m4-4-1 5m4-6-1 5"/>',
 '<path d="M3 5h5l3 7 7 3-2 6-8-6-3-7H3Zm8 7 4-3 6 4-1 5-4-2"/><circle cx="16" cy="12" r="2"/>',
 '<path d="M4 12h16l2 6H2Zm3 6v3m10-3v3M8 12V8h7v4m-5-4V4h11"/>',
 '<path d="M3 13h18l1 5H2Zm3-2 1-7h9l2 7M8 18v3m8-3v3M9 6h5M3 15h18"/>',
 '<ellipse cx="7" cy="15" rx="5" ry="3"/><path d="m8 12 7-8 6 3-3 4-4-3M10 15l-6 1"/>'
 ];
 const helpers=['<path d="M5 9 3 5l4 2 2-2 3 4 7 1 3 4-3 3-4-1-1 4h-2l-1-5-4 1-2-2Z"/><circle cx="5.5" cy="10" r=".6" fill="currentColor"/>','<circle cx="12" cy="5" r="3"/><path d="M5 21v-6l2-4h10l2 4v6m-9-7v7m4-7v7M5 9h14"/>','<rect x="5" y="6" width="14" height="12" rx="3"/><path d="M8 18v3m8-3v3m-4-15V3m-2 10h4m-8 1H2m20 0h-4"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/>','<path d="m8 9-5-3m13 3 5-3M8 15l-5 3m13-3 5 3"/><circle cx="3" cy="5" r="2"/><circle cx="21" cy="5" r="2"/><circle cx="3" cy="19" r="2"/><circle cx="21" cy="19" r="2"/><rect x="8" y="8" width="8" height="8" rx="2"/>'];
 const relic=['<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5"/><path d="m12 8 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>','<circle cx="12" cy="13" r="8"/><path d="M12 7v6l3 2M10 3h4m-4 1V2h4v2"/>','<circle cx="7" cy="7" r="4"/><path d="m10 10 11 11m-5-5 3-3m-1 5 3-3"/>','<path d="m7 3 2 7h6l2-7M8 11 4 21l8-3 8 3-4-10"/><circle cx="12" cy="13" r="5"/>'];
 return '<svg viewBox="0 0 24 24" '+line+'>'+((kind==='tool'?gear:kind==='helper'?helpers:relic)[k]||'')+'</svg>';
}
function open(m){
 release();if(document.pointerLockElement===can)document.exitPointerLock();mode=m;
 dlg.classList.toggle('shop-mode',mode==='shop');$('modalShade').classList.toggle('workshopInterior',mode==='shop');
 priorFocus=document.activeElement;
 drawModal();$('modalShade').hidden=false;
 $('gameLayer').inert=true;
 // Non-top-layer dialog keeps the same fitted viewport coordinate system.
 // Mark the gameplay screen inert and trap keyboard focus while it is open.
 if(!dlg.open){if(typeof dlg.show==='function')dlg.show();else dlg.setAttribute('open','')}
 dlg.scrollTop=0;requestAnimationFrame(()=>$('modalX').focus({preventScroll:true}));
}
function closeModal(){
 if(!dlg.open)return;
 if(typeof dlg.close==='function')dlg.close();else{dlg.removeAttribute('open');afterClose()}
}
function afterClose(){
 release();$('modalShade').hidden=true;$('modalShade').classList.remove('workshopInterior');dlg.classList.remove('shop-mode');$('gameLayer').inert=false;lastPose='';target=aimTarget();update();
 try{if(priorFocus&&priorFocus.isConnected)priorFocus.focus({preventScroll:true});else can.focus({preventScroll:true})}catch{}
}
dlg.addEventListener('close',afterClose);
dlg.addEventListener('cancel',e=>{e.preventDefault();closeModal()});
function drawModal(){
 let html='';
 label('modalKicker',mode==='shop'?'МАСТЕРСКАЯ':'HAYWIRE · ФЕРМА',mode==='shop'?'WORKSHOP':'HAYWIRE · FARM');$('modalCoins').hidden=mode!=='shop';setText('workshopMoney',fmt(g.cash));
 buttonLabel('modalX',L('Закрыть','Close'));
 if(mode==='intro'||mode==='guide'){
  html='<div class="introHero"><span class="heroLabel">'+L('Испытание • 5 000 000','Challenge • 5,000,000')+'</span><h1 id="modalTitle">'+L('Большая куча сена','The Big Heap')+'</h1><p>'+L('Перед тобой гигантский стог. <strong>Каждая соломинка приносит монету.</strong> Преврати маленькую ферму в механизированный сборочный цех и разыщи иглу.','A giant heap stands before you. <strong>Every strand earns a coin.</strong> Turn a humble farm into a harvesting powerhouse and find the needle.')+'</p></div><div class="cards"><div class="card"><span class="stepNumber">01</span><b>'+L('Начни руками','Start by hand')+'</b><small>'+L('Ты уже рядом со стогом. Удерживай золотую кнопку или E, чтобы собрать первые 500 монет.','You begin by the heap. Hold the gold button or E to earn your first 500 coins.')+'</small></div><div class="card"><span class="stepNumber">02</span><b>'+L('Развивай ферму','Grow the farm')+'</b><small>'+L('Покупай технику, улучшай скорость и нанимай помощников.','Buy new tools, upgrade speed and hire helpers.')+'</small></div><div class="card"><span class="stepNumber">03</span><b>'+L('Найди иглу','Find the needle')+'</b><small>'+L('На последних 10% используй сигнал металлоискателя.','At the final 10%, follow the metal detector signal.')+'</small></div></div><h2>'+L('Управление','Controls')+'</h2><p>'+L('Телефон: левый джойстик — движение, свайп по полю — взгляд, «Прыжок» и «Собирать» — действия. На ПК: WASD, мышь, Space, E, Tab. Кнопка с угловыми скобками вверху подгоняет экран и камеру. Прогресс сохраняется автоматически.','Mobile: left joystick moves, drag the scene to look, Jump and Harvest perform actions. PC: WASD, mouse, Space, E, Tab. The frame icon at the top fits the screen and camera. Progress saves automatically.')+'</p>';
  if(mode==='guide'){let gpu=view.gpu&&!view.gpu.isCPU,quality=view.graphics||'auto';html+='<section class="graphicsPanel"><h2>'+L('Графика','Graphics')+'</h2><p>'+L('Режим: ','Renderer: ')+(view.legacyRenderer?L('V8 · режим совместимости','V8 · compatibility'):gpu?'Babylon.js · WebGL '+(view.engine?.webGLVersion||'GPU'):L('Совместимость · CPU','Compatibility · CPU'))+(view.observedFps?' · ~'+Math.round(view.observedFps)+' FPS':'')+'</p><div class="graphicsModes">'+[['auto',L('Авто','Auto')],['eco',L('Плавно','Smooth')],['high',L('Детали','Detail')]].map(([value,label])=>'<button data-quality="'+value+'" class="'+(quality===value?'chosen':'')+'" aria-pressed="'+(quality===value)+'">'+label+'</button>').join('')+'</div><small>'+L('Авто подстраивает разрешение. «Плавно» снижает нагрузку, «Детали» повышает чёткость.','Auto adapts resolution. Smooth reduces load; Detail raises sharpness.')+'</small></section>';}
  if(mode==='guide')html+='<section class="graphicsPanel"><h2>'+L('Движение','Movement')+'</h2><button id="returnToHeap" class="equipAction">'+L('Вернуться к стогу','Return to heap')+'</button><small>'+L('Если застрял, это вернёт тебя к доступной стороне стога. Монеты, техника и сено не меняются.','If stuck, return to an accessible side of the heap. Coins, tools and straw stay unchanged.')+'</small></section>';
  if(mode==='guide'&&typeof H.createGolden==='function'){
   const alternate=otherFarm();
   if(g.layout!=='golden'||alternate)html+='<section class="farmSlots graphicsPanel"><h2>'+L('Сохранения фермы','Farm saves')+'</h2><p>'+L('Текущая ферма: ','Current farm: ')+(g.layout==='golden'?L('Золотые поля','Golden Fields'):L('Прежний стог','Original heap'))+' · '+fmt(g.remaining)+L(' осталось',' remaining')+'</p><button id="switchFarm" class="equipAction">'+(alternate?L('Переключиться на другую ферму','Switch saved farm'):L('Начать новый высокий стог','Start the new tall heap'))+'</button><small>'+L('Текущий прогресс сохранится в отдельном слоте.','Your current progress will remain in a separate slot.')+'</small></section>';
  }
 }
 else if(mode==='shop'){
  html='<h1 id="modalTitle">'+L('Мастерская','Workshop')+'</h1>';
  if(g.phase)html+='<p class="workshopPhase">'+L('Финальный поиск: тяжёлая техника остановлена. Металлоискатель выдан.','Final search: heavy equipment parked. Detector unlocked.')+'</p>';
  html+='<nav class="tabs" role="tablist">'+[L('ТЕХНИКА','EQUIPMENT'),L('ПОМОЩНИКИ','HELPERS'),L('НАХОДКИ','FINDS')].map((name,i)=>'<button role="tab" aria-selected="'+(shopTab===i)+'" data-tab="'+i+'" '+(shopTab===i?'class="chosen"':'')+'>'+name+'</button>').join('')+'</nav>';
  if(shopTab===0){
   html+='<section role="tabpanel" class="equipmentBoard"><div class="cards toolGrid">';
   for(let k=1;k<=6;k++){
    let t=H.tools[k],n=g.owned[k],c=H.cost(g,k),r=Math.round(t[3]*(1+.45*(Math.max(1,n)-1))),selected=g.selected===k,gate=k===6&&!g.phase;
    let action='';
    if(gate)action='<button class="purchase lockedAction" disabled>'+L('ПОСЛЕДНИЕ 10%','FINAL 10%')+'</button>';
    else if(n){
      action='<button data-select="'+k+'" class="equipAction '+(selected?'activeEquip':'')+'" '+(selected||(g.phase&&k!==6)?'disabled':'')+'>'+(selected?L('✓ В РУКАХ','✓ EQUIPPED'):L('ВЗЯТЬ','EQUIP'))+'</button>';
      if(k<6&&n<4)action+='<button class="purchase upgradeAction" data-buy="'+k+'" title="'+L('Улучшить инструмент','Upgrade equipment')+'" '+(g.cash<c||g.phase?'disabled':'')+'><span>'+L('УЛУЧШИТЬ','UPGRADE')+'</span><span>'+fmt(c)+' <i class="tinyCoin">✦</i></span></button>';
    }else action='<button class="purchase" data-buy="'+k+'" '+(g.cash<c||g.phase?'disabled':'')+'>'+L('КУПИТЬ','BUY')+' '+fmt(c)+' <i class="tinyCoin">✦</i></button>';
    html+='<article class="card toolCard '+(selected?'selected':gate||(!n&&g.cash<c)?'locked':'')+'"><div class="toolTop"><div class="toolArt"><img src="ui/tool-'+k+'.webp" alt="" draggable="false"></div><div class="toolInfo"><b>'+t[lang==='ru'?0:1]+'</b><span class="rate">+'+fmt(r)+L(' СЕНА/СЕК',' HAY/SEC')+'</span><small>'+ (lang==='ru'?t[6]:words.toolEn[k])+'</small></div></div><div class="toolBottom"><span class="level">'+L('УРВ. ','LVL ')+n+'</span><div class="row">'+action+'</div></div></article>';
   }
   html+='</div>';
   if(!g.phase){let selected=g.selected===0;html+='<div class="handsTray"><div class="handMedallion">'+miniArt('tool',0)+'</div><div><b>'+L('РУЧНОЙ СБОР','HAND HARVEST')+'</b><small>'+fmt(H.tools[0][3])+L(' СЕНА/СЕК',' HAY/SEC')+'</small></div><button data-select="0" class="equipAction '+(selected?'activeEquip':'')+'" '+(selected?'disabled':'')+'>'+(selected?L('✓ В РУКАХ','✓ EQUIPPED'):L('ВЗЯТЬ','EQUIP'))+'</button></div>'}
   html+='</section>';
  }else if(shopTab===1){
   html+='<section role="tabpanel" class="equipmentBoard"><div class="helperSummary">'+L('АВТОМАТИЧЕСКИЙ СБОР','AUTOMATIC HARVEST')+' <strong>+'+fmt(H.helperRate(g))+L(' / сек',' / sec')+'</strong></div><div class="cards helperGrid">';
   for(let k=0;k<4;k++){let t=H.helpers[k],n=g.helpers[k],c=H.helperCost(g,k);html+='<article class="card '+(g.cash<c?'locked':'')+'"><div class="cardTitle"><div class="cardIcon">'+miniArt('helper',k)+'</div><div><b>'+t[lang==='ru'?0:1]+'</b><small class="cardMeta" style="display:block;margin-top:3px">'+n+' / 8</small></div></div><span class="rate">+'+fmt(t[3])+L(' / сек каждый',' / sec each')+'</span><small>'+L(words.helperRu[k],words.helperEn[k])+'</small><button class="purchase" data-hire="'+k+'" '+(g.cash<c||g.phase||n>=8?'disabled':'')+'>'+L(n>=8?'Максимум':'Нанять',n>=8?'Maximum':'Hire')+(n>=8?'':' · ✦ '+fmt(c))+'</button></article>'}
   html+='</div></section>';
  }else{
   html+='<section role="tabpanel" class="equipmentBoard"><h2>'+L('Коллекция','Collection')+' '+g.found.length+'/4</h2><div class="cards">'+artNames.map((r,i)=>'<article class="card '+(g.found.includes(i)?'selected':'locked')+'"><div class="cardTitle"><div class="cardIcon">'+(g.found.includes(i)?miniArt('relic',i):'?')+'</div><div><b>'+(g.found.includes(i)?r[lang==='ru'?0:1]:L('???','???'))+'</b></div></div><small>'+(g.found.includes(i)?r[lang==='ru'?2:3]:L('Спрятано внутри кучи','Hidden inside the heap'))+'</small></article>').join('')+'</div></section>';
  }
 }
 else if(mode==='win')html='<div class="win"><span class="heroLabel">✦ '+L('МИССИЯ ВЫПОЛНЕНА','MISSION COMPLETE')+'</span><h1 id="modalTitle">'+L('Игла найдена!','Needle found!')+'</h1><p>'+L('Ты раскрыл секрет старой фермы.','You unlocked the old farm.')+'</p><h2>'+L('Собрано','Cleared')+': '+fmt(H.TOTAL-g.remaining)+'</h2><p>'+L('Время: ','Time: ')+Math.floor(g.elapsed/60)+'m '+Math.floor(g.elapsed%60)+'s · '+L('Монеты: ','Coins: ')+fmt(g.totalEarned)+'</p><button id="restart">'+L('Новая куча','New heap')+'</button></div>';
 $('modal').innerHTML=html;
 for(let e of dlg.querySelectorAll('[data-quality]'))e.onclick=()=>{let q=e.dataset.quality;if(!['auto','eco','high'].includes(q))return;view.graphics=q;view.quality=1;view.slowFrames=0;view.fastFrames=0;try{localStorage.setItem(key+'graphics',q)}catch{}lastPose='';drawModal()};
 for(let e of dlg.querySelectorAll('[data-tab]'))e.onclick=()=>{shopTab=+e.dataset.tab;drawModal();dlg.scrollTop=0;dlg.querySelector('[data-tab="'+shopTab+'"]')?.focus({preventScroll:true})};
 for(let e of dlg.querySelectorAll('[data-buy]'))e.onclick=()=>{if(H.buy(g,+e.dataset.buy)){beep(660,.045,.12);save();drawModal();update();setIcon()}};
 for(let e of dlg.querySelectorAll('[data-select]'))e.onclick=()=>{if(H.select(g,+e.dataset.select)){save();drawModal();update();setIcon();beep(390)}};
 for(let e of dlg.querySelectorAll('[data-hire]'))e.onclick=()=>{if(H.hire(g,+e.dataset.hire)){beep(520,.045,.1);save();drawModal();update()}};
 let swap=$('switchFarm');if(swap)swap.onclick=switchFarm;let recover=$('returnToHeap');if(recover)recover.onclick=returnToHeap;let res=$('restart');$('close').textContent=mode==='intro'?L('На ферму','Start playing'):mode==='shop'?L('↩ ВЕРНУТЬСЯ НА ФЕРМУ','↩ RETURN TO FARM'):L('Закрыть','Close');
 if(res)res.onclick=()=>{g=(H.createGolden?H.createGolden():H.create());p=startPosition();target=aimTarget();wasPhase=0;wasWin=false;save();closeModal();update();setIcon()};
}
$('close').onclick=closeModal;$('modalX').onclick=closeModal;$('guide').onclick=()=>open('guide');$('shop').onclick=()=>open('shop');$('resetView').onclick=resetScreen;
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';document.documentElement.lang=lang;save();update();if(dlg.open)drawModal()};$('sound').onclick=()=>{sound=!sound;if(sound)beep(440);save();update()};$('jump').onclick=()=>{if(!dlg.open)jump=4.8};
function tapHarvest(){if(dlg.open||g.won)return;
 view.pulseUntil=Math.max(view.pulseUntil||0,ts()+.72);
 if(sound)soundContext();
 let i=aimTarget();target=i;updateActionState();if(i>=0){let n=H.harvest(g,i,Math.max(1,Math.round(H.rate(g)*.12)),H.tools[g.selected][4]);if(n){view.burst(i,5+g.selected);showGain(n);if(typeof FarmSound!=='undefined'&&sound)FarmSound.hit(ctx,g.selected);else beep(180+g.selected*50);update();save()}}}
function turn(dx,dy){p.yaw+=dx*.0039;p.pitch=H.clamp(p.pitch-dy*.0039,-1.05,1.05)}
can.addEventListener('pointerdown',e=>{
 if(ignoreTouchPointer(e)||dlg.open||look!==null)return;
 look={id:e.pointerId,x:e.clientX,y:e.clientY};capture(can,e.pointerId);
 if(e.pointerType==='mouse'&&e.button===0){mouseHeld=true;refreshHold();tapHarvest();if(can.requestPointerLock)try{let q=can.requestPointerLock();if(q?.catch)q.catch(()=>{})}catch{}}
});
can.addEventListener('pointermove',e=>{
 if(ignoreTouchPointer(e)||document.pointerLockElement||!look||look.id!==e.pointerId)return;
 turn((e.clientX-look.x)*viewportScale,(e.clientY-look.y)*viewportScale);look.x=e.clientX;look.y=e.clientY;
});
for(let ev of ['pointerup','pointercancel','lostpointercapture'])can.addEventListener(ev,e=>{
 if(look&&look.id===e.pointerId){look=null;if(e.pointerType==='mouse'&&ev!=='lostpointercapture'){mouseHeld=false;refreshHold()}}
});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===can&&!dlg.open)turn(e.movementX,e.movementY)});
document.addEventListener('mouseup',e=>{if(e.button===0){mouseHeld=false;refreshHold()}});
$('collect').addEventListener('pointerdown',e=>{
 if(ignoreTouchPointer(e)||dlg.open||collectPointer!==null||e.button>0)return;e.preventDefault();collectPointer=e.pointerId;refreshHold();tapHarvest();capture($('collect'),e.pointerId)
});
for(let a of ['pointerup','pointercancel','lostpointercapture'])$('collect').addEventListener(a,e=>{if(collectPointer===e.pointerId){collectPointer=null;refreshHold()}});
$('collect').addEventListener('click',e=>{if(e.detail===0&&!hold&&!dlg.open){actionSerial++;tapHarvest()}});
 // Global release is a safety net for Safari and browser UI interruption if
 // capture is not available. Never release a different finger's action.
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
  if(collectPointer===e.pointerId){collectPointer=null;refreshHold()}
  if(joystickPointer===e.pointerId){joystickPointer=null;joy=[0,0];J.firstElementChild.style.transform=''}
  if(look?.id===e.pointerId){look=null}
  if(e.pointerType==='mouse'&&mouseHeld){mouseHeld=false;refreshHold()}
 },{capture:true,passive:true});

const J=$('joystick');
function jmove(e){let b=J.getBoundingClientRect();if(!(b.width>0&&b.height>0))return;let dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2,r=b.width*.31,d=Math.hypot(dx,dy)||1;let factor=Math.min(1,r/d);joy=[H.clamp(dx*factor/r,-1,1),H.clamp(-dy*factor/r,-1,1)];J.firstElementChild.style.transform='translate('+(dx*factor*viewportScale)+'px,'+(dy*factor*viewportScale)+'px)'}
J.addEventListener('pointerdown',e=>{if(ignoreTouchPointer(e)||dlg.open||joystickPointer!==null)return;e.preventDefault();joystickPointer=e.pointerId;capture(J,e.pointerId);jmove(e)});
J.addEventListener('pointermove',e=>{if(!ignoreTouchPointer(e)&&joystickPointer===e.pointerId)jmove(e)});
for(let e of ['pointerup','pointercancel','lostpointercapture'])J.addEventListener(e,ev=>{if(joystickPointer===ev.pointerId){joystickPointer=null;joy=[0,0];J.firstElementChild.style.transform=''}});
// Native touch identifiers are namespaced so synthetic pointercancel/up can
// never release a real finger. The touch tracks survive leaving the joystick.
if(nativeTouch){
 const touchId=t=>'touch:'+t.identifier;
 const isWithin=(target,id)=>target?.id===id||!!target?.closest?.('#'+id);
 document.addEventListener('touchstart',e=>{
  if(dlg.open)return;let used=false;
  for(const t of Array.from(e.changedTouches||[])){
   const id=touchId(t),el=t.target||e.target;
   if(isWithin(el,'joystick')&&joystickPointer===null){
    joystickPointer=id;jmove(t);used=true;
   }else if(isWithin(el,'collect')&&collectPointer===null&&!g.won){
    collectPointer=id;refreshHold();tapHarvest();used=true;
   }else if(isWithin(el,'scene')&&look===null){
    look={id,x:t.clientX,y:t.clientY};used=true;
   }
  }
  if(used&&e.cancelable)e.preventDefault();
 },{passive:false,capture:true});
 document.addEventListener('touchmove',e=>{
  if(dlg.open)return;let used=false;
  for(const t of Array.from(e.changedTouches||[])){
   const id=touchId(t);
   if(joystickPointer===id){jmove(t);used=true}
   if(collectPointer===id)used=true;
   if(look?.id===id){turn((t.clientX-look.x)*viewportScale,(t.clientY-look.y)*viewportScale);look.x=t.clientX;look.y=t.clientY;used=true}
  }
  if(used&&e.cancelable)e.preventDefault();
 },{passive:false,capture:true});
 for(const event of ['touchend','touchcancel'])document.addEventListener(event,e=>{
  let used=false;
  for(const t of Array.from(e.changedTouches||[])){
   const id=touchId(t);
   if(joystickPointer===id){joystickPointer=null;joy=[0,0];J.firstElementChild.style.transform='';used=true}
   if(collectPointer===id){collectPointer=null;refreshHold();used=true}
   if(look?.id===id){look=null;used=true}
  }
  if(used&&e.cancelable)e.preventDefault();
 },{passive:false,capture:true});
}
document.addEventListener('pointermove',e=>{
 if(ignoreTouchPointer(e)||dlg.open)return;
 const target=e.target;
 if(joystickPointer===e.pointerId&&!target?.closest?.('#joystick'))jmove(e);
 if(look?.id===e.pointerId&&!document.pointerLockElement&&!target?.closest?.('#scene')){
  turn((e.clientX-look.x)*viewportScale,(e.clientY-look.y)*viewportScale);look.x=e.clientX;look.y=e.clientY;
 }
},{passive:true});
document.addEventListener('keydown',e=>{
 if(dlg.open){
  if(e.code==='Escape'){e.preventDefault();closeModal();return}
  if(e.code==='Tab'){
   let focusable=[...dlg.querySelectorAll('button:not([disabled]),[tabindex="0"]')].filter(b=>!b.hidden&&b.getClientRects().length),a=focusable[0],z=focusable.at(-1);
   if(e.shiftKey&&document.activeElement===a){e.preventDefault();z?.focus()}
   else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a?.focus()}
  }
  return
 }
 if(e.code==='Tab'&&!e.shiftKey){e.preventDefault();open('shop');return}
 if(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code))return;
 const previous=!!keys[e.code];keys[e.code]=true;if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump=4.8}if(e.code==='KeyE'){e.preventDefault();refreshHold();if(!previous&&!e.repeat)tapHarvest()}
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(/^Digit[1-7]$/.test(e.code)){H.select(g,+e.code.slice(-1)-1);setIcon();update()}
});
document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyE')refreshHold()});
document.addEventListener('farm-gpu-paused',()=>{release();save()});window.addEventListener('blur',release);window.addEventListener('pagehide',()=>{release();save()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();save()}});
function move(dt){if(H.sceneryBlocked(p.x,p.z)){p=startPosition(g);jump=0;lastPose='';}let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+joy[1],r=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy[0];if(keys.ArrowLeft)p.yaw-=dt*1.8;if(keys.ArrowRight)p.yaw+=dt*1.8;let d=Math.hypot(f,r);if(d>1){f/=d;r/=d}let speed=g.selected>=4&&g.selected<=5?9.5:keys.ShiftLeft?9:6.5,dx=(Math.sin(p.yaw)*f+Math.cos(p.yaw)*r)*speed*dt,dz=(Math.cos(p.yaw)*f-Math.sin(p.yaw)*r)*speed*dt;let ground=H.height(g,H.at(p.x,p.z));if(jump>0&&p.y<=ground+.08){p.vy=jump;jump=0}else if(jump>0)jump=0;p.vy=(p.vy||0)-12*dt;p.y=Math.max(ground,p.y+p.vy*dt);if(p.y<=ground+.001)p.vy=0;let nx=H.clamp(p.x+dx,-53,53),nz=H.clamp(p.z+dz,-53,53);if((!H.sceneryBlocked||!H.sceneryBlocked(nx,p.z))&&H.height(g,H.at(nx,p.z))<=p.y+.55)p.x=nx;if((!H.sceneryBlocked||!H.sceneryBlocked(p.x,nz))&&H.height(g,H.at(p.x,nz))<=p.y+.55)p.z=nz;p.y=Math.max(p.y,H.height(g,H.at(p.x,p.z)))}
function tick(now){requestAnimationFrame(tick);let elapsed=now-last,dt=Math.min(.38,elapsed/1000);last=now;view.walking=!!(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||Math.abs(joy[0])>.10||Math.abs(joy[1])>.10);view.moving=!!(view.walking||keys.ArrowLeft||keys.ArrowRight||look||hold);if(view.moving)view.motionFrameMs=(view.motionFrameMs||16)*.94+Math.min(100,elapsed)*.06;if(!dlg.open&&!document.hidden&&!view.lost){const oldX=p.x,oldZ=p.z;for(let k=0;k<Math.ceil(dt/.04);k++)move(dt/Math.ceil(dt/.04));if(view.walking&&Math.hypot(p.x-oldX,p.z-oldZ)<.05*dt){blockedWalk+=dt;if(blockedWalk>.9&&now-lastBlockedToast>5000){lastBlockedToast=now;toast(L('Путь перекрыт · попробуй в сторону или «? → Вернуться к стогу»','Path blocked · try sideways or ? → Return to heap'))}}else blockedWalk=0;target=aimTarget();if(!g.won){g.elapsed+=dt;const drive=driveActive();if((hold||drive)&&target>=0){carry+=H.rate(g)*dt;let n=Math.floor(carry);carry-=n;let old=g.found.length,removed=H.harvest(g,target,n,H.tools[g.selected][4]);if(removed)showGain(removed);if(removed&&now-lastFX>140){view.burst(target,4+g.selected*2);lastFX=now;if(typeof FarmSound!=='undefined'&&sound)FarmSound.hit(ctx,g.selected,.8);else beep(110+g.selected*65,.025,.055,'triangle')}if(g.found.length>old){let a=g.found.at(-1);toast('✦ '+artNames[a][lang==='ru'?0:1]+'\n'+artNames[a][lang==='ru'?2:3]);beep(780,.04,.18)}}else carry=0;H.auto(g,dt);if(g.phase&&!wasPhase){toast(L('ПОСЛЕДНИЕ 10% · Металлоискатель выдан!','FINAL 10% · Detector unlocked!'));wasPhase=1;save();beep(880,.06,.3)}if(g.phase&&!g.won&&sound&&now-lastBeep>1200-H.signal(g,p)*10){let s=H.signal(g,p);if(s>0)beep(450+s*5,.015,.045);lastBeep=now}if(g.won&&!wasWin){wasWin=true;save();open('win')}}}if(now-saveTime>2500){saveTime=now;save()}if(ts()-lastToast>3)$('toast').classList.remove('visible');showGain(0);updateActionState(now/1000);
 if(now-lastHUD>125){lastHUD=now;setIcon();update()}
 const native=view.gpu&&!view.gpu.isCPU,active=view.toolActive;
 const pose=[p.x.toFixed(2),p.z.toFixed(2),p.y.toFixed(2),p.yaw.toFixed(3),p.pitch.toFixed(3),g.remaining,target,can.clientWidth,can.clientHeight,view.materialRevision||0,dlg.open,g.selected].join('|');
 const interval=native?(view.graphics==='eco'?(view.moving?24:42):(view.moving?16:32)):(view.moving?33:70);
 if(now-lastDraw>=interval&&(pose!==lastPose||!dlg.open&&!document.hidden)){let renderDt=Math.min(.22,(now-lastDraw)/1000);lastDraw=now;lastPose=pose;view.render(p,g,target,now/1000,renderDt)}
 if(typeof FarmSound!=='undefined'&&ctx&&now-lastAudio>48){lastAudio=now;FarmSound.update(ctx,{tool:g.selected,active,walking:view.walking,breeze:H.breeze(g),paused:dlg.open||document.hidden||g.won,enabled:sound,elapsed:g.elapsed});}
}
const rendererNoticeButton=$('dismissRendererNotice');if(rendererNoticeButton)rendererNoticeButton.onclick=()=>{$('rendererNotice').hidden=true};syncViewport();document.documentElement.lang=lang;target=aimTarget();update();setIcon();if(g.won)open('win');else if(!g.elapsed)open('intro');requestAnimationFrame(tick);
