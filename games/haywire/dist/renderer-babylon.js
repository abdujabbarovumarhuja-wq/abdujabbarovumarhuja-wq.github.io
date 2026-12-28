'use strict';
/*
 * HAYWIRE v9: actual Babylon.js engine; a single retained scene graph,
 * hardware PBR materials, native shadow maps, camera and animated transforms.
 * The previous 2D/CPU renderer is available only as clearly labelled compatibility.
 */
class BabylonFarmRenderer {
 constructor(canvas,opts={}){
  this.c=canvas;this.graphics='auto';this.quality=1;this.slowFrames=0;this.fastFrames=0;this.frame=0;this.materialRevision=9;
  this.toolActive=false;this.walking=false;this.moving=false;this.motionFrameMs=16;this.averageMs=16;this.observedFps=0;
  this.lastTime=0;this.events=[];this.waitingFrames=0;this.lastTool=-1;this.activeSince=0;this.equipSince=0;this.lastActionSerial=-1;this.prevActive=false;this.dynamicScale=1;
  let B=BABYLON;
  if(opts.engine){this.engine=opts.engine;this.surface=opts.surface||canvas;this.testOnly=true}
  else{
   const surface=document.createElement('canvas');surface.className='babylonSurface';surface.setAttribute('aria-hidden','true');
   canvas.parentNode.insertBefore(surface,canvas);this.surface=surface;
   try{this.engine=new B.Engine(surface,true,{preserveDrawingBuffer:false,stencil:true,adaptToDeviceRatio:false,disableWebGL2Support:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false})}
   catch(err){surface.remove();throw err}
  }
  try{
   this.scene=new B.Scene(this.engine);const scene=this.scene;
   scene.useRightHandedSystem=false;scene.clearColor=new B.Color4(.69,.80,.89,1);scene.ambientColor=new B.Color3(.21,.23,.20);
   scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;
   scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=.0075;scene.fogColor=new B.Color3(.77,.83,.85);
   this.camera=new B.FreeCamera('player-eye',new B.Vector3(0,1.64,-24),scene);this.camera.fov=1.08;this.camera.minZ=.065;this.camera.maxZ=310;scene.activeCamera=this.camera;
   scene.setRenderingAutoClearDepthStencil(3,true,true,true);
   const sun=new B.DirectionalLight('late-afternoon-sun',new B.Vector3(.65,-.85,.42).normalize(),scene);
   sun.position=new B.Vector3(-32,46,-31);sun.diffuse=new B.Color3(1,.89,.74);sun.specular=new B.Color3(1,.93,.83);sun.intensity=2.6;
   sun.shadowMinZ=1;sun.shadowMaxZ=120;sun.autoCalcShadowZBounds=false;sun.orthoLeft=-35;sun.orthoRight=35;sun.orthoTop=40;sun.orthoBottom=-35;sun.autoUpdateExtends=false;
   this.sun=sun;
   const hemi=new B.HemisphericLight('skylight',new B.Vector3(.25,1,-.3),scene);hemi.diffuse=new B.Color3(.86,.94,1);hemi.groundColor=new B.Color3(.42,.33,.22);hemi.intensity=.86;
   this.hemi=hemi;
   this.mobile=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
   this.shadow=new B.ShadowGenerator(this.mobile?1024:1536,sun);
   if(this.testOnly||this.engine.webGLVersion>=2)this.shadow.usePercentageCloserFiltering=true;else this.shadow.usePoissonSampling=true;this.shadow.filteringQuality=B.ShadowGenerator.QUALITY_MEDIUM;this.shadow.bias=.0007;this.shadow.normalBias=.035;this.shadow.darkness=.13;this.shadow.getShadowMap().refreshRate=2;
   const ipc=scene.imageProcessingConfiguration;ipc.toneMappingEnabled=true;ipc.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;ipc.exposure=1.05;ipc.contrast=1.06;
   this.materials={make:(name,c,rough=.7,metal=0)=>{
    const m=new B.PBRMaterial(name,scene);m.albedoColor=Array.isArray(c)?new B.Color3(...c):B.Color3.FromHexString(c);m.roughness=rough;m.metallic=metal;return m;
   },texture:(path)=>new B.Texture(path,scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE)};
   if(!opts.skipEnvironment&&!this.testOnly){
    // Locally bundled CC0 Poly Haven light probe, only for light/reflections.
    // No external requests. Smaller 128px cube for fast mobile prefilter.
    try{const env=new B.HDRCubeTexture('assets/environment/hay-bales-1k.hdr?v=9',scene,128,false,true,false,true);env.name='polyhaven-hay-bales-hdri';env.rotationY=.6;scene.environmentTexture=env;scene.environmentIntensity=.68;this.env=env;
      env.onLoadObservable.addOnce(()=>{this.materialRevision++;canvas.dataset.environment='HDR-CC0'});
    }catch(err){console.warn('HDR optional lighting unavailable',err);canvas.dataset.environment='direct lights'}
   }
   this.buildSky(opts);
   this.world=new BabylonFarmWorld(scene,this.shadow,this.materials);
   this.heap=new BabylonHayHeap(scene,this.shadow,this.materials);
   this.helpers=new BabylonFarmHelpers(scene,this.shadow,this.materials);
   this.tools=new BabylonFarmTools(scene,this.camera,this.materials);
   this.gpu={isCPU:false,setToolActivity:(active,tool)=>{this.inputActive=active;this.inputTool=tool;}};
   canvas.dataset.renderer=this.testOnly?'babylon-null':'babylon-webgl'+this.engine.webGLVersion;
   canvas.dataset.build='9';canvas.dataset.environment=canvas.dataset.environment||'lighting';
   if(!this.testOnly){document.documentElement.dataset.gameRenderer='babylon';this.surface.addEventListener('webglcontextlost',ev=>{ev.preventDefault();this.lost=true;this.setStatus('paused');document.dispatchEvent(new Event('farm-gpu-paused'));setTimeout(()=>{if(!this.lost||!this.surface.isConnected)return;const notice=document.getElementById('rendererNotice');if(notice){notice.hidden=false;notice.querySelector('b').textContent='Графика временно остановлена';notice.querySelector('span').textContent='Браузер прервал 3D-рендер. Прогресс сохранён. Перезапусти графику, чтобы продолжить.';const button=notice.querySelector('button');button.textContent='Перезапустить графику';button.onclick=()=>{location.reload()};}},1800)});this.surface.addEventListener('webglcontextrestored',()=>{this.lost=false;this.materialRevision++;this.setStatus('loading');this.readyReported=false;const notice=document.getElementById('rendererNotice');if(notice){notice.hidden=true;const button=notice.querySelector('button');button.textContent='Понятно';button.onclick=()=>notice.hidden=true;}});this.setStatus('loading')}
  }catch(err){this.scene?.dispose();this.engine?.dispose();if(!this.testOnly)this.surface?.remove();throw err}
 }
 // Real sky geometry, shaded by a small analytical sky-only shader. No screen
 // billboard pretending to be the farm; the entire environment is real meshes.
 buildSky(opts){
  if(opts.skipSky)return;
  const B=BABYLON,scene=this.scene;
  B.Effect.ShadersStore.farmSkyVertexShader=`
  precision highp float; attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vDir;
  void main(){vDir=normalize(position);gl_Position=worldViewProjection*vec4(position,1.0);}
  `;
  B.Effect.ShadersStore.farmSkyFragmentShader=`
  precision highp float;varying vec3 vDir;uniform float uTime;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
  float fbm(vec2 p){float n=0.0,a=.54;for(int i=0;i<5;i++){n+=a*noise(p);p=mat2(.87,.50,-.50,.87)*p*2.03+vec2(13.21,7.83);a*=.48;}return n;}
  void main(){vec3 d=normalize(vDir);float y=max(0.,d.y);vec3 horizon=vec3(.84,.91,.94),top=vec3(.26,.57,.82);
   vec3 sky=mix(horizon,top,pow(y,.62));vec3 sun=normalize(vec3(-.65,.85,-.42));float h=max(dot(d,sun),0.);
   sky+=vec3(.22,.14,.05)*pow(h,18.)+vec3(1.0,.76,.39)*pow(h,360.);
   if(y>.012){vec2 p=d.xz/(y+.18)*2.35+uTime*vec2(.009,.003);
    float n=fbm(p+vec2(21.,7.));float c=smoothstep(.52,.69,n);float edge=smoothstep(.12,.34,y);
    vec3 cloud=mix(vec3(.76,.79,.79),vec3(1.,.976,.90),smoothstep(.52,.73,n));sky=mix(sky,cloud,c*.92*edge);}
   gl_FragColor=vec4(clamp(sky,0.,1.),1.);
  }`;
  const m=new B.ShaderMaterial('sky-atmosphere',scene,{vertex:'farmSky',fragment:'farmSky'},{attributes:['position'],uniforms:['worldViewProjection','uTime']});
  m.backFaceCulling=false;m.disableDepthWrite=true;m.setFloat('uTime',0);
  const sky=B.MeshBuilder.CreateSphere('sky-atmosphere-sphere',{diameter:480,segments:32},scene);sky.material=m;sky.isPickable=false;sky.infiniteDistance=true;sky.applyFog=false;sky.alwaysSelectAsActiveMesh=true;sky.renderingGroupId=0;this.sky=sky;this.skyMat=m;
 }
 setStatus(state){
  if(this.testOnly)return;
  let b=document.getElementById('rendererBadge');if(!b)return;
  b.dataset.status=state;b.textContent=state==='paused'?'GPU PAUSED':state==='loading'?'BABYLON · ЗАГРУЗКА':'BABYLON · GPU';b.title=state==='paused'?'WebGL context temporarily interrupted':'Babylon.js '+BABYLON.Engine.Version+' · WebGL '+this.engine.webGLVersion;
 }
 burst(cell,amount){this.events.push({cell,amount});if(this.events.length>8)this.events.shift()}
 syncResolution(){
  if(this.testOnly)return;
  const w=Math.max(1,this.c.clientWidth),h=Math.max(1,this.c.clientHeight),dpr=window.devicePixelRatio||1;
  let desired=this.graphics==='eco'?.78:this.graphics==='high'?(this.mobile?Math.min(dpr,1.55):Math.min(dpr,1.65)):(this.mobile?Math.min(dpr,1.12):Math.min(dpr,1.20));
  const factor=Math.max(.68,Math.min(1, this.dynamicScale));let W=Math.max(160,Math.round(w*desired*factor)),H=Math.max(100,Math.round(h*desired*factor));
  // Hard mobile pixel budget; do not burn a phone rendering 3x DPR.
  const budget=this.mobile?1600000:2600000,ratio=Math.min(1,Math.sqrt(budget/(W*H)));W=Math.round(W*ratio);H=Math.round(H*ratio);
  if(this.sizeW!==W||this.sizeH!==H){this.sizeW=W;this.sizeH=H;this.engine.setSize(W,H,true);this.c.dataset.resolution=W+'×'+H;}
 }
 render(p,s,target,time,dt){
  if(this.lost)return;
  const B=BABYLON,begin=performance.now(),scene=this.scene,aspect=this.testOnly?(this.engine.getRenderWidth()/Math.max(1,this.engine.getRenderHeight())):this.c.clientWidth/Math.max(1,this.c.clientHeight);
  this.syncResolution();
  const fov=aspect<1?1.466:1.082;this.camera.fov=fov;this.camera.position.set(p.x,p.y+1.64,p.z);
  // Engine game coordinates and aim ray are identical to the visual camera.
  let cp=Math.cos(p.pitch),dir=new B.Vector3(Math.sin(p.yaw)*cp,Math.sin(p.pitch),Math.cos(p.yaw)*cp);
  this.camera.setTarget(this.camera.position.add(dir));
  if(this.lastTool!==s.selected){this.equipSince=time;this.activeSince=time;this.lastTool=s.selected}
  if((this.toolActive&&!this.prevActive)||this.lastActionSerial!==this.actionSerial){if(this.toolActive)this.activeSince=time;this.lastActionSerial=this.actionSerial}
  this.prevActive=!!this.toolActive;
  let quality=this.graphics==='auto'&&this.dynamicScale<.85?'eco':this.graphics;
  this.world.update(p,s,time,quality);this.heap.update(s,p,time,quality);
  this.helpers.update(s,p,time,dt,quality);
  for(let e of this.events)this.helpers.burst(s,e.cell,e.amount,s.selected,p,time);this.events.length=0;
  this.tools.update({tool:s.selected,time,active:!!this.toolActive,activeAge:Math.max(0,time-this.activeSince),equipAge:Math.max(0,time-this.equipSince),walking:!!this.walking,signal:s.phase?Hay.signal(s,p)/100:0,aspect,contact:!!this.toolContact,dt});
  this.skyMat?.setFloat('uTime',time);
  // Shadow render target refreshes on its own cadence; never reset when gameplay mass ticks.
  if(this.lastShadowQuality!==quality){this.shadow.getShadowMap().refreshRate=quality==='eco'?3:2;this.shadow.filteringQuality=quality==='high'?B.ShadowGenerator.QUALITY_HIGH:B.ShadowGenerator.QUALITY_MEDIUM;this.lastShadowQuality=quality;}
  scene.render();
  if(!this.testOnly&&!this.readyReported&&this.frame%12===0&&(scene.isReady()||this.frame>180)){this.setStatus('ready');this.readyReported=true}
  if(!this.testOnly){const elapsed=this.lastTime?time-this.lastTime:0;if(elapsed>.001&&elapsed<.8)this.observedFps=this.observedFps?this.observedFps*.92+.08/elapsed:1/elapsed;
   if(this.moving&&this.observedFps<27&&!this.testOnly)this.slowFrames++;else this.slowFrames=Math.max(0,this.slowFrames-2);
   if(this.observedFps>55)this.fastFrames++;else this.fastFrames=0;
   if(this.slowFrames>=24){this.dynamicScale=Math.max(.68,this.dynamicScale-.08);this.slowFrames=0;}
   if(this.fastFrames>=150){this.dynamicScale=Math.min(1,this.dynamicScale+.04);this.fastFrames=0;}
   this.averageMs=this.averageMs*.9+.1*(performance.now()-begin);
   this.c.dataset.renderCount=String(++this.frame);this.c.dataset.toolAction=this.toolActive?'working':'idle';this.c.dataset.toolPose=String(Math.round((time-this.activeSince)*1000));this.c.dataset.faces=String(scene.getActiveIndices()/3|0);this.c.dataset.drawCalls=String(this.engine._drawCalls?.current||0);this.c.dataset.fps=String(Math.round(this.observedFps));this.c.dataset.renderer='babylon-webgl'+this.engine.webGLVersion;
   const old=document.getElementById('toolVisual');if(old)old.style.visibility='hidden';
  }
  this.lastTime=time;
 }
 dispose(){this.tools?.dispose();this.helpers?.dispose();this.heap?.dispose();this.world?.dispose();this.scene?.dispose();this.engine?.dispose();if(!this.testOnly)this.surface?.remove()}
}
class FarmView{
 constructor(canvas){
  this.canvas=canvas;
  try{
   if(typeof BABYLON==='undefined')throw Error('Babylon engine did not load');
   this.backend=new BabylonFarmRenderer(canvas);
  }catch(err){this.backend=this.makeFallback(err);}
  return new Proxy(this,{
   get:(self,key)=>{if(key in self){const v=Reflect.get(self,key);return typeof v==='function'?v.bind(self):v}const v=self.backend[key];return typeof v==='function'?v.bind(self.backend):v;},
   set:(self,key,value)=>{if(key in self){Reflect.set(self,key,value);return true;}self.backend[key]=value;return true;}
  });
 }
 makeFallback(error){
  console.warn('Babylon GPU unavailable, explicit compatibility option',error);
  const fallback=new LegacyFarmView(this.canvas);fallback.legacyRenderer=true;
  document.documentElement.dataset.gameRenderer='compatibility';
  const badge=document.getElementById('rendererBadge');if(badge){badge.dataset.status='compatibility';badge.textContent='COMPATIBILITY · V8';badge.title='Babylon GPU недоступен';}
  const notice=document.getElementById('rendererNotice');if(notice){notice.hidden=false;if(document.documentElement.dataset.webglCapability==='supported'){notice.querySelector('b').textContent='Не удалось запустить Babylon 3D';notice.querySelector('span').textContent='Браузер поддерживает WebGL, но новый движок не запустился. Сейчас работает предыдущая совместимая версия; прогресс не изменён.';}}
  return fallback;
 }
 render(p,s,target,time,dt){try{this.backend.render(p,s,target,time,dt)}
  catch(err){if(this.backend.legacyRenderer){console.error('Compatibility rendering error',err);return}
   const old=this.backend;const settings=Object.fromEntries(['graphics','quality','pulseUntil','toolActive','walking','moving','actionSerial','toolContact','motionFrameMs'].map(k=>[k,old[k]]));
   try{old.dispose()}catch(disposeError){console.warn(disposeError)}this.backend=this.makeFallback(err);Object.assign(this.backend,settings);this.backend.render(p,s,target,time,dt);
  }
 }
}
