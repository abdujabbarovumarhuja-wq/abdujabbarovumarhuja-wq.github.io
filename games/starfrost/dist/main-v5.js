import {TOOLS, GRID_W, GRID_H, UPGRADES, createGame, restoreGame, tickGame, beginUse, applyImpact, sampleCold, purchase, equip, refill, getStatus} from './sim-v5.js';
import {isPlatform, surfaceSafe, canStand, WALK_COLD_THRESHOLD} from './solar-walk-v5.js';
import {SolarAudio} from './solar-audio.js';

const $=id=>document.getElementById(id), panel=$('panel'), overlay=$('overlay');
let world=$('world'), compatibility=false;
// Preview sessions must never share production campaign or older test saves.
const previewSuffix=location.hostname==='127.0.0.1'?'.preview-final':'';
const KEY='starfrost.direct-contact.v5'+previewSuffix, PREF='starfrost.whole-star.prefs.v3'+previewSuffix;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
let cfg={language:'ru',quality:'auto',muted:false,sensitivity:1,hints:true};
try{const p=JSON.parse(localStorage.getItem(PREF));if(p&&typeof p==='object'){cfg.language=p.language==='en'?'en':'ru';cfg.quality=['low','auto','high'].includes(p.quality)?p.quality:'auto';cfg.muted=p.muted===true;cfg.hints=p.hints!==false;cfg.sensitivity=clamp(Number(p.sensitivity)||1,.5,2)}}catch{}
let game,savedPlayer=null;
try{const raw=JSON.parse(localStorage.getItem(KEY)||'null');game=restoreGame(raw?.game||raw);if(game&&raw?.player)savedPlayer=raw.player;}catch{}
// V5 uses a separate fine contact grid; prior broad-area V4 saves are retained unchanged.
game=game||createGame();
let status=getStatus(game), scene, screen='', tab='tools', hasStarted=false, pausedByVisibility=false, startedAt=performance.now(), previous=startedAt, saveClock=0, hudClock=0, effectClock=0, flowClock=0, rewardClock=0, rewardPending=0, lastCooling=0, heatWarningTime=-999, lastNotice=0, noticeTimer=0, lastErrorReason='', lastWalkWarn=-99999, active=false, firing=false, pendingFire=false, finishedShown=false, finishDelay=-1, player={x:0,z:0,y:2,u:.5,v:.5,yaw:0,pitch:0}, lastAim=null;
const keys=new Set(), input={moveX:0,moveY:0,lookX:0,lookY:0,jump:false,sprint:false}, movement={x:0,y:0};
let joyPointer=null, lookPointer=null, lookLast=null, desktopDrag=false, usingTouch=false;
const isTouch=()=>usingTouch||matchMedia('(pointer:coarse), (max-width:800px), (max-height:500px) and (max-width:1100px)').matches;
const audio=new SolarAudio();
audio.setMuted(cfg.muted);
const STR={
 ru:{credits:'КРЕДИТЫ',field:'ЭКСПЕДИЦИЯ',coolant:'ОХЛАДИТЕЛЬ',heat:'НАГРЕВ',elapsed:'ВРЕМЯ',move:'Ходьба',cool:'Тушить',refill:'Заправка',shop:'Мастерская',units:'ЕД.',zone:'СОЛНЕЧНАЯ ПОВЕРХНОСТЬ',starProgress:'звезды охлаждено',thermal:'Температура',aim:'Охлади дорогу за краем платформы',hot:'РАСКАЛЁННАЯ ПОВЕРХНОСТЬ',cooled:'ЛЁД · ОХЛАЖДЕНО',outRange:'Вне дальности',inRange:'В радиусе',base:'Криобаза · мастерская',startTitle:'Первая капля',startText:'Прицел уже направлен за край. Удерживай ЛКМ: лёд появляется только там, куда попала вода. R — заправка.',startTouch:'Удерживай кнопку-каплю. Туши прямо перед собой, пока не получится сплошная голубая дорожка.',finishTitle:'Солнце погашено',finishText:'Миссия завершена. Теперь вся звезда остыла.',coolTitle:'Погаси всю звезду',automation:'Автодроны',none:'нет',shopTitle:'Криомастерская',shopDesc:'Охлаждай поверхность, получай кредиты за каждое физическое попадание, затем покупай новые инструменты.',tools:'Инструменты',upgrades:'Улучшения',buy:'Купить',equipped:'В руках',equip:'Взять',owned:'Открыт',available:'Доступно',locked:'Закрыт',need:'Не хватает',max:'Макс.',lvl:'УР.',power:'мощность',range:'дальность',area:'охват',unitsPerSecond:'ед/с',refilling:'Заправка',refilled:'Бак полон',full:'Охладитель уже полон',empty:'Охладитель кончился. R — заправка.',emptyTouch:'Охладитель кончился. Нажми «Заправка».',overheat:'Перегрев. Сделай паузу, чтобы остыть.',rescue:'Сработала система спасения. Теплозащита восстановлена.',rangeWarn:'Подойди ближе к поверхности.',noTarget:'Охладитель улетел мимо поверхности.',cooldown:'Инструмент перезаряжается',mapTitle:'Тепловая карта солнца',mapDesc:'Это непрерывная поверхность одной большой звезды. Голубые области — охлаждённые. Светлая метка — твоё положение. Ходи по платформе и охлаждённой корке, прокладывая путь по единой сфере.',current:'Твоё положение',cleared:'Охлаждено',continue:'Продолжить',pause:'Экспедиция на паузе',time:'Время в миссии',resume:'Вернуться в игру',settings:'Настройки',reset:'Начать новую игру',resetTitle:'Новая экспедиция?',resetText:'Прогресс Solar Contact будет удалён. Предыдущая версия игры не изменится.',cancel:'Отмена',lang:'Язык',sound:'Звук',quality:'Качество графики',low:'Низкое',auto:'Авто',high:'Высокое',sens:'Чувствительность взгляда',hints:'Подсказки',on:'Вкл.',off:'Выкл.',save:'Сохранено на этом устройстве',shopHint:'U — открыть мастерскую',bucketGuide:'Веди струю по горячей кромке, соединяй ледяные следы, копи на напорный шланг.',moneyNotice:'Новый инструмент доступен в мастерской!',finish:'ЭКСПЕДИЦИЯ ЗАВЕРШЕНА',finishMsg:'Остывшая звезда покоится под звёздным небом. Первая капля запустила цепь охлаждения.',finishTime:'Время экспедиции',finishEarn:'Заработано кредитов',finishVents:'Охлаждённых участков',finishTools:'Инструментов открыто',newRun:'Новая экспедиция',close:'Закрыть',desktopGuide:'Нажми на мир, чтобы захватить обзор · Esc — отпустить',error:'Не удалось загрузить 3D. Попробуй перезапустить или другой браузер.',retry:'Перезагрузить',stats:'СТАТУС',lat:'ШИРОТА',lon:'ДОЛГОТА',mapHot:'РАСКАЛЕНО',mapCold:'БЕЗОПАСНАЯ КОРКА',star:'Солнце',surface:'ПОВЕРХНОСТЬ',frozen:'ТЕРМОСТАБИЛЬНО',air:'СВОБОДНОЕ ПРОСТРАНСТВО',explore:'Направляй струю на границу льда. Улучшай инструменты и сеть физически падающих капель.'},
 en:{credits:'CREDITS',field:'EXPEDITION',coolant:'COOLANT',heat:'SUIT HEAT',elapsed:'TIME',move:'Move',cool:'Cool',refill:'Refill',shop:'Workshop',units:'UNITS',zone:'SOLAR SURFACE',starProgress:'stellar cooling',thermal:'Surface temperature',aim:'Throw water onto the surface',hot:'MOLTEN SURFACE',cooled:'FROZEN SURFACE',outRange:'Out of range',inRange:'In range',base:'Cryo base · workshop',startTitle:'The first drop',startText:'Aim is set beyond the edge. Hold LMB: only actual water contacts cool the surface. R to refill.',startTouch:'Hold the droplet button. Cool the ground directly in front until a continuous blue path forms.',finishTitle:'Sun extinguished',finishText:'Mission complete. Your entire star has cooled.',coolTitle:'Extinguish the whole star',automation:'Drones',none:'none',shopTitle:'Cryo workshop',shopDesc:'Cool the surface, earn credits for physical impacts, and buy stronger tools.',tools:'Tools',upgrades:'Upgrades',buy:'Buy',equipped:'Equipped',equip:'Equip',owned:'Owned',available:'Available',locked:'Locked',need:'Missing',max:'Max',lvl:'LV.',power:'power',range:'range',area:'coverage',unitsPerSecond:'units/s',refilling:'Refilling',refilled:'Tank full',full:'Coolant tank is full',empty:'Coolant depleted. Press R to refill.',emptyTouch:'Coolant depleted. Tap Refill.',overheat:'Suit overheated. Take a break to cool down.',rescue:'Rescue system activated. Suit restored.',rangeWarn:'Move closer to the surface.',noTarget:'Coolant missed the surface.',cooldown:'Tool recharging',mapTitle:'Whole-star thermal map',mapDesc:'This is the continuous surface of one giant star. Blue areas are cooled. The white marker is your position. Walk only on the deck and stable cooled crust, across one continuous globe.',current:'Your position',cleared:'Cooled',continue:'Continue',pause:'Expedition paused',time:'Mission time',resume:'Return to surface',settings:'Settings',reset:'Start a new game',resetTitle:'New expedition?',resetText:'Your Solar Contact progress will be deleted. Previous versions remain intact.',cancel:'Cancel',lang:'Language',sound:'Sound',quality:'Graphics quality',low:'Low',auto:'Auto',high:'High',sens:'Look sensitivity',hints:'Hints',on:'On',off:'Off',save:'Saved on this device',shopHint:'U — open workshop',bucketGuide:'Sweep water along the hot border, connect the ice trail, and save for a pressure lance.',moneyNotice:'A new tool is available!',finish:'EXPEDITION COMPLETE',finishMsg:'A frozen star rests beneath the night sky. A single drop started a chain of cooling.',finishTime:'Expedition time',finishEarn:'Credits earned',finishVents:'Surface patches cooled',finishTools:'Tools unlocked',newRun:'New expedition',close:'Close',desktopGuide:'Click the world to capture mouse · Esc to release',error:'Failed to initialize 3D. Try reloading or another browser.',retry:'Reload',stats:'STATUS',lat:'LATITUDE',lon:'LONGITUDE',mapHot:'MOLTEN',mapCold:'SAFE CRUST',star:'The Sun',surface:'STELLAR SURFACE',frozen:'STABILIZED',air:'OPEN SPACE',explore:'Aim at the ice border. Stronger tools and physical drone drops extend your path.'}
};
Object.assign(STR.ru,{deck:'ПОСАДОЧНАЯ ПЛАТФОРМА',walkable:'ЛЕДЯНАЯ КОРКА · БЕЗОПАСНО',unsafe:'ПЛАЗМА · ПРОХОД ЗАКРЫТ',blocked:'Горячая поверхность! Сначала охлади её водой.',deep:'Глубинный нагрев',deckGuide:'Платформа безопасна. Создай голубую дорожку за её краем.'});
Object.assign(STR.en,{deck:'LANDING PLATFORM',walkable:'ICE CRUST · SAFE',unsafe:'PLASMA · KEEP OFF',blocked:'Hot surface! Cool it before walking there.',deep:'Deep heat',deckGuide:'The deck is safe. Create a blue path beyond its edge.'});
const tr=k=>STR[cfg.language][k]||k;
const compatibilityText=()=>cfg.language==='ru'?'РЕЖИМ СОВМЕСТИМОСТИ':'COMPATIBILITY GRAPHICS';
const label=o=>o?.[cfg.language]??'';
const desc=o=>o?.[cfg.language==='ru'?'descRu':'descEn']??'';
function amount(n){return Math.max(0,Math.floor(Number(n)||0)).toLocaleString(cfg.language==='ru'?'ru-RU':'en-US')}
function pct(n){const v=clamp(Number(n)||0,0,100);return v.toFixed(v>0&&v<.1?3:v>0&&v<10?2:1)+'%'}
function setText(id,str){let a=$(id);if(a&&a.textContent!==str)a.textContent=str;}
function bar(id,ratio){$(id).style.width=clamp(ratio,0,100)+'%'}
function fmtTime(s){const n=Math.max(0,s|0);return (Math.floor(n/60)).toString().padStart(2,'0')+':'+(n%60).toString().padStart(2,'0')}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const icons={
 bucket:'<path d="M4 8h16l-2 13H6ZM7 8V5a5 5 0 1 1 10 0v3M7 13c3-2 7 2 10 0"/>',
 lance:'<path d="M3 18 15 6l3 3-12 12-3-3ZM15 6l3-3 3 3-3 3M2 21l2-2M18 3l3 3"/><path d="m20 2 3 0M23 5l-1-1"/>',
 foam:'<path d="M3 18l6-8 4 3-6 8-4-3ZM10 10l5-6 5 4-6 5M17 2l4 2M20 13l3 2"/>',
 gel:'<path d="M3 19l4-8 4 2-3 8H4ZM11 13l3-8h5l2 5-8 6M17 6v4M5 8l3-2 1 4"/>',
 drill:'<path d="M3 9h13l4 3-4 3H3ZM6 15v6h4l3-6M16 9l3-2 2 2-2 3 3 3-3 2-3-2"/>',
 siphon:'<path d="M4 6h8l4-4 4 4-4 4v5l-4 3H5ZM8 10v5M15 6l5 1M17 3l4 2"/>',
 pulse:'<path d="M3 9h14l4 3-4 3H3ZM6 15v6h5l2-6M7 11h3M14 11h2M19 5l2 2M19 19l2-2"/>',
 projector:'<path d="M2 9h9l4-4h5v14h-5l-4-4H2ZM6 15v5h4l2-5M20 7l3-2M20 17l3 2"/>',
 mortar:'<path d="M4 13h9l5-9 4 3-7 12H4ZM8 19l-2 3M18 4l-3 1M10 9v4"/>',
 core:'<path d="M3 7h15l4 5-4 5H3ZM7 17v5h5l1-5M6 12h4M13 10v4M19 8v8"/>',
 tank:'<rect x="7" y="4" width="10" height="18" rx="4"/><path d="M10 4V2h4v2M10 13h4"/>',
 pump:'<path d="M2 12h5l4-7 3 14 3-7h5M7 3v3M17 18v3"/>',
 shield:'<path d="M12 2 3 6v7c0 4 5 8 9 10 4-2 9-6 9-10V6Z"/><path d="m8 12 3 3 5-6"/>',
 drone:'<path d="m12 8-4 4 4 4 4-4ZM8 12H3m13 0h5M5 7v10m14-10v10M12 8V4"/>'
};
function icon(id){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[id]||icons.bucket)+'</svg>'}
let hotbarSig='',lastImpactMarker=0;
function renderHotbar(){const sig=status.tools.join(',')+':'+status.equipped;if(sig===hotbarSig)return;hotbarSig=sig;
 $('hotbar').innerHTML=status.tools.slice(-8).map((id,i)=>{const tool=TOOLS.find(t=>t.id===id);return '<button class="slot'+(id===status.equipped?' selected':'')+'" data-equip="'+id+'" title="'+esc(label(tool))+'" aria-label="'+esc(label(tool))+'"><kbd>'+((i+1)%10)+'</kbd>'+icon(id)+'</button>'}).join('');
 $('hotbar').querySelectorAll('[data-equip]').forEach(b=>b.addEventListener('click',()=>doEquip(b.dataset.equip)));
}
function refreshHud(immediate=false){status=getStatus(game);setText('sectorCode',isPlatform(currentUV().u,currentUV().v)?tr('deck'):tr('zone'));setText('sectorName',tr('star'));bar('starBar',status.progress);setText('starProgress',pct(status.progress)+' · '+tr('starProgress'));setText('credits',amount(status.credits));
 setText('fieldProgress',cfg.language==='ru'?'Вся поверхность':'Entire surface');setText('fieldPct',pct(status.progress));bar('fieldBar',status.progress);
 const early=game.manualCooled<=0;setText('objectiveTitle',status.finished?tr('finishTitle'):early?tr('startTitle'):tr('coolTitle'));
 setText('objectiveText',status.finished?tr('finishText'):early?(isTouch()?tr('startTouch'):tr('startText')):(!game.tools.includes('lance')?tr('bucketGuide'):tr('explore')));
 setText('waterVal',Math.ceil(status.water)+'/'+Math.ceil(status.maxWater));bar('waterBar',status.water/status.maxWater*100);setText('heatVal',Math.round(status.heat)+'%');bar('heatBar',status.heat);$('danger').style.opacity=clamp((status.heat-64)/48,0,.85);
 setText('timeVal',fmtTime(status.elapsed));setText('automationTxt',status.refillTime>0?tr('refilling')+' · '+status.refillTime.toFixed(1)+'s':tr('automation')+': '+(status.upgrades.drone||tr('none')));
 const tool=status.tool;if(tool){if($('toolIcon').dataset.id!==tool.id){$('toolIcon').innerHTML=icon(tool.id);$('toolIcon').dataset.id=tool.id;}setText('toolRank','MK. '+String(TOOLS.indexOf(tool)+1).padStart(2,'0')+' · '+(tool.cooldown>0?'PULSE':'FLOW'));setText('toolName',label(tool));setText('toolStats',tool.range+' m · '+tool.contactCount+' '+(cfg.language==='ru'?'капель/импульс':'drops/pulse'));setText('toolAmmo',status.refillTime>0?'…':Math.ceil(status.water).toString());}
 const nextTool=status.toolsCatalog.find(t=>!t.owned&&t.available);const newTool=status.toolsCatalog.some(t=>!t.owned&&t.available&&t.price<=status.credits);$('nextUpgrade').hidden=!nextTool;if(nextTool){setText('nextUpgradeName',label(nextTool));setText('nextUpgradeCost',amount(status.credits)+' / '+amount(nextTool.price));bar('nextUpgradeBar',status.credits/nextTool.price*100);}
 $('shopBtn').classList.toggle('available',newTool);$('refillBtn').disabled=status.refillTime>0||status.finished;$('refillBtn').classList.toggle('active',status.refillTime>0);
 renderHotbar();if(scene)scene.setState(game);
}
function localize(){document.documentElement.lang=cfg.language;$('compatBadge').textContent=compatibilityText();$('compatBadge').hidden=!compatibility;document.querySelectorAll('[data-i]').forEach(e=>{e.textContent=tr(e.dataset.i)});if(scene?.setLanguage)scene.setLanguage(cfg.language);refreshHud(true);}
function save(){if(!scene)return;try{const p=scene.getPlayer?.()||player;localStorage.setItem(KEY,JSON.stringify({game,player:{...p}}));}catch{}}
function savePrefs(){try{localStorage.setItem(PREF,JSON.stringify(cfg));}catch{}}
function release(){keys.clear();movement.x=movement.y=0;input.lookX=input.lookY=0;input.jump=false;input.sprint=false;firing=false;pendingFire=false;flowClock=0;desktopDrag=false;joyPointer=lookPointer=null;usePointer=null;lookLast=null;$('stick').style.transform='none';$('mobileUse').classList.remove('active');}
function unlockAudio(){audio.unlock().catch(()=>{});scene?.enableAudio?.();}
function exitLock(){try{if(document.pointerLockElement===world)document.exitPointerLock();}catch{}}
function notify(msg,warning=false,duration=2500){const now=performance.now();if(now-lastNotice<350&&$('centerNotice').textContent===msg)return;lastNotice=now;const e=$('centerNotice');e.textContent=msg;e.classList.toggle('warn',warning);e.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{e.hidden=true},duration);}
function errorNotice(reason){const now=performance.now();if(now-lastCooling<240&&lastErrorReason===reason)return;if(reason==='cooldown'||reason==='refilling')return;if(reason===lastErrorReason&&now-lastNotice<2300)return;lastErrorReason=reason;
 const map={range:'rangeWarn',noTarget:'noTarget',platform:'deckGuide',empty:isTouch()?'emptyTouch':'empty',overheat:'overheat',cooled:'cooled',full:'full',funds:'need',locked:'locked',max:'max',finished:'finishTitle'};
 if(map[reason])notify(tr(map[reason]),!['cooled','full'].includes(reason),1700);
}
function feed(msg,cyan=false){const e=document.createElement('div');e.className='reward';e.textContent=msg;if(cyan){e.style.color='var(--cyan)';e.style.borderLeftColor='var(--cyan)';}$('feed').prepend(e);while($('feed').children.length>3)$('feed').lastElementChild.remove();setTimeout(()=>e.remove(),3400);}
function flushReward(){if(rewardPending>=1){feed('+ '+amount(rewardPending)+' CR');rewardPending=0;rewardClock=0;}}
function events(list){for(const e of list||[]){switch(e.type){
 case 'cool':case 'droneCool':rewardPending+=(e.credits||0);break;
 case 'purchase':audio.cue('purchase');save();break;
 case 'equip':audio.cue('equip');save();break;
 case 'refillStart':notify(tr('refilling')+' · '+e.seconds.toFixed(1)+' s');audio.cue('refill');scene?.triggerRefill?.();save();break;
 case 'refillComplete':notify(tr('refilled'));audio.cue('refillComplete');save();break;
 case 'overheat':notify(tr('rescue')+(e.creditsLost?' −'+amount(e.creditsLost)+' CR':''),true,4000);audio.cue('rescue');save();break;
 case 'finished':audio.cue('finished');save();break;
 }}}
function doEquip(id){const r=equip(game,id);if(r.ok){events(r.events);refreshHud(true);}else errorNotice(r.reason);}
function doRefill(){const r=refill(game);if(r.ok){events(r.events);refreshHud(true);}else errorNotice(r.reason);}
function doBuy(id){const r=purchase(game,id);if(r.ok){events(r.events);refreshHud(true);renderPanel();}else errorNotice(r.reason);}
function currentUV(p=player){return {u:Number.isFinite(p?.u)?((p.u%1+1)%1):.5,v:Number.isFinite(p?.v)?clamp(p.v,0,1):.5};}
function updateAim(){
 const a=scene?.aim?.()||null;lastAim=a;const target=$('target'),rt=$('reticle');
 const valid=!!(a?.hit&&Number.isFinite(a.u)&&Number.isFinite(a.v));const cold=valid?clamp(sampleCold(game,a.u,a.v),0,1):0;
 rt.classList.toggle('valid',valid&&cold<.999);rt.classList.toggle('empty',valid&&cold>=.999);
 if(valid){setText('targetName',cold>=.999?tr('cooled'):canStand(game,a.u,a.v)?tr('walkable'):tr('unsafe'));setText('targetInfo',tr('deep')+' '+Math.round((1-cold)*100)+'%'+(Number.isFinite(a.distance)?' · '+Math.round(a.distance)+' m':''));$('targetTrack').hidden=false;bar('targetBar',cold*100);target.style.opacity=1;}
 else if(a?.platformHit||a?.trace?.platformHit){setText('targetName',tr('deck'));setText('targetInfo',tr('deckGuide'));$('targetTrack').hidden=true;target.style.opacity=1;}
 else{setText('targetName',tr('air'));setText('targetInfo',tr('aim'));$('targetTrack').hidden=true;target.style.opacity=.78;}
 const yaw=Number(player?.yaw)||0,bearing=(yaw*180/Math.PI+360)%360, step=Math.round(bearing/45),dirs=['N','NE','E','SE','S','SW','W','NW'];const nums=[-2,-1,0,1,2].map(n=>dirs[((step+n)%8+8)%8]);const heading=String(step);
 if($('compassTicks').dataset.heading!==heading){$('compassTicks').dataset.heading=heading;$('compassTicks').innerHTML='<span>'+nums[0]+'</span><i></i><span>'+nums[1]+'</span><i></i><b>'+nums[2]+'</b><i></i><span>'+nums[3]+'</span><i></i><span>'+nums[4]+'</span>';}
 const uv=currentUV();setText('compassGoal',tr('lat')+' '+((uv.v-.5)*180).toFixed(1)+'° · '+tr('lon')+' '+((uv.u-.5)*360).toFixed(1)+'°');
 $('interaction').hidden=true;
}
function hit(){const h=$('hitMarker');h.classList.remove('hit');void h.offsetWidth;h.classList.add('hit');}
function setFire(v){if(v&&(screen||game.finished))return;if(v&&!firing)pendingFire=true;firing=v;$('mobileUse').classList.toggle('active',v);if(v){unlockAudio();hasStarted=true;}}
function onImpact(impact){if(!impact||impact.token==null)return;const r=applyImpact(game,impact);
 const now=performance.now();
 if(r?.ok&&r.cooled>0){lastCooling=now;lastErrorReason='';events(r.events);if(now-lastImpactMarker>90){lastImpactMarker=now;hit();}}
 else if(r?.events)events(r.events);
 // A spray can have both hits and misses. Do not interrupt successful sprays
 // with a warning for each glancing drop. Only the representative center miss.
 if(!r?.ok&&r?.reason==='miss'&&impact.dropletIndex===0)errorNotice(impact.platformHit||impact.reason==='platform'||impact.trace?.platformHit?'platform':'noTarget');
 else if(r?.ok&&r.reason==='cooled'&&impact.dropletIndex===0&&now-lastCooling>300)errorNotice('cooled');
 return r;
}
function attempt(dt){const r=beginUse(game,dt);if(r?.ok){events(r.events);const result=scene?.launchProjectile?.(r);if(result!==true){for(let i=0;i<r.contactCount;i++)onImpact({...r,dropletIndex:i,dropletCount:r.contactCount,amount:r.amount/r.contactCount,u:null,v:null});}}else if(r?.reason)errorNotice(r.reason);}
function openPanel(name,opts={}){if(!scene&&name!=='error')return;screen=name;tab=opts.tab||tab;release();exitLock();unlockAudio();audio.cue('open');overlay.hidden=false;renderPanel();save();}
function closePanel(){screen='';overlay.hidden=true;release();previous=performance.now();audio.cue('close');world.focus({preventScroll:true});}
function head(title,tag,close=true){return '<div class="panel-head"><div><span class="overline">'+esc(tag)+'</span><h1>'+esc(title)+'</h1></div>'+(close?'<button class="icon" data-do="close" aria-label="'+esc(tr('close'))+'">×</button>':'')+'</div>'}
const footer=extra=>'<div class="panel-foot"><span>'+esc(tr('save'))+'</span>'+(extra||'<button class="primary" data-do="close">'+esc(tr('continue'))+'</button>')+'</div>';
function shopPanel(){const toolTab=tab==='tools';panel.className='panel';const top=head(tr('shopTitle'),'STARFROST / WORKSHOP');const items=toolTab?status.toolsCatalog.map(t=>{
 const owned=t.owned,selected=status.equipped===t.id,locked=!t.available,deficit=Math.max(0,t.price-status.credits);
 return '<article class="item '+(selected?'active ':'')+(locked?'locked':'')+'"><div class="item-icon">'+icon(t.id)+'</div><div><span class="tag">'+esc((locked?tr('locked'):selected?tr('equipped'):owned?tr('owned'):tr('available')).toUpperCase())+'</span><h3>'+esc(label(t))+'</h3><p>'+esc(desc(t))+'</p><div class="spec">'+Math.round(t.power*(1+.08*status.upgrades.pump))+' '+tr('power')+' · '+t.range+' m'+(' · '+t.contactCount+' '+(cfg.language==='ru'?'контактов за импульс':'contacts per pulse'))+'</div></div><div class="item-actions"><span>'+(owned?'✓':amount(t.price)+' CR')+'</span><button class="'+(!owned&&deficit<.001&&!locked?'primary':'secondary')+'" '+(selected||locked||(!owned&&deficit>.001)?'disabled':'')+' data-do="'+(owned?'equip':'buy')+'" data-id="'+t.id+'">'+esc(selected?tr('equipped'):owned?tr('equip'):locked?tr('locked'):deficit>.001?tr('need')+' '+amount(Math.ceil(deficit)):tr('buy'))+'</button></div></article>';
 }).join(''):status.upgradesCatalog.map(u=>{const locked=!u.available,maxed=u.level>=u.max,deficit=Math.max(0,u.cost-status.credits);return '<article class="item '+(locked?'locked':'')+'"><div class="item-icon">'+icon(u.id)+'</div><div><span class="tag">'+esc(locked?tr('locked'):tr('lvl')+' '+u.level+'/'+u.max)+'</span><h3>'+esc(label(u))+'</h3><p>'+esc(desc(u))+'</p></div><div class="item-actions"><span>'+(maxed?'✓':amount(u.cost)+' CR')+'</span><button class="'+(!locked&&!maxed&&deficit<.001?'primary':'secondary')+'" data-do="buy" data-id="'+u.id+'" '+(locked||maxed||deficit>.001?'disabled':'')+'>'+esc(locked?tr('locked'):maxed?tr('max'):deficit>.001?tr('need')+' '+amount(Math.ceil(deficit)):tr('buy'))+'</button></div></article>'}).join('');
 panel.innerHTML=top+'<div class="panel-content"><div class="shop-meta"><span><small>'+esc(tr('credits'))+'</small><br><b class="cash">'+amount(status.credits)+' CR</b></span><span><small>'+esc(tr('shopDesc'))+'</small></span></div><nav class="tabbar"><button data-do="tab" data-id="tools" class="'+(toolTab?'active':'')+'">'+esc(tr('tools'))+'</button><button data-do="tab" data-id="upgrades" class="'+(!toolTab?'active':'')+'">'+esc(tr('upgrades'))+'</button></nav><div class="items">'+items+'</div></div>'+footer();
}
function paintMap(){const canvas=$('globeMap');if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;const w=GRID_W,h=GRID_H,img=ctx.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=clamp(Number(game.cold[(h-1-y)*w+x])||0,0,1),i=(y*w+x)*4;const heat=1-clamp(c/WALK_COLD_THRESHOLD,0,1);img.data[i]=Math.round(18+237*heat);img.data[i+1]=Math.round(170-92*heat);img.data[i+2]=Math.round(207-196*heat);img.data[i+3]=255;}
 const small=document.createElement('canvas');small.width=w;small.height=h;small.getContext('2d').putImageData(img,0,0);const cw=canvas.width,ch=canvas.height;ctx.clearRect(0,0,cw,ch);ctx.imageSmoothingEnabled=false;ctx.drawImage(small,0,0,cw,ch);ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=cw;x+=cw/12){ctx.moveTo(x,0);ctx.lineTo(x,ch)}for(let y=0;y<=ch;y+=ch/6){ctx.moveTo(0,y);ctx.lineTo(cw,y)}ctx.stroke();
 ctx.strokeStyle='#ffdc86';ctx.lineWidth=2;ctx.strokeRect(cw*.5-7,ch*.5-7,14,14);
 const uv=currentUV(),px=uv.u*cw,py=(1-uv.v)*ch;const hot=status.hotspot;if(status.progress>25&&hot&&Number.isFinite(hot.u)){const hx=hot.u*cw,hy=(1-hot.v)*ch;ctx.strokeStyle='#ffd296';ctx.lineWidth=2;for(const shift of [-cw,0,cw]){ctx.beginPath();ctx.rect(hx+shift-4,hy-4,8,8);ctx.stroke();}}for(const shift of [-cw,0,cw]){ctx.strokeStyle='#e4fdff';ctx.fillStyle='#eefcff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px+shift,py,7,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(px+shift,py,2.5,0,Math.PI*2);ctx.fill();}
 paintSphericalMap(uv);
}
function paintSphericalMap(uv){
 const globe=$('globeSphere');if(!globe)return;const ctx=globe.getContext('2d');if(!ctx)return;
 const w=globe.width,h=globe.height,cx=w/2,cy=h/2,R=Math.min(w,h)*.45,lat0=(uv.v-.5)*Math.PI,lon0=(uv.u-.5)*Math.PI*2;
 const sl=Math.sin(lat0),cl=Math.cos(lat0),img=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=(x+.5-cx)/R,Y=(cy-y-.5)/R,rr=X*X+Y*Y,i=(y*w+x)*4;
 if(rr>1){const halo=Math.max(0,1-(Math.sqrt(rr)-1)*12);if(halo>0){img.data[i]=252;img.data[i+1]=92;img.data[i+2]=22;img.data[i+3]=Math.round(95*halo*halo);}continue;}
 const Z=Math.sqrt(Math.max(0,1-rr)),lat=Math.asin(clamp(Z*sl+Y*cl,-1,1)),lon=lon0+Math.atan2(X,Z*cl-Y*sl);
 const u=((lon/(Math.PI*2)+.5)%1+1)%1,v=clamp(lat/Math.PI+.5,0,1);
 const cold=clamp(sampleCold(game,u,v)/WALK_COLD_THRESHOLD,0,1),hot=1-cold,shade=.56+.44*Z;
 const lonGrid=Math.abs(Math.sin((u*12)*Math.PI)),latGrid=Math.abs(Math.sin((v*6)*Math.PI)),grid=(lonGrid<.026||latGrid<.022)?1.10:1;
 img.data[i]=Math.round(clamp((18+237*hot)*shade*grid,0,255));img.data[i+1]=Math.round(clamp((170-92*hot)*shade*grid,0,255));img.data[i+2]=Math.round(clamp((207-196*hot)*shade*grid,0,255));img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);ctx.strokeStyle='rgba(247,190,139,.58)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();
 ctx.shadowColor='#b7fbff';ctx.shadowBlur=9;ctx.strokeStyle='#f5ffff';ctx.fillStyle='#f5ffff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,6.5,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(cx,cy,2.2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
}
function mapPanel(){panel.className='panel';const uv=currentUV();panel.innerHTML=head(tr('mapTitle'),'STARFROST / SOLAR ATLAS')+'<div class="panel-content"><p>'+esc(tr('mapDesc'))+'</p><div class="global-map"><div class="map-views"><div class="flat-map"><canvas id="globeMap" width="640" height="320" aria-label="'+esc(tr('mapTitle'))+'"></canvas><small>'+esc(cfg.language==='ru'?'Развёртка всей поверхности':'Global surface projection')+'</small></div><div class="sphere-map"><canvas id="globeSphere" width="240" height="240" aria-label="'+esc(cfg.language==='ru'?'Сферическая проекция фактической температуры':'Spherical projection of actual surface temperatures')+'"></canvas><small>'+esc(cfg.language==='ru'?'Полушарие вокруг игрока':'Hemisphere centered on player')+'</small></div></div><div class="map-legend"><span><i class="legend-hot"></i>'+esc(tr('mapHot'))+'</span><span><i class="legend-cold"></i>'+esc(tr('mapCold'))+'</span><span><i class="legend-player"></i>'+esc(tr('current'))+'</span><span><i class="legend-deck"></i>'+esc(cfg.language==='ru'?'Стартовая база':'Landing deck')+'</span>'+(status.progress>25?'<span><i class="legend-hotspot"></i>'+esc(cfg.language==='ru'?'Наибольший нагрев':'Highest heat')+'</span>':'')+'</div></div><div class="map-info"><span>'+tr('lat')+' '+((uv.v-.5)*180).toFixed(1)+'°</span><span>'+tr('lon')+' '+((uv.u-.5)*360).toFixed(1)+'°</span><b>'+pct(status.progress)+' '+tr('cleared')+'</b></div></div>'+footer();paintMap();}
function pausePanel(){panel.className='panel narrow';panel.innerHTML=head(tr('pause'),'STARFROST / MISSION')+'<div class="panel-content"><p>'+esc(tr('time'))+' <b>'+fmtTime(status.elapsed)+'</b> · '+pct(status.progress)+' '+tr('cleared')+'</p><div class="setup-actions"><button class="primary" data-do="close">'+esc(tr('resume'))+'</button><button class="secondary" data-do="shop">'+esc(tr('shopTitle'))+'</button><button class="secondary" data-do="map">'+esc(tr('mapTitle'))+'</button><button class="secondary" data-do="settings">'+esc(tr('settings'))+'</button><button class="secondary danger-btn" data-do="reset">'+esc(tr('reset'))+'</button></div><p class="solar-credit">Solar image: <a href="https://nso.edu/press-release/inouye-solar-telescope-first-light/" target="_blank" rel="noopener">NSO/AURA/NSF</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · adapted for STARFROST.</p></div>'+footer('<span>Esc</span>');}
function settingsPanel(){panel.className='panel narrow';panel.innerHTML=head(tr('settings'),'STARFROST / SYSTEM')+'<div class="panel-content">'+[
 [tr('lang'),'language',[['ru','Русский'],['en','English']],cfg.language],
 [tr('quality'),'quality',[['low',tr('low')],['auto',tr('auto')],['high',tr('high')]],cfg.quality],
 [tr('sound'),'muted',[['false',tr('on')],['true',tr('off')]],String(cfg.muted)],
 [tr('hints'),'hints',[['true',tr('on')],['false',tr('off')]],String(cfg.hints)],
 [tr('sens'),'sensitivity',[['0.6','0.6×'],['1','1×'],['1.5','1.5×'],['2','2×']],String(cfg.sensitivity)]
 ].map(([name,id,opts,value])=>'<label class="setting-row"><span>'+esc(name)+'</span><select data-setting="'+id+'">'+opts.map(([v,l])=>'<option value="'+v+'" '+(value===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>').join('')+'<p class="solar-credit">Solar surface: NSO/AURA/NSF · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <a href="./solar-assets/SOLAR-IMAGE-CREDITS.txt" target="_blank" rel="noopener">Source &amp; adaptation</a></p>'+'<div class="setup-actions"><button class="secondary" data-do="pause">'+esc(tr('pause'))+'</button></div></div>'+footer();
 panel.querySelectorAll('[data-setting]').forEach(s=>s.addEventListener('change',()=>{const k=s.dataset.setting,v=s.value;cfg[k]=['muted','hints'].includes(k)?v==='true':k==='sensitivity'?Number(v):v;savePrefs();audio.setMuted(cfg.muted);scene?.setSoundEnabled?.(!cfg.muted);scene?.setQuality?.(cfg.quality);localize();renderPanel();}));
}
function resetPanel(){panel.className='panel narrow';panel.innerHTML=head(tr('resetTitle'),'STARFROST / SYSTEM')+'<div class="panel-content"><p>'+esc(tr('resetText'))+'</p><div class="setup-actions"><button class="secondary danger-btn" data-do="confirmReset">'+esc(tr('newRun'))+'</button><button class="secondary" data-do="pause">'+esc(tr('cancel'))+'</button></div></div>';}
function finishPanel(){panel.className='panel narrow';panel.innerHTML=head(tr('finish'),'STARFROST / COMPLETE',true)+'<div class="panel-content"><div class="success-number">100%</div><p class="success-text">'+esc(tr('finishMsg'))+'</p>'+[[tr('finishTime'),fmtTime(status.elapsed)],[tr('finishEarn'),amount(status.earned)+' CR'],[tr('finishVents'),status.completedCells+'/'+status.totalCells],[tr('finishTools'),status.tools.length+'/'+TOOLS.length]].map(([k,v])=>'<div class="setting-row"><span>'+esc(k)+'</span><b>'+v+'</b></div>').join('')+'<div class="setup-actions"><button class="primary" data-do="close">'+esc(tr('continue'))+'</button><button class="secondary" data-do="reset">'+esc(tr('newRun'))+'</button></div></div>';}
function renderPanel(){status=getStatus(game);({shop:shopPanel,map:mapPanel,pause:pausePanel,settings:settingsPanel,reset:resetPanel,finish:finishPanel}[screen]||pausePanel)();}
panel.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b||b.disabled)return;const d=b.dataset.do,id=b.dataset.id;unlockAudio();
 if(d==='close')closePanel();else if(d==='tab'){tab=id;renderPanel()}else if(d==='buy')doBuy(id);else if(d==='equip'){doEquip(id);renderPanel()}else if(d==='confirmReset'){game=createGame();finishedShown=false;finishDelay=-1;hasStarted=false;scene?.setState?.(game);if(scene?.resetPlayer)scene.resetPlayer();else scene?.restorePlayer?.({u:.5,v:.5,yaw:0,pitch:-.20});player=scene?.getPlayer?.()||player;save();refreshHud(true);closePanel()}else if(['shop','map','pause','settings','reset'].includes(d))openPanel(d);
});
$('pauseBtn').addEventListener('click',()=>openPanel('pause'));$('mapBtn').addEventListener('click',()=>openPanel('map'));$('shopBtn').addEventListener('click',()=>openPanel('shop'));$('refillBtn').addEventListener('click',()=>{unlockAudio();doRefill();});
function requestLock(){if(isTouch()||document.pointerLockElement||!world.requestPointerLock)return;try{const p=world.requestPointerLock();if(p?.catch)p.catch(()=>{});}catch{}}
function bindWorldControls(){
world.addEventListener('contextmenu',e=>e.preventDefault());
world.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!compatibility&&scene)switchToCompat().catch(err=>{console.error(err);$('loading').hidden=false;$('loadStatus').textContent=tr('error');});});
world.addEventListener('pointerdown',e=>{if(screen)return;unlockAudio();world.focus({preventScroll:true});
 if(e.pointerType!=='mouse'){usingTouch=true;if(lookPointer===null){lookPointer=e.pointerId;lookLast={x:e.clientX,y:e.clientY};try{world.setPointerCapture(e.pointerId)}catch{};}return}
 if(e.button===0){if(document.pointerLockElement!==world){desktopDrag=true;lookLast={x:e.clientX,y:e.clientY};requestLock();}setFire(true);e.preventDefault();}
});
world.addEventListener('pointermove',e=>{if(screen)return;if(e.pointerType!=='mouse'){if(lookPointer!==e.pointerId||!lookLast)return;input.lookX+=(e.clientX-lookLast.x)*cfg.sensitivity;input.lookY+=(e.clientY-lookLast.y)*cfg.sensitivity;lookLast={x:e.clientX,y:e.clientY};e.preventDefault();}else if(desktopDrag&&document.pointerLockElement!==world&&lookLast){input.lookX+=(e.clientX-lookLast.x)*cfg.sensitivity;input.lookY+=(e.clientY-lookLast.y)*cfg.sensitivity;lookLast={x:e.clientX,y:e.clientY};}});
function endWorld(e){if(lookPointer===e.pointerId){lookPointer=null;lookLast=null;}if(e.pointerType==='mouse'&&(e.button===0||e.type==='pointercancel'||e.type==='lostpointercapture')){if(e.type!=='pointerup')pendingFire=false;setFire(false);desktopDrag=false;lookLast=null;}}
world.addEventListener('pointerup',endWorld);world.addEventListener('pointercancel',endWorld);world.addEventListener('lostpointercapture',endWorld);

}
bindWorldControls();
const releaseWorldPointer=e=>{if(lookPointer===e.pointerId){lookPointer=null;lookLast=null;}if(e.pointerType==='mouse'&&(e.button===0||e.type==='pointercancel')){if(e.type==='pointercancel')pendingFire=false;setFire(false);desktopDrag=false;lookLast=null;}};
window.addEventListener('pointerup',releaseWorldPointer);window.addEventListener('pointercancel',releaseWorldPointer);
document.addEventListener('mousemove',e=>{if(!screen&&document.pointerLockElement===world){input.lookX+=e.movementX*cfg.sensitivity;input.lookY+=e.movementY*cfg.sensitivity;}});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==world){firing=false;desktopDrag=false;}else{desktopDrag=false;lookLast=null;}});
const joy=$('joystick'),stick=$('stick');
function moveJoy(e){if(joyPointer!==e.pointerId)return;const r=joy.getBoundingClientRect(),max=r.width*.31;let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;const l=Math.hypot(x,y);if(l>max){x*=max/l;y*=max/l}movement.x=x/max;movement.y=-y/max;stick.style.transform='translate('+x+'px,'+y+'px)';}
joy.addEventListener('pointerdown',e=>{if(screen||joyPointer!==null)return;e.preventDefault();usingTouch=true;unlockAudio();joyPointer=e.pointerId;try{joy.setPointerCapture(e.pointerId)}catch{}moveJoy(e)});
joy.addEventListener('pointermove',e=>{moveJoy(e);e.preventDefault()});
function endJoy(e){if(e.pointerId===joyPointer){joyPointer=null;movement.x=movement.y=0;stick.style.transform='none';}}
joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);joy.addEventListener('lostpointercapture',endJoy);window.addEventListener('pointerup',endJoy);window.addEventListener('pointercancel',endJoy);
const use=$('mobileUse');let usePointer=null;
use.addEventListener('pointerdown',e=>{if(screen||usePointer!==null)return;e.preventDefault();usingTouch=true;usePointer=e.pointerId;try{use.setPointerCapture(e.pointerId)}catch{}setFire(true);});
function endUse(e){if(e.pointerId===usePointer){if(e.type!=='pointerup')pendingFire=false;usePointer=null;setFire(false)}}
use.addEventListener('pointerup',endUse);use.addEventListener('pointercancel',endUse);use.addEventListener('lostpointercapture',endUse);window.addEventListener('pointerup',endUse);window.addEventListener('pointercancel',endUse);
$('mobileJump').addEventListener('pointerdown',e=>{e.preventDefault();input.jump=true;unlockAudio();});
window.addEventListener('keydown',e=>{
 if(['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName)&&screen&&e.code!=='Escape')return;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)&&!screen)e.preventDefault();
 if(e.code==='Escape'){if(!e.repeat){if(screen)closePanel();else openPanel('pause');}return;}
 if(screen)return;keys.add(e.code);unlockAudio();
 if(e.repeat)return;
 if(e.code==='KeyR')doRefill();else if(e.code==='KeyU'||e.code==='KeyE')openPanel('shop');else if(e.code==='KeyM')openPanel('map');else if(e.code==='KeyP')openPanel('pause');
 else if(e.code==='KeyF')setFire(true);else if(e.code==='Space')input.jump=true;
 else if(e.code.startsWith('Digit')){const i=Number(e.code.slice(5))-1;const id=status.tools.slice(-8)[i];if(id)doEquip(id);}
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyF')setFire(false)});
window.addEventListener('blur',()=>{release();usePointer=null;save();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pausedByVisibility=true;release();usePointer=null;save();}else{pausedByVisibility=false;previous=performance.now();}});
window.addEventListener('pagehide',save);
window.addEventListener('resize',()=>scene?.resize?.());
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});document.addEventListener('gesturechange',e=>e.preventDefault(),{passive:false});window.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});
const keyDown=(...k)=>k.some(v=>keys.has(v))?1:0;
function frame(now){requestAnimationFrame(frame);if(!scene)return;const dt=clamp((now-previous)/1000,0,.18);previous=now;
 const run=!screen&&!document.hidden&&!pausedByVisibility,moveX=movement.x+keyDown('KeyD')-keyDown('KeyA'),moveY=movement.y+keyDown('KeyW','ArrowUp')-keyDown('KeyS','ArrowDown');
 if(run){input.moveX=clamp(moveX,-1,1);input.moveY=clamp(moveY,-1,1);input.lookX+=(keyDown('ArrowRight')-keyDown('ArrowLeft'))*dt*110;input.sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');input.firing=firing;input.active=input.firing;input.refilling=game.refillTime>0;const pos=scene.update(dt,input);if(pos&&Number.isFinite(pos.u)&&Number.isFinite(pos.v))player=pos;
 if(!game.finished){const uv=currentUV(),sheltered=isPlatform(uv.u,uv.v)||surfaceSafe(game,uv.u,uv.v);events(tickGame(game,dt,{active:true,sheltered,u:uv.u,v:uv.v}));effectClock+=dt;if(firing||pendingFire){flowClock+=dt;const burst=status.tool?.cooldown>0;if(pendingFire||burst||flowClock>=.10){attempt(Math.max(.06,flowClock));flowClock=0;pendingFire=false;}}else flowClock=0;}}
 input.lookX=input.lookY=0;input.jump=false;
 audio.update(dt,{heat:game.heat,progress:status.progress,sector:Math.min(4,Math.floor(status.progress/20)),active:run&&!(game.finished),nearBase:isPlatform(currentUV().u,currentUV().v)});
 hudClock+=dt;rewardClock+=dt;saveClock+=dt;
 if(hudClock>=.1){hudClock=0;refreshHud();if(run){updateAim();if(player.blocked&&(Math.abs(moveX)+Math.abs(moveY)>.1)&&now-lastWalkWarn>2500){lastWalkWarn=now;notify(tr('blocked'),true,2100);}if(game.heat>87&&now-heatWarningTime>7000){heatWarningTime=now;notify(tr('overheat'),true,2500);audio.cue('overheat');}}$('desktopHint').hidden=!cfg.hints||isTouch();}
 if(rewardClock>=.7&&rewardPending>=1)flushReward();
 if(saveClock>=3){saveClock=0;save();}
 if(game.finished&&!finishedShown){if(finishDelay<0){finishDelay=4;release();notify(tr('finishTitle'),false,3900);}if(run)finishDelay-=dt;if(finishDelay<=0){finishedShown=true;openPanel('finish');}}
}
function hasWebGL(){try{const probe=document.createElement('canvas');const gl=probe.getContext('webgl2',{antialias:false,powerPreference:'default'});if(!gl)return false;gl.getExtension('WEBGL_lose_context')?.loseContext();return true;}catch{return false;}}
function swapCanvas(){const clone=world.cloneNode(false);world.replaceWith(clone);world=clone;bindWorldControls();}
function prepareRenderer(renderer,position){renderer.setState(game);renderer.setLanguage?.(cfg.language);renderer.setSoundEnabled?.(!cfg.muted);if(position)renderer.restorePlayer?.(position);const initial=renderer.update(.016,{...input});if(initial&&Number.isFinite(initial.u)&&Number.isFinite(initial.v))player=initial;return renderer;}
async function compatRenderer(position){compatibility=true;localize();const mod=await import('./solar-globe-compat-v5.js');const Renderer=mod.SolarScene||mod.CompatSolarScene;if(!Renderer)throw new Error('Compatibility renderer unavailable');return prepareRenderer(new Renderer(world,{quality:cfg.quality,onImpact}),position);}
async function loadScene(){
 if(hasWebGL()){
  let primary;
  try{const mod=await import('./solar-globe-v5.js');primary=new mod.SolarScene(world,{quality:cfg.quality,onImpact});return prepareRenderer(primary,savedPlayer);}
  catch(e){console.warn('STARFROST WebGL startup failed; using compatibility graphics',e);try{primary?.destroy?.()}catch{}swapCanvas();}
 }
 return compatRenderer(savedPlayer);
}
async function switchToCompat(){const position=scene?.getPlayer?.()||player;release();exitLock();save();const old=scene;scene=null;try{old?.destroy?.()}catch{}swapCanvas();$('loading').hidden=false;scene=await compatRenderer(position);$('loading').hidden=true;refreshHud(true);updateAim();previous=performance.now();}

async function boot(){
 localize();$('loadStatus').textContent=cfg.language==='ru'?'Калибровка термоскафандра…':'Calibrating thermal suit…';
 try{scene=await loadScene();refreshHud(true);updateAim();$('loading').hidden=true;world.focus({preventScroll:true});previous=performance.now();requestAnimationFrame(frame);
 if(!game.finished&&!game.manualCooled&&!isTouch())notify(tr('desktopGuide'),false,4800);
 }catch(e){console.error('STARFROST boot failed',e);$('loadStatus').textContent=tr('error');$('loading').querySelector('.loading-line')?.remove();const retry=document.createElement('button');retry.className='command';retry.textContent=tr('retry');retry.addEventListener('click',()=>location.reload());$('loading').append(retry);}
}
// Expose read-only QA data without cheat or mutation hooks. Also useful in DevTools for diagnostics.
window.__starfrost=Object.freeze({status:()=>getStatus(game),player:()=>({...player}),aim:()=>lastAim?{...lastAim}:null,cold:(u,v)=>sampleCold(game,u,v)});
boot();
