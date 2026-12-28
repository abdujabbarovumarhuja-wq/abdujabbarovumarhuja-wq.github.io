'use strict';
/*
 * HAYWIRE — the hero straw stack, for Babylon.js.
 * Authoritative mass, height, and collision remain Hay.engine's 16 x 16 field.
 * These are decorative PBR mesh instances, never an independent simulation.
 */
class BabylonHayHeap {
  constructor(scene, shadow, materials={}) {
    this.scene=scene; this.shadow=shadow; this.options=materials||{}; this.revision=0;
    this.cellHeights=new Array(Hay.N*Hay.N).fill(0);
    this.records=[]; this.ownedMeshes=[]; this.ownedMaterials=[]; this.ownedTextures=[];
    this.stats={cells:0,bales:0,loose:0,near:0,far:0,trianglesApprox:0,rebuilds:0,maxHeight:0,remaining:0};
    this.lastSeed=null; this.lastMass=-1; this.lastBuild=-Infinity; this.lastLod=-Infinity; this.lastCam=null;
    this.buckets={};
    const B=BABYLON;
    // Three tones mimic shaded, fresh and sun-bleached fibres. All share one texture set.
    const tex={};
    if(!this.options.heapSkipTextures) for(const type of ['compressed','loose']){
      const m=(kind,linear)=>{
        const t=new B.Texture('assets/heap/'+type+'-'+kind+(kind==='albedo'?'.jpg':'.png')+'?v=10',scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
        t.wrapU=B.Texture.WRAP_ADDRESSMODE;t.wrapV=B.Texture.WRAP_ADDRESSMODE;
        t.anisotropicFilteringLevel=8;t.gammaSpace=!linear;this.ownedTextures.push(t);return t;
      };
      tex[type]={albedo:m('albedo',false),normal:m('normal',true),orm:m('orm',true)};
    }
    const color=(r,g,b)=>new B.Color3(r,g,b);
    const pbr=(name,type,tint)=>{
      const mat=new B.PBRMaterial(name,scene);
      mat.albedoColor=color(...tint);mat.metallic=0;mat.roughness=.98;
      mat.environmentIntensity=.74;mat.directIntensity=1;mat.specularIntensity=.31;
      mat.ambientColor=color(.12,.10,.06);
      if(tex[type]){
        mat.albedoTexture=tex[type].albedo;mat.bumpTexture=tex[type].normal;
        mat.bumpTexture.level=1.0;
        // glTF-like ORM: AO in R, roughness in G, zero metalness in B.
        mat.metallicTexture=tex[type].orm;
        mat.useAmbientOcclusionFromMetallicTextureRed=true;
        mat.useRoughnessFromMetallicTextureGreen=true;
        mat.useRoughnessFromMetallicTextureAlpha=false;
        mat.useMetallnessFromMetallicTextureBlue=true;
        mat.useRadianceOverAlpha=false;
      }
      mat.backFaceCulling=false; this.ownedMaterials.push(mat);return mat;
    };
    const bales=[pbr('Hay compressed honey','compressed',[1.0,.97,.88]),pbr('Hay compressed sunlit','compressed',[1.12,1.06,.94]),pbr('Hay compressed amber','compressed',[.91,.83,.69])];
    const loose=pbr('Hay loose crown','loose',[1.05,.98,.84]);
    const straw=new B.StandardMaterial('Individual layered straw fibres',scene);
    straw.diffuseColor=color(1.0,.94,.82);straw.specularColor=color(.18,.13,.065);
    straw.specularPower=24;straw.ambientColor=color(.24,.18,.09);straw.backFaceCulling=false;
    this.ownedMaterials.push(straw);
    const rope=pbr('Natural hemp binding','', [.28,.16,.062]);
    rope.roughness=.91;rope.specularIntensity=.1;
    // All mesh variants created exactly once, then re-used through Babylon thin instances.
    for(let variant=0;variant<3;variant++){
      const g=this.makeBaleGeometry(13+variant*219);
      this.register('bale'+variant,g,bales[variant],true,true);
      // Different strand geometry for each body variant, so parallel stacks don't clone the same silhouette.
      this.register('near'+variant,this.makeFibres(913+variant*37,false,230,13+variant*219),straw,false,true);
      this.register('far'+variant,this.makeFibres(191+variant*83,false,62,13+variant*219),straw,false,true);
    }
    this.register('loose',this.makeLooseGeometry(),loose,true,true);
    this.register('looseNear',this.makeFibres(8421,true,300),straw,false,true);
    this.register('looseFar',this.makeFibres(8422,true,104),straw,false,true);
    for(let variant=0;variant<3;variant++)this.register('twine'+variant,this.makeTwine(13+variant*219),rope,false,true);
  }

  rand(seed) {
    let n=seed|0;return ()=>{n=Math.imul(n,1664525)+1013904223|0;let x=n;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;return (x>>>0)/4294967296;};
  }
  norm(v) {const l=Math.hypot(...v)||1;return v.map(x=>x/l);}
  add(a,b,k=1){return a.map((x,i)=>x+b[i]*k);}
  cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  meshData() {return {pos:[],idx:[],norm:[],uv:[],colors:[]};}
  push(g,p,n,uv,c=null){let i=g.pos.length/3;g.pos.push(...p);g.norm.push(...n);g.uv.push(...uv);if(c)g.colors.push(...c);return i;}
  register(name,data,material,cast,receive){
    const B=BABYLON,mesh=new B.Mesh('hay-heap-'+name,this.scene),vd=new B.VertexData();
    vd.positions=data.pos;vd.indices=data.idx;vd.normals=data.norm;
    vd.uvs=data.uv;
    if(data.colors.length===data.pos.length/3*4){vd.colors=data.colors;mesh.useVertexColors=true;}
    vd.applyToMesh(mesh,false);
    mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=receive;mesh.alwaysSelectAsActiveMesh=false;
    mesh.doNotSyncBoundingInfo=false;mesh.metadata={hayHeap:true,role:name};
    if(cast&&this.shadow?.addShadowCaster)this.shadow.addShadowCaster(mesh,false);
    mesh.setEnabled(false);
    this.buckets[name]={mesh,triangles:data.idx.length/3,transforms:[]};
    this.ownedMeshes.push(mesh);
  }

  // Curved corner and slightly wrinkled compression geometry.
  // Input is a point on the normalized box. Multiple material maps align to the long bale.
  surface(q,seed=13){
    const r=.143;
    const inner=q.map(v=>Math.max(-.5+r,Math.min(.5-r,v)));
    const d=q.map((v,i)=>v-inner[i]),n=this.norm(d);
    let p=inner.map((v,i)=>v+n[i]*r);
    // Smooth deterministic bulges, no cracks because every face uses the same position function.
    const wav=.026*Math.sin(q[0]*13+q[1]*5.7+q[2]*8.7+seed)+.014*Math.cos(q[0]*9.6-q[1]*12.1+q[2]*7.2+seed*.37);
    const comp=.018*Math.sin(22*q[0]+seed*.63)-.013*Math.cos(12*q[1]+seed);
    p=this.add(p,n,wav+comp*(.55+.45*Math.abs(n[1])));
    // Straw ends are never perfectly aligned; make each end slightly lobed.
    return {p,n};
  }
  makeBaleGeometry(seed) {
    const g=this.meshData();
    const vals=[-.5,-.43,-.23,0,.23,.43,.5];
    const faceDef=[
      {n:[1,0,0],u:[0,0,-1],v:[0,1,0]},{n:[-1,0,0],u:[0,0,1],v:[0,1,0]},
      {n:[0,1,0],u:[1,0,0],v:[0,0,-1]},{n:[0,-1,0],u:[1,0,0],v:[0,0,1]},
      {n:[0,0,1],u:[1,0,0],v:[0,1,0]},{n:[0,0,-1],u:[-1,0,0],v:[0,1,0]}
    ];
    for(let f=0;f<faceDef.length;f++){
      const {n,u,v}=faceDef[f],base=g.pos.length/3,w=vals.length;
      for(let j=0;j<w;j++)for(let i=0;i<w;i++){
        let q=this.add(this.add(n.map(x=>.5*x),u,vals[i]),v,vals[j]);
        const {p,n:normal}=this.surface(q,seed);
        // Main horizontal fibres along long side, vertical cut/end fibre pattern at ends.
        // Different scale on top and end prevents repeated squares.
        const a=vals[i]+.5,b=vals[j]+.5;
        const uv=(f<2)?[b*1.54,a*1.82]:[a*2.1,b*1.72];
        this.push(g,p,normal,uv);
      }
      // Babylon's left-handed convention is clockwise outward.
      for(let j=0;j<w-1;j++)for(let i=0;i<w-1;i++){
        const a=base+j*w+i,b=a+1,c=a+w,d=c+1;
        g.idx.push(a,c,b,b,c,d);
      }
    }
    return g;
  }

  // An irregular soft cap with a broad flat base and an arched, slightly lopsided top.
  looseAt(theta,k){
    const radial=Math.cos(k*Math.PI*.5),yt=Math.sin(k*Math.PI*.5);
    const baseR=.49*(1+.035*Math.sin(theta*3+.4)+.065*Math.sin(theta*5+2.1));
    const squeeze=v=>Math.sign(v)*Math.pow(Math.abs(v),.68);
    const x=squeeze(Math.cos(theta))*baseR*radial, z=squeeze(Math.sin(theta))*baseR*radial;
    // Near vertical exterior at bottom, bend softly across crown.
    const y=-.47+yt*.98+.025*Math.sin(theta*4+1.3)*Math.sin(k*Math.PI);
    const p=[x+(yt*.052),y,z-(yt*.023)];
    const n=this.norm([Math.cos(theta)*radial,.20+yt*.93,Math.sin(theta)*radial]);
    return {p,n};
  }
  makeLooseGeometry(){
    const g=this.meshData(),R=24,H=7;
    for(let j=0;j<=H;j++)for(let i=0;i<=R;i++){
      let theta=i/R*2*Math.PI,k=j/H;
      const {p,n}=this.looseAt(theta,k);
      this.push(g,p,n,[i/R*3.3,k*1.75]);
    }
    for(let j=0;j<H;j++)for(let i=0;i<R;i++){
      const a=j*(R+1)+i,b=a+1,c=a+R+1,d=c+1;g.idx.push(a,b,c,b,d,c);
    }
    return g;
  }

  // Small, tapered, curved double sided ribbons (.004–.025m thickness at world scale).
  // Actual geometry casts a real silhouette; no alpha billboards or PNGs.
  makeFibres(seed,loose,count,bodySeed=13){
    const rng=this.rand(seed),g=this.meshData(),dense=count>150;
    const tones=[[.68,.39,.13],[.96,.63,.25],[1.0,.77,.37],[.52,.27,.065],[.82,.54,.20],[1.0,.84,.45]];
    for(let k=0;k<count;k++){
      let p,n,t,fringe=false;
      if(loose){
        let a=rng()*Math.PI*2, h=.06+rng()*.84;({p,n}=this.looseAt(a,h));fringe=h<.55||rng()<.35;
        t=this.norm([Math.cos(a)*.60+(rng()-.5)*.9,-.39+rng()*.72,Math.sin(a)*.60+(rng()-.5)*.9]);
      } else {
        // More straw around shoulders and top edges. Avoid the invisible interior/bottom.
        let a=rng()*Math.PI*2,top=rng()<.30,face=(rng()*4)|0;
        fringe=k%3!==0;
        // Long straw grows in clusters on the uncompressed shoulder. The
        // intentionally uneven strands hang over seams instead of following
        // regular stacked-box edges.
        if(fringe){top=false;face=Math.floor(k/(dense?7:3))%4;}
        let q;
        if(top){q=[(rng()-.5)*.99,.5,(rng()-.5)*.99];}
        else {
          let y=fringe?.37+rng()*.13:(rng()-.5)*.99;if(!fringe&&rng()<.34)y=(rng()<.5?-1:1)*(.37+rng()*.13);
          const group=Math.floor(k/(dense?7:3)),centers=[-.43,-.18,.14,.37],c=fringe?centers[(Math.floor(group/4)+(seed%4)+face)%4]+(rng()-.5)*.19:(rng()-.5);
          if(face===0)q=[.5,y,c];
          else if(face===1)q=[-.5,y,c];
          else if(face===2)q=[c,y,.5];
          else q=[c,y,-.5];
        }
        ({p,n}=this.surface(q,bodySeed));
        // Material effect: horizontal compressed threads mixed with loose downward pieces.
        if(top)t=this.norm([Math.cos(a),-.10+rng()*.32,Math.sin(a)]);
        else if(fringe)t=this.norm([Math.abs(n[0])>.5?.15:(rng()-.5)*.65,-.83+rng()*.13,Math.abs(n[2])>.5?.15:(rng()-.5)*.65]);
        else if(Math.abs(n[0])>.65)t=this.norm([.09*(rng()-.5),-.18+(rng()-.5)*.77,Math.sin(a)]);
        else t=this.norm([Math.cos(a),rng()<.46?-.78:(rng()-.5)*.62,.09*(rng()-.5)]);
      }
      p=this.add(p,n,.003+rng()*.006);
      const len=fringe?(.090+Math.pow(rng(),.8)*.24+(loose?.04:0)):(.032+Math.pow(rng(),1.4)*.13+(loose?.02:0));
      const w=fringe?(dense?.0030:.0043)+rng()*.0041:.0018+rng()*.0031;
      let tangent=this.norm(this.add(t,n,.18+rng()*.62));
      let mid=this.add(this.add(p,tangent,len*.52),n,len*(fringe?.13+rng()*.25:.09+rng()*.13));
      let end=this.add(this.add(p,tangent,len),[0,-1,0],len*(loose?.14:.19)*rng());
      end=this.add(end,n,len*(.08+rng()*.1));
      let side=this.norm(this.cross(tangent,n));if(Math.hypot(...side)<.5)side=this.norm(this.cross(tangent,[0,1,0]));
      if(Math.hypot(...side)<.5)side=[1,0,0];
      let nn=this.norm(this.cross(side,tangent));
      let tone=tones[(rng()*tones.length)|0],brightness=.76+rng()*.25;
      let col=tone.map(v=>Math.min(1,v*brightness)).concat(1);
      const pp=[this.add(p,side,-w),this.add(p,side,w),this.add(mid,side,-w*.62),this.add(mid,side,w*.62),end];
      const j=g.pos.length/3;
      for(let l=0;l<pp.length;l++)this.push(g,pp[l],nn,[l%2,l<2?0:l<4?.55:1],col);
      g.idx.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4);
      // On the outskirts, add a separate narrow folded facet for naturally changing highlights.
      if(k%9===0){
        let j2=g.pos.length/3,ss=this.norm(this.cross(tangent,side)),nn2=this.norm(this.cross(ss,tangent));
        this.push(g,this.add(p,ss,-w*.7),nn2,[0,0],col);
        this.push(g,this.add(p,ss,w*.7),nn2,[1,0],col);
        this.push(g,end,nn2,[.5,1],col);g.idx.push(j2,j2+1,j2+2);
      }
    }
    return g;
  }

  makeTwine(seed){
    const g=this.meshData(), R=18,S=4;
    // 2 hemp loops. Their profile hugs rounded compressed bale.
    for(const x of [-.235,.235]){
      let points=[];
      for(let j=0;j<=R;j++){
        const a=j/R*Math.PI*2, dy=Math.sin(a),dz=Math.cos(a);
        let k=.5/Math.max(Math.abs(dy),Math.abs(dz));
        let {p,n}=this.surface([x,dy*k,dz*k],seed);
        p=this.add(p,n,.017);p[0]+=.008*Math.sin(a*4+x*11);points.push({p,n});
      }
      let base=g.pos.length/3;
      for(let j=0;j<=R;j++){
        const pt=points[j],a=.0065+.0012*Math.sin(j*2.2);
        for(let i=0;i<=S;i++){
          const th=i/S*Math.PI*2,n=[Math.cos(th),pt.n[1]*Math.sin(th),pt.n[2]*Math.sin(th)];
          this.push(g,this.add(pt.p,n,a),n,[i/S,j/R*5]);
        }
      }
      for(let j=0;j<R;j++)for(let i=0;i<S;i++){
        const a=base+j*(S+1)+i,b=a+1,c=a+S+1,d=c+1;g.idx.push(a,b,c,b,d,c);
      }
    }
    return g;
  }

  cellHeight(i){return i>=0&&i<this.cellHeights.length?this.cellHeights[i]:0;}
  neighbours(i){
    const N=Hay.N,x=i%N,z=Math.floor(i/N),ns=[];
    if(x>0)ns.push(i-1);else ns.push(-1);if(x<N-1)ns.push(i+1);else ns.push(-1);
    if(z>0)ns.push(i-N);else ns.push(-1);if(z<N-1)ns.push(i+N);else ns.push(-1);return ns;
  }
  rebuildRecords(s,time) {
    const N=Hay.N,h=this.cellHeights=s.pile.map((_,i)=>Hay.height(s,i)),max=Math.max(0,...h);
    const hsh=(i,l,f=1)=>Hay.hash(s.seed+i*9173+l*781+f*51237);
    const isExposed=(i,top)=>h[i]<=top+.09||this.neighbours(i).some(k=>this.cellHeight(k)<top-.22);
    let records=[],bottom=0,level=0;
    while(bottom<max+.03&&level<22){
      const thick=[2.74,2.38,2.85,2.48,2.92,2.62,2.78][level%7];
      const cap=bottom+thick,used=new Set();
      // Brickwork across alternating axes, irregular singletons interrupt long seams.
      const alongZ=(level%3===1),offset=level%2;
      for(let i=0;i<h.length;i++){
        if(used.has(i)||h[i]<=bottom+.025)continue;
        used.add(i);
        const x=i%N,z=Math.floor(i/N),top=Math.min(h[i],cap);
        let j=-1,pairTop=top;
        const stride=alongZ?N:1, coord=alongZ?z:x;
        const k=(coord+offset)%2===0?i+stride:-1;
        if(k>=0&&coord<N-1&&k<h.length&&!used.has(k)&&h[k]>bottom+.8&&top>bottom+1.1){
          let T=Math.min(h[k],cap);
          // Preserve collision surface: merge only bales whose matching visible height agrees.
          // Cap at the lesser cell height, keep any real small step as its own topping.
          if(Math.abs(T-top)<.13&&hsh(i,level,2)>.19){j=k;used.add(k);pairTop=Math.min(T,top);}
        }
        const exposed=isExposed(i,pairTop)||(j>=0&&isExposed(j,pairTop));
        if(!exposed)continue;
        const xx=(Hay.cx(i)+(j>=0?Hay.cx(j):Hay.cx(i)))*.5,zz=(Hay.cz(i)+(j>=0?Hay.cz(j):Hay.cz(i)))*.5;
        let hh=pairTop-bottom;if(hh<.034)continue;
        const isTop=(Math.abs(h[i]-top)<.10)&&(j<0||Math.abs(h[j]-pairTop)<.13);
        const tallest=this.neighbours(i).every(k=>this.cellHeight(k)<=h[i]+.20);
        const crown=isTop&&(hh<.72||(j<0&&top>max-1.4)||(tallest&&top>max-3.5&&hsh(i,level,6)>.23&&j<0));
        let yaw=(j>=0?(alongZ?Math.PI*.5:0):(hsh(i,level,3)<.51?Math.PI*.5:0))+(hsh(i,level,4)-.5)*(j>=0?.11:.19);
        const width=(j>=0?Hay.CELL*2:Hay.CELL)*(.96+hsh(i,level,3)*.095), depth=Hay.CELL*(.96+hsh(i,level,5)*.095);
        const edge=crown?.97:1;
        records.push({x:xx+(hsh(i,level,8)-.5)*.20,y:bottom+hh*.5,z:zz+(hsh(i,level,9)-.5)*.19,sx:width*edge,sy:Math.max(.04,hh),sz:depth,yaw,
          tiltX:(hsh(i,level,11)-.5)*.075,tiltZ:(hsh(i,level,12)-.5)*.082,
          variant:hsh(i,level,10)>.80?2:hsh(i,level,10)>.43?0:1,
          loose:crown,twine:!crown&&hh>.70,i,j,bottom,top:pairTop});
        // A merged pair can differ by under .13. Represent the extra thickness as a little loose mat.
        if(j>=0){
          for(const k2 of [i,j]){
            let d=Math.min(h[k2],cap)-pairTop;
            if(d>.065&&isExposed(k2,pairTop+d)){
              records.push({x:Hay.cx(k2),y:pairTop+d*.5,z:Hay.cz(k2),sx:Hay.CELL*.99,sy:d,sz:Hay.CELL*.99,yaw:0,tiltX:0,tiltZ:0,variant:0,loose:true,twine:false,i:k2,j:-1,bottom:pairTop,top:pairTop+d});
            }
          }
        }
      }
      bottom=cap;level++;
    }
    // A last few stalks remain visibly identifiable on the ground, including
    // below the nominal .025m art threshold. Mass and collision are unchanged.
    for(let i=0;i<h.length;i++)if(h[i]>0&&h[i]<=.025){
      const scale=.27+.38*Math.sqrt(h[i]/.025),visH=.038+.022*Math.sqrt(h[i]/.025);
      records.push({x:Hay.cx(i),y:visH*.5,z:Hay.cz(i),sx:scale,sy:visH,sz:scale*.78,yaw:hsh(i,0,12)*Math.PI,tiltX:0,tiltZ:0,variant:0,loose:true,twine:false,i,j:-1,bottom:0,top:h[i]});
    }
    this.records=records;this.lastState=s;this.lastSeed=s.seed;this.lastMass=s.remaining;this.lastBuild=time;this.revision++;
    this.stats.cells=h.filter(v=>v>0).length;
    this.stats.remaining=s.remaining;this.stats.maxHeight=max;this.stats.rebuilds=this.revision;
  }

  update(s,p,time=0,quality='auto') {
    if(!s||!Array.isArray(s.pile)||!p)return;
    const changed=this.lastState!==s||this.lastSeed!==s.seed||this.lastMass!==s.remaining;
    // Coalesce micro-removals but respond to large harvest changes within a short visual frame budget.
    // On subsequent unchanged frames the Babylon scene draws existing buffers without CPU geometry work.
    const amountChanged=Math.abs((s.remaining??0)-this.lastMass);
    const elapsed=time-this.lastBuild;
    const refresh=this.lastState!==s||this.lastSeed!==s.seed||(changed&&(s.remaining===0||elapsed>.74||(elapsed>.22&&amountChanged>90)||(elapsed>.11&&amountChanged>=18000)));
    const cameraMoved=!this.lastCam||Math.hypot(p.x-this.lastCam.x,(p.y||0)-(this.lastCam.y||0),p.z-this.lastCam.z)>2.7;
    const eco=quality==='eco'||quality==='low'||quality?.quality==='eco',high=quality==='high'||quality?.quality==='high';
    const qid=eco?'eco':high?'high':'auto';
    if(refresh)this.rebuildRecords(s,time);
    if(!(refresh||this.lastQuality!==qid||(cameraMoved&&time-this.lastLod>.22)))return;
    this.lastCam={x:p.x,y:p.y||0,z:p.z};this.lastQuality=qid;this.lastLod=time;
    for(const b of Object.values(this.buckets))b.transforms=[];
    const B=BABYLON,M=B.Matrix,nearDist=eco?13:high?24:19;
    let bales=0,loose=0,near=0,far=0,tris=0;
    for(const r of this.records){
      const d=Math.hypot(r.x-p.x,r.z-p.z,((r.y-(p.y||0))*.75));
      if(d>90)continue;
      const Q=B.Quaternion.RotationYawPitchRoll(r.yaw,r.tiltX,r.tiltZ);
      const m=M.Compose(new B.Vector3(r.sx,r.sy,r.sz),Q,new B.Vector3(r.x,r.y,r.z));
      const a=Array.from(m.m);
      const A=r.loose?'loose':'bale'+r.variant;
      this.buckets[A].transforms.push(...a);tris+=this.buckets[A].triangles;
      if(r.loose)loose++;else bales++;
      if(r.twine&&d<(eco?30:47)){const k=this.buckets['twine'+r.variant];k.transforms.push(...a);tris+=k.triangles;}
      // Dense straw ends on close bales, representative fraying on the silhouette.
      const close=d<nearDist;
      if(d<60&&(!eco||d<37)){
        const f=r.loose?(close?'looseNear':'looseFar'):((close?'near':'far')+r.variant);
        this.buckets[f].transforms.push(...a);tris+=this.buckets[f].triangles;
        if(close)near++;else far++;
      }
    }
    for(const b of Object.values(this.buckets)){
      if(!b.transforms.length){b.mesh.setEnabled(false);b.mesh.thinInstanceCount=0;continue;}
      b.mesh.setEnabled(true);
      const a=new Float32Array(b.transforms);
      b.mesh.thinInstanceSetBuffer('matrix',a,16,true);
      b.mesh.thinInstanceCount=a.length/16;
      b.mesh.thinInstanceRefreshBoundingInfo(true);
    }
    Object.assign(this.stats,{bales,loose,near,far,trianglesApprox:tris});
  }

  dispose(){
    for(const m of this.ownedMeshes){if(this.shadow?.removeShadowCaster)this.shadow.removeShadowCaster(m,false);m.dispose(false,false);}
    for(const m of this.ownedMaterials)m.dispose(false,false);
    for(const t of this.ownedTextures)t.dispose();
    this.records=[];this.ownedMeshes=[];this.ownedMaterials=[];this.ownedTextures=[];
  }
}
if(typeof globalThis!=='undefined')globalThis.BabylonHayHeap=BabylonHayHeap;
