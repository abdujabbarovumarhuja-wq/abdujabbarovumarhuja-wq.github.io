/** STARFROST: planet-local continuous coolant trajectories.
 * Pure simulation uses velocity-Verlet central gravity and swept sphere collisions.
 * Units: xyz in globe-local distance units, t in seconds; UV exactly matches Three SphereGeometry.
 * Both WebGL and canvas fallback consume the same immutable trace/impact and flight queue. */
const TAU=Math.PI*2,EPS=1e-8,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ZERO=Object.freeze({x:0,y:0,z:0});
const xyz=p=>({x:Number(p?.x),y:Number(p?.y),z:Number(p?.z)}),valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z),add=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z}),mul=(a,s)=>({x:a.x*s,y:a.y*s,z:a.z*s}),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,len=a=>Math.hypot(a.x,a.y,a.z),norm=a=>{let l=len(a);return l>EPS?mul(a,1/l):{x:0,y:1,z:0};},lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t}),wrap=u=>((u%1)+1)%1;
// gravity scale is for pressureless cooling mass in game-style units. Pressurized flows have
// different initial velocities/drag. Extraction instruments transport energy with a direct ray.
export const BALLISTIC_PROFILES=Object.freeze({
 bucket:{kind:'throw',speed:17.5,drag:.08,lift:.13,maxRange:19,maxTime:4.6},
 lance:{kind:'jet',speed:39,drag:.66,lift:0,maxRange:31,maxTime:3.2},
 foam:{kind:'foam',speed:33,drag:.90,lift:.03,maxRange:35,maxTime:3.3},
 gel:{kind:'gel',speed:34,drag:.53,lift:.02,maxRange:35,maxTime:3.6},
 drill:{kind:'drill',ray:true,speed:110,maxRange:23,maxTime:1.0},
 siphon:{kind:'siphon',ray:true,speed:100,maxRange:38,maxTime:1.0},
 pulse:{kind:'pulse',ray:true,speed:90,maxRange:48,maxTime:1.0},
 projector:{kind:'beam',ray:true,speed:142,maxRange:59,maxTime:1.0},
 mortar:{kind:'mortar',speed:32,drag:.08,lift:.31,maxRange:76,maxTime:7.2},
 core:{kind:'core',ray:true,speed:125,maxRange:65,maxTime:1.0}
});
export function localToUV(point,center=ZERO){if(!valid(point)||!valid(center))return null;const d=sub(point,center),r=len(d);if(r<EPS)return null;const q=mul(d,1/r);let u=Math.abs(q.x)+Math.abs(q.z)<EPS?0:wrap(Math.atan2(q.z,-q.x)/TAU),v=1-Math.acos(clamp(q.y,-1,1))/Math.PI;return {u,v};}
export function uvToLocal(uv,radius,center=ZERO){if(!Number.isFinite(uv?.u)||!Number.isFinite(uv?.v)||!Number.isFinite(radius)||radius<=0||!valid(center))return null;const phi=wrap(uv.u)*TAU,theta=(1-clamp(uv.v,0,1))*Math.PI,sin=Math.sin(theta);return add(center,{x:-radius*Math.cos(phi)*sin,y:radius*Math.cos(theta),z:radius*Math.sin(phi)*sin});}
export function angularDistance(a,b,center=ZERO){const a0=sub(a,center),b0=sub(b,center);if(len(a0)<EPS||len(b0)<EPS)return Infinity;return Math.acos(clamp(dot(norm(a0),norm(b0)),-1,1));}
/** Earliest swept collision along [a,b], including high-speed tunnelling; at a surface start,
 * outward/tangent segments skip the spurious zero root, inward segments hit instantly. */
export function intersectSegmentSphere(a,b,radius,center=ZERO){
 if(!valid(a)||!valid(b)||!valid(center)||!Number.isFinite(radius)||radius<=0)return null;
 const q=sub(a,center),d=sub(b,a),A=dot(d,d),B=dot(q,d),C=dot(q,q)-radius*radius;if(A<EPS*EPS)return null;
 const tol=Math.max(1e-8,radius*radius*1e-11);if(C<-tol)return null;if(Math.abs(C)<=tol&&B<0)return {t:0,point:add(center,mul(norm(q),radius))};
 let disc=B*B-A*C;if(disc<-tol)return null;disc=Math.sqrt(Math.max(0,disc));let t=(-B-disc)/A;if(t<EPS){t=(-B+disc)/A;if(t<EPS||C<=tol)return null;}if(t>1+EPS)return null;t=clamp(t,0,1);const p=add(center,mul(norm(sub(lerp(a,b,t),center)),radius));return {t,point:p};
}
function resultBase(toolId,kind,origin,center,radius,maxRange){return {toolId,kind,origin,center,radius,maxRange,hit:false,impact:null,duration:0,distance:0,flightDistance:0,reason:'miss',points:[]};}
export function traceProjectile({origin,direction,radius=120,toolId='bucket',gravity=15,maxRange,center=ZERO,step=1/60,speedScale=1,dragScale=1,liftScale=1}={}){
 const p=BALLISTIC_PROFILES[toolId]||BALLISTIC_PROFILES.bucket;toolId=BALLISTIC_PROFILES[toolId]?toolId:'bucket';center=xyz(center);origin=xyz(origin);direction=xyz(direction);
 const range=Number.isFinite(maxRange)?clamp(maxRange,.25,10000):p.maxRange;
 const out=resultBase(toolId,p.kind,origin,center,radius,range);
 if(!valid(origin)||!valid(center)||!valid(direction)||len(direction)<EPS||!Number.isFinite(radius)||radius<=0){out.reason='invalid';return out;}
 const startR=len(sub(origin,center));if(startR<radius-1e-5){out.reason='inside';return out;}
 let pos=origin,d=norm(direction),time=0,travel=0;
 if(p.lift)d=norm(add(d,mul(norm(sub(pos,center)),p.lift*clamp(Number(liftScale)||1,.25,2.5))));
 const scaleRange=range/p.maxRange;const speed=p.speed*(p.ray?1:clamp(Math.sqrt(scaleRange),.5,3))*clamp(Number(speedScale)||1,.55,1.45);const drag=(p.drag||0)*clamp(Number(dragScale)||1,.4,2.5);
 out.points=[{...pos,t:0}];
 function land(point,t,fl){const distance=angularDistance(origin,point,center)*radius;out.duration=t;out.flightDistance=fl;out.distance=distance;out.points.push({...point,t});if(distance<=range+1e-5){out.hit=true;out.impact={...point,...localToUV(point,center)};out.reason='impact';}else out.reason='range';return out;}
 if(p.ray){const end=add(pos,mul(d,range)),hit=intersectSegmentSphere(pos,end,radius,center);if(hit)return land(hit.point,Math.max(.001,hit.t*range/speed),hit.t*range);out.duration=range/speed;out.distance=range;out.flightDistance=range;out.points.push({...end,t:out.duration});out.reason='miss';return out;}
 const g=Number.isFinite(gravity)?clamp(gravity,0,500):15;
 const dt=clamp(Number(step)||1/60,1/240,1/24);
 const acceleration=at=>{const a=sub(at,center),rr=Math.max(len(a),radius*.5);return mul(norm(a),-g*radius*radius/(rr*rr));};
 let velocity=mul(d,speed),maxTime=clamp(p.maxTime*Math.sqrt(scaleRange),.1,15),flightBudget=range*2.2+startR-radius;
 const fromNormal=norm(sub(origin,center)),maxAngle=range/radius,minCos=Math.cos(Math.min(Math.PI,maxAngle));
 const beyond=q=>maxAngle<Math.PI&&dot(norm(sub(q,center)),fromNormal)<minCos;
 let reachedAngularLimit=false;
 // Symmetric gravity integration and exponential fluid drag. The swept segment collision is
 // exact even for a fast droplet crossing an entire portion of the sphere within one time step.
 while(time<maxTime-EPS&&travel<flightBudget){
  const h=Math.min(dt,maxTime-time);let a=acceleration(pos),vhalf=mul(add(velocity,mul(a,h/2)),Math.exp(-drag*h/2));let next=add(pos,mul(vhalf,h));let seg=len(sub(next,pos));
  // Once coolant reaches its maximum cooling arc, it evaporates before hitting a more distant
  // tile. This avoids displaying a physical contact on the wrong/unpaid cell.
  if(beyond(next)){let lo=0,hi=1;for(let k=0;k<20;k++){const mid=(lo+hi)/2;if(beyond(lerp(pos,next,mid)))hi=mid;else lo=mid;}next=lerp(pos,next,lo);const hit=intersectSegmentSphere(pos,next,radius,center);if(hit)return land(hit.point,time+h*lo*hit.t,travel+seg*lo*hit.t);time+=h*lo;travel+=seg*lo;pos=next;out.points.push({...pos,t:time});reachedAngularLimit=true;break;}
  if(seg>EPS&&travel+seg>flightBudget){const q=(flightBudget-travel)/seg;next=lerp(pos,next,q);seg=flightBudget-travel;const hit=intersectSegmentSphere(pos,next,radius,center);if(hit)return land(hit.point,time+h*q*hit.t,travel+seg*hit.t);time+=h*q;travel+=seg;pos=next;out.points.push({...pos,t:time});break;}
  const hit=intersectSegmentSphere(pos,next,radius,center);if(hit)return land(hit.point,time+h*hit.t,travel+seg*hit.t);
  const nextA=acceleration(next);velocity=mul(add(vhalf,mul(nextA,h/2)),Math.exp(-drag*h/2));time+=h;travel+=seg;pos=next;out.points.push({...pos,t:time});
  if(!valid(pos)||!valid(velocity)){out.reason='invalid';break;}
 }
 out.duration=time;out.distance=Number.isFinite(angularDistance(origin,pos,center))?angularDistance(origin,pos,center)*radius:0;out.flightDistance=travel;out.reason=reachedAngularLimit||travel>=flightBudget-EPS?'range':'evaporated';return out;
}
/** Sample the exact numerical path used for collision. Binary search handles variable final steps. */
export function sampleTrace(trace,time){const pts=trace?.points;if(!Array.isArray(pts)||!pts.length)return null;const t=clamp(Number(time)||0,0,trace.duration||0);if(t<=pts[0].t)return {...pts[0]};if(t>=pts[pts.length-1].t)return {...pts[pts.length-1]};let lo=0,hi=pts.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(pts[mid].t<=t)lo=mid;else hi=mid;}const q=pts[hi],p=pts[lo],f=(t-p.t)/Math.max(EPS,q.t-p.t);return {...lerp(p,q,f),t};}
/** Queue is shared by both renderers: each accepted launch yields exactly one completion record,
 * including misses. It never silently drops an outstanding paid coolant token. */
export function createFlightQueue({maxFlights=256,trailSamples=14,trailWindow=.26}={}){
 let flights=[],immediate=[];maxFlights=clamp(Math.floor(maxFlights)||256,8,4096);
 function launch(trace,payload){const f={trace,payload,age:0,position:sampleTrace(trace,0),trail:[]};if(trace?.hit&&valid(trace.impact)&&trace.duration===0){immediate.push({...trace,payload});return true;}if(!trace||!Number.isFinite(trace.duration)||trace.duration<=EPS||!f.position||flights.length>=maxFlights){immediate.push({...trace,hit:false,impact:null,reason:flights.length>=maxFlights?'queue-full':trace?.reason||'invalid',payload});return false;}flights.push(f);return true;}
 function update(dt){dt=clamp(Number(dt)||0,0,5);const done=immediate;immediate=[];const active=[];for(const f of flights){f.age=Math.min(f.trace.duration,f.age+dt);f.position=sampleTrace(f.trace,f.age);f.trail=[];const start=Math.max(0,f.age-Math.min(trailWindow,f.trace.duration));for(let i=0;i<trailSamples;i++){const t=start+(f.age-start)*i/Math.max(1,trailSamples-1),point=sampleTrace(f.trace,t);if(point)f.trail.push(point);}if(f.age>=f.trace.duration-EPS)done.push({...f.trace,payload:f.payload});else active.push(f);}flights=active;return done;}
 function clear({completeAsMiss=false}={}){if(completeAsMiss){for(const f of flights)immediate.push({...f.trace,hit:false,impact:null,reason:'cancelled',payload:f.payload});}else immediate=[];flights=[];}
 return {launch,update,getFlights:()=>flights,clear,debug:()=>({active:flights.length,pendingCompletions:immediate.length})};
}

/** WebGL effect system. The projectile path is never recalculated here: particles and their
 * exact numerical collision points come from traceProjectile. A planet-local parent carries
 * all in-flight paths, bursts and rings when the globe rotates beneath the upright player. */
export function createProjectileEffects(THREE,parent,{maxParticles=960,pixelScale=650,maxFlights=256,trailSamples=14,trailWindow=.26,exactContacts=false}={}){
 const cap=clamp(Math.floor(maxParticles)||960,128,2600),queue=createFlightQueue({maxFlights,trailSamples,trailWindow}),group=new THREE.Group();group.name='Planet-local continuous coolant projectiles';parent.add(group);
 const positions=new Float32Array(cap*3),colors=new Float32Array(cap*3),sizes=new Float32Array(cap),alpha=new Float32Array(cap),softness=new Float32Array(cap);
 const geometry=new THREE.BufferGeometry();for(const [n,a,k] of [['position',positions,3],['aColor',colors,3],['aSize',sizes,1],['aAlpha',alpha,1],['aSoft',softness,1]])geometry.setAttribute(n,new THREE.BufferAttribute(a,k).setUsage(THREE.DynamicDrawUsage));geometry.setDrawRange(0,0);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:false,blending:THREE.NormalBlending,toneMapped:false,uniforms:{uPixel:{value:pixelScale}},vertexShader:`attribute vec3 aColor;attribute float aSize,aAlpha,aSoft;uniform float uPixel;varying vec3 vColor;varying float vAlpha,vSoft;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vColor=aColor;vAlpha=aAlpha;vSoft=aSoft;gl_PointSize=clamp(aSize*uPixel/max(0.4,-mv.z),1.,100.);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying vec3 vColor;varying float vAlpha,vSoft;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float edge=1.-smoothstep(.35,.50,d);float steam=exp(-dot(p,p)*12.);vec3 c=vColor*(.76+.24*(1.-smoothstep(.02,.46,length(p+vec2(.12,.13)))));gl_FragColor=vec4(c,vAlpha*edge*mix(1.,steam,vSoft));\n#include <colorspace_fragment>}`});
 const pointsMesh=new THREE.Points(geometry,material);pointsMesh.frustumCulled=false;pointsMesh.name='Numerical coolant droplet positions';group.add(pointsMesh);
 const lineCap=256,linePos=new Float32Array(lineCap*6),lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(linePos,3).setUsage(THREE.DynamicDrawUsage));lineGeo.setDrawRange(0,0);const lineMat=new THREE.LineBasicMaterial({color:0x96f6ff,transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});const lines=new THREE.LineSegments(lineGeo,lineMat);lines.frustumCulled=false;group.add(lines);
 const ringGeo=new THREE.RingGeometry(.8,1,42);const rings=[];for(let i=0;i<12;i++){const m=new THREE.MeshBasicMaterial({color:0x78edfc,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false}),mesh=new THREE.Mesh(ringGeo,m);mesh.visible=false;group.add(mesh);rings.push({mesh,age:1,max:.75,size:1});}
 const water=[.30,.82,1.0],foam=[.85,1,.99],gel=[.42,.90,.82],ice=[.58,.93,1],steam=[.74,.86,.92],energy=[.37,.93,1];const bursts=[],afterglow=[];let count=0,lineCount=0,clock=0,disposed=false;
 function put(p,size,a,col=water,soft=0){if(count>=cap||!valid(p)||!Number.isFinite(size)||a<=0)return;const i=count*3;positions[i]=p.x;positions[i+1]=p.y;positions[i+2]=p.z;colors[i]=col[0];colors[i+1]=col[1];colors[i+2]=col[2];sizes[count]=size;alpha[count]=clamp(a,0,1);softness[count]=soft;count++;}
 function line(a,b){if(!a||!b||lineCount>=lineCap)return;const i=lineCount++*6;linePos[i]=a.x;linePos[i+1]=a.y;linePos[i+2]=a.z;linePos[i+3]=b.x;linePos[i+4]=b.y;linePos[i+5]=b.z;}
 function basis(n){const a=Math.abs(n.y)<.8?{x:0,y:1,z:0}:{x:1,y:0,z:0};const c={x:n.y*a.z-n.z*a.y,y:n.z*a.x-n.x*a.z,z:n.x*a.y-n.y*a.x};const t=norm(c);return [t,{x:n.y*t.z-n.z*t.y,y:n.z*t.x-n.x*t.z,z:n.x*t.y-n.y*t.x}];}
 function spawnImpact(rec){
  if(exactContacts){
   // One physical cooling contact means one localized visible flash/mist. No radial splash
   // particles wandering into other cells and suggesting false cooling. The platform catches
   // water but is not solar ground and never produces cooling credit.
   const contact=rec.hit?rec.impact:rec.platformHit?rec.contact:null;if(!valid(contact))return;
   const n=norm(sub(contact,rec.center||ZERO)),steamOnly=!!rec.hit;
   if(bursts.length>=450)bursts.shift();bursts.push({p:add(contact,mul(n,.035)),v:mul(n,steamOnly?.48:.12),center:rec.center||ZERO,radius:rec.radius,age:0,max:steamOnly?.42:.24,s:steamOnly?.10:.06,style:steamOnly?'steam':'contact'});
   return;
  }
  if(!rec.hit||!rec.impact||!valid(rec.impact))return;const p=rec.impact,n=norm(sub(p,rec.center||ZERO)),[t,b]=basis(n),big=rec.kind==='mortar'||rec.kind==='core',num=big?22:rec.kind==='throw'?15:5;
  for(let i=0;i<num;i++){const angle=Math.random()*TAU,f=.3+Math.random()*.7,v=add(mul(n,.35+Math.random()*4.4),add(mul(t,Math.cos(angle)*2.3*f),mul(b,Math.sin(angle)*2.3*f)));if(bursts.length>=450)bursts.shift();bursts.push({p:add(p,mul(n,.025)),v,center:rec.center||ZERO,radius:rec.radius,age:0,max:.35+Math.random()*.6,s:.08+Math.random()*(big?.15:.07),style:rec.kind==='foam'?'foam':rec.kind==='gel'?'gel':'water'});}
  for(let i=0;i<(big?13:rec.kind==='throw'?9:3);i++){const angle=Math.random()*TAU,v=add(mul(n,.4+Math.random()*1.6),add(mul(t,Math.cos(angle)*.47),mul(b,Math.sin(angle)*.47)));if(bursts.length>=450)bursts.shift();bursts.push({p:add(p,mul(n,.07)),v,center:rec.center||ZERO,radius:rec.radius,age:0,max:.8+Math.random()*.9,s:.17+Math.random()*.18,style:'steam'});}
  if(['pulse','beam','mortar','core','throw'].includes(rec.kind)){const r=rings.find(r=>!r.mesh.visible)||rings.reduce((a,b)=>a.age>b.age?a:b);r.mesh.position.set(p.x+n.x*.08,p.y+n.y*.08,p.z+n.z*.08);r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(n.x,n.y,n.z));r.mesh.visible=true;r.age=0;r.size=big?2.2:rec.kind==='pulse'?1.5:.65;r.max=big?.9:.58;r.mesh.scale.setScalar(.04);}
 }
 function drawFlight(f){const kind=f.trace.kind,p=f.position;if(!p)return;const beam=['drill','siphon','pulse','beam','core'].includes(kind),color=kind==='foam'?foam:kind==='gel'?gel:kind==='mortar'?ice:beam?energy:water;
  if(beam){const first=f.trace.points[0];line(first,p);const q=f.trace.impact;if(!exactContacts&&q&&kind==='siphon')line(p,q);}
  const trail=f.trail,base=kind==='mortar'?.29:kind==='foam'?.14:kind==='throw'?.12:kind==='gel'?.11:beam?.08:.065;
  // The first/head droplet is strictly on path. Other droplets occupy only a narrow, evolving
  // ribbon around samples, so splash spray never claims a different cooled tile than the simulation.
  put(p,base*1.55,1,color,0);
  if(exactContacts){for(let i=0;i<trail.length-1;i++){const f0=(i+1)/trail.length;put(trail[i],base*(.40+.25*f0),.12+.40*f0,color,0);}return;}
  const direction=trail.length>1?norm(sub(trail[trail.length-1],trail[0])):{x:0,y:1,z:0},[t,b]=basis(direction);
  for(let i=0;i<trail.length-1;i++){const x=trail[i],f0=(i+1)/trail.length,spread=kind==='throw'?.20:kind==='foam'?.13:kind==='mortar'?.11:.045,a=i*2.39996+f.age*5;
   const jitter=mul(add(mul(t,Math.cos(a)),mul(b,Math.sin(a))),spread*(.7+.3*f0));put(add(x,jitter),base*(.7+.5*f0),.22+.75*f0,color,0);if(kind==='throw'||kind==='foam'||kind==='mortar')put(add(x,mul(jitter,-.8)),base*.70,.20+.60*f0,color,kind==='foam'?.25:0);
  }
 }
 function launch(trace,payload){if(disposed)return false;return queue.launch(trace,payload);}
 function update(dt){if(disposed)return [];dt=clamp(Number(dt)||0,0,5);clock+=dt;const completed=queue.update(dt);
  for(const r of completed){spawnImpact(r);if(['drill','siphon','pulse','beam','core'].includes(r.kind)&&r.hit){if(afterglow.length>(exactContacts?96:40))afterglow.shift();afterglow.push({r,age:0,max:.12});}}
  count=0;lineCount=0;
  for(const f of queue.getFlights())drawFlight(f);
  for(let i=afterglow.length-1;i>=0;i--){const a=afterglow[i];a.age+=dt;if(a.age>a.max){afterglow.splice(i,1);continue;}line(a.r.points[0],a.r.impact);for(let j=1;j<7;j++){const f=j/7;put(lerp(a.r.points[0],a.r.impact,f),.085,.65*(1-a.age/a.max),energy);}}
  for(let i=bursts.length-1;i>=0;i--){const b=bursts[i];b.age+=dt;if(b.age>=b.max){bursts.splice(i,1);continue;}b.p=add(b.p,mul(b.v,dt));const t=b.age/b.max,n=norm(sub(b.p,b.center));if(b.style!=='steam'&&b.style!=='contact'){b.v=add(b.v,mul(n,-13*dt));if(len(sub(b.p,b.center))<b.radius-.02){bursts.splice(i,1);continue;}}
    put(b.p,b.s*(b.style==='steam'?(.6+t*2.2):1),((1-t)*(b.style==='steam'?.33:.9)),b.style==='steam'?steam:b.style==='foam'?foam:b.style==='gel'?gel:water,b.style==='steam'?1:0);}
  for(const ring of rings){if(!ring.mesh.visible)continue;ring.age+=dt;const t=ring.age/ring.max;if(t>=1){ring.mesh.visible=false;continue;}ring.mesh.scale.setScalar(.04+(ring.size-.04)*t*(2-t));ring.mesh.material.opacity=.5*(1-t);}
  geometry.setDrawRange(0,count);lineGeo.setDrawRange(0,lineCount*2);for(const attr of Object.values(geometry.attributes))attr.needsUpdate=true;lineGeo.attributes.position.needsUpdate=true;
  return completed;
 }
 function dispose(){if(disposed)return;disposed=true;queue.clear();parent.remove(group);geometry.dispose();material.dispose();lineGeo.dispose();lineMat.dispose();ringGeo.dispose();rings.forEach(x=>x.mesh.material.dispose());bursts.length=afterglow.length=0;}
 return {launch,update,getFlights:queue.getFlights,setPixelScale:v=>{if(Number.isFinite(v))material.uniforms.uPixel.value=clamp(v,80,4000);},dispose,debug:()=>({...queue.debug(),particles:count,lines:lineCount,bursts:bursts.length,ringCount:rings.filter(x=>x.mesh.visible).length})};
}
