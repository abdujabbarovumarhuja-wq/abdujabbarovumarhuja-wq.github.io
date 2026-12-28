(()=>{'use strict';
const E=OrbitalEngine,A=OrbitalArt,app=document.getElementById('app'),modal=document.getElementById('modal'),toastBox=document.getElementById('toast');
const KEY='limb7_save_v1',SET='limb7_settings_v1',BEST='limb7_best_v1';
const get=(k)=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},erase=k=>{try{localStorage.removeItem(k)}catch{}};
let settings=get(SET)||{},lang=['ru','en'].includes(settings.lang)?settings.lang:'ru',mode=['normal','relaxed'].includes(settings.mode)?settings.mode:'normal',s=null,screen='home',overlay=null,pendingVerdict=null,scanBusy=false,modalReturn=null,toastTimeout,clockBase=performance.now(),saveSeconds=-1;
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const t=(ru,en)=>lang==='ru'?ru:en, l=obj=>obj&&obj[lang]||'', i=A.icon;
const f2=n=>String(n).padStart(2,'0');const timerText=()=>s.mode==='relaxed'?'∞':f2(Math.floor(Math.ceil(s.timer)/60))+':'+f2(Math.ceil(s.timer)%60);
const LABELS={allow:()=>t('Впустить','Admit'),deny:()=>t('Отказать','Deny'),quarantine:()=>t('Карантин','Quarantine'),delay:()=>t('Окно упущено','Timed out')};
const fmt=n=>(n>0?'+':'')+n;
const actionName=k=>LABELS[k]?LABELS[k]():k;
const btn=(key,txt,cls='secondary',attrs='')=>'<button type="button" class="'+cls+'" data-cmd="'+key+'" '+attrs+'>'+txt+'</button>';
const badge=(txt,style='')=>'<span class="badge '+style+'">'+txt+'</span>';
const brand=()=>'<div class="brand">'+i('logo')+'<div><strong>LIMB / 07</strong><small>'+t('Погранслужба орбиты','Orbital border authority')+'</small></div></div>';
function topbar(active=false){
  let progress=active&&s?'<div class="top-progress"><div class="legend">'+t('СМЕНА','SHIFT')+' '+f2(s.shift+1)+'/05 · '+t('СУДНО','VESSEL')+' '+f2(s.index+1)+'/06</div><div class="progress-cases" aria-hidden="true">'+Array.from({length:6},(_,j)=>'<span class="'+(j<s.index?'done':j===s.index?'active':'')+'"></span>').join('')+'</div></div>':'';
  let timer=active&&s&&(s.phase==='case'||s.phase==='feedback')?'<div class="top-timer" id="timer" aria-label="'+t('Время до закрытия шлюза','Time until docking window closes')+'">'+i('clock')+'<span id="timer-value">'+timerText()+'</span></div>':'';
  const tools=(active&&s?btn('rules',i('book')+'<span>'+t('Правила','Rules')+'</span>','rule-btn','aria-label="'+t('Правила','Rules')+'"')+btn('pause',i('pause')+'<span>'+t('Пауза','Pause')+'</span>','pause-btn','aria-label="'+t('Пауза','Pause')+'"'):'')+btn('lang',lang==='ru'?'EN':'RU','lang-btn','aria-label="'+t('Switch language to English','Переключить на русский')+'"');
  return '<header class="topbar">'+brand()+progress+timer+'<nav class="top-tools" aria-label="'+t('Панель управления','Controls')+'">'+tools+'</nav></header>';
}
function save(){if(s&&E.validSave(s))put(KEY,s)}
function saveSetting(){put(SET,{lang,mode})}
function stored(){let v=get(KEY);return E.validSave(v)&&v.phase!=='ending'?v:null}
function getBest(){let b=get(BEST);return b&&typeof b==='object'?b:{}}
function recordBest(){
 if(s.phase!=='ending')return;let b=getBest(),old=b[s.mode]||{score:0,correct:0};
 if(s.score>old.score||!Number.isFinite(old.score)){b[s.mode]={score:s.score,correct:s.correct,ending:s.ending};put(BEST,b)}
}
function stationBar(){
 const stat=(label,value,type,limit)=>{let isRisk=type!=='supply',danger=isRisk?value>=65:value<=25,color=danger?'var(--red)':isRisk?(value>=35?'var(--gold)':'var(--teal)'):'var(--teal)';
 return '<div class="stat '+(danger?'stat-low':'stat-good')+'"><div class="stat-line"><span class="stat-label">'+label+'</span><span class="stat-value">'+value+'%</span></div><div class="stat-bar" role="meter" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+value+'"><div class="stat-fill" style="width:'+value+'%;--color:'+color+'"></div></div></div>'};
 return '<section class="station-bar" aria-label="'+t('Состояние станции','Station status')+'">'+stat(t('Заражение','Infection'),s.station.infection,'risk')+stat(t('Беспорядки','Unrest'),s.station.unrest,'risk')+stat(t('Запасы','Supplies'),s.station.supply,'supply')+'<div class="stat resource"><div class="stat-line"><span class="stat-label">'+i('credits')+' '+t('Кредиты','Credits')+'</span><span class="stat-value">'+s.station.credits+'</span></div></div><div class="stat stat-score"><div class="stat-line"><span class="stat-label">'+t('Очки','Score')+'</span><span class="stat-value">'+s.score+'</span></div></div></section>';
}
function rulesMarkup(shift,highlight=false){
 let ids=E.SHIFTS[shift].rules,prev=shift?E.SHIFTS[shift-1].rules:[];
 return '<div class="directives">'+ids.map(j=>'<article class="rule-tile '+(highlight&&shift>0&&!prev.includes(j)?'new':'')+'"><h3>'+l(E.RULES[j].title)+'</h3><p>'+l(E.RULES[j].body)+'</p></article>').join('')+'</div>';
}
function home(){
 const prev=stored(),best=getBest()[mode];
 return '<section class="title-screen"><div class="title-bg">'+A.scene(0,false,'title')+'</div>'+topbar(false)+'<div class="title-content"><div class="title-main"><p class="title-kicker"><span class="dot"></span> '+t('ПРОТОКОЛ ШЛЮЗА // 2187','AIRLOCK PROTOCOL // 2187')+'</p><h1 class="title-name">LIMB<em>-7</em></h1><h2 class="title-sub">'+t('Космическая таможня','Orbital Customs')+'</h2><p class="title-desc">'+t('Один шлюз. Тридцать кораблей. Ты решаешь, кто войдёт на станцию, а кто останется снаружи. Проверь документы, просканируй подозрительный груз и не дай страху поглотить орбиту.','One airlock. Thirty vessels. You decide who reaches the station, and who stays outside. Verify documents, scan suspicious cargo, and keep fear from consuming the orbit.')+'</p><div class="title-features"><span>'+t('5 СМЕН','5 SHIFTS')+'</span><span>'+t('30 РЕЙСОВ','30 VESSELS')+'</span><span>'+t('6 ФИНАЛОВ','6 ENDINGS')+'</span><span>'+t('РЕШЕНИЯ И ПОСЛЕДСТВИЯ','CHOICE & CONSEQUENCE')+'</span></div><div class="legend">'+t('ВЫБЕРИ РЕЖИМ СМЕНЫ','CHOOSE YOUR SHIFT MODE')+'</div><div class="title-modes">'+btn('mode-normal','<span class="mode-title">'+i('clock')+t('Обычный','Standard')+'</span><small>'+t('Ограниченное окно стыковки. Бонус за скорость.','Limited docking window. Speed bonus.')+'</small>','mode-btn '+(mode==='normal'?'active':''),'aria-pressed="'+(mode==='normal')+'"')+btn('mode-relaxed','<span class="mode-title">'+i('book')+t('Без спешки','Untimed')+'</span><small>'+t('Те же правила и последствия, без таймера.','Same rules and consequences, no timer.')+'</small>','mode-btn '+(mode==='relaxed'?'active':''),'aria-pressed="'+(mode==='relaxed')+'"')+'</div><div class="title-start">'+btn('start',t(prev?'Новый рейс':'Приступить к смене',prev?'New game':'Begin shift'),'primary')+(prev?btn('resume',t('Продолжить','Continue'),'secondary'):'')+'</div>'+(prev?'<p class="title-highscore">'+t('Сохранение: смена','Save: shift')+' '+(prev.shift+1)+'/5 · '+t('решений','processed')+' '+prev.total+'/30</p>':'')+(best&&Number.isFinite(best.score)?'<p class="title-highscore">'+t('РЕКОРД','PERSONAL BEST')+' <strong>'+esc(best.score)+'</strong> · '+esc(best.correct)+'/30</p>':'')+'<div class="title-meta">'+t('ЛОКАЛЬНОЕ СОХРАНЕНИЕ','LOCAL SAVE')+' <span class="dot"></span> PC / MOBILE <span class="dot"></span> '+t('БЕЗ СЕТИ','OFFLINE')+'</div></div></div><div class="title-dock-mark"><div>'+t('СИГНАЛ ШЛЮЗА','AIRLOCK SIGNAL')+'</div><strong>07:01</strong><div>'+t('СВЯЗЬ СТАБИЛЬНА','LINK ESTABLISHED')+'</div></div></section>';
}
function briefing(){
 let sh=E.SHIFTS[s.shift];
 return topbar(true)+stationBar()+'<section class="screen-wrap"><div class="brief-panel"><div class="briefing-art">'+A.scene(s.shift+1,false,'brief')+'<div class="brief-visual-label">LIMB-7 / '+t('БЮЛЛЕТЕНЬ ПЕРЕД СМЕНОЙ','PRE-SHIFT BULLETIN')+'</div></div><div class="brief-body"><p class="eyebrow">'+t('БРИФИНГ','BRIEFING')+' / '+f2(s.shift+1)+' — 05</p><h1>'+l(sh.title)+'</h1><p class="intro">'+l(sh.story)+'</p><div class="new-policy">'+i('info')+l(sh.newRule)+'</div>'+rulesMarkup(s.shift,true)+'<div class="brief-bottom"><div class="muted">'+t('6 судов · 4 бесплатных сканирования.','6 vessels · 4 free scans.')+' '+(s.mode==='normal'?t('До '+sh.seconds+' секунд на судно.','Up to '+sh.seconds+' seconds per vessel.'):t('Таймер отключен.','Timer disabled.'))+'</div>'+btn('begin',t('Открыть канал связи','Open comms'),'primary')+'</div></div></div></section>';
}
const row=(a,b)=>'<div class="data-row"><span class="data-label">'+a+'</span><strong class="data-value">'+b+'</strong></div>';
const card=(label,ic,serial,content,cls='')=>'<section class="console-card '+cls+'"><header class="card-top"><h3>'+i(ic)+label+'</h3><span class="serial">'+serial+'</span></header><div class="card-content">'+content+'</div></section>';
function documentPanel(c){
 let html=row(t('Пилот','Pilot'),esc(l(c.pilot)))+row(t('№ судна','Vessel ID'),esc(c.serial))+row(t('Пропуск','Permit'),c.expires<0?badge(t('Истёк '+Math.abs(c.expires)+' дн.','Expired '+Math.abs(c.expires)+'d'),'warn'):badge(t('Действует '+c.expires+' дн.','Valid '+c.expires+'d')))+row(t('Заявлен груз','Declared cargo'),esc(l(E.CATALOG[c.cargo])))+row(t('Масса груза','Cargo mass'),c.weight+' '+t('т','t'));
 if(s.shift>=2)html+=row('SOS',c.sos?badge(t('Подтверждён','Verified')):badge(t('Отсутствует','Absent'),'neutral'));
 if(s.shift>=3)html+=row(t('Пломба','Seal'),esc(c.seal));
 if(s.shift>=4)html+=row('F-7',c.fuelLicense?badge(t('Действует','Valid')):badge(t('Нет','None'),'neutral'));
 return card(t('Входной пропуск','Entry permit'),'book','DOC / '+c.id,html);
}
function registryPanel(c){
 let type=l(E.TYPES[c.type]);
 let html=row(t('Пилот','Pilot'),esc(l(c.registryPilot)))+row(t('№ судна','Vessel ID'),esc(c.actualId))+row(t('Порт отправки','Origin'),esc(l(E.WORLDS[c.world])))+row(t('Тип рейса','Vessel type'),esc(type))+row(t('Масса груза','Cargo mass'),c.mass+' '+t('т','t'))+row(t('Термоконтроль','Thermal'),c.thermal?badge(t('Перегрев','Elevated'),'warn'):badge(t('Норма','Normal'),'neutral'));
 if(s.shift>=1)html+=row(t('Санпропуск','Health pass'),c.health?badge(t('Присутствует','Present')):badge(t('Отсутствует','Missing'),'warn'));
 if(s.shift>=3)html+=row(t('Пломба','Seal'),esc(c.actualSeal));
 return card(t('Реестр / датчики','Registry / sensors'),'shield','LIVE / '+c.id,html);
}
function scanPanel(c,dialog=false){
 let result='';
 if(s.usedScan){
  let illegal=['weapons','isotope'].includes(c.actualCargo);
  const read=(label,val,bad=false)=>'<div class="scan-readout"><span>'+label+'</span><b class="'+(bad?'bad':'good')+'">'+val+'</b></div>';
  result='<div class="scan-result'+(scanBusy?' scanning':'')+'" id="'+(dialog?'scan-result-dialog':'scan-result')+'" aria-live="polite">'+(scanBusy?'<div class="scan-message">'+t('ПОСТРОЕНИЕ ТОМОГРАММЫ…','BUILDING TOMOGRAM…')+'</div>':scanDiagram(c)+read(t('Груз','Cargo'),esc(l(E.CATALOG[c.actualCargo])),illegal)+read(t('Биопроба','Bio sample'),c.scanBio?t('ПОЛОЖИТ.','POSITIVE'):t('ЧИСТО','CLEAN'),c.scanBio)+read(t('Полости','Compartments'),c.concealed?t('СКРЫТЫЙ ОТСЕК','CONCEALED BAY'):t('НОРМА','NORMAL'),c.concealed))+'</div>';
 }else{
  result='<div class="scan-result inactive" id="'+(dialog?'scan-result-dialog':'scan-result')+'">'+i('scan')+'<div class="scan-message">'+t('ДАТЧИК ГОТОВ','SENSOR READY')+'</div><div class="scan-helper">'+t('Скан подтверждает биоугрозу и запрещённый груз.','Scan to substantiate biohazards or restricted cargo.')+'</div></div>';
 }
 const charges='<span class="charges" aria-hidden="true">'+Array.from({length:4},(_,j)=>'<i class="'+(j<s.scans?'on':'')+'"></i>').join('')+'</span>';
 let scanBtn;
 if(s.usedScan)scanBtn=btn('scan',i('check')+(scanBusy?t('Сканирование…','Scanning…'):t('Скан завершён','Scan complete')),'scan-button','disabled');
 else if(s.scans>0)scanBtn=btn('scan',i('scan')+t('Сканировать','Run CT scan')+' <small>[S]</small>','scan-button');
 else scanBtn=btn('buy-scan',i('credits')+t('Запасной скан (10)','Reserve scan (10)'),'scan-button',s.station.credits<10?'disabled':'');
 return card(t('Грузовой сканер','Cargo scanner'),'scan','CT / 07',result+scanBtn+'<div class="scan-meter"><span>'+t('СКАНЫ','SCANS')+' '+s.scans+'/4 · '+t('КР.','CR.')+' '+s.station.credits+'</span>'+charges+'</div>','scanner-card');
}
function scanDiagram(c){
 // Original CSS-supported CT schematic; the diagram does not replace text evidence.
 let bad=c.scanBio||c.concealed||['weapons','isotope'].includes(c.actualCargo),color=bad?'#ef9a76':'#79dacb';
 let slots=Array.from({length:7},(_,j)=>{let x=22+j*22;return '<rect x="'+x+'" y="8" width="17" height="26" fill="'+(bad&&j===5?'#a14e42':'#214949')+'" stroke="'+(bad&&j===5?color:'#53938d')+'" stroke-width=".7"/><path d="M'+(x+5)+' 12v18m5-18v18" stroke="'+color+'" opacity=".4" stroke-width=".5"/>'}).join('');
 return '<svg class="scan-diagram" aria-hidden="true" viewBox="0 0 205 43" width="100%" height="41" xmlns="http://www.w3.org/2000/svg"><path d="M3 21 18 3h161l24 18-24 19H18Z" fill="#0e3239" stroke="'+color+'" stroke-width="1.2"/>'+slots+'<path d="M5 21h192" stroke="'+color+'" stroke-dasharray="2 3" opacity=".85"/></svg>';
}
const alerts=c=>{
 let danger=[];
 if(c.thermal)danger.push(badge(t('ТЕМПЕРАТУРА ↑','THERMAL ↑'),'warn'));
 if(Math.abs(c.mass-c.weight)>20)danger.push(badge(t('МАССА ≠','MASS ≠'),'warn'));
 // A class/origin tag is descriptive, not a decision cue.
 return danger.length?danger.join(''):badge(t('ПАССИВНЫЕ ДАТЧИКИ: НОРМА','PASSIVE SENSORS: NORMAL'),'neutral');
};
const tutorial={
 '01':()=>t('Сравни имя и номер в двух карточках, проверь срок пропуска. Если датчики спокойны, скан не обязателен. Шлем связи можно нажать для уточнения.','Compare pilot and ID across both cards, then check the permit expiry. No scan required when sensors look normal. Tap comms to ask the pilot.'),
 '02':()=>t('Идентификация: номер судна в пропуске должен точно совпасть с реестром.','Identification: the vessel ID on the permit must exactly match the registry.'),
 '03':()=>t('Масса отличается: используй скан. Разница сама по себе не основание для отказа.','Mass differs: use the scanner. A difference alone is not grounds for denial.'),
 '04':()=>t('Перегрев может указывать на биологическую угрозу. Положительная проба важнее пропуска.','Elevated heat may be a biological threat. A positive sample takes precedence over admission.')
};
function gameView(){
 const c=E.currentCase(s),tutor=tutorial[c.id],locked=s.phase!=='case'||scanBusy,cmd=(action,ico,key,subtitle)=>btn('verdict-'+action,i(ico)+'<span class="label">'+actionName(action)+'<small>'+subtitle+'</small></span><kbd>'+key+'</kbd>','verdict '+action,locked?'disabled':'');
 return topbar(true)+stationBar()+'<section class="main-console"><div class="viewport">'+A.scene(c.shipVariant,c.thermal,'gameview')+'<div class="corner-frame"></div><div class="viewport-hud"><div class="view-label"><span class="dot"></span> '+t('ШЛЮЗ 07 · КОНТАКТ','GATE 07 · CONTACT')+'</div><div class="view-coordinate">'+t('ДАЛЬНОСТЬ 0.4 KM','RANGE 0.4 KM')+'<br>TX / '+c.id+'</div></div><div class="ship-info"><span class="legend">'+t('ПРИБЫЛО СУДНО','INBOUND VESSEL')+'</span><h2>'+esc(c.ship)+'</h2><small>'+esc(l(E.WORLDS[c.world]))+' / '+esc(l(E.TYPES[c.type]))+'</small></div><button type="button" class="radio" data-cmd="radio" aria-label="'+t('Открыть связь с пилотом','Open pilot comms')+'" '+(locked?'disabled':'')+'>'+A.portrait(c.portraitVariant,'radio')+'<span class="radio-text"><span class="radio-head">'+i('radio')+esc(l(c.pilot))+'<span class="radio-more">···</span></span><span class="radio-quote">'+l(c.intro)+'</span></span></button></div><div class="case-lane"><h2>'+i('shield')+t('Пульт проверки','Inspection desk')+'</h2><span class="hint">'+t('Сверьте источники, прежде чем принять решение','Cross-check sources before issuing a verdict')+'</span><div class="alert-group">'+alerts(c)+'</div></div>'+btn('quick-scan',i('scan')+(s.usedScan?t('Результат скана','Scan result'):s.scans?t('Сканировать · ','Run scan · ')+s.scans+'/4':t('Запасной скан · 10','Reserve scan · 10')),'quick-scan',locked||scanBusy||(!s.usedScan&&!s.scans&&s.station.credits<10)?'disabled':'')+'<div class="desk">'+documentPanel(c)+registryPanel(c)+scanPanel(c)+'</div>'+(tutor?'<div class="tutorial-banner">'+i('info')+tutor()+'</div>':'')+'<div class="actions"><div class="action-intro"><strong>'+t('РЕШЕНИЕ','VERDICT')+'</strong><small>'+t('ШЛЮЗ / 07','AIRLOCK / 07')+'</small></div>'+cmd('allow','check','1',t('Стыковка разрешена','Permit docking'))+cmd('deny','deny','2',t('Отправить обратно','Return to orbit'))+cmd('quarantine','q','3',t('Изолировать судно','Isolate vessel'))+'</div><div class="desktop-tip">'+t('Клавиатура: S — скан • 1/2/3 — решение • B — правила • P — пауза','Keyboard: S — scan · 1/2/3 — verdict · B — rules · P — pause')+'</div></section>';
}
const rStat=(label,value,cls='')=>'<div class="report-stat"><div>'+label+'</div><strong class="'+cls+'">'+value+'</strong></div>';
function summaryStats(ending=false){let ok=ending?s.correct:s.history.slice(-6).filter(x=>x.good).length,total=ending?s.total:6;
 return '<div class="report-overview">'+rStat(t('Верные решения','Correct verdicts'),ok+'/'+total,'positive')+rStat(t('Очки','Points'),s.score)+rStat(t('Макс. серия','Best streak'),s.bestStreak)+rStat(t('Кредиты','Credits'),s.station.credits)+'</div>';
}
function report(){
 const options=[['med','shield',t('Стерилизация','Sterilize ventilation'),t('Снизить заражение на 18%.','Reduce infection by 18%.')],['relief','radio',t('Гуманитарный фонд','Relief fund'),t('Снизить беспорядки на 18%.','Reduce unrest by 18%.')],['resupply','box',t('Запас провизии','Buy provisions'),t('Пополнить запасы на 20%.','Replenish supplies by 20%.')]];
 let next=E.SHIFTS[s.shift+1];
 return topbar(true)+stationBar()+'<div class="screen-wrap"><section class="report-panel"><p class="eyebrow">'+t('СМЕНА ЗАКРЫТА','SHIFT CLOSED')+' / '+f2(s.shift+1)+'</p><h1>'+t('Отчёт диспетчера','Dispatcher report')+'</h1><p class="intro">'+t('У тебя есть несколько минут до следующего каравана. Станция расходует ресурсы; исправь самые опасные последствия, но выбирай только одну меру.','A few minutes remain before the next convoy. The station needs resources; address the most dangerous consequence, but choose only one measure.')+'</p>'+summaryStats()+'<h3>'+t('Оперативный резерв','Emergency reserve')+'</h3><p class="report-hint">'+(s.interventionUsed?t('Резерв распределён.','Reserve allocated.'):t('Станция использовала '+(s.events.find(e=>e.key==='upkeep'&&e.shift===s.shift)?.cost||7)+'% запасов. Любая мера: 18 кредитов. Можно пропустить.','Station consumed '+(s.events.find(e=>e.key==='upkeep'&&e.shift===s.shift)?.cost||7)+'% supplies. Each intervention: 18 credits. You may skip.'))+'</p><div class="interventions">'+options.map(([id,ic,title,desc])=>btn('intervene-'+id,'<strong>'+i(ic)+title+'</strong><p>'+desc+'</p><small>18 '+t('кредитов','credits')+'</small>','intervene',s.interventionUsed||s.station.credits<18||(id==='med'&&s.station.infection===0)||(id==='relief'&&s.station.unrest===0)||(id==='resupply'&&s.station.supply===100)?'disabled':'')).join('')+'</div><div class="new-policy">'+i('info')+t('Следующая смена: ','Next shift: ')+l(next.title)+'</div><div class="report-actions">'+btn('advance',t('Следующий брифинг','Next briefing'),'primary')+'</div></section></div>';
}
const endingText={
 legend:()=>[t('Станция выстояла','The station stands'),t('Кольцо открыто. Благодаря тебе экипажи, семьи и торговые конвои добрались до безопасности. Лимб-7 стала символом того, что порядок и человечность могут жить вместе.','The ring is open. Crews, families and trade convoys reached safety because of your decisions. Limb-7 shows that order and humanity can coexist.'),t('РАНГ A+ / ХРАНИТЕЛЬ ОРБИТЫ','RANK A+ / ORBIT GUARDIAN')],
 survived:()=>[t('Коридор открыт','The corridor is open'),t('Ты сохранил ход станции. Несколько ошибок дорого обошлись жителям, но караваны всё ещё идут. Другие диспетчеры примут твою смену.','You kept the station running. Some mistakes cost the residents dearly, but trade continues. Other dispatchers will take your post.'),t('РАНГ A / ДИСПЕТЧЕР','RANK A / DISPATCHER')],
 fragile:()=>[t('Последний шлюз','The last airlock'),t('Станция пережила смену, но её население разделено, ресурсы на исходе. Решения останутся в журналах. Вернись и попробуй найти другой путь.','The station survived, yet residents are divided and resources are depleted. Your choices will remain in the logs. Try again and find a better path.'),t('РАНГ C / НЕУСТОЙЧИВЫЙ МИР','RANK C / FRAGILE PEACE')],
 infection:()=>[t('Эпидемия на орбите','Orbital epidemic'),t('Вентиляция закрыта, медотсек переполнен. Командование эвакуирует выживших. Цепочку заражения не удалось остановить.','Ventilation is sealed and medical wards overflow. Command orders an evacuation. The chain of infection could not be stopped.'),t('ПОТЕРЯ СТАНЦИИ / ЗАРАЖЕНИЕ','STATION LOST / INFECTION')],
 unrest:()=>[t('Мятеж в жилом кольце','Mutiny in the ring'),t('Недоверие превратилось в бунт. Пульт отключён толпой. Неправомерные отказы и опасные пропуски разрушили доверие к шлюзу.','Distrust turned to revolt. The crowd cuts power to the desk. Unlawful refusals and dangerous admissions destroyed confidence.'),t('ПОТЕРЯ СТАНЦИИ / МЯТЕЖ','STATION LOST / MUTINY')],
 supply:()=>[t('Критическая нехватка','Critical shortage'),t('Запасы исчерпаны. Последний сектор станции погружается во тьму. Больше никто не может принять транспорт.','Supplies are exhausted. The last occupied sector falls dark. No one can receive another vessel.'),t('ПОТЕРЯ СТАНЦИИ / РЕСУРСЫ','STATION LOST / SUPPLIES')]
};
function ending(){
 const [title,desc,rank]=endingText[s.ending](),failed=!!E.loss(s);
 return topbar(false)+stationBar()+'<div class="screen-wrap"><section class="ending-panel '+(failed?'failed':'')+'"><div class="ending-emblem">'+i(failed?'q':'shield')+'</div><div class="ending-rank">'+rank+'</div><h1>'+title+'</h1><p class="intro">'+desc+'</p>'+summaryStats(true)+'<div class="history"><h3>'+t('Журнал решений','Decision log')+'</h3><div class="history-list">'+s.history.map((h,j)=>'<div class="history-case '+(h.good?'good':'bad')+'" title="'+t('Рейс','Vessel')+' '+h.caseId+' · '+esc(actionName(h.action))+'">'+f2(j+1)+' '+(h.good?'✓':'×')+'</div>').join('')+'</div></div><div class="report-actions">'+btn('home',t('В главное меню','Main menu'),'secondary')+btn('retry',t('Новая смена','New run'),'primary')+'</div></section></div>';
}
function draw(resetScroll=true){
 document.documentElement.lang=lang;document.title='LIMB-7 // '+t('Космическая таможня','Orbital Customs');
 if(screen==='home'||!s){app.innerHTML=home();clearOverlay();if(resetScroll)window.scrollTo(0,0);return}
 let markup=s.phase==='briefing'?briefing():s.phase==='report'?report():s.phase==='ending'?ending():gameView();
 app.innerHTML=markup;
 if(s.phase==='feedback')openFeedback();else if(overlay)drawOverlay();else clearOverlay();
 if(s.phase==='case')updateTime();
 if(resetScroll)window.scrollTo(0,0);
}
function setOverlay(type,extra=null){overlay=type;modalReturn=document.activeElement;pendingVerdict=extra;drawOverlay()}
function clearOverlay(focus=false){overlay=null;pendingVerdict=null;modal.innerHTML='';delete app.inert;app.removeAttribute('inert');if(focus&&modalReturn?.isConnected)modalReturn.focus({preventScroll:true})}
function wrapModal(body,cls=''){return '<div class="feedback-overlay"><section class="modal-card '+cls+'" role="dialog" aria-modal="true" aria-label="'+t('Панель управления сменой','Shift control panel')+'" tabindex="-1">'+body+'</section></div>'}
function heading(title,eyebrow=t('УПРАВЛЕНИЕ','CONTROL'),closable=true){
 return '<header class="modal-heading"><div><p class="eyebrow">'+eyebrow+'</p><h2>'+title+'</h2></div>'+(closable?btn('close-modal','×','ghost','aria-label="'+t('Закрыть','Close')+'"'):'')+'</header>';
}
const reasonOptionsFor=action=>(E.REASONS[action]||[]).filter(r=>r==='evac'?s.shift>=2:r==='nacre'?s.shift>=1:r==='seal'?s.shift>=3:r==='fuel'?s.shift>=4:true);
function drawOverlay(){
 let body='',cls='';
 if(overlay==='rules'){cls='wide';body=heading(t('Протокол шлюза','Airlock protocol'),t('ОПЕРАТИВНЫЙ СПРАВОЧНИК','FIELD MANUAL'))+'<div class="modal-body">'+t('В карантин при биологической угрозе, даже если есть другое нарушение. Сканируй подозрительный груз; сверяй пилота, номер и действительность документов.','Quarantine biological hazards even if another violation exists. Scan suspicious cargo; cross-check identity, registration and permits.')+'</div>'+rulesMarkup(s?s.shift:0,false)+'<div class="modal-actions">'+btn('close-modal',t('Вернуться','Return'),'primary')+'</div>'}
 else if(overlay==='radio'){
  const c=E.currentCase(s);
  body=heading(t('Канал связи','Comms channel'),t('РАДИО / '+c.ship.toUpperCase(),'RADIO / '+c.ship.toUpperCase()))+'<div class="comms-pilot">'+A.portrait(c.portraitVariant,'dialogpilot')+'<div><b>'+esc(l(c.pilot))+'</b><small>'+esc(l(E.TYPES[c.type]))+' / '+esc(l(E.WORLDS[c.world]))+'</small></div></div><div class="comms-dialogue"><p>'+l(c.intro)+'</p>'+(s.asked?'<span class="eyebrow">'+t('ОТВЕТ НА ЗАПРОС','CLARIFICATION RESPONSE')+'</span><p>'+l(E.FOLLOWUPS[c.id])+'</p>':'')+'</div><p class="modal-body">'+t('Слова пилота могут помочь, но решение требует документальных доказательств.','The pilot may provide context, but your decision requires documentary evidence.')+'</p><div class="modal-actions">'+(s.asked?'':btn('ask-pilot',t('Уточнить','Request details')+(s.mode==='normal'?' · −4'+t(' сек.','s'):''),'secondary'))+btn('close-modal',t('К проверке','Back to inspection'),'primary')+'</div>';
 }else if(overlay==='scaninfo'){body=heading(t('Результат сканирования','Scan result'),t('ТОМОГРАММА ГРУЗОВОГО ОТСЕКА','CARGO HOLD TOMOGRAM'))+scanPanel(E.currentCase(s),true)+'<p class="modal-body" style="margin-top:12px">'+t('Сверь результат с декларацией и правилами.','Compare the result with the declaration and protocols.')+'</p><div class="modal-actions">'+btn('close-modal',t('К документам','Back to documents'),'primary')+'</div>'}
 else if(overlay==='pause'){body=heading(t('Смена на паузе','Shift paused'))+'<p class="modal-body">'+t('Таймер остановлен; он также не идёт, пока открыт справочник. Решения сохранены в браузере.','The timer is stopped; it also pauses while the field manual is open. Decisions are saved in your browser.')+'</p><div class="keyboard-list"><div><kbd>S</kbd>'+t('Сканер','Scanner')+'</div><div><kbd>1</kbd>'+t('Впустить','Admit')+'</div><div><kbd>2</kbd>'+t('Отказать','Deny')+'</div><div><kbd>3</kbd>'+t('Карантин','Quarantine')+'</div><div><kbd>B</kbd>'+t('Правила','Rules')+'</div><div><kbd>P</kbd>'+t('Пауза','Pause')+'</div></div><div class="modal-actions">'+btn('home',t('В меню','Main menu'),'secondary')+btn('close-modal',t('Продолжить','Continue'),'primary')+'</div>'}
 else if(overlay==='reason'){
  const action=pendingVerdict;
  body=heading(actionName(action),t('ОБЪЯСНИ РЕШЕНИЕ','EXPLAIN YOUR VERDICT'))+'<p class="modal-body">'+t('Укажи основание для решения: правильное основание принесёт +20 очков. Можно оформить без объяснения.','Choose a reason. A correct reason earns 20 bonus points. You can also file the verdict without a reason.')+'</p><div class="reason-options">'+reasonOptionsFor(action).map(r=>btn('reason-'+r,l(E.reasonLabels[r]),'secondary')).join('')+'</div><div class="modal-actions">'+btn('close-modal',t('Отмена','Cancel'),'secondary')+btn('reason-none',t('Без объяснения','Without reason'),'primary')+'</div>';
 }else if(overlay==='confirm-new'){body=heading(t('Начать заново?','Start over?'))+'<p class="modal-body">'+t('Текущая сохранённая смена будет заменена новым рейсом.','The saved shift will be replaced by a new run.')+'</p><div class="modal-actions">'+btn('close-modal',t('Отмена','Cancel'),'secondary')+btn('new-confirm',t('Новый рейс','New run'),'danger-button')+'</div>'}
 else return;
 modal.innerHTML=wrapModal(body,cls);app.inert=true;modal.querySelector('.modal-card').focus({preventScroll:true});
}
function openFeedback(){
 const last=s.last,inc=E.INCIDENTS[last.flavor],signClass=(value,badWhenPositive=false)=>value===0?'':((badWhenPositive?value>0:value<0)?'negative':'positive');
 const delta=(label,val,badWhenPositive=false)=>'<div class="delta '+signClass(val,badWhenPositive)+'"><span>'+label+'</span><strong>'+fmt(val)+'</strong></div>';
 overlay='feedback';
 let body='<div class="verdict-stamp">'+i(last.good?'check':'deny')+(last.good?t('РЕШЕНИЕ ВЕРНО','CORRECT VERDICT'):t('ОШИБКА СМЕНЫ','INCORRECT VERDICT'))+'</div><h2>'+l(inc.title)+'</h2><p class="modal-body">'+l(inc.body)+'</p><div class="explanation"><b>'+t('Должно быть: ','Correct verdict: ')+actionName(last.answer.action)+'</b><br>'+l(E.reasonLabels[last.answer.reason])+(last.answer.valid.length>1?'<br>'+last.answer.valid.slice(1).map(r=>l(E.reasonLabels[r])).join('<br>'):'')+(last.good&&last.confirmed===false?'<br><span class="negative">'+t('Решение совпало с протоколом, но скан не подтвердил его: −45 к награде.','Correct action, but no scan substantiated it: −45 reward points.')+'</span>':last.good&&last.reason&&!last.reasonVerified?'<br><span class="muted">'+t('Решение верное, но основание не подтверждено.','Correct action, but the reason was not proven.')+'</span>':'')+'</div><div class="delta-row">'+delta(t('Заражение','Infection'),last.delta.infection,true)+delta(t('Бунт','Unrest'),last.delta.unrest,true)+delta(t('Запасы','Supplies'),last.delta.supply)+delta(t('Очки','Points'),last.points)+'</div>'+(E.loss(s)?'<p class="modal-body negative">'+t('Критическое состояние станции.','Station status critical.')+'</p>':'')+'<div class="modal-actions">'+btn('next',E.loss(s)?t('Читать итог','Read outcome'):s.index===5?(s.shift===4?t('Итог кампании','Campaign outcome'):t('Закрыть смену','Close shift')):t('Следующее судно','Next vessel'),'primary')+'</div>';
 modal.innerHTML=wrapModal(body,'feedback-modal '+(last.good?'':'bad'));app.inert=true;modal.querySelector('[data-cmd="next"]')?.focus({preventScroll:true});
}
function toast(txt){toastBox.textContent=txt;toastBox.classList.add('on');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>toastBox.classList.remove('on'),2400)}
function newGame(){s=E.newGame(mode);screen='game';clearOverlay();save();draw();clockBase=performance.now()}
function commitVerdict(reason){if(!pendingVerdict||s.phase!=='case')return;let action=pendingVerdict;clearOverlay();s=E.decide(s,action,reason);scanBusy=false;save();draw(false)}
function runScan(quick=false){if(scanBusy||s.phase!=='case'||s.usedScan)return;if(!s.scans){toast(t('Нет зарядов. Доступен запасной скан за кредиты.','No charges. Reserve scans cost credits.'));return}
 s=E.scan(s);scanBusy=true;save();draw(false);const caseId=E.currentCase(s).id;
 setTimeout(()=>{scanBusy=false;if(s?.phase==='case'&&E.currentCase(s)?.id===caseId){draw(false);if(quick&&!overlay)setOverlay('scaninfo');else toast(t('Сканирование завершено','Scan complete'))}},630)
}
function updateTime(){let el=document.getElementById('timer-value'),par=document.getElementById('timer');if(el&&s){el.textContent=timerText();par.classList.toggle('urgent',s.mode==='normal'&&s.timer<=20&&s.timer>8);par.classList.toggle('critical',s.mode==='normal'&&s.timer<=8)}}
function process(cmd){
 if(!cmd)return;
 if(cmd==='lang'){lang=lang==='ru'?'en':'ru';saveSetting();draw(false);return}
 if(cmd==='mode-normal'||cmd==='mode-relaxed'){mode=cmd==='mode-normal'?'normal':'relaxed';saveSetting();draw(false);return}
 if(cmd==='start'){stored()?setOverlay('confirm-new'):newGame();return}
 if(cmd==='new-confirm'||cmd==='retry'){newGame();return}
 if(cmd==='resume'){let data=stored();if(data){s=data;mode=s.mode;screen='game';clearOverlay();saveSetting();draw();clockBase=performance.now()}return}
 if(cmd==='home'){if(s)save();screen='home';clearOverlay();draw();return}
 if(cmd==='radio'&&s?.phase==='case'&&!scanBusy){setOverlay('radio');return}
 if(cmd==='ask-pilot'&&overlay==='radio'){s=E.ask(s);save();draw(false);return}
 if(cmd==='rules'){if(overlay==='feedback')return;setOverlay('rules');return}
 if(cmd==='pause'){if(overlay==='feedback')return;setOverlay('pause');return}
 if(cmd==='close-modal'){if(overlay!=='feedback')clearOverlay(true);clockBase=performance.now();return}
 if(!s||screen==='home')return;
 if(cmd==='begin'){s=E.beginShift(s);save();clearOverlay();draw();clockBase=performance.now();return}
 if(cmd==='scan'){runScan();return}
 if(cmd==='quick-scan'&&s.phase==='case'&&!scanBusy){if(s.usedScan){setOverlay('scaninfo');return}if(!s.scans){let before=s;s=E.buyScan(s);if(s===before)return}runScan(true);return}
 if(cmd==='buy-scan'){let prev=s;s=E.buyScan(s);if(s!==prev){save();draw(false);runScan()}return}
 if(cmd.startsWith('verdict-')&&s.phase==='case'&&!scanBusy){setOverlay('reason',cmd.split('-')[1]);return}
 if(cmd.startsWith('reason-')&&overlay==='reason'){let q=cmd.slice(7);commitVerdict(q==='none'?null:q);return}
 if(cmd==='next'&&s.phase==='feedback'){s=E.next(s);scanBusy=false;clearOverlay();recordBest();save();draw();clockBase=performance.now();return}
 if(cmd.startsWith('intervene-')&&s.phase==='report'){let before=s;s=E.intervene(s,cmd.slice(10));save();draw(false);if(s!==before)toast(t('Резерв распределён','Emergency reserve allocated'));return}
 if(cmd==='advance'){s=E.advance(s);save();draw();return}
}
document.addEventListener('click',ev=>{const b=ev.target.closest('button[data-cmd]');if(b&&!b.disabled)process(b.dataset.cmd)});
document.addEventListener('keydown',ev=>{
 if(ev.repeat)return;const k=ev.key.toLowerCase();
 if(overlay==='feedback'){if(k==='tab'){ev.preventDefault();modal.querySelector('[data-cmd="next"]')?.focus();return}if(k==='enter'&&document.activeElement?.dataset.cmd!=='next'){ev.preventDefault();process('next')}return}
 if(k==='escape'){ev.preventDefault();if(overlay)process('close-modal');else if(screen==='game')process('pause');return}
 if(overlay){if(k==='p'&&overlay==='pause'){ev.preventDefault();process('close-modal')}if(k==='tab'){const focusables=[...modal.querySelectorAll('button:not(:disabled)')];if(!focusables.length)return;let idx=focusables.indexOf(document.activeElement);if(ev.shiftKey&&idx<=0){ev.preventDefault();focusables.at(-1).focus()}else if(!ev.shiftKey&&idx===focusables.length-1){ev.preventDefault();focusables[0].focus()}}return}
 if(screen!=='game'||!s)return;
 if(k==='p'){ev.preventDefault();process('pause');return}
 if(k==='b'){ev.preventDefault();process('rules');return}
 if(s.phase==='case'){
  let map={s:s.scans?'scan':'buy-scan','1':'verdict-allow','2':'verdict-deny','3':'verdict-quarantine'};
  if(map[k]){ev.preventDefault();process(map[k])}
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){save();if(screen==='game'&&s?.phase==='case'&&!overlay)setOverlay('pause')}clockBase=performance.now()});
window.addEventListener('pagehide',save);
setInterval(()=>{
 let now=performance.now(),dt=Math.min((now-clockBase)/1000,.5);clockBase=now;
 if(screen!=='game'||!s||s.phase!=='case'||document.hidden||overlay==='pause'||overlay==='rules'||overlay==='radio'||s.mode==='relaxed')return;
 if(overlay==='reason'){/* the docking clock remains live while choosing a verdict reason */}
 s=E.tick(s,dt);
 if(s.phase==='feedback'){scanBusy=false;clearOverlay();save();draw(false);return}
 updateTime();const secs=Math.floor(s.timer);if(secs!==saveSeconds){saveSeconds=secs;save()}
},200);
draw();
})();
