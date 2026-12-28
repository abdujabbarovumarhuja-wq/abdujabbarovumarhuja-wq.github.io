'use strict';
// One direct WebGL2 surface. Geometry stays in world coordinates and is cached in
// GPU buffers; camera movement updates uniforms, not thousands of projected faces.
class FarmWorldGPU {
 constructor(canvas,materials){
  this.canvas=document.createElement('canvas');this.canvas.className='worldSurface';this.canvas.setAttribute('aria-hidden','true');
  const gl=this.gl=this.canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL2 unavailable');
  this.buffers={};this.rebuilds=0;this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
  // Shadow pass and scene pass share the same wind displacement. Material -2
  // is untextured grass; -3 is cloth/flags. Leaf crowns are layer seven.
  const vert=`#version 300 es
  precision highp float;precision highp int;
  layout(location=0) in vec3 aPos;
  in vec2 aUV;in float aMat;in vec3 aColor;in float aLight;in vec3 aNormal;
  uniform vec3 uEye;uniform vec4 uRot;uniform vec2 uScale;uniform int uView;uniform vec2 uMotion;uniform float uTime;
  out vec2 vUV;flat out float vMat;out vec3 vColor;out float vLight;out float vDist;out vec3 vWorld;out vec3 vNormal;
  vec3 wind(vec3 p,float m){
    float g=sin(uTime*1.55+p.x*.22+p.z*.36)+.34*sin(uTime*2.6+p.z*.71);
    if(m==7.){float a=clamp((p.y-1.0)*.020,0.,.20);p.x+=a*g;p.z+=a*.42*sin(uTime*1.22+p.x*.36);}
    else if(m==-2.){float a=pow(clamp(p.y/.42,0.,1.),1.6)*.055;p.x+=a*g;p.z+=a*.46*sin(uTime*2.0+p.x*.82);}
    else if(m==-3.){float a=.050*clamp(p.y,0.,3.0);p.x+=a*sin(uTime*3.25+p.z*5.0+p.y*1.3);p.z+=a*.53*sin(uTime*4.15+p.x*4.0);}
    return p;
  }
  void main(){vec3 pos=uView==1?aPos:wind(aPos,aMat);
    vec3 d=pos-uEye;float f=d.x*uRot.x+d.z*uRot.y;
    vec3 q=vec3(d.x*uRot.y-d.z*uRot.x,d.y*uRot.w-f*uRot.z,f*uRot.w+d.y*uRot.z);
    if(uView==1){q=pos;q.xy+=uMotion*q.z;}
    gl_Position=vec4(q.x*uScale.x,q.y*uScale.y,q.z*1.0017-.24,q.z);
    vUV=aUV;vMat=aMat;vColor=aColor;vLight=aLight;vDist=q.z;vWorld=pos;vNormal=aNormal;
  }`;
  const frag=`#version 300 es
  precision highp float;precision highp int;precision highp sampler2DArray;
  in vec2 vUV;flat in float vMat;in vec3 vColor;in float vLight;in float vDist;in vec3 vWorld;in vec3 vNormal;
  uniform sampler2DArray uTex;uniform sampler2DArray uSurface;
  uniform highp sampler2D uHeight;uniform highp sampler2D uShadow;
  uniform mat4 uSunVP;uniform vec3 uEye;uniform int uView;uniform float uHeap;uniform float uShadowInv;uniform float uTime;
  out vec4 outColor;
  const vec3 SUN=vec3(-.73029674,.62075223,-.2844);
  float hash(vec2 x){vec3 p=fract(vec3(x.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  float shadowAt(vec3 p,vec3 N,float nl){
    vec3 v=(uSunVP*vec4(p+N*.023,1.)).xyz*.5+.5;
    if(v.x<.002||v.x>.998||v.y<.002||v.y>.998||v.z<0.||v.z>1.||uShadowInv<=0.)return 1.;
    float bias=.00065+.0011*(1.-nl);
    float sum=0.;
    // Four bilaterally spaced taps produce a stable, gentle 0.25m penumbra.
    vec2 t=vec2(uShadowInv*1.30);
    sum+=step(v.z-bias,texture(uShadow,v.xy+t*vec2(-1.,-.55)).r);
    sum+=step(v.z-bias,texture(uShadow,v.xy+t*vec2(.55,-1.)).r);
    sum+=step(v.z-bias,texture(uShadow,v.xy+t*vec2(1.,.55)).r);
    sum+=step(v.z-bias,texture(uShadow,v.xy+t*vec2(-.55,1.)).r);
    sum+=2.*step(v.z-bias,texture(uShadow,v.xy).r);
    return sum/6.;
  }
  void main(){
    vec3 base=vColor;
    float roughness=.68,ao=1.,metal=0.;
    vec3 eye=uView==1?vec3(0.):uEye;vec3 V=normalize(eye-vWorld);
    vec3 dp1=dFdx(vWorld),dp2=dFdy(vWorld);
    bool straw=vMat==0.||vMat==1.||vMat==10.;
    vec2 texUV=vUV*(straw?.70:1.);
    vec2 du1=dFdx(texUV),du2=dFdy(texUV);
    vec3 N=cross(dp1,dp2);if(dot(N,N)<1e-12)N=vec3(0.,1.,0.);else N=normalize(N);
    if(dot(N,V)<0.)N=-N;
    if(dot(vNormal,vNormal)>.1){vec3 ns=normalize(vNormal);if(dot(ns,V)<0.)ns=-ns;if(dot(ns,N)>.20)N=normalize(mix(N,ns,.85));}
    if(vMat>=0.&&vMat<float(textureSize(uTex,0).z)){
      vec3 texel=texture(uTex,vec3(texUV,vMat),straw?-.52:-.12).rgb;
      if(straw){float y=dot(texel,vec3(.299,.587,.114));texel=clamp(texel*(.84+.25*smoothstep(.32,.74,y)),0.,1.);}
      base*=texel;
      vec4 surf=texture(uSurface,vec3(texUV,vMat));
      roughness=clamp(surf.a,.22,1.);ao=mix(.72,1.,surf.b);
      // Cotangent frame: no per-face tangent attribute needed. Works on
      // arbitrary planar UVs and rotated, staggered bale face UV overrides.
      float det=du1.x*du2.y-du1.y*du2.x;
      if(abs(det)>1e-10){
        vec3 T=(dp1*du2.y-dp2*du1.y)*sign(det);vec3 B=(dp2*du1.x-dp1*du2.x)*sign(det);
        T=normalize(T-N*dot(T,N));B=normalize(B-N*dot(B,N));
        vec2 xy=(surf.rg*2.-1.)*.78;vec3 ns=vec3(xy,sqrt(max(.05,1.-dot(xy,xy))));
        if(dot(T,T)>.4&&dot(B,B)>.4)N=normalize(T*ns.x+B*ns.y+N*ns.z);
      }
      if(vMat==2.||vMat==3.){
        vec2 xz=vWorld.xz;float r=length(xz);
        float broad=noise(xz*.14),grain=noise(xz*1.16),fine=noise(xz*4.2);
        float boundary=uHeap+mix(2.9,6.2,broad)+.85*(grain-.5);
        float worn=(1.-smoothstep(boundary-1.2,boundary+2.8,r))*smoothstep(.05,.65,uHeap);
        float cellHeight=0.;
        if(abs(xz.x)<16.8&&abs(xz.y)<16.8)cellHeight=texture(uHeight,xz/33.6+.5).r;
        worn=max(worn,smoothstep(.05,.65,cellHeight));
        if(vMat==2.&&r<uHeap+9.2){
          // Variegated grass, dry soil and loose straw. The central heap has
          // no overlay disc; its actual disturbed ground merges organically.
          vec3 soil=texture(uTex,vec3(xz/2.65,3.)).rgb*vColor;
          vec3 straw=texture(uTex,vec3(xz/1.25,1.)).rgb*vColor;
          float dirt=worn*(.64+.34*grain);float scatter=worn*smoothstep(.27,.79,grain*.55+fine*.45)*.43;
          base=mix(base,soil,dirt);base=mix(base,straw,scatter);
          roughness=mix(roughness,.88,worn);
        }else if(vMat==3.){
          float shoulder=1.-smoothstep(.73,.94,max(vColor.r,vColor.g));
          vec3 grass=texture(uTex,vec3(xz/2.0,2.)).rgb;
          base=mix(base,grass,shoulder*(.55+.44*grain));
          base=mix(base,texture(uTex,vec3(xz/1.25,1.)).rgb,worn*.18*grain);
        }
        base*=.84+.25*broad;
      }
      if(straw){roughness=max(roughness,.83);ao=mix(ao,ao*ao,.58);float fine=noise(vWorld.xz*2.4+vec2(vWorld.y*.48,-vWorld.y*.37));base*=.91+.20*fine;}
      if(vMat==7.){roughness=max(.65,roughness);ao=mix(ao,1.,.2);}
      // Textured model materials, neutral texture multiplied by authored color.
      if(vMat==11.){roughness=max(.84,roughness);ao=mix(ao,1.,.17);}
      if(vMat==12.){roughness=clamp(roughness,.50,.90);}
      if(vMat==13.){metal=.88;roughness=clamp(roughness,.23,.57);}
      if(vMat==14.){metal=.86;roughness=clamp(roughness,.24,.58);}
      if(vMat==15.){roughness=clamp(roughness,.39,.78);}
    }else{
      // Camera-space tool materials: painted iron, brass, dark steel and leather.
      float mx=max(base.r,max(base.g,base.b)),mn=min(base.r,min(base.g,base.b)),sat=(mx-mn)/max(.01,mx);
      if(uView==1){float brass=smoothstep(.14,.37,base.r-base.b)*smoothstep(.53,.75,base.r)*smoothstep(.32,.53,base.g);
        float steel=(1.-smoothstep(.12,.34,sat))*smoothstep(.22,.55,mx);
        metal=clamp(max(brass*.88,steel*.70),0.,.92);roughness=mix(.73,.30,metal);
        if(base.g>base.r&&base.g>base.b)roughness=.43;
      }else if(vMat==-2.)roughness=.94;
    }
    vec3 L=uView==1?normalize(vec3(-.54,.80,-.30)):SUN;
    float nl=max(0.,dot(N,L)),hemi=.5+.5*N.y;
    float vis=uView==1?1.:shadowAt(vWorld,N,nl);
    vec3 H=normalize(L+V);float nh=max(0.,dot(N,H));float nv=max(.001,dot(N,V));
    // Correct color-space lighting; leave the painterly albedo intact.
    vec3 lin=pow(clamp(base,0.,1.),vec3(2.2));
    vec3 sky=mix(vec3(.26,.22,.17),vec3(.42,.51,.59),clamp(hemi,0.,1.));
    vec3 sunlight=vec3(1.38,1.11,.78)*(nl*(.10+.90*vis));
    float authored=mix(.76,1.15,clamp((vLight-.56)/.76,0.,1.));
    vec3 diffuse=lin*(sky*(.75+.25*ao)+sunlight)*authored;
    vec3 F0=mix(vec3(.035),lin,metal);float power=mix(72.,5.,roughness*roughness);
    vec3 spec=F0*pow(nh,power)*(1.-.48*roughness)*(nl*.66+.14)*(.25+.75*vis);
    // Cool rim/reflection on shaped metal without washing out the grip.
    float rim=pow(1.-nv,3.);
    if(uView==1){spec+=F0*.62*(.18+rim)*metal;diffuse+=lin*.09;}
    // Wide hemispherical reflections remain legible at oblique angles (no
    // expensive environment cubemap). Brushed metal receives a brighter
    // highlight band while the paint layer is dielectric.
    if(vMat==13.||vMat==14.){
      vec3 R=reflect(-V,N);float refl=.45+.55*smoothstep(-.45,.75,R.y);
      spec+=F0*metal*(.28*refl+.25*rim)*mix(vec3(.87,.85,.78),vec3(.92,1.,1.10),refl);
    }
    if(vMat==11.){diffuse+=lin*vec3(.21,.15,.095)*(rim*.48+max(0.,dot(-N,L))*.65)*(.6+.4*vis);}
    if(vMat==12.){spec+=vec3(.025)*rim*.20;}
    if(vMat==15.){spec+=vec3(.038)*pow(nh,36.)*(.3+.7*vis);}
    if(vMat==7.||vMat==-2.)diffuse+=lin*vec3(.17,.23,.07)*max(0.,dot(-N,L))*(.5+.5*vis);
    vec3 c=pow(clamp(diffuse*(1.-metal*.18)+spec,0.,1.3),vec3(1./2.2));
    if(uView==0){float f=smoothstep(38.,125.,vDist)*.74;c=mix(c,vec3(.68,.78,.76),f);}
    outColor=vec4(clamp(c,0.,1.),1.);
  }`;
  const skyV=`#version 300 es
  out vec2 uv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const skyF=`#version 300 es
  precision highp float;precision highp int;
  in vec2 uv;uniform vec2 uScale;uniform vec4 uRot;uniform float uTime;out vec4 outColor;
  float hash(vec2 x){vec3 p=fract(vec3(x.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  float fbm(vec2 p){float n=.52*noise(p);p=mat2(1.72,-.92,.92,1.72)*p;n+=.26*noise(p);p*=2.03;n+=.14*noise(p);p*=2.07;n+=.08*noise(p);return n;}
  void main(){
    vec2 a=(uv*2.-1.)/uScale;float z=uRot.w-a.y*uRot.z;
    vec3 d=normalize(vec3(a.x*uRot.y+z*uRot.x,a.y*uRot.w+uRot.z,z*uRot.y-a.x*uRot.x));
    float elev=max(0.,d.y),az=atan(d.x,d.z);
    vec3 c=mix(vec3(.84,.91,.94),vec3(.21,.48,.75),pow(clamp(elev,0.,1.),.68));
    float sun=max(0.,dot(d,normalize(vec3(-.73,.62,-.284))));c+=vec3(.23,.16,.065)*pow(sun,10.);c=mix(c,vec3(1.,.968,.85),smoothstep(.9988,.9998,sun));
    if(d.y>.025){
      vec2 p=d.xz/(d.y+.19)*2.8+vec2(uTime*.010,uTime*.004);
      float n=fbm(p),density=smoothstep(.45,.61,n)*smoothstep(.025,.12,d.y);
      float sunlight=clamp((n-fbm(p+vec2(-.12,-.075)))*2.9+.58,0.,1.);
      vec3 cloud=mix(vec3(.65,.72,.78),vec3(1.,.963,.84),sunlight);
      c=mix(c,cloud,density*.97);
    }
    for(int i=0;i<4;i++){float k=float(i),ridge=.15-k*.025+.042*sin(az*(3.+k*.7)+k*3.)+.017*sin(az*9.2+k*2.)+.006*sin(az*17.+k)+.006*noise(vec2(az*62.,k*3.));vec3 h=mix(vec3(.61,.74,.79),vec3(.35,.58,.40),k/3.);h*=.94+.09*noise(vec2(az*22.,d.y*51.+k*2.));if(d.y<ridge)c=mix(c,h,(1.-smoothstep(ridge-.003,ridge+.003,d.y)));}
    if(d.y<-.035)c=vec3(.48,.61,.41);outColor=vec4(clamp(c,0.,1.),1.);
  }`;
  const shadowV=`#version 300 es
  precision highp float;precision highp int;
  layout(location=0) in vec3 aPos;in float aMat;
  uniform mat4 uSunVP;uniform float uTime;
  void main(){vec3 p=aPos;float g=sin(uTime*1.55+p.x*.22+p.z*.36)+.34*sin(uTime*2.6+p.z*.71);
    if(aMat==7.){float a=clamp((p.y-1.0)*.020,0.,.20);p.x+=a*g;p.z+=a*.42*sin(uTime*1.22+p.x*.36);}
    else if(aMat==-2.){float a=pow(clamp(p.y/.42,0.,1.),1.6)*.055;p.x+=a*g;p.z+=a*.46*sin(uTime*2.0+p.x*.82);}
    else if(aMat==-3.){float a=.050*clamp(p.y,0.,3.0);p.x+=a*sin(uTime*3.25+p.z*5.0+p.y*1.3);p.z+=a*.53*sin(uTime*4.15+p.x*4.0);}
    gl_Position=uSunVP*vec4(p,1.);
  }`;
  const shadowF=`#version 300 es
  precision highp float;void main(){}`;
  const make=(v,f)=>{let p=gl.createProgram();for(let [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p};
  this.program=make(vert,frag);this.skyp=make(skyV,skyF);this.shadowp=make(shadowV,shadowF);this.skyvao=gl.createVertexArray();this.useSmoothNormals=true;
  this.loc={};for(let k of ['uScale','uRot','uEye','uView','uTex','uSurface','uHeight','uHeap','uShadow','uShadowInv','uSunVP','uMotion','uTime'])this.loc[k]=gl.getUniformLocation(this.program,k);
  this.skyLoc={uScale:gl.getUniformLocation(this.skyp,'uScale'),uRot:gl.getUniformLocation(this.skyp,'uRot'),uTime:gl.getUniformLocation(this.skyp,'uTime')};
  this.shadowLoc={uSunVP:gl.getUniformLocation(this.shadowp,'uSunVP'),uTime:gl.getUniformLocation(this.shadowp,'uTime')};
  this.sunVP=FarmWorldGPU.sunMatrix();this.shadowDirty=true;this.shadowTime=-100.;this.setupShadow();
  this.upload(materials);this.heightTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.heightTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,16,16,0,gl.RED,gl.FLOAT,new Float32Array(256));gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  if(gl.getError()!==gl.NO_ERROR)throw Error('GPU setup failed');
  canvas.parentNode.insertBefore(this.canvas,canvas);
 }
 // Orthographic sun projection. Light points toward front-left of the barns.
 static sunMatrix(){
  const S=norm(-.73029674,.62075223,-.2844),R=norm(S[2],0,-S[0]),U=norm(S[1]*R[2]-S[2]*R[1],S[2]*R[0]-S[0]*R[2],S[0]*R[1]-S[1]*R[0]);
  const center=[0,7,0],sx=1/51,sy=1/55,sz=-1/76;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  return new Float32Array([R[0]*sx,U[0]*sy,S[0]*sz,0,R[1]*sx,U[1]*sy,S[1]*sz,0,R[2]*sx,U[2]*sy,S[2]*sz,0,-dot(R,center)*sx,-dot(U,center)*sy,-dot(S,center)*sz,1]);
 }
 setupShadow(){
  const gl=this.gl;this.shadowSize=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches?1024:1536);
  const make=()=>{
    let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,this.shadowSize,this.shadowSize);
    for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    let fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);return[tex,fbo];
  };
  [this.shadowTex,this.shadowFbo]=make();[this.staticShadowTex,this.staticShadowFbo]=make();
  this.staticShadowDirty=true;this.staticShadowTime=-100;
 }
 upload(materials,surfaces){
  const gl=this.gl;
  const bank=(canvases,prev,fallback)=>{
    let list=canvases&&canvases.length===materials.length?canvases:null,size=list?list[0].width:1,levels=Math.floor(Math.log2(size))+1;
    if(prev)gl.deleteTexture(prev);let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,levels,gl.RGBA8,size,size,materials.length);
    for(let i=0;i<materials.length;i++){
      let bytes=list?list[i].getContext('2d').getImageData(0,0,size,size).data:new Uint8Array(fallback);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    }
    if(levels>1)gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,levels>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
    // Trilinear mips are core WebGL2. Avoid optional anisotropy on 2-D array
    // targets: some Safari/ANGLE combinations reject the extension parameter.
    return tex;
  };
  this.texture=bank(materials,this.texture,[255,255,255,255]);
  this.surfaceTex=bank(surfaces,this.surfaceTex,[128,128,255,194]);
 }
 // Static shadows are reused; dynamic pile/helper changes invalidate the map.
 renderShadow(time){
  const gl=this.gl,staticDue=this.staticShadowDirty||time-this.staticShadowTime>2.2;
  if(!(this.shadowDirty||staticDue)||time-this.shadowTime<.085)return;
  this.shadowTime=time;this.shadowDirty=false;
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.viewport(0,0,this.shadowSize,this.shadowSize);
  gl.colorMask(false,false,false,false);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.05,1.5);
  gl.clearDepth(1.);gl.useProgram(this.shadowp);gl.uniformMatrix4fv(this.shadowLoc.uSunVP,false,this.sunVP);gl.uniform1f(this.shadowLoc.uTime,time);
  if(staticDue){
    // Bake scenery depth once (and tiny foliage sway only every 2.2s).
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.staticShadowFbo);gl.clear(gl.DEPTH_BUFFER_BIT);
    let b=this.buffers.static;if(b?.count){gl.bindVertexArray(b.shadowVao);gl.drawArrays(gl.TRIANGLES,0,b.count);}
    this.staticShadowDirty=false;this.staticShadowTime=time;
  }
  // Copy retained scenery depth, then update only the harvested pile and actual
  // helpers. Avoid drawing the detailed farm and orchard 10 times per second.
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.staticShadowFbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.shadowFbo);
  gl.blitFramebuffer(0,0,this.shadowSize,this.shadowSize,0,0,this.shadowSize,this.shadowSize,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFbo);
  for(let name of ['pile','helpers']){let b=this.buffers[name];if(b?.count){gl.bindVertexArray(b.shadowVao);gl.drawArrays(gl.TRIANGLES,0,b.count)}}
  gl.disable(gl.POLYGON_OFFSET_FILL);gl.colorMask(true,true,true,true);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
 }
 updateHeap(s){const gl=this.gl;gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.heightTex);let h=Float32Array.from(s.pile,(_,i)=>Hay.height(s,i));gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,Hay.N,Hay.N,gl.RED,gl.FLOAT,h);gl.activeTexture(gl.TEXTURE0)}
 // Mesh format remains XYZ UV M RGB L (10 floats) for the CPU renderer.
 // The GPU additionally owns a small normal-only buffer for articulated
 // curved models; no changes to the fake gl.pack path or public mesh API.
 mesh(name,faces,usage){
  const gl=this.gl,p=this.program,gpu=!!this.useSmoothNormals,smooth=gpu&&(name==='tool'||name==='helpers');
  let b=this.buffers[name];
  if(!b){
    b=this.buffers[name]={vao:gl.createVertexArray(),buffer:gl.createBuffer(),count:0};
    gl.bindVertexArray(b.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);
    for(let [key,size,off] of [['aPos',3,0],['aUV',2,3],['aMat',1,5],['aColor',3,6],['aLight',1,9]]){let a=gl.getAttribLocation(p,key);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,40,off*4);}
    if(smooth){b.normalBuffer=gl.createBuffer();let a=gl.getAttribLocation(p,'aNormal');gl.bindBuffer(gl.ARRAY_BUFFER,b.normalBuffer);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,12,0);}
    if(gpu&&name!=='tool'&&name!=='effects'){b.shadowVao=gl.createVertexArray();gl.bindVertexArray(b.shadowVao);gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);let ap=gl.getAttribLocation(this.shadowp,'aPos'),am=gl.getAttribLocation(this.shadowp,'aMat');gl.enableVertexAttribArray(ap);gl.vertexAttribPointer(ap,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(am);gl.vertexAttribPointer(am,1,gl.FLOAT,false,40,20);}
  }
  let ct=0,shapeHash=0;for(let f of faces){ct+=Math.max(0,f.v.length-2)*3;if(smooth){let part=f.part||'';shapeHash=Math.imul(shapeHash,31)+f.v.length*73+part.length*19+(part.charCodeAt(0)||0)+(part.charCodeAt(part.length-1)||0);}}
  let ar=gpu?(b.mainScratch&&b.mainScratch.length===ct*10?b.mainScratch:(b.mainScratch=new Float32Array(ct*10))):new Float32Array(ct*10);
  let nr=smooth?(b.normalScratch&&b.normalScratch.length===ct*3?b.normalScratch:(b.normalScratch=new Float32Array(ct*3))):null,pos=0,np=0,top=null,fn=null;
  if(smooth){
    // Reuse topology and vertex-sharing tables while the same articulated
    // mesh animates. Different tools or changed helper population rebuild.
    let signature=faces.length+':'+ct+':'+shapeHash+':'+(faces[0]?.part||'')+':'+(faces[faces.length-1]?.part||'');
    if(!b.topology||b.topology.signature!==signature){
      let shared=new Map(),groups=[];
      for(let fi=0;fi<faces.length;fi++){
        let f=faces[fi];groups[fi]=f.v.map(q=>{
          let id=Math.round(q[0]*1000)+','+Math.round(q[1]*1000)+','+Math.round(q[2]*1000)+':'+(f.part||'');
          let list=shared.get(id);if(!list)shared.set(id,list=[]);list.push(fi);return list;
        });
      }
      b.topology={signature,groups};
    }
    top=b.topology.groups;fn=b.faceNormals?.length===faces.length*3?b.faceNormals:(b.faceNormals=new Float32Array(faces.length*3));
    for(let fi=0;fi<faces.length;fi++){
      let v=faces[fi].v,nx=0,ny=0,nz=0;
      for(let j=1;j<v.length-1;j++){
        let a=v[0],b=v[j],c=v[j+1],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2];
        nx+=y*Z-z*Y;ny+=z*X-x*Z;nz+=x*Y-y*X;
      }
      let d=Math.hypot(nx,ny,nz)||1;fn[fi*3]=nx/d;fn[fi*3+1]=ny/d;fn[fi*3+2]=nz/d;
    }
  }
  for(let fi=0;fi<faces.length;fi++){
    let f=faces[fi],v=f.v;if(v.length<3)continue;
    let mat=f.mat??-1,rgb=f.rgb||cRGB(f.color),l=f.light??1,uv=null;
    // No normal-map/UV work for untextured moving models or particle quads.
    if(mat>=0){
      let tile=FarmArt.specs[mat]?.tile||1,e=v[1].map((x,i)=>x-v[0][i]),h=v[v.length-1].map((x,i)=>x-v[0][i]),u=norm(...e),n=norm(e[1]*h[2]-e[2]*h[1],e[2]*h[0]-e[0]*h[2],e[0]*h[1]-e[1]*h[0]),vv=norm(n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]);
      uv=f.uv||v.map(q=>{
        if(mat===2||mat===3||mat===1&&Math.abs(n[1])>.65)return[q[0]/tile,q[2]/tile];
        if((mat===4||mat===9)&&Math.abs(n[1])<.45){
          let horizontal=Math.abs(n[0])>Math.abs(n[2])?q[2]:q[0];return[horizontal/tile,q[1]/tile];
        }
        let d=q.map((x,i)=>x-v[0][i]);return[(d[0]*u[0]+d[1]*u[1]+d[2]*u[2])/tile,(d[0]*vv[0]+d[1]*vv[1]+d[2]*vv[2])/tile];
      });
    }
    let vn=null;
    if(smooth){
      let nx=fn[fi*3],ny=fn[fi*3+1],nz=fn[fi*3+2],groups=top[fi];
      vn=v.map((q,j)=>{
        let ax=0,ay=0,az=0,list=groups?.[j]||[fi];
        for(let k of list){
          let x=fn[k*3],y=fn[k*3+1],z=fn[k*3+2],d=nx*x+ny*y+nz*z;
          if(d>.50){ax+=x*d;ay+=y*d;az+=z*d;}
        }
        let d=Math.hypot(ax,ay,az)||1;return[ax/d,ay/d,az/d];
      });
    }
    for(let i=1;i<v.length-1;i++)for(let k of [0,i,i+1]){
      let q=v[k];ar[pos++]=q[0];ar[pos++]=q[1];ar[pos++]=q[2];ar[pos++]=uv?uv[k][0]:0;ar[pos++]=uv?uv[k][1]:0;ar[pos++]=mat;ar[pos++]=rgb[0];ar[pos++]=rgb[1];ar[pos++]=rgb[2];ar[pos++]=l;
      if(nr){let g=vn[k];nr[np++]=g[0];nr[np++]=g[1];nr[np++]=g[2];}
    }
  }
  gl.bindVertexArray(b.vao);
  if(nr){gl.bindBuffer(gl.ARRAY_BUFFER,b.normalBuffer);gl.bufferData(gl.ARRAY_BUFFER,nr,usage||gl.DYNAMIC_DRAW);}
  // Main buffer must be last upload for the CPU's fake GL recorder.
  gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);gl.bufferData(gl.ARRAY_BUFFER,ar,usage||gl.DYNAMIC_DRAW);b.count=pos/10;this.rebuilds++;
  if(gpu&&b.shadowVao){this.shadowDirty=true;if(name==='static')this.staticShadowDirty=true;}
 }
 draw(view,p,s,w,h,f,time){
  let gl=this.gl;if(this.lost||gl.isContextLost())throw Error('context lost');
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  this.renderShadow(time);
  gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.useProgram(this.skyp);gl.bindVertexArray(this.skyvao);gl.uniform2f(this.skyLoc.uScale,2*f/w,2*f/h);gl.uniform4f(this.skyLoc.uRot,view.sy,view.cy,view.sp,view.cp);gl.uniform1f(this.skyLoc.uTime,time);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(this.program);let L=this.loc;
  gl.uniform2f(L.uScale,2*f/w,2*f/h);gl.uniform4f(L.uRot,view.sy,view.cy,view.sp,view.cp);gl.uniform3fv(L.uEye,view.eye);gl.uniform1i(L.uView,0);gl.uniform1f(L.uHeap,Hay.N*Hay.CELL*.46*Math.sqrt(s.remaining/Hay.TOTAL));gl.uniform1f(L.uTime,time);
  gl.uniformMatrix4fv(L.uSunVP,false,this.sunVP);gl.uniform1f(L.uShadowInv,1/this.shadowSize);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.texture);gl.uniform1i(L.uTex,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.heightTex);gl.uniform1i(L.uHeight,1);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.surfaceTex);gl.uniform1i(L.uSurface,2);
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.uniform1i(L.uShadow,3);
  gl.activeTexture(gl.TEXTURE0);gl.uniform2f(L.uMotion,0,0);
  for(let name of ['static','pile','helpers','effects']){let b=this.buffers[name];if(b?.count){gl.bindVertexArray(b.vao);gl.drawArrays(gl.TRIANGLES,0,b.count)}}
  let tool=this.buffers.tool;if(tool?.count){gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1i(L.uView,1);gl.uniform2f(L.uMotion,0,0);gl.bindVertexArray(tool.vao);gl.drawArrays(gl.TRIANGLES,0,tool.count)}
 }
 dispose(){const gl=this.gl;try{for(let b of Object.values(this.buffers)){for(let key of ['buffer','normalBuffer'])if(b[key])gl.deleteBuffer(b[key]);for(let key of ['vao','shadowVao'])if(b[key])gl.deleteVertexArray(b[key]);}
    for(let tex of [this.texture,this.surfaceTex,this.heightTex,this.shadowTex,this.staticShadowTex])if(tex)gl.deleteTexture(tex);for(let fbo of [this.shadowFbo,this.staticShadowFbo])if(fbo)gl.deleteFramebuffer(fbo);
    for(let program of [this.program,this.skyp,this.shadowp])if(program)gl.deleteProgram(program);if(this.skyvao)gl.deleteVertexArray(this.skyvao);
  }catch{}this.canvas.remove()}
}
