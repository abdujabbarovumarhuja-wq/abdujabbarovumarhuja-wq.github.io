/* ABYSS: Ocean Drain — original cinematic ocean renderer. No external media.
 * A continuous ocean level over a deterministic 2 km periodic bathymetry.
 * Approximated spherical curvature, Fresnel water and optical black-hole scene;
 * this is stylized real-time graphics, not a gravitational physics simulation.
 */
import * as THREE from './assets/three.module.min.js';
import { terrainHeight } from './sim.mjs';
import { OceanTools } from './tools.mjs';

export const WORLD_SPAN=2048;
export const DOCK_RADIUS=7;
export const CURVATURE_RADIUS=100000;
export const SALVAGE_SITES=Object.freeze([
 {x:96,z:110,type:'reef'}, {x:-115,z:135,type:'wreck'}, {x:520,z:25,type:'array'},
 {x:160,z:-120,type:'arch'}, {x:-380,z:-100,type:'vault'}
]);
export const wrapCoord = x=>((x+WORLD_SPAN/2)%WORLD_SPAN+WORLD_SPAN)%WORLD_SPAN-WORLD_SPAN/2;
export const eyeHeight=(level,x,z)=>Math.max(level,terrainHeight(x,z))+1.8;
export const curvatureOffset=(dx,dz)=>-(dx*dx+dz*dz)/(2*CURVATURE_RADIUS);
const PI=Math.PI, TAU=PI*2;
const up=new THREE.Vector3(0,1,0);

const noiseGLSL=`
float hash12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float valueNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);}
float fbm(vec2 p){float f=.53*valueNoise(p);p=mat2(.8,-.6,.6,.8)*p*2.07+12.;f+=.27*valueNoise(p);p=mat2(.8,-.6,.6,.8)*p*2.11+14.;return f+.15*valueNoise(p);}
`;
/* Directional optical model. The warm source is a broad accretion disk seen
 * nearly edge-on: radial bands, Doppler-like side coloring, back arc wrapped
 * around the silhouette, and a fine brighter photon ring.
 */
export const SKY_MODEL_GLSL=`
${noiseGLSL}
vec3 bhDir(){return normalize(vec3(-.24,.18,.955));}
vec3 skyColor(vec3 rd,float t,float detail){
  rd=normalize(rd);float altitude=rd.y;
  vec3 bDir=bhDir(),bx=normalize(cross(vec3(0.,1.,0.),bDir)),by=cross(bDir,bx);
  float facing=dot(rd,bDir);float facingSafe=max(facing,.001);
  vec2 q=vec2(dot(rd,bx),dot(rd,by))/facingSafe*.69;
  q=mat2(.988,-.154,.154,.988)*q;
  float r=length(q);
  float horizon=exp(-max(0.,altitude)*10.);
  vec3 navy=vec3(.007,.015,.030),mid=vec3(.019,.040,.068),haze=vec3(.105,.172,.208);
  vec3 color=mix(navy,mid,exp(-max(0.,altitude)*2.5));
  color=mix(color,haze,horizon*.72);
  float facingGlow=pow(max(0.,facing),9.);
  color+=vec3(.09,.043,.016)*facingGlow*(.42+horizon*.55);
  if(detail>.5 && altitude>-.08){
    vec3 starRay=rd;
    if(facing>.88 && r>.064 && r<.32){ // apparent gravitational deflection
      vec2 warp=q*(.006/(r*r));
      starRay=normalize(rd-bx*warp.x-by*warp.y);
    }
    vec2 uv=vec2(atan(starRay.z,starRay.x)*(0.15915494)+.5,asin(clamp(starRay.y,-1.,1.))*(.31830989)+.5);
    vec2 g=uv*vec2(920.,460.);vec2 cell=floor(g);vec2 local=fract(g);
    float rng=hash12(cell),rng2=hash12(cell+37.3),rng3=hash12(cell+14.7);
    vec2 center=vec2(.15+.70*rng2,.15+.70*rng3);
    float star=1.-smoothstep(.025,.115+.04*rng3,length(local-center));
    float visible=step(.9912,rng);
    vec3 tint=mix(vec3(.56,.75,1.),vec3(1.,.79,.59),rng3);
    color+=tint*star*visible*(.18+.8*rng2)*(1.-horizon*.97);
    float cloud=fbm(vec2(uv.x*10.,uv.y*20.)+vec2(8.5,2.3));
    color+=vec3(.010,.017,.027)*pow(max(0.,cloud-.18),2.)*(1.-horizon*.8);
  }
  if(facing>.62){
    // Flattened radial disk. The visible near half overlaps the lower silhouette.
    float dr=length(vec2(q.x,q.y/.184));
    float angle=atan(q.y/.184,q.x);
    float belt=smoothstep(.071,.086,dr)*(1.-smoothstep(.25,.34,dr));
    float lanes=.68+.20*sin(dr*255.+6.*valueNoise(vec2(angle*4.,dr*22.-t*.014)))+.12*sin(dr*610.+angle*1.4);
    float turbulent=.76+.24*fbm(vec2(dr*78.,angle*12.-t*.10));
    float falloff=exp(-max(0.,dr-.082)*7.4);
    float side=.90-.40*clamp(q.x*6.,-1.,1.);
    vec3 diskTint=mix(vec3(1.24,.22,.026),vec3(1.38,.86,.49),clamp(falloff*side,0.,1.));
    float disk=belt*lanes*turbulent*falloff*side*2.20;
    // Lensed image of the back half of disk above and below the photon region.
    float nx=clamp(q.x/.218,-1.,1.);
    float arch=sqrt(max(0.,1.-nx*nx));
    float archMask=(1.-smoothstep(.160,.234,abs(q.x)));
    float upperY=.022+.108*pow(arch,1.7);
    float lowerY=-.01-.086*pow(arch,1.45);
    float upD=abs(q.y-upperY),loD=abs(q.y-lowerY);
    float arcs=exp(-upD*upD/.000018)*archMask*(.47+.53*arch)
      +.55*exp(-loD*loD/.000012)*archMask*(.4+.6*arch);
    float striae=.73+.15*sin(q.x*167.+t*.012)+.12*sin(q.x*286.-q.y*92.);
    color+=vec3(.23,.085,.016)*exp(-r*r/.085)*(.4+facingGlow*.6);
    // Event horizon silhouette (black, not starfield); ring has broad faint halo.
    float shade=1.-smoothstep(.056,.061,r);
    color*=1.-shade*.999;
    float photon=exp(-pow((r-.064)/.00225,2.));
    float halo=exp(-pow((r-.067)/.0105,2.));
    float ringSide=.74+.30*abs(sin(atan(q.y,q.x)*1.3+.45));
    color+=vec3(1.58,.60,.16)*photon*ringSide*1.52+vec3(.22,.052,.012)*halo;
    color+=vec3(1.40,.52,.116)*arcs*striae;
    color+=diskTint*disk*(1.-shade*.99);
    // The front of the projected disk can appear traversing the lower part.
    float nearLane=exp(-pow((q.y+.016+.016*q.x)/.0055,2.))*exp(-pow(q.x/.135,4.));
    color+=vec3(1.32,.57,.16)*nearLane*(.3+.7*belt)*.52;
  }
  return color;
}
`;
// Analytic directional swell. Elevation and derivative share exactly the same waves.
export const WAVES_GLSL=`
vec3 wave(vec2 q,float t){
 float a=dot(q,vec2(.224,.358))-t*1.18;
 float b=dot(q,vec2(-.367,.139))-t*1.32;
 float c=dot(q,vec2(.105,-.098))-t*.65;
 float d=dot(q,vec2(.81,.28))-t*2.05;
 float e=dot(q,vec2(-1.16,.78))-t*2.60;
 float h=.19*sin(a)+.13*sin(b)+.23*sin(c)+.045*sin(d)+.025*sin(e);
 vec2 slope=.19*cos(a)*vec2(.224,.358)+.13*cos(b)*vec2(-.367,.139)+.23*cos(c)*vec2(.105,-.098)+.045*cos(d)*vec2(.81,.28)+.025*cos(e)*vec2(-1.16,.78);
 return vec3(h,slope);
}
vec2 ripple(vec2 q,float t){
 float f=dot(q,vec2(3.2,1.2))-t*4.1;
 float g=dot(q,vec2(-2.4,4.6))-t*4.8;
 float h=dot(q,vec2(8.1,.4))-t*5.7;
 float i=dot(q,vec2(-6.6,-5.2))-t*6.4;
 return .017*cos(f)*vec2(3.2,1.2)+.011*cos(g)*vec2(-2.4,4.6)+.004*cos(h)*vec2(8.1,.4)+.003*cos(i)*vec2(-6.6,-5.2);
}
`;
export const SHADERS={
 skyVertex:`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 skyFragment:`uniform float uTime;varying vec3 vDir; ${SKY_MODEL_GLSL}
 void main(){vec3 col=skyColor(normalize(vDir),uTime,1.0);gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
 terrainVertex:`uniform vec2 uPlayer;varying vec3 vWorld,vNormal;varying float vDist;void main(){
 vec3 p=(modelMatrix*vec4(position,1.)).xyz;
 vWorld=p;vNormal=normalize(mat3(modelMatrix)*normal);
 vec2 d=p.xz-uPlayer;vDist=length(d);p.y-=dot(d,d)*.000005;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 terrainFragment:`uniform float uLevel,uTime;varying vec3 vWorld,vNormal;varying float vDist;${noiseGLSL}
 void main(){
 float h=vWorld.y;vec2 q=vWorld.xz;
 float n=fbm(q*.065), grain=valueNoise(q*2.5),stone=fbm(q*.19+vec2(24.,19.));
 float slope=1.-abs(normalize(vNormal).y);
 float bands=.5+.5*sin(h*2.4+(n-.5)*4.8+stone*2.6);
 vec3 sand=mix(vec3(.115,.118,.105),vec3(.285,.258,.193),n*.82+grain*.18);
 vec3 rock=mix(vec3(.055,.077,.084),vec3(.158,.17,.173),stone*.7+bands*.3);
 vec3 col=mix(sand,rock,smoothstep(.10,.53,slope+stone*.23));
 col*=.74+grain*.42;float wet=1.-smoothstep(uLevel+.02,uLevel+3.8,h);
 col=mix(col,col*vec3(.37,.53,.57),wet*.83);
 vec3 N=normalize(vNormal+vec3((grain-.5)*.09,0.,(valueNoise(q*2.5+4.)-.5)*.09));
 float light=.48+.48*max(0.,dot(N,normalize(vec3(-.34,.74,.42))));
 col*=light;
 col+=wet*vec3(.035,.061,.070)*(.3+.7*bands);
 float haze=1.-exp(-vDist*.00125);
 col=mix(col,vec3(.116,.163,.183),haze*.87);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
 waterVertex:`uniform float uTime,uLevel;uniform vec2 uPlayer;uniform sampler2D uHeight;
 varying vec3 vWorld,vSurface;varying float vDepth,vDist;
 ${WAVES_GLSL}
 float ground(vec2 p){return texture2D(uHeight,fract(p/2048.+.5)).r*120.-120.;}
 void main(){
 vec3 p=(modelMatrix*vec4(position,1.)).xyz;p.y=uLevel;
 vec2 d=p.xz-uPlayer;vDist=length(d);
 float depth=uLevel-ground(p.xz);vDepth=depth;
 float atten=smoothstep(.0,1.9,depth);
 p.y+=wave(p.xz,uTime).x*atten*mix(1.,.58,smoothstep(100.,800.,vDist));
 vWorld=p;p.y-=dot(d,d)*.000005;vSurface=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 waterFragment:`uniform float uTime,uLevel;uniform vec2 uPlayer;uniform sampler2D uHeight;
 varying vec3 vWorld,vSurface;varying float vDepth,vDist;
 ${SKY_MODEL_GLSL}
 ${WAVES_GLSL}
 float groundF(vec2 p){return texture2D(uHeight,fract(p/2048.+.5)).r*120.-120.;}
 void main(){
 vec2 q=vWorld.xz;float depth=uLevel-groundF(q);
 if(depth<-.12)discard;
 float water=max(0.,depth);
 vec3 w=wave(q,uTime);vec2 sw=w.yz+ripple(q,uTime)*(1.-smoothstep(75.,390.,vDist));
 sw*=smoothstep(.015,1.15,water)*mix(1.,.52,smoothstep(100.,820.,vDist));
 vec3 N=normalize(vec3(-sw.x,1.,-sw.y));
 vec3 V=normalize(cameraPosition-vSurface);
 float fresnel=.0204+.9796*pow(1.-clamp(dot(V,N),0.,1.),5.);
 vec3 R=reflect(-V,N);
 vec3 reflected=skyColor(R,uTime,0.);
 // Shallow water exposes bright sand/rock beneath moving refracted ripples.
 float turb=fbm(q*.32+sw*1.9);
 vec3 shallow=mix(vec3(.055,.225,.202),vec3(.145,.291,.246),turb);
 vec3 abyss=mix(vec3(.006,.035,.052),vec3(.018,.071,.090),.45+.55*turb);
 float trans=exp(-water*.205);
 float normalFog=1.-smoothstep(.0,1.2,water);
 float caust=.52+.48*sin(q.x*2.4+sin(q.y*1.8+uTime*.8)*1.7+uTime*.85)*sin(q.y*2.1+sin(q.x*1.3-uTime*.6)*1.4);
 vec3 refracted=mix(abyss,shallow,trans);
 refracted+=vec3(.004,.011,.014)*pow(valueNoise(q*1.3+sw*1.8+uTime*.035),2.);
 refracted+=vec3(.035,.077,.057)*pow(max(caust,0.),5.)*trans*(1.-normalFog*.6);
 vec3 col=mix(refracted,reflected,fresnel*.93);
 // A warm, directionally elongated glint from the disk and little silver wave caps.
 float spec=pow(max(0.,dot(R,bhDir())),110.);
 col+=vec3(.65,.29,.084)*spec*.26*(.4+fresnel*.6);
 float chop=valueNoise(q*1.9+sw*3.+uTime*.16);
 float crest=smoothstep(.24,.49,w.x)*smoothstep(.56,.8,chop);
 float foam=(1.-smoothstep(.10,.58,water))*smoothstep(.38,.68,fbm(q*1.8+sw*3.2+uTime*.05));
 foam=max(foam*.52,crest*.45*(1.-smoothstep(30.,230.,vDist)));
 col=mix(col,vec3(.64,.77,.78),foam);
 float fog=1.-exp(-vDist*.00089);
 vec3 horizon=skyColor(normalize(vec3(V.x*-1.,.002,V.z*-1.)),uTime,0.);
 col=mix(col,horizon,fog*.89);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
};

export function makeTerrainGeometry(segments=192){
 const geo=new THREE.PlaneGeometry(WORLD_SPAN,WORLD_SPAN,segments,segments);geo.rotateX(-PI/2);
 const pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++) pos.setY(i,terrainHeight(pos.getX(i),pos.getZ(i)));
 pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}
export function createHeightTexture(size=256){
 const bytes=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  // Texel centers match fractional periodic sampling in GLSL.
  const x=((i+.5)/size-.5)*WORLD_SPAN,z=((j+.5)/size-.5)*WORLD_SPAN;
  let h=terrainHeight(x,z),v=Math.round(THREE.MathUtils.clamp((h+120)/120,0,1)*255);
  const k=(j*size+i)*4;bytes[k]=v;bytes[k+1]=v;bytes[k+2]=v;bytes[k+3]=255;
 }
 const tex=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);
 tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.generateMipmaps=false;tex.needsUpdate=true;return tex;
}
export function createOceanGeometry(rings=96,slices=144,maxRadius=6000){
 const coords=[0,0,0],indices=[];
 const r0=.42,mult=Math.pow(maxRadius/r0,1/(rings-1));
 for(let ri=0;ri<rings;ri++){
  const r=r0*Math.pow(mult,ri);
  for(let ai=0;ai<slices;ai++){const a=TAU*ai/slices;coords.push(Math.sin(a)*r,0,Math.cos(a)*r);}
  for(let ai=0;ai<slices;ai++){
   const n=(ai+1)%slices,p=1+ri*slices;
   if(ri===0)indices.push(0,p+ai,p+n);
   else {const prev=p-slices;indices.push(prev+ai,p+ai,p+n,prev+ai,p+n,prev+n);}
  }
 }
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));geom.setIndex(indices);geom.computeBoundingSphere();return geom;
}
function mat(color,roughness=.65,metalness=.22,emissive=null,intensity=.6){return new THREE.MeshStandardMaterial({color,roughness,metalness,...(emissive===null?{}:{emissive,emissiveIntensity:intensity})});}
function mesh(group,geo,material,x=0,y=0,z=0){
 const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);group.add(m);return m;
}
const box=(g,w,h,d,m,x=0,y=0,z=0)=>mesh(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
const cyl=(g,rt,rb,h,m,x=0,y=0,z=0,n=16)=>mesh(g,new THREE.CylinderGeometry(rt,rb,h,n),m,x,y,z);
function beam(g,a,b,r,m,seg=8){
 const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),v=vb.clone().sub(va),c=va.clone().add(vb).multiplyScalar(.5);
 const obj=cyl(g,r,r,v.length(),m,c.x,c.y,c.z,seg);obj.quaternion.setFromUnitVectors(up,v.normalize());return obj;
}
function createDock(){
 const g=new THREE.Group();
 const base=mat(0x1b2931,.72,.49), steel=mat(0x70828a,.47,.6), pale=mat(0xc0cacc,.59,.4), gold=mat(0xe2a22c,.51,.38), dark=mat(0x0c1820,.81,.38),cyan=mat(0x36bdd3,.45,.37,0x39bac8,.85);
 cyl(g,6.65,6.65,.27,base,0,.24,0,12);
 cyl(g,6.58,6.58,.10,pale,0,.40,0,12);
 cyl(g,6.74,6.35,.12,steel,0,.09,0,12);
 // Radial segmented buoy hulls with industrial bolts and hazard strip.
 for(let k=0;k<12;k++){
  const a=TAU*(k+.5)/12,x=Math.sin(a)*6.1,z=Math.cos(a)*6.1;
  const buoy=box(g,2.6,.65,.92,k%2?dark:base,x,-.13,z);buoy.rotation.y=a;
  const stripe=box(g,.33,.06,.73,gold,x,.493,z);stripe.rotation.y=a;
  const rim=box(g,2.43,.07,.65,steel,x,.43,z);rim.rotation.y=a;
  for(const t of [-.75,.75]){const p=box(g,.16,.055,.15,dark,x+Math.cos(a)*t,.478,z-Math.sin(a)*t);p.rotation.y=a;}
 }
 // Tiled anti-skid walkway with a forward intake opening and machinery behind.
 for(let k=-3;k<=3;k++){
  box(g,1.65,.036,7.55,dark,k*1.76,.467,-.35);
  box(g,1.58,.036,7.1,base,k*1.76,.493,-.37);
  for(let j=-3;j<=3;j++){box(g,1.45,.018,.019,steel,k*1.76,.518,j*1.0);}
 }
 // Repeated steel handrail sections; leave front segments open for access.
 for(let k=0;k<12;k++){
  const a=TAU*k/12,b=TAU*(k+1)/12; if(k===0||k===11||k===1||k===10)continue;
  const p=[Math.sin(a)*6.22,.48,Math.cos(a)*6.22], q=[Math.sin(b)*6.22,.48,Math.cos(b)*6.22];
  beam(g,p,[p[0],1.55,p[2]],.065,pale);
  beam(g,[p[0],1.51,p[2]],[q[0],1.51,q[2]],.045,gold);
  beam(g,[p[0],1.,p[2]],[q[0],1.,q[2]],.025,steel);
 }
 // Compact research station console, compression tank, pipes, mast.
 for(let k=0;k<2;k++){
  const x=(k-.5)*2.15-2.0;
  cyl(g,.58,.58,2.0,pale,x,1.55,-3.7);
  mesh(g,new THREE.SphereGeometry(.58,16,8),pale,x,2.56,-3.7).scale.y=.50;
  cyl(g,.60,.60,.16,gold,x,1.03,-3.7);
  cyl(g,.60,.60,.16,dark,x,2.15,-3.7);
  beam(g,[x,2.78,-3.7],[x,2.85,-2.9],.079,steel);
  cyl(g,.08,.08,.39,cyan,x,2.76,-2.9);
 }
 box(g,1.5,1.1,.89,base,2.75,1.02,-2.5);
 const panel=box(g,1.27,.12,.7,dark,2.75,1.65,-2.5);panel.rotation.x=-.22;
 const screen=box(g,1.03,.04,.5,cyan,2.75,1.72,-2.5);screen.rotation.x=-.22;
 for(let k=0;k<4;k++)cyl(g,.069,.069,.04,k===0?gold:steel,2.32+k*.28,1.635,-2.10);
 beam(g,[4.4,.49,-3.7],[4.4,4.9,-3.7],.09,steel);
 beam(g,[4.4,4.6,-3.7],[3.72,4.6,-3.7],.057,steel);
 cyl(g,.13,.25,.13,gold,4.4,4.98,-3.7);
 mesh(g,new THREE.SphereGeometry(.12,10,8),cyan,4.4,5.11,-3.7);
 for(let j=0;j<3;j++){const blade=box(g,1.46,.08,.73,mat(0x123347,.38,.51),3.49+j*.59,3.32,-4.22);blade.rotation.z=.24;}
 // Floating ropes and low-profile docking shock absorbers.
 for(let k=0;k<4;k++){const a=PI*.5+k*PI/2;const x=Math.sin(a)*6.4,z=Math.cos(a)*6.4;
  const pad=box(g,.58,.62,1.34,dark,x,.15,z);pad.rotation.y=a;
 }
 return g;
}
function createSkimmer(){
 const g=new THREE.Group(),base=mat(0x132731,.74,.4),steel=mat(0x72858b,.49,.62),yellow=mat(0xb57d26,.53,.21),cyan=mat(0x12a0b6,.4,.31,0x33c2e9,.9);
 const hull=box(g,1.66,.21,2.24,base,0,-.02,.03);
 box(g,.96,.07,1.5,steel,0,.12,-.14);
 for(const x of [-.99,.99]){
  const f=cyl(g,.26,.26,2.34,base,x,-.06,0,12); f.rotation.x=PI/2;
  const nose=mesh(g,new THREE.SphereGeometry(.26,12,8),base,x,-.06,1.15);nose.scale.z=1.3;
  box(g,.14,.038,1.6,yellow,x,.23,-.15);
  box(g,.20,.07,.47,cyan,x,.25,.54);
  beam(g,[x,.12,-.7],[x,.83,-.7],.035,steel);
  beam(g,[x,.12,.67],[x,.83,.67],.035,steel);
  beam(g,[x,.83,-.7],[x,.83,.67],.035,steel);
 }
 return g;
}
function makeSalvage(site,i){
 const g=new THREE.Group(),rust=mat(0x6a4835,.89,.38),steel=mat(0x7b8886,.76,.48),dark=mat(0x28393b,.91,.39),gold=mat(0xb7903b,.87,.35),buoy=mat(0x5e9da3,.65,.26);
 if(site.type==='reef'){
  // Ancient flat survey marker and stone reef; fully submerged at mission start.
  const slab=box(g,2.2,.32,1.46,rust,0,.15,0);slab.rotation.y=.28;
  const marker=cyl(g,.29,.36,.75,gold,0,.53,0,12);
  cyl(g,.21,.27,.14,buoy,0,.96,0,12);

 }else if(site.type==='wreck'){
  const wreck=box(g,6.8,.85,2.7,rust,0,.5,0);wreck.rotation.y=.4;
  box(g,3.3,1.45,1.9,steel,-.8,1.2,-.4).rotation.y=.4;
  for(let k=0;k<3;k++)box(g,.35,.5,.42,dark,k*.83-1.5,1.56,.53).rotation.y=.4;
  beam(g,[0,.6,0],[-1.1,3.95,.7],.13,rust);
  box(g,1.2,.17,1.2,steel,-1.1,3.8,.65).rotation.y=.7;
 }else if(site.type==='array'){
  for(let k=0;k<3;k++){
   beam(g,[k*1.67-1.7,.1,0],[k*1.67-1.7,1.7,0],.16,rust);
   const panel=box(g,1.6,.14,3.1,buoy,k*1.67-1.7,1.46,0);panel.rotation.x=.38;
   for(let j=-2;j<=2;j++)box(g,1.46,.17,.029,dark,k*1.67-1.7,1.51+j*.09,j*.57).rotation.x=.38;
  }
 }else if(site.type==='arch'){
  const basalt=mat(0x5a6564,.97,.11),darkBasalt=mat(0x3d4d50,.96,.08);
  for(let k=0;k<10;k++){
   const a=k/9*PI,x=Math.cos(a)*3.6,y=Math.sin(a)*3.9+.2;
   const stone=mesh(g,new THREE.IcosahedronGeometry(1.1,1),k%3?basalt:darkBasalt,x,y,Math.sin(k*1.6)*.12);
   stone.scale.set(1.07,1.32,1.18);stone.rotation.z=a-.6;stone.rotation.y=k*1.6;
  }
 }else {
  box(g,4.3,1.72,3.1,steel,0,.81,0);
  box(g,3.92,.13,2.7,rust,0,1.73,0);
  box(g,2.0,1.32,.14,dark,.2,.78,1.59);
  for(let k=0;k<2;k++)box(g,.18,1.47,.16,gold,k*1.8-.7,.79,1.64);
 }
 g.rotation.y=i*.88+.37;
 return g;
}


function rockCluster(site,index){
 const count=58, group=new THREE.Group();
 const geo=new THREE.IcosahedronGeometry(1,1);
 const v=geo.attributes.position;
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
  const scale=.91+.16*Math.sin(x*13.4+y*9.2+z*13.6)*Math.cos(y*6.7-z*11.8);
  v.setXYZ(i,x*scale,y*scale,z*scale);
 }
 geo.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({color:0x65777c,roughness:.92,metalness:.1,flatShading:true});
 const rocks=new THREE.InstancedMesh(geo,m,count);
 const dummy=new THREE.Object3D(), c=new THREE.Color(),origin=terrainHeight(site.x,site.z);
 let seed=(12551+index*7933)>>>0;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){
  const a=rnd()*TAU,d=3.2+Math.pow(rnd(),1.5)*53,xx=Math.cos(a)*d,zz=Math.sin(a)*d;
  const rad=.22+Math.pow(rnd(),2.)*(site.type==='arch'?1.65:1.03);
  const h=terrainHeight(site.x+xx,site.z+zz)-origin;
  dummy.position.set(xx,h+rad*.07,zz);dummy.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
  dummy.scale.set(rad*(.9+rnd()*.8),rad*(.45+rnd()*.58),rad*(.8+rnd()*.64));dummy.updateMatrix();
  rocks.setMatrixAt(i,dummy.matrix);
  c.setHSL(.47+rnd()*.09,.13+rnd()*.04,.33+rnd()*.2);rocks.setColorAt(i,c);
 }
 rocks.instanceMatrix.needsUpdate=true;rocks.computeBoundingSphere?.();group.add(rocks);
 return group;
}

export class OceanScene {
 constructor(canvas){
  this.canvas=canvas;this.disposed=false;
  // Error handling belongs to main, which falls back to compatibility.
  const attrs={canvas,antialias:true,alpha:false,depth:true,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false};
  this.renderer=new THREE.WebGLRenderer(attrs);
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.16;
  this.renderer.setClearColor(0x182c40,1);
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x182c40);
  this.camera=new THREE.PerspectiveCamera(73,1,.025,12000);
  this.scene.add(this.camera);
  // Material fallback for a shader program error. Throw synchronously on first render
  // so caller can switch renderer rather than presenting a blank canvas.
  this.shaderError=null;
  if(this.renderer.debug){this.renderer.debug.checkShaderErrors=true;this.renderer.debug.onShaderError=(gl,prog,vert,frag)=>{
   const log=[gl.getProgramInfoLog(prog),gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag)].join(' ');
   this.shaderError=log||'Ocean shader error';
  };}
  this.clockTime={value:0};this.waterLevel={value:0};this.player={value:new THREE.Vector2()};
  this.htex=createHeightTexture(512);
  this.sky=new THREE.Mesh(new THREE.SphereGeometry(7900,48,32),new THREE.ShaderMaterial({
   side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:{uTime:this.clockTime},
   vertexShader:SHADERS.skyVertex,fragmentShader:SHADERS.skyFragment
  }));
  this.sky.frustumCulled=false;this.sky.renderOrder=-100;this.scene.add(this.sky);
  this.terrainMaterial=new THREE.ShaderMaterial({
   uniforms:{uPlayer:this.player,uLevel:this.waterLevel,uTime:this.clockTime},
   vertexShader:SHADERS.terrainVertex,fragmentShader:SHADERS.terrainFragment,side:THREE.DoubleSide
  });
  const isSmall=Math.min(globalThis.innerWidth||1280,globalThis.innerHeight||720)<700;
  this.terrainNear=makeTerrainGeometry(isSmall?128:224);this.terrainFar=makeTerrainGeometry(isSmall?48:72);
  this.tiles=[];
  for(let iz=-1;iz<=1;iz++)for(let ix=-1;ix<=1;ix++){
   const tile=new THREE.Mesh(ix===0&&iz===0?this.terrainNear:this.terrainFar,this.terrainMaterial);
   tile.frustumCulled=false;this.scene.add(tile);this.tiles.push({tile,ix,iz});
  }
  this.water=new THREE.Mesh(createOceanGeometry(isSmall?82:110,isSmall?112:164),new THREE.ShaderMaterial({
   uniforms:{uPlayer:this.player,uLevel:this.waterLevel,uTime:this.clockTime,uHeight:{value:this.htex}},
   vertexShader:SHADERS.waterVertex,fragmentShader:SHADERS.waterFragment,depthWrite:true,side:THREE.DoubleSide
  }));
  this.water.frustumCulled=false;this.water.renderOrder=1;this.scene.add(this.water);
  this.lights=new THREE.Group();
  this.lights.add(new THREE.HemisphereLight(0xa4cae4,0x263638,2.5));
  const sunset=new THREE.DirectionalLight(0xffc28a,3.3);sunset.position.set(-4,4,8);this.lights.add(sunset);
  const rim=new THREE.DirectionalLight(0x8fc9ff,1.1);rim.position.set(4,2,-8);this.lights.add(rim);
  this.scene.add(this.lights);
  this.dock=createDock();this.scene.add(this.dock);
  this.skimmer=createSkimmer();this.scene.add(this.skimmer);
  this.salvage=SALVAGE_SITES.map((s,i)=>{const g=makeSalvage(s,i),rocks=rockCluster(s,i);this.scene.add(g,rocks);return {site:s,g,rocks};});
  this.oceanTools=new OceanTools(this.camera,this.scene);
  this.lastFrame=null;this.resize();
  this.lost=false;this.contextLoss=e=>{e.preventDefault();this.lost=true;};
  this.canvas.addEventListener?.('webglcontextlost',this.contextLoss,false);
 }
 resize(){
  if(this.disposed)return;
  const w=this.canvas.clientWidth||globalThis.innerWidth||900,h=this.canvas.clientHeight||globalThis.innerHeight||540;
  const small=Math.min(w,h)<700;
  // Browser performance guard: cap the render resolution and never scale the UI.
  this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,small?1.12:1.5,Math.sqrt(2200000/(w*h))));
  this.renderer.setSize(Math.max(1,w),Math.max(1,h),false);
  this.camera.aspect=w/Math.max(h,1);this.camera.fov=Math.min(120,Math.max(73,2*Math.atan(Math.tan(36*Math.PI/180)/(w/Math.max(h,1)))*180/Math.PI));this.camera.updateProjectionMatrix();
 }
 render(frame){
  if(this.disposed)return;if(this.lost)throw new Error('Ocean WebGL context lost');
  const x=Number.isFinite(frame.x)?frame.x:0,z=Number.isFinite(frame.z)?frame.z:0;
  const level=Number.isFinite(frame.level)?frame.level:0;
  const time=Number.isFinite(frame.time)?frame.time:0,yaw=Number.isFinite(frame.yaw)?frame.yaw:0;
  const pitch=THREE.MathUtils.clamp(Number.isFinite(frame.pitch)?frame.pitch:0,-1.48,1.48);
  this.clockTime.value=time;this.waterLevel.value=level;this.player.value.set(x,z);
  const dockX=Math.round(x/WORLD_SPAN)*WORLD_SPAN,dockZ=Math.round(z/WORLD_SPAN)*WORLD_SPAN;
  const dx=x-dockX,dz=z-dockZ,inside=Math.hypot(dx,dz)<DOCK_RADIUS-.4;
  const dockY=Math.max(level,terrainHeight(dockX,dockZ))+.04;
  const eye=Number.isFinite(frame.y)?frame.y:Math.max(eyeHeight(level,x,z),inside?dockY+2.18:-Infinity);
  this.camera.position.set(x,eye,z);
  const v=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  this.camera.lookAt(x+v.x,eye+v.y,z+v.z);
  this.sky.position.copy(this.camera.position);
  const bx=Math.round(x/WORLD_SPAN)*WORLD_SPAN,bz=Math.round(z/WORLD_SPAN)*WORLD_SPAN;
  for(const o of this.tiles){o.tile.position.set(bx+o.ix*WORLD_SPAN,0,bz+o.iz*WORLD_SPAN);o.tile.visible=level<-.42;}
  this.water.position.set(x,0,z);this.water.visible=!frame.finished&&level>-110.001;
  this.dock.position.set(dockX,dockY+curvatureOffset(dx,dz),dockZ);
  this.skimmer.visible=!inside;
  if(!inside){this.skimmer.position.set(x,Math.max(level,terrainHeight(x,z))+.07,z);this.skimmer.rotation.y=yaw;}
  for(const {site:s,g,rocks} of this.salvage){
   const sx=s.x+Math.round((x-s.x)/WORLD_SPAN)*WORLD_SPAN,sz=s.z+Math.round((z-s.z)/WORLD_SPAN)*WORLD_SPAN;
   const h=terrainHeight(sx,sz);g.position.set(sx,h+curvatureOffset(x-sx,z-sz),sz);
   g.visible=level<-.12&&level<h+4.8;rocks.position.copy(g.position);rocks.visible=level<-.58;
  }
  this.camera.updateMatrixWorld(true);this.oceanTools.update({...frame,x,z,y:eye,level,time,yaw,pitch});
  this.renderer.render(this.scene,this.camera);
  this.lastFrame=frame;
  if(this.shaderError)throw new Error(this.shaderError);
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  this.canvas.removeEventListener?.('webglcontextlost',this.contextLoss);
  this.oceanTools.dispose();
  const geos=new Set(),mats=new Set();
  this.scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(Array.isArray(o.material))o.material.forEach(m=>mats.add(m));else if(o.material)mats.add(o.material);});
  for(const g of geos)g.dispose();for(const m of mats)m.dispose();this.htex.dispose();this.renderer.dispose();
 }
}
