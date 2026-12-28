/** STARFROST V5: shared spherical movement, cryocrust and tangible landing pad.
 * Rendering-independent, no modifications of field heat or economy. */
import {sampleCold,GRID_W} from './sim-v5.js';
export const PLANET_RADIUS=120;
export const PLATFORM_U=.5,PLATFORM_V=.5;
// Spawn on the same safe deck, facing its accessible sun-side edge.
export const SPAWN_U=.5+.5/GRID_W,SPAWN_V=.5+5/(PLANET_RADIUS*Math.PI),SPAWN_PITCH=-.70;
export const PLATFORM_RADIUS=7,PLATFORM_HEIGHT=.55;
export const WALK_COLD_THRESHOLD=.20,FOOT_RADIUS=.40,MAX_WALK_STEP=.25;
const TAU=2*Math.PI,EPS=1e-8,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=u=>((u%1)+1)%1;
const validUV=(u,v)=>Number.isFinite(u)&&Number.isFinite(v)&&v>=0&&v<=1;
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z}),mul=(a,k)=>({x:a.x*k,y:a.y*k,z:a.z*k}),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x}),len=a=>Math.hypot(a.x,a.y,a.z);
const norm=a=>len(a)>EPS?mul(a,1/len(a)):{x:1,y:0,z:0};
function normal(u,v){const t=(v-.5)*Math.PI,p=wrap(u)*TAU,c=Math.cos(t);return {x:-Math.cos(p)*c,y:Math.sin(t),z:Math.sin(p)*c};}
function uv(n){return {u:wrap(Math.atan2(n.z,-n.x)/TAU),v:clamp(Math.asin(clamp(n.y,-1,1))/Math.PI+.5,0,1)};}
const padNormal=normal(PLATFORM_U,PLATFORM_V),padCos=Math.cos(Math.atan(PLATFORM_RADIUS/(PLANET_RADIUS+PLATFORM_HEIGHT)));
const planeD=PLANET_RADIUS+PLATFORM_HEIGHT;
export function isPlatform(u,v){
 if(!validUV(u,v))return false;
 return dot(normal(u,v),padNormal)>=padCos-EPS;
}
export function groundHeight(u,v){
 if(!isPlatform(u,v))return 0;
 return planeD/Math.max(EPS,dot(normal(u,v),padNormal))-PLANET_RADIUS;
}
export function surfaceSafe(game,u,v){
 return validUV(u,v)&&(isPlatform(u,v)||sampleCold(game,u,v)>=WALK_COLD_THRESHOLD-EPS);
}
function tangentBasis(n){
 const axis=Math.abs(n.y)<.92?{x:0,y:1,z:0}:{x:0,y:0,z:1};
 const right=norm(cross(axis,n)),up=norm(cross(n,right));return [right,up];
}
function atFootprint(n,radius,angle,basis){
 const [a,b]=basis,t=add(mul(a,Math.cos(angle)),mul(b,Math.sin(angle))),theta=radius/PLANET_RADIUS;
 return norm(add(mul(n,Math.cos(theta)),mul(t,Math.sin(theta))));
}
/** Foot center and eight perimeter checks. A cold path and the deck may jointly
 * support the same step; no overhanging air, lava or jump-based bypass. */
export function canStand(game,u,v,footRadius=FOOT_RADIUS){
 if(!surfaceSafe(game,u,v))return false;
 if(!(footRadius>0))return true;
 const n=normal(u,v);
 // Interior of the platform does not need repetitive trigonometric samples.
 if(dot(n,padNormal)>=Math.cos(Math.max(0,Math.atan(PLATFORM_RADIUS/planeD)-footRadius/PLANET_RADIUS)))return true;
 const basis=tangentBasis(n);
 for(let k=0;k<8;k++){
  const p=uv(atFootprint(n,footRadius,TAU*k/8,basis));
  if(!surfaceSafe(game,p.u,p.v))return false;
 }
 return true;
}
/** Continuous sweep along shortest surface geodesic. The return t is the allowable
 * fraction of requested motion, including a binary-searched safe edge.
 * A large timestep may never teleport across a hot gap, even when both ends
 * are individually cold. */
export function traceWalk(game,from,to){
 if(!validUV(from?.u,from?.v)||!validUV(to?.u,to?.v))return {u:PLATFORM_U,v:PLATFORM_V,t:0,blocked:true,reason:'invalid',distance:0};
 const a=normal(from.u,from.v),b=normal(to.u,to.v);
 const d=clamp(dot(a,b),-1,1),theta=Math.acos(d),distance=theta*PLANET_RADIUS;
 const start={u:wrap(from.u),v:from.v};
 if(!canStand(game,start.u,start.v))return {...start,t:0,blocked:true,reason:'unsafeOrigin',distance};
 if(theta<EPS)return {...start,t:1,blocked:false,reason:'',distance:0};
 // In an exactly antipodal test, choose a stable tangent to avoid sin(pi)=0.
 const tangent=len(sub(b,mul(a,d)))>1e-8?norm(sub(b,mul(a,d))):tangentBasis(a)[0];
 const point=t=>uv(norm(add(mul(a,Math.cos(theta*t)),mul(tangent,Math.sin(theta*t)))));
 // Longitude cells become physically narrow near either pole; shorten the
 // sweep there rather than jumping across an untouched polar strip.
 let last=0;
 while(last<1-EPS){
  const at=point(last),lat=(at.v-.5)*Math.PI;
  const cellWidth=PLANET_RADIUS*TAU/GRID_W*Math.abs(Math.cos(lat));
  const localStep=Math.max(.003,Math.min(MAX_WALK_STEP,cellWidth*.30));
  const t=Math.min(1,last+localStep/distance),p=point(t);
  if(!canStand(game,p.u,p.v)){
   let lo=last,hi=t;
   for(let q=0;q<10;q++){const mid=(lo+hi)/2,p=point(mid);if(canStand(game,p.u,p.v))lo=mid;else hi=mid;}
   const p=point(lo);
   return {...p,t:lo,blocked:true,reason:'hotSurface',distance};
  }
  last=t;
 }
 return {u:wrap(to.u),v:to.v,t:1,blocked:false,reason:'',distance};
}
/** Legacy V3 hot-ground saves return to the safe platform, not a trap. */
export function safeSpawn(game,p={}){
 if(validUV(p.u,p.v)&&canStand(game,p.u,p.v))return {...p,u:wrap(p.u),v:p.v};
 return {...p,u:SPAWN_U,v:SPAWN_V,yaw:0,pitch:SPAWN_PITCH};
}
/** Clip an immutable numerical projectile trace against the real tangent deck.
 * It is a platform hit, not a solar impact: no cooled heat or payment. */
export function clipTraceAtPlatform(trace){
 if(!trace||!Array.isArray(trace.points)||trace.points.length<2)return trace;
 const points=trace.points;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];
  if(![a?.x,a?.y,a?.z,a?.t,b?.x,b?.y,b?.z,b?.t].every(Number.isFinite))continue;
  const da=dot(a,padNormal)-planeD,db=dot(b,padNormal)-planeD;
  if(da<-EPS||db>=-EPS||da-db<=EPS)continue;
  const f=clamp(da/(da-db),0,1),p=add(a,mul(sub(b,a),f)),inPlane=sub(p,mul(padNormal,planeD));
  if(len(inPlane)>PLATFORM_RADIUS+EPS)continue;
  const t=a.t+(b.t-a.t)*f,contact={...p,t};
  const origin=trace.origin||points[0],surfaceDistance=Math.acos(clamp(dot(norm(origin),norm(p)),-1,1))*PLANET_RADIUS;
  let flightDistance=0;for(let n=1;n<i;n++)flightDistance+=len(sub(points[n],points[n-1]));flightDistance+=len(sub(contact,a));
  return {...trace,hit:false,impact:null,platformHit:true,contact,reason:'platform',duration:Math.max(.001,t),distance:surfaceDistance,flightDistance,points:[...points.slice(0,i),contact]};
 }
 return trace;
}
