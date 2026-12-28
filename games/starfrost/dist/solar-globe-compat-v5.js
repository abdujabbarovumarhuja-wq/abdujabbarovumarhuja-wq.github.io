// STARFROST v5 Canvas2D compatibility renderer.
// Unlike a ground plane or painted card, every ground pixel is a camera ray
// intersecting the same 120 m-radius sphere used by projectile physics.
// World-position texture lookup is continuous through longitude seams and poles.
import { GRID_W, GRID_H, TOOLS, sampleCold, TOTAL_HEAT } from './sim-v5.js';
import { traceProjectile, localToUV, uvToLocal, createFlightQueue } from './solar-ballistics.js';
import {planDroplets} from './solar-droplets-v5.js';
import {ContactVisual} from './solar-contact-visual-v5.js';
import {PLATFORM_U,PLATFORM_V,PLATFORM_RADIUS,PLATFORM_HEIGHT,groundHeight,isPlatform,canStand,surfaceSafe,traceWalk,clipTraceAtPlatform,SPAWN_U,SPAWN_V,SPAWN_PITCH,WALK_COLD_THRESHOLD} from './solar-walk-v5.js';
export const GLOBE_RADIUS=120;
const R=GLOBE_RADIUS, TAU=Math.PI*2, PI=Math.PI, DEG=PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t, fract=x=>x-Math.floor(x);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], unit=a=>mul(a,1/Math.max(.000001,Math.hypot(...a)));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const vec=p=>[p.x,p.y,p.z], obj=p=>({x:p[0],y:p[1],z:p[2]});
const rgb=(r,g,b)=>`rgb(${clamp(r|0,0,255)},${clamp(g|0,0,255)},${clamp(b|0,0,255)})`;
const hash=(a,b)=>fract(Math.sin(a*127.1+b*311.7)*43758.5453);
const rndSeed=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function normalAt(u,v){const phi=u*TAU,lat=(v-.5)*PI,cl=Math.cos(lat);return [-Math.cos(phi)*cl,Math.sin(lat),Math.sin(phi)*cl]}
function frameFor(n){
 const u=fract(Math.atan2(n[2],-n[0])/TAU),lat=Math.asin(clamp(n[1],-1,1)),p=u*TAU;
 const east=[Math.sin(p),0,Math.cos(p)],north=[Math.cos(p)*Math.sin(lat),Math.cos(lat),-Math.sin(p)*Math.sin(lat)];
 return {u,v:lat/PI+.5,east,north};
}
function poly(c,pts,fill,stroke,width=1){if(pts.length<3||pts.some(p=>!p))return;c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function line(c,pts,col,w=1){if(pts.length<2)return;c.beginPath();let open=false;for(const p of pts){if(!p){open=false;continue}if(open)c.lineTo(p[0],p[1]);else{c.moveTo(p[0],p[1]);open=true}}c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function readImage(url,cb,limit=2048){
 const img=new Image();img.decoding='async';
 img.onload=()=>{try{const canvas=document.createElement('canvas');let iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,scale=Math.min(1,limit/Math.max(iw,ih));canvas.width=Math.round(iw*scale);canvas.height=Math.round(ih*scale);const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,canvas.width,canvas.height);cb({w:canvas.width,h:canvas.height,d:c.getImageData(0,0,canvas.width,canvas.height).data})}catch(e){console.warn('STARFROST texture unavailable',e)}};
 img.src=url;
}
// Deterministic little toroidal Voronoi field, independent of latitude.
// This is used until the photographic procedural textures finish decoding;
// the texture detail is never screen-space.
function detailLuma(src){
 const d=new Uint8Array(src.w*src.h);let sum=0,ss=0;
 for(let i=0;i<d.length;i++){const x=src.d[i*4]*.25+src.d[i*4+1]*.65+src.d[i*4+2]*.1;d[i]=x;sum+=x;ss+=x*x;}
 const mean=sum/d.length,std=Math.max(12,Math.sqrt(Math.max(0,ss/d.length-mean*mean))),scale=45/std;
 for(let i=0;i<d.length;i++)d[i]=clamp(128+(d[i]-mean)*scale,0,255);
 return {w:src.w,h:src.h,d};
}
function detailBilinear(tex,u,v){
 const w=tex.w,h=tex.h,p=tex.d,a=fract(u)*w,b=fract(v)*h,i=a|0,j=b|0,x=a-i,y=b-j,i1=(i+1)%w,j1=(j+1)%h;
 return mix(mix(p[j*w+i],p[j*w+i1],x),mix(p[j1*w+i],p[j1*w+i1],x),y)/255;
}
function fallbackTexture(w=512,h=256,cold=false){
 const d=new Uint8ClampedArray(w*h*4),N=52,M=26;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const ax=x/w*N,ay=y/h*M,ix=Math.floor(ax),iy=Math.floor(ay);
  let best=100,second=100,cval=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const xx=ix+i,yy=iy+j,wx=(xx+N)%N,wy=(yy+M)%M;
   const dx=xx+.18+hash(wx,wy)*.64-ax,dy=yy+.18+hash(wx+91,wy+61)*.64-ay,ds=dx*dx+dy*dy;
   if(ds<best){second=best;best=ds;cval=hash(wx+9,wy+7)}else if(ds<second)second=ds;
  }
  const grain=hash(x%w,y%h),edge=Math.exp(-Math.max(0,Math.sqrt(second)-Math.sqrt(best))*31),heat=.48+.33*cval+.14*grain-.22*Math.sqrt(best),deep=clamp(heat,0,1);
  let i=(y*w+x)*4;
  if(cold){d[i]=18+49*deep+35*edge;d[i+1]=41+75*deep+61*edge;d[i+2]=60+95*deep+69*edge}
  else{d[i]=60+180*deep+75*edge;d[i+1]=8+103*deep+117*edge;d[i+2]=4+27*deep+89*edge}
  d[i+3]=255;
 }
 return {w,h,d};
}
import {hotVisualStrength,breathWaveWeights,breathMaskPhase,breathMaskAlpha} from './solar-breath-v5.js';
export class SolarGlobe {
 constructor(canvas,{quality='auto',onImpact=null}={}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});if(!this.ctx)throw Error('Canvas2D unavailable');
  this.quality=quality;this.onImpact=onImpact;this.state=null;this.language='en';this.time=0;this.step=0;this.swing=0;this.recoil=0;this.yaw=0;this.pitch=SPAWN_PITCH;
  this.normal=normalAt(SPAWN_U,SPAWN_V);this.blocked=false;this.blockReason=null;this.vx=0;this.vz=0;this.vy=0;this.jumpOffset=0;this.prevJump=false;this._emaFrame=.02;this._idleTime=0;this._idleSharp=false;this.lastTool='bucket';this.destroyed=false;
  this.contactVisual=new ContactVisual();this.contactCache=new Map();this.visualRevision=0;this.queue=createFlightQueue({maxFlights:4096,trailSamples:4,trailWindow:.075});this.splashes=[];this._lastAim=null;this._aimAge=99;this.mode='cpu-globe';this._rasterEMA=0;this._surfaceStamp=null;this.lowDevice=/iPhone|Android/i.test(globalThis.navigator?.userAgent||'');
  this.surface=document.createElement('canvas');this.surfaceCtx=this.surface.getContext('2d',{alpha:true});this.breathLayers=Array.from({length:3},()=>{const canvas=document.createElement('canvas');return {canvas,ctx:canvas.getContext('2d',{alpha:true})};});this.skyCanvas=document.createElement('canvas');this.skyCtx=this.skyCanvas.getContext('2d',{alpha:false});this._skyStamp=null;
  this.deckCanvas=document.createElement('canvas');this.deckCtx=this.deckCanvas.getContext('2d',{alpha:true});this._deckStamp=null;
  this.hot=fallbackTexture();this.cold=fallbackTexture(512,256,true);this.micro=fallbackTexture(256,128,false);this.detail=detailLuma(this.micro);
  readImage('./solar-assets/sun-hot-v5.jpg',t=>{if(!this.destroyed){this.hot=t;if(this.eye)this.render()}});
  readImage('./solar-assets/sun-cold-v5.jpg',t=>{if(!this.destroyed){this.cold=t;if(this.eye)this.render()}});
  readImage('./solar-assets/sun-detail-v5.png',t=>{if(!this.destroyed){this.detail=detailLuma(t);if(this.eye)this.render()}},1024);
  this._makeWorld();this.resize(true);this._sync();this.render();
 }
 setLanguage(v){this.language=v}
 setImpactHandler(fn){this.onImpact=fn}
 setSoundEnabled(v){this.soundEnabled=!!v}
 enableAudio(){}
 setState(state){if(state){if(this.state&&this.state!==state){this.contactVisual.clear();this.contactCache.clear();this.visualRevision++;}this.state=state}}
 setQuality(v){this.quality=v;this.resize(true)}
 // No sectors: any call from a legacy adapter is a harmless no-op, not a portal.
 setSector(_,state){this.setState(state)}
 resize(force=false){
  let w=Math.max(1,this.canvas.clientWidth||globalThis.innerWidth||960),h=Math.max(1,this.canvas.clientHeight||globalThis.innerHeight||540);
  let ratio=Math.min(globalThis.devicePixelRatio||1,this.quality==='low'?.85:this.quality==='high'?1.45:1.10);
  const max=this.quality==='low'?320:this.quality==='high'?800:this._idleSharp?(this.lowDevice?520:780):this.lowDevice?360:this._rasterEMA>55?300:this._rasterEMA>31||this._emaFrame>.046?360:440;
  if(!force&&w===this.width&&h===this.height&&ratio===this.ratio&&this.renderMax===max)return;this.renderMax=max;
  this.width=w;this.height=h;this.ratio=ratio;this.W=Math.round(w*ratio);this.H=Math.round(h*ratio);this.canvas.width=this.W;this.canvas.height=this.H;this.skyCanvas.width=this.W;this.skyCanvas.height=this.H;this._skyStamp=null;this.deckCanvas.width=this.W;this.deckCanvas.height=this.H;this._deckStamp=null;
  this.focal=this.H*.85;this.cx=this.W*.5;this.cy=this.H*.5;
  const scale=Math.min(1,max/Math.max(w,h));this.rw=Math.max(120,Math.round(w*scale));this.rh=Math.max(100,Math.round(h*scale));
  this.surface.width=this.rw;this.surface.height=this.rh;this._surfaceStamp=null;this.data=this.surfaceCtx.createImageData(this.rw,this.rh);this.bw=Math.ceil(this.rw/3);this.bh=Math.ceil(this.rh/3);for(const layer of this.breathLayers){layer.canvas.width=this.bw;layer.canvas.height=this.bh;layer.im=layer.ctx.createImageData(this.bw,this.bh);}
 }
 _makeWorld(){
  const rnd=rndSeed(0x159b);
  this.stars=[];for(let i=0;i<280;i++){const y=rnd()*2-1,a=rnd()*TAU,r=Math.sqrt(1-y*y);this.stars.push({p:[r*Math.sin(a),y,r*Math.cos(a)],sz:.55+rnd()*1.35,alpha:.18+rnd()*.63})}
  // Every loop's endpoints and elevation are stored on the star itself.
  const createArch=(u,v,heading,length,height,width)=>{
   const n=normalAt(u,v),f=frameFor(n),dir=add(mul(f.north,Math.cos(heading)),mul(f.east,Math.sin(heading))),side=unit(cross(n,dir)),strands=[];
   for(let s=0;s<11;s++){let pts=[];const off=(s-5)*width/10;for(let k=0;k<=55;k++){let t=k/55,a=(t-.5)*length,rad=R+Math.sin(t*PI)**.85*height*(.73+.27*s/10),n2=unit(add(add(mul(n,Math.cos(a)),mul(dir,Math.sin(a))),mul(side,off/R*(.3+.7*Math.sin(t*PI)))));pts.push(mul(n2,rad))}strands.push(pts)}return {strands,n,center:mul(n,R+height*.58)}
  };
  this.arches=[createArch(.5,.60,PI/2,.45,31,4),createArch(.565,.54,.4,.24,17,3)];
  for(let i=0;i<16;i++)this.arches.push(createArch(rnd(),.12+rnd()*.76,rnd()*TAU,.22+rnd()*.42,12+rnd()*30,2+rnd()*4));
  this.deckNormal=normalAt(PLATFORM_U,PLATFORM_V);this.deckFrame=frameFor(this.deckNormal);this.station=unit(add(mul(this.deckNormal,R+PLATFORM_HEIGHT),add(mul(this.deckFrame.east,-3.8),mul(this.deckFrame.north,-2.7))));
 }
 _sync(){
  const n=this.normal,b=frameFor(n),c=Math.cos(this.yaw),s=Math.sin(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
  this.u=b.u;this.v=b.v;this.north=b.north;this.east=b.east;
  this.forward=unit(add(mul(b.north,c),mul(b.east,s)));this.right=unit(add(mul(b.east,c),mul(b.north,-s)));
  this.viewForward=add(mul(this.forward,cp),mul(n,sp));this.viewUp=add(mul(n,cp),mul(this.forward,-sp));
  const bob=Math.sin(this.step)*Math.min(.05,Math.hypot(this.vx,this.vz)*.006);
  this.groundHeight=groundHeight(this.u,this.v);this.eyeHeight=2.15+this.groundHeight+this.jumpOffset+bob;this.eye=mul(n,R+this.eyeHeight);
  this.cp=cp;this.sp=sp;
 }
 _view(p,sky=false){const d=sky?p:sub(p,this.eye);return [dot(d,this.right),dot(d,this.viewUp),dot(d,this.viewForward)]}
 _screen(q){if(!q||q[2]<.12)return null;return [this.cx+q[0]*this.focal/q[2],this.cy-q[1]*this.focal/q[2],q[2]]}
 project(p,sky=false){return this._screen(this._view(Array.isArray(p)?p:vec(p),sky))}
 polygon(world){
  const v=world.map(p=>this._view(p)),out=[];
  for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],ai=a[2]>=.12,bi=b[2]>=.12;if(ai)out.push(a);if(ai!==bi){let t=(.12001-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),.12001]);}}
  return out.map(q=>this._screen(q));
 }
 _sky(){
  const c=this.skyCtx,W=this.W,H=this.H;const global=clamp((this.state?.progress??this._globalCold??0)/(this.state?.progress>1?100:1),0,1);
  const stamp=[this.u,this.v,this.yaw,this.pitch,this.eyeHeight,global];if(this._skyStamp&&stamp.every((x,i)=>x===this._skyStamp[i])){this.ctx.drawImage(this.skyCanvas,0,0);return;}this._skyStamp=stamp;
  const nearHorizon=clamp(this.cy+this.focal*Math.tan(this.pitch+.15),H*.12,H*.98),g=c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#06040d');g.addColorStop(Math.max(.02,nearHorizon/H*.32),'#100912');g.addColorStop(Math.max(.06,nearHorizon/H*.69),rgb(37-global*9,15+global*10,21+global*14));g.addColorStop(nearHorizon/H,rgb(195-120*global,50+35*global,11+95*global));g.addColorStop(1,rgb(56-25*global,13+25*global,13+39*global));c.fillStyle=g;c.fillRect(0,0,W,H);
  for(const v of this.stars){let q=this.project(v.p,true);if(q&&q[0]>0&&q[0]<W&&q[1]>0&&q[1]<H){c.fillStyle=`rgba(255,237,213,${v.alpha})`;c.fillRect(q[0],q[1],v.sz*this.ratio,v.sz*this.ratio)}}
  c.save();c.globalCompositeOperation='screen';for(const ar of this.arches){if(dot(this.normal,ar.n)<.1)continue;const cq=this._view(ar.center);if(cq[2]<-60||Math.abs(cq[0])>Math.max(0,cq[2])*this.W/this.H+85)continue;for(let i=0;i<ar.strands.length;i++){
   const pts=ar.strands[i].map(p=>this.project(p));
   if(i===5){c.shadowBlur=15*this.ratio;c.shadowColor='#ff6d19';line(c,pts,`rgba(255,106,35,${.22*(1-.7*global)})`,7*this.ratio);c.shadowBlur=0}
   line(c,pts,`rgba(${255-100*global|0},${110+60*global|0},${31+130*global|0},${(.22+(i%3===0?.16:0))*(1-.50*global)})`,(i%4===0?1.65:.65)*this.ratio);
  }}c.restore();this.ctx.drawImage(this.skyCanvas,0,0);
 }
 _contactCell(field,x,y,cold){
  const i=y*GRID_W+x,l=field[y*GRID_W+(x+GRID_W-1)%GRID_W]||0,r=field[y*GRID_W+(x+1)%GRID_W]||0,d=y>0?(field[i-GRID_W]||0):cold,u=y<GRID_H-1?(field[i+GRID_W]||0):cold;
  let rec=this.contactCache.get(i);if(rec&&rec.cold===cold&&rec.l===l&&rec.r===r&&rec.d===d&&rec.u===u)return rec.tex;
  const N=12,tex=new Uint8Array(N*N*2);
  for(let j=0;j<N;j++)for(let k=0;k<N;k++){const v=this.contactVisual.style(cold,x,y,k/(N-1),j/(N-1),field),s=(j*N+k)*2;tex[s]=Math.round(v.mix*255);tex[s+1]=Math.round(v.shade*255);}
  if(this.contactCache.size>2400)this.contactCache.clear();this.contactCache.set(i,{cold,l,r,d,u,tex});return tex;
 }
 _recordContact(u,v,amount){
  const k=this.contactVisual.record(u,v,amount);if(k<0)return;
  this.contactCache.delete(k);this.visualRevision++;
 }
 _drawBreathingSurface(){
  this.ctx.imageSmoothingEnabled=true;this.ctx.drawImage(this.surface,0,0,this.W,this.H);
  // The glow masks are precomputed only under actual warm rays. Phase blending
  // makes waves move even while the expensive raycast stays cached.
  const weights=breathWaveWeights(this.time);this.ctx.save();this.ctx.globalCompositeOperation='screen';
  for(let l=0;l<this.breathLayers.length;l++){this.ctx.globalAlpha=weights[l];this.ctx.drawImage(this.breathLayers[l].canvas,0,0,this.W,this.H);}
  this.ctx.restore();this.ctx.globalAlpha=1;this.ctx.globalCompositeOperation='source-over';
 }
 _surface(){
  // Exact perspective ray-sphere (closed sphere; no missing chunks, front/back-face
  // settings, seams, or fixed planar "zone"). Each ray samples state at hit UV.
  const stamp=[this.u,this.v,this.yaw,this.pitch,this.eyeHeight,this.state,this.state?.cooledHeat??0,this.state?.coldRevision??0,this.visualRevision,this.hot,this.cold,this.detail,this.rw,this.rh];
  if(this._surfaceStamp&&stamp.every((v,i)=>v===this._surfaceStamp[i])){this._drawBreathingSurface();return;}
  const started=globalThis.performance?.now?.()??Date.now();this._surfaceStamp=stamp;
  const W=this.rw,H=this.rh,d=this.data.data,world=this.normal,f=this.forward,r=this.right,eye=R+this.eyeHeight,cp=this.cp,sp=this.sp,c=eye*eye-R*R;
  const hw=this.hot.w,hh=this.hot.h,hd=this.hot.d,cw=this.cold.w,ch=this.cold.h,cd=this.cold.d,mw=this.micro.w,mh=this.micro.h,md=this.micro.d;
  const cells=this.state?.cold,invR=1/R,detail=this.detail;
  const sx=this.W/W,sy=this.H/H,foc=this.focal,ratio=this.ratio,logDistance=1/(R*.30);
  let pixels=0;for(const l of this.breathLayers)l.im.data.fill(0);
  for(let y=0;y<H;y++){
   const vv=(this.cy-(y+.5)*sy)/foc,dy=sp+vv*cp,df=cp-vv*sp,b=eye*dy,b2=b*b,row=y*W*4;
   // Sky rays are all clear, even when looking up past the corona.
   if(dy>=0||b2<=c*(dy*dy+df*df)){d.fill(0,row,row+W*4);continue}
   for(let x=0;x<W;x++){
    const i=row+x*4,dr=((x+.5)*sx-this.cx)/foc,a=dy*dy+df*df+dr*dr,disc=b2-a*c;
    if(disc<=0){d[i+3]=0;continue}
    const t=c/(-b+Math.sqrt(disc)),up=(eye+t*dy)*invR,front=t*df*invR,right=t*dr*invR;
    const nx=world[0]*up+f[0]*front+r[0]*right,ny=world[1]*up+f[1]*front+r[1]*right,nz=world[2]*up+f[2]*front+r[2]*right;
    let u=Math.atan2(nz,-nx)/TAU;if(u<0)u+=1;const v=Math.asin(clamp(ny,-1,1))/PI+.5;
    const tx=u*hw,ty=(1-v)*(hh-1),hx=(tx|0)%hw,hy=ty|0,hx1=(hx+1)%hw,hy1=Math.min(hh-1,hy+1),fx=tx-Math.floor(tx),fy=ty-hy;
    const a0=(hy*hw+hx)*4,a1=(hy*hw+hx1)*4,a2=(hy1*hw+hx)*4,a3=(hy1*hw+hx1)*4;
    const w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy;
    let hr=hd[a0]*w0+hd[a1]*w1+hd[a2]*w2+hd[a3]*w3,hg=hd[a0+1]*w0+hd[a1+1]*w1+hd[a2+1]*w2+hd[a3+1]*w3,hb=hd[a0+2]*w0+hd[a1+2]*w1+hd[a2+2]*w2+hd[a3+2]*w3;
    let ice=0,visualMix=0,visualShade=1;
    if(cells?.length===GRID_W*GRID_H){
     // Nearest physical contact texel only. The renderer may round a
     // contacted cell's inner footprint; never samples a foreign cold cell.
     const ix=v===0||v===1?0:Math.min(GRID_W-1,Math.floor(u*GRID_W)),iy=Math.min(GRID_H-1,Math.floor(v*GRID_H));
     ice=cells[iy*GRID_W+ix]||0;
     if(ice>.0001){
      const tex=this._contactCell(cells,ix,iy,ice),N=12;
      const fx=clamp(u*GRID_W-ix,0,1)*(N-1),fy=clamp(v*GRID_H-iy,0,1)*(N-1),x0=fx|0,y0=fy|0,x1=Math.min(N-1,x0+1),y1=Math.min(N-1,y0+1),ax=fx-x0,ay=fy-y0;
      const a=(y0*N+x0)*2,b=(y0*N+x1)*2,c=(y1*N+x0)*2,e=(y1*N+x1)*2;
      visualMix=mix(mix(tex[a],tex[b],ax),mix(tex[c],tex[e],ax),ay)/255;
      visualShade=mix(mix(tex[a+1],tex[b+1],ax),mix(tex[c+1],tex[e+1],ax),ay)/255;
     }
    }
    // Sparse low-cost masks use world-space wave phase and exact physical
    // cell heat; fully safe ice emits no warm pulsation. No heat is modified.
    if(x%3===1&&y%3===1){const k=((y/3|0)*this.bw+(x/3|0))*4,strength=hotVisualStrength(ice);
     if(strength>.001){const phase=breathMaskPhase(nx,ny,nz);
      for(let l=0;l<3;l++){const a=this.breathLayers[l].im.data;a[k]=255;a[k+1]=112;a[k+2]=22;a[k+3]=breathMaskAlpha(strength,phase,l);}
     }
    }
    if(ice>.0001){
     const xt=u*cw,yt=(1-v)*(ch-1),cx0=(xt|0)%cw,cy0=yt|0,cx1=(cx0+1)%cw,cy1=Math.min(ch-1,cy0+1),xf=xt-Math.floor(xt),yf=yt-cy0;
     const j0=(cy0*cw+cx0)*4,j1=(cy0*cw+cx1)*4,j2=(cy1*cw+cx0)*4,j3=(cy1*cw+cx1)*4,g0=(1-xf)*(1-yf),g1=xf*(1-yf),g2=(1-xf)*yf,g3=xf*yf;
     // Cold state is immediately visible; even fractional first-bucket
     // cooling takes on a deep charred crust rather than an arbitrary target.
     const solid=ice>=WALK_COLD_THRESHOLD,k=visualMix;
     hr=mix(hr,cd[j0]*g0+cd[j1]*g1+cd[j2]*g2+cd[j3]*g3,k);
     hg=mix(hg,cd[j0+1]*g0+cd[j1+1]*g1+cd[j2+1]*g2+cd[j3+1]*g3,k);
     hb=mix(hb,cd[j0+2]*g0+cd[j1+2]*g1+cd[j2+2]*g2+cd[j3+2]*g3,k);
     if(solid){hr*=mix(1,.82,k);hg+=18*k;hb+=26*k;}hr*=visualShade;hg*=visualShade;hb*=visualShade;
    }
    // Real close-range granular source in world coordinates. Triplanar blend
    // keeps the same scale across seam/poles; bright intergranular detail, not
    // a screen-space noise overlay or additional heat / contact spread.
    const near=clamp((27-t)/21,0,1);let micro=.5;
    if(near>0){
     const ax=nx*nx,ay=ny*ny,az=nz*nz,wx=ax*ax,wy=ay*ay,wz=az*az,sum=wx+wy+wz;
     const freq=R/8.0;let tot=0,weight=0;
     if(wx/sum>.035){tot+=wx*detailBilinear(detail,nz*freq+.178,ny*freq+.351);weight+=wx;}
     if(wy/sum>.035){tot+=wy*detailBilinear(detail,nx*freq+.569,nz*freq+.421);weight+=wy;}
     if(wz/sum>.035){tot+=wz*detailBilinear(detail,nx*freq+.251,ny*freq+.813);weight+=wz;}
     if(weight>0)micro=tot/weight;
    }
    const detailContrast=(micro-.5)*near,vein=clamp((micro-.57)*2.4,0,1),m=1+detailContrast*(ice>=WALK_COLD_THRESHOLD?.48:1.05);
    if(ice>.001){const frost=Math.min(1,ice*58)*near*vein*visualMix;hg+=frost*35;hb+=frost*57;}
    else{hr+=near*vein*27;hg+=near*vein*36;hb+=near*vein*10;}
    const fog=clamp((t-15)*logDistance*.31,0,.59),warm=1-visualMix,visualIce=visualMix;
    d[i]=clamp(mix(hr*m,145*warm+35*visualIce,fog),0,255);
    d[i+1]=clamp(mix(hg*m,45*warm+75*visualIce,fog),0,255);
    d[i+2]=clamp(mix(hb*m,15*warm+125*visualIce,fog),0,255);
    d[i+3]=255;pixels++;
   }
  }
  this.surfaceCtx.putImageData(this.data,0,0);for(const layer of this.breathLayers)layer.ctx.putImageData(layer.im,0,0);this._drawBreathingSurface();this.drawn=pixels;const took=(globalThis.performance?.now?.()??Date.now())-started;this._rasterEMA=this._rasterEMA?mix(this._rasterEMA,took,.16):took;
 }
 _visibleWorld(p){
  const d=sub(p,this.eye),a=dot(d,d),b=dot(this.eye,d),c=dot(this.eye,this.eye)-R*R,D=b*b-a*c;
  if(D<=0)return true;const t=(-b-Math.sqrt(D))/a;return t<0||t>.985;
 }
 _structure(){
  const stamp=[this.u,this.v,this.yaw,this.pitch,this.eyeHeight,this.W,this.H];
  if(!this._deckStamp||stamp.some((x,i)=>x!==this._deckStamp[i])){
   this._deckStamp=stamp;const old=this.ctx;this.ctx=this.deckCtx;
   this.deckCtx.clearRect(0,0,this.W,this.H);this._platform();this._station();this.ctx=old;
  }
  this.ctx.drawImage(this.deckCanvas,0,0);
 }
 _platform(){
  const c=this.ctx,n=this.deckNormal,b=this.deckFrame,base=mul(n,R+PLATFORM_HEIGHT);
  if(dot(this.normal,n)<.92||Math.hypot(...sub(this.eye,base))>56)return;
  if(!this._visibleWorld(base)&&!Array.from({length:8},(_,i)=>{const a=i*TAU/8;return add(base,add(mul(b.east,Math.cos(a)*PLATFORM_RADIUS),mul(b.north,Math.sin(a)*PLATFORM_RADIUS)))}).some(p=>this._visibleWorld(p)))return;
  const at=(x,z,y=0)=>add(base,add(mul(b.east,x),add(mul(b.north,z),mul(n,y))));
  const curve=(radius,a0,a1,h=0,N=8)=>Array.from({length:N+1},(_,i)=>{const a=mix(a0,a1,i/N);return at(radius*Math.cos(a),radius*Math.sin(a),h)});
  const poly3=(p,col,stroke,width)=>poly(c,this.polygon(p),col,stroke,width);
  const disk=(radius,y,col)=>poly3(curve(radius,0,TAU,y,56),col,null);
  const radius=PLATFORM_RADIUS;
  // Disk skirt faces and radial structural ribs. Tangent deck is raised over spherical plasma.
  const panels=[];for(let i=0;i<48;i++){const a=i*TAU/48,z=(i+1)*TAU/48,face=[...curve(radius,a,z,0,1),...curve(radius,z,a,-.34,1)];panels.push({p:face,depth:this._view(face[0])[2],color:i%4===0?'#af662b':i%2===0?'#243540':'#3d5158'})}
  panels.sort((a,b)=>b.depth-a.depth);for(const face of panels)poly3(face.p,face.color,'#101f28',.55*this.ratio);
  disk(radius,0,'#263742');disk(radius-.28,.004,'#4a555c');disk(radius-.66,.008,'#17282f');
  const N=16;for(let i=0;i<N;i++){const a=i*TAU/N,z=(i+1)*TAU/N;
   poly3([...curve(radius-.30,a+.015,z-.015,.017,5),...curve(radius-.61,z-.015,a+.015,.017,5)],i%2===0?'#cdb07b':'#72562e',null);
   // Inset anti-slip trapezoids arranged as independent manufactured steel panels.
   const inner=1.18,outer=radius-.84;
   poly3([...curve(outer,a+.022,z-.022,.018,6),...curve(inner,z-.035,a+.035,.018,6)],i%2===0?'#354853':'#394c55','#111f28',1.0*this.ratio);
   // Forward/downward eye reads strips as true perspective material surface.
   for(let q=0;q<8;q++){const r=inner+.30+q*.57;if(r>outer-.20)break;const p=curve(r,a+.047,z-.047,.025,4).map(v=>this.project(v));line(c,p,'rgba(108,133,139,.48)',.6*this.ratio)}
   // Recessed long rib in the radial seams.
   const p=this.polygon([at((inner+.08)*Math.cos(a), (inner+.08)*Math.sin(a),.030),at(outer*Math.cos(a+.008),outer*Math.sin(a+.008),.030),at(outer*Math.cos(a+.018),outer*Math.sin(a+.018),.030),at((inner+.08)*Math.cos(a+.025),(inner+.08)*Math.sin(a+.025),.030)]);poly(c,p,'#829090',null)
  }
  disk(1.19,.016,'#253d49');disk(.99,.022,'#73828a');disk(.87,.027,'#273e49');disk(.46,.029,'#56707a');
  // Hazard chevrons follow rim and no collision-blocking artificial gate.
  for(let i=0;i<80;i++){const a=i*TAU/80,da=TAU/80*.52;if(i%2!==0)continue;
   poly3([...curve(radius-.03,a,a+da,.035,2),...curve(radius-.28,a+da+.035,a+.035,.035,2)],'#e8ad42',null);
  }
  for(let i=0;i<8;i++){const a=i*TAU/8,rad=radius-.74,x=Math.cos(a)*rad,z=Math.sin(a)*rad,pts=[];
   for(let k=0;k<8;k++){const aa=k*TAU/8;pts.push(at(x+Math.cos(aa)*.09,z+Math.sin(aa)*.09,.037))}
   poly3(pts,'#98edf0','#1a5863',.7*this.ratio);
  }
 }
 _station(){
  const n=this.station,frame=this.deckFrame,origin=mul(n,R+groundHeight(frameFor(n).u,frameFor(n).v)+.08),center=add(origin,mul(n,2));
  if(!this._visibleWorld(center)||Math.hypot(...sub(this.eye,center))>100)return;
  const c=this.ctx,at=(x,y,z)=>add(add(add(origin,mul(frame.east,x)),mul(n,y)),mul(frame.north,z));
  const col=(a,f)=>rgb(a[0]*f,a[1]*f,a[2]*f),box=(x,y,z,sx,sy,sz,colour)=>{
   let p=[];for(let k=0;k<8;k++)p.push(at(x+(k&1?.5:-.5)*sx,y+(k&2?.5:-.5)*sy,z+(k&4?.5:-.5)*sz));
   const faces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
   const arr=faces.map((f,i)=>({pts:this.polygon(f.map(k=>p[k])),i})).filter(a=>a.pts.length>2);arr.sort((a,b)=>b.pts.reduce((s,q)=>s+q[2],0)/b.pts.length-a.pts.reduce((s,q)=>s+q[2],0)/a.pts.length);
   for(const f of arr)poly(c,f.pts,col(colour,[.84,.60,.72,1.16,.93,1.03][f.i]),'rgba(8,20,25,.4)',.65*this.ratio);
  };
  const cyl=(x,y,z,rad,height,color)=>{
   const top=[],bottom=[],N=14;for(let k=0;k<N;k++){const a=TAU*k/N;top.push(at(x+Math.cos(a)*rad,y+height*.5,z+Math.sin(a)*rad));bottom.push(at(x+Math.cos(a)*rad,y-height*.5,z+Math.sin(a)*rad))}
   let a=[];for(let i=0;i<N;i++){const j=(i+1)%N,pts=this.polygon([top[i],top[j],bottom[j],bottom[i]]);if(pts.length>2)a.push({pts,i})}a.sort((a,b)=>b.pts.reduce((s,q)=>s+q[2],0)/b.pts.length-a.pts.reduce((s,q)=>s+q[2],0)/a.pts.length);
   for(const f of a)poly(c,f.pts,col(color,.67+.29*Math.sin(f.i*TAU/N+.6)),null);poly(c,this.polygon(top),col(color,1.18),'#a1acb0',.7*this.ratio)
  };
  box(0,.12,0,5,.24,3.9,[58,75,77]);for(const x of [-1.25,1.25]){cyl(x,1.65,0,.82,2.95,[102,125,130]);cyl(x,2.75,0,.86,.14,[37,55,63]);cyl(x,.73,0,.87,.13,[37,55,63]);box(x,1.72,-.80,.15,1.63,.12,[40,221,235]);}
  box(0,3.12,0,4.1,.24,2.8,[208,106,39]);box(0,1.2,-1.12,1.5,.82,.46,[18,32,42]);box(0,1.2,-1.36,1.14,.48,.04,[54,218,230]);cyl(1.9,3.8,0,.12,1.3,[80,104,106]);let q=this.project(at(1.9,4.5,0));if(q){c.fillStyle='#b0edfb';c.shadowBlur=8*this.ratio;c.shadowColor='#28dff9';c.beginPath();c.arc(q[0],q[1],clamp(this.focal/q[2]*.12,2,9),0,TAU);c.fill();c.shadowBlur=0}
 }
 _droneView(){
  // Drones now have actual world-coordinate, delayed contacts. Never display
  // a beam to an unrelated hotspot or start a cold brush on the ground.
  const c=this.ctx,flights=this.state?.droneFlights||[],elapsed=this.state?.elapsed||0;
  let origins=new Set();
  for(const f of flights){
   if(!f.origin||!f.impact)continue;const start=vec(f.origin),end=vec(f.impact),t=clamp((elapsed-f.start)/Math.max(.0001,f.lands-f.start),0,1);
   const q=add(start,mul(sub(end,start),t*t));const head=this.project(q);
   if(head&&this._visibleWorld(q)){
    const tail=this.project(add(start,mul(sub(end,start),Math.max(0,t-.16)**2)));
    if(tail)line(c,[tail,head],'rgba(174,242,255,.76)',1.2*this.ratio);
    const size=clamp(this.focal/head[2]*.045,.8,6);c.fillStyle='#baf9ff';c.beginPath();c.arc(head[0],head[1],size,0,TAU);c.fill();
   }
   if(origins.size>12||!this._visibleWorld(start))continue;
   const key=start.map(v=>Math.round(v*.4)).join(',');if(origins.has(key))continue;origins.add(key);
   const p=this.project(start);if(!p)continue;const size=clamp(this.focal/p[2]*.48,2,30),[x,y]=p;
   poly(c,[[x-size*.63,y-size*.27],[x+size*.63,y-size*.27],[x+size*.80,y],[x+size*.60,y+size*.30],[x-size*.60,y+size*.30],[x-size*.80,y]],'#425d6b','#86bac2',.75*this.ratio);
   poly(c,[[x-size*.30,y-size*.42],[x+size*.30,y-size*.42],[x+size*.53,y-size*.18],[x-size*.52,y-size*.18]],'#91acaf',null);
   for(let side of [-1,1]){const xx=x+side*size;line(c,[[x+side*size*.75,y],[xx,y]],'#8caeb3',Math.max(1,size*.13));const theta=this.time*38+side;line(c,[[xx-Math.cos(theta)*size*.45,y-Math.sin(theta)*size*.13],[xx+Math.cos(theta)*size*.45,y+Math.sin(theta)*size*.13]],'#d2e1d8',Math.max(1,size*.10));}
   c.fillStyle='#80edf7';c.beginPath();c.arc(x,y,size*.19,0,TAU);c.fill();
  }
 }
 _traceParams(toolId){
  const forward=this.viewForward,right=this.right,up=this.normal;
  const origin=add(add(add(this.eye,mul(right,.30)),mul(up,-.33)),mul(forward,.65));
  return {origin:obj(origin),direction:obj(forward),radius:R,toolId,maxRange:TOOLS.find(t=>t.id===toolId)?.range};
 }
 _trace(toolId){return clipTraceAtPlatform(traceProjectile(this._traceParams(toolId)));}
 _plan(toolId,amount,seed){return planDroplets({...this._traceParams(toolId),amount,seed,clip:clipTraceAtPlatform});}
 aim(){
  const id=this.state?.equipped??'bucket',tool=typeof id==='object'?id.id:id;
  if(!this._lastAim||this._aimAge>.12){const trace=this._trace(tool),p=trace?.impact;
   this._lastAim={hit:!!trace?.hit,reason:trace?.reason,platformHit:!!trace?.platformHit,distance:trace?.distance??0,duration:trace?.duration??0,safe:!!(p&&surfaceSafe(this.state,p.u,p.v)),u:p?.u,v:p?.v,x:p?.x,y:p?.y,z:p?.z,trace,heat:p&&this.state?sampleCold(this.state,p.u,p.v):0};this._aimAge=0}
  return this._lastAim;
 }
 launchProjectile(shot){
  if(!shot||shot.ok===false)return false;const tool=shot.tool??this.state?.equipped??'bucket',id=typeof tool==='object'?tool.id:tool;
  const plan=this._plan(id,shot.amount,shot.token);if(!plan?.traces?.length)return false;
  this.lastTool=id;this.swing=1;this.recoil=.86;if(this._idleSharp&&this.quality==='auto'){this._idleTime=0;this._idleSharp=false;this.resize();}
  for(const d of plan.traces)this.queue.launch(d.trace,{...shot,dropletIndex:d.index,dropletCount:d.count,amount:d.share});
  return true;
 }
 // Kept as an adapter for the old UI name, but no immediate cooling.
 triggerEffect(toolId,target,outcome){
  return this.launchProjectile({...outcome,tool:typeof toolId==='object'?toolId.id:toolId});
 }
 _stepEffects(dt){
  const hits=this.queue.update(dt)||[];
  for(const h of hits){
   if(h.hit&&h.impact){
    this.splashes.push({p:vec(h.impact),age:0,duration:.35+Math.random()*.3,seed:Math.random(),kind:h.kind});
    if(this.splashes.length>132)this.splashes.shift();
    const before=sampleCold(this.state,h.impact.u,h.impact.v);if(typeof this.onImpact==='function')this.onImpact({...h.payload,...h.impact,hit:true,trace:h});const gain=sampleCold(this.state,h.impact.u,h.impact.v)-before;if(gain>0)this._recordContact(h.impact.u,h.impact.v,gain);
   }else{if(h.platformHit&&h.contact){this.splashes.push({p:vec(h.contact),age:0,duration:.32,seed:Math.random(),kind:h.kind,deck:true});if(this.splashes.length>132)this.splashes.shift();}if(typeof this.onImpact==='function')this.onImpact({...h.payload,u:null,v:null,hit:false,reason:h.reason,trace:h});}
  }
  this.splashes=this.splashes.filter(v=>(v.age+=dt)<v.duration);
 }
 _particles(){
  const c=this.ctx;
  for(const flight of this.queue.getFlights()){
   const pts=(flight.trail||[]).map(p=>this.project(p));if(pts.length>1){line(c,pts,'rgba(121,223,248,.66)',1.25*this.ratio);}
   const q=flight.position?this.project(flight.position):null;if(!q)continue;
   const sz=clamp(this.focal/q[2]*.026,.65,6);c.fillStyle='#b8f3ff';c.beginPath();c.arc(q[0],q[1],sz,0,TAU);c.fill();
  }
  for(const s of this.splashes){
   let t=s.age/s.duration,n=unit(s.p),f=frameFor(n),q=this.project(s.p);if(!q||!this._visibleWorld(mul(n,R+.05)))continue;
   // Tiny strictly local steam puffs, not expanding cooling rings.
   const count=3,rad=.045+t*.18;
   for(let i=0;i<count;i++){
    let a=i*TAU/count+s.seed*7,rise=Math.sin(t*PI)*(.16+hash(i,s.seed)*.55),rr=rad*hash(i+11,s.seed);
    const p=add(mul(n,(s.deck?Math.hypot(...s.p):R)+rise),add(mul(f.east,Math.cos(a)*rr),mul(f.north,Math.sin(a)*rr)));
    const p2=this.project(p);if(!p2)continue;const size=clamp(this.focal/p2[2]*(.03+t*.085),1,10);
    const g=c.createRadialGradient(p2[0],p2[1],0,p2[0],p2[1],size);g.addColorStop(0,`rgba(221,247,255,${(1-t)*.50})`);g.addColorStop(1,'rgba(221,247,255,0)');c.fillStyle=g;c.fillRect(p2[0]-size,p2[1]-size,size*2,size*2)
   }
  }
 }
 toolView(){
   const c=this.ctx,W=this.W,H=this.H,r=this.ratio,tool=this.state?.equipped??this.lastTool??'bucket',id=typeof tool==='object'?tool.id:tool;
   const size=Math.min(W,H)*.38,x=W*.73+Math.sin(this.step*.6)*3*r,y=H*.94+Math.cos(this.step)*2*r+this.recoil*13*r,twist=Math.sin(this.swing*Math.PI)*.23;
   const active=this.swing>.16;
   const p=(x0,y0,z0)=>{let sc=size/(1.3+z0);let xx=x0*Math.cos(twist)-y0*Math.sin(twist),yy=x0*Math.sin(twist)+y0*Math.cos(twist);return [x+xx*sc,y+yy*sc];};
   const paint=(a,fill,stroke='#162532')=>poly(c,a.map(v=>p(...v)),fill,stroke,1.1*r);
   const faces=(x0,y0,z0,w,h,d,col)=>{
     const q=[];for(let k=0;k<8;k++)q.push([x0+(k&1?w/2:-w/2),y0+(k&2?h/2:-h/2),z0+(k&4?d/2:-d/2)]);
     paint([q[4],q[5],q[7],q[6]],rgb(...col.map(v=>v*.7)));paint([q[0],q[4],q[6],q[2]],rgb(...col.map(v=>v*.82)));paint([q[1],q[5],q[7],q[3]],rgb(...col.map(v=>v*.75)));
     paint([q[0],q[1],q[5],q[4]],rgb(...col.map(v=>v*1.16)));paint([q[0],q[1],q[3],q[2]],rgb(...col));
   };
   // Angular orange suit cuff and glove.
   faces(.25,.31,.08,.31,.68,.3,[183,95,43]);faces(.12,-.03,.12,.28,.34,.28,[45,66,78]);faces(.10,-.13,.15,.33,.13,.24,[86,123,138]);
   if(id==='bucket'){
     const rim=[],bottom=[];for(let i=0;i<22;i++){let a=i*TAU/22;rim.push([Math.cos(a)*.52,-.62+Math.sin(a)*.07,Math.sin(a)*.29+.37]);bottom.push([Math.cos(a)*.39,-.02,Math.sin(a)*.22+.37]);}
     for(let i=10;i<32;i++){let j=i%22,k=(j+1)%22;paint([rim[j],rim[k],bottom[k],bottom[j]],rgb(...[106,149,165].map(v=>v*(.72+.32*Math.cos(j*TAU/22)))));}
     paint(rim,'#294e61','#b6d8e3');const water=rim.map(([a,b,d])=>[a*.86,b+.034,d*.9+.04]);paint(water,'#429fbd','#83e6fa');
     const handle=[];for(let j=0;j<=20;j++){const a=j/20*Math.PI;handle.push(p(Math.cos(a)*.58,-.56-Math.sin(a)*.49,.38));}line(c,handle,'#b3c3c9',2.6*r);
     for(let j=0;j<3;j++){let a=p(-.32+j*.19,-.56+.04*Math.sin(this.time*4+j),.33),b=p(-.12+j*.19,-.56+.035*Math.sin(this.time*4+j+.3),.48);line(c,[a,b],'#98e4ef',1.1*r);}
   }else{
     const i=Math.max(1,TOOLS.findIndex(t=>t.id===id)),wide=['foam','gel','mortar','core','projector'].includes(id),long=['lance','projector','core','siphon'].includes(id),accent=id==='mortar'?[236,138,52]:id==='gel'?[109,210,124]:[53,190,228];
     const len=long?1.32:1.02,thick=wide?.38:.23;
     faces(-.11,-.19,.30,.32,.30,.42,[43,64,78]);faces(-.15,-.37,.58,thick+.15,.38,.65,[135,152,164]);
     faces(-.20,-.50,.88,thick,.24,len,[75,99,114]);faces(-.20,-.53,1.34,thick+.09,.31,.17,accent);
     faces(-.20,-.54,1.52,thick,.19,.21,[27,45,66]);faces(-.11,-.58,.75,.12,.12,.44,accent);
     if(id==='drill'||id==='siphon')for(let j=0;j<5;j++){let a=this.time*(active?9:2)+j*TAU/5;faces(-.20+Math.cos(a)*.15,-.50+Math.sin(a)*.15,1.53,.09,.09,.30,[165,173,184]);}
     if(id==='foam'||id==='gel')for(let j=-1;j<=1;j+=2)faces(-.16+j*.25,-.18,.73,.23,.35,.63,accent);
     if(id==='mortar'||id==='core')for(let j=-1;j<=1;j+=2)faces(-.2+j*.25,-.41,1.32,.19,.28,.65,[76,110,133]);
     if(active){let o=p(-.2,-.54,1.66);c.save();c.shadowBlur=12*r;c.shadowColor='#77ddff';c.fillStyle='#b2f5ff';c.beginPath();c.arc(o[0],o[1],(4+Math.sin(this.time*22))*r,0,TAU);c.fill();c.restore();}
   }
 }
 update(dt,input={}){
  const raw=Number(dt)||0;dt=clamp(raw,0,.10);this.time+=dt;if(raw>.006&&raw<.2)this._emaFrame=mix(this._emaFrame,raw,.04);
  const busy=Math.abs(Number(input.lookX)||0)+Math.abs(Number(input.lookY)||0)+Math.abs(Number(input.moveX)||0)+Math.abs(Number(input.moveY)||0)>.03||Math.hypot(this.vx,this.vz)>.05||this.jumpOffset>.01||this.swing>.03||this.queue.debug().active>0;
  this._idleTime=busy?0:this._idleTime+dt;const sharp=this._idleTime>.65;const changed=sharp!==this._idleSharp;this._idleSharp=sharp;
  if(changed||(this.time%1)<dt)this.resize();
  // Yaw grows eastward; pointer movement to the right turns eastward.
  this.yaw+=clamp(Number(input.lookX)||0,-500,500)*.0026;this.pitch=clamp(this.pitch-clamp(Number(input.lookY)||0,-500,500)*.0025,-1.22,1.17);
  let mx=clamp(Number(input.moveX)||0,-1,1),mz=clamp(Number(input.moveY)||0,-1,1),n=Math.hypot(mx,mz);if(n>1){mx/=n;mz/=n}
  const speed=input.sprint?14:8.5,a=1-Math.exp(-dt*12);this.vx=mix(this.vx,mx*speed,a);this.vz=mix(this.vz,mz*speed,a);
  if(input.jump&&!this.prevJump&&this.jumpOffset<.015)this.vy=5.6;this.prevJump=!!input.jump;
  this.jumpOffset=Math.max(0,this.jumpOffset+this.vy*dt);if(this.jumpOffset>0||this.vy>0)this.vy-=14.6*dt;if(this.jumpOffset<=0&&this.vy<0)this.vy=0;
  this._sync();
  const velocity=add(mul(this.right,this.vx),mul(this.forward,this.vz)),speed2=Math.hypot(...velocity);
  this.blocked=false;this.blockReason=null;
  if(speed2>.00001){
    // Great-circle step. Parallel transport horizontal heading to the new
    // tangent instead of teleporting or wrapping at a flat edge/pole.
    const n0=this.normal,dir=mul(velocity,1/speed2),theta=speed2*dt/R,ct=Math.cos(theta),st=Math.sin(theta),n1=unit(add(mul(n0,ct),mul(dir,st)));
    const b=frameFor(n1),result=traceWalk(this.state,{u:this.u,v:this.v},{u:b.u,v:b.v});
    this.blocked=result.blocked;this.blockReason=result.reason??null;
    const end=normalAt(result.u,result.v),ef=frameFor(end),f1=unit(sub(this.forward,mul(add(n0,end),dot(this.forward,end)/(1+dot(n0,end)))));
    this.normal=end;this.yaw=Math.atan2(dot(f1,ef.east),dot(f1,ef.north));this.step+=speed2*dt*1.45*(result.t??1);
    if(result.blocked){this.vx=this.vz=0;}
  }
  this.swing=Math.max(0,this.swing-dt*2.4);this.recoil*=Math.exp(-dt*9);this._sync();this._aimAge+=dt;this._lastAim=null;this._stepEffects(dt);this.render();return this.getPlayer();
 }
 render(){
  if(this.destroyed)return;
  if(this.state?.cold&&Math.floor(this.time*2)!==this._coldAt){this._coldAt=Math.floor(this.time*2);this._globalCold=clamp((this.state.cooledHeat??0)/TOTAL_HEAT,0,1)}
  this._sky();this._surface();this._structure();this._droneView();this._particles();this.toolView();
 }
 getPlayer(){const p=mul(this.normal,R);return {u:this.u,v:this.v,x:p[0],y:p[1],z:p[2],yaw:this.yaw,pitch:this.pitch,blocked:this.blocked,blockReason:this.blockReason,blockedReason:this.blockReason||"",onPlatform:isPlatform(this.u,this.v),safe:canStand(this.state,this.u,this.v),groundHeight:this.groundHeight}}
 restorePlayer(saved={}){
  if(Number.isFinite(saved.u)&&Number.isFinite(saved.v)){this.normal=normalAt(fract(saved.u),clamp(saved.v,0,1))}
  else if([saved.x,saved.y,saved.z].every(Number.isFinite)&&Math.hypot(saved.x,saved.y,saved.z)>1){this.normal=unit([saved.x,saved.y,saved.z])}
  else return false;
  const pos=frameFor(this.normal);if(!canStand(this.state,pos.u,pos.v)){this.normal=normalAt(SPAWN_U,SPAWN_V);saved={yaw:0,pitch:SPAWN_PITCH};}this.blocked=false;this.blockReason=null;
  this.yaw=Number.isFinite(saved.yaw)?saved.yaw:0;this.pitch=Number.isFinite(saved.pitch)?clamp(saved.pitch,-1.22,1.17):SPAWN_PITCH;this.vx=this.vz=this.vy=this.jumpOffset=0;this._lastAim=null;this._sync();return true
 }
 resetPlayer(){this.queue.clear();this.splashes=[];this.contactVisual.clear();this.contactCache.clear();this.visualRevision++;this.restorePlayer({u:SPAWN_U,v:SPAWN_V,yaw:0,pitch:SPAWN_PITCH});}
 getPerformance(){return {mode:'cpu-globe',pixels:this.drawn,frameTime:this._emaFrame,pixelRatio:this.ratio}}
 destroy(){this.destroyed=true;this.splashes=[];this.queue.clear?.()}
}
export { SolarGlobe as SolarScene };
