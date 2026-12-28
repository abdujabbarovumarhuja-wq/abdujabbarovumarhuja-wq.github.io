'use strict';
const Hay=(()=>{
const N=16, CELL=2.1, TOTAL=5000000, HALF=N*CELL/2, UNIT=3050, END=TOTAL*.10;
// V10 balance: all active and automatic collection rates halved; prices,
// physical mass, savings, perks and the existing state format remain unchanged.
const tools=[
['Руки','Hands',0,55,0,11,'Собирай сено, удерживая кнопку.'],
['Стальные вилы','Steel fork',500,250,1,11,'Снимают соседние слои.'],
['Воздушные грабли','Air rake',4500,900,1,12,'Широкий поток сена.'],
['Вихревой вакуум','Vortex vacuum',27000,3250,2,12,'Втягивает целый сектор.'],
['Роторная косилка','Rotor mower',140000,8000,3,13,'Снимает большую область.'],
['Мега-комбайн','Mega harvester',600000,22500,5,17,'Мощный промышленный сбор.'],
['Магнитный сепаратор','Magnetic sorter',0,9000,1,9,'Точный финальный поиск.']
];
const helpers=[['Козы','Goats',1100,125],['Сборщики','Collectors',16000,700],['Мини-роботы','Mini robots',80000,3250],['Дроны','Drones',350000,12500]];
const hash=n=>{let x=Math.imul(n|0,1664525)+1013904223|0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;return (x>>>0)/4294967296};
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const idx=(x,z)=>z*N+x, cx=i=>(i%N+.5)*CELL-HALF, cz=i=>(Math.floor(i/N)+.5)*CELL-HALF;
function at(x,z){let a=Math.floor((x+HALF)/CELL),b=Math.floor((z+HALF)/CELL);return a>=0&&a<N&&b>=0&&b<N?idx(a,b):-1}
function create(seed=Date.now()%1000000,layout='living'){
 // A broad asymmetric mound of real conserved mass. Slightly offset crown and
 // irregular shoulder profiles produce distinct stacks rather than a perfect cone.
 const turn=(hash(seed+7)-.5)*.45,ox=(hash(seed+11)-.5)*1.4,oz=(hash(seed+13)-.5)*1.5;
 const weight=Array.from({length:N*N},(_,i)=>{let x=cx(i)-ox,z=cz(i)-oz,a=Math.atan2(z,x),rr=(layout==='golden'?13.2:15.6)+1.05*Math.sin(a*3+turn)+.67*Math.sin(a*5+seed*.0007),r=Math.hypot(x*.98,z*1.045)/rr;if(r>=1)return 0;const broad=r<.23?.958+.025*Math.cos(r*12):Math.pow(1-r*r,.87),smooth=Math.min(1,r*3.7),lobe=(.12*Math.sin(x*.44+z*.20+turn)+.09*Math.sin(z*.68-x*.18))*smooth,grain=.95+.10*hash(i+seed);return Math.max(0,Math.round(broad*(1+lobe)*grain*100)/100)});
 let sum=weight.reduce((a,b)=>a+b,0),pile=weight.map(v=>Math.floor(v/sum*TOTAL));pile[idx(N/2,N/2)]+=TOTAL-pile.reduce((a,b)=>a+b,0);
 let core=Array.from({length:N*N},(_,i)=>i).filter(i=>Math.hypot(cx(i),cz(i))<N*CELL*.21);
 const needle=core[Math.floor(hash(seed+259)*core.length)];
 let relics=[108,409,618,851].map((k,j)=>{let a=Array.from({length:N*N},(_,i)=>i).filter(i=>pile[i]>1500&&i!==needle);return {cell:a[Math.floor(hash(seed+k+j)*a.length)],name:j};});
 return {v:5,shape:'living',...(layout==='golden'?{layout:'golden'}:{}),seed,pile,initial:pile.slice(),remaining:TOTAL,cash:0,owned:[1,0,0,0,0,0,0],selected:0,helpers:[0,0,0,0],relics,found:[],needle,phase:0,won:false,finished:false,elapsed:0,totalEarned:0,helperCarry:0};
}
function createGolden(seed=Date.now()%1000000){return create(seed,'golden')}
function height(s,i){return i<0?0:s.pile[i]/UNIT*(s.shape==='living'?.975+.05*hash(i*197+s.seed):.91+.18*hash(i*197+s.seed))}
function breeze(s){return !s.phase&&s.elapsed%80>=60}function rate(s){let k=s.selected;return Math.round(tools[k][3]*(1+.45*(Math.max(1,s.owned[k])-1))*(s.found.includes(0)?1.15:1)*(breeze(s)?1.5:1))}
function cost(s,k){return s.owned[k]?Math.round(tools[k][2]*.72*Math.pow(1.7,s.owned[k]-1)+100):tools[k][2]}
function buy(s,k){if(k<1||k>5||s.phase||s.owned[k]>=4)return false;let price=cost(s,k);if(s.cash<price)return false;s.cash-=price;s.owned[k]++;s.selected=k;return true}
function select(s,k){if(!s.owned[k]||k<0||k>=tools.length||s.phase&&k!==6||!s.phase&&k===6)return false;s.selected=k;return true}
function helperCost(s,k){return Math.round(helpers[k][2]*Math.pow(1.58,s.helpers[k]))}
function hire(s,k){if(s.phase||k<0||k>=4||s.helpers[k]>=8)return false;let c=helperCost(s,k);if(s.cash<c)return false;s.cash-=c;s.helpers[k]++;return true}
function helperRate(s){return s.phase?0:Math.round(s.helpers.reduce((v,n,i)=>v+n*helpers[i][3],0)*(s.found.includes(1)?1.25:1)*(breeze(s)?1.5:1))}
function neighborhood(i,r){let a=i%N,b=Math.floor(i/N),out=[];for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(k*k+j*j>r*r+1||a+k<0||a+k>=N||b+j<0||b+j>=N)continue;out.push(idx(a+k,b+j))}return out.sort((x,y)=>Math.hypot(cx(x)-cx(i),cz(x)-cz(i))-Math.hypot(cx(y)-cx(i),cz(y)-cz(i)))}
function checkPhase(s){if(!s.phase&&s.remaining<=END){s.phase=1;s.selected=6;s.owned[6]=1;return true}return false}
function remove(s,i,amount){if(s.won||i<0||!s.pile[i])return 0;let safe=!s.phase&&i===s.needle?Math.min(s.pile[i],850):0;let n=Math.max(0,Math.min(Math.floor(amount),s.pile[i]-safe,s.phase?s.remaining:Math.max(0,s.remaining-END)));if(!n)return 0;s.pile[i]-=n;s.remaining-=n;let reward=Math.round(n*(s.found.includes(2)?1.1:1));s.cash+=reward;s.totalEarned+=reward;for(let r of s.relics)if(i===r.cell&&!s.found.includes(r.name)&&s.pile[i]<=s.initial[i]*.12)s.found.push(r.name);if(s.phase&&i===s.needle&&!s.pile[i])s.won=true;checkPhase(s);return n}
function harvest(s,i,amount,r=0){if(i<0||i>=N*N||amount<1||s.won)return 0;let old=s.phase,ids=neighborhood(i,r).filter(j=>s.pile[j]>0),left=Math.floor(amount),done=0;for(let n=0;n<ids.length&&left>0;n++){let part=Math.max(1,Math.floor(left/(ids.length-n))),v=remove(s,ids[n],part);done+=v;left-=v;if(s.phase!==old||s.won)return done}for(let j of ids){if(left<=0)break;let v=remove(s,j,left);done+=v;left-=v;if(s.phase!==old||s.won)break}return done}
function sceneryBlocked(x,z){
  // World-space footprint checks match the visible barns, cart and entry posts.
  const buildings=[[-17,-27,7,6,.20],[10.5,-27,8,6.8,-.10],[21,-13,7,6,-.55]];if(buildings.some(([a,b,w,d,theta])=>{let X=x-(a+w/2),Z=z-(b+d/2),c=Math.cos(theta),s=Math.sin(theta);return Math.abs(X*c+Z*s)<w/2+.25&&Math.abs(-X*s+Z*c)<d/2+.25}))return true;const boxes=[[-38,-31,10,8],[32,-41,9,11],[34,20,11,8],[-9.1,-38.5,2.2,1.5],[-4.75,-37,.28,.30],[4.75,-37,.28,.30],[-5.4,-44,.24,7],[5.4,-44,.24,7],[-11,-37,6,.20],[5,-37,6,.20]];let r=.25;
  return boxes.some(([a,b,w,d])=>x>a-r&&x<a+w+r&&z>b-r&&z<b+d+r)
}
function edge(s,i){if(!s.pile[i]||i===s.needle&&s.pile[i]<=850)return false;let h=s.pile[i]*.86,x=i%N,z=Math.floor(i/N);return x===0||x===N-1||z===0||z===N-1||s.pile[i-1]<h||s.pile[i+1]<h||s.pile[i-N]<h||s.pile[i+N]<h||Math.hypot(cx(i),cz(i))>N*CELL*.39}
function auto(s,dt){if(s.phase||s.won)return 0;let r=helperRate(s);if(!r)return 0;s.helperCarry+=r*dt;let budget=Math.floor(s.helperCarry);s.helperCarry-=budget;let done=0;for(let n=0;budget>0&&n<12;n++){let target=-1,best=Infinity;for(let i=0;i<s.pile.length;i++)if(edge(s,i)){let h=height(s,i),score=h+.02*Math.abs(i-(s.seed+n*33)%(N*N));if(score<best){best=score;target=i}}if(target<0)break;let v=remove(s,target,budget);if(!v)break;s.activeHelperCells=s.activeHelperCells||[];if(s.activeHelperCells.at(-1)!==target)s.activeHelperCells.push(target);if(s.activeHelperCells.length>24)s.activeHelperCells.shift();done+=v;budget-=v;if(s.phase)break}return done}
function aim(s,p,reach){let sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch),eye=p.y+1.64;for(let d=.18;d<reach;d+=.16){let i=at(p.x+sy*cp*d,p.z+cy*cp*d),y=eye+sp*d;if(y<-.15)break;if(i>=0&&s.pile[i]>0&&y<=height(s,i)&&y>=0)return i}return -1}
function signal(s,p){if(!s.phase||s.won)return 0;let dist=Math.hypot(cx(s.needle)-p.x,cz(s.needle)-p.z);return Math.round(clamp(100-dist*6,0,100))}
function migrateV4(o){
 if(!o||o.v!==4)return o;
 // Existing HAYWIRE progress used 32×32 small cells. Aggregate 2×2 into
 // each coarse bale column: integer mass, money, equipment, time and finds
 // remain identical. Never invent or reset progress.
 if(!Array.isArray(o.pile)||!Array.isArray(o.initial)||o.pile.length!==1024||o.initial.length!==1024||
    o.pile.some(n=>!Number.isSafeInteger(n)||n<0)||o.initial.some(n=>!Number.isSafeInteger(n)||n<0)||
    !Number.isInteger(o.needle)||o.needle<0||o.needle>=1024||!Array.isArray(o.relics))return null;
 const map=i=>Math.floor(Math.floor(i/32)/2)*N+Math.floor((i%32)/2);
 const sum=a=>{let out=new Array(N*N).fill(0);for(let i=0;i<1024;i++)out[map(i)]+=a[i];return out};
 return {...o,v:5,pile:sum(o.pile),initial:sum(o.initial),needle:map(o.needle),relics:o.relics.map(r=>({...r,cell:map(r.cell)})),activeHelperCells:(o.activeHelperCells||[]).map(map),legacyWin:!!o.won}
}
function validate(o){o=migrateV4(o);if(!o||o.v!==5||!Array.isArray(o.pile)||o.pile.length!==N*N||o.pile.some(x=>!Number.isSafeInteger(x)||x<0)||o.pile.reduce((a,b)=>a+b,0)!==o.remaining||o.remaining<0||o.remaining>TOTAL||!Number.isFinite(o.cash)||o.cash<0||!Array.isArray(o.owned)||o.owned.length!==7||o.owned.some(x=>!Number.isInteger(x)||x<0||x>4)||!Array.isArray(o.helpers)||o.helpers.length!==4||o.helpers.some(x=>!Number.isInteger(x)||x<0||x>8)||!Number.isInteger(o.needle)||o.needle<0||o.needle>=N*N||!o.owned[o.selected]||!Array.isArray(o.initial)||o.initial.length!==N*N||!Array.isArray(o.found)||!Array.isArray(o.relics)||o.phase!==+(o.remaining<=END)||o.won&&!o.legacyWin&&o.pile[o.needle]!==0)return null;return o}

return {N,CELL,TOTAL,END,UNIT,tools,helpers,hash,clamp,cx,cz,at,create,createGolden,height,rate,breeze,cost,buy,select,helperCost,hire,helperRate,sceneryBlocked,neighborhood,remove,harvest,auto,aim,signal,validate};
})();if(typeof module!=='undefined')module.exports=Hay;
