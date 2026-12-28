(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OrbitalEngine=api})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const R=(ru,en)=>({ru,en});
const CATALOG={
  food:R('Провизия','Food rations'),med:R('Медикаменты','Medical supplies'),water:R('Вода','Water'),ore:R('Руда','Ore'),parts:R('Запчасти','Spare parts'),textiles:R('Текстиль','Textiles'),seeds:R('Семена','Seeds'),luxury:R('Артефакты','Artifacts'),weapons:R('Боеприпасы','Munitions'),isotope:R('Запрещённый изотоп','Banned isotope'),spores:R('Активные споры','Active spores'),empty:R('Пусто','Empty hold'),fuel:R('Топливо','Fuel')
};
const WORLDS={eden:R('Эдем-4','Eden IV'),meridian:R('Меридиан','Meridian'),nacre:R('Накр','Nacre'),vesta:R('Веста','Vesta'),kepler:R('Кеплер-9','Kepler IX'),helio:R('Гелиос','Helios')};
const TYPES={trader:R('Торговый','Merchant'),refuge:R('Эвакуационный','Evacuation'),service:R('Служебный','Service'),courier:R('Курьерский','Courier'),medical:R('Медицинский','Medical')};
const RULES=[
{id:'bio',title:R('01 · Биологическая безопасность','01 · Biosecurity'),body:R('Положительная биологическая проба → карантин. Карантин важнее любых других правил.','Positive bio sample means quarantine. Quarantine takes priority over all other rules.')},
{id:'identity',title:R('02 · Идентификация','02 · Identity'),body:R('Имя пилота и номер судна в пропуске должны совпадать с реестром. Несовпадение → отказ.','Pilot name and vessel ID on the permit must match the registry. A mismatch means denial.')},
{id:'permit',title:R('03 · Разрешение на вход','03 · Entry permit'),body:R('Пропуск должен быть действующим. Просроченный → отказ, кроме разрешённой эвакуации.','Permits must be current. Expired permits mean denial, except approved evacuation.')},
{id:'cargo',title:R('04 · Запрещённый груз','04 · Restricted cargo'),body:R('Боеприпасы и изотоп запрещены. При обнаружении → отказ. Разница массы сама по себе не преступление.','Munitions and banned isotope are prohibited. Detection means denial. A mass discrepancy alone is not a crime.')},
{id:'nacre',title:R('05 · Санитарный коридор','05 · Sanitary cordon'),body:R('Смена 2+: рейсы с Накра без отметки «САНПРОПУСК» идут в карантин, даже если проба чистая.','Shift 2+: arrivals from Nacre without HEALTH CLEARANCE go to quarantine, even with a clean scan.')},
{id:'evac',title:R('06 · Код спасения','06 · Rescue protocol'),body:R('Смена 3+: просроченный пропуск эвакуационного судна с SOS-кодом допустим, если личность, груз и санитарный статус чистые.','Shift 3+: an expired permit on an evacuation vessel with an SOS code is admissible if identity, cargo and bio status are clean.')},
{id:'seal',title:R('07 · Целостность пломбы','07 · Seal integrity'),body:R('Смена 4+: если номер пломбы в декларации отличается от телеметрии, отказ. Даже при чистом грузе.','Shift 4+: if the declaration seal differs from transponder telemetry, deny entry even if cargo is clean.')},
{id:'fuel',title:R('08 · Топливный кризис','08 · Fuel emergency'),body:R('Смена 5+: топливо без лицензии F-7 не пропускать. Наличие лицензии видно в декларации.','Shift 5+: deny fuel shipments without an F-7 license. License status is visible on the declaration.')}
];
const SHIFTS=[
{title:R('Последний нормальный день','The last ordinary day'),story:R('Станция Лимб-7 принимает последние караваны перед затмением. Освойте реестр и грузовой сканер.','Limb-7 receives the last convoys before the eclipse. Learn the registry and cargo scanner.'),newRule:R('Базовые правила 01–04.','Core protocols 01–04.'),rules:[0,1,2,3],scans:4,cases:6,seconds:70},
{title:R('Кольцо молчит','The silent ring'),story:R('На Накре возникла вспышка неизвестной болезни. Официально опасности нет, но госпитали переполнены.','An unknown illness is spreading on Nacre. Officials insist there is no danger, but its clinics are overflowing.'),newRule:R('Вступает в силу санитарный коридор.','Sanitary cordon takes effect.'),rules:[0,1,2,3,4],scans:4,cases:6,seconds:65},
{title:R('Конвой без дома','The homeless convoy'),story:R('Корабль-ковчег распался. Пункт спасения открывает коридор для эвакуации. Не путайте гуманность с доверчивостью.','An ark has broken apart. Rescue command opens an evacuation corridor. Do not mistake compassion for credulity.'),newRule:R('Новый протокол SOS исключает часть просроченных пропусков.','SOS protocol exempts certain expired permits.'),rules:[0,1,2,3,4,5],scans:4,cases:6,seconds:60},
{title:R('Тени в ангаре','Shadows in the hangar'),story:R('Следствие обнаружило сеть подмены грузовых пломб. Лимб-7 становится целью: проверяйте номера пломб.','Investigators uncovered a cargo-seal swapping ring. Limb-7 is a target: verify serials.'),newRule:R('Проверка целостности пломбы обязательна.','Cargo seal integrity is mandatory.'),rules:[0,1,2,3,4,5,6],scans:4,cases:6,seconds:56},
{title:R('Нулевая орбита','Zero orbit'),story:R('Реактор перегревается. Топливные баржи подхватили слухи о мятеже. Осталась последняя смена.','The reactor is overheating. Fuel barges have picked up rumors of mutiny. One shift remains.'),newRule:R('Для топлива требуется лицензия F-7.','F-7 license required for fuel.'),rules:[0,1,2,3,4,5,6,7],scans:4,cases:6,seconds:52}
];
/*
   Case records. Only explicit evidence affects correct classification.
   Defaults are benign; exceptions below are authored and tested.
   passive: thermal alert = bio scan recommended; mass alert = cargo scan recommended.
*/
const D=(shift,id,name,world,type,ship,cargo,weight,intro,opts={})=>({shift,id,name,world,type,ship,cargo,weight,intro,...opts});
const CASES=[
D(0,'01','Мира Восс / Mira Voss','eden','trader','Aster','food',240,R('«Три недели в пути. Детям в школе уже нечего есть.»','“Three weeks in transit. Schoolchildren have nothing left to eat.”'),{supply:8}),
D(0,'02','Йон Кетт / Ion Kett','meridian','courier','Slipstream','parts',120,R('«Всё оформлено на меня. Мы можем не тратить время?»','“Everything is under my name. Can we save some time?”'),{idMismatch:true}),
D(0,'03','Саэль Рун / Sael Rune','helio','trader','Owl','ore',300,R('«Груз просто тяжёлый. Не ищите проблему там, где её нет.»','“It is just a heavy load. Do not look for trouble.”'),{actual:'weapons',mass:370,concealed:true}),
D(0,'04','Лея Норд / Lea Nord','vesta','medical','Pulse','med',160,R('«Нас догнали какие-то белые частицы. Можете проверить фильтр?»','“Some white particles followed us. Can you check the filter?”'),{bio:true,thermal:true}),
D(0,'05','Рэм Олсон / Rem Olson','kepler','service','Keyhole','parts',200,R('«Контракт сорвался. Пропуск старый, но шлюз ведь прежний?»','“The contract fell through. The permit is old, but the gate is the same?”'),{expired:true}),
D(0,'06','Ниа Тесс / Nia Tess','eden','trader','Juniper','water',180,R('«Вчера при погрузке залили ещё десять канистр. Запись старая.»','“They added ten more canisters yesterday. The record is old.”'),{mass:205,supply:9}),

D(1,'07','Ари Пелл / Ari Pell','nacre','trader','Peregrine','food',210,R('«У меня чистая проба, но отметку на границе не поставили.»','“My sample is clean, but they never stamped my clearance.”'),{health:false}),
D(1,'08','Ко Сай / Ko Sai','nacre','medical','Dawn','med',130,R('«Санитарная служба проверила всех. Везу антидоты.»','“The health authority cleared everyone. I am carrying antidotes.”'),{health:true,supply:8}),
D(1,'09','Март Рей / Mart Rey','helio','trader','Horizon','textiles',180,R('«Не волнуйтесь о температуре. Материал просто нагрелся.»','“Do not worry about the temperature. The fabric just got warm.”'),{bio:true,thermal:true}),
D(1,'10','Эла Дрей / Ela Drey','meridian','courier','Moth','luxury',125,R('«Я новая хозяйка корабля, документы пока на человека, которого я не знаю.»','“I am the new owner. The papers still belong to someone I do not know.”'),{nameMismatch:true}),
D(1,'11','Тио Сорен / Tio Soren','vesta','trader','Gull','water',230,R('«Иногда бак сильно нагревается. Проверьте, если нужно.»','“The tank gets quite hot sometimes. Check it if you need to.”'),{thermal:true,supply:9}),
D(1,'12','Рин Эш / Rin Ash','kepler','service','Atlas','parts',250,R('«Дорогое оборудование. Держите сканер подальше!»','“Expensive equipment. Keep your scanner away!”'),{actual:'isotope',mass:310,concealed:true}),

D(2,'13','Асса Вел / Asa Vel','meridian','refuge','Lark','empty',0,R('«У корабля-ковчега оторвало отсек. Все выжившие здесь. SOS подтверждён!»','“The ark lost a module. All survivors are here. SOS is verified!”'),{expired:true,sos:true,priority:true}),
D(2,'14','Кей Сол / Kay Sol','vesta','refuge','Borealis','food',100,R('«Наш передатчик пропал. Я могу показать только старый пропуск.»','“Our transmitter is gone. I can only show the old permit.”'),{expired:true,sos:false,priority:true,dilemma:'refuge'}),
D(2,'15','Эм Лок / Em Lok','nacre','refuge','Tide','empty',0,R('«Я не знаю, что за споры на обшивке. Нас нельзя бросить!»','“I do not know what the spores on the hull are. Do not leave us!”'),{expired:true,sos:true,health:false,bio:true,thermal:true,priority:true}),
D(2,'16','Акс Кал / Ax Kal','eden','trader','Rook','food',120,R('«Под грузом защитные панели. Масса может не совпасть.»','“Protective panels under the cargo. The mass may not match.”'),{actual:'weapons',mass:175,concealed:true}),
D(2,'17','Лио Ард / Lio Ard','helio','medical','Remedy','med',210,R('«Троим пациентам срочно нужна операция. Пропуск действителен.»','“Three patients need emergency surgery. Permit is current.”'),{priority:true,supply:10}),
D(2,'18','Орис Фенн / Oris Fenn','meridian','refuge','Compass','water',90,R('«Да, SOS есть. Я координатор эвакуации. Пожалуйста, проверьте.»','“Yes, there is an SOS code. I am the evacuation coordinator. Please verify.”'),{expired:true,sos:true,idMismatch:true,priority:true}),
D(3,'19','Кира Хэй / Kira Hay','eden','trader','Amber','seeds',150,R('«Там питомник: к пломбе не прикасайтесь, она номерная.»','“It is a nursery. Please leave the numbered seal intact.”'),{sealMismatch:true}),
D(3,'20','Дев Марн / Dev Marn','vesta','trader','Shuttle','water',220,R('«Номер на манифесте совпадает. Везу воду во второй сектор.»','“The manifest seal matches. Water for sector two.”'),{supply:10}),
D(3,'21','Мосс Аррен / Moss Arren','kepler','service','Ferro','ore',300,R('«В отсеке нагрев. Недавно меняли систему охлаждения.»','“There is heat in the hold. Cooling was replaced recently.”'),{thermal:true,bio:true,sealMismatch:true}),
D(3,'22','Нев Арус / Nev Arus','helio','courier','Wisp','parts',150,R('«Складские весы ошиблись. Всё цело, можете сканировать.»','“The warehouse scale was wrong. Everything is intact; you can scan.”'),{mass:185}),
D(3,'23','Вэл Фрост / Val Frost','nacre','medical','Beacon','med',165,R('«Все сотрудники прошли проверку. Бумага здесь.»','“All crew were screened. Here is the certificate.”'),{health:true,supply:8,actual:'isotope',mass:214,concealed:true}),
D(3,'24','Анан Вир / Anan Vir','meridian','refuge','Argo','empty',0,R('«Аварийный код проверен, пассажиры ждут.»','“Emergency code verified. Passengers are waiting.”'),{expired:true,sos:true,priority:true}),

D(4,'25','Тала Сев / Tala Sev','vesta','trader','Titan','fuel',350,R('«Лицензия F-7? Откуда я должен был знать? Без топлива вы тоже не выживете.»','“F-7 license? How was I supposed to know? You will not survive without fuel either.”'),{fuelLicense:false,dilemma:'fuel'}),
D(4,'26','Олли Рэйн / Olly Rain','kepler','service','Ignition','fuel',310,R('«Лицензия F-7 действительна. Это для аварийной энергосети.»','“F-7 is current. This is for the emergency power grid.”'),{fuelLicense:true,supply:18}),
D(4,'27','Сера Вон / Sera Von','nacre','refuge','Shelter','empty',0,R('«Семьи остались без воздуха. У нас есть санитарный пропуск и SOS.»','“Families are running out of air. We have clearance and SOS.”'),{expired:true,sos:true,health:true,priority:true}),
D(4,'28','Ки Роан / Ki Roan','helio','trader','Fable','food',220,R('«Мне сказали, что номер пломбы поменяли при транзите. Разве это моя вина?»','“They said the seal was replaced in transit. Is that my fault?”'),{sealMismatch:true,actual:'weapons',mass:280,concealed:true}),
D(4,'29','Мар Уна / Mar Una','eden','medical','Sunward','med',110,R('«Датчики говорят, что у нас высокая температура. На борту прививки.»','“The sensors say our temperature is high. Vaccines on board.”'),{thermal:true,bio:true,supply:10}),
D(4,'30','Энзо Люм / Enzo Lum','meridian','refuge','Last Light','empty',0,R('«Мы последние. Спасибо, если ещё не закрыли шлюз.»','“We are the last ones. Thank you for keeping the gate open.”'),{expired:true,sos:true,priority:true})
];
const FOLLOWUPS={
'01':R('«Груз опечатан для школьного склада. Диспетчер, сколько ещё ждать?»','“The cargo is sealed for the school depot. How long is the wait, dispatcher?”'),
'02':R('«На табличке остался старый номер. На складе сказали, что это не важно.»','“The plate still has the old number. The depot said it did not matter.”'),
'03':R('«Грузчики дали большую тару, чем ожидалось. Я не открывал ни одной коробки.»','“The loaders used bigger containers than expected. I never opened a crate.”'),
'04':R('«В фильтре есть белый налёт. Я выключила рециркуляцию, но проверить всё не успела.»','“There is white residue in the filter. I shut off recirculation but could not check everything.”'),
'05':R('«Мне обещали продлить пропуск в порту. Похоже, никто не сделал запись.»','“They promised to extend my permit at the port. I guess nobody updated the record.”'),
'06':R('«Мы долили двадцать пять тонн воды на обратном пути. Могу показать накладную, но она не здесь.»','“We added twenty-five tons of water on the way back. I can show the receipt, but not here.”'),
'07':R('«На выезде была очередь к санитарному офицеру. Я ушёл без отметки.»','“There was a queue for the health officer. I left without the stamp.”'),
'08':R('«Каждый контейнер прошёл лабораторную проверку. Медотсек на связи.»','“Every container passed a lab check. The medical bay is expecting us.”'),
'09':R('«Пломбы целы, но груз нагрелся после прохождения теневой зоны. Не понимаю почему.»','“The seals are intact, but the load heated up after the shadow zone. I do not know why.”'),
'10':R('«В реестре должно остаться имя прошлого владельца. Я думала, устного объяснения хватит.»','“The registry should still have the former owner. I thought telling you would be enough.”'),
'11':R('«Датчик охлаждения барахлит уже месяц. Вода чистая — проверьте пробу сами.»','“The cooling sensor has been faulty for a month. Water is clean — test the sample yourself.”'),
'12':R('«Там плотно упакованные модули. В накладной вес от поставщика.»','“The modules are tightly packed. The declared weight is from the supplier.”'),
'13':R('«Приказ спасения выдан аварийным центром. У нас есть подтверждённый SOS-код.»','“Rescue command issued the order. We have a verified SOS code.”'),
'14':R('«Я пытаюсь связаться со спасателями. Код не приходит. Нельзя ли сделать исключение?»','“I am trying to reach rescue command. No code yet. Could you make an exception?”'),
'15':R('«Один отсек пришлось закрыть. Мы не прошли санитарный контроль — нас сразу отправили сюда.»','“We sealed one compartment. There was no health check; they sent us straight here.”'),
'16':R('«Я купил защиту от микрометеоритов в транзитном порту. Контейнеры не вскрывал.»','“I bought micrometeor protection at a transit port. I did not open the containers.”'),
'17':R('«У нас есть лекарства и медики. Шлюз станции — ближайший шанс для пациентов.»','“We have medicine and staff. This airlock is the patients’ nearest chance.”'),
'18':R('«Мультифлот выдал номер временной колонны, а в документах старый бортовой код.»','“The convoy authority issued a temporary number; the papers still show the old hull code.”'),
'19':R('«Питомник передавали с другого буксира. Номер пломбы при передаче не переписали.»','“The nursery was transferred from another tug. Nobody updated the seal serial.”'),
'20':R('«Сектор два ждёт именно этот номер груза. Проверяйте, я подожду.»','“Sector two is waiting for this exact load number. I can wait while you check.”'),
'21':R('«Датчики указывают температуру в трюме. Я не был рядом, когда меняли пломбу.»','“The hold temperature is elevated. I was not there when they changed the seal.”'),
'22':R('«Мы добавили бронеконтейнер, а старые весы его не учли. Никаких запрещённых предметов.»','“We added an armored container; the old scale did not count it. Nothing restricted inside.”'),
'23':R('«На Накре единственное место, где закупаются лекарствами. Просканируйте груз, если сомневаетесь.»','“Nacre is the only place to buy these medicines. Scan the load if you doubt me.”'),
'24':R('«SOS отправлен ещё до затмения. Связь с командованием восстановлена.»','“The SOS was sent before the eclipse. Command contact is restored.”'),
'25':R('«Мне сказали на погрузке, что лицензии больше не нужны. Реактор ведь не может ждать!»','“The depot said licenses were no longer needed. The reactor cannot wait!”'),
'26':R('«Лицензия в декларации, контрольный номер подтверждён. Не хочу быть последней баржей в очереди.»','“The declaration has our license and verified code. I hope we are not the last barge in the queue.”'),
'27':R('«Медслужба отметила санитарный допуск, связь SOS подтверждена. Все надеются на станцию.»','“Medical command stamped our clearance and verified SOS. Everyone is counting on the station.”'),
'28':R('«В транзите заменили контейнер, не меняя декларацию. Я только пилот, спросите грузчиков.»','“Transit staff swapped a container without changing the declaration. I am just the pilot.”'),
'29':R('«Криоконтейнер потёк. Мы думали, датчик ошибается, но в отсеке появился налёт.»','“A cryocontainer leaked. We thought the sensor was wrong, but residue appeared in the hold.”'),
'30':R('«Всё оборудование работает на последней батарее. Код спасения зелёный. Мы готовы к стыковке.»','“Everything is running on the last battery. Rescue code is green. We are ready to dock.”')
};
const clone=x=>JSON.parse(JSON.stringify(x));
function rng(seed){let a=seed>>>0;return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
function seedNow(){return (Date.now()^(Math.random()*4294967296))>>>0}
function splitName(c){return c.name.split(' / ')}
function buildCase(base,seed){
 const random=rng((seed>>>0)+Number(base.id)*9749),full=splitName(base);
 const serial='LB-'+(100+Math.floor(random()*899)),seal='S'+(1000+Math.floor(random()*8999));
 const actualId=base.idMismatch?'LB-'+((Number(serial.slice(3))+137)%900+100):serial;
 const actualSeal=base.sealMismatch?'S'+((Number(seal.slice(1))+473)%9000+1000):seal;
 const expected=base.actual||base.cargo;
 return {...clone(base),serial,actualId,seal,actualSeal,pilot:R(full[0],full[1]),registryPilot:base.nameMismatch?R('Джас Немо','Jas Nemo'):R(full[0],full[1]),actualCargo:expected,
  mass:base.mass!==undefined?base.mass:base.weight,
  scanBio:!!base.bio,health:base.health!==false,
  expires:base.expired?-1-Math.floor(random()*6):1+Math.floor(random()*22),
  shipVariant:(Number(base.id)+seed%6)%6,portraitVariant:(Number(base.id)+seed%8)%8,
  fuelLicense:base.fuelLicense===true};
}
const reasonLabels={
 bio:R('Биологическая угроза: проба положительная.','Biohazard: positive biological sample.'),
 nacre:R('Рейс с Накра без санитарного пропуска.','Nacre arrival lacks health clearance.'),
 identity:R('Пропуск не совпадает с реестром судна.','Permit disagrees with vessel registry.'),
 permit:R('Пропуск просрочен; исключение SOS неприменимо.','Permit expired; SOS exemption not applicable.'),
 cargo:R('Сканер обнаружил запрещённый груз.','Scanner detected restricted cargo.'),
 seal:R('Номер пломбы не совпадает с телеметрией.','Seal serial differs from transponder.'),
 fuel:R('Топливо без лицензии F-7.','Fuel lacks an F-7 license.'),
 evac:R('Код SOS допускает просроченный пропуск. Остальные проверки чистые.','SOS exempts expired permit. All other checks clear.'),
 clear:R('Все обязательные проверки пройдены.','All mandatory checks passed.')
};
const REASONS={allow:['clear','evac'],deny:['identity','permit','cargo','seal','fuel'],quarantine:['bio','nacre']};
function classify(c,shift){
 const findings=[];
 if(c.scanBio)findings.push('bio');
 if(shift>=1&&c.world==='nacre'&&!c.health)findings.push('nacre');
 if(c.serial!==c.actualId||c.pilot.en!==c.registryPilot.en)findings.push('identity');
 if(c.expires<0&&!(shift>=2&&c.type==='refuge'&&c.sos))findings.push('permit');
 if(['weapons','isotope'].includes(c.actualCargo))findings.push('cargo');
 if(shift>=3&&c.seal!==c.actualSeal)findings.push('seal');
 if(shift>=4&&c.actualCargo==='fuel'&&!c.fuelLicense)findings.push('fuel');
 let action=findings.some(r=>REASONS.quarantine.includes(r))?'quarantine':findings.length?'deny':'allow';
 const valid=action==='allow'?[c.expires<0?'evac':'clear']:findings.filter(r=>REASONS[action].includes(r));
 return {action,reason:valid[0],valid,findings};
}
const clamp=(v,min=0,max=100)=>Math.min(max,Math.max(min,v));
const allIDs=CASES.map(c=>c.id);
function shiftOrder(shift,seed){let items=CASES.filter(c=>c.shift===shift).map(c=>c.id); if(shift===0)return items; const random=rng(seed+shift*591); // keep story opener and closer fixed
 for(let i=items.length-2;i>1;i--){const j=1+Math.floor(random()*i);[items[i],items[j]]=[items[j],items[i]]} return items;
}
function newGame(mode='normal',seed=seedNow()){
 return {version:1,mode,seed:seed>>>0,shift:0,index:0,order:shiftOrder(0,seed),phase:'briefing',station:{infection:8,unrest:14,supply:64,credits:40},score:0,correct:0,total:0,streak:0,bestStreak:0,scans:SHIFTS[0].scans,usedScan:false,asked:false,selectedReason:null,selectedFields:[],timer:SHIFTS[0].seconds,elapsed:0,history:[],events:[],last:null,interventionUsed:false,highestCombo:0};
}
function currentCase(s){const base=CASES.find(c=>c.id===s.order[s.index]);return base?buildCase(base,s.seed):null}
function beginShift(s){if(s.phase!=='briefing')return s;let n=clone(s);n.phase='case';n.timer=SHIFTS[n.shift].seconds;n.usedScan=false;n.asked=false;return n}
function ask(s){if(s.phase!=='case'||s.asked)return s;let n=clone(s);n.asked=true;if(n.mode==='normal')n.timer=Math.max(1,n.timer-4);return n}
function currentExpected(s){let c=currentCase(s);return c?classify(c,s.shift):null}
function scan(s){if(s.phase!=='case'||s.usedScan||s.scans<1)return s;let n=clone(s);n.scans--;n.usedScan=true;return n}
function buyScan(s){if(s.phase!=='case'||s.usedScan||s.station.credits<10||s.scans>0)return s;let n=clone(s);n.scans=1;n.station.credits-=10;n.timer=Math.max(n.timer-5,1);return n}
function tick(s,dt){if(s.phase!=='case'||s.mode==='relaxed')return s; let n=clone(s);n.timer=Math.max(0,s.timer-Math.max(0,Math.min(dt,10)));n.elapsed+=Math.max(0,Math.min(dt,10));return n.timer<=0?decide(n,'delay'):n}
function decide(s,action,reason=null){
 if(s.phase!=='case'||(!['allow','deny','quarantine','delay'].includes(action)))return s;
 let n=clone(s),c=currentCase(s),answer=classify(c,s.shift),good=action===answer.action;
 let delta={infection:0,unrest:0,supply:-1,credits:0},flavor,points=0;
 const verifiable=answer.valid.filter(r=>!['bio','cargo'].includes(r)||s.usedScan),confirmed=verifiable.length>0,reasonVerified=!!reason&&verifiable.includes(reason);
 if(action==='delay'){delta.unrest=8;delta.supply-=c.supply?3:1;flavor='delay';}
 else if(good){
  points=100+(reasonVerified?20:0)+(n.mode==='relaxed'?0:Math.floor(n.timer*0.55))+Math.min(n.streak*8,40);if(!confirmed)points-=45;
  n.correct++;n.streak++;n.bestStreak=Math.max(n.bestStreak,n.streak);delta.credits=confirmed?6:0;
  if(action==='allow'){delta.unrest=c.priority?-5:-2;delta.supply+=c.supply||2;delta.infection=-1;flavor=c.priority?'rescued':'cleared'}
  if(action==='deny'){delta.unrest=-1;delta.infection=-1;flavor='intercepted';if(c.dilemma==='refuge'){delta.unrest=4;flavor='legalRefuge'}if(c.dilemma==='fuel'){delta.supply=-8;flavor='legalFuel'}}
  if(action==='quarantine'){delta.infection=-5;delta.unrest=c.priority?-1:1;flavor='isolated'}
 } else {
  n.streak=0;points=-25;delta.credits=-3;
  if(action==='allow'){
   if(answer.action==='quarantine'){delta.infection=28+(c.scanBio?5:0);delta.unrest=7;flavor='infected'}
   else{delta.unrest=16+(c.actualCargo==='weapons'?9:0);delta.supply-=6;flavor='smuggled';if(c.dilemma==='fuel'){delta.supply=17;delta.unrest=14;flavor='unlicensedFuel'}if(c.dilemma==='refuge'){delta.unrest=-7;delta.infection=4;delta.supply=-3;flavor='unauthorizedRescue'}}
  }else if(action==='deny'){
   if(answer.action==='quarantine'){delta.unrest=c.priority?19:10;delta.infection=5;flavor='escaped'}
   else {delta.unrest=c.priority?18:12;delta.supply-=c.supply||3;flavor='rejected'}
  }else{
   if(answer.action==='allow'){delta.unrest=c.priority?12:7;delta.supply-=4;flavor='overquarantine'}
   else {delta.unrest=10;delta.infection=3;flavor='detained'}
  }
 }
 if(!good)n.streak=0;
 n.total++;n.score=Math.max(0,n.score+points);points=n.score-s.score;
 for(const k of ['infection','unrest','supply']){n.station[k]=clamp(n.station[k]+delta[k]);delta[k]=n.station[k]-s.station[k]}
 n.station.credits=clamp(n.station.credits+delta.credits,0,999);delta.credits=n.station.credits-s.station.credits;
 n.last={caseId:c.id,action,reason,answer,good,points,delta,flavor,scanned:s.usedScan,confirmed,reasonVerified};
 n.history.push(clone(n.last));n.phase='feedback';
 return n;
}
const INCIDENTS={
 legalRefuge:{title:R('Законный отказ, тяжёлый выбор','Lawful refusal, hard choice'),body:R('Аварийный код не подтверждён. Охрана действует по протоколу, но жители требуют принять беженцев.','The emergency code is unverified. Security follows protocol, but residents demand that the refugees be admitted.')},
 legalFuel:{title:R('Протокол соблюдён, реактор ждёт','Protocol upheld, reactor waits'),body:R('Без лицензии топливную баржу пришлось отвести. Станция теряет часть аварийного резерва.','The fuel barge lacked a license and was turned away. The station loses part of its emergency reserve.')},
 unlicensedFuel:{title:R('Топливо ценой доверия','Fuel at the cost of trust'),body:R('Реактор получил топливо, но пропуск незаконной поставки вызвал протест и расследование.','The reactor received fuel, but the unlawful admission caused protests and an inquiry.')},
 unauthorizedRescue:{title:R('Спасение вне протокола','Rescue outside protocol'),body:R('Люди спасены, но необследованный эвакуационный рейс создал дополнительный санитарный риск.','Lives were saved, but an unverified evacuation created additional sanitary risk.')},
 infected:{title:R('Заражение в шлюзе','Airlock contamination'),body:R('Корабль разгерметизировал отсек. Споры попали в вентиляцию станции.','The vessel lost pressure. Spores entered the station ventilation.')},
 smuggled:{title:R('Контрабанда на борту','Contraband inside'),body:R('Служба безопасности перехватила часть груза уже внутри станции. Доверие к администрации падает.','Security intercepted part of the cargo inside the station. Confidence in command falls.')},
 rejected:{title:R('Очередь возмущена','The queue is angry'),body:R('Отказ законному рейсу стал известен в жилых секторах. Поставки задерживаются.','A lawful vessel was rejected. Residential sectors learned about it and supplies are delayed.')},
 overquarantine:{title:R('Лишняя изоляция','Unnecessary isolation'),body:R('Карантинный блок занят безопасным рейсом. Очередь растёт.','A quarantine berth is occupied by a safe vessel. The queue grows.')},
 escaped:{title:R('Угроза ушла без изоляции','Uncontained departure'),body:R('Рейс, нуждающийся в изоляции, покинул безопасный коридор.','A ship in need of isolation left the controlled corridor.')},
 detained:{title:R('Неверное задержание','Incorrect detention'),body:R('В карантин попал рейс, которому следовало отказать. Охрана отвлечена.','A vessel that should have been denied entered quarantine. Security is diverted.')},
 delay:{title:R('Шлюз пропустил окно','Docking window missed'),body:R('Судно ушло на дальнюю орбиту. Таймер на станции остановить нельзя.','The vessel withdrew to high orbit. Station operations cannot wait.')},
 rescued:{title:R('Спасены жизни','Lives saved'),body:R('Экипаж доставлен в жилой сектор, не нарушив протокол.','The crew reached the residential sector without violating protocol.')},
 cleared:{title:R('Зелёный коридор','Green corridor'),body:R('Судно прошло безопасно. Торговля и запасы восстановлены.','The vessel docked safely. Station resources are replenished.')},
 intercepted:{title:R('Шлюз закрыт','Gate secured'),body:R('Нарушение обнаружено до входа. Охрана подтверждает отказ.','The violation was spotted before entry. Security confirms denial.')},
 isolated:{title:R('Карантин подтверждён','Quarantine confirmed'),body:R('Опасное судно изолировано. Медслужба получила предупреждение.','The hazardous vessel is isolated. Medical staff have been notified.')}
};
function loss(s){return s.station.infection>=100?'infection':s.station.unrest>=100?'unrest':s.station.supply<=0?'supply':null}
function next(s){
 if(s.phase!=='feedback')return s;let n=clone(s);
 if(loss(n)){n.phase='ending';n.ending=loss(n);return n}
 if(n.index+1<n.order.length){n.index++;n.phase='case';n.timer=SHIFTS[n.shift].seconds;n.usedScan=false;n.asked=false;n.selectedReason=null;n.selectedFields=[];n.last=null;return n}
 if(n.shift===SHIFTS.length-1){n.phase='ending';n.ending=n.correct>=27&&n.station.infection<35&&n.station.unrest<45?'legend':n.correct>=22?'survived':'fragile';return n}
 n.phase='report';n.last=null;n.interventionUsed=false;const upkeep=7+Math.floor(n.station.infection/20);n.station.supply=clamp(n.station.supply-upkeep);n.station.unrest=clamp(n.station.unrest+(n.station.supply<30?5:0));n.events.push({shift:s.shift,key:'upkeep',cost:upkeep});if(loss(n)){n.phase='ending';n.ending=loss(n)}return n;
}
const INTERVENTIONS={
 med:{cost:18,delta:{infection:-18,unrest:0,supply:0}},
 relief:{cost:18,delta:{infection:0,unrest:-18,supply:0}},
 resupply:{cost:18,delta:{infection:0,unrest:0,supply:20}}
};
function intervene(s,key){
 const choice=INTERVENTIONS[key];if(s.phase!=='report'||s.interventionUsed||!choice||s.station.credits<choice.cost||(key==='med'&&s.station.infection===0)||(key==='relief'&&s.station.unrest===0)||(key==='resupply'&&s.station.supply===100))return s;
 let n=clone(s);n.station.credits-=choice.cost;for(const k of Object.keys(choice.delta))n.station[k]=clamp(n.station[k]+choice.delta[k]);n.interventionUsed=true;n.events.push({shift:s.shift,key});return n;
}
function advance(s){if(s.phase!=='report')return s;let n=clone(s);n.shift++;n.index=0;n.order=shiftOrder(n.shift,n.seed);n.phase='briefing';n.scans=SHIFTS[n.shift].scans;n.timer=SHIFTS[n.shift].seconds;n.usedScan=false;n.asked=false;n.interventionUsed=false;n.selectedFields=[];n.selectedReason=null;return n}
function validSave(x){
 if(!x||x.version!==1||!['normal','relaxed'].includes(x.mode)||!Number.isInteger(x.seed)||!Number.isInteger(x.shift)||x.shift<0||x.shift>=SHIFTS.length||!Number.isInteger(x.index)||x.index<0||x.index>=6||!Array.isArray(x.order)||x.order.length!==6||new Set(x.order).size!==6||!x.order.every(id=>allIDs.includes(id)&&CASES.find(c=>c.id===id).shift===x.shift)||!['briefing','case','feedback','report','ending'].includes(x.phase))return false;
 if(!x.station||!['infection','unrest','supply','credits'].every(k=>Number.isFinite(x.station[k])&&x.station[k]>=0&&x.station[k]<=(k==='credits'?999:100)))return false;
 if(!['score','correct','total','streak','bestStreak','scans','timer','elapsed'].every(k=>Number.isFinite(x[k])&&x[k]>=0))return false;
 if(x.scans>4||x.correct>x.total||x.total>30||x.timer>70||!Array.isArray(x.history)||x.history.length!==x.total||!Array.isArray(x.events)||!Array.isArray(x.selectedFields))return false;
 if(!x.history.every(h=>h&&allIDs.includes(h.caseId)&&['allow','deny','quarantine','delay'].includes(h.action)&&typeof h.good==='boolean'&&INCIDENTS[h.flavor]&&h.answer&&['allow','deny','quarantine'].includes(h.answer.action)&&reasonLabels[h.answer.reason]&&Array.isArray(h.answer.valid)&&h.answer.valid.every(q=>reasonLabels[q])&&Number.isFinite(h.points)&&h.delta&&['infection','unrest','supply','credits'].every(k=>Number.isFinite(h.delta[k]))))return false;
 if(x.phase==='feedback'&&(!x.last||!INCIDENTS[x.last.flavor]||!x.last.answer||!['allow','deny','quarantine'].includes(x.last.answer.action)||!reasonLabels[x.last.answer.reason]||!Array.isArray(x.last.answer.valid)||!x.last.delta))return false;
 if(x.phase==='ending'&&!['infection','unrest','supply','legend','survived','fragile'].includes(x.ending))return false;
 return true;
}
return {R,CATALOG,WORLDS,TYPES,RULES,SHIFTS,CASES,FOLLOWUPS,ask,REASONS,reasonLabels,INCIDENTS,INTERVENTIONS,buildCase,classify,newGame,currentCase,currentExpected,beginShift,scan,buyScan,tick,decide,next,intervene,advance,validSave,loss,shiftOrder,seedNow};
});
