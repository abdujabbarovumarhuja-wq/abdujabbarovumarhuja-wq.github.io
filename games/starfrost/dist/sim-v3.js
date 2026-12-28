/*
 * STARFROST v3 — one continuous sphere. The only player-cooling entry point
 * is an actual physical projectile impact, verified by a one-use launch token.
 * Game field = row-major cold fractions, u wraps east/west, v south→north.
 */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,d=0)=>Number.isFinite(x)?x:d;
const wrap=u=>((u%1)+1)%1;
const EPS=1e-8, TAU=Math.PI*2;
let nextEpoch=0;
export const SAVE_VERSION=3, GRID_W=128, GRID_H=64, TOTAL_HEAT=950000;
export const GRID_N=GRID_W*GRID_H;
const H_CAP=new Float64Array(GRID_N),NX=new Float64Array(GRID_N),NY=new Float64Array(GRID_N),NZ=new Float64Array(GRID_N),HALF=new Float64Array(GRID_N);
for(let j=0;j<GRID_H;j++){
 const v=(j+.5)/GRID_H,theta=Math.PI*(1-v),sin=Math.sin(theta),cos=Math.cos(theta),
 area=(Math.cos(Math.PI*(1-(j+1)/GRID_H))-Math.cos(Math.PI*(1-j/GRID_H)))/(2*GRID_W);
 const half=.5*Math.hypot(TAU/GRID_W*sin,Math.PI/GRID_H);
 for(let i=0;i<GRID_W;i++){
  const k=j*GRID_W+i,p=TAU*(i+.5)/GRID_W;
  H_CAP[k]=area*TOTAL_HEAT;NX[k]=-Math.cos(p)*sin;NY[k]=cos;NZ[k]=Math.sin(p)*sin;HALF[k]=half;
 }
}
export function cellCapacity(i){return Number.isInteger(i)&&i>=0&&i<GRID_N?H_CAP[i]:0;}
export function uvToNormal(u,v){
 u=wrap(u);v=clamp(v,0,1);const theta=Math.PI*(1-v),p=TAU*u,s=Math.sin(theta);
 return {x:-Math.cos(p)*s,y:Math.cos(theta),z:Math.sin(p)*s};
}
export function cellUV(i){return {u:(i%GRID_W+.5)/GRID_W,v:(Math.floor(i/GRID_W)+.5)/GRID_H};}
function validUV(u,v){return Number.isFinite(u)&&Number.isFinite(v)&&v>=0&&v<=1;}
function idx(i,j){
 // Pole reflection with a half-turn of longitude preserves the continuous sphere.
 if(j<0){j=-j-1;i+=GRID_W/2;}
 if(j>=GRID_H){j=2*GRID_H-j-1;i+=GRID_W/2;}
 return j*GRID_W+((i%GRID_W+GRID_W)%GRID_W);
}
export function sampleCold(s,u,v){
 if(!s||!Array.isArray(s.cold)||!validUV(u,v))return 0;
 u=wrap(u);const x=u*GRID_W-.5,y=v*GRID_H-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
 // The exact physical pole is one point, not a ring of varying longitude.
 if(y<0||y>GRID_H-1){const row=y<0?0:GRID_H-1,base=row*GRID_W;let average=0;for(let n=0;n<GRID_W;n++)average+=s.cold[base+n];average/=GRID_W;const ring=(1-fx)*s.cold[idx(i,row)]+fx*s.cold[idx(i+1,row)];const t=y<0?2*v*GRID_H:2*(1-v)*GRID_H;return average+(ring-average)*clamp(t,0,1);}
 return (1-fy)*((1-fx)*s.cold[idx(i,j)]+fx*s.cold[idx(i+1,j)])+
 fy*((1-fx)*s.cold[idx(i,j+1)]+fx*s.cold[idx(i+1,j+1)]);
}
const rawTools=[
 ['bucket','Ведро воды','Water bucket',0,'throw',11,19,.022,8,.72,'Подбеги и брось воду. Лёд остаётся там, куда она упала.','Approach and throw water. Ice stays exactly where it lands.'],
 ['lance','Напорный шланг','Pressure lance',240,'jet',26,31,.034,9,0,'Длинная и точная направленная струя.','A longer precision stream.'],
 ['foam','Пенный охладитель','Cryo-foam hose',1400,'foam',42,35,.062,7.5,0,'Пена расширяется по поверхности вокруг точки попадания.','Expanding foam spreads around the exact impact point.'],
 ['gel','Гидрогелевый распылитель','Hydrogel sprayer',2700,'gel',80,38,.086,8.4,0,'Плотный криогель оставляет широкую полосу инея.','Dense cryogel lays down a broad strip of frost.'],
 ['drill','Криогенный бур','Cryogenic drill',8200,'drill',128,24,.055,6.8,0,'Быстро охлаждает небольшую область с близкого расстояния.','Rapidly cools a small area from close range.'],
 ['siphon','Магнитный теплоотвод','Magnetic siphon',14000,'siphon',210,44,.108,5.7,0,'Перенаправляет солнечное тепло в сверхпроводящий контур.','Redirects solar heat into a superconducting circuit.'],
 ['pulse','Криоимпульс','Cryo-pulse',24000,'pulse',310,52,.145,8.1,.6,'Мощный импульс охлаждает круг вокруг точки контакта.','A powerful pulse cools a disk around the contact point.'],
 ['projector','Гелиостат охлаждения','Heliostat projector',37500,'beam',470,64,.185,6.2,0,'Мощный луч охлаждает обширную площадь.','A powerful beam cools a broad area.'],
 ['mortar','Кометный охладитель','Comet cooler',64000,'mortar',650,80,.245,8.8,.9,'Ледяная масса разбивается о поверхность и охлаждает область.','A mass of ice spreads across the impact area.'],
 ['core','Орбитальный экстрактор','Orbital extractor',93000,'core',950,85,.31,7.2,0,'Создаёт огромную устойчивую холодную область.','Creates a large persistent cold region.']
];
export const TOOLS=Object.freeze(rawTools.map(([id,ru,en,price,kind,power,range,radius,water,cooldown,descRu,descEn],tier)=>Object.freeze({id,ru,en,price,kind,power,range,radius,water,cooldown,descRu,descEn,tier,sector:0})));
export const UPGRADES=Object.freeze([
 Object.freeze({id:'tank',ru:'Криобак',en:'Coolant tank',max:4,base:180,factor:3,descRu:'+50 к запасу охладителя за уровень.',descEn:'+50 coolant capacity per level.',sector:0}),
 Object.freeze({id:'pump',ru:'Усилитель потока',en:'Flow booster',max:4,base:520,factor:3.6,descRu:'+8% мощности всех инструментов.',descEn:'+8% cooling power of all tools.',sector:0}),
 Object.freeze({id:'shield',ru:'Теплозащита',en:'Thermal shielding',max:4,base:280,factor:3.5,descRu:'Уменьшает нагрев и ускоряет восстановление.',descEn:'Reduces heat and improves recovery.',sector:0}),
 Object.freeze({id:'drone',ru:'Орбитальная сеть',en:'Orbital cooling network',max:3,base:8000,factor:3,descRu:'Спутники находят горячие точки по всему шару.',descEn:'Satellites seek hot regions all over the globe.',sector:0})
]);
const byTool=Object.assign(Object.create(null),Object.fromEntries(TOOLS.map(t=>[t.id,t])));
const byUp=Object.assign(Object.create(null),Object.fromEntries(UPGRADES.map(t=>[t.id,t])));
const CREDIT_RATE=.40;
export function maxWater(s){return 100+20*s.tools.reduce((m,id)=>Math.max(m,byTool[id]?.tier||0),0)+50*s.upgrades.tank;}
export function upgradeCost(s,id){const u=byUp[id];return u?Math.round(u.base*u.factor**s.upgrades[id]):Infinity;}
function response(ok,reason='',events=[]){return {ok,reason,events};}
function reward(s,amount){s.credits+=amount;s.earnings+=amount;}
function reserve(s,amount){s.credits=Math.max(0,s.credits-amount);s.spent+=amount;}
export function createGame(){
 return {v:SAVE_VERSION,cold:Array(GRID_N).fill(0),cooledHeat:0,credits:5,water:100,heat:0,tools:['bucket'],equipped:'bucket',
 upgrades:{tank:0,pump:0,shield:0,drone:0},elapsed:0,finished:false,cooldown:0,refillTime:0,refillDuration:0,lastAction:-10,
 earnings:5,spent:0,rescues:0,shots:0,hits:0,misses:0,manualCooled:0,droneCooled:0,serial:0,epoch:++nextEpoch,pending:Object.create(null),droneClock:0,droneTarget:null};
}
export function restoreGame(raw){
 let d=raw;try{if(typeof d==='string')d=JSON.parse(d);}catch{return null;}
 if(!d||typeof d!=='object'||d.v!==SAVE_VERSION||!Array.isArray(d.cold)||d.cold.length!==GRID_N||!d.upgrades||!Array.isArray(d.tools))return null;
 if(d.cold.some(x=>!Number.isFinite(x)||x<0||x>1))return null;
 if(!d.tools.includes('bucket')||d.tools.length>TOOLS.length||new Set(d.tools).size!==d.tools.length||
 d.tools.some(id=>typeof id!=='string'||!byTool[id])||!d.tools.includes(d.equipped))return null;
 const s=createGame();s.cold=d.cold.slice();s.tools=d.tools.slice();s.equipped=d.equipped;
 for(const u of UPGRADES){if(!Number.isInteger(d.upgrades[u.id])||d.upgrades[u.id]<0||d.upgrades[u.id]>u.max)return null;s.upgrades[u.id]=d.upgrades[u.id];}
 for(const n of ['credits','water','heat','elapsed','earnings','spent','rescues','shots','hits','misses','manualCooled','droneCooled','serial']){
  if(!Number.isFinite(d[n])||d[n]<0||d[n]>1e12)return null;s[n]=d[n];
 }
 if(!Number.isInteger(s.serial))return null;
 s.cooledHeat=s.cold.reduce((a,c,i)=>a+c*H_CAP[i],0);
 s.water=clamp(s.water,0,maxWater(s));s.heat=clamp(s.heat,0,100);
 s.refillDuration=clamp(finite(d.refillDuration),0,8);s.refillTime=clamp(finite(d.refillTime),0,s.refillDuration);
 s.cooldown=clamp(finite(d.cooldown),0,2);s.lastAction=clamp(finite(d.lastAction,-10),-10,s.elapsed);
 s.finished=s.cold.every(x=>x>=1-EPS);
 // In-flight projectiles do not become duplicate rewards when loading.
 s.pending=Object.create(null);return s;
}
function finishCheck(s,events){
 if(s.finished)return;
 if(s.cooledHeat>=TOTAL_HEAT*(1-2e-8)&&s.cold.every(x=>x>=1-EPS)){
  s.cooledHeat=TOTAL_HEAT;s.cold.fill(1);s.finished=true;events.push({type:'finished'});
 }
}
/** Index every cell whose footprint overlaps geodesic circle, including either pole/seam. */
function footprint(u,v,radius){
 const n=uvToNormal(u,v),candidates=[];const maxHalf=HALF[Math.floor(GRID_H/2)*GRID_W],cut=Math.cos(radius+maxHalf);
 for(let k=0;k<GRID_N;k++){
  const dot=n.x*NX[k]+n.y*NY[k]+n.z*NZ[k];if(dot<cut)continue;
  const d=Math.acos(clamp(dot,-1,1)),half=HALF[k];if(d>=radius+half)continue;
  // Approximate area overlap of sampled cell footprint, with soft edge taper.
  const overlap=d<=Math.max(0,radius-half)?1:clamp((radius+half-d)/(2*half),0,1);
  if(overlap>EPS)candidates.push({k,w:H_CAP[k]*overlap*(.35+.65*clamp(1-d/(radius+half),0,1))});
 }
 return candidates;
}
export function brushCells(u,v,radius){return validUV(u,v)?footprint(u,v,clamp(finite(radius,.02),.004,.5)).map(x=>x.k):[];}
function applyBrush(s,u,v,radius,budget){
 const targets=footprint(u,v,radius).filter(({k})=>s.cold[k]<1-EPS);
 let remaining=budget,actual=0;const changed=[];
 // Iterative water filling allocates the conserved cooling budget only within
 // the physical footprint. If nearby cells saturate, redistribute inside it.
 for(let pass=0;pass<6&&remaining>EPS&&targets.length;pass++){
  const sum=targets.reduce((a,t)=>a+t.w,0);if(sum<=EPS)break;
  let used=0;
  for(const {k,w} of targets){
   const cap=H_CAP[k],need=(1-s.cold[k])*cap;
   if(need<=EPS)continue;
   const heat=Math.min(need,remaining*w/sum);
   s.cold[k]=heat===need?1:clamp(s.cold[k]+heat/cap,0,1);
   used+=heat;if(!changed.includes(k))changed.push(k);
  }
  remaining-=used;actual+=used;
  for(let n=targets.length-1;n>=0;n--)if(s.cold[targets[n].k]>=1-EPS)targets.splice(n,1);
  if(used<=EPS)break;
 }
 s.cooledHeat=Math.min(TOTAL_HEAT,s.cooledHeat+actual);
 return {actual,changed};
}
function creditCooling(s,actual,events,meta,drone=false){
 if(actual<=EPS)return;
 const money=CREDIT_RATE*actual;reward(s,money);
 if(drone)s.droneCooled+=actual;else s.manualCooled+=actual;
 events.push({type:drone?'droneCool':'cool',u:meta.u,v:meta.v,amount:actual,credits:money,tool:meta.tool,changed:meta.changed});
 finishCheck(s,events);
}
function rescue(s,events){
 if(s.heat<100)return;
 const fee=Math.min(200,Math.floor(s.credits*.035));reserve(s,fee);s.rescues++;
 s.heat=30;s.water=Math.max(s.water,maxWater(s)*.6);s.cooldown=0;s.refillTime=0;
 events.push({type:'overheat',creditsLost:fee});
}
function hottestCell(s){
 let best=-1,max=EPS;
 for(let i=0;i<GRID_N;i++){const heat=(1-s.cold[i])*H_CAP[i];if(heat>max){best=i;max=heat;}}
 return best;
}
export function getHotspot(s){
 const k=hottestCell(s);return k<0?null:{...cellUV(k),remaining:(1-s.cold[k])*H_CAP[k],cold:s.cold[k],index:k};
}
export function tickGame(s,dt,input={}){
 const events=[];dt=clamp(finite(dt),0,5);if(!dt||s.finished||input.active===false)return events;
 s.elapsed+=dt;s.cooldown=Math.max(0,s.cooldown-dt);
 if(s.refillTime>0){const use=Math.min(dt,s.refillTime);s.refillTime=Math.max(0,s.refillTime-use);s.water=clamp(s.water+maxWater(s)*use/Math.max(.1,s.refillDuration),0,maxWater(s));if(s.refillTime<=EPS){s.refillTime=0;s.water=maxWater(s);events.push({type:'refillComplete'});}}
 const safe=input.sheltered===true||s.refillTime>0;
 const firingRecently=s.elapsed-s.lastAction<.45;
 const chill=safe?5.2+.6*s.upgrades.shield:firingRecently?.2:2.4+.35*s.upgrades.shield;
 s.heat=clamp(s.heat-chill*dt,0,100);
 for(const key of Object.keys(s.pending))if(s.pending[key].expires<s.elapsed){delete s.pending[key];s.misses++;}
 const level=s.upgrades.drone,progress=s.cooledHeat/TOTAL_HEAT;
 const bestOwned=s.tools.reduce((m,id)=>Math.max(m,byTool[id].power),11);
 const hasCore=s.tools.includes('core');
 // Orbital network seeks any remaining area rather than pre-authored locations.
 // A late-game sweeper comes with the extractor and makes the final polar/seam
 // fragments finish reliably. It cannot earn while the player is paused/offline.
 const lattice=hasCore&&progress>.90?1:0;
 if(level>0||lattice){
  s.droneClock+=dt;
  if(s.droneClock>=.25){
   const period=s.droneClock;s.droneClock=0;
   const h=getHotspot(s);
   if(h){
    s.droneTarget=h;
    const base=bestOwned*.043*level,late=lattice?bestOwned*(.12+.18*clamp((progress-.9)/.1,0,1)):0;
    const budget=(base+late)*period;
    const r=applyBrush(s,h.u,h.v,.085+.028*level+(lattice?.07:0),budget);
    creditCooling(s,r.actual,events,{u:h.u,v:h.v,tool:'drone',changed:r.changed},true);
   }
  }
 }else{s.droneTarget=null;s.droneClock=0;}
 rescue(s,events);return events;
}
export function beginUse(s,dt){
 const events=[];const fail=reason=>({ok:false,reason,amount:0,tool:s.equipped,events});
 if(s.finished)return fail('finished');dt=clamp(finite(dt),0,.25);if(!dt)return fail('invalid');
 if(s.refillTime>EPS)return fail('refilling');if(s.cooldown>EPS)return fail('cooldown');
 if(s.water<=EPS)return fail('empty');if(s.heat>=98)return fail('overheat');
 const t=byTool[s.equipped];if(!t||!s.tools.includes(t.id))return fail('unowned');
 const duration=t.cooldown>0?t.cooldown:dt,need=t.water*duration,volume=Math.min(s.water,need);
 if(volume<=EPS)return fail('empty');
 const amount=t.power*(1+.08*s.upgrades.pump)*duration*volume/need;
 s.water=Math.max(0,s.water-volume);s.lastAction=s.elapsed;
 const flux=(1.45+t.tier*.073)*(1-.145*s.upgrades.shield)*(t.id==='siphon'?.7:t.id==='core'?.74:1);
 s.heat=clamp(s.heat+flux*duration*volume/need,0,100);if(t.cooldown>0)s.cooldown=t.cooldown;
 const token=s.epoch+':'+(++s.serial);s.pending[token]={tool:t.id,amount,expires:s.elapsed+15};s.shots++;
 // Cap pending state regardless of malformed dt/caller. Expire oldest if needed.
 const keys=Object.keys(s.pending);if(keys.length>512){delete s.pending[keys[0]];s.misses++;}
 events.push({type:'shot',tool:t.id,token,amount});rescue(s,events);
 return {ok:true,reason:'',amount,tool:t.id,kind:t.kind,radius:t.radius,token,events};
}
export function applyImpact(s,input){
 const events=[],fail=reason=>({ok:false,reason,cooled:0,events});
 if(!input||typeof input.token!=='string'||!Object.hasOwn(s.pending,input.token))return fail('token');
 const shot=s.pending[input.token];delete s.pending[input.token];
 if(s.finished)return fail('finished');
 if(shot.expires<s.elapsed||!validUV(input.u,input.v)){s.misses++;return fail('miss');}
 if(input.tool!==undefined&&input.tool!==shot.tool||input.amount!==undefined&&(!Number.isFinite(input.amount)||Math.abs(input.amount-shot.amount)>1e-6)){s.misses++;return fail('token');}
 const t=byTool[shot.tool],u=wrap(input.u),v=input.v;
 const r=applyBrush(s,u,v,t.radius,shot.amount);s.hits++;
 const changed=r.changed;
 creditCooling(s,r.actual,events,{u,v,tool:shot.tool,changed},false);
 if(r.actual<=EPS)return {ok:true,reason:'cooled',cooled:0,u,v,changed,events};
 events.unshift({type:'impact',tool:shot.tool,u,v,amount:r.actual,radius:t.radius});
 return {ok:true,reason:'',cooled:r.actual,u,v,changed,events};
}
export function purchase(s,id){
 if(s.finished)return response(false,'finished');if(typeof id!=='string')return response(false,'unknown');
 const t=byTool[id],u=byUp[id];
 if(t){if(s.tools.includes(id))return response(false,'owned');if(s.credits+EPS<t.price)return response(false,'funds');reserve(s,t.price);s.tools.push(id);s.equipped=id;return response(true,'',[{type:'purchase',id,price:t.price},{type:'equip',id}]);}
 if(u){if(s.upgrades[id]>=u.max)return response(false,'max');const cost=upgradeCost(s,id);if(s.credits+EPS<cost)return response(false,'funds');reserve(s,cost);s.upgrades[id]++;return response(true,'',[{type:'purchase',id,price:cost,level:s.upgrades[id]}]);}
 return response(false,'unknown');
}
export function equip(s,id){if(typeof id!=='string'||!s.tools.includes(id))return response(false,'unowned');s.equipped=id;return response(true,'',[{type:'equip',id}]);}
export function refill(s){
 if(s.finished)return response(false,'finished');if(s.refillTime>EPS)return response(false,'refilling');if(s.water>=maxWater(s)-EPS)return response(false,'full');
 s.refillDuration=1.5+3.2*(1-s.water/maxWater(s));s.refillTime=s.refillDuration;return response(true,'',[{type:'refillStart',seconds:s.refillDuration}]);
}
export function getStatus(s){
 const progress=clamp(100*s.cooledHeat/TOTAL_HEAT,0,100);
 const completedCells=s.cold.reduce((n,c)=>n+(c>=1-EPS?1:0),0);
 return {progress,water:s.water,maxWater:maxWater(s),heat:s.heat,credits:s.credits,equipped:s.equipped,tool:byTool[s.equipped],
  elapsed:s.elapsed,finished:s.finished,goal:s.finished?'finished':'coolSurface',upgrades:{...s.upgrades},tools:s.tools.slice(),
  toolsCatalog:TOOLS.map(t=>({...t,owned:s.tools.includes(t.id),available:true})),
  upgradesCatalog:UPGRADES.map(u=>({...u,level:s.upgrades[u.id],cost:upgradeCost(s,u.id),available:true})),
  refillTime:s.refillTime,refillDuration:s.refillDuration,cooldown:s.cooldown,manualCooled:s.manualCooled,droneCooled:s.droneCooled,
  completedCells,totalCells:GRID_N,earned:s.earnings,spent:s.spent,rescues:s.rescues,shots:s.shots,hits:s.hits,misses:s.misses,
  droneTarget:s.droneTarget,hotspot:getHotspot(s),latticeActive:s.tools.includes('core')&&progress>90};
}
