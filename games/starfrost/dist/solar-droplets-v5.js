/** STARFROST V5 discrete cooling fluid/ray plans.
 * A tool emits a deterministic physical spray cone, NOT a brush around a hit.
 * Every part has an independently integrated trajectory, swept collision and optional
 * launch-platform interception. Heat is removed only after its contact resolves. */
import {traceProjectile,createProjectileEffects,createFlightQueue} from './solar-ballistics.js';
import {clipTraceAtPlatform} from './solar-walk-v4.js';
const TAU=Math.PI*2,GOLDEN=Math.PI*(3-Math.sqrt(5)),EPS=1e-9;
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z}),mul=(a,s)=>({x:a.x*s,y:a.y*s,z:a.z*s}),cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x}),len=p=>Math.hypot(p.x,p.y,p.z),norm=p=>{const n=len(p);return n>EPS?mul(p,1/n):{x:0,y:0,z:-1};},valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite),V=(x,y,z)=>({x,y,z});
// Real direction cone angles (radians) before each independent path is integrated. Faster
// equipment increases actual nozzle ray/drop count, width and cooling mass, never a hidden area.
export const DROPLET_PROFILES=Object.freeze({
 bucket:Object.freeze({count:12,yaw:.085,pitch:.12,mouth:.125,velocity:.15,drag:.045}),
 lance:Object.freeze({count:5,yaw:.024,pitch:.028,mouth:.045,velocity:.068,drag:.03}),
 foam:Object.freeze({count:9,yaw:.16,pitch:.13,mouth:.105,velocity:.12,drag:.11}),
 gel:Object.freeze({count:9,yaw:.12,pitch:.115,mouth:.080,velocity:.11,drag:.08}),
 drill:Object.freeze({count:6,yaw:.055,pitch:.05,mouth:.095,velocity:0,drag:0}),
 siphon:Object.freeze({count:12,yaw:.18,pitch:.16,mouth:.14,velocity:0,drag:0}),
 pulse:Object.freeze({count:32,yaw:.32,pitch:.27,mouth:.15,velocity:0,drag:0}),
 projector:Object.freeze({count:24,yaw:.235,pitch:.18,mouth:.20,velocity:0,drag:0}),
 mortar:Object.freeze({count:64,yaw:.29,pitch:.26,mouth:.23,velocity:.24,drag:.10}),
 core:Object.freeze({count:32,yaw:.27,pitch:.23,mouth:.20,velocity:0,drag:0})
});
export const DROPLET_COUNTS=Object.freeze(Object.fromEntries(Object.entries(DROPLET_PROFILES).map(([id,p])=>[id,p.count])));
export function dropletCount(toolId){return Object.hasOwn(DROPLET_COUNTS,toolId)?DROPLET_COUNTS[toolId]:DROPLET_COUNTS.bucket;}
function seedValue(seed){const s=String(seed??'starfrost');let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let a=seedValue(seed);return ()=>{a=(a+0x6D2B79F5)|0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};}
function basis(origin,direction,center){const d=norm(direction),n=norm(sub(origin,center));let r=cross(d,n);if(len(r)<EPS)r=cross(d,Math.abs(d.y)<.8?V(0,1,0):V(1,0,0));r=norm(r);const up=norm(cross(r,d));return {d,r,up};}
/** One use consumes one coolant budget. Parts are individual trace records with non-overlapping
 * indices, exact share, and stable deterministic direction sampling from shot.token as seed.
 * Index zero is EXACT the central preview trajectory (same muzzle/direction/speed as V4). */
export function planDroplets({origin,direction,radius=120,toolId='bucket',maxRange,seed='preview',amount=1,clip=clipTraceAtPlatform,center=V(0,0,0),gravity=15}={}){
 if(!Object.hasOwn(DROPLET_PROFILES,toolId))toolId='bucket';const profile=DROPLET_PROFILES[toolId];const count=profile.count,roll=rng(seed),phase=roll()*TAU,traces=[];
 const O=valid(origin)?origin:V(NaN,NaN,NaN),D=valid(direction)?direction:V(NaN,NaN,NaN),C=valid(center)?center:V(0,0,0);
 const {d,r,up}=valid(O)&&valid(D)&&len(D)>EPS?basis(O,D,C):{d:D,r:V(1,0,0),up:V(0,1,0)};
 const budget=Number.isFinite(amount)&&amount>=0?amount:0;let allocated=0;
 for(let index=0;index<count;index++){
  let localOrigin=O,localDirection=D,speedScale=1,dragScale=1;
  if(index>0&&valid(O)&&valid(D)&&len(D)>EPS){
   // Low-discrepancy angular sampling is independent of pitch, globe UV, intended impact or heat.
   // Every cone sample starts inside the actual muzzle aperture with its own velocity.
   const f=Math.sqrt((index-.32)/(count-.32)),angle=phase+index*GOLDEN+(roll()-.5)*.085;
   const x=Math.cos(angle)*f,y=Math.sin(angle)*f;
   const delta=add(mul(r,x*Math.tan(profile.yaw)),mul(up,y*Math.tan(profile.pitch)));
   localDirection=norm(add(d,delta));
   const spread=profile.mouth*Math.sqrt(roll()),a=angle+roll()*.35;localOrigin=add(O,add(mul(r,Math.cos(a)*spread),mul(up,Math.sin(a)*spread)));
   speedScale=1+(roll()*2-1)*profile.velocity;dragScale=1+(roll()*2-1)*profile.drag;
  }
  // The exact center stays at default V4 integration resolution. Other traces retain the same
  // high-accuracy swept collision, using a 1/45 s step at high particle counts to limit CPU cost.
  const step=index===0||count<24?1/60:1/45;
  let trace=traceProjectile({origin:localOrigin,direction:localDirection,radius,toolId,maxRange,center:C,gravity,speedScale,dragScale,step});
  if(typeof clip==='function')trace=clip(trace);
  const share=index===count-1?Math.max(0,budget-allocated):budget/count;allocated+=share;
  const part={trace,index,count,share,dropletIndex:index,dropletCount:count};traces.push(part);
 }
 return {toolId,count,traces,seed,amount:budget,centerTrace:traces[0]?.trace??null,hitCount:traces.reduce((n,p)=>n+Number(!!p.trace.hit),0)};
}
export function createDropletQueue({maxFlights=1024,trailSamples=4,trailWindow=.14}={}){return createFlightQueue({maxFlights,trailSamples,trailWindow});}
export function createDropletEffects(THREE,parent,options={}){return createProjectileEffects(THREE,parent,{maxParticles:2200,maxFlights:1024,trailSamples:4,trailWindow:.14,exactContacts:true,...options});}
