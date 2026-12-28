// ABYSS: Ocean Drain — deterministic scaled ocean equilibrium and water processing.
// "m³" below denotes a model cubic metre (planet mass/geometry is compressed for gameplay).
// Bathymetry is shared by every renderer and collision query. All drainage is accounted
// for: collected water is either in the reservoir or sold through processing.
const TAU=2*Math.PI;
export const WORLD_SPAN=2048;
export const MIN_LEVEL=-110, MAX_LEVEL=0;
const limit=(v,l,h)=>Math.max(l,Math.min(h,v));
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const wrap=(v,span)=>((v%span)+span)%span;
const rawTerrain=(u,v)=>{
  const a=TAU*u,b=TAU*v;
  return .46*Math.sin(a+.86*Math.sin(b))*Math.cos(b-.32*Math.cos(a))
    +.25*Math.cos(2*a-b+.8*Math.sin(b))
    +.19*Math.sin(3*b+1.2*Math.sin(a+b))
    +.095*Math.cos(4*a+3*b)
    +.048*Math.sin(7*a-5*b+.6*Math.cos(3*a))
    +.025*Math.cos(11*a+9*b)
    +.011*Math.sin(21*a-13*b);
};
const GRID=160;
let rawMin=Infinity,rawMax=-Infinity;
for(let i=0;i<GRID;i++)for(let j=0;j<GRID;j++){const r=rawTerrain(i/GRID,j/GRID);rawMin=Math.min(rawMin,r);rawMax=Math.max(rawMax,r);}
export function terrainHeight(x,z){
  x=finite(x);z=finite(z);
  const raw=rawTerrain(wrap(x,WORLD_SPAN)/WORLD_SPAN,wrap(z,WORLD_SPAN)/WORLD_SPAN);
  const v=limit((raw-rawMin)/(rawMax-rawMin),0,1);
  let h=-110+108*v;
  // Three submerged topographic shelves adjacent to the arrival deck.
  // Compact smooth ridges produce real emergent land, not spawned island props.
  for(const [cx,cz,top,radius] of [[96,110,-.60,94],[-115,135,-11.5,83],[520,25,-24,102]]){
    const dx=Math.min(wrap(x-cx,WORLD_SPAN),wrap(cx-x,WORLD_SPAN));
    const dz=Math.min(wrap(z-cz,WORLD_SPAN),wrap(cz-z,WORLD_SPAN));
    const d=Math.hypot(dx,dz)/radius;
    const blend=d>=1?0:d<=.20?1:(()=>{const t=(d-.2)/.8;return 1-t*t*(3-2*t)})();
    h+=Math.max(0,top-h)*blend;
  }
  return h;
}
// Uniform spatial samples with prefix sums integrate max(level - seabed, 0).
// This is an area-weighted volume, not a level derived linearly from progress.
const heights=[];
for(let i=0;i<GRID;i++)for(let j=0;j<GRID;j++)heights.push(terrainHeight((i+.5)*WORLD_SPAN/GRID,(j+.5)*WORLD_SPAN/GRID));
heights.sort((a,b)=>a-b);
const prefix=new Float64Array(heights.length+1);
for(let i=0;i<heights.length;i++)prefix[i+1]=prefix[i]+heights[i];
function wettedCount(level){let lo=0,hi=heights.length;while(lo<hi){const mid=(lo+hi)>>>1;if(heights[mid]<level)lo=mid+1;else hi=mid;}return lo;}
function rawVolume(level){const n=wettedCount(level);return Math.max(0,level*n-prefix[n]);}
export const TOTAL_VOLUME=870000;
const volumeScale=TOTAL_VOLUME/rawVolume(0);
export function volumeAtLevel(level){return level>=0?TOTAL_VOLUME:level<=MIN_LEVEL?0:rawVolume(level)*volumeScale;}
export function levelFromVolume(volume){
  if(!(volume>0))return MIN_LEVEL;
  if(volume>=TOTAL_VOLUME)return 0;
  let lo=MIN_LEVEL,hi=0;
  for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(volumeAtLevel(mid)<volume)lo=mid;else hi=mid;}
  return (lo+hi)/2;
}
export function floodedFraction(level){return wettedCount(level)/heights.length;}
export const LANDMARKS=Object.freeze([
  ['shoal','First Shoal','Первый риф',96,110],
  ['wreck','Sunken Freighter','Затонувший грузовоз',-115,135],
  ['station','Lost Observatory','Забытая обсерватория',520,25],
  ['arch','Abyss Arch','Арка бездны',160,-120],
  ['trench','Ancient Trench','Древний желоб',-380,-100]
].map(([id,name,ru,x,z])=>Object.freeze({id,name,ru,x,z,height:terrainHeight(x,z)})));
const makeTool=(id,name,ru,rate,cost,tank,desc,ruDesc)=>Object.freeze({id,name,ru,rate,cost,tank,desc,ruDesc});
export const TOOLS=Object.freeze([
  makeTool('cup','Siphon cup','Сифонная кружка',8,0,180,'A hand-held micro-collector. Start by filling it from the sea.','Ручной микросборник. Начни с набора воды из океана.'),
  makeTool('flask','Vacuum flask','Вакуумная фляга',18,350,450,'Vacuum intake collects a continuous stream.','Вакуумный забор собирает воду непрерывным потоком.'),
  makeTool('handpump','Hand pump','Ручной насос',32,1800,850,'A mechanical piston makes every second count.','Механический поршень увеличивает производительность.'),
  makeTool('backpack','Pressure backpack','Напорный ранец',58,5500,1650,'A powered portable suction line with a larger reservoir.','Мобильная всасывающая линия с большим резервуаром.'),
  makeTool('turbine','Jet turbine','Струйная турбина',97,11500,3000,'A compact continuous-flow centrifuge.','Компактная проточная центрифуга.'),
  makeTool('bore','Subsea lift','Глубинный лифт',148,21000,5000,'An engineered suction riser built for deep water.','Инженерный подъёмник для глубинной воды.'),
  makeTool('refinery','Cryo refinery','Крио-реактор',215,36000,7600,'Compresses a high-throughput stream before processing.','Сжимает большой поток перед обработкой.'),
  makeTool('manifold','Ocean manifold','Океанский коллектор',300,57000,11000,'Industrial arrays merge multiple flow lines.','Промышленные линии работают совместно.'),
  makeTool('extractor','Abyss extractor','Экстрактор бездны',420,86000,16000,'High-pressure field seals stabilize the intake.','Высокое давление стабилизирует всасывание.'),
  makeTool('singularity','Orbital siphon','Орбитальный сифон',580,118000,22000,'The final planetary-scale transfer system.','Финальный комплекс переноса воды планетарного масштаба.')
]);
const makeUpgrade=(id,name,ru,max,cost,desc,ruDesc)=>Object.freeze({id,name,ru,max,cost,desc,ruDesc});
export const UPGRADES=Object.freeze([
  makeUpgrade('tank','Reservoir extension','Расширение резервуара',3,850,'+40% storage per level; fewer returns to processing.','+40% объёма за уровень, реже разгружай бак.'),
  makeUpgrade('flow','Pump efficiency','КПД насосов',3,1500,'+12% manual flow per level.','+12% скорости ручного забора за уровень.'),
  makeUpgrade('purity','Purification','Очистка воды',3,2000,'+8% sale value per level; credits only when water is processed.','+8% цены за уровень; кредиты только за переработку воды.'),
  makeUpgrade('auto','Subsea pump network','Сеть глубинных насосов',3,10000,'Deploy fixed intakes to remaining flooded basins and automatically process their actual water flow.','Размести стационарные насосы в затопленных впадинах для автоматического забора и переработки.')
]);
const UPGRADE_COSTS=Object.freeze({tank:[850,3600,12800],flow:[1500,6200,22000],purity:[2000,7500,26000],auto:[10000,41000,120000]});
const AUTO_RATES=Object.freeze([0,25,80,180]);
const tools=new Map(TOOLS.map(t=>[t.id,t]));
const upgrades=new Map(UPGRADES.map(t=>[t.id,t]));
const active=s=>tools.get(s.tool)||TOOLS[0];
const up=(s,id)=>s.upgrades[id]||0;
const creditRate=s=>1+.08*up(s,'purity');
const capacity=s=>active(s).tank*(1+.4*up(s,'tank'));
const flowRate=s=>active(s).rate*(1+.12*up(s,'flow'));
export function upgradeCost(s,id){const lv=upgrades.get(id);const level=up(s,id);return lv&&level<lv.max?UPGRADE_COSTS[id][level]:Infinity;}
export function createState(){return {
  version:1,remaining:TOTAL_VOLUME,tank:0,sold:0,credits:0,elapsed:0,tool:'cup',owned:['cup'],
  upgrades:{tank:0,flow:0,purity:0,auto:0},x:0,z:0,yaw:0,pitch:-.20
};}
export function status(s){
  const remaining=limit(finite(s.remaining,TOTAL_VOLUME),0,TOTAL_VOLUME);
  const level=levelFromVolume(remaining);
  return {level,remaining,total:TOTAL_VOLUME,percent:100*(1-remaining/TOTAL_VOLUME),credits:s.credits,
    tank:s.tank,capacity:capacity(s),rate:flowRate(s),tool:s.tool,toolDef:active(s),autoRate:AUTO_RATES[up(s,'auto')],
    elapsed:s.elapsed,done:remaining<=1e-6,floodedFraction:floodedFraction(level),sold:s.sold,
    upgradeLevels:{...s.upgrades},creditRate:creditRate(s),
    emerged:LANDMARKS.filter(l=>remaining<=1e-6||level<=l.height).map(l=>l.id),
    nextLandmark:[...LANDMARKS].sort((a,b)=>b.height-a.height).find(l=>level>l.height)||null};
}
export function depthAt(s,x,z){return Math.max(0,levelFromVolume(s.remaining)-terrainHeight(x,z));}
function event(ok,more={}){return {ok,...more};}
export function buyTool(s,id){
  const t=tools.get(id);if(!t)return event(false,{reason:'unknown'});
  if(s.owned.includes(id))return event(false,{reason:'owned'});
  // Sequential progression preserves economic pacing and makes each physical tier relevant.
  const i=TOOLS.indexOf(t);
  if(i&& !s.owned.includes(TOOLS[i-1].id))return event(false,{reason:'locked'});
  if(s.credits+1e-9<t.cost)return event(false,{reason:'credits'});
  s.credits=Math.max(0,s.credits-t.cost);s.owned.push(id);s.tool=id;
  return event(true,{id,cost:t.cost});
}
export function equipTool(s,id){
  if(!tools.has(id)||!s.owned.includes(id))return event(false,{reason:'locked'});
  const cap=tools.get(id).tank*(1+.4*up(s,'tank'));
  if(s.tank>cap+1e-6)return event(false,{reason:'tank-full'});
  s.tool=id;return event(true,{id});
}
export function buyUpgrade(s,id){
  const u=upgrades.get(id);if(!u)return event(false,{reason:'unknown'});
  const price=upgradeCost(s,id);
  if(!Number.isFinite(price))return event(false,{reason:'max'});
  if(s.credits+1e-9<price)return event(false,{reason:'credits'});
  // The installed network has a dedicated line to the remaining flooded basins.
  if(id==='auto' && TOOLS.indexOf(active(s))<3 && !s.owned.includes('backpack'))return event(false,{reason:'locked'});
  s.credits=Math.max(0,s.credits-price);s.upgrades[id]++;
  return event(true,{id,level:s.upgrades[id],cost:price});
}
function remove(s,wanted){
  const amount=Math.max(0,Math.min(s.remaining,finite(wanted)));
  s.remaining=Math.max(0,s.remaining-amount);
  // Tiny floating point remainder only; account for it in the same intake.
  return amount;
}
function process(s,amount){
  const earned=amount*creditRate(s);
  s.sold+=amount;s.credits+=earned;
  return earned;
}
export function sell(s){
  const sold=Math.max(0,finite(s.tank));
  if(!(sold>0))return event(false,{sold:0,earned:0,reason:'empty'});
  s.tank=0;const earned=process(s,sold);
  return event(true,{sold,earned});
}
export function tick(s,dt,{drawing=false,wet=false,refine=false,zone=null}={}){
  // No offline time or hidden free credit. Clamp pathological frame delay.
  dt=limit(finite(dt),0,5);
  const e={drawn:0,sold:0,earned:0,auto:0,autoDrawn:0,manualDrawn:0,completed:false};
  if(dt<=0)return e;
  if(s.remaining>0)s.elapsed+=dt;
  if(refine&&s.tank>0){const r=sell(s);e.sold+=r.sold;e.earned+=r.earned;}
  if(drawing&&wet&&s.remaining>0){
    const available=Math.max(0,capacity(s)-s.tank);
    const amount=remove(s,Math.min(flowRate(s)*dt,available));
    s.tank+=amount;e.drawn=e.manualDrawn=amount;
  }
  if(refine&&s.tank>0){const r=sell(s);e.sold+=r.sold;e.earned+=r.earned;}
  // Pumps are distributed offshore, with dedicated processing and transfer.
  // Their measured flow also comes out of the *same* remaining ocean mass.
  if(s.remaining>0&&up(s,'auto')>0){
    const amount=remove(s,AUTO_RATES[up(s,'auto')]*dt);
    e.auto=e.autoDrawn=amount;e.sold+=amount;e.earned+=process(s,amount);
  }
  e.completed=s.remaining<=1e-6;return e;
}
export function serializeState(s){return JSON.stringify(s);}
export function restoreState(value){
  let data;
  try{data=typeof value==='string'?JSON.parse(value):value;}catch{return createState();}
  if(!data||typeof data!=='object'||data.version!==1)return createState();
  const s=createState(),requested=Array.isArray(data.owned)?data.owned:[];
  // Valid contiguous purchase tiers only, no injected unknown items.
  for(let i=1;i<TOOLS.length;i++){if(!requested.includes(TOOLS[i].id))break;s.owned.push(TOOLS[i].id);}
  s.tool=s.owned.includes(data.tool)?data.tool:s.owned.at(-1);
  for(const u of UPGRADES)s.upgrades[u.id]=limit(Math.floor(finite(data.upgrades?.[u.id])),0,u.max);
  if(!s.owned.includes('backpack'))s.upgrades.auto=0;
  s.remaining=limit(finite(data.remaining,TOTAL_VOLUME),0,TOTAL_VOLUME);
  s.tank=limit(finite(data.tank),0,Math.min(TOTAL_VOLUME-s.remaining,capacity(s)));
  s.sold=Math.max(0,TOTAL_VOLUME-s.remaining-s.tank);
  s.credits=limit(finite(data.credits),0,s.sold*creditRate(s));
  s.elapsed=limit(finite(data.elapsed),0,1e9);
  s.x=finite(data.x);s.z=finite(data.z);s.yaw=finite(data.yaw);s.pitch=limit(finite(data.pitch,-.20),-1.55,1.55);
  // Optional local discovery flags, if the player controller records them.
  if(Array.isArray(data.discoveries))s.discoveries=data.discoveries.filter(v=>typeof v==='string').slice(0,128);
  return s;
}
