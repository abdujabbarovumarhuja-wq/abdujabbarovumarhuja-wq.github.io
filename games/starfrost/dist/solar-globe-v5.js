// STARFROST V5: continuous spherical sun, tangible landing deck and safe cryocrust movement. The terrain is an opaque
// built-in Three.js SphereGeometry + MeshStandardMaterial, not a custom shader,
// heightfield approximation, billboard or background image.
import * as THREE from './solar-assets/three.module.min.js';
import { GRID_W, GRID_H, TOOLS, sampleCold, cellIndex } from './sim-v5.js';
import { createToolRig } from './solar-tools.js';
import { traceProjectile } from './solar-ballistics.js';
import { planDroplets, createDropletEffects } from './solar-droplets-v5.js';
import { ContactVisual } from './solar-contact-visual-v5.js';
import { PLATFORM_U, PLATFORM_V, SPAWN_U, SPAWN_V, SPAWN_PITCH, PLATFORM_RADIUS, PLATFORM_HEIGHT, WALK_COLD_THRESHOLD, isPlatform, surfaceSafe, canStand, traceWalk, groundHeight, safeSpawn, clipTraceAtPlatform } from './solar-walk-v5.js';

export const PLANET_RADIUS=120;
export const EYE_HEIGHT=2.15;
export const WALK_SPEED=8.5;
export const SPRINT_SPEED=14;
export const START_U=SPAWN_U,START_V=SPAWN_V;
export const DEFAULT_PITCH=SPAWN_PITCH;
const PI=Math.PI,TAU=PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=x=>((x%1)+1)%1;
const ease=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const normalMatrix=new THREE.Matrix4();
export function uvToNormal(u,v){const a=wrap(u)*TAU,lat=(clamp(v,0,1)-.5)*PI,c=Math.cos(lat);return V(-Math.cos(a)*c,Math.sin(lat),Math.sin(a)*c);}
export function normalToUV(p){const n=V(p.x,p.y,p.z).normalize();return {u:wrap(Math.atan2(n.z,-n.x)/TAU),v:clamp(Math.asin(clamp(n.y,-1,1))/PI+.5,0,1)};}
export function geographicFrame(u,v){
 const a=wrap(u)*TAU,lat=(clamp(v,0,1)-.5)*PI,up=uvToNormal(u,v);
 return {up,east:V(Math.sin(a),0,Math.cos(a)).normalize(),north:V(Math.cos(a)*Math.sin(lat),Math.cos(lat),-Math.sin(a)*Math.sin(lat)).normalize()};
}
export function moveOnGlobe(up,forward,moveX,moveY,distance){
 const right=forward.clone().cross(up).normalize(),t=forward.clone().multiplyScalar(moveY).addScaledVector(right,moveX);
 if(t.lengthSq()<1e-12||distance<=0)return {up:up.clone(),forward:forward.clone()};
 t.normalize();const angle=distance/PLANET_RADIUS;
 const next=up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(t,Math.sin(angle)).normalize();
 const transport=new THREE.Quaternion().setFromUnitVectors(up,next);
 const f=forward.clone().applyQuaternion(transport);f.addScaledVector(next,-f.dot(next)).normalize();
 return {up:next,forward:f};
}
// A continuous swept path uses exactly the same foot support as the CPU renderer.
// Sliding never skips the forbidden strip; jump state cannot bypass this check.
export function walkOnCryocrust(game,up,forward,mx,my,distance){
 const mag=Math.hypot(mx,my);if(mag<1e-9||distance<=0)return {up:up.clone(),forward:forward.clone(),distance:0,blocked:false,reason:''};
 function step(a,f,x,y,d){
  const proposed=moveOnGlobe(a,f,x,y,d),from=normalToUV(a),to=normalToUV(proposed.up),trace=traceWalk(game,from,to),allowed=clamp(trace.t,0,1);
  const point=allowed>=1?proposed:moveOnGlobe(a,f,x,y,d*allowed);
  return {...point,distance:d*allowed,blocked:!!trace.blocked,reason:trace.reason||''};
 }
 const first=step(up,forward,mx,my,distance);if(!first.blocked||Math.abs(mx)<.01||Math.abs(my)<.01)return first;
 const remain=distance-first.distance;if(remain<1e-4)return first;
 const a=step(first.up,first.forward,mx,0,remain*Math.abs(mx)/mag),b=step(first.up,first.forward,0,my,remain*Math.abs(my)/mag),best=a.distance>b.distance?a:b;
 return {...best,distance:first.distance+best.distance,blocked:true,reason:first.reason};
}
export function planetOrientation(up,forward) {
 const right=forward.clone().cross(up).normalize(),back=forward.clone().negate();
 return new THREE.Quaternion().setFromRotationMatrix(normalMatrix.makeBasis(right,up,back)).invert();
}
function hash(x,y,s){let n=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177))|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function wrapInt(n,p){return ((n%p)+p)%p}
function noise(x,y,period,seed){let ax=Math.floor(x),ay=Math.floor(y),tx=x-ax,ty=y-ay;tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty);let a=wrapInt(ax,period),b=wrapInt(ax+1,period);return mix(mix(hash(a,ay,seed),hash(b,ay,seed),tx),mix(hash(a,ay+1,seed),hash(b,ay+1,seed),tx),ty)}
function canvas2d(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function setRGB(d,k,a){d[k]=clamp(a[0],0,255)|0;d[k+1]=clamp(a[1],0,255)|0;d[k+2]=clamp(a[2],0,255)|0;d[k+3]=255;}
function blendRGB(a,b,t){return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]}
function buildFallbackMaps() {
 // Boot-time fallback is a true equirectangular surface map. If both high-res
 // baked images fail, this texture remains visible and dynamically cools.
 const w=512,h=256,hot=canvas2d(w,h),cold=canvas2d(w,h),hc=hot.getContext('2d'),cc=cold.getContext('2d'),hi=hc.createImageData(w,h),ci=cc.createImageData(w,h);
 const nx=112,ny=56;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,cx=u*nx+(noise(u*36,v*18,36,4)-.5)*.75,cy=v*ny+(noise(u*38,v*19,38,1)-.5)*.75;
  let ix=Math.floor(cx),iy=Math.floor(cy),a=8,b=8,cell=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){let xx=ix+i,yy=iy+j,p=wrapInt(xx,nx),dx=xx+hash(p,yy,8)*.8+.1-cx,dy=yy+hash(p,yy,9)*.8+.1-cy,d=dx*dx+dy*dy;if(d<a){b=a;a=d;cell=hash(p,yy,10);}else if(d<b)b=d;}
  const edge=Math.sqrt(b)-Math.sqrt(a),line=1-ease(.015,.07,edge),rim=1-ease(.08,.20,edge),n=noise(u*160,v*80,160,1),n2=hash(x,y,90),patch=noise(u*22,v*11,22,5);
  let t=clamp(patch*.46+cell*.35+n*.19,0,1),base=blendRGB([61,26,21],[219,94,25],ease(.16,.9,t));base=blendRGB(base,[255,167,43],ease(.49,.93,t)*.65);base=base.map(k=>k*(.77+n*.28+n2*.11));base=blendRGB(base,[255,199,77],line*.82+rim*.10);
  let frozen=blendRGB([10,24,40],[62,123,146],t*.8);frozen=blendRGB(frozen,[101,220,233],line*.40+ease(.65,.91,n)*.26);frozen=frozen.map(k=>k*(.75+n2*.35));
  const k=(y*w+x)*4;setRGB(hi.data,k,base);setRGB(ci.data,k,frozen);
 }hc.putImageData(hi,0,0);cc.putImageData(ci,0,0);return {hot,cold};
}
function loadImage(url){return new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=url;});}
export class PlanetTexture {
 constructor(renderer,low){
  this.width=Number.isFinite(low)?clamp(low,1024,4096):(low?1024:2048);this.height=this.width/2;
  this.canvas=canvas2d(this.width,this.height);this.ctx=this.canvas.getContext('2d',{alpha:false});this.buffer=this.ctx.createImageData(this.width,this.height);
  this.layerCanvas=canvas2d(this.width,this.height);this.layerCtx=this.layerCanvas.getContext('2d',{alpha:false,willReadFrequently:true});
  this.field=new Float32Array(GRID_W*GRID_H).fill(-1);this.contactVisual=new ContactVisual();this.dirty=new Uint8Array(GRID_W*GRID_H);this.state=null;this.revision=0;this.disposed=false;
  this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.wrapS=THREE.RepeatWrapping;this.texture.wrapT=THREE.ClampToEdgeWrapping;this.texture.anisotropy=Math.min(low===true?4:8,renderer.capabilities.getMaxAnisotropy());
  // GPU texture filtering only antialiases a pixel boundary; it cannot modify
  // simulation temperatures or create a neighboring cooled cell.
  this.texture.minFilter=THREE.LinearMipmapLinearFilter;this.texture.magFilter=THREE.LinearFilter;
  this._precalculate();const fb=buildFallbackMaps();this._setLayers(fb.hot,fb.cold);
  Promise.all([loadImage('./solar-assets/sun-hot-v5.jpg'),loadImage('./solar-assets/sun-cold-v5.jpg')]).then(async ([hot,cold])=>{if(this.disposed)return;if(!hot||!cold)[hot,cold]=await Promise.all([loadImage('./solar-assets/sun-hot-v4.jpg'),loadImage('./solar-assets/sun-cold-v4.jpg')]);if(!this.disposed&&hot&&cold){this._setLayers(hot,cold);this.assetsLoaded=true;}});
 }
 _precalculate(){
  // Exact nearest-field texel ownership independent of nonintegral resolution
  // (384×192 grid on e.g. 2048×1024 texture). Each texel belongs to ONE cell.
  this.xStart=new Int32Array(GRID_W).fill(this.width);this.xEnd=new Int32Array(GRID_W);
  this.yStart=new Int32Array(GRID_H).fill(this.height);this.yEnd=new Int32Array(GRID_H);
  for(let x=0;x<this.width;x++){const i=Math.min(GRID_W-1,Math.floor((x+.5)/this.width*GRID_W));this.xStart[i]=Math.min(this.xStart[i],x);this.xEnd[i]=x+1;}
  for(let y=0;y<this.height;y++){const j=Math.min(GRID_H-1,Math.floor((1-(y+.5)/this.height)*GRID_H));this.yStart[j]=Math.min(this.yStart[j],y);this.yEnd[j]=Math.max(this.yEnd[j],y+1);}
 }
 _setLayers(hot,cold){
  this.layerCanvas.width=this.width;this.layerCanvas.height=this.height;this.layerCtx.drawImage(hot,0,0,this.width,this.height);this.hot=this.layerCtx.getImageData(0,0,this.width,this.height).data;
  this.layerCtx.drawImage(cold,0,0,this.width,this.height);this.cold=this.layerCtx.getImageData(0,0,this.width,this.height).data;
  this.layerCanvas.width=this.layerCanvas.height=1;this.field.fill(-1);this.update(this.state,true);
 }
 _markContact(k,source=this.state?.cold){
  if(k<0||k>=GRID_W*GRID_H)return;this.dirty[k]=1;
  const i=k%GRID_W,j=Math.floor(k/GRID_W),a=j*GRID_W;
  // Only ALREADY contacted neighbors are refreshed when their exposed edge
  // becomes joined. Untouched neighbors are never recolored as a side effect.
  for(const n of [a+(i+GRID_W-1)%GRID_W,a+(i+1)%GRID_W,j? k-GRID_W:-1,j+1<GRID_H?k+GRID_W:-1]){
   if(n>=0&&(source?.[n]||0)>0)this.dirty[n]=1;
  }
 }
 recordContact(u,v,amount){const k=this.contactVisual.record(u,v,amount);this._markContact(k);return k;}
 update(state,force=false){
  if(this.disposed)return false;this.state=state??this.state;const source=this.state?.cold,w=this.width,h=this.height,d=this.buffer.data,A=this.hot,B=this.cold,F=this.field;
  let changed=0,total=0,xMin=w,yMin=h,xMax=0,yMax=0;
  for(let k=0;k<F.length;k++){const val=clamp(Number(source?.[k])||0,0,1);total+=val;if(force||Math.abs(F[k]-val)>=1e-7){F[k]=val;if(force)this.dirty[k]=1;else this._markContact(k,source);}}
  this.globalCold=total/F.length;
  if(force&&total<=1e-9){this.dirty.fill(0);d.set(A);this.ctx.putImageData(this.buffer,0,0);this.texture.needsUpdate=true;this.revision++;return true;}
  const threshold=WALK_COLD_THRESHOLD;
  for(let j=0;j<GRID_H;j++)for(let i=0;i<GRID_W;i++){
   const k=j*GRID_W+i;if(!this.dirty[k])continue;this.dirty[k]=0;changed++;
   const val=F[k],xlo=this.xStart[i],xhi=this.xEnd[i],ylo=this.yStart[j],yhi=this.yEnd[j];
   xMin=Math.min(xMin,xlo);xMax=Math.max(xMax,xhi);yMin=Math.min(yMin,ylo);yMax=Math.max(yMax,yhi);
   const joined=val>=threshold-1e-7&&F[j*GRID_W+(i+GRID_W-1)%GRID_W]>0&&F[j*GRID_W+(i+1)%GRID_W]>0&&(j===0||F[k-GRID_W]>0)&&(j===GRID_H-1||F[k+GRID_W]>0);
   for(let y=ylo;y<yhi;y++)for(let x=xlo;x<xhi;x++){
    const n=(y*w+x)*4;if(val<=0){d[n]=A[n];d[n+1]=A[n+1];d[n+2]=A[n+2];}
    else if(joined){d[n]=B[n];d[n+1]=B[n+1];d[n+2]=B[n+2];}
    else{const fx=(x+.5)/w*GRID_W-i,fy=(1-(y+.5)/h)*GRID_H-j,{mix:t,shade}=this.contactVisual.style(val,i,j,fx,fy,F);d[n]=mix(A[n],B[n],t)*shade;d[n+1]=mix(A[n+1],B[n+1],t)*shade;d[n+2]=mix(A[n+2],B[n+2],t)*shade;}d[n+3]=255;
   }
  }
  if(!changed)return false;if(xMax>xMin&&yMax>yMin)this.ctx.putImageData(this.buffer,0,0,xMin,yMin,xMax-xMin,yMax-yMin);this.texture.needsUpdate=true;this.revision++;return true;
 }
 sample(u,v){const k=cellIndex(u,v);return k<0?0:Math.max(0,this.field[k]||0);}
 dispose(){this.disposed=true;this.texture.dispose();}
}
function proceduralBump(renderer){
 const w=256,h=256,c=canvas2d(w,h),ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=noise(x/w*17,y/h*17,17,8),b=noise(x/w*43,y/h*43,43,62),cc=hash(x,y,4),d=clamp(105+a*60+b*50+cc*26,0,255),k=(y*w+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=d;im.data[k+3]=255;}ctx.putImageData(im,0,0);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(32,16);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
}
/** Add a physically scaled neutral detail map only to the STANDARD material.
 * It is intentionally independent of the dynamic heat/color field. The
 * opaque basic safety sphere is not modified at all. If Three changes chunk
 * names, leave the built-in material unmodified rather than blank terrain. */
export function installSolarMicroDetail(mat,texture){
 const uniform={value:texture,clock:{value:0},heatMap:{value:mat.map||texture}};
 mat.onBeforeCompile=shader=>{
  const v=shader.vertexShader,f=shader.fragmentShader;
  if(!v.includes('#include <common>')||!v.includes('#include <begin_vertex>')||!f.includes('#include <common>')||!f.includes('#include <map_fragment>')||!f.includes('#include <emissivemap_fragment>'))return;
  shader.uniforms.uSolarMicro=uniform;shader.uniforms.uSolarBreathTime=uniform.clock;shader.uniforms.uSolarHeatMap=uniform.heatMap;
  shader.vertexShader=v.replace('#include <common>',`#include <common>
varying vec3 vSolarLocal;
uniform sampler2D uSolarHeatMap;
uniform float uSolarBreathTime;`).replace('#include <begin_vertex>',`#include <begin_vertex>
vSolarLocal = position;
// This is a tiny outward-only visual relief wave on hot vertices. The
// underlying opaque sphere and contact geometry stay at their exact radius.
vec3 solarHeatRGB = texture2D(uSolarHeatMap,uv).rgb;
float solarVertexHot = smoothstep(.018,.18,solarHeatRGB.r-solarHeatRGB.b);
float solarReliefWave = .5+.5*sin(dot(position,vec3(.33,.27,-.25))-uSolarBreathTime*.84);
float solarReliefInhale = .5+.5*sin(uSolarBreathTime*.849);
transformed += normal * solarVertexHot * (.018+.084*solarReliefWave*(.52+.48*solarReliefInhale));`);
  shader.fragmentShader=f.replace('#include <common>',`#include <common>
varying vec3 vSolarLocal;
uniform sampler2D uSolarMicro;
uniform float uSolarBreathTime;
float solarMicroContrast(float hot){
 float fade=1.-smoothstep(15.,60.,length(vViewPosition));
 float clock=uSolarBreathTime;
 vec3 q=vSolarLocal;
 float wave=sin(dot(q,vec3(.23,.17,-.19))-clock*.83);
 float swell=1.+hot*(.10*sin(clock*.849)+.075*wave);
 if(fade<.003)return swell;
 vec3 n=abs(normalize(vSolarLocal));
 vec3 w=n*n;w*=w;w/=max(.0001,w.x+w.y+w.z);
 // Slow convection eddies change only hot microtexture detail, not heat UV.
 vec3 p=vSolarLocal*.12;
 vec3 flow=vec3(sin(q.y*.52+q.z*.23-clock*.65),sin(q.z*.47-q.x*.27+clock*.54),cos(q.x*.31+q.y*.55-clock*.60));
 p+=flow*(hot*.095);
 float a=texture2D(uSolarMicro,p.yz+vec2(.13,.37)).r;
 float b=texture2D(uSolarMicro,vec2(p.x,-p.z)+vec2(.59,.17)).r;
 float c=texture2D(uSolarMicro,p.xy+vec2(.27,.71)).r;
 float detail=dot(vec3(a,b,c),w);
 // Another nonaligned low-strength scale breaks repetition without changing hue.
 vec2 diagonal=vec2(dot(p,vec3(.61,.51,.34)),dot(p,vec3(-.48,.73,.33)));
 detail=mix(detail,texture2D(uSolarMicro,diagonal*.73+vec2(.21,.63)).r,.25);
 return mix(1.,.56+detail*.89,fade)*swell;
}
float solarMicroContrast(){return solarMicroContrast(1.);}`).replace('#include <map_fragment>','#include <map_fragment>\nfloat solarHotMask=smoothstep(.018,.18,diffuseColor.r-diffuseColor.b);\nfloat solarNeutralDetail = solarMicroContrast(solarHotMask);\ndiffuseColor.rgb *= solarNeutralDetail;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= solarNeutralDetail;');
 };
 mat.customProgramCacheKey=()=> 'starfrost-solar-breath-v5-3';
 mat.needsUpdate=true;return uniform;
}
function material(color,metal=.0,rough=.7,emissive=0x000000,emissiveIntensity=0){return new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough,emissive,emissiveIntensity})}
export class SolarGlobe {
 constructor(canvas,{quality='auto',onImpact}={}){
  if(!canvas)throw Error('SolarGlobe: canvas required');this.canvas=canvas;this.onImpact=typeof onImpact==='function'?onImpact:()=>{};this.quality=quality;this.time=0;this.language='en';this.state=null;
  this.lowDevice=typeof navigator!=='undefined'&&(/Android|iPhone|iPad/i.test(navigator.userAgent)||(navigator.hardwareConcurrency||8)<=4);
  this.renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x040611);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.04;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x040611);
  this.camera=new THREE.PerspectiveCamera(67,1,.035,2500);this.scene.add(this.camera);this.camera.rotation.order='YXZ';
  this.hemi=new THREE.HemisphereLight(0xffead2,0x80543c,1.55);this.scene.add(this.hemi);
  this.sun=new THREE.DirectionalLight(0xffca83,2.2);this.sun.position.set(-60,180,-120);this.scene.add(this.sun);
  this.fill=new THREE.DirectionalLight(0x95c9ff,.64);this.fill.position.set(50,145,80);this.scene.add(this.fill);
  this.planetRoot=new THREE.Group();this.planetRoot.name='Complete continuous spherical solar world';this.scene.add(this.planetRoot);
  this.paint=new PlanetTexture(this.renderer,this._textureResolution(quality));
  this.bump=proceduralBump(this.renderer);
  this.surfaceMaterial=new THREE.MeshStandardMaterial({color:0x969696,map:this.paint.texture,emissive:0xffffff,emissiveMap:this.paint.texture,emissiveIntensity:.72,metalness:.024,roughness:.82,bumpMap:this.bump,bumpScale:.085,side:THREE.DoubleSide});
  this.microUniform=installSolarMicroDetail(this.surfaceMaterial,this.bump);
  this.surface=new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS,this.lowDevice?160:224,this.lowDevice?80:112),this.surfaceMaterial);
  this.surface.name='OPAQUE solar terrain — complete sphere';this.surface.frustumCulled=false;
  // Exact same radius and geometry, depth-first unlit safety surface. Even if a
  // platform fails StandardMaterial lighting/normal compilation, it can NEVER
  // leave the sky as the only ground. The opaque standard pass draws over it.
  this.baseSurface=new THREE.Mesh(this.surface.geometry,new THREE.MeshBasicMaterial({color:0xffffff,map:this.paint.texture,side:THREE.DoubleSide,toneMapped:false}));
  this.baseSurface.name='Opaque geometry safety pass';this.baseSurface.frustumCulled=false;this.baseSurface.renderOrder=-20;this.planetRoot.add(this.baseSurface);
  this.surface.renderOrder=-19;this.planetRoot.add(this.surface);this.surface.geometry.computeBoundingSphere();
  loadImage('./solar-assets/sun-detail-v5.png').then(img=>{if(!img||this.disposed)return;const detail=new THREE.Texture(img);detail.wrapS=detail.wrapT=THREE.RepeatWrapping;detail.repeat.set(72,36);detail.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());detail.minFilter=THREE.LinearMipmapLinearFilter;detail.magFilter=THREE.LinearFilter;detail.needsUpdate=true;const old=this.bump;this.bump=detail;this.microUniform.value=detail;this.surfaceMaterial.bumpMap=detail;this.surfaceMaterial.bumpScale=.075;old.dispose();});
  this._buildCorona();this._buildSurfacePlasma();this._buildStarfield();this._buildStation();this._buildDrones();
  this.rig=createToolRig(THREE,this.camera,this.scene);
  this.effects=createDropletEffects(THREE,this.planetRoot);
  this.up=uvToNormal(START_U,START_V);this.forward=geographicFrame(START_U,START_V).north;this.pitch=DEFAULT_PITCH;this.jump=0;this.groundOffset=PLATFORM_HEIGHT;this.blocked=false;this.blockedReason='';this.vy=0;this.prevJump=false;this.speed=0;this.step=0;this.activeUntil=0;this.lastUse=0;this.lastPaint=0;this.lastCrystal=0;this.resizeClock=0;this.ema=.018;this.launchEpoch=0;
  this.resize(true);this._syncCamera();this.rig.update(.001,{tool:'bucket'});this._updatePlasma(.001);this.renderer.render(this.scene,this.camera);
 }
 setLanguage(language){this.language=language}
 setSoundEnabled(b){this.rig?.setSoundEnabled?.(b)}
 enableAudio(){this.rig?.enableAudio?.()}
 _textureResolution(q){return this.lowDevice||q==='low'?1024:(q==='high'?4096:2048)}
 setQuality(quality){this.quality=quality||'auto';const resolution=this._textureResolution(this.quality);if(this.paint&&this.paint.width!==resolution){const old=this.paint;this.paint=new PlanetTexture(this.renderer,resolution);this.paint.contactVisual=old.contactVisual;this.paint.update(this.state,true);this.surfaceMaterial.map=this.paint.texture;this.microUniform.heatMap.value=this.paint.texture;this.surfaceMaterial.emissiveMap=this.paint.texture;this.baseSurface.material.map=this.paint.texture;old.dispose();}this.resize(true)}
 setState(state){if(state){if(this.state&&this.state.epoch!==state.epoch){this.paint.contactVisual.clear();this.paint.update(state,true);}this.state=state;}}
 resize(force=false){const w=Math.max(1,this.canvas.clientWidth||this.canvas.parentElement?.clientWidth||window.innerWidth),h=Math.max(1,this.canvas.clientHeight||this.canvas.parentElement?.clientHeight||window.innerHeight),ratio=Math.min(window.devicePixelRatio||1,this.quality==='low'?.8:this.quality==='high'?1.65:(this.lowDevice||this.ema>.038?1:1.35));if(!force&&w===this.width&&h===this.height&&ratio===this.ratio)return;this.width=w;this.height=h;this.ratio=ratio;this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.fov=w/h<.9?72:67;this.camera.updateProjectionMatrix();this.effects?.setPixelScale?.(this.canvas.height/(2*Math.tan(this.camera.fov*PI/360)));}
 _mesh(geo,mat,parent,pos,scale){const m=new THREE.Mesh(geo,mat);if(pos)m.position.copy(pos);if(scale)m.scale.copy(scale);parent.add(m);return m;}
 _plasmaDotTexture(){
  const c=canvas2d(64,64),ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,31);
  g.addColorStop(0,'rgba(255,244,221,1)');g.addColorStop(.18,'rgba(255,210,130,.95)');g.addColorStop(.50,'rgba(255,116,45,.35)');g.addColorStop(1,'rgba(255,62,16,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
 }
 _buildCorona(){
  this.archMaterials=[];this.coronaCurves=[];this.coronaPackets=[];const random=rng(8499),corona=new THREE.Group();corona.name='Solar chromosphere / braided magnetic prominences';this.planetRoot.add(corona);
  // Instead of uniform semicircles, each active region contains several
  // tilted, asymmetric overlapping magnetic loops and wispy plasma threads.
  const centers=[[.485,.582],[.61,.575],[.405,.535],[.72,.64],[.14,.61],[.24,.34],[.035,.49],[.86,.23],[.98,.77],[.31,.84],[.62,.17],[.42,.31],[.77,.80],[.14,.22],[.30,.56],[.73,.43]];
  const points=[],colors=[],flame=[new THREE.Color(0xff6a24),new THREE.Color(0xffa45b),new THREE.Color(0xffc283),new THREE.Color(0xffe5c0)];
  for(let i=0;i<centers.length;i++){
   const [u,v]=centers[i],f=geographicFrame(u,v),a=f.up;
   const clusterAngle=i===0?.13:random()*TAU,branches=i===0?5:2;
   for(let j=0;j<branches;j++){
    const rotation=clusterAngle+(j-(branches-1)*.5)*.32+(random()-.5)*.21,tangent=f.east.clone().multiplyScalar(Math.cos(rotation)).addScaledVector(f.north,Math.sin(rotation)).normalize(),side=tangent.clone().cross(a).normalize();
    const width=i===0?.17+j*.036:.13+random()*.19,height=i===0?23+j*8+random()*7:12+random()*36,lean=(random()-.5)*.18,warp=(random()-.5)*.15,asym=(random()-.5)*.48,phase=random()*TAU;
    const curvePoints=(offset,seed,scale,scaleH)=>{
     const p=[];for(let k=0;k<=72;k++){const t=k/72,arc=Math.pow(Math.max(0,Math.sin(t*PI)),.68+scale*.22),theta=(t-.5)*width*2*scale+lean*arc+Math.sin(t*TAU*1.5+phase)*warp*arc*.37,
       braid=(offset+Math.sin(t*TAU*1.3+seed)*(.018+.026*arc)+Math.sin(t*TAU*3.1+seed)*.010)*arc,
       h=height*scaleH*arc*(1+asym*(t-.5)+Math.sin(t*PI*2.7+phase)*.084)+Math.sin(t*TAU*2+seed)*1.2*arc;
      const n=a.clone().multiplyScalar(Math.cos(theta)).addScaledVector(tangent,Math.sin(theta)).addScaledVector(side,braid).normalize();p.push(n.multiplyScalar(PLANET_RADIUS+.055+h));}
     return p;
    };
    const main=curvePoints(0,.2,1,1),footA=normalToUV(main[0]),footB=normalToUV(main[main.length-1]),idx=this.coronaCurves.length;
    const curve={points:main,footA,footB,heat:1,phase:random()*TAU};this.coronaCurves.push(curve);
    const strandCount=i===0?29:(this.lowDevice?9:14);
    for(let strand=0;strand<strandCount;strand++){
     const offset=(random()-.5)*.13,seed=random()*TAU,scale=.81+random()*.38,sc=.77+random()*.45,ps=curvePoints(offset,seed,scale,sc),col=flame[strand%flame.length].clone(),gain=.43+random()*.48;col.multiplyScalar(gain);
     for(let k=1;k<ps.length;k++){const b=.52+.48*Math.sin(k/ps.length*PI),c1=.73+.27*Math.sin(k*.11+seed);points.push(...ps[k-1].toArray(),...ps[k].toArray());colors.push(col.r*b*c1,col.g*b*c1,col.b*b*c1,col.r*b*c1,col.g*b*c1,col.b*b*c1);}
    }
    // Two soft emissive volumes around the dense actual threads, not solid
    // decorative pipes. Uneven paths/widths follow the same field line.
    if(i===0||j===0){
     const c=new THREE.CatmullRomCurve3(main);
     for(const [rad,alpha,color] of [[i===0?.54:.33,.060,0xffa45a],[i===0?1.9:1.15,.025,0xff5730]]){
      const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false});
      this._mesh(new THREE.TubeGeometry(c,64,rad,7,false),m,corona);this.archMaterials.push({mat:m,opacity:alpha,curve:idx});
     }
    }
    const packetCount=i===0?22:(this.lowDevice?6:11);for(let p=0;p<packetCount;p++)this.coronaPackets.push({curve:idx,phase:random(),speed:.12+random()*.22,brightness:.55+random()*.45});
   }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const m=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.56,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const lines=new THREE.LineSegments(geo,m);corona.add(lines);this.coronaLineMaterial=m;
  // Warm diffuse layers hug the actual sphere limb; no fullscreen overlay.
  for(const [dr,alpha,col] of [[.28,.12,0xff682b],[.72,.055,0xff8f41],[1.5,.028,0xff6627],[3.3,.009,0xff5e1e]]){
   const mat=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide,transparent:true,opacity:alpha,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
   const shell=this._mesh(new THREE.SphereGeometry(PLANET_RADIUS+dr,96,48),mat,this.planetRoot);shell.renderOrder=3;this.archMaterials.push({mat,opacity:alpha,curve:null,shell,dr});
  }
  const packetPos=new Float32Array(this.coronaPackets.length*3),packetCol=new Float32Array(this.coronaPackets.length*3),packetGeo=new THREE.BufferGeometry();
  packetGeo.setAttribute('position',new THREE.BufferAttribute(packetPos,3).setUsage(THREE.DynamicDrawUsage));packetGeo.setAttribute('color',new THREE.BufferAttribute(packetCol,3).setUsage(THREE.DynamicDrawUsage));
  this.plasmaDotTexture=this._plasmaDotTexture();const pm=new THREE.PointsMaterial({map:this.plasmaDotTexture,size:.29,vertexColors:true,transparent:true,opacity:.85,sizeAttenuation:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  this.coronaFlow=new THREE.Points(packetGeo,pm);this.coronaFlow.frustumCulled=false;corona.add(this.coronaFlow);
 }
 _buildSurfacePlasma(){
  const random=rng(73013),n=this.lowDevice?3300:6200;this.plasmaRoots=[];
  // Real magnetically bent spicules and photospheric flow threads travel
  // along world-space surface paths. They are anchored to the entire globe.
  for(let i=0;i<n;i++){
   const yy=1-2*(i+.5)/n,a=i*2.399963229728653,rr=Math.sqrt(Math.max(0,1-yy*yy)),up=V(Math.cos(a)*rr,yy,Math.sin(a)*rr),uv=normalToUV(up);if(isPlatform(uv.u,uv.v))continue;
   const f=geographicFrame(uv.u,uv.v),angle=random()*TAU,t=f.east.clone().multiplyScalar(Math.cos(angle)).addScaledVector(f.north,Math.sin(angle)).normalize(),side=t.clone().cross(up).normalize();
   const jet=random()<.30,len=jet?.48+Math.pow(random(),2.2)*3.1:.55+random()*2.8;
   this.plasmaRoots.push({up,t,side,uv,jet,len,phase:random(),seed:random()*TAU,speed:.18+random()*.26,warm:.45+random()*.55});
  }
  const count=(this.lowDevice?380:900)*10,geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));geo.setDrawRange(0,0);
  const m=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.76,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  this.photosphericFlow=new THREE.LineSegments(geo,m);this.photosphericFlow.frustumCulled=false;this.planetRoot.add(this.photosphericFlow);this.plasmaClock=-1;this.archClock=-1;
 }
 _updatePlasma(dt){
  const now=this.time,cold=this.paint.globalCold||0,inhale=.5+.5*Math.sin(now*.849),pa=this.coronaFlow.geometry.attributes.position,co=this.coronaFlow.geometry.attributes.color,pts=pa.array,cols=co.array;
  if(now-this.archClock>.34){
   this.archClock=now;
   for(const c of this.coronaCurves){
    // Actual temperatures at field-line roots affect local brightness only.
    // Nothing paints or chills an untouched area of planetary terrain.
    const a=this.paint.sample(c.footA.u,c.footA.v),b=this.paint.sample(c.footB.u,c.footB.v);c.heat=clamp(1-(a+b)*.5,0,1);
   }
   this.archMaterials.forEach((x,i)=>{const heat=x.curve==null?1-cold:this.coronaCurves[x.curve]?.heat??1;x.mat.opacity=x.opacity*heat*(.86+.14*Math.sin(now*.82+i*.59));});
   this.coronaLineMaterial.opacity=.56*(1-ease(.94,1,cold));
  }
  for(const x of this.archMaterials){if(x.shell){x.shell.scale.setScalar(1+(x.dr/(PLANET_RADIUS+x.dr))*.32*(2*inhale-1)*(1-cold));}}
  // Plasma packets physically move along the magnetic field with a soft glow,
  // while the line filaments remain vector geometry, not painted sky graphics.
  for(let i=0;i<this.coronaPackets.length;i++){
   const p=this.coronaPackets[i],c=this.coronaCurves[p.curve],t=wrap(p.phase+now*p.speed),fp=t*(c.points.length-1),j=Math.min(c.points.length-2,fp|0),a=c.points[j],b=c.points[j+1],k=i*3,g=Math.sin(t*PI)*.6+.4,bright=c.heat*p.brightness*g;
   pts[k]=mix(a.x,b.x,fp-j);pts[k+1]=mix(a.y,b.y,fp-j);pts[k+2]=mix(a.z,b.z,fp-j);cols[k]=bright;cols[k+1]=bright*.67;cols[k+2]=bright*.32;
  }pa.needsUpdate=co.needsUpdate=true;
  const interval=this.lowDevice||this.ema>.045?.14:.075;if(now-this.plasmaClock<interval)return;this.plasmaClock=now;
  const g=this.photosphericFlow.geometry,P=g.attributes.position.array,C=g.attributes.color.array,cap=P.length/3;let n=0;
  function append(a,b,color0,color1){if(n+2>cap)return;const j=n*3;P[j]=a.x;P[j+1]=a.y;P[j+2]=a.z;P[j+3]=b.x;P[j+4]=b.y;P[j+5]=b.z;C[j]=color0;C[j+1]=color0*.53;C[j+2]=color0*.16;C[j+3]=color1;C[j+4]=color1*.48;C[j+5]=color1*.12;n+=2;}
  const point=V(),prev=V();
  for(const p of this.plasmaRoots){
   if(n+10>cap)break;if(p.up.dot(this.up)<.921)continue;const heat=1-clamp(this.paint.sample(p.uv.u,p.uv.v)/WALK_COLD_THRESHOLD,0,1);if(heat<.025)continue;
   const phase=wrap(now*p.speed+p.phase),pulse=.45+.55*Math.sin(phase*PI),gain=p.warm*heat*pulse;
   let prevHeat=heat;
   for(let j=0;j<=5;j++){
    const t=j/5;
    if(p.jet){
     // Chromospheric needles rise and arc along magnetic field rather than
     // forming identical flames; tips fade into a tenuous corona.
     const height=p.len*t*(.62+.38*pulse)*(.90+.20*inhale),bend=.017*Math.pow(t,1.8)*(p.len/3.1),theta=p.len*.08/PLANET_RADIUS*t;
     point.copy(p.up).multiplyScalar(Math.cos(theta)).addScaledVector(p.t,bend).addScaledVector(p.side,Math.sin(t*PI+p.seed+now*.7)*.0035*t).normalize().multiplyScalar(PLANET_RADIUS+.065+height);
    }else{
     const a=(phase*.72-.36+(t-.5)*.30)*p.len/PLANET_RADIUS,side=Math.sin(t*PI+p.seed+now*.9)*.0019;
     point.copy(p.up).multiplyScalar(Math.cos(a)).addScaledVector(p.t,Math.sin(a)).addScaledVector(p.side,side).normalize().multiplyScalar(PLANET_RADIUS+.036+.045*Math.sin(t*PI));
    }
    let localHeat=heat;if(!p.jet){const rr=point.length(),u=wrap(Math.atan2(point.z,-point.x)/TAU),v=Math.asin(clamp(point.y/rr,-1,1))/PI+.5;localHeat=1-clamp(this.paint.sample(u,v)/WALK_COLD_THRESHOLD,0,1);}
    if(j>0&&localHeat>.02&&prevHeat>.02){const fade=p.jet?Math.pow(1-t,.76):Math.sin(t*PI)*.7+.3;append(prev,point,gain*prevHeat*(p.jet?Math.pow(1-(j-1)/5,.76):.85),gain*localHeat*fade);}
    prev.copy(point);prevHeat=localHeat;
   }
  }
  g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;g.setDrawRange(0,n);
 }
 _buildStarfield(){
  const r=rng(5108),pts=[],cs=[];for(let i=0;i<2600;i++){const y=r()*2-1,a=r()*TAU,b=Math.sqrt(1-y*y),rad=830+r()*240;pts.push(Math.cos(a)*b*rad,y*rad,Math.sin(a)*b*rad);const k=.55+Math.pow(r(),2)*.45;cs.push(k*(.86+r()*.14),k*(.91+r()*.09),k);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));
  const m=new THREE.PointsMaterial({size:1.55,vertexColors:true,sizeAttenuation:true,transparent:true,opacity:.87,depthWrite:false,toneMapped:false});
  const stars=new THREE.Points(g,m);stars.frustumCulled=false;this.planetRoot.add(stars);
  // Tiny distant planets and natural star glow as real 3D spheres.
  const pmat=new THREE.MeshBasicMaterial({color:0x789bb1});
  this._mesh(new THREE.SphereGeometry(5.5,24,16),pmat,this.planetRoot,V(-340,340,-690));
 }
 _deckTexture(){
  const size=1024,c=canvas2d(size,size),ctx=c.getContext('2d'),rand=rng(7415),cx=size/2,cy=size/2;
  ctx.fillStyle='#344c58';ctx.fillRect(0,0,size,size);
  // Brushed alloy / panel manufacturing lines painted into a real surface map.
  for(let i=0;i<15000;i++){let x=rand()*size,y=rand()*size,alpha=.015+rand()*.07;ctx.fillStyle=rand()>.44?'rgba(180,215,220,'+alpha+')':'rgba(7,11,16,'+alpha+')';ctx.fillRect(x,y,2+rand()*19,.5+rand()*1.8);}
  const seam=(x1,y1,x2,y2)=>{ctx.strokeStyle='#15282e';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.strokeStyle='rgba(153,190,196,.33)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x1+2,y1+2);ctx.lineTo(x2+2,y2+2);ctx.stroke();};
  for(let x=0;x<=size;x+=128)seam(x,0,x,size);for(let y=0;y<=size;y+=128)seam(0,y,size,y);
  for(let x=12;x<size;x+=128)for(let y=12;y<size;y+=128){for(let j=0;j<4;j++){const xx=x+(j%2)*106,yy=y+Math.floor(j/2)*106;ctx.fillStyle='#172b31';ctx.beginPath();ctx.arc(xx,yy,4,0,TAU);ctx.fill();ctx.fillStyle='#a2c3c7';ctx.beginPath();ctx.arc(xx-.7,yy-.9,2,0,TAU);ctx.fill();}}
  // Hazard chevrons in a full edge ring, exact top deck texture coordinates.
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,487,0,TAU);ctx.arc(cx,cy,448,TAU,0,true);ctx.clip();ctx.fillStyle='#1d292f';ctx.fillRect(0,0,size,size);
  ctx.translate(cx,cy);for(let i=-size;i<size;i+=34){ctx.save();ctx.translate(i,0);ctx.rotate(-.62);ctx.fillStyle='#e2a735';ctx.fillRect(-13,-size,18,size*2);ctx.restore();}ctx.restore();
  ctx.strokeStyle='#15282e';ctx.lineWidth=5;ctx.beginPath();ctx.arc(cx,cy,450,0,TAU);ctx.stroke();
  ctx.strokeStyle='#8ccdd0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,441,0,TAU);ctx.stroke();
  ctx.strokeStyle='#8ccdd0';ctx.lineWidth=2;ctx.setLineDash([17,12]);ctx.beginPath();ctx.arc(cx,cy,205,0,TAU);ctx.stroke();ctx.setLineDash([]);
  // Distinct walk corridor chevrons.
  for(let j=0;j<3;j++){let yy=160+j*75;ctx.fillStyle='rgba(154,217,220,.62)';ctx.beginPath();ctx.moveTo(cx-24,yy+16);ctx.lineTo(cx,yy);ctx.lineTo(cx+24,yy+16);ctx.lineTo(cx+24,yy+29);ctx.lineTo(cx,yy+13);ctx.lineTo(cx-24,yy+29);ctx.closePath();ctx.fill();}
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());return texture;
 }
 _buildStation(){
  const f=geographicFrame(PLATFORM_U,PLATFORM_V),basis=new THREE.Matrix4().makeBasis(f.east,f.up,f.north.clone().negate()),station=new THREE.Group(),H=PLATFORM_HEIGHT,R=PLATFORM_RADIUS;
  station.position.copy(f.up).multiplyScalar(PLANET_RADIUS);station.quaternion.setFromRotationMatrix(basis);station.name='HELIO / Industrial Cryogenic Launch Platform';this.planetRoot.add(station);this.platformGroup=station;
  const steel=material(0x3b4e55,.77,.49),dark=material(0x111e28,.45,.65),deckSide=material(0x2a3a42,.63,.66),panel=material(0x6a8790,.54,.57),orange=material(0xc98b31,.48,.58),cyan=material(0x58dbe6,.28,.36,0x2be8ff,1.25),white=material(0xb6c6c9,.5,.45);
  this.deckTexture=this._deckTexture();const deckTop=new THREE.MeshStandardMaterial({map:this.deckTexture,color:0xffffff,metalness:.43,roughness:.63,side:THREE.DoubleSide});
  const box=(w,h,d,mat,x,y,z)=>this._mesh(new THREE.BoxGeometry(w,h,d),mat,station,V(x,y,z));const cyl=(r,h,mat,x,y,z,n=28)=>this._mesh(new THREE.CylinderGeometry(r,r,h,n),mat,station,V(x,y,z));
  const bar=(a,b,r,mat)=>{const p=V(...a),q=V(...b),d=q.clone().sub(p),m=this._mesh(new THREE.CylinderGeometry(r,r,d.length(),10),mat,station,p.add(q).multiplyScalar(.5));m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m;};
  // Top surface at exact shared collision plane, with a sturdy layered truss.
  cyl(R,.28,[deckSide,deckTop,steel],0,H-.14,0,64);
  cyl(R*.994,.085,orange,0,H-.295,0,64);
  cyl(R*.96,.25,dark,0,H-.42,0,56);
  const edge=this._mesh(new THREE.TorusGeometry(R-.09,.040,8,96),white,station,V(0,H+.018,0));edge.rotation.x=PI/2;
  for(let i=0;i<12;i++){const a=i*TAU/12,r=5.55,x=Math.cos(a)*r,z=Math.sin(a)*r;const footY=-(r*r)/(2*PLANET_RADIUS),foot=cyl(.42,.14,steel,x,footY+.05,z,12);cyl(.19,H+.22,panel,x,(H+footY)*.42,z,12);bar([x,H-.26,z],[Math.cos(a+.13)*R*.93,H-.34,Math.sin(a+.13)*R*.93],.09,steel);}
  // Low, short safety rail segments; multiple cardinal exit gaps leave movement
  // toward any cooled route unblocked. Rails have dim hazard caps and raised feet.
  for(let side=0;side<4;side++){const a0=side*PI/2+PI/4-.21,a1=a0+.42;let last=null;for(let j=0;j<=3;j++){const a=mix(a0,a1,j/3),x=Math.cos(a)*(R-.38),z=Math.sin(a)*(R-.38);cyl(.083,.63,steel,x,H+.315,z,10);cyl(.115,.065,orange,x,H+.65,z,10);if(last){bar([last.x,H+.59,last.z],[x,H+.59,z],.035,steel);bar([last.x,H+.30,last.z],[x,H+.30,z],.028,steel);}last={x,z};}}
  // Actual safety indicators correspond to whether a full player footprint
  // can cross the platform rim onto the cooled field.
  this.deckLights=new THREE.InstancedMesh(new THREE.BoxGeometry(.50,.035,.10),new THREE.MeshBasicMaterial({color:0xffffff}),24);
  const dummy=new THREE.Object3D();this.deckIndicatorUV=[];
  for(let i=0;i<24;i++){const a=i*TAU/24,angle=a,rr=R-.34,x=Math.cos(a)*rr,z=Math.sin(a)*rr;dummy.position.set(x,H+.038,z);dummy.rotation.set(0,PI/2-a,0);dummy.updateMatrix();this.deckLights.setMatrixAt(i,dummy.matrix);this.deckLights.setColorAt(i,new THREE.Color(0xffb443));const n=f.up.clone().multiplyScalar(PLANET_RADIUS+H).addScaledVector(f.east,Math.cos(angle)*(R+.65)).addScaledVector(f.north,-Math.sin(angle)*(R+.65)).normalize();this.deckIndicatorUV.push(normalToUV(n));}
  this.deckLights.instanceColor.needsUpdate=true;station.add(this.deckLights);
  // Industrial support/depot deliberately off to the left, never blocks initial
  // bucket throw down the open north corridor.
  const sx=-3.82,sz=-2.65;box(2.70,.25,2.24,steel,sx,H+.125,sz);
  for(const dx of [-.61,.61]){cyl(.49,2.33,panel,sx+dx,H+1.41,sz);for(const y of [.39,1.37,2.44])cyl(.54,.10,steel,sx+dx,H+y,sz,18);box(.116,1.48,.068,cyan,sx+dx,H+1.48,sz+.48);cyl(.31,.20,orange,sx+dx,H+2.68,sz,18);}
  box(1.80,.85,.40,dark,sx,H+.91,sz+.96);box(1.35,.48,.066,cyan,sx,H+1.04,sz+1.19);
  box(2.01,.16,1.22,orange,sx,H+2.89,sz);bar([sx-.61,H+2.75,sz],[sx-.61,H+3.15,sz],.095,steel);bar([sx-.61,H+3.15,sz],[sx+.61,H+3.15,sz],.095,steel);bar([sx+.61,H+3.15,sz],[sx+.61,H+2.75,sz],.095,steel);
  cyl(.10,1.32,steel,sx+.94,H+3.48,sz-.48,8);this.beacon=this._mesh(new THREE.SphereGeometry(.18,14,9),cyan,station,V(sx+.94,H+4.25,sz-.48));
  // Cargo cells with molded corner detail; rear and right sides are open.
  for(let i=0;i<3;i++){const x=3.55+i*.72,z=2.15+(i%2)*.42;box(.66,.71,.66,i%2?white:orange,x,H+.36,z);box(.10,.05,.70,dark,x,H+.73,z);for(const dx of [-.28,.28])for(const dz of [-.28,.28])box(.09,.74,.09,steel,x+dx,H+.38,z+dz);}
  // Inlaid world-space station branding – no fullscreen image.
  const cv=canvas2d(512,128),ctx=cv.getContext('2d');ctx.fillStyle='#172c35';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#76bfc7';ctx.lineWidth=3;ctx.strokeRect(5,5,502,118);ctx.fillStyle='#75c5ce';ctx.font='bold 23px monospace';ctx.fillText('HELIO  /  FIELD OPERATIONS',18,31);ctx.fillStyle='#e7e2d3';ctx.font='bold 54px monospace';ctx.fillText('CRYO PAD 01',18,96);
  this.deckLabelTexture=new THREE.CanvasTexture(cv);this.deckLabelTexture.colorSpace=THREE.SRGBColorSpace;
  const mark=this._mesh(new THREE.PlaneGeometry(2.8,.70),new THREE.MeshBasicMaterial({map:this.deckLabelTexture,transparent:false,side:THREE.DoubleSide,toneMapped:false}),station,V(0,H+.012,-2.65));mark.rotation.x=-PI/2;
 }
 _updateDeckLights(){if(!this.deckLights||!this.state)return;const a=new THREE.Color(0xffb443),b=new THREE.Color(0x4df9e7);for(let i=0;i<this.deckIndicatorUV.length;i++){const p=this.deckIndicatorUV[i];this.deckLights.setColorAt(i,canStand(this.state,p.u,p.v)?b:a);}this.deckLights.instanceColor.needsUpdate=true;}
 _buildDrones(){
  this.drones=[];const metal=material(0x3a515e,.65,.42),shell=material(0x9aa9ad,.42,.6),light=material(0x39dfef,.3,.3,0x1dddeb,1.65),blade=material(0x202631,.58,.4);
  for(let i=0;i<3;i++){const group=new THREE.Group();this.planetRoot.add(group);group.visible=false;this._mesh(new THREE.BoxGeometry(.83,.34,.64),shell,group,V(0,0,0));this._mesh(new THREE.BoxGeometry(.5,.13,.40),light,group,V(0,-.18,0));
   const rotors=[];for(let j=0;j<4;j++){const a=j*TAU/4+PI/4,x=Math.cos(a)*.65,z=Math.sin(a)*.65;const arm=this._mesh(new THREE.BoxGeometry(.85,.09,.12),metal,group,V(x*.50,.01,z*.50));arm.rotation.y=-a;this._mesh(new THREE.CylinderGeometry(.12,.13,.22,10),metal,group,V(x,0,z));const rotor=new THREE.Group();rotor.position.set(x,.19,z);group.add(rotor);this._mesh(new THREE.BoxGeometry(.74,.028,.10),blade,rotor,V(0,0,0));rotors.push(rotor);}
   this.drones.push({group,rotors});
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(768*3),3).setUsage(THREE.DynamicDrawUsage));geo.setDrawRange(0,0);
  this.droneDrops=new THREE.Points(geo,new THREE.PointsMaterial({color:0x7fdfff,size:.14,transparent:true,opacity:.78,sizeAttenuation:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.droneDrops.frustumCulled=false;this.planetRoot.add(this.droneDrops);
 }
 _updateDrones(dt){
  const count=clamp(this.state?.upgrades?.drone||0,0,3),flights=this.state?.droneFlights??[],elapsed=this.state?.elapsed||0,positions=this.droneDrops.geometry.attributes.position.array;let n=0;
  // Every visible drone droplet is from an actual delayed simulation contact.
  // There is no decorative beam that pretends to cool untouched ground.
  for(const f of flights){if(n>=positions.length/3)break;const a=f.origin,b=f.impact;if(!a||!b||![a.x,a.y,a.z,b.x,b.y,b.z].every(Number.isFinite))continue;const progress=clamp((elapsed-f.start)/Math.max(.001,f.duration||f.lands-f.start),0,1),t=progress*progress,k=n*3;positions[k]=mix(a.x,b.x,t);positions[k+1]=mix(a.y,b.y,t);positions[k+2]=mix(a.z,b.z,t);n++;}
  this.droneDrops.geometry.attributes.position.needsUpdate=true;this.droneDrops.geometry.setDrawRange(0,n);
  const target=this.state?.droneTarget;
  for(let i=0;i<this.drones.length;i++){
   const d=this.drones[i],flight=flights[i%Math.max(1,flights.length)],origin=flight?.origin;
   if(i>=count||(!origin&&(!target||!Number.isFinite(target.u)||!Number.isFinite(target.v)))){d.group.visible=false;continue;}
   d.group.visible=true;
   if(origin){d.group.position.set(origin.x,origin.y,origin.z);}else{const f=geographicFrame(target.u,target.v),phase=this.time*.47+i*TAU/3;d.group.position.copy(f.up.clone().addScaledVector(f.east,.019*Math.cos(phase)).addScaledVector(f.north,.019*Math.sin(phase)).normalize()).multiplyScalar(PLANET_RADIUS+3.3+i*.35);}
   const normal=d.group.position.clone().normalize();d.group.quaternion.setFromUnitVectors(V(0,1,0),normal);d.group.rotateY(this.time*.31+i);d.rotors.forEach((r,j)=>r.rotation.y+=dt*(j%2?-24:24));
  }
 }
 _syncCamera(dt=0){
  this.planetRoot.quaternion.copy(planetOrientation(this.up,this.forward));this.planetRoot.updateMatrixWorld(true);
  const bob=Math.sin(this.step)*Math.min(.066,this.speed*.008),uv=normalToUV(this.up),deck=groundHeight(uv.u,uv.v);
  this.groundOffset=dt>0?Math.max(deck,mix(this.groundOffset??deck,deck,1-Math.exp(-dt*16))):deck;
  this.camera.position.set(0,PLANET_RADIUS+EYE_HEIGHT+this.groundOffset+Math.max(0,this.jump)+bob,0);
  this.camera.rotation.set(this.pitch,0,0,'YXZ');this.camera.updateMatrixWorld(true);
 }
 _launchPose(){
  const tool=this.state?.equipped??'bucket',id=typeof tool==='object'?tool.id:tool,t=TOOLS.find(x=>x.id===id)??TOOLS[0];
  const q=this.planetRoot.quaternion.clone().invert(),dir=this.camera.getWorldDirection(V()).applyQuaternion(q).normalize();
  const muzzle=this.rig?.getMuzzleWorld?.(id);let origin;
  if(muzzle&&[muzzle.x,muzzle.y,muzzle.z].every(Number.isFinite))origin=V(muzzle.x,muzzle.y,muzzle.z).applyQuaternion(q);
  if(!origin||origin.length()<PLANET_RADIUS+.1)origin=this.camera.position.clone().add(V(.30,-.33,-.65).applyQuaternion(this.camera.quaternion)).applyQuaternion(q);
  return {origin:{x:origin.x,y:origin.y,z:origin.z},direction:{x:dir.x,y:dir.y,z:dir.z},radius:PLANET_RADIUS,toolId:id,maxRange:t?.range};
 }
 _trace(){return clipTraceAtPlatform(traceProjectile(this._launchPose()));}
 aim(){
  const trace=this._trace(),p=trace?.impact;
  return {hit:!!trace?.hit,u:p?.u??null,v:p?.v??null,x:p?.x??null,y:p?.y??null,z:p?.z??null,distance:trace?.distance??0,duration:trace?.duration??0,platformHit:!!trace?.platformHit,safe:!!(p&&surfaceSafe(this.state,p.u,p.v)),trace};
 }
 launchProjectile(shot){
  if(!shot?.ok||!shot.token)return false;
  const pose=this._launchPose(),plan=planDroplets({...pose,toolId:shot.tool,seed:shot.token,amount:shot.amount,clip:clipTraceAtPlatform});
  if(!plan?.traces?.length)return false;
  this.activeUntil=this.time+.18;this.lastUse=this.time;this.rig?.action?.({tool:shot.tool,animateOnly:true});
  for(const item of plan.traces){
   const trace=item.trace,payload={...shot,amount:item.share,dropletIndex:item.index,dropletCount:plan.count,epoch:this.launchEpoch};
   // The queue emits a genuine miss completion even for malformed/overflowed
   // paths. No invisible broad area or duplicate credit can occur.
   this.effects.launch(trace,payload);
  }
  return true;
 }
 triggerEffect(tool,target,outcome){/* physical contacts only, no decorative radial cooling */}
 getPlayer(){
  const {u,v}=normalToUV(this.up),f=geographicFrame(u,v),yaw=Math.atan2(this.forward.dot(f.east),this.forward.dot(f.north));
  const p=this.up.clone().multiplyScalar(PLANET_RADIUS);return {u,v,yaw,pitch:this.pitch,x:p.x,y:p.y,z:p.z,blocked:!!this.blocked,blockedReason:this.blockedReason||'',onPlatform:isPlatform(u,v),safe:canStand(this.state,u,v),groundHeight:groundHeight(u,v)};
 }
 restorePlayer(p={}){
  if(!Number.isFinite(p.u)||!Number.isFinite(p.v)||p.v<0||p.v>1)return false;
  const wasSafe=canStand(this.state,p.u,p.v);p=safeSpawn(this.state,p);if(!wasSafe)p.pitch=DEFAULT_PITCH;
  const f=geographicFrame(p.u,p.v),yaw=Number.isFinite(p.yaw)?p.yaw:0;this.up=f.up;this.forward=f.north.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(f.east,Math.sin(yaw)).normalize();
  this.pitch=Number.isFinite(p.pitch)?clamp(p.pitch,-1.33,1.28):DEFAULT_PITCH;this.blocked=false;this.blockedReason='';this.jump=this.vy=this.speed=0;this.launchEpoch++;this.effects?.dispose?.();this.effects=createDropletEffects(THREE,this.planetRoot);this._syncCamera();return true;
 }
 resetPlayer(){return this.restorePlayer({u:START_U,v:START_V,yaw:0,pitch:DEFAULT_PITCH})}
 update(dt,input={}){
  const raw=Number(dt)||0;dt=clamp(raw,0,.10);this.time+=dt;this.resizeClock+=dt;if(raw>.006&&raw<.2)this.ema=mix(this.ema,raw,.025);
  if(this.resizeClock>.7){this.resizeClock=0;this.resize();}
  const dx=clamp(Number(input.lookX)||0,-500,500),dy=clamp(Number(input.lookY)||0,-500,500);
  if(dx)this.forward.applyAxisAngle(this.up,-dx*.0026).normalize();
  this.pitch=clamp(this.pitch-dy*.0025,-1.33,1.28);
  let mx=clamp(Number(input.moveX)||0,-1,1),my=clamp(Number(input.moveY)||0,-1,1),mag=Math.hypot(mx,my);if(mag>1){mx/=mag;my/=mag;mag=1;}
  const speed=(input.sprint?SPRINT_SPEED:WALK_SPEED)*mag;this.speed=mix(this.speed,speed,1-Math.exp(-dt*12));
  this.blocked=false;this.blockedReason='';if(mag>.0001){const p=walkOnCryocrust(this.state,this.up,this.forward,mx,my,this.speed*dt);this.up=p.up;this.forward=p.forward;this.blocked=p.blocked;this.blockedReason=p.reason;this.step+=p.distance*1.42;if(p.blocked&&dt>0)this.speed=mix(this.speed,p.distance/dt,.72);}
  if(input.jump&&!this.prevJump&&this.jump<.015)this.vy=5.4;this.prevJump=!!input.jump;this.jump+=this.vy*dt;if(this.jump>0||this.vy>0)this.vy-=14.3*dt;if(this.jump<0){this.jump=0;this.vy=0;}
  this._syncCamera(dt);
  this._updateDrones(dt);
  for(const record of this.effects.update(dt)||[]){const payload=record.payload??{},p=record.impact;if(payload.epoch!==this.launchEpoch)continue;
   const before=p&&record.hit&&this.state?sampleCold(this.state,p.u,p.v):0;
   const result=this.onImpact({...payload,hit:!!record.hit,platformHit:!!record.platformHit,reason:record.reason??'',u:p?.u??null,v:p?.v??null,x:p?.x??null,y:p?.y??null,z:p?.z??null});
   const after=p&&record.hit&&this.state?sampleCold(this.state,p.u,p.v):before;
   if(p&&record.hit&&((result?.ok&&result.cooled>0)||after>before+1e-8))this.paint.recordContact(p.u,p.v,result?.cooled??payload.amount);
  }
  if(this.time-this.lastPaint>(this.lowDevice?.25:this.quality==='high'?.22:.14)){this.lastPaint=this.time;this.paint.update(this.state);}
  if(this.time-this.lastCrystal>.65){this.lastCrystal=this.time;this._updateDeckLights();}
  const cold=this.paint.globalCold||0;this._updatePlasma(dt);
  this.microUniform.clock.value=this.time;this.surfaceMaterial.emissiveIntensity=.72;if(this.beacon)this.beacon.scale.setScalar(.9+.13*Math.sin(this.time*3.));
  const tool=this.state?.equipped??'bucket';this.rig?.update?.(dt,{tool:typeof tool==='object'?tool.id:tool,active:!!input.active||!!input.firing||this.time<this.activeUntil,moving:clamp(this.speed/WALK_SPEED,0,1),heat:this.state?.heat??0,refilling:!!this.state?.refillTime,sprinting:!!input.sprint});
  this.renderer.render(this.scene,this.camera);return this.getPlayer();
 }
 getPerformance(){return {...this.renderer.info.render,pixelRatio:this.ratio,frameTime:this.ema,textureRevision:this.paint.revision,highResolutionMaps:!!this.paint.assetsLoaded,mode:'webgl-globe',radius:PLANET_RADIUS,cameraRadius:this.camera.position.length()};}
 destroy(){
  this.disposed=true;this.rig?.dispose?.();this.effects?.dispose?.();this.paint?.dispose();this.bump?.dispose();this.deckTexture?.dispose();this.deckLabelTexture?.dispose();this.plasmaDotTexture?.dispose();const geos=new Set(),mats=new Set();this.planetRoot.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m));});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());this.renderer.dispose();
 }
}
export {SolarGlobe as SolarScene};
