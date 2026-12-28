import {TOOLS,UPGRADES,LANDMARKS,WORLD_SPAN,createState,restoreState,status,tick,buyTool,equipTool,buyUpgrade,upgradeCost,sell,serializeState,terrainHeight} from './sim.mjs';
import {clamp,wrap,dist,playerEye,intakeAt,movePlayer} from './control.mjs';
const $=id=>document.getElementById(id);
const setText=(id,value)=>{const el=$(id),v=String(value);if(el.textContent!==v)el.textContent=v};
const SAVE='abyss.ocean-drain.v1',CFG='abyss.ocean-drain.settings.v1';
const DEFAULT={lang:'ru',sound:true,quality:'auto',motion:true};
function storageGet(k){try{return localStorage.getItem(k)}catch{return null}}
function storageSet(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}
let settings={...DEFAULT};try{Object.assign(settings,JSON.parse(storageGet(CFG)||'{}'))}catch{}
if(!['ru','en'].includes(settings.lang))settings.lang='ru';
const fresh=()=>Object.assign(createState(),{x:0,z:.7,yaw:0,pitch:-.17,discoveries:[]});
let saved=storageGet(SAVE),s=saved?restoreState(saved):fresh();if(!s.discoveries)s.discoveries=[];
s.x=wrap(s.x);s.z=wrap(s.z);s.pitch=clamp(s.pitch,-1.25,1.07);
let world=status(s),canvas=$('view'),scene=null,fallback=false,paused=false,menu='',lastFrame=performance.now(),lastHUD=0,lastSaved=0,lastSurvey=0,lastMoney=0,lastRender=0,transferTimer=0,autoToast=0,working=false,drawHeld=false,mouseDraw=false,keyDraw=false,joyX=0,joyY=0,joyId=null,lookId=null,lookX=0,lookY=0,mouseDrag=false,keys=new Set(),frameTime=0,booted=false,doneShown=false,visualY=playerEye(s.x,s.z,world.level),manualToastAt=0;
const tr=(ru,en)=>settings.lang==='ru'?ru:en;
const nf=n=>Math.floor(Math.max(0,n)).toLocaleString(settings.lang==='ru'?'ru-RU':'en-US');
const fixed=(n,k=1)=>Number(n).toFixed(k);
const timefmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
const itemName=o=>settings.lang==='ru'?o.ru:o.name;
const itemDesc=o=>settings.lang==='ru'?o.ruDesc:o.desc;
const safe=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TXT={
 remaining:['ОСУШЕНО ОКЕАНА','OCEAN DRAINED'],credits:['КРЕДИТЫ','CREDITS'],mission:['МИССИЯ','MISSION'],equipment:['СНАРЯЖЕНИЕ','EQUIPMENT'],tank:['РЕЗЕРВУАР','RESERVOIR'],network:['СЕТЬ','NETWORK'],rateUnit:['ед/с','u/s'],workshop:['Мастерская','Workshop'],survey:['Карта','Survey'],transfer:['Перекачать','Transfer'],draw:['Набрать воду','Extract water'],controls:['WASD — движение · Мышь — обзор · F / ЛКМ — забор · R — перекачать · E — мастерская','WASD move · Mouse look · F / LMB draw · R transfer · E workshop'],touchLook:['Проведи по экрану для обзора','Drag to look']
};
function locale(){document.documentElement.lang=settings.lang;document.querySelectorAll('[data-i]').forEach(e=>{const pair=TXT[e.dataset.i];if(pair)e.textContent=tr(...pair)})}
function save(){storageSet(SAVE,serializeState(s));storageSet(CFG,JSON.stringify(settings))}
function clearInputs(){keys.clear();keyDraw=drawHeld=mouseDraw=mouseDrag=false;joyX=joyY=0;joyId=lookId=null;$('stick').style.transform='';$('extract').classList.remove('active')}
function toast(msg,kind=''){const el=document.createElement('div');el.className='toast '+kind;el.textContent=msg;$('notify').append(el);while($('notify').children.length>3)$('notify').firstChild.remove();setTimeout(()=>el.remove(),3100)}
let audioCtx=null,ambient=null,windGain=null,drawGain=null;
function audioInit(){if(!settings.sound||audioCtx)return;try{audioCtx=new AudioContext();let b=audioCtx.createBuffer(1,audioCtx.sampleRate*2,audioCtx.sampleRate),a=b.getChannelData(0),v=0;for(let i=0;i<a.length;i++){v=.72*v+(Math.random()*2-1)*.28;a[i]=v}const src=audioCtx.createBufferSource();src.buffer=b;src.loop=true;let lp=audioCtx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=360;windGain=audioCtx.createGain();windGain.gain.value=.037;src.connect(lp).connect(windGain).connect(audioCtx.destination);let hp=audioCtx.createBiquadFilter();hp.type='bandpass';hp.frequency.value=920;hp.Q.value=.6;drawGain=audioCtx.createGain();drawGain.gain.value=0;src.connect(hp).connect(drawGain).connect(audioCtx.destination);src.start();ambient=src}catch{}}
function updateAudio(isDrawing){if(!audioCtx)return;try{drawGain.gain.setTargetAtTime(settings.sound&&isDrawing&&!paused?.12:0,audioCtx.currentTime,.08);windGain.gain.setTargetAtTime(settings.sound&&!paused?.05:0,audioCtx.currentTime,.18)}catch{}}
function ping(freq=480){if(!settings.sound||!audioCtx)return;try{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=freq;g.gain.value=.035;g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.15);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.16)}catch{}}
function beginTransfer(){if(paused||transferTimer>0)return;if(s.tank<.005){toast(tr('Резервуар пуст','Reservoir is empty'));return}transferTimer=.9;drawHeld=mouseDraw=false;ping(240);toast(tr('Перекачка на орбитальный склад','Transfer to orbital depot'))}
function endTransfer(){const r=sell(s);if(r.ok){toast('+'+nf(r.earned)+' '+tr('кредитов','credits'),'gold');ping(690);world=status(s);save()}transferTimer=0;}
function updateMission(){
 let t,b,n=1;
 if(world.done){n=5;t=tr('Океан осушен','Ocean drained');b=tr('Исследуй открывшийся мир.','Explore the revealed world.')}
 else if(s.sold<1&&s.tank<175){t=tr('Первый образец','First sample');b=tr('Удерживай F или кнопку забора. Набери воду.','Hold F or the extraction button to fill the tank.')}
 else if(s.sold<1){t=tr('Отправь образец','Transfer a sample');b=tr('Нажми R, чтобы обменять воду на кредиты.','Press R to process water into credits.')}
 else if(s.owned.length<2){n=2;t=tr('Первое улучшение','First upgrade');b=tr('Собери 350 кредитов и купи вакуумную флягу в мастерской.','Earn 350 credits and buy the vacuum flask in Workshop.')}
 else if(s.owned.length<4){n=3;t=tr('Развивай оборудование','Scale up');b=tr('Увеличивай производительность. Уровень океана будет постепенно снижаться.','Increase flow. The ocean level will gradually fall.')}
 else if(!s.upgrades.auto){n=4;t=tr('Сеть насосов','Pump network');b=tr('Открой автоматизацию в мастерской. Насосы забирают воду из оставшихся впадин.','Unlock the pumping network to drain flooded basins automatically.')}
 else{n=5;t=tr('Осуши планету','Drain the planet');b=tr('Прокачай сеть и открывай новые острова и рельеф.','Upgrade the network while islands and seabed emerge.')}
 setText('missionNo',String(n).padStart(2,'0'));setText('missionTitle',t);setText('missionBody',b);
 const next=LANDMARKS.find(l=>!(world.emerged||[]).includes(l.id));const closest=LANDMARKS.filter(l=>(world.emerged||[]).includes(l.id)&&!s.discoveries.includes(l.id)).sort((a,b)=>dist(s.x,s.z,a.x,a.z)-dist(s.x,s.z,b.x,b.z))[0];
 setText('missionExtra',closest?tr('Объект: ','Site: ')+itemName(closest)+' · '+Math.round(dist(s.x,s.z,closest.x,closest.z))+' м':next?tr('Следующая суша: ','Next land: ')+itemName(next)+' · '+fixed(next.height,1)+' м':tr('Все объекты обнажены.','All landmarks exposed.'));
}
function updateHUD(force=false){
 const idx=TOOLS.findIndex(t=>t.id===s.tool),tool=TOOLS[idx]||TOOLS[0];
 setText('pct',fixed(world.percent,world.percent<1?3:2)+'%');$('oceanbar').style.width=world.percent+'%';setText('volume',nf(world.total-world.remaining)+' / '+nf(world.total)+' '+tr('ед.','u'));
 setText('level',tr('Уровень ','Level ')+fixed(world.level,Math.abs(world.level)<1?3:2)+' м');setText('money',nf(s.credits));
 setText('toolName',itemName(tool));setText('toolTier',String(idx+1).padStart(2,'0')+' / 10');
 setText('tankText',nf(s.tank)+' / '+nf(world.capacity));$('tankbar').style.width=clamp(s.tank/world.capacity*100,0,100)+'%';setText('rate',fixed(world.rate,world.rate%1?1:0));
 {const a=tr('СЕТЬ','NETWORK')+' <b>'+fixed(world.autoRate,0)+' '+tr('ед/с','u/s')+'</b>';if($('autoText').innerHTML!==a)$('autoText').innerHTML=a;}
 $('sell').classList.toggle('ready',s.tank>.01);$('extract').classList.toggle('active',working);
 const h=((s.yaw*180/Math.PI)%360+360)%360;let dirs=['N','NE','E','SE','S','SW','W','NW'];setText('heading',dirs[Math.round(h/45)%8]+' · '+String(Math.round(h)%360).padStart(3,'0')+'°');setText('position',Math.round(s.x)+', '+Math.round(s.z));
 const hit=intakeAt(s,world.level,idx),full=s.tank>=world.capacity-.01;
 $('crosshair').className=hit&&!full?'wet':'dry';
 $('aimHint').className='aim-hint '+(hit&&!full?'wet':'dry');
 setText('aimHint',world.done?tr('ПЛАНЕТА ОСУШЕНА','OCEAN DRAINED'):transferTimer>0?tr('ПЕРЕКАЧКА…','TRANSFERRING…'):full?tr('БАК ПОЛОН · R','TANK FULL · R'):hit?(working?tr('ЗАБОР ВОДЫ','EXTRACTING'):tr('ВОДОЗАБОР ГОТОВ','INTAKE READY')):tr('НАВЕДИСЬ НА ВОДУ','AIM AT WATER'));
 $('transferProgress').firstChild.style.width=transferTimer>0?(1-transferTimer/.9)*100+'%':'0';
 updateMission();
}
function head(title,sub){return '<div class="sheet-head"><div><div class="eyebrow">ABYSS / '+safe(tr('СИСТЕМЫ','SYSTEMS'))+'</div><h1>'+safe(title)+'</h1><p>'+safe(sub)+'</p></div><button class="close" data-action="close" aria-label="'+tr('Закрыть','Close')+'">×</button></div>'}
function openPanel(kind){clearInputs();paused=true;menu=kind;document.documentElement.classList.add('panel-open');document.body.classList.add('panel-open');if(document.pointerLockElement)document.exitPointerLock?.();$('modal').hidden=false;renderPanel()}
function closePanel(){paused=false;menu='';document.documentElement.classList.remove('panel-open');document.body.classList.remove('panel-open');$('modal').hidden=true;clearInputs();lastFrame=performance.now();canvas.focus({preventScroll:true})}
function renderPanel(){
 const el=$('sheet');el.className=menu==='pause'||menu==='win'||menu==='confirm'?'narrow':'';
 world=status(s);
 if(menu==='workshop'){
  const tools=TOOLS.map((t,i)=>{
   let have=s.owned.includes(t.id),active=s.tool===t.id,locked=i>0&&!s.owned.includes(TOOLS[i-1].id),can=!locked&&s.credits>=t.cost;
   return '<article class="shop-item '+(active?'active':locked?'locked':'')+'"><div class="shop-item-head"><span>T'+String(i+1).padStart(2,'0')+'</span><span>'+safe(active?tr('АКТИВНЫЙ','ACTIVE'):have?tr('КУПЛЕН','OWNED'):locked?tr('ЗАКРЫТО','LOCKED'):tr('ДОСТУПЕН','AVAILABLE'))+'</span></div><h3>'+safe(itemName(t))+'</h3><p>'+safe(itemDesc(t))+'</p><div class="item-stats"><span><b>'+nf(t.rate)+'</b> '+tr('ед/с','u/s')+'</span><span>'+tr('Бак','Tank')+' <b>'+nf(t.tank)+'</b></span></div><button '+(active||(!have&&!can)?'disabled ':'')+'data-action="'+(have?'equip':'buy')+'" data-id="'+t.id+'" class="'+(active?'equipped':'')+'">'+safe(active?tr('Экипировано','Equipped'):have?tr('Экипировать','Equip'):locked?tr('Нужен предыдущий','Previous tier needed'):tr('Купить · ','Buy · ')+nf(t.cost)+' ◇')+'</button></article>'
  }).join('');
  const ups=UPGRADES.map(u=>{const lv=s.upgrades[u.id]||0,price=upgradeCost(s,u.id),locked=u.id==='auto'&&!s.owned.includes('backpack');return '<article class="shop-item '+(locked?'locked':'')+'"><div class="shop-item-head"><span>'+tr('УРОВЕНЬ','LEVEL')+'</span><span>'+lv+'/'+u.max+'</span></div><h3>'+safe(itemName(u))+'</h3><p>'+safe(itemDesc(u))+'</p><button data-action="upgrade" data-id="'+u.id+'" '+(locked||!Number.isFinite(price)||s.credits<price?'disabled':'')+'>'+safe(locked?tr('Нужен ранец','Backpack required'):lv===u.max?tr('Максимум','Max level'):tr('Улучшить · ','Upgrade · ')+nf(price)+' ◇')+'</button></article>'}).join('');
  el.innerHTML=head(tr('Мастерская','Workshop'),tr('Зарабатывай за переработанную воду, а не просто за клики.','Earn credits from processed water, not clicks.'))+'<div class="cash-line">◇ '+nf(s.credits)+' '+tr('кредитов','credits')+' · '+tr('В баке ','In tank ')+nf(s.tank)+'</div><div class="section-cap">'+tr('Инструменты','Equipment')+'</div><div class="shop-grid">'+tools+'</div><div class="section-cap">'+tr('Инфраструктура','Infrastructure')+'</div><div class="shop-grid upgrade-grid">'+ups+'</div><p class="helptext">'+tr('Чем мощнее техника, тем быстрее заметно снижение единого уровня океана. Стационарная сеть работает даже на суше, пока ты активен в игре.','Stronger equipment lowers the single ocean waterline more quickly. The fixed network continues while exploring dry land, as long as you are playing.')+'</p>';
 }else if(menu==='survey'){
   el.innerHTML=head(tr('Батиметрическая карта','Bathymetric survey'),tr('Единый океан. Линия берега зависит от оставшегося объёма, а не от заданных этапов.','One ocean. Shoreline follows actual remaining volume, not preset stages.'))+'<div class="survey-layout"><div class="map-frame"><canvas id="map" width="600" height="600"></canvas><div class="map-legend"><span>● '+tr('Ты','You')+'</span><span style="color:#78cbea">■ '+tr('Вода','Water')+'</span><span style="color:#c5ab7f">■ '+tr('Суша','Land')+'</span></div></div><div><div class="eyebrow">'+tr('ОТКРЫТАЯ СУША','LAND REVEALED')+'</div><div class="map-stat">'+fixed(100*(1-world.floodedFraction),2)+'%</div><div class="helptext">'+tr('Текущий уровень: ','Waterline: ')+fixed(world.level,2)+' м · '+tr('Осушено ','Drained ')+fixed(world.percent,2)+'%</div><div class="section-cap">'+tr('Объекты исследования','Survey sites')+'</div><div class="site-list">'+LANDMARKS.map(l=>{const em=(world.emerged||[]).includes(l.id),seen=s.discoveries.includes(l.id);return '<div class="site-card"><strong>'+safe(itemName(l))+'</strong><span>'+safe(seen?tr('Исследован','Surveyed'):em?tr('На поверхности','Exposed'):tr('Под водой','Submerged'))+' · '+nf(dist(s.x,s.z,l.x,l.z))+' м · '+fixed(l.height,1)+' м</span></div>'}).join('')+'</div></div></div>';
   drawMap();
 }else if(menu==='pause'){
  el.innerHTML=head(tr('Пауза','Paused'),tr('Прогресс сохраняется на этом устройстве.','Progress is saved on this device.'))+'<div class="nav-buttons"><button data-action="close">'+tr('Продолжить','Resume')+' <span>ESC</span></button><button data-action="workshop">'+tr('Мастерская','Workshop')+' <span>E</span></button><button data-action="survey">'+tr('Карта планеты','Planet survey')+' <span>M</span></button></div><div class="section-cap">'+tr('Настройки','Settings')+'</div><div class="settings-row"><span>'+tr('Язык','Language')+'</span><button data-action="language">'+(settings.lang==='ru'?'Русский / EN':'English / RU')+'</button></div><div class="settings-row"><span>'+tr('Звуки океана','Ocean sounds')+'</span><button data-action="sound">'+(settings.sound?tr('Вкл','On'):tr('Выкл','Off'))+'</button></div><div class="settings-row"><span>'+tr('Рендер','Renderer')+'</span><button data-action="renderer">'+(fallback?tr('Совместимый','Compatible'):'WebGL 3D')+'</button></div><div class="settings-row"><span>'+tr('Время миссии','Mission time')+'</span><b>'+timefmt(world.elapsed)+'</b></div><div class="nav-buttons"><button data-action="confirm" class="destructive">'+tr('Новая игра','New game')+'</button></div><p class="helptext">'+tr('Вымышленная водная планета. Объём воды сжат до игрового масштаба, но снижение уровня рассчитывается по рельефу. Чёрная дыра — художественная оптическая модель.','Fictional ocean world. Water volume is compressed to a game scale, but the waterline is calculated from terrain. The black hole is an artistic optical model.')+'</p>';
 }else if(menu==='confirm'){
  el.innerHTML=head(tr('Начать заново?','Start again?'),tr('Это удалит только текущее сохранение ABYSS.','This resets the current ABYSS save only.'))+'<div class="nav-buttons"><button data-action="reset" class="destructive">'+tr('Сбросить и начать','Reset and start')+'</button><button data-action="pause">'+tr('Отмена','Cancel')+'</button></div>';
 }else if(menu==='win'){
  el.innerHTML=head(tr('Миссия завершена','Mission completed'),tr('Вода перенесена на орбитальный склад.','Water transferred to an orbital depot.'))+'<div class="victory">100%</div><p class="helptext">'+tr('Время: ','Time: ')+timefmt(s.elapsed)+' · '+tr('Исследовано ','Surveyed ')+s.discoveries.length+'/'+LANDMARKS.length+'</p><div class="nav-buttons"><button data-action="close">'+tr('Исследовать сухую планету','Explore the drained world')+'</button><button data-action="survey">'+tr('Посмотреть карту','View map')+'</button></div>';
 }
}
function drawMap(){
 const c=$('map');if(!c)return;const g=c.getContext('2d'),N=200,m=document.createElement('canvas');m.width=m.height=N;const ctx=m.getContext('2d'),im=ctx.createImageData(N,N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i/N-.5)*WORLD_SPAN,z=(.5-j/N)*WORLD_SPAN,h=terrainHeight(x,z),d=world.level-h,a=(j*N+i)*4;
  if(d>0){let f=clamp(d/100,0,1);im.data[a]=12+Math.round((1-f)*26);im.data[a+1]=39+Math.round((1-f)*93);im.data[a+2]=70+Math.round((1-f)*99)}
  else {let f=clamp((h+110)/108,0,1);im.data[a]=Math.round(68+f*104);im.data[a+1]=Math.round(70+f*82);im.data[a+2]=Math.round(68+f*47)}
  if(Math.abs((h+110)%5)<.33){im.data[a]+=13;im.data[a+1]+=13;im.data[a+2]+=13} im.data[a+3]=255;
 }
 ctx.putImageData(im,0,0);g.imageSmoothingEnabled=true;g.drawImage(m,0,0,c.width,c.height);
 const px=x=>(wrap(x)/WORLD_SPAN+.5)*c.width,pz=z=>(.5-wrap(z)/WORLD_SPAN)*c.height;
 for(let i=1;i<8;i++){g.strokeStyle='#c1e4fa24';g.beginPath();g.moveTo(i*c.width/8,0);g.lineTo(i*c.width/8,c.height);g.stroke();g.beginPath();g.moveTo(0,i*c.height/8);g.lineTo(c.width,i*c.height/8);g.stroke()}
 for(const l of LANDMARKS){const em=(world.emerged||[]).includes(l.id);g.strokeStyle=em?'#ffe0a6':'#a9d6e5';g.lineWidth=2;g.strokeRect(px(l.x)-5,pz(l.z)-5,10,10);g.fillStyle=em?'#ffe0a6':'#d7eaf2';g.font='11px sans-serif';g.fillText(itemName(l),px(l.x)+9,pz(l.z)-7)}
 g.fillStyle='#e5ffff';g.beginPath();g.arc(px(s.x),pz(s.z),5,0,2*Math.PI);g.fill();g.save();g.translate(px(s.x),pz(s.z));g.rotate(s.yaw);g.strokeStyle='#e5ffff';g.lineWidth=2;g.beginPath();g.moveTo(0,-8);g.lineTo(0,-21);g.stroke();g.restore();
}
$('sheet').addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;const a=b.dataset.action,id=b.dataset.id;if(a==='close'){closePanel();return}if(['pause','survey','workshop','confirm'].includes(a)){menu=a;renderPanel();return}if(a==='language'){settings.lang=settings.lang==='ru'?'en':'ru';locale();save();updateHUD(true);renderPanel();return}if(a==='sound'){settings.sound=!settings.sound;if(settings.sound)audioInit();updateAudio(false);save();renderPanel();return}if(a==='renderer'){const target=!fallback;settings.quality=target?'compat':'auto';save();loadRenderer(target).then(renderPanel);return}if(a==='reset'){s=fresh();world=status(s);visualY=playerEye(s.x,s.z,world.level);transferTimer=0;doneShown=false;save();closePanel();updateHUD(true);toast(tr('Новая экспедиция','New expedition'));return}
 let r=a==='buy'?buyTool(s,id):a==='equip'?equipTool(s,id):a==='upgrade'?buyUpgrade(s,id):null;
 if(r){if(r.ok){ping(730);save();toast(tr('Оборудование обновлено','Equipment updated'),'gold');const prev=elScroll();renderPanel();$('sheet').scrollTop=prev;updateHUD(true)}else toast(r.reason==='tank-full'?tr('Сначала освободи резервуар','Empty the tank first'):tr('Пока недоступно','Not available yet'))}
});
function elScroll(){return $('sheet').scrollTop}
$('workshop').addEventListener('click',()=>openPanel('workshop'));$('survey').addEventListener('click',()=>openPanel('survey'));$('pause').addEventListener('click',()=>openPanel('pause'));$('sell').addEventListener('click',beginTransfer);
$('extract').addEventListener('pointerdown',e=>{if(paused)return;e.preventDefault();audioInit();drawHeld=true;e.currentTarget.setPointerCapture?.(e.pointerId)});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('extract').addEventListener(ev,()=>{drawHeld=false});
$('extract').addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();drawHeld=true}});$('extract').addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')drawHeld=false});
window.addEventListener('keydown',e=>{if(e.repeat&&['KeyE','KeyM','KeyR','Escape','KeyP'].includes(e.code))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyF','KeyR','KeyE','KeyM','KeyP','Escape','Space'].includes(e.code)&&!e.target.closest?.('button'))e.preventDefault();
 if(e.code==='Escape'){if(paused)closePanel();else openPanel('pause');return}if(paused)return;
 if(e.code==='KeyE'){openPanel('workshop');return}if(e.code==='KeyM'){openPanel('survey');return}if(e.code==='KeyP'){openPanel('pause');return}if(e.code==='KeyR'){beginTransfer();return}keys.add(e.code);if(e.code==='KeyF'||(e.code==='Space'&&e.target===canvas)){audioInit();keyDraw=true}
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyF'||e.code==='Space')keyDraw=false});window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInputs();save();lastFrame=performance.now();updateAudio(false)}});window.addEventListener('pagehide',save);
document.addEventListener('contextmenu',e=>{if(e.target===canvas)e.preventDefault()}); 
function rotate(dx,dy){s.yaw=wrapAngle(s.yaw-dx*.004);s.pitch=clamp(s.pitch-dy*.004,-1.25,1.07)}
function wrapAngle(a){return ((a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI}
function bindCanvas(c){c.addEventListener('pointerdown',e=>{if(paused)return;audioInit();c.focus({preventScroll:true});e.preventDefault();lookId=e.pointerId;lookX=e.clientX;lookY=e.clientY;
 if(e.pointerType==='touch'){c.setPointerCapture?.(e.pointerId);return}
 mouseDrag=true;if(e.button===0){mouseDraw=true;try{const p=c.requestPointerLock?.();p?.catch?.(()=>{})}catch{}}c.setPointerCapture?.(e.pointerId);
 });c.addEventListener('pointermove',e=>{if(paused)return;if(document.pointerLockElement===c){rotate(e.movementX,e.movementY);return}if(lookId===e.pointerId){rotate(e.clientX-lookX,e.clientY-lookY);lookX=e.clientX;lookY=e.clientY}});
 for(let ev of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(ev,e=>{if(lookId===e.pointerId||e.pointerType==='mouse'){lookId=null;mouseDrag=mouseDraw=false}});
 if(!('PointerEvent' in window)){let touchId=null,tx=0,ty=0;c.addEventListener('touchstart',e=>{if(paused)return;const t=e.changedTouches[0];touchId=t.identifier;tx=t.clientX;ty=t.clientY;e.preventDefault();audioInit()},{passive:false});c.addEventListener('touchmove',e=>{const t=[...e.touches].find(t=>t.identifier===touchId);if(t&&!paused){e.preventDefault();rotate(t.clientX-tx,t.clientY-ty);tx=t.clientX;ty=t.clientY}},{passive:false});c.addEventListener('touchend',()=>touchId=null);c.addEventListener('touchcancel',()=>touchId=null)}
 c.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!fallback){loadRenderer(true);toast(tr('Включён совместимый режим','Switched to compatible renderer'))}});
}
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement){mouseDraw=false;mouseDrag=false}});
const joy=$('joystick');const joyMove=e=>{const r=joy.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,lim=r.width*.35,d=Math.max(lim,Math.hypot(dx,dy));joyX=dx/d;joyY=-dy/d;$('stick').style.transform='translate('+joyX*lim+'px,'+-joyY*lim+'px)'};
joy.addEventListener('pointerdown',e=>{if(paused)return;e.preventDefault();audioInit();joyId=e.pointerId;joy.setPointerCapture?.(e.pointerId);joyMove(e)});joy.addEventListener('pointermove',e=>{if(joyId===e.pointerId)joyMove(e)});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(evt,e=>{if(joyId===e.pointerId){joyId=null;joyX=joyY=0;$('stick').style.transform=''}});
let lastTouch=null;
if(!('PointerEvent' in window)){
 joy.addEventListener('touchstart',e=>{e.preventDefault();joyMove(e.changedTouches[0]);lastTouch=e.changedTouches[0].identifier},{passive:false});
 joy.addEventListener('touchmove',e=>{e.preventDefault();let t=[...e.touches].find(t=>t.identifier===lastTouch);if(t)joyMove(t)},{passive:false});
 joy.addEventListener('touchend',()=>{joyX=joyY=0;$('stick').style.transform=''});
 $('extract').addEventListener('touchstart',e=>{e.preventDefault();audioInit();drawHeld=true},{passive:false});$('extract').addEventListener('touchend',()=>drawHeld=false);
}
window.addEventListener('resize',()=>scene?.resize?.());window.addEventListener('orientationchange',()=>{clearInputs();setTimeout(()=>scene?.resize?.(),100)});
let rendering=false;
async function loadRenderer(preferCompat=false){
 if(rendering)return;rendering=true;try{scene?.dispose?.()}catch{}scene=null;
 // A failed WebGL binding means a new canvas is needed before the 2D context.
 let next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;bindCanvas(canvas);
 try{
  if(preferCompat)throw new Error('Compatibility selected');
  const m=await import('./scene.mjs');scene=new m.OceanScene(canvas);fallback=false;
 }catch(err){
  console.warn('Primary renderer unavailable; using software',err?.message);
  next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;bindCanvas(canvas);
  const m=await import('./compat.mjs');scene=new m.OceanScene(canvas);fallback=true;
 }
 scene.resize();document.body.classList.toggle('compat-mode',fallback);lastRender=0;rendering=false;
}
function loop(now){
 requestAnimationFrame(loop);
 const dt=Math.min(1,Math.max(0,(now-lastFrame)/1000));lastFrame=now;if(!scene||rendering)return;
 let idx=TOOLS.findIndex(t=>t.id===s.tool),hit=intakeAt(s,world.level,idx);
 if(transferTimer>0&&!document.hidden){transferTimer-=dt;if(transferTimer<=0){endTransfer();if(paused&&menu==='workshop'){const pos=elScroll();renderPanel();$('sheet').scrollTop=pos}}}
 if(!paused&&!document.hidden){
  let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+joyY,
  r=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+joyX;
  movePlayer(s,f,r,Math.min(.25,dt),world.level,keys.has('ShiftLeft')||keys.has('ShiftRight'));
  hit=intakeAt(s,world.level,idx);const requested=keyDraw||drawHeld||mouseDraw;
  const event=tick(s,dt,{drawing:requested&&transferTimer<=0,wet:!!hit,refine:false});
  working=event.drawn>0;if(event.drawn>0||event.auto>0||now-lastHUD>100)world=status(s);
  if(working&&now-manualToastAt>1200){manualToastAt=now;}
  if(event.auto>0&&now-autoToast>18000){autoToast=now;toast(tr('Сеть глубинных насосов работает','Subsea network active'))}
  for(const l of LANDMARKS)if(!s.discoveries.includes(l.id)&&(world.emerged||[]).includes(l.id)&&dist(s.x,s.z,l.x,l.z)<18){s.discoveries.push(l.id);toast(tr('Обнаружено: ','Discovered: ')+itemName(l),'gold');ping(820);save()}
  if(world.done&&!doneShown){doneShown=true;if(s.tank>0)sell(s);save();toast(tr('Миссия завершена!','Mission completed!'),'gold');setTimeout(()=>{if(!paused)openPanel('win')},750)}
  frameTime+=dt;
 }else{working=false;frameTime+=dt*.3}
 const targetY=playerEye(s.x,s.z,world.level);visualY+=(targetY-visualY)*Math.min(1,dt*9);
 if(now-lastRender>=(paused?400:fallback?80:0)){lastRender=now;try{scene.render({x:s.x,z:s.z,y:visualY,yaw:s.yaw,pitch:s.pitch,level:world.level,time:frameTime,tool:s.tool,working,amount:s.tank,capacity:world.capacity,finished:world.done,intake:hit,autoRate:world.autoRate})}
 catch(err){console.error('Render error',err?.message);if(!fallback)loadRenderer(true);else{scene=null;$('load').hidden=false;setText('loadText',tr('Рендерер недоступен. Обнови страницу.','Renderer unavailable. Reload the page.'));}}}
 if(now-lastHUD>100){lastHUD=now;updateHUD();updateAudio(working)}
 if(now-lastSaved>4500){lastSaved=now;save()}
}
locale();updateHUD(true);
(async()=>{try{await loadRenderer(settings.quality==='compat');$('load').hidden=true;booted=true;toast(tr('Экспедиция начата · F — набор воды','Mission started · F to extract water'));requestAnimationFrame(loop)}
 catch(err){console.error('Boot error',err?.message);setText('loadText',tr('Не удалось запустить 3D. Обнови страницу.','Unable to initialize 3D. Reload the page.'));}})();
