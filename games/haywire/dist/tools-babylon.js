// HAYWIRE: hand-authored articulated harvest implements.
// Babylon permanent mesh/transform hierarchies, PBR material maps, no billboards.
"use strict";
class BabylonFarmTools {
  constructor(scene,camera,materials={}) {
    this.scene=scene; this.camera=camera; this.roots=[]; this.rigs=[]; this.selected=-1; this.ownedMaterials=[]; this.toolMeshes=[]; this.serial=0; this.rigState={}; this.motors=[];
    this.B=BABYLON; this.V=(x=0,y=0,z=0)=>new this.B.Vector3(x,y,z);
    this.isNull=scene.getEngine() instanceof this.B.NullEngine;
    this.reviewTextures=materials?.reviewTextures===true;
    const M=this.M={};
    M.leather=this.mat('hide', '#6d573d',0,.76,'leather');
    M.leatherPad=this.mat('reinforced-hide','#9b7848',0,.74,'leather');
    M.darkHide=this.mat('dark-cuff','#443629',0,.82,'leather');
    M.stitch=this.mat('saddle-stitch','#c1a271',0,.8);
    M.sleeve=this.mat('sleeve','#526851',0,.88,'leather');
    M.wood=this.mat('oiled-ash','#c4a174',0,.47,'wood');
    M.darkWood=this.mat('walnut','#79553b',0,.55,'wood');
    M.steel=this.mat('forged-steel','#a5b5b8',.67,.37,'steel');
    M.darkSteel=this.mat('blackened-steel','#4b5a58',.67,.43,'steel');
    M.brass=this.mat('worn-brass','#cba456',.68,.4,'brass');
    M.brassDark=this.mat('aged-brass','#92683d',.67,.56,'brass');
    M.paint=this.mat('forest-enameled','#245c49',.10,.45,'paint');
    M.paintLight=this.mat('sage-painted','#4a8068',.10,.40,'paint');
    M.yellow=this.mat('ochre-enameled','#d7a93f',.12,.45,'paint');
    M.yellowDark=this.mat('ochre-trim','#936f27',.10,.5,'paint');
    M.rubber=this.mat('graphite-rubber','#232b28',0,.86,'leather');
    M.black=this.mat('deep-recess','#171d19',0,.82);
    M.glass=this.mat('instrument-glass','#93c8c2',.24,.17);
    M.amber=this.mat('power-amber','#ffbc3d',.03,.38); M.amber.emissiveColor=this.B.Color3.FromHexString('#e8a827').scale(.64);
    M.amberDim=this.mat('amber-unlit','#503820',.06,.62);
    M.greenLight=this.mat('detector-light','#9fe9b3',.05,.33); M.greenLight.emissiveColor=this.B.Color3.FromHexString('#6bffad').scale(.55);
    M.greenDim=this.mat('no-signal','#254b3b',.08,.7);
    M.warning=this.mat('warning-rust','#a44f33',.06,.72,'paint');
    for(let k=0;k<7;k++){
      let root=this.node('viewmodel-'+k,camera), pivot=this.node('articulation-'+k,root);
      root.setEnabled(false); this.roots.push(root); this.rigs.push({root,pivot,parts:{},motion:{}});
    }
    this.rigState.hand=this.makeHandTool(this.rigs[0]);
    this.makeFork(this.rigs[1]); this.makeRake(this.rigs[2]); this.makeVacuum(this.rigs[3]);
    this.makeMower(this.rigs[4]); this.makeHarvester(this.rigs[5]); this.makeDetector(this.rigs[6]);
    this.batchRigidMeshes();
    // Stable, local fill for PBR viewmodel. All world lights remain separate.
    const fill=new this.B.HemisphericLight('viewmodel-soft-fill',this.V(-.5,.8,-.4),scene);
    fill.parent=camera; fill.diffuse=this.B.Color3.FromHexString('#ffefce'); fill.groundColor=this.B.Color3.FromHexString('#687a69'); fill.intensity=.56; fill.includedOnlyMeshes=this.toolMeshes;
    this.fill=fill;
    this.rigs.forEach(r=>r.root.setEnabled(false));
    // Render depth is cleared for camera-parented viewmodels, not painted HUD art.
    scene.setRenderingAutoClearDepthStencil(3,true,true,true);
  }
  // Group static siblings by rigid joint and material. Vertex positions remain
  // local to that joint; all animated child transforms stay independent.
  batchRigidMeshes(){
    let B=this.B, groups=new Map(), dynamic=new Set(), joints=new Set();
    for(let k=0;k<this.rigs.length;k++){
      const r=this.rigs[k],p=r.parts;joints.add(r.root);joints.add(r.pivot);
      for(const key of ['powerGlow','indicator'])if(p[key])dynamic.add(p[key]);for(const b of (p.bars||[]))dynamic.add(b);
      for(const key of ['fan','intake','throat','hose','needle','trigger','blade','handle','reel','steering','lever','coil'])if(p[key])joints.add(p[key]);
      for(const n of (p.wheels||[]))joints.add(n);for(const n of (p.dials||[]))joints.add(n);
      if(k===0&&p.hand){
        joints.add(p.hand.base);joints.add(p.hand.thumb);joints.add(p.hand.thumbTip);
        for(const f of p.hand.fingers){joints.add(f.p);joints.add(f.s);joints.add(f.d);}
      }
    }
    for(const mesh of this.toolMeshes){
      if(dynamic.has(mesh)||!mesh.parent)continue;
      let parent=mesh.parent;while(parent&&!joints.has(parent))parent=parent.parent;
      if(!parent)continue;
      const key=parent.uniqueId+':'+mesh.material.uniqueId;
      let g=groups.get(key);if(!g)groups.set(key,g={parent,material:mesh.material,meshes:[]});g.meshes.push(mesh);
    }
    // Capture transforms before detaching any geometry, including static nodes
    // such as a mirrored glove, a gauge bracket, or the rotated motor port.
    const all=[];
    for(const g of groups.values()){
      if(g.meshes.length<2)continue;
      g.parent.computeWorldMatrix(true);let inv=g.parent.getWorldMatrix().clone().invert();
      g.transforms=g.meshes.map(mesh=>{mesh.computeWorldMatrix(true);return mesh.getWorldMatrix().multiply(inv);});
      all.push(g);
    }
    const removed=new Set(),batches=[];
    for(const g of all){
      g.meshes.forEach((mesh,i)=>{
        mesh.parent=null;
        mesh.bakeTransformIntoVertices(g.transforms[i]);
        mesh.position.copyFromFloats(0,0,0);mesh.rotation.copyFromFloats(0,0,0);
        mesh.rotationQuaternion=null;mesh.scaling.copyFromFloats(1,1,1);mesh.computeWorldMatrix(true);
      });
      let joined=B.Mesh.MergeMeshes(g.meshes,true,true);
      if(!joined)throw new Error('Failed to batch rigid tool geometry: '+g.parent.name);
      joined.name=g.parent.name+' rigid batch '+g.material.name;joined.parent=g.parent;joined.material=g.material;
      joined.isPickable=false;joined.renderingGroupId=3;joined.receiveShadows=false;joined.alwaysSelectAsActiveMesh=true;
      batches.push(joined);for(const m of g.meshes)removed.add(m);
    }
    this.toolMeshes=this.toolMeshes.filter(m=>!removed.has(m)).concat(batches);
  }
  mat(name,hex,metal,rough,key){
    const B=this.B, mat=new B.PBRMaterial('tool-'+name,this.scene);
    mat.albedoColor=B.Color3.FromHexString(hex); mat.metallic=metal; mat.roughness=rough;
    mat.usePhysicalLightFalloff=false; mat.environmentIntensity=.85; mat.backFaceCulling=false; mat.maxSimultaneousLights=5;
    if(key&&(!this.isNull||this.reviewTextures)){
      const tex=(suffix,isLinear=false)=>{
        let t=new B.Texture('assets/tools/'+key+'-'+suffix+'?v=10',this.scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
        t.gammaSpace=!isLinear;t.anisotropicFilteringLevel=4;t.wrapU=t.wrapV=B.Texture.WRAP_ADDRESSMODE;return t;
      };
      mat.albedoTexture=tex('albedo.jpg');mat.bumpTexture=tex('normal.png',true);
      mat.bumpTexture.level=({wood:.38,leather:.36,steel:.30,brass:.31,paint:.34})[key]??.28;
      // Roughness and ambient map modulate direct physically based shading.
      const orm=tex('orm.jpg',true);
      mat.metallicTexture=orm;mat.useRoughnessFromMetallicTextureAlpha=false;mat.useRoughnessFromMetallicTextureGreen=true;mat.useMetallnessFromMetallicTextureBlue=true;mat.useAmbientOcclusionFromMetallicTextureRed=true;
      // In V10 the texture channels carry physical metalness and perceptual
      // roughness directly, so paint-chip alloy, polishing and tarnish remain
      // distinguishable rather than being damped by a constant multiplier.
      mat.metallic=key==='steel'||key==='brass'||key==='paint'?1:0;
      mat.roughness=1;
    }
    this.ownedMaterials.push(mat);return mat;
  }
  node(name,parent,xyz=null){
    const n=new this.B.TransformNode(name,this.scene); n.parent=parent;if(xyz)n.position.copyFromFloats(...xyz); return n;
  }
  finish(mesh,parent,mat,pos=null){
    mesh.parent=parent; if(pos)mesh.position.copyFromFloats(...pos); mesh.material=mat;
    mesh.renderingGroupId=3;mesh.receiveShadows=false;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
    this.toolMeshes.push(mesh);return mesh;
  }
  v(a){return this.V(...a)}
  mesh(name,parent,mat,positions,normals,uvs,indices,pos=null){
    const m=new this.B.Mesh(name,this.scene);
    const v=new this.B.VertexData();v.positions=positions;v.normals=normals;v.uvs=uvs;v.indices=indices;v.applyToMesh(m);
    return this.finish(m,parent,mat,pos);
  }
  // Real radius-beveled cuboid: sampled rounded edges/corners, explicit soft normals.
  rounded(name,parent,pos,size,r,mat){
    const dims=size.map(x=>x/2); r=Math.min(r,...dims.map(x=>x*.94));
    const P=[],N=[],U=[],I=[];
    const samples=h=>[-h,-h+r*.28,-h+r,0,h-r,h-r*.28,h].sort((a,b)=>a-b);
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const a=(axis+1)%3,b=(axis+2)%3,as=samples(dims[a]),bs=samples(dims[b]),offset=P.length/3;
      for(let j=0;j<bs.length;j++)for(let i=0;i<as.length;i++){
        let q=[0,0,0];q[axis]=sign*dims[axis];q[a]=as[i];q[b]=bs[j];
        const center=q.map((x,k)=>Math.max(-dims[k]+r,Math.min(dims[k]-r,x)));
        let diff=q.map((x,k)=>x-center[k]);const len=Math.hypot(...diff)||1;diff=diff.map(x=>x/len);
        P.push(...center.map((x,k)=>x+diff[k]*r));N.push(...diff);U.push(i/(as.length-1),j/(bs.length-1));
      }
      for(let j=0;j<bs.length-1;j++)for(let i=0;i<as.length-1;i++){
        const p=offset+j*as.length+i,q=p+1,t=p+as.length,u=t+1;
        if(sign===1)I.push(p,t,q,q,t,u);else I.push(p,q,t,q,u,t);
      }
    }
    return this.mesh(name,parent,mat,P,N,U,I,pos);
  }
  sphere(name,parent,pos,scale,mat,segments=20){
    const m=this.B.MeshBuilder.CreateSphere(name,{diameter:2,segments},this.scene);m.scaling.copyFromFloats(...scale);return this.finish(m,parent,mat,pos);
  }
  orientY(mesh,a,b){
    const B=this.B,v=this.v(b).subtract(this.v(a)),d=v.normalize(),y=this.V(0,1,0),dot=Math.max(-1,Math.min(1,B.Vector3.Dot(y,d)));
    if(dot>.99999)mesh.rotationQuaternion=B.Quaternion.Identity();
    else if(dot<-.99999)mesh.rotationQuaternion=B.Quaternion.RotationAxis(this.V(1,0,0),Math.PI);
    else mesh.rotationQuaternion=B.Quaternion.RotationAxis(B.Vector3.Cross(y,d).normalize(),Math.acos(dot));
    mesh.position=this.v(a).add(this.v(b)).scale(.5);
  }
  cyl(name,parent,a,b,rA,rB,mat,n=28){
    const height=this.v(b).subtract(this.v(a)).length();
    const mesh=this.B.MeshBuilder.CreateCylinder(name,{height,diameterBottom:rA*2,diameterTop:rB*2,tessellation:n,subdivisions:2},this.scene);
    this.finish(mesh,parent,mat);this.orientY(mesh,a,b);return mesh;
  }
  tube(name,parent,points,r,mat,n=12){
    const path=points.map(p=>this.v(p));
    const opts={path,tessellation:n,cap:this.B.Mesh.CAP_ALL,radius:typeof r==='function'?.02:r};
    if(typeof r==='function')opts.radiusFunction=r;
    return this.finish(this.B.MeshBuilder.CreateTube(name,opts,this.scene),parent,mat);
  }
  // Torus rotates its native ring plane around X (+Z faces viewer/front).
  torusZ(name,parent,pos,r,t,mat,n=40){
    const m=this.B.MeshBuilder.CreateTorus(name,{diameter:r*2,thickness:t,tessellation:n},this.scene);
    m.rotation.x=Math.PI/2;return this.finish(m,parent,mat,pos);
  }
  torusY(name,parent,pos,r,t,mat,n=40){
    return this.finish(this.B.MeshBuilder.CreateTorus(name,{diameter:r*2,thickness:t,tessellation:n},this.scene),parent,mat,pos);
  }
  torusX(name,parent,pos,r,t,mat,n=40){
    const m=this.B.MeshBuilder.CreateTorus(name,{diameter:r*2,thickness:t,tessellation:n},this.scene);
    m.rotation.z=Math.PI/2;return this.finish(m,parent,mat,pos);
  }
  latheZ(name,parent,pos,profile,mat,n=48){
    const shape=profile.map(([rad,z])=>this.V(rad,z,0));
    const mesh=this.B.MeshBuilder.CreateLathe(name,{shape,tessellation:n,closed:false,sideOrientation:this.B.Mesh.DOUBLESIDE},this.scene);
    mesh.rotation.x=Math.PI/2;return this.finish(mesh,parent,mat,pos);
  }
  boltZ(name,parent,x,y,z,r=.010,mat=this.M.steel){
    return this.cyl(name,parent,[x,y,z-.007],[x,y,z+.007],r,r,mat,6);
  }
  boltY(name,parent,x,y,z,r=.010,mat=this.M.steel){
    return this.cyl(name,parent,[x,y-.005,z],[x,y+.005,z],r,r,mat,6);
  }
  boltX(name,parent,x,y,z,r=.010,mat=this.M.steel){
    return this.cyl(name,parent,[x-.005,y,z],[x+.005,y,z],r,r,mat,6);
  }
  boltsZ(name,parent,z,r,count=8,boltR=.009,mat=this.M.steel){
    for(let i=0;i<count;i++){let a=i*Math.PI*2/count;this.boltZ(name+'-'+i,parent,Math.cos(a)*r,Math.sin(a)*r,z,boltR,mat)}
  }
  // Rounded leather glove: knuckle pads, cuffs, stitched seams. Fingers
  // retain separate joint nodes so both grip and open-hand animation are genuine.
  glove(name,parent,pos,rot=[0,0,0],grip=false,mirror=false){
    const M=this.M, base=this.node(name,parent,pos), B=this.B;
    base.rotation.copyFromFloats(...rot); if(mirror)base.scaling.x=-1;
    this.sphere(name+' palm',base,[0,0,.032],[.063,.035,.073],M.leather,24);
    this.sphere(name+' palm reinforcement',base,[0,.024,.026],[.053,.012,.056],M.leatherPad,20);
    this.rounded(name+' dorsal cuff',base,[0,.004,-.037],[.105,.073,.065],.021,M.darkHide);
    this.rounded(name+' wrist strap',base,[0,.039,-.036],[.093,.021,.037],.008,M.leatherPad);
    this.rounded(name+' buckle',base,[.034,.052,-.036],[.035,.008,.026],.004,M.brassDark);
    const fingers=[];
    const lengths=[.053,.064,.061,.047];
    for(let j=0;j<4;j++){
      let x=-.043+j*.028,l=lengths[j],sz=.0135-(j===0||j===3?.001:0);
      let p=this.node(name+' finger'+j+' MCP',base,[x,.005,.077]);
      let s=this.node(name+' finger'+j+' PIP',p,[0,0,l*.64]);
      let d=this.node(name+' finger'+j+' DIP',s,[0,0,l*.43]);
      this.sphere(name+' proximal '+j,p,[0,0,l*.29],[sz,sz*.89,l*.50],M.leather,16);
      this.sphere(name+' knuckle pad '+j,p,[0,sz*.69,l*.14],[sz*.83,sz*.36,l*.29],M.leatherPad,16);
      this.sphere(name+' middle '+j,s,[0,0,l*.15],[sz*.92,sz*.85,l*.29],M.leather,16);
      this.sphere(name+' tip '+j,d,[0,0,l*.07],[sz*.84,sz*.76,l*.23],M.leather,16);
      for(let k=0;k<2;k++)this.rounded(name+' seam '+j+'-'+k,p,[0,sz*.85,l*(.20+k*.16)],[sz*1.26,.003,.003],.001,M.stitch);
      fingers.push({p,s,d});
    }
    const thumb=this.node(name+' thumb CMC',base,[.053,-.004,.014]), thumbTip=this.node(name+' thumb IP',thumb,[0,0,.037]);
    thumb.rotation.y=.75;this.sphere(name+' thumb body',thumb,[0,0,.018],[.020,.017,.036],M.leather,20);
    this.sphere(name+' thumb tip',thumbTip,[0,0,.02],[.015,.015,.028],M.leather,16);
    // Fine tube following panel seams rather than disconnected decoration.
    this.tube(name+' side stitching',base,[[-.052,.016,-.025],[-.058,.021,.017],[-.052,.024,.057],[-.037,.023,.072]],.0017,M.stitch,6);
    this.tube(name+' thumb stitching',base,[[.041,.026,-.024],[.058,.023,.002],[.060,.017,.026]],.0016,M.stitch,6);
    this.poseGrip({fingers,thumb,thumbTip},grip?1:.08);
    return {base,fingers,thumb,thumbTip};
  }
  poseGrip(hand,amount){
    if(!hand)return;
    const grip=Math.max(0,Math.min(1,amount));
    hand.fingers.forEach((f,i)=>{
      f.p.rotation.x=.10+grip*(.91+i*.06); f.p.rotation.y=(i-1.5)*(.05-.045*grip);
      f.s.rotation.x=.16+grip*1.16;f.d.rotation.x=.12+grip*.66;
    });
    hand.thumb.rotation.y=.77-grip*.43;hand.thumb.rotation.x=.11+grip*.64;hand.thumbTip.rotation.x=.14+grip*.78;
  }
  arm(name,parent,handXYZ,side=1){
    const M=this.M, [x,y,z]=handXYZ, start=[x+side*.11,y-.23,z-.27], mid=[x+side*.045,y-.105,z-.10], to=[x,y-.002,z-.03];
    this.cyl(name+' outer cloth',parent,start,mid,.094,.071,M.sleeve,24);
    this.cyl(name+' glove cuff',parent,mid,to,.075,.055,M.darkHide,24);
    this.cyl(name+' band',parent,[x+side*.027,y-.071,z-.078],[x+side*.017,y-.048,z-.061],.072,.066,M.leatherPad,22);
    // Seam along the sleeve surface.
    this.tube(name+' stitched edge',parent,[[start[0]-.04,start[1]+.065,start[2]],[mid[0]-.035,mid[1]+.061,mid[2]],[to[0]-.020,to[1]+.052,to[2]]],.0023,M.stitch,6);
  }
  makeHandTool(r){
    const h=this.glove('gathering glove',r.pivot,[0,0,0],[-.12,-.10,-.17],false);
    this.arm('gathering forearm',r.pivot,[0,0,0]);r.parts.hand=h;
    return h;
  }
  makeFork(r){
    let p=r.pivot,M=this.M;
    // Long oiled hardwood shaft with wrapped grip and steel socket.
    this.cyl('fork ash shaft',p,[0,0,-.195],[0,0,.57],.023,.018,M.wood,28);
    this.cyl('fork handle butt',p,[0,0,-.208],[0,0,-.185],.030,.026,M.darkWood,24);
    this.cyl('fork socket',p,[0,0,.50],[0,0,.64],.029,.035,M.steel,28);
    this.cyl('fork ferrule ring',p,[0,0,.50],[0,0,.516],.036,.036,M.brassDark,28);
    const crown=this.node('forged head',p,[0,0,.635]);
    this.rounded('fork transverse forged bridge',crown,[0,0,.027],[.216,.040,.064],.017,M.steel);
    this.sphere('socket shoulder',crown,[0,0,-.005],[.047,.030,.045],M.darkSteel,18);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.061;
      let pts=[[x*.82,0,.032],[x,0,.078],[x*1.04,-.017,.15],[x*1.07,-.048,.227],[x*1.06,-.075,.265]];
      this.tube('hardened fork tine '+i,crown,pts,(n,d)=>[.014,.013,.010,.007,.002][Math.min(4,n)],M.steel,14);
      this.sphere('tine shoulder '+i,crown,pts[0],[.019,.019,.029],M.steel,16);
    }
    this.boltY('fork ferrule pin',p,0,.035,.57,.011,M.darkSteel);
    const h=this.glove('fork driving glove',p,[.032,-.035,-.015],[.48,-.43,-.28],true);r.parts.hand=h;this.arm('fork forearm',p,[.032,-.035,-.015]);
  }
  makeRake(r){
    let p=r.pivot,M=this.M;
    this.cyl('rake ash handle',p,[0,0,-.21],[0,0,.60],.023,.018,M.wood);
    this.cyl('rake grip cap',p,[0,0,-.22],[0,0,-.18],.028,.026,M.darkWood);
    this.cyl('rake collar',p,[0,0,.52],[0,0,.66],.025,.038,M.darkSteel);
    this.cyl('rake collar accent',p,[0,0,.54],[0,0,.557],.033,.033,M.brass);
    const fan=this.node('spring fan pivot',p,[0,0,.65]);r.parts.fan=fan;
    this.rounded('rake spring plate',fan,[0,0,.018],[.134,.034,.055],.013,M.steel);
    for(let i=0;i<13;i++){
      const u=(i-6)/6, ax=u*.18, bend=u*.014;
      this.tube('fan spring tine '+i,fan,[[u*.026,0,.022],[u*.09,-.004,.092],[ax,-.022,.188],[ax+bend,-.052,.255],[ax+bend*.93,-.082,.274]],(n,d)=>n<3?.0055:n===3?.0045:.0027,M.steel,10);
      if(i%2===0)this.boltY('riveted fan '+i,fan,u*.042,.020,.024,.0055,M.darkSteel);
    }
    this.tube('rake arcuate brace',fan,Array.from({length:13},(_,i)=>{let u=(i-6)/6;return[u*.138,-.013,.143+.019*Math.abs(u)]}),.007,M.darkSteel,10);
    const h=this.glove('rake driving glove',p,[.032,-.035,-.015],[.48,-.43,-.28],true);r.parts.hand=h;this.arm('rake forearm',p,[.032,-.035,-.015]);
  }
  makeVacuum(r){
    const p=r.pivot,M=this.M;
    // Heavy, worn painted metal pressure vessel with shoulders and bolted brass trim.
    this.latheZ('vortex enamel motor shell',p,[0,0,0],[[.015,-.24],[.095,-.24],[.145,-.218],[.166,-.168],[.173,-.10],[.169,.080],[.157,.135],[.116,.175],[.025,.181]],M.paint,52);
    this.torusZ('rear painted sealing edge',p,[0,0,-.216],.136,.026,M.darkSteel);
    this.torusZ('rear shoulder contour',p,[0,0,-.173],.160,.022,M.brass);
    this.torusZ('front brass shoulder',p,[0,0,.136],.148,.024,M.brass);
    this.torusZ('front gasket',p,[0,0,.157],.118,.018,M.rubber);
    this.cyl('rear motor cover',p,[0,0,-.252],[0,0,-.228],.097,.119,M.darkSteel,42);
    this.torusZ('rear cover bright rim',p,[0,0,-.253],.094,.017,M.steel);
    this.boltsZ('rear plate rivet',p,-.256,.076,6,.009,M.brass);
    this.cyl('rear mechanical plug',p,[0,0,-.281],[0,0,-.252],.052,.049,M.brassDark,36);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, rad=.161;
      const rail=this.rounded('shell exposed rib '+i,p,[Math.cos(a)*rad,Math.sin(a)*rad,-.025],[.030,.025,.190],.009,M.paintLight);
      rail.rotation.z=a-Math.PI/2;
    }
    // Camera-side turbine cap with concentric emissive ring, readable fan.
    const port=this.node('side turbine chamber',p,[-.167,-.012,-.045]);port.rotation.y=-Math.PI/2;
    this.cyl('side thick port frame',port,[0,0,-.018],[0,0,.04],.102,.108,M.brassDark,44);
    this.torusZ('side bevelled brass lip',port,[0,0,.05],.101,.022,M.brass);
    const powerGlow=this.torusZ('side amber power light',port,[0,0,.061],.077,.011,M.amberDim);r.parts.powerGlow=powerGlow;
    this.cyl('side turbine hollow shadow',port,[0,0,.044],[0,0,.052],.065,.065,M.black,32);
    const fan=this.node('side impeller',port,[0,0,.063]);
    this.cyl('impeller hub',fan,[0,0,-.009],[0,0,.015],.022,.022,M.steel);
    for(let j=0;j<7;j++){
      const a=2*Math.PI*j/7, blade=this.rounded('impeller blade '+j,fan,[Math.sin(a)*.043,Math.cos(a)*.043,0],[.021,.053,.009],.003,M.steel);blade.rotation.z=-a-.35;
    }
    this.boltsZ('side brass screws',port,.055,.099,6,.009,M.darkSteel);r.parts.fan=fan;
    // Intake throat bell is a hollow lathed double-wall metal shell.
    const throat=this.node('intake neck',p,[0,0,.165]);r.parts.throat=throat;
    this.cyl('intake connector',throat,[0,0,0],[0,0,.115],.104,.090,M.darkSteel,40);
    for(let i=0;i<5;i++)this.torusZ('neck corrugation '+i,throat,[0,0,.022+i*.021],.102-i*.002,.015,M.brassDark,36);
    this.latheZ('funnel hollow trumpet',throat,[0,0,.112],[[.090,0],[.093,.035],[.115,.073],[.150,.110],[.196,.155],[.206,.180],[.205,.198],[.184,.203],[.179,.185],[.168,.160],[.127,.111],[.100,.075],[.074,.035],[.072,0]],M.steel,52);
    this.torusZ('rolled intake outer edge',throat,[0,0,.306],.197,.021,M.darkSteel,52);
    this.torusZ('thin intake brass edge',throat,[0,0,.307],.185,.010,M.brass,48);
    this.cyl('nozzle dark inner seat',throat,[0,0,.108],[0,0,.122],.074,.074,M.black,36);
    const intake=this.node('intake spinning rotor',throat,[0,0,.157]);
    this.cyl('intake hub',intake,[0,0,-.016],[0,0,.02],.018,.018,M.brass);
    for(let j=0;j<6;j++){
      const a=2*Math.PI*j/6, blade=this.rounded('intake rotor blade '+j,intake,[Math.sin(a)*.046,Math.cos(a)*.046,0],[.027,.062,.014],.005,M.steel);blade.rotation.z=-a-.39;
    }r.parts.intake=intake;
    // Protective grab handle and visible leather/wood grip.
    const path=[[-.075,.116,-.13],[-.075,.232,-.11],[-.064,.255,-.065],[.062,.255,-.065],[.078,.232,-.11],[.078,.116,-.13]];
    this.tube('vaulted tool handle',p,path,.020,M.steel,16);
    this.cyl('wrapped walnut handle',p,[-.061,.255,-.065],[.061,.255,-.065],.033,.033,M.darkWood,26);
    for(let i=0;i<5;i++)this.cyl('wrap seam '+i,p,[-.052+i*.025,.255,-.065],[-.049+i*.025,.255,-.065],.034,.034,M.leather,24);
    this.rounded('handle flange left',p,[-.075,.145,-.13],[.075,.031,.071],.013,M.brass);
    this.rounded('handle flange right',p,[.075,.145,-.13],[.075,.031,.071],.013,M.brass);
    // Top meter: bevelled rim, dark face, needle pivot + miniature screws.
    const meter=this.node('vortex power gauge',p,[0,.178,.047]);meter.rotation.x=-Math.PI/2;
    this.cyl('meter bezel',meter,[0,0,-.008],[0,0,.009],.068,.068,M.brass,36);
    this.cyl('meter face glass',meter,[0,0,.009],[0,0,.014],.055,.055,M.black,36);
    for(let j=0;j<9;j++){let a=-2.1+j*.52;let tick=this.rounded('gauge tick '+j,meter,[Math.sin(a)*.044,Math.cos(a)*.044,.016],[.004,.012,.003],.001,M.amber);tick.rotation.z=-a}
    const needle=this.node('gauge needle pivot',meter,[0,0,.020]);this.rounded('gauge needle',needle,[0,.021,0],[.004,.043,.006],.002,M.amber);r.parts.needle=needle;
    this.cyl('needle bearing',meter,[0,0,.015],[0,0,.022],.010,.010,M.brass,16);
    // Bottom hose: real bent rubber path with repeated collars, linked to grip.
    const hose=this.node('lower flexible hose',p,[-.064,-.132,0]);r.parts.hose=hose;
    const hPoints=[[0,0,.095],[-.065,-.07,.064],[-.069,-.079,-.004],[-.038,-.059,-.097],[.014,-.010,-.175]];
    this.tube('vortex corrugated hose body',hose,hPoints,.028,M.rubber,18);
    for(let i=0;i<10;i++){let a=i/9,z=.095-a*.270, y=-Math.sin(a*Math.PI)*.068,x=-Math.sin(a*Math.PI)*.065;this.torusZ('hose ridge '+i,hose,[x,y,z],.027,.009,M.darkSteel,16)}
    this.rounded('rear pistol grip',p,[.044,-.095,-.223],[.079,.158,.084],.025,M.darkWood);
    this.rounded('trigger guard',p,[.044,-.104,-.165],[.061,.070,.041],.015,M.darkSteel);
    const trigger=this.node('spring trigger',p,[.044,-.095,-.175]);this.rounded('trigger paddle',trigger,[0,-.021,.006],[.024,.055,.018],.007,M.brass);r.parts.trigger=trigger;
    const h=this.glove('vacuum driving glove',p,[.093,-.148,-.198],[.72,-1.02,-.58],true);r.parts.hand=h;this.arm('vacuum forearm',p,[.093,-.148,-.198]);
  }
  wheel(name,parent,pos,r=.085,width=.045){
    const M=this.M,n=this.node(name,parent,pos);
    this.cyl(name+' rubber tread',n,[-width/2,0,0],[width/2,0,0],r,r,M.rubber,32);
    this.torusX(name+' side shoulder in',n,[-width*.48,0,0],r*.88,.017,M.darkSteel,28);
    this.torusX(name+' side shoulder out',n,[width*.48,0,0],r*.88,.017,M.darkSteel,28);
    this.cyl(name+' hub inner',n,[-width*.58,0,0],[width*.58,0,0],r*.58,r*.58,M.darkSteel,28);
    this.cyl(name+' bearing outer',n,[-width*.62,0,0],[width*.62,0,0],r*.34,r*.34,M.brass,18);
    for(let i=0;i<14;i++){const a=i*2*Math.PI/14,q=this.rounded(name+' lug '+i,n,[0,Math.cos(a)*r,Math.sin(a)*r],[width*.91,.014,.034],.005,M.rubber);q.rotation.x=a}
    return n;
  }
  makeMower(r){
    const p=r.pivot,M=this.M;
    this.rounded('mower painted deck',p,[0,0,.11],[.67,.090,.55],.055,M.yellow);
    this.rounded('mower lower metal lip',p,[0,-.043,.11],[.70,.032,.56],.014,M.darkSteel);
    this.rounded('mower front bumper',p,[0,.015,.391],[.64,.055,.065],.023,M.brassDark);
    this.rounded('mower front collection intake',p,[0,-.006,.377],[.49,.070,.027],.014,M.black);
    const blade=this.node('mower cutting rotor',p,[0,-.002,.345]);r.parts.blade=blade;
    this.cyl('rotor main axis',blade,[-.227,0,0],[.227,0,0],.020,.020,M.steel);
    for(let i=0;i<6;i++){
      let a=i*Math.PI/3,bar=this.rounded('mower rotor cutting bar '+i,blade,[0,Math.cos(a)*.031,Math.sin(a)*.031],[.425,.013,.034],.005,M.steel);bar.rotation.x=a;
    }
    for(let i=0;i<9;i++){let x=-.25+i*.0625;this.rounded('mower safety comb '+i,p,[x,-.025,.402],[.019,.036,.058],.008,M.yellowDark)}
    this.rounded('mower motor housing base',p,[0,.073,.08],[.335,.11,.257],.045,M.paint);
    this.rounded('mower motor rounded cover',p,[0,.157,.08],[.31,.12,.25],.044,M.paintLight);
    this.rounded('mower fuel tank',p,[0,.187,.026],[.215,.092,.17],.036,M.yellow);
    this.cyl('mower fuel cap',p,[.057,.228,.015],[.057,.255,.015],.032,.029,M.darkSteel,24);
    for(let i=0;i<7;i++)this.rounded('mower cooling vent '+i,p,[-.104+i*.034,.218,.129],[.017,.008,.075],.003,M.black);
    for(let x of [-.218,.218])for(let z of [-.026,.252])this.boltY('mower deck bolt',p,x,.057,z,.014,M.steel);
    r.parts.wheels=[];for(let x of [-.365,.365])for(let z of [-.070,.255])r.parts.wheels.push(this.wheel('mower wheel '+x+' '+z,p,[x,-.048,z],.077,.052));
    // U-frame handle moves under hands. Buttons mounted on center pad.
    const handle=this.node('mower control handle',p,[0,.02,-.145]);r.parts.handle=handle;
    for(let x of [-.19,.19])this.tube('mower upward frame '+x,handle,[[x,0,0],[x,.122,-.05],[x,.278,-.175],[x,.321,-.221]],.019,M.darkSteel,16);
    this.cyl('mower cross grip',handle,[-.195,.320,-.222],[.195,.320,-.222],.024,.024,M.rubber,26);
    for(let x of [-.192,.192])this.cyl('mower hand grip '+x,handle,[x-.041,.321,-.221],[x+.041,.321,-.221],.031,.031,M.leather,24);
    this.rounded('mower center control pad',handle,[0,.326,-.222],[.125,.037,.072],.015,M.darkSteel);
    const indicator=this.sphere('mower active light',handle,[.035,.347,-.222],[.011,.008,.011],M.amberDim,14);r.parts.indicator=indicator;
    this.rounded('mower red stop button',handle,[-.032,.348,-.222],[.025,.009,.028],.008,M.warning);
    r.parts.hands=[];for(let x of [-.188,.188]){let h=this.glove('mower glove '+x,handle,[x,.326,-.247],[.28,-Math.PI/2*(x<0?-1:1),-.16],true,x<0);h.base.scaling.scaleInPlace(.81);r.parts.hands.push(h);this.arm('mower sleeve '+x,handle,[x,.326,-.247],Math.sign(x))}
  }
  makeHarvester(r){
    const p=r.pivot,M=this.M;
    this.rounded('harvester yellow front hood',p,[0,-.016,.25],[.76,.115,.62],.054,M.yellow);
    this.rounded('harvester green side panel',p,[0,.031,.115],[.74,.066,.31],.026,M.paint);
    this.rounded('harvester engine hump',p,[0,.09,.295],[.39,.079,.228],.024,M.yellowDark);
    for(let i=0;i<7;i++)this.rounded('harvester hood vent '+i,p,[-.128+i*.042,.135,.291],[.021,.007,.111],.003,M.black);
    this.rounded('harvester lower cutter support',p,[0,-.050,.555],[.82,.085,.16],.025,M.darkSteel);
    this.rounded('harvester yellow cutter bezel',p,[0,-.031,.59],[.84,.069,.097],.021,M.yellow);
    const reel=this.node('harvester harvesting reel',p,[0,.067,.603]);r.parts.reel=reel;
    this.cyl('harvester reel axle',reel,[-.390,0,0],[.390,0,0],.026,.026,M.darkSteel);
    for(let x of [-.381,.381]){
      this.torusX('reel forged side rim '+x,reel,[x,0,0],.109,.015,M.steel,36);
      for(let i=0;i<5;i++){let a=i*2*Math.PI/5;this.cyl('reel radial spoke',reel,[x,0,0],[x,Math.cos(a)*.104,Math.sin(a)*.104],.009,.006,M.steel,12)}
    }
    for(let i=0;i<5;i++){
      let a=i*2*Math.PI/5, y=Math.cos(a)*.104,z=Math.sin(a)*.104;this.cyl('reel pickup bar '+i,reel,[-.378,y,z],[.378,y,z],.010,.010,M.darkSteel,14);
      for(let j=0;j<11;j++){let x=-.322+j*.0644;this.cyl('harvester curved steel tooth '+i+'-'+j,reel,[x,y,z],[x,Math.cos(a)*.145,Math.sin(a)*.145],.005,.0025,M.steel,8)}
    }
    for(let x of [-.415,.415]){
      this.rounded('harvester side reel bearing '+x,p,[x,.065,.563],[.05,.105,.14],.019,M.yellowDark);
      this.boltX('bearing cap',p,x*1.055,.065,.603,.039,M.steel);
    }
    r.parts.wheels=[this.wheel('harvester left',p,[-.41,-.081,.185],.113,.073),this.wheel('harvester right',p,[.41,-.081,.185],.113,.073)];
    // Cockpit: mechanically linked steering wheel, warm instrument dashboard,
    // twin levers. Sits lower in view, leaving the actual harvesting reel exposed.
    const cab=this.node('harvester driver console',p,[0,.016,-.10]);r.parts.cab=cab;
    this.rounded('harvester cockpit cowling',cab,[0,.020,-.015],[.68,.13,.26],.037,M.paint);
    this.rounded('harvester console instrument board',cab,[0,.084,-.011],[.58,.046,.175],.018,M.darkSteel);
    for(let i=0;i<3;i++){
      let x=-.178+i*.178, gauge=this.node('harvester inset dial '+i,cab,[x,.113,-.023]);gauge.rotation.x=-Math.PI/2;
      this.cyl('dial rim '+i,gauge,[0,0,-.006],[0,0,.009],.047,.047,M.brass,28);
      this.cyl('dial face '+i,gauge,[0,0,.01],[0,0,.014],.039,.039,M.black,28);
      for(let j=0;j<7;j++){let a=-2+j*.66,t=this.rounded('dial mark '+i+'-'+j,gauge,[Math.sin(a)*.030,Math.cos(a)*.030,.016],[.003,.007,.003],.001,M.amber);t.rotation.z=-a}
      const hand=this.node('dial pointer '+i,gauge,[0,0,.019]);this.rounded('dial needle '+i,hand,[0,.015,0],[.004,.030,.004],.001,M.amber);
      (r.parts.dials||(r.parts.dials=[])).push(hand);
    }
    const wheel=this.node('steering column',cab,[0,.111,-.151]);wheel.rotation.x=-.89;
    const wheelSpin=this.node('steering wheel rotate',wheel);r.parts.steering=wheelSpin;
    this.torusZ('leather steering wheel',wheelSpin,[0,0,0],.108,.022,M.leather,40);
    for(let i=0;i<3;i++){let a=i*2*Math.PI/3;this.cyl('steering spoke '+i,wheelSpin,[0,0,0],[Math.sin(a)*.092,Math.cos(a)*.092,0],.010,.010,M.darkSteel,14)}
    this.cyl('steering center',wheelSpin,[0,0,-.010],[0,0,.013],.036,.036,M.brassDark,24);
    const lever=this.node('harvester throttle lever',cab,[.268,.104,-.062]);r.parts.lever=lever;
    this.cyl('throttle shaft',lever,[0,0,0],[0,.087,-.023],.008,.008,M.steel,12);
    this.sphere('throttle control knob',lever,[0,.087,-.023],[.019,.018,.027],M.leather,16);
    const lamp=this.sphere('harvester activity light',cab,[.268,.116,.044],[.015,.011,.015],M.amberDim,14);r.parts.indicator=lamp;
    for(const x of [-.073,.073]){
      const h=this.glove('steering hand '+x,wheelSpin,[x,-.023,-.008],[.16,-.32*(x>0?1:-1),-.54],true,x<0);h.base.scaling.scaleInPlace(.74);this.arm('driver sleeve '+x,wheelSpin,[x,-.023,-.008],Math.sign(x));
    }
  }
  makeDetector(r){
    const p=r.pivot,M=this.M;
    this.cyl('detector black carbon shaft',p,[0,0,-.17],[0,0,.62],.022,.018,M.darkSteel,26);
    this.cyl('detector telescopic lower shaft',p,[0,0,.43],[0,-.032,.79],.017,.014,M.steel,24);
    for(let z of [.27,.48,.61])this.cyl('threaded detector collar '+z,p,[0,0,z],[0,0,z+.027],.026,.026,M.rubber,24);
    const coil=this.node('detector coil pitch',p,[0,-.04,.79]);r.parts.coil=coil;
    const tor=this.torusY('large black search coil',coil,[0,-.016,.054],.126,.026,M.darkSteel,44);tor.scaling.x=1.14;tor.scaling.z=.90;
    const ins=this.torusY('coil molded trim',coil,[0,-.006,.054],.117,.011,M.paint,40);ins.scaling.x=1.14;ins.scaling.z=.9;
    for(let a of [-1,1])this.cyl('coil reinforcing spoke',coil,[a*.123,-.014,.054],[0,-.014,.054],.010,.012,M.darkSteel,14);
    for(let a of [-1,1])this.cyl('coil longitudinal spoke',coil,[0,-.014,.054+a*.106],[0,-.014,.054],.009,.010,M.darkSteel,14);
    this.rounded('coil joint',coil,[0,0,.042],[.086,.046,.066],.012,M.rubber);
    this.torusY('coil small center',coil,[0,-.013,.046],.037,.012,M.paintLight,24);
    this.tube('detector braided cable',p,Array.from({length:70},(_,i)=>{let a=i*.31,z=.086+i*.009;return[Math.sin(a)*.023,Math.cos(a)*.023,z]}),.005,M.rubber,8);
    this.rounded('detector battery housing',p,[0,.036,-.112],[.13,.082,.112],.018,M.paint);
    this.rounded('detector control display holder',p,[0,.082,.085],[.119,.063,.162],.016,M.paint);
    this.rounded('detector display golden rim',p,[0,.116,.087],[.103,.015,.106],.008,M.brass);
    this.rounded('detector glass face',p,[0,.126,.087],[.087,.009,.088],.005,M.black);
    const bars=[];for(let i=0;i<6;i++){
      const height=.020+i*.010;
      bars.push(this.rounded('detector LED bar '+i,p,[-.032+i*.0128,.132,.081+(height-.042)*.5],[.009,.006,height],.003,M.greenDim));
    }r.parts.bars=bars;
    this.rounded('detector scan button',p,[0,.119,.151],[.037,.008,.024],.006,M.amberDim);r.parts.indicator=this.sphere('detector status diode',p,[.039,.126,.142],[.006,.005,.006],M.greenDim,14);
    this.rounded('detector rubber handle',p,[0,-.045,-.083],[.072,.111,.084],.022,M.rubber);
    const h=this.glove('detector driving glove',p,[.034,-.054,-.074],[.48,-.43,-.28],true);r.parts.hand=h;this.arm('detector forearm',p,[.034,-.054,-.074]);
  }
  update({tool=0,time=0,active=false,activeAge=0,equipAge=2,walking=false,signal=0,aspect=1.78,contact=false,dt=.033}={}){
    tool=Math.max(0,Math.min(6,tool|0));const r=this.rigs[tool],root=r.root,p=r.pivot,m=r.parts;
    if(this.selected!==tool){
      this.roots.forEach((n,i)=>n.setEnabled(i===tool));this.selected=tool;this.serial++;
      r.motion.speed=0;r.motion.spin=0;r.motion.active=0;r.motion.phase=0;
    }
    const B=this.B,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x);
    const delta=clamp(Number(dt)||.033,.001,.10);
    const motion=r.motion;motion.active+=(+(!!active)-motion.active)*Math.min(1,delta*12);
    let strength=active?Math.max(.55,motion.active):motion.active;
    const narrow=clamp((1.22-aspect)/.70,0,1),wide=clamp((aspect-1.8)/.55,0,1);
    const equip=1-smooth(clamp((Number(equipAge)||0)/.42,0,1));
    let period=[.65,1.04,1.15,.8,.74,1,.95][tool],ph=(Math.max(0,activeAge)/period)%1,ang=ph*Math.PI*2;
    let idle=Math.sin(time*2.05),walk=walking?Math.sin(time*11):0,rock=walking?Math.cos(time*11):0;
    const t=Math.max(0,Number(time)||0);
    const positions=[
      [.26,-.285,.82], [.27,-.305,.96], [.27,-.298,.96], [.255,-.285,1.14],
      [0,-.53,1.16], [0,-.52,1.16], [.26,-.28,.96]
    ];
    let [x,y,z]=positions[tool],scale=1;
    if(tool===4||tool===5){scale=1-.32*narrow;x+=.017*wide;y+=.048*narrow;z+=.12*narrow}
    else{x-=narrow*.145;y+=narrow*.018;z+=narrow*.11;scale=(tool===3?.94:1)-narrow*.11}
    root.position.copyFromFloats(x+.009*walk,y+.007*idle+.012*rock-equip*.29,z+.007*idle);
    root.scaling.copyFromFloats(scale,scale,scale);
    // Hand-held tools point inwards toward the reticle; machinery sits centered.
    let rx=tool===0?-.12:tool===4||tool===5?-.07:.045;
    let ry=(tool===4||tool===5)?0:tool===0?-.30:-.45+narrow*.14;
    let rz=(tool>=4&&tool<=5)?0:.02;let dx=0,dy=0,dz=0;
    if(tool===0){
      let scoop=Math.sin(ang), reach=.5-.5*Math.cos(ang);
      dx=-.06*reach*strength;dy=.12*scoop*strength;dz=.25*reach*strength;
      rx+=.36*scoop*strength;ry-=.16*reach*strength;rz+=.18*scoop*strength;
      this.poseGrip(m.hand,.09+strength*(.15+.78*(.5+.5*Math.sin(ang-.80))));
    } else if(tool===1){
      const jab=Math.max(0,Math.sin(ang));const recover=Math.max(0,-Math.sin(ang));
      dz=.29*jab*strength-.09*recover*strength;dy=.115*jab*strength-.06*recover*strength;
      dx=-.07*jab*strength;rx+=.27*jab*strength-.12*recover*strength;rz+=.055*Math.sin(ang)*strength;
      
    } else if(tool===2){
      const sweep=Math.sin(ang); dx=.13*sweep*strength;dy=.05*Math.cos(ang)*strength;dz=.12*(.5+.5*Math.cos(ang))*strength;
      ry+=.40*sweep*strength;rz-=.25*sweep*strength;rx+=.12*Math.sin(ang*2)*strength;
      m.fan.rotation.x=Math.sin(ang*2)*.13*strength;
    } else if(tool===3){
      motion.speed+=(strength*20-motion.speed)*Math.min(1,delta*7);motion.spin+=motion.speed*delta;
      const kinematicPulse=Math.sin(ang)*strength;
      dz=.055*kinematicPulse-.06*strength;dy=.058*kinematicPulse;dx=-.068*strength*(.5+.5*Math.sin(ang-1));
      rx+=.105*kinematicPulse;ry+=.085*strength;rz+=.036*strength*Math.sin(t*17);
      m.fan.rotation.z=motion.spin;m.intake.rotation.z=-motion.spin*1.4;
      m.throat.position.z=.165+.015*kinematicPulse;m.hose.rotation.z=.065*kinematicPulse;
      m.needle.rotation.z=1.08-strength*2.12+.07*Math.sin(t*10)*strength;
      m.trigger.rotation.x=.33*strength;
      m.powerGlow.material=strength>.25?this.M.amber:this.M.amberDim;
      
    } else if(tool===4){
      motion.speed+=(strength*15+(walking?2.1:0)-motion.speed)*Math.min(1,delta*8);motion.spin+=motion.speed*delta;
      dy=.047*strength*Math.cos(ang)+rock*.011;dz=.065*strength*Math.sin(ang);rx=-.018+.075*strength*Math.sin(ang);
      m.blade.rotation.x=motion.spin; m.handle.rotation.x=.08*strength*Math.sin(ang+.5);m.wheels.forEach(w=>w.rotation.x=motion.spin*.36);
      m.indicator.material=strength>.22?this.M.amber:this.M.amberDim;
    } else if(tool===5){
      motion.speed+=(strength*8.5+(walking?1.2:0)-motion.speed)*Math.min(1,delta*7);motion.spin+=motion.speed*delta;
      dy=.055*strength*Math.sin(ang);dz=.070*strength*Math.cos(ang);rx=.065*strength*Math.sin(ang+.4);
      m.reel.rotation.x=motion.spin;m.wheels.forEach(w=>w.rotation.x=motion.spin*.30);
      m.steering.rotation.z=.23*strength*Math.sin(ang)+.09*walk;
      m.lever.rotation.x=.24*strength;m.dials.forEach((n,i)=>n.rotation.z=.9-strength*1.92+.10*Math.sin(time*6+i)*strength);
      m.indicator.material=strength>.22?this.M.amber:this.M.amberDim;
    } else if(tool===6){
      const sweep=Math.sin(ang);dx=.13*sweep*strength;dy=.038*Math.cos(ang)*strength;dz=.09*strength;
      ry+=.45*sweep*strength;rx+=.15*strength;rz-=.12*sweep*strength;
      m.coil.rotation.x=.11*strength*Math.cos(ang);let ss=Number(signal)||0;if(ss>1)ss/=100;ss=clamp(ss,0,1);
      m.bars.forEach((bar,i)=>bar.material=i<Math.round(ss*6)?this.M.greenLight:this.M.greenDim);
      m.indicator.material=(active&&Math.sin(t*(5+ss*12))>-.3)?this.M.greenLight:this.M.greenDim;
      
    }
    p.position.copyFromFloats(dx,dy,dz);p.rotation.copyFromFloats(rx,ry,rz);
    this.rigState={tool,active:!!active,contact:!!contact,cycle:ph,spin:motion.spin||0,meshCount:this.toolMeshes.length,visibleMeshes:root.getChildMeshes().length};
  }
  dispose(){
    this.fill?.dispose();
    for(const r of this.rigs)r.root.dispose(false,false);
    for(const mat of this.ownedMaterials)mat.dispose(false,true);
    this.toolMeshes.length=0;
  }
}
if(typeof globalThis!=='undefined')globalThis.BabylonFarmTools=BabylonFarmTools;
if(typeof module!=='undefined'&&module.exports)module.exports=BabylonFarmTools;
