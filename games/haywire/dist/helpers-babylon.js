'use strict';
/**
 * Retained world-space Babylon helper rigs and harvest effects.
 * All mesh geometry and material details authored for HAYWIRE. No runtime CDN.
 * X = right, +Z = forward, Y = up. The economic simulation remains in Hay.
 */
class BabylonFarmHelpers {
  constructor(scene,shadow,materials) {
    this.scene=scene;this.shadow=shadow;this.root=new BABYLON.TransformNode('harvest-helpers',scene);
    this.rigs=[[],[],[],[]]; this.mats={}; this.serial=0; this.lastRemaining=Infinity;this.lastFx=0;this.seed=-1;
    this.particles=[];this.maxParticles=144;this._materials();this._particles();
  }
  _v(x,y,z){return new BABYLON.Vector3(x,y,z)}
  _c(hex){return BABYLON.Color3.FromHexString(hex)}
  _mat(name,hex,metal=0,rough=.8,tex='',emit=0){
    const m=new BABYLON.PBRMaterial('helpers-'+name,this.scene);
    m.albedoColor=this._c(hex);m.metallic=metal;m.roughness=rough;m.maxSimultaneousLights=3;
    if(emit){m.emissiveColor=this._c(hex).scale(emit);}
    if(tex&&typeof window!=='undefined'&&this.scene.getEngine().getClassName?.()!=='NullEngine'){
      const dir='assets/helpers/', t=(file,gamma)=>{let q=new BABYLON.Texture(dir+file,this.scene,false,false,BABYLON.Texture.TRILINEAR_SAMPLINGMODE);q.gammaSpace=gamma;q.anisotropicFilteringLevel=4;return q};
      m.albedoTexture=t(tex==='coat'?'goat-coat.webp':tex+'-albedo.webp',true);
      m.bumpTexture=t((tex==='coat'?'fur':tex)+'-normal.png',false);
      m.bumpTexture.level=tex==='coat'||tex==='fur'?.20:tex==='leather'?.40:.32;
      m.metallicTexture=t((tex==='coat'?'fur':tex)+'-orm.png',false);
      m.useRoughnessFromMetallicTextureGreen=true;m.useMetallnessFromMetallicTextureBlue=true;m.useAmbientOcclusionFromMetallicTextureRed=true;
      m.useRoughnessFromMetallicTextureAlpha=false;
      // Coat color is unique per axial UV (tube layout); the other maps repeat naturally.
      if(tex==='coat'){m.metallic=0;m.roughness=1}
    }
    this.mats[name]=m;return m;
  }
  _materials(){
    this._mat('coat','#ffffff',0,1,'coat');this._mat('cream','#e8d5b2',0,.91,'fur');
    this._mat('sienna','#966c42',0,.94,'fur');this._mat('darkfur','#6c5038',0,.94,'fur');
    this._mat('muzzle','#9a7962',0,.76);this._mat('nose','#3a2927',0,.54);
    this._mat('earpink','#b17f69',0,.7);this._mat('horn','#b8a68c',0,.78);
    this._mat('hornridge','#8c7f67',0,.91);this._mat('hooves','#3a3028',0,.6);
    this._mat('eye','#bc8d44',0,.42);this._mat('pupil','#201912',0,.28);this._mat('eyeGlint','#fff2ca',0,.3,'',.4);
    this._mat('leather','#7e4d2c',0,1,'leather');this._mat('steel','#87918a',.72,.5,'steel');
    this._mat('brass','#c69549',.61,.52,'brass');this._mat('gold','#e1a948',.32,.45);
    this._mat('workerShirt','#ad5943',0,.94);this._mat('shirtShade','#77432f',0,.95);
    this._mat('denim','#42665e',0,.95);this._mat('denimDark','#304a47',0,.91);
    this._mat('skin','#c18c65',0,.84);this._mat('hair','#5b3b27',0,.9);
    this._mat('hat','#c5a06a',0,.88);this._mat('skinShade','#977051',0,.81);
    this._mat('teal','#3f8d88',0,.77,'paint');this._mat('tealShade','#255955',0,.78,'paint');
    this._mat('enamel','#eeb74d',0,.63,'paint');this._mat('graphite','#34413d',.26,.82);
    this._mat('rubber','#2b302c',0,.88);this._mat('tread','#514e42',0,.93);
    this._mat('glass','#2d777c',.25,.25);this._mat('light','#ffda76',0,.3,'',.8);
    this._mat('blueLight','#95e7ca',0,.25,'',.85);this._mat('redLight','#ff8667',0,.35,'',.65);
    this._mat('flakes','#ebc879',0,.9,'',.15);this._mat('straw','#d8b067',0,.99);this._mat('strawLight','#eed187',0,.97);this._mat('strawShade','#aa7540',0,.94);
  }
  _node(parent,name,x=0,y=0,z=0){let n=new BABYLON.TransformNode(name,this.scene);n.parent=parent;n.position.set(x,y,z);return n}
  _mesh(parent,mesh,name,mat,x=0,y=0,z=0){mesh.name=name;mesh.parent=parent;mesh.position.set(x,y,z);mesh.material=this.mats[mat];mesh.isPickable=false;mesh.receiveShadows=true;return mesh}
  _sphere(p,mat,name,x,y,z,rx,ry,rz,seg=14){const m=this._mesh(p,BABYLON.MeshBuilder.CreateSphere(name,{diameter:2,segments:seg},this.scene),name,mat,x,y,z);m.scaling.set(rx,ry,rz);return m}
  _box(p,mat,name,x,y,z,w,h,d){return this._mesh(p,BABYLON.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},this.scene),name,mat,x,y,z)}
  _cylinder(p,mat,name,a,b,r1,r2=r1,n=14){
    a=this._v(...a);b=this._v(...b);let dir=b.subtract(a),len=dir.length(),mid=a.add(b).scale(.5);dir.normalize();
    let m=this._mesh(p,BABYLON.MeshBuilder.CreateCylinder(name,{diameterTop:r2*2,diameterBottom:r1*2,height:len,tessellation:n},this.scene),name,mat,mid.x,mid.y,mid.z),axis=BABYLON.Vector3.Cross(BABYLON.Vector3.Up(),dir);
    if(axis.lengthSquared()>.000001){axis.normalize();m.rotationQuaternion=BABYLON.Quaternion.RotationAxis(axis,Math.acos(Math.max(-1,Math.min(1,dir.y))))}
    else if(dir.y<0)m.rotation.x=Math.PI;return m
  }
  _tube(p,mat,name,path,radius,n=10){
    let pts=path.map(a=>this._v(...a)),opts={path:pts,tessellation:n,cap:BABYLON.Mesh.CAP_ALL};
    if(typeof radius==='function')opts.radiusFunction=radius;else opts.radius=radius;
    return this._mesh(p,BABYLON.MeshBuilder.CreateTube(name,opts,this.scene),name,mat)
  }
  _torus(p,mat,name,x,y,z,d,th,rx=0,ry=0,rz=0,t=18){
    let m=this._mesh(p,BABYLON.MeshBuilder.CreateTorus(name,{diameter:d,thickness:th,tessellation:t},this.scene),name,mat,x,y,z);m.rotation.set(rx,ry,rz);return m
  }
  _data(p,mat,name,pos,idx,uv){let norms=[];BABYLON.VertexData.ComputeNormals(pos,idx,norms);
    let vd=new BABYLON.VertexData();vd.positions=pos;vd.indices=idx;vd.normals=norms;vd.uvs=uv;
    let mesh=new BABYLON.Mesh(name,this.scene);vd.applyToMesh(mesh);return this._mesh(p,mesh,name,mat)
  }
  // Smooth sculptural ring shell along the front/back axis, rather than a chain of cubes.
  _loft(p,mat,name,rings,n=24){
    let pos=[],uv=[],idx=[];let min=rings[0][0],span=rings.at(-1)[0]-min||1;
    for(let j=0;j<rings.length;j++){let [z,cy,rx,ry]=rings[j];for(let k=0;k<=n;k++){
      let a=k/n*Math.PI*2;pos.push(Math.cos(a)*rx,cy+Math.sin(a)*ry,z);uv.push((z-min)/span,k/n);
    }}
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){let a=j*(n+1)+k,b=a+n+1;idx.push(a,a+1,b,a+1,b+1,b)}
    // endpoints have small radii; cap triangles provide closed silhouette
    for(let side of [0,rings.length-1]){let v=pos.length/3;pos.push(0,rings[side][1],rings[side][0]);uv.push(side?1:0,.5);for(let k=0;k<n;k++){let a=side*(n+1)+k;side?idx.push(v,a,a+1):idx.push(v,a+1,a)}}
    return this._data(p,mat,name,pos,idx,uv)
  }
  _rounded(p,mat,name,x,y,z,w,h,d,r=.06) {
    // Closed chamfered panels with smoothly rounded perimeter & bevel rings.
    r=Math.min(r,w*.22,h*.22,d*.30);
    let pos=[],uv=[],idx=[],rings=[[-d/2,.68],[-d/2+r*.56,.94],[-d/2+r,1],[d/2-r,1],[d/2-r*.56,.94],[d/2,.68]],n=16;
    for(let j=0;j<rings.length;j++){
      let [zz,s]=rings[j];
      for(let k=0;k<=n;k++){
        const a=(k/n)*2*Math.PI,co=Math.cos(a),si=Math.sin(a);
        const xx=Math.sign(co)*(w/2-r)+co*r,yy=Math.sign(si)*(h/2-r)+si*r;
        pos.push(xx*s+x,yy*s+y,zz+z);uv.push(k/n,j/(rings.length-1));
      }
    }
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){let a=j*(n+1)+k,b=a+n+1;idx.push(a,a+1,b,a+1,b+1,b)}
    for(let j of [0,rings.length-1]){let v=pos.length/3;pos.push(x,y,z+rings[j][0]);uv.push(.5,.5);for(let k=0;k<n;k++){let a=j*(n+1)+k;j?idx.push(v,a,a+1):idx.push(v,a+1,a)}}
    return this._data(p,mat,name,pos,idx,uv)
  }
  _strap(parent,z,rx,ry,cy,wide=.07){
    let pts=[];for(let i=0;i<=34;i++){let a=i/34*Math.PI*2;pts.push([Math.cos(a)*rx,cy+Math.sin(a)*ry,z])}
    // a flat leather belt using a two-ring shell; the tube rim catches sunlight.
    let m=this._loft(parent,'leather','harness-belt',[[z-wide/2,cy,rx,ry],[z+wide/2,cy,rx,ry]],22);return m
  }
  // Merge meshes on each retained joint/material, reducing draw calls but leaving
  // hierarchy articulation independent. Vertex data remains in joint-local coordinates.
  _merge(root){
    let groups=new Map();
    for(let m of root.getChildMeshes(false)){
      if(!m.material||m.getTotalVertices()<3)continue;
      let key=m.parent.uniqueId+':'+m.material.uniqueId,group=groups.get(key)||[]; group.push(m);groups.set(key,group);
    }
    for(let arr of groups.values()){
      if(arr.length<2)continue;
      let parent=arr[0].parent,mat=arr[0].material,data=[];
      for(let mesh of arr){
        let d=BABYLON.VertexData.ExtractFromMesh(mesh,true,true);
        const q=mesh.rotationQuaternion||BABYLON.Quaternion.FromEulerVector(mesh.rotation);
        let matrix=BABYLON.Matrix.Compose(mesh.scaling,q,mesh.position);
        d.transform(matrix);data.push(d);
      }
      let base=data.shift();base.merge(data,true);
      let merged=new BABYLON.Mesh('rig-'+parent.name+'-'+mat.name,this.scene);
      base.applyToMesh(merged);merged.parent=parent;merged.material=mat;merged.isPickable=false;merged.receiveShadows=true;
      for(let m of arr)m.dispose(false,false);
    }
    for(let m of root.getChildMeshes(false)){
      m.isPickable=false;m.receiveShadows=true;
      if(this.shadow?.addShadowCaster&&m.getBoundingInfo().boundingSphere.radius>.115)this.shadow.addShadowCaster(m,false);
    }
  }
  _goat(root){
    let body=this._node(root,'goat-body'),neck=this._node(body,'goat-neck',0,1.01,.42),head=this._node(neck,'goat-head',0,.25,.25);
    this._loft(body,'coat','goat-torso',[
      [-.75,.86,.07,.08],[-.68,.86,.19,.24],[-.48,.88,.29,.31],[-.18,.89,.33,.34],
      [.10,.92,.32,.33],[.40,.96,.27,.32],[.58,.99,.18,.25],[.66,1.01,.06,.11]
    ],28);
    let n=this._sphere(neck,'cream','neck-muscle',0,.11,.10,.17,.29,.19,18);n.rotation.x=.43;
    this._loft(head,'cream','goat-cranium',[[-.23,.04,.04,.055],[-.18,.04,.12,.16],[-.02,.035,.145,.17],[.17,.005,.115,.12],[.30,-.045,.085,.075],[.35,-.048,.047,.052]],24);
    this._sphere(head,'muzzle','muzzle',0,-.046,.298,.099,.071,.095,16);
    this._sphere(head,'nose','black-nasal',0,-.014,.366,.074,.036,.042,14);
    let jaw=this._node(head,'goat-jaw',0,-.085,.03);
    this._sphere(jaw,'cream','lower-jaw',0,-.025,.133,.09,.061,.163,14);
    this._sphere(jaw,'muzzle','lower-lip',0,-.028,.295,.068,.031,.035,10);
    this._tube(jaw,'cream','goatee',[[0,-.03,.17],[0,-.11,.18],[.018,-.23,.15]],(i,d)=>.052*(1-i/2)+.004,8);
    for(let side of [-1,1]){
      // warm visible sclera and horizontal goat pupils, actual eye socket/lids
      this._sphere(head,'darkfur','eye-socket',side*.118,.09,.048,.032,.042,.047,12);
      this._sphere(head,'eye','amber-iris',side*.143,.093,.068,.012,.029,.035,12);
      this._sphere(head,'pupil','slit-pupil',side*.151,.093,.070,.007,.009,.024,10);
      this._sphere(head,'eyeGlint','eye-sheen',side*.156,.105,.08,.004,.005,.004,8);
      this._sphere(head,'nose','nostril',side*.044,-.006,.388,.023,.012,.014,8);
      let ear=this._node(head,'ear'+side,side*.119,.13,-.04);
      let outer=this._sphere(ear,'cream','ear-shell',side*.095,-.003,-.017,.13,.037,.057,14);outer.rotation.z=side*-.16;
      let inner=this._sphere(ear,'earpink','ear-inner',side*.10,-.017,.005,.092,.012,.035,12);inner.rotation.z=side*-.13;
      // backward-curving pointed horns with subtle ribbed base
      let hornPts=[];for(let i=0;i<=15;i++){let t=i/15;
        hornPts.push([side*(.070+.09*t),.17+.33*Math.sin(t*1.82),-.095-.22*t*t]);
      }
      this._tube(head,'horn','swept-horn',hornPts,(i)=>.048*Math.pow(Math.max(.02,1-i/15),.7)+.003,11);
      for(let i=1;i<10;i+=2){
        const q=hornPts[i],r=.048*Math.pow(1-i/15,.7);let ring=this._torus(head,'hornridge','horn-growth-ridge',q[0],q[1],q[2],2*r,.006,0,0,side*-.17,11);ring.rotation.x=-.2-i*.055;
      }
    }
    // Actual leather working harness: waist straps and small brass fittings.
    this._strap(body,-.22,.335,.348,.89,.057);
    this._strap(body,.29,.303,.342,.94,.066);
    this._tube(body,'leather','harness-side',[[.321,.96,-.25],[.307,.95,.0],[.276,1,.32]],.025,7);
    this._tube(body,'leather','harness-side',[[-.321,.96,-.25],[-.307,.95,.0],[-.276,1,.32]],.025,7);
    this._rounded(body,'brass','buckle',-.321,1.0,.24,.055,.079,.083,.015);
    this._box(body,'leather','buckle-inner',-.348,1,.24,.008,.045,.049);
    this._torus(body,'brass','bell-ring',0,.84,.67,.076,.011,Math.PI/2);
    this._sphere(body,'brass','goat-bell',0,.774,.67,.042,.054,.043,10);
    let tail=this._node(body,'goat-tail',0,.98,-.70);this._tube(tail,'cream','tail',[[0,0,0],[0,.095,-.105],[0,.19,-.13]],(i)=>.06-.015*i,10);
    let legs=[];
    for(let side of [-1,1])for(let j of [-1,1]){
      const front=j>0,z=j>.0?.37:-.48, x=side*.19, hip=this._node(root,'goat-leg-'+side+'-'+j,x,.86,z);
      let upper=this._sphere(hip,'cream','upper-leg',0,-.18,front?-.025:.035,front?.082:.10,.255,front?.09:.13,16);
      upper.rotation.x=front?.12:-.19;
      let knee=this._node(hip,'goat-knee',0,-.38,front?-.014:-.05);
      this._sphere(knee,'darkfur','shin',0,-.18,.012,.046,.20,.05,12);
      let hoof=this._node(knee,'goat-hoof',0,-.39,.023);
      this._rounded(hoof,'hooves','cloven-hoof',0,-.035,.026,.116,.102,.147,.025);
      this._box(hoof,'hornridge','hoof-cleft',0,-.025,.100,.009,.061,.026);
      legs.push({hip,knee,hoof,side,front});
    }
    return {body,neck,head,jaw,tail,legs}
  }
  _helperWorker(root){
    const torso=this._node(root,'worker-torso',0,1.00,0);
    this._loft(torso,'workerShirt','flannel-shirt',[
      [-.18,.22,.08,.28],[-.15,.20,.21,.32],[.02,.21,.245,.33],[.15,.22,.23,.3],[.20,.23,.11,.25]
    ],18);
    this._rounded(torso,'denim','bib-overalls',0,.16,.15,.36,.49,.10,.05);
    for(let side of [-1,1]){
      let strap=this._box(torso,'denimDark','overall-strap',side*.10,.45,.127,.059,.23,.055);strap.rotation.x=-.2;
      this._sphere(torso,'brass','overall-button',side*.105,.36,.209,.023,.023,.012,8);
    }
    this._box(torso,'leather','belt',0,-.04,0,.45,.075,.36);
    this._rounded(torso,'brass','belt-buckle',0,-.034,.199,.109,.071,.045,.012);
    let head=this._node(torso,'worker-head',0,.64,.025);
    this._sphere(head,'skin','head',0,.095,0,.147,.196,.125,20);
    this._sphere(head,'hair','hairline',0,.20,-.023,.146,.105,.124,16);
    this._sphere(head,'skin','nose',0,.067,.125,.026,.047,.048,12);
    this._sphere(head,'skinShade','chin',0,-.035,.035,.091,.039,.077,12);
    for(let side of [-1,1]){
      this._sphere(head,'skin','ear',side*.145,.082,0,.031,.05,.034,10);
      this._sphere(head,'pupil','worker-eye',side*.054,.109,.111,.017,.019,.015,10);
      this._tube(head,'hair','eyebrow',[[side*.033,.142,.108],[side*.058,.146,.11],[side*.078,.14,.103]],.007,6);
    }
    this._tube(head,'hair','smile',[[-.037,.011,.107],[0,.004,.118],[.037,.011,.107]],.006,8);
    this._cylinder(head,'hat','sun-hat-brim',[0,.233,0],[0,.248,0],.235,.225,24);
    this._cylinder(head,'hat','hat-crown',[0,.245,0],[0,.371,0],.153,.105,24);
    this._cylinder(head,'leather','hatband',[0,.25,0],[0,.286,0],.151,.137,24);
    let arms=[],legs=[];
    for(let side of [-1,1]){
      let hip=this._node(root,'worker-hip-'+side,side*.126,1.01,0);
      this._sphere(hip,'denim','thigh',0,-.202,0,.121,.251,.119,16);
      let knee=this._node(hip,'worker-knee-'+side,0,-.416,0);
      this._sphere(knee,'denimDark','shin',0,-.204,0,.09,.228,.093,16);
      let ankle=this._node(knee,'worker-ankle-'+side,0,-.409,.01);
      this._rounded(ankle,'leather','work-boot',0,-.063,.055,.192,.172,.30,.047);
      this._rounded(ankle,'rubber','work-sole',0,-.143,.055,.200,.041,.312,.012);
      legs.push({hip,knee,ankle,side});
      let shoulder=this._node(torso,'worker-shoulder-'+side,side*.242,.42,0);
      let up=this._sphere(shoulder,'workerShirt','rolled-sleeve',0,-.14,0,.104,.19,.103,14);up.rotation.z=side*.15;
      let elbow=this._node(shoulder,'worker-elbow-'+side,0,-.292,.014);
      this._sphere(elbow,'skin','worker-forearm',0,-.118,0,.069,.151,.071,12);
      let hand=this._node(elbow,'worker-hand-'+side,0,-.263,.023);
      this._sphere(hand,'leather','worker-glove',0,-.045,.002,.069,.079,.048,12);
      arms.push({shoulder,elbow,hand,side});
    }
    let bundle=this._node(torso,'worker-straw-bundle',0,.05,.39);
    this._rounded(bundle,'straw','bundle-base',0,0,0,.50,.31,.32,.06);
    for(let i=0;i<28;i++){
      let r=(i*.618033988)%1,xx=(r-.5)*.45,yy=(((i+9)*.312)%1-.5)*.25;
      this._tube(bundle,i%3===0?'strawLight':'strawShade','raw-straw',[[xx,yy,-.18],[xx+.04*Math.sin(i),yy+.03,.02],[xx+.056*Math.cos(i),yy-.01,.20]],.009,5);
    }
    this._tube(bundle,'leather','bale-string',[[-.24,0,-.165],[-.24,.16,-.1],[-.24,.16,.16],[-.24,-.16,.16]],.011,6);
    return {torso,head,arms,legs,bundle}
  }
  _crawler(root){
    const body=this._node(root,'crawler-body',0,.43,0);
    this._rounded(body,'graphite','undercarriage',0,-.14,0,1.04,.28,1.66,.08);
    this._rounded(body,'teal','painted-chassis',0,.09,.04,1.02,.44,1.47,.09);
    this._rounded(body,'tealShade','recess-side',-.46,.12,-.01,.065,.29,.62,.016);
    this._rounded(body,'tealShade','recess-side',.46,.12,-.01,.065,.29,.62,.016);
    this._rounded(body,'enamel','safety-panel',0,.09,.80,.77,.16,.10,.03);
    this._rounded(body,'teal','engine-cover',0,.40,-.39,.88,.25,.62,.06);
    this._rounded(body,'graphite','engine-grille',0,.54,-.41,.59,.06,.41,.015);
    for(let i=0;i<5;i++)this._box(body,'steel','vent-stripe',-.21+i*.104,.576,-.41,.052,.018,.30);
    this._rounded(body,'glass','robot-eyepiece',0,.42,.50,.48,.18,.07,.026);
    this._sphere(body,'blueLight','status-left',-.16,.44,.541,.05,.035,.018,12);
    this._sphere(body,'blueLight','status-right',.16,.44,.541,.05,.035,.018,12);
    this._cylinder(body,'graphite','beacon-base',[.31,.51,-.43],[.31,.59,-.43],.066,.055,14);
    let beacon=this._sphere(body,'light','amber-beacon',.31,.64,-.43,.06,.08,.06,14);
    let wheels=[],tracks=[];
    for(let side of [-1,1]){
      const x=side*.62,tread=this._node(root,'crawler-track-'+side,x,.31,0);tracks.push(tread);
      // stadium belt and raised articulated rail wheels
      let outline=[];
      for(let i=0;i<=10;i++){let a=Math.PI*(i/10);outline.push([0,.215*Math.cos(a),.56+.215*Math.sin(a)])}
      for(let i=0;i<=10;i++){let a=Math.PI*(1+i/10);outline.push([0,.215*Math.cos(a),-.56+.215*Math.sin(a)])}
      outline.push(outline[0]);
      // orientation is a closed rounded rectangle in Y/Z
      this._tube(tread,'rubber','heavy-rubber-belt',outline,.079,9);
      for(let k=0;k<24;k++){
        let t=k/24,zz,yy,angle;
        if(t<.34){let q=t/.34;zz=-.56+q*1.12;yy=.275;angle=0}
        else if(t<.50){let q=(t-.34)/.16,a=q*Math.PI;zz=.56+.24*Math.sin(a);yy=.24*Math.cos(a);angle=a}
        else if(t<.84){let q=(t-.5)/.34;zz=.56-q*1.12;yy=-.265;angle=Math.PI}
        else{let q=(t-.84)/.16,a=Math.PI+q*Math.PI;zz=-.56+.24*Math.sin(a);yy=.24*Math.cos(a);angle=a}
        let shoe=this._box(tread,'tread','track-pad',0,yy,zz,.35,.047,.111);shoe.rotation.x=angle;
      }
      for(let i=0;i<4;i++){
        let z=-.55+i*.365,w=this._node(tread,'road-wheel-'+side+'-'+i,0,0,z);wheels.push(w);
        this._cylinder(w,'rubber','tyre',[-.17,0,0],[.17,0,0],.205,.205,22);
        this._cylinder(w,'steel','rim',[-.18,0,0],[.18,0,0],.157,.157,20);
        this._cylinder(w,'tealShade','wheel-center',[-.19,0,0],[.19,0,0],.09,.09,14);
        for(let j=0;j<4;j++){let a=j*Math.PI/2;this._sphere(w,'brass','lug',side*.195,.105*Math.sin(a),.105*Math.cos(a),.012,.019,.019,7)}
      }
    }
    const boom=this._node(body,'loader-boom',0,.21,.31);
    for(let side of [-1,1]){
      this._cylinder(boom,'teal','curved-boom',[side*.28,0,0],[side*.24,.16,.54],.095,.080,10);
      this._cylinder(boom,'steel','cylinder-ram',[side*.38,-.10,.06],[side*.34,.10,.47],.049,.037,12);
      this._cylinder(boom,'brass','hinge-pin',[side*.20,.16,.54],[side*.30,.16,.54],.084,.084,12);
    }
    this._cylinder(boom,'steel','cross-rod',[-.30,.16,.54],[.30,.16,.54],.046,.046,12);
    const bucket=this._node(boom,'loader-bucket',0,.145,.52);
    // open visible claw scoop with low curved floor and tapered teeth.
    this._rounded(bucket,'tealShade','scoop-bottom',0,-.19,.24,1.03,.13,.54,.035);
    let back=this._rounded(bucket,'teal','scoop-back',0,-.055,-.015,1.01,.30,.085,.035);back.rotation.x=-.18;
    for(let side of [-1,1]){let wall=this._rounded(bucket,'teal','bucket-side',side*.48,-.07,.20,.09,.3,.49,.025);wall.rotation.z=side*.07;}
    this._rounded(bucket,'steel','cutting-edge',0,-.175,.505,1.04,.065,.08,.022);
    for(let i=0;i<6;i++)this._rounded(bucket,'steel','scoop-tooth',-.41+i*.164,-.176,.58,.105,.053,.21,.014);
    let load=this._node(bucket,'crawler-load',0,-.065,.23);
    for(let i=0;i<13;i++){
      let x=(i*.732%1-.5)*.76,z=(i*.533%1-.5)*.33;
      this._tube(load,i%2?'strawLight':'straw','loose-hay',[[x-.05,0,z-.09],[x,.08,z],[x+.055,.02,z+.10]],.022,6);
    }
    return {body,wheels,tracks,boom,bucket,load,beacon}
  }
  _drone(root){
    let body=this._node(root,'drone-body'),rotors=[];
    this._rounded(body,'teal','drone-fuselage',0,0,0,.83,.37,.70,.13);
    this._rounded(body,'enamel','crown-panel',0,.20,0,.62,.10,.48,.04);
    this._rounded(body,'graphite','bottom-frame',0,-.20,0,.52,.09,.43,.027);
    this._cylinder(body,'steel','camera-barrel',[0,-.145,.30],[0,-.145,.43],.114,.104,20);
    this._sphere(body,'glass','camera-gimbal',0,-.143,.444,.096,.096,.044,16);
    this._sphere(body,'blueLight','camera-iris',0,-.141,.479,.035,.035,.013,12);
    for(let sx of [-1,1])for(let sz of [-1,1]){
      let ax=sx*.70,az=sz*.56;
      this._cylinder(body,'steel','drone-arm',[sx*.27,.02,sz*.18],[ax,.01,az],.062,.050,12);
      this._rounded(body,'tealShade','motor-housing',ax,.01,az,.217,.15,.217,.035);
      this._cylinder(body,'graphite','motor-stack',[ax,.075,az],[ax,.173,az],.109,.105,20);
      this._torus(body,'enamel','motor-guard',ax,.19,az,.57,.025,0,0,0,24);
      let rotor=this._node(body,'rotor-'+sx+'-'+sz,ax,.191,az);rotors.push({rotor,dir:sx*sz});
      this._cylinder(rotor,'brass','prop-hub',[0,-.025,0],[0,.034,0],.062,.074,14);
      for(let k=0;k<3;k++){
        let a=k*Math.PI*2/3,blade=this._node(rotor,'prop-'+k);
        blade.rotation.y=a;
        let wing=this._rounded(blade,'steel','propeller',.14,0,0,.245,.026,.073,.016);wing.rotation.x=.17;
      }
      this._sphere(body,sx<0?'redLight':'blueLight','running-light',ax,-.075,az,.047,.025,.047,10);
      this._tube(body,'graphite','landing-skid',[[sx*.24,-.16,sz*.17],[sx*.35,-.36,sz*.25],[sx*.39,-.36,sz*.32]],.035,9);
    }
    const basket=this._node(body,'drone-basket',0,-.32,0);
    this._rounded(basket,'tealShade','hay-basket',0,-.07,0,.46,.18,.36,.045);
    for(let i=0;i<8;i++){let x=(i*.71%1-.5)*.34,z=(i*.57%1-.5)*.24;this._tube(basket,'strawLight','basket-hay',[[x,-.01,z-.045],[x+.04,.026,z],[x,.008,z+.08]],.017,6);}
    return {body,rotors,basket}
  }
  _duplicate(source,parent,map){
    let clone;
    if(source instanceof BABYLON.Mesh){
      clone=source.createInstance(source.name+'-instance-'+this.serial++);
      clone.parent=parent;clone.isPickable=false;clone.receiveShadows=true;
    }else clone=this._node(parent,source.name+'-instance-'+this.serial++);
    clone.position.copyFrom(source.position);clone.scaling.copyFrom(source.scaling);clone.rotation.copyFrom(source.rotation);
    if(source.rotationQuaternion)clone.rotationQuaternion=source.rotationQuaternion.clone();
    if(source.isEnabled(false)===false)clone.setEnabled(false);
    map.set(source,clone);
    if(clone.getBoundingInfo&&this.shadow?.addShadowCaster&&clone.getBoundingInfo().boundingSphere.radius>.115)this.shadow.addShadowCaster(clone,false);
    for(const child of source.getChildren(undefined,true))this._duplicate(child,clone,map);
    return clone;
  }
  _mapRig(v,map){if(v===null||typeof v!=='object')return v;if(map.has(v))return map.get(v);if(Array.isArray(v))return v.map(x=>this._mapRig(x,map));let o={};for(let [k,x] of Object.entries(v))o[k]=this._mapRig(x,map);return o}
  _createActor(k,j){
    let root,rig;const existing=this.rigs[k][0];
    if(existing){
      const map=new Map();root=this._duplicate(existing.root,this.root,map);root.name='helper-'+k+'-'+j;rig=this._mapRig(existing.rig,map);
    }else {
      root=this._node(this.root,'helper-'+k+'-'+j);
      if(k===0)rig=this._goat(root);else if(k===1)rig=this._helperWorker(root);else if(k===2)rig=this._crawler(root);else rig=this._drone(root);
      this._merge(root)
    }
    return {k,j,root,rig,ready:false,nextWork:0,target:null,job:-1,phase:j*.7+k*1.3,lastPosition:null,yaw:0,working:false,lastFx:0};
  }
  _safe(s,x,z){return Math.abs(x)<33&&Math.abs(z)<35&&!Hay.sceneryBlocked(x,z)&&Hay.height(s,Hay.at(x,z))<.42}
  _job(s,p,a,time){
    // Choose a genuine exposed cell near the player's side of the heap.
    const {k,j}=a;let n=Hay.N,angle=Math.atan2(p.x,p.z)+[-.16,.21,-.35,.10][k]+(j===0?0:(j%2?1:-1)*Math.ceil(j/2)*.45),sx=Math.sin(angle),sz=Math.cos(angle);
    let best=null,score=Infinity,active=new Set(s.activeHelperCells||[]);
    for(let i=0;i<s.pile.length;i++){
      if(!s.pile[i])continue;
      let x=Hay.cx(i),z=Hay.cz(i),r=Math.hypot(x,z)||1,ux=x/r,uz=z/r;
      if(ux*sx+uz*sz<-.15)continue;
      let cellHeight=Hay.height(s,i);
      // find an exposed outside foot point, just beyond pile/collision
      let point=null;
      for(let d of [1.65,2.4,3.4,4.7,6.2]){
        let xx=x+ux*d,zz=z+uz*d;
        if(this._safe(s,xx,zz)){point={x:xx,z:zz,y:0};break}
      }
      if(k===3)point={x:x+ux*1.3,z:z+uz*1.3,y:Math.max(2.1,cellHeight+.95)};
      if(!point)continue;
      let dd=Math.hypot(point.x-p.x,point.z-p.z)||1, facing=((point.x-p.x)*Math.sin(p.yaw||0)+(point.z-p.z)*Math.cos(p.yaw||0))/dd;let cost=(1-ux*sx-uz*sz)*13+Math.abs(r-13)*.17+dd*.12-(active.has(i)?1.4:0)+(k===3?cellHeight*.20:0)+Math.max(0,.88-facing)*3;
      if(a.target)cost+=Math.hypot(point.x-a.root.position.x,point.z-a.root.position.z)*.07;
      cost+=(Hay.hash(s.seed+i*99+j*23+k*113)*.41);
      for(let group of this.rigs)for(let other of group)if(other!==a&&other.root.isEnabled()&&other.target&&other.k!==3&&k!==3){
        let dist=Math.hypot(point.x-other.target.x,point.z-other.target.z);if(dist<1.6)cost+=(1.6-dist)*3;
      }
      if(cost<score){score=cost;best={...point,cell:i}}
    }
    if(!best){let x=sx*18,z=sz*18;best={x,z,y:k===3?3:0,cell:-1}}
    // A hired helper is visible and then travels; subsequent job changes do not teleport.
    a.target=best;a.job=best.cell;a.nextWork=time+2.3+Hay.hash(s.seed+j*521+k*71+Math.floor(time/2))*2.9;
    if(!a.ready){
      const far={x:best.x+sx*(k===3?1.6:2.0),z:best.z+sz*(k===3?1.6:2.0)};
      if(k!==3&&!this._safe(s,far.x,far.z)){far.x=best.x;far.z=best.z}
      a.root.position.set(far.x,best.y,far.z);a.yaw=Math.atan2(best.x-far.x,best.z-far.z);a.root.rotation.y=a.yaw;a.ready=true;
    }
  }
  _animate(a,time,dt,s,p){
    const {k,rig:r,root}=a,t=time+a.phase;let active=!s.phase&&!s.won&&a.job>=0,dist=Math.hypot(a.target.x-root.position.x,a.target.z-root.position.z);
    let dx=a.target.x-root.position.x,dz=a.target.z-root.position.z,working=active&&dist<.46,moving=dist>.14;
    let speed=k===0?1.46:k===1?1.38:k===2?1.65:2.4;
    if(moving){
      let d=Math.min(dist,speed*dt),nx=root.position.x+dx/Math.max(.01,dist)*d,nz=root.position.z+dz/Math.max(.01,dist)*d;
      if(k===3||this._safe(s,nx,nz)){root.position.x=nx;root.position.z=nz}
      else {if(this._safe(s,nx,root.position.z))root.position.x=nx;if(this._safe(s,root.position.x,nz))root.position.z=nz}
    }
    let fx=moving?dx:a.job>=0?Hay.cx(a.job)-root.position.x:-root.position.x,fz=moving?dz:a.job>=0?Hay.cz(a.job)-root.position.z:-root.position.z;
    let w=Math.atan2(fx,fz),err=Math.atan2(Math.sin(w-a.yaw),Math.cos(w-a.yaw));a.yaw+=err*Math.min(1,dt*5);root.rotation.y=a.yaw;
    a.working=working;
    if(k===0){
      let gait=t*7.1,step=moving?.34:0;
      r.body.position.y=moving?Math.sin(gait*2)*.019:Math.sin(t*2)*.008;
      r.body.rotation.z=moving?Math.sin(gait)*.018:0;
      r.neck.rotation.x=working?.83+.085*Math.sin(t*3.2):moving?.13:Math.sin(t*2)*.035;
      r.neck.rotation.z=working?.028*Math.sin(t*3):.030*Math.sin(t*1.2);
      r.head.rotation.x=working?.37+.065*Math.sin(t*3):-.06+.025*Math.sin(t*2);
      r.jaw.rotation.x=working?.14+.11*Math.sin(t*8.7):.015*(1+Math.sin(t*4));
      r.jaw.rotation.y=working?.027*Math.sin(t*7.3):0;
      r.tail.rotation.x=.12+Math.sin(t*(moving?8:4))*.24;r.tail.rotation.z=.20*Math.sin(t*5.3);
      for(let leg of r.legs){
        let ph=gait+((leg.side>0)===leg.front?0:Math.PI),wave=Math.sin(ph);
        leg.hip.rotation.x=step*wave;leg.knee.rotation.x=moving?Math.max(0,Math.sin(ph+.5))*.35*(leg.front?1:-1):0;
        leg.hoof.rotation.x=-leg.hip.rotation.x*.6-leg.knee.rotation.x*.56;
      }
    }else if(k===1){
      let gait=t*6.8,cycle=(Math.sin(t*3.1)+1)/2;
      r.torso.position.y=1.00+(moving?Math.sin(gait*2)*.027:working?-.085*cycle:0);
      r.torso.rotation.x=working?.16+.25*cycle:0.03;
      r.head.rotation.x=working?-.12:.02*Math.sin(t*2);
      for(let l of r.legs){let phase=gait+(l.side===1?0:Math.PI);l.hip.rotation.x=moving?Math.sin(phase)*.38:0;l.knee.rotation.x=moving?Math.max(0,-Math.sin(phase+.6))*.46:working?.10*cycle:0;l.ankle.rotation.x=-l.hip.rotation.x*.4-l.knee.rotation.x*.2;}
      for(let arm of r.arms){arm.shoulder.rotation.x=working?-.80-.38*cycle:moving?Math.sin(gait+(arm.side>0?Math.PI:0))*.14-.58:-.55;arm.shoulder.rotation.z=arm.side*.11;arm.elbow.rotation.x=-.60-.25*(working?cycle:.1);}
      r.bundle.position.set(0,working?-.04+.38*cycle:.12,working?.48+.08*Math.sin(t*3.1):.43);r.bundle.rotation.x=working?.17*Math.sin(t*3.1):.04;
    }else if(k===2){
      r.body.rotation.x=moving?Math.sin(t*10)*.018:working?Math.sin(t*3)*.046:0;
      r.body.position.y=.43+(moving?Math.sin(t*9)*.011:0);
      for(let w of r.wheels)w.rotation.x+=moving?dt*5.4:0;
      let work=(Math.sin(t*3.6)+1)/2;
      r.boom.rotation.x=working?.46-.72*work:-.19;r.bucket.rotation.x=working?-.02-.46*work:.11;
      r.load.setEnabled(active&&(working?work>.38:true));r.beacon.scaling.y=.08*(.88+.12*Math.sin(t*5));
    }else{
      root.position.y+=((a.target.y+.13*Math.sin(t*2.9))-root.position.y)*Math.min(1,dt*2.1);
      r.body.rotation.z=moving?Math.sin(t*3)*.075:Math.sin(t*2)*.035;r.body.rotation.x=moving?.09:.04*Math.sin(t*3);
      for(let o of r.rotors)o.rotor.rotation.y=(time*28*o.dir+a.phase)%6.283;
      r.basket.rotation.z=.085*Math.sin(t*3);
    }
  }
  _particles(){
    this._pMatrices=new Float32Array(this.maxParticles*16);this._particleObjects=Array.from({length:this.maxParticles},()=>({live:false}));
    // Thin, tapered, three-dimensional curling straw flakes. Two intersecting
    // curved leaf surfaces avoid a billboard and catch highlights across angles.
    let pos=[0,-.5,0,-.09,-.18,0,-.13,.22,.07,0,.5,.12,.10,.17,.04,.09,-.17,0,0,-.5,0,0,-.18,-.09,0,.22,-.13,0,.5,.12,0,.17,.13,0,-.17,.09],
      idx=[0,1,2,0,2,3,0,3,4,0,4,5,6,7,8,6,8,9,6,9,10,6,10,11],uv=[];
    for(let i=0;i<12;i++)uv.push((i%6)/5,Math.max(0,Math.min(1,pos[i*3+1]+.5)));
    const m=this._data(this.root,'flakes','straw-flake-pool',pos,idx,uv);
    m.material.backFaceCulling=false;m.material.emissiveColor=this._c('#8e622a').scale(.20);
    m.renderingGroupId=2;m.receiveShadows=false;m.alwaysSelectAsActiveMesh=true;
    m.thinInstanceSetBuffer('matrix',this._pMatrices,16,false);m.thinInstanceCount=0;
    this.flakes=m;this._pIndex=0;this._q=BABYLON.Quaternion.Identity();this._matrix=BABYLON.Matrix.Identity();
    this._pos=this._v(0,0,0);this._scale=this._v(1,1,1);
  }
  _emit(cell,x,y,z,tool,p,time,intensity){
    let a=this._particleObjects[this._pIndex++%this.maxParticles],rnd=Math.random,sy=Math.sin(p.yaw||0),cy=Math.cos(p.yaw||0);
    const rightX=cy,rightZ=-sy,contactY=Math.max(.35,Math.min(y,p.y+2.03));
    a.live=true;a.start=time;a.life=.52+rnd()*.61;a.suction=tool===3;a.tool=tool;
    a.x=x+(rnd()-.5)*intensity;a.y=contactY+(rnd()-.5)*intensity*.75;a.z=z+(rnd()-.5)*intensity;
    a.vx=(rnd()-.5)*1.7-sy*.24;a.vy=.85+rnd()*1.4;a.vz=(rnd()-.5)*1.7-cy*.24;
    a.destX=p.x+sy*1.05+rightX*.46;a.destY=p.y+1.29;a.destZ=p.z+cy*1.05+rightZ*.46;
    a.phase=rnd()*6.283;a.spin=3+rnd()*7;a.size=.11+rnd()*.28;
    if(tool>=4&&tool<=5){a.vx-=rightX*(rnd()-.2)*2;a.vz-=rightZ*(rnd()-.2)*2;a.vy+=.42}
  }
  burst(s,cell,amount,tool,p,time){
    if(!s||!p||!Number.isInteger(cell)||cell<0||cell>=s.pile.length||!Number.isFinite(time)||amount<=0)return;
    // Keep the burst tied to reachable, real removed mass. Origin on exposed
    // side, not in the center of the solid cell; particles emerge into air.
    const X=Hay.cx(cell),Z=Hay.cz(cell),d=Math.hypot(X-p.x,Z-p.z)||1,dx=(p.x-X)/d,dz=(p.z-Z)/d,x=X+dx*1.16,z=Z+dz*1.16;
    let y=Math.max(.20,Math.min(Hay.height(s,cell)*.82,p.y+1.68+Math.sin(p.pitch||0)*d));
    let count=Math.min(42,Math.max(4,Math.round(amount*(tool===3?2.0:1.4))));
    for(let i=0;i<count;i++)this._emit(cell,x,y,z,tool,p,time,tool===3?.96:.58)
  }
  _helperBurst(s,a,time){
    if(a.job<0||!a.working)return;
    let q=a.root.position,x=Hay.cx(a.job),z=Hay.cz(a.job),dx=q.x-x,dz=q.z-z,d=Math.hypot(dx,dz)||1;
    for(let i=0;i<3;i++)this._emit(a.job,x+dx/d*1.14,Math.min(1.3,Math.max(.3,Hay.height(s,a.job))),z+dz/d*1.14,1,{x:q.x,z:q.z,y:0,yaw:a.yaw,pitch:0},time,.47)
  }
  _updateParticles(time){
    let k=0;
    for(let a of this._particleObjects){
      if(!a.live)continue;
      let t=time-a.start;if(t<0||t>a.life){a.live=false;continue}let u=t/a.life,x,y,z;
      if(a.suction){
        let e=u*u*(3-2*u),orbit=(1-u)*.30*Math.sin(Math.PI*u),angle=a.phase+u*10;
        x=a.x+(a.destX-a.x)*e+Math.cos(angle)*orbit;y=a.y+(a.destY-a.y)*e+Math.sin(angle)*orbit;z=a.z+(a.destZ-a.z)*e;
      }else{
        x=a.x+a.vx*t;y=Math.max(.07,a.y+a.vy*t-2.1*t*t);z=a.z+a.vz*t;
      }
      let size=a.size*(u>.82?(1-u)/.18:1);this._scale.set(size*.62,size,size*.7);this._pos.set(x,y,z);
      BABYLON.Quaternion.RotationYawPitchRollToRef(a.phase+t*a.spin,a.phase*.7+t*a.spin*.62,t*a.spin*.9,this._q);
      BABYLON.Matrix.ComposeToRef(this._scale,this._q,this._pos,this._matrix);this._matrix.copyToArray(this._pMatrices,k++*16);
    }
    this.flakes.thinInstanceCount=k;this.flakes.thinInstanceBufferUpdated('matrix');this.flakes.setEnabled(k>0);
    this.liveParticleCount=k;
  }
  update(s,p,time,dt,quality){
    if(!s||!p||!Number.isFinite(time))return;
    dt=Number.isFinite(dt)?Math.max(0,Math.min(.13,dt)):.016;
    if(this.lastState!==s||this.seed!==s.seed){this.lastState=s;this.seed=s.seed;this.lastRemaining=s.remaining;for(let set of this.rigs)for(let a of set){a.ready=false;a.target=null;a.nextWork=0};for(let x of this._particleObjects)x.live=false;}
    let mobile=typeof window!=='undefined'&&window.matchMedia?.('(pointer: coarse)').matches;let cap=quality==='eco'||quality==='low'||(typeof quality==='number'&&quality<.70)||mobile&&quality!=='high'?1:quality==='high'&&!mobile?3:2;
    const massChanged=s.remaining<this.lastRemaining;this.lastRemaining=s.remaining;
    for(let k=0;k<4;k++){
      let n=Math.min(cap,s.helpers?.[k]||0),group=this.rigs[k];
      for(let j=0;j<n;j++){
        let a=group[j]||(group[j]=this._createActor(k,j));if(!a.root.isEnabled())a.root.setEnabled(true);
        if(!a.target||time>=a.nextWork||(!this._safe(s,a.target.x,a.target.z)&&k!==3)){
          if(!s.phase||!a.target)this._job(s,p,a,time);else a.nextWork=time+5;
        }
        this._animate(a,time,dt,s,p);
        if(massChanged&&a.working&&time-a.lastFx>.47+(.13*j)){a.lastFx=time;this._helperBurst(s,a,time)}
      }
      for(let j=n;j<group.length;j++)if(group[j]?.root.isEnabled())group[j].root.setEnabled(false)
    }
    this._updateParticles(time)
  }
  dispose(){
    for(let set of this.rigs)for(let a of set){
      for(let m of a.root.getChildMeshes(false))this.shadow?.removeShadowCaster?.(m,false)
    }
    this.root.dispose(false,false);for(let mat of Object.values(this.mats))mat.dispose(true,true);this.rigs=[[],[],[],[]];this._particleObjects=[];
  }
}
if(typeof module!=='undefined')module.exports=BabylonFarmHelpers;
