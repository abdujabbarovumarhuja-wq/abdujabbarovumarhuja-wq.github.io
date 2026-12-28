(function(g){'use strict';
 const N=72,M=36,TAU=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{let n=Math.hypot(...a)||1;return a.map(x=>x/n)},add=(a,b,s=1)=>a.map((x,k)=>x+b[k]*s),mix=(x,y,f)=>x+(y-x)*f;
 function vec(z,t){let r=Math.sqrt(Math.max(0,1-z*z));return [r*Math.cos(t),z,r*Math.sin(t)]}
 function terrain(v){let [x,y,z]=v; let h=.49*Math.sin(5*x+2*z)*Math.cos(4*y-2*z)+.26*Math.cos(12*z+3*x)*Math.sin(7*y)+.18*Math.sin(19*x-13*y+8*z);return h}
 let legacyCells=[];
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){let z1=-1+2*j/M,z2=z1+2/M,t1=i*TAU/N,t2=t1+TAU/N,v=vec((z1+z2)/2,(t1+t2)/2),h=terrain(v),depth=1.2+2.5*(h+.85)/1.7+.25*Math.sin(i*13+j*9);legacyCells.push({v,h,depth,corners:[vec(z1,t1),vec(z2,t1),vec(z2,t2),vec(z1,t2)]})}
 let legacyTotal=legacyCells.reduce((a,c)=>a+c.depth,0);
 // Spherified cube: no latitude rings, no polar singularities. All six faces share exact edge vertices.
 const SIDE=22;
 function cubePoint(face,u,v){
  let q=face===0?[1,u,v]:face===1?[-1,u,v]:face===2?[u,1,v]:face===3?[u,-1,v]:face===4?[u,v,1]:[u,v,-1];
  let [x,y,z]=q,xx=x*x,yy=y*y,zz=z*z;
  return norm([x*Math.sqrt(1-yy/2-zz/2+yy*zz/3),y*Math.sqrt(1-zz/2-xx/2+zz*xx/3),z*Math.sqrt(1-xx/2-yy/2+xx*yy/3)])
 }
 function triArea(a,b,c){return 2*Math.atan2(Math.abs(dot(a,cross(b,c))),1+dot(a,b)+dot(b,c)+dot(c,a))}
 let cells=[];
 for(let face=0;face<6;face++)for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
  let u=-1+2*i/SIDE,v=-1+2*j/SIDE,du=2/SIDE;
  let corners=[cubePoint(face,u,v),cubePoint(face,u+du,v),cubePoint(face,u+du,v+du),cubePoint(face,u,v+du)],center=cubePoint(face,u+du/2,v+du/2),h=terrain(center),area=triArea(corners[0],corners[1],corners[2])+triArea(corners[0],corners[2],corners[3]),depth=(1.2+2.5*(h+.85)/1.7+.12*Math.sin(center[0]*113+center[1]*151+center[2]*189))*area;
  cells.push({v:center,h,area,depth,corners})
 }
 let rawTotal=cells.reduce((a,c)=>a+c.depth,0);for(const c of cells)c.depth*=legacyTotal/rawTotal;
 let total=cells.reduce((a,c)=>a+c.depth,0);
 function savedMesh(o){if(!o||!Array.isArray(o.snow))return null;let mesh=o.snow.length===cells.length?cells:o.snow.length===legacyCells.length?legacyCells:null;return mesh&&o.snow.every((x,i)=>Number.isFinite(x)&&x>=0&&x<=mesh[i].depth+.001)?mesh:null}
 function migrateSnow(o){let snow=cells.map(c=>c.depth),remaining=0;
  // Preserve collected mass, relocating it locally around the old physical cell centers instead of copying polar wedges.
  for(let i=0;i<legacyCells.length;i++){let old=legacyCells[i],qty=Math.max(0,old.depth-o.snow[i])*total/legacyTotal;if(qty<1e-9)continue;let nearby=[];for(let j=0;j<cells.length;j++){if(snow[j]<=1e-9)continue;let d=dot(old.v,cells[j].v);if(d>.96)nearby.push([j,d])}nearby.sort((a,b)=>b[1]-a[1]);for(const [j] of nearby){let n=Math.min(qty,snow[j]);snow[j]-=n;qty-=n;if(qty<1e-9)break}remaining+=qty}
  if(remaining>1e-8){for(let j=0;j<cells.length&&remaining>1e-8;j++){let n=Math.min(remaining,snow[j]);snow[j]-=n;remaining-=n}}
  return snow;
 }
 const tools=[
 ['Hand shovel','Лопата',0,.103,6.6,.18,35],
 ['Snow scoop','Совковая лопата',110,.127,8.5,.22,65],
 ['Snow blower','Снегоуборщик',310,.158,11,.25,105],
 ['Tracked plow','Гусеничный плуг',740,.191,15,.30,190],
 ['Polar combine','Полярный комбайн',1500,.244,20,.36,300],
 ['Aurora harvester','Сборщик сияния',2700,.303,27,.43,600],
 ['Orbital sweeper','Орбитальная машина',4800,.385,39,.55,1200]];
 const villageNames=['North Star','Gingerbread','Fir Hollow','Bell Bay','Aurora Port','Evergreen'];
 const villagePos=[vec(.35,.2),vec(-.65,1.1),vec(.5,2.6),vec(-.22,3.7),vec(.81,4.5),vec(-.55,5.6)];
 const villageCells=villagePos.map(v=>cells.map((c,i)=>dot(v,c.v)>.978?i:-1).filter(i=>i>=0));
 function start(){return {mesh:2,snow:cells.map(c=>c.depth),remaining:total,p:vec(.18,.15),money:0,bag:0,level:0,unlocked:0,deliveries:0,seconds:0,villages:Array(6).fill(false),finished:false,auto:false}}
 function basis(p,previousRight){let r=previousRight?add(previousRight,p,-dot(previousRight,p)):cross([0,1,0],p);if(Math.hypot(...r)<1e-8)r=cross([0,0,1],p);let right=norm(r);return {right,up:norm(cross(p,right))}}
 function advance(p,v,angle){return norm(add(p.map(x=>x*Math.cos(angle)),norm(v),Math.sin(angle)))}
 function horizonClip(vertices,eye){let out=[];for(let i=0;i<vertices.length;i++){let a=vertices[i],b=vertices[(i+1)%vertices.length],da=dot(a,eye),db=dot(b,eye);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){let t=da/(da-db);out.push(norm(a.map((x,k)=>mix(x,b[k],t))))}}return out}
 function move(s,x,y,dt,orientation){let m=Math.hypot(x,y);if(!m)return;let {right,up}=basis(s.p,orientation||s.right),v=add(right.map(a=>a*x/m),up,y/m),speed=tools[s.level][5]*.72;s.p=advance(s.p,v,Math.min(1,m)*dt*speed);s.right=basis(s.p,right).right}
 function steer(s,target,dt){let b=basis(s.p),d=clamp(dot(target,s.p),-1,1);if(d>.9998)return false;let v=add(target,s.p,-d),m=Math.hypot(...v);if(m<1e-7)v=b.right;else v=v.map(x=>x/m);let speed=tools[s.level][5]*.72;s.p=advance(s.p,v,Math.min(Math.acos(d),dt*speed));s.right=basis(s.p,s.right||b.right).right;return true}
 function ship(s){if(s.bag<.0001)return 0;let coins=s.bag*1.4;s.money+=coins;s.bag=0;s.deliveries++;return coins}
 function clear(s,dt){const tool=tools[s.level],lim=Math.cos(tool[3]);let gain=0;for(let i=0;i<cells.length;i++){if(s.snow[i]<=0||dot(cells[i].v,s.p)<lim)continue;let factor=.65+.35*(dot(cells[i].v,s.p)-lim)/(1-lim),n=Math.min(s.snow[i],tool[4]*dt*factor*.45);s.snow[i]-=n;s.remaining-=n;gain+=n}if(gain>0){s.bag+=gain;if(s.bag>=tool[6])ship(s);checkVillages(s);if(s.remaining<.0001){s.remaining=0;ship(s);s.finished=true}}return gain}
 function checkVillages(s){villageCells.forEach((a,j)=>{if(!s.villages[j]&&a.every(i=>s.snow[i]<.03)){s.villages[j]=true;s.money+=150+75*j;}})}
 function buy(s,i){if(!Number.isInteger(i)||i<0||i>=tools.length)return false;if(i<=s.unlocked){s.level=i;return true}if(i!==s.unlocked+1||s.money+1e-6<tools[i][2])return false;ship(s);s.money-=tools[i][2];s.level=s.unlocked=i;return true}
 function targetSnow(s){let best=-1,score=-2;for(let i=0;i<cells.length;i++){if(s.snow[i]>.000001){let v=dot(cells[i].v,s.p);if(v>score){score=v;best=i}}}return best<0?null:cells[best].v}
 function step(s,dt,input={}){if(s.finished)return 0;s.seconds+=dt;let target=input.target;if(s.auto&&s.unlocked===6)target=targetSnow(s);if(input.x||input.y)move(s,input.x||0,input.y||0,dt,input.right);else if(target)steer(s,target,dt);let n=0;if(input.work||s.auto&&s.unlocked===6)n=clear(s,dt);return n}
 function restore(o){let mesh=savedMesh(o);if(!mesh||!Array.isArray(o.p)||o.p.length!==3||!o.p.every(Number.isFinite)||Math.hypot(...o.p)<.5)return start();let s=start();s.snow=mesh===cells?o.snow.slice():migrateSnow(o);s.remaining=s.snow.reduce((a,b)=>a+b,0);s.p=norm(o.p);if(Array.isArray(o.right)&&o.right.length===3&&o.right.every(Number.isFinite))s.right=basis(s.p,o.right).right;for(const k of ['money','bag','deliveries','seconds'])if(Number.isFinite(o[k])&&o[k]>=0)s[k]=o[k];s.unlocked=clamp(Math.floor(o.unlocked)||0,0,6);s.level=clamp(Math.floor(o.level)||0,0,s.unlocked);s.villages=Array.isArray(o.villages)&&o.villages.length===6?o.villages.map(Boolean):Array(6).fill(false);s.finished=s.remaining<.0001;s.auto=!!o.auto&&s.unlocked===6;return s}
 const api={N,M,SIDE,TAU,cells,total,legacyCells,legacyTotal,savedMesh,cubePoint,tools,villageNames,villagePos,villageCells,vec,dot,cross,norm,add,mix,clamp,basis,advance,horizonClip,start,move,steer,ship,clear,buy,step,restore,targetSnow};
 if(typeof module!=='undefined')module.exports=api;else g.Snow=api;
})(typeof window==='undefined'?globalThis:window);
