/* HAYWIRE Farm Environment — actual indexed Babylon.js meshes and PBR materials.
 * Original art & architecture, with locally bundled CC0 / original authored textures.
 * Does not own simulation, camera, pile or input. */
class BabylonFarmWorld {
  constructor(scene, shadow, materials={}) {
    const B = BABYLON;
    this.B=B; this.scene=scene; this.shadow=shadow; this.materials={};
    this.textures=[]; this.meshes=[]; this.nodes=[]; this.batches=new Map();
    this.anim=[]; this.seed=294983; this.region='central';
    this.boxData=B.VertexData.CreateBox({size:1});
    this.sphereData=B.VertexData.CreateSphere({diameter:1,segments:5});
    this.leafData=B.VertexData.CreateSphere({diameter:1,segments:1});
    this.groups={woodDark:'wood',woodLight:'wood',red0:'red1',red2:'red1',roofWood:'wood',trunk:'wood',leafDark:'leafMid',leafLight:'leafMid',grassDark:'grassMid',grassLight:'grassMid',roofDeep:'roofRed'};
    for (const m of [
      ['ground','#ffffff',.98,0,'farm-ground',true],
      ['meadow','#a5b170',1,0,'grass',false],
      ['field','#c6a36a',1,0,'soil',false],
      ['stone','#9d9382',.93,0,'stone',false],
      ['wood','#bba17c',.85,0,'wood',false],
      ['woodDark','#68513c',.9,0,'wood',false],
      ['woodLight','#d2b896',.85,0,'wood',false],
      ['red0','#a85a42',.93,0,'redpaint',false],
      ['red1','#bd694d',.93,0,'redpaint',false],
      ['red2','#8d4939',.95,0,'redpaint',false],
      ['cream','#f2dec1',.93,0,'plaster',false],
      ['roofRed','#c78762',.85,0,'roof',false],
      ['roofDeep','#a66c50',.89,0,'roof',false],
      ['roofWood','#8e7560',.92,0,'wood',false],
      ['trunk','#856946',1,0,'wood',false],
      ['leafDark','#6c8440',.94,0,'leaves',false],
      ['leafMid','#8f9e4f',.94,0,'leaves',false],
      ['leafLight','#b0b966',.9,0,'leaves',false],
      ['grassDark','#52733d',.94,0,null,false],
      ['grassMid','#758b45',.94,0,null,false],
      ['grassLight','#adb468',.93,0,null,false],
      ['straw','#d4b06b',.95,0,'straw',false],
      ['dark','#342a23',.96,0,null,false],
      ['metal','#56534b',.64,.35,null,false],
      ['iron','#3e4341',.45,.55,null,false],
      ['glass','#344f57',.3,.06,null,false],
      ['window','#ccab68',.5,0,null,false],
      ['gold','#d8a85c',.65,.2,null,false],
      ['creamFlower','#f9e9be',.9,0,null,false],
      ['goldFlower','#edbd4f',.9,0,null,false],
      ['tarp','#758b93',.85,0,null,false]
    ]) this.makeMat(...m);
    this.terrain();
    this.region='barn-left'; this.barn(-13.5,-24,7,6,-.20,'red');
    this.region='barn-right'; this.barn(14.5,-23.6,8,6.8,.10,'cream');
    this.region='barn-side'; this.barn(24.5,-10,7,6,.55,'red',true);
    this.region='outbuildings';
    this.barn(-33,-27,10,8,.0,'red',true);
    this.barn(36.5,-35.5,9,11,0,'cream',true);
    this.barn(39.5,24,11,8,0,'red',true);
    this.region='gate'; this.gate();
    this.region='detail-l'; this.props();
    this.region='pasture'; this.pasture();
    this.region='orchard'; this.orchard();
    this.region='meadow'; this.grass();
    this.flush();
    this.makeWindmill(); this.makeBirds();
  }
  rand(){ this.seed=(Math.imul(this.seed,1664525)+1013904223)|0; return (this.seed>>>0)/4294967296; }
  rr(a,b){return a+(b-a)*this.rand();}
  tint(c,f=1){return [Math.min(1,c[0]*f),Math.min(1,c[1]*f),Math.min(1,c[2]*f),1];}
  makeMat(name,hex,rough,metal,map,tile){
    const B=this.B,m=new B.PBRMaterial('farm-'+name,this.scene);
    m.albedoColor=B.Color3.FromHexString(hex); m.metallic=metal; m.roughness=rough;
    m.environmentIntensity=.60; m.specularIntensity=.42; m.directIntensity=1;
    // PBR's color uniforms are linear, not palette sRGB. Richer diffuse tints
    // keep weathered red paint, clay and foliage saturated under bright sky.
    const vivid={
      meadow:[.33,.44,.12],wood:[.49,.32,.17],woodDark:[.15,.083,.035],woodLight:[.64,.44,.23],
      red0:[.76,.65,.54],red1:[.88,.78,.69],red2:[.60,.51,.43],cream:[.89,.74,.51],
      roofRed:[.58,.195,.066],roofDeep:[.36,.111,.039],roofWood:[.32,.17,.077],trunk:[.29,.15,.056],
      leafDark:[.16,.27,.052],leafMid:[.29,.43,.089],leafLight:[.46,.58,.12],
      grassDark:[.095,.22,.035],grassMid:[.22,.35,.066],grassLight:[.36,.45,.085]
    };
    if(vivid[name])m.albedoColor=new B.Color3(...vivid[name]);
    if(name.startsWith('grass')||name.startsWith('leaf')) {
      m.specularIntensity=.08; m.environmentIntensity=.50;
      // Suppress the dielectric sheen which read as white grass in review.
      m.indexOfRefraction=1.08;
    }
    m.usePhysicalLightFalloff=false; m.backFaceCulling=true;
    if(map){
      const uri='assets/world/'+map;
      const t = new B.Texture(uri+'-albedo.webp?v=10',this.scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
      t.wrapU=tile?B.Texture.CLAMP_ADDRESSMODE:B.Texture.WRAP_ADDRESSMODE;
      t.wrapV=tile?B.Texture.CLAMP_ADDRESSMODE:B.Texture.WRAP_ADDRESSMODE;
      t.gammaSpace=true; t.anisotropicFilteringLevel=4; m.albedoTexture=t; this.textures.push(t);
      const n=new B.Texture(uri+'-normal.webp?v=10',this.scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
      n.wrapU=t.wrapU;n.wrapV=t.wrapV; n.gammaSpace=false; n.level=name==='ground'?.68:(['wood','redpaint','roof','plaster','stone'].includes(map)?.72:map==='leaves'?.54:.56);
      m.bumpTexture=n; m.invertNormalMapY=true; this.textures.push(n);
      // One shared square grayscale micrograin tile adds near-ground material
      // contrast well below the resolution of the 100 m terrain macro map.
      if(name==='ground'&&m.detailMap){
        const d=new B.Texture('assets/world/soil-detail.webp?v=10',this.scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
        d.wrapU=d.wrapV=B.Texture.WRAP_ADDRESSMODE;
        d.uScale=d.vScale=84; d.anisotropicFilteringLevel=4;d.gammaSpace=false;d.hasAlpha=true; 
        m.detailMap.texture=d; m.detailMap.isEnabled=true; 
        m.detailMap.diffuseBlendLevel=.37; m.detailMap.bumpLevel=.27;m.detailMap.roughnessBlendLevel=0; this.textures.push(d);
      }
    }
    if (name==='window') { m.emissiveColor=B.Color3.FromHexString('#8f6325'); m.emissiveIntensity=.18; }
    if(name.startsWith('grass')||name.endsWith('Flower')) m.backFaceCulling=false;
    this.materials[name]=m; return m;
  }
  batch(mat,cast=true,region=this.region){
    mat=this.groups[mat]||mat;const key=region+'|'+mat+'|'+(cast?1:0);
    if(!this.batches.has(key)) this.batches.set(key,{name:key,mat,cast,pos:[],idx:[],nor:[],uv:[],col:[]});
    return this.batches.get(key);
  }
  batchColor(mat,v){
    const a=this.materials[mat].albedoColor,b=this.materials[this.groups[mat]||mat].albedoColor;
    return [v*a.r/Math.max(.001,b.r),v*a.g/Math.max(.001,b.g),v*a.b/Math.max(.001,b.b),1];
  }
  rot(p,rx,ry,rz){let [x,y,z]=p;
    if(rx){const c=Math.cos(rx),s=Math.sin(rx);[y,z]=[y*c-z*s,y*s+z*c]}
    if(rz){const c=Math.cos(rz),s=Math.sin(rz);[x,y]=[x*c-y*s,x*s+y*c]}
    if(ry){const c=Math.cos(ry),s=Math.sin(ry);[x,z]=[x*c+z*s,-x*s+z*c]}
    return [x,y,z];
  }
  box(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,cast=true,clr=1, uvScale=null){
    const t=this.boxData, g=this.batch(mat,cast), base=g.pos.length/3;
    for(let i=0;i<t.positions.length/3;i++){
      const q=this.rot([t.positions[i*3]*w,t.positions[i*3+1]*h,t.positions[i*3+2]*d],rx,ry,rz),
            n=this.rot(t.normals.slice(i*3,i*3+3),rx,ry,rz);
      g.pos.push(q[0]+x,q[1]+y,q[2]+z);g.nor.push(...n);
      const a=t.normals.slice(i*3,i*3+3).map(Math.abs);
      const uw=(a[0]>.5?d:w), vh=(a[1]>.5?d:h);
      const su=uvScale??.85;
      g.uv.push(t.uvs[i*2]*Math.max(.08,uw*su),t.uvs[i*2+1]*Math.max(.08,vh*su));
      g.col.push(...this.batchColor(mat,clr));
    }
    for(const i of t.indices) g.idx.push(base+i);
  }
  quad(mat,q,cast=true,clr=1,scale=1){
    const g=this.batch(mat,cast),base=g.pos.length/3;
    const a=q[0], b=q[1],c=q[2],u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],nd=Math.hypot(...n)||1;n=n.map(x=>x/nd);
    for(const j of [0,1,2,3]) {g.pos.push(...q[j]);g.nor.push(...n);g.uv.push((j===1||j===2)?Math.hypot(...u)*scale:0,j>=2?Math.hypot(...v)*scale:0); g.col.push(...this.batchColor(mat,clr));}
    // Babylon uses left-handed front winding. Set consistent per-face normals.
    g.idx.push(base,base+2,base+1,base,base+3,base+2);
  }
  sphere(mat,x,y,z,sx,sy,sz,yaw=0,cast=true,clr=1,low=false,noise=.0){
    const t=low?this.leafData:this.sphereData,g=this.batch(mat,cast),base=g.pos.length/3;
    const phase=this.rr(0,6.28);
    for(let i=0;i<t.positions.length/3;i++){
      const vx=t.positions[i*3],vy=t.positions[i*3+1],vz=t.positions[i*3+2];
      const variation=1+noise*Math.sin(vx*17+vy*9+phase)*Math.cos(vz*15-vy*7+phase);
      const q=this.rot([vx*sx*variation,vy*sy*variation,vz*sz*variation],0,yaw,0);
      const n=this.rot([t.normals[i*3]/sx,t.normals[i*3+1]/sy,t.normals[i*3+2]/sz],0,yaw,0),len=Math.hypot(...n)||1;
      g.pos.push(x+q[0],y+q[1],z+q[2]);g.nor.push(...n.map(k=>k/len));
      g.uv.push(t.uvs[i*2]*sx*.62,t.uvs[i*2+1]*sy*.62);
      const tone=clr*(.84+.24*(vy+.5)+.045*Math.sin(phase+vx*12)); g.col.push(...this.batchColor(mat,tone));
    }
    for(const i of t.indices)g.idx.push(base+i);
  }
  branch(mat,a,b,ra,rb,cast=true,nseg=7,clr=1){
    const g=this.batch(mat,cast),base=g.pos.length/3, d=b.map((x,i)=>x-a[i]),len=Math.hypot(...d)||1,D=d.map(x=>x/len);
    let U=Math.abs(D[1])<.95?[-D[2],0,D[0]]:[1,0,0],ul=Math.hypot(...U)||1;U=U.map(x=>x/ul);
    const V=[D[1]*U[2]-D[2]*U[1],D[2]*U[0]-D[0]*U[2],D[0]*U[1]-D[1]*U[0]];
    for(let k=0;k<2;k++)for(let j=0;j<=nseg;j++){
      const ph=j/nseg*Math.PI*2, n=U.map((x,i)=>x*Math.cos(ph)+V[i]*Math.sin(ph));const r=k?rb:ra, pt=k?b:a;
      g.pos.push(...pt.map((x,i)=>x+r*n[i]));g.nor.push(...n);g.uv.push(j/nseg*Math.PI*2*Math.max(ra,rb),k*len*.75);g.col.push(...this.batchColor(mat,clr));
    }
    for(let j=0;j<nseg;j++){const i=base+j,t=i+nseg+1;g.idx.push(i,t,i+1,i+1,t,t+1);}
  }
  triangle(mat,a,b,c,cast=true,clr=1){
    const g=this.batch(mat,cast),base=g.pos.length/3, d=b.map((x,i)=>x-a[i]),e=c.map((x,i)=>x-a[i]),n=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]],l=Math.hypot(...n)||1;
    for(const [i,p] of [a,b,c].entries()){g.pos.push(...p);g.nor.push(...n.map(x=>x/l));g.uv.push(i===1?1:0,i===2?1:0);g.col.push(...this.batchColor(mat,clr));}
    g.idx.push(base,base+2,base+1);
  }
  flush(){
    const B=this.B;
    for(const g of this.batches.values()){
      if(!g.idx.length)continue;
      const m=new B.Mesh('world:'+g.name,this.scene),v=new B.VertexData();
      v.positions=g.pos;v.indices=g.idx;v.normals=g.nor;v.uvs=g.uv;v.colors=g.col;
      v.applyToMesh(m);m.material=this.materials[g.mat];m.isPickable=false;
      m.receiveShadows=true;m.freezeWorldMatrix();m.hasVertexAlpha=false;
      this.meshes.push(m); if(this.shadow&&g.cast) this.shadow.addShadowCaster(m);
    }
    this.batches.clear();
  }
  elevation(x,z){
    let r=Math.max(Math.abs(x),Math.abs(z)),t=Math.max(0,Math.min(1,(r-57)/27)); t=t*t*(3-2*t);
    const wave=(u,v,w,sx,sz)=>Math.exp(-(((x-u)/sx)**2+((z-v)/sz)**2))*w;
    // Two ridges frame the hay mound from the main approach, with a distant
    // saddle at center. Height starts only beyond the collision-flat farm.
    const ridge=wave(-60,94,32,58,49)+wave(67,107,37,68,55)+wave(-124,48,22,65,70)+wave(140,37,24,68,75)+wave(0,175,25,94,78);
    const detail=3.1*Math.sin(x*.040+z*.014)+2.5*Math.cos(z*.050-x*.007);
    return -.05+t*(4.2+ridge+detail);
  }
  terrain(){
    const B=this.B,scene=this.scene;
    // Central terrain is gameplay-flat; moving & collision stay exactly in
    // the simulation's coordinates. The ground texture blends a curved
    // dirt track, packed yard, grass/scattered straw and wheel marks.
    const m=B.MeshBuilder.CreateGround('farm playable terrain',{width:114,height:114,subdivisions:8},scene);
    m.material=this.materials.ground;m.receiveShadows=true;m.isPickable=false;this.meshes.push(m);
    // Contiguous rolling fields beyond the player boundary. A real subdivided
    // terrain mesh (not billboard); height blends seamlessly around the yard.
    const n=64, span=440,pos=[],uv=[],idx=[],clr=[],nor=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=-span/2+span*i/n,z=-span/2+span*j/n,y=this.elevation(x,z)-.10;
      pos.push(x,y,z);uv.push(x*.15,z*.15);const d=.82+.12*Math.sin(x*.034+z*.05)+.12*Math.sin(x*.083-z*.025);clr.push(d*.99,d,Math.max(.72,d*.84),1);
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){let a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;idx.push(a,b,c,b,d,c);}
    B.VertexData.ComputeNormals(pos,idx,nor); const v=new B.VertexData();v.positions=pos;v.indices=idx;v.uvs=uv;v.normals=nor;v.colors=clr;
    const hills=new B.Mesh('farm hills',scene);v.applyToMesh(hills);hills.material=this.materials.meadow;hills.isPickable=false;hills.receiveShadows=false;hills.freezeWorldMatrix();this.meshes.push(hills);
  }
  local(cx,cz,yaw,x,z){return [cx+x*Math.cos(yaw)+z*Math.sin(yaw),cz-x*Math.sin(yaw)+z*Math.cos(yaw)]}
  barn(cx,cz,w,d,yaw,style,small=false){
    const H=w*.47, roofRise=w*.24, col=style==='red'?'red':'cream';
    const tr=(x,y,z)=>{const q=this.local(cx,cz,yaw,x,z);return[q[0],y,q[1]]};
    const bx=(mat,x,y,z,a,b,c,rx=0,rz=0,clr=1,uv=null)=>{const q=tr(x,y,z);this.box(mat,...q,a,b,c,rx,yaw,rz,true,clr,uv);}
    const fr=(mat,a,b,r,rr,clr=1)=>this.branch(mat,tr(...a),tr(...b),r,rr,true,6,clr);
    const doorW=w*.36, doorH=H*.72, wx=w*.345, wy=H*.48, ww=w*.17,wh=H*.31,wall=.14,foundation=.38;
    // Full stone footing following the collision footprint. Door threshold is stone.
    bx('stone',0,.18,0,w+.12,.36,d+.12,0,0,.95);
    for(let j=0;j<2;j++){
      const z=-(d/2)+j*d;
      for(let i=0;i<Math.ceil(w/.52);i++){
        const x=-w/2+.26+i*.52;if(x>w/2-.1)continue;
        bx('stone',x,.19,z,.49,.28,.17,0,0,this.rr(.82,1.13));
      }
    }
    // Floor and dim backing, open front with actual door and window recesses.
    bx('woodDark',0,.39,0,w-.3,.11,d-.3,0,0,.65);
    bx('dark',0,H/2+.36,d/2-.18,w-.22,H-.05,.2);
    const planks=style==='red'&&!small, pWidth=.245;
    const front=(x,y,z,a,b,c,clr=1)=>{
      if(col==='red') bx('red'+Math.floor(this.rand()*3),x,y,z,a,b,c,0,0,clr);
      else bx('cream',x,y,z,a,b,c,0,0,clr);
    };
    if(planks){
      for(let z=-d/2+.13;z<=d/2+.03;z+=pWidth)for(let side of [-1,1]){
        if(Math.abs(z)<.72){ // framed side window opening, lower/upper planks
          front(side*w/2,(wy-wh/2+.36)/2,z,.12,wy-wh/2-.36,pWidth-.013,this.rr(.92,1.08));
          front(side*w/2,(H+.36+wy+wh/2)/2,z,.12,H+.36-(wy+wh/2),pWidth-.013,this.rr(.88,1.09));
        }else front(side*w/2,H/2+.36,z,.12,H,pWidth-.015,this.rr(.86,1.13));
      }
      for(let x=-w/2+.12;x<w/2;x+=pWidth){
        const door=Math.abs(x)<doorW*.5, win=Math.abs(Math.abs(x)-wx)<ww*.5;
        if(door){const top=H+.36-(doorH+.38);if(top>0)front(x,doorH+.38+top/2,-d/2,pWidth-.012,top,.12,this.rr(.91,1.1))}
        else if(win){
          const lower=wy-wh/2-.36;if(lower>0)front(x,.36+lower/2,-d/2,pWidth-.012,lower,.12,this.rr(.91,1.11));
          const upper=H+.36-wy-wh/2;if(upper>0)front(x,wy+wh/2+upper/2,-d/2,pWidth-.012,upper,.12,this.rr(.89,1.1))
        }else front(x,H/2+.36,-d/2,pWidth-.012,H,.12,this.rr(.91,1.08));
        front(x,H/2+.36,d/2,pWidth-.01,H,.12,this.rr(.89,1.08));
      }
    }else{
      front(0,H/2+.36,d/2,w,H,.14,.98);
      for(let side of [-1,1]){
        // side walls segmented around window cutout
        front(side*w/2,H/2+.36,(-d/2-.72)/2,.14,H,d/2-.72,.98);
        front(side*w/2,H/2+.36,(d/2+.72)/2,.14,H,d/2-.72,.99);
        front(side*w/2,(wy-wh/2+.36)/2,0,.14,wy-wh/2-.36,1.44,.99);
        front(side*w/2,(H+.36+wy+wh/2)/2,0,.14,H+.36-wy-wh/2,1.44,.98);
        // Front wall: pier between opening and window, outer pier, window top/bot.
        const xmin=doorW/2,xmax=wx-ww/2;
        if(xmax>xmin) front(side*(xmax+xmin)/2,H/2+.36,-d/2,xmax-xmin,H,.14,.98);
        const edge=wx+ww/2;
        if(w/2>edge) front(side*(edge+w/2)/2,H/2+.36,-d/2,w/2-edge,H,.14,1);
        front(side*wx,(wy-wh/2+.36)/2,-d/2,ww,wy-wh/2-.36,.14,1);
        front(side*wx,(H+.36+wy+wh/2)/2,-d/2,ww,H+.36-wy-wh/2,.14,1);
      }
      front(0,(doorH+.38+H+.36)/2,-d/2,doorW,H+.36-doorH-.38,.14,1);
    }
    // Gables built of real varied plank strips or continuous plaster triangles.
    for(const z of [-d/2,d/2]){
      if(col==='red'){
        for(let x=-w/2+.10;x<w/2;x+=.22){const hi=roofRise*(1-Math.abs(x)/(w/2));if(hi>.08)front(x,H+.36+hi/2,z,.212,hi,.13,this.rr(.89,1.1));}
      }else{
        const mat='cream',a=tr(-w/2,H+.36,z),b=tr(w/2,H+.36,z),c=tr(0,H+.36+roofRise,z);
        if(z<0)this.triangle(mat,b,a,c,true,1);else this.triangle(mat,a,b,c,true,1);
      }
    }
    // Framing: corner posts, horizontal timber and braces.
    for(let side of [-1,1])for(let end of [-1,1]) bx('woodDark',side*(w/2-.01),H/2+.36,end*(d/2-.01),.22,H+.12,.22,0,0,.88);
    for(let side of [-1,1]){bx('woodDark',side*w/2,H+.36,0,.20,.22,d+.34,0,0,.92);bx('woodDark',side*w/2,.43,0,.21,.16,d+.15,0,0,.92);}
    for(let z of [-d/2-.08,d/2+.08]) bx('woodDark',0,H+.36,z,w+.12,.23,.21,0,0,.88);
    for(let s of [-1,1]){
      // Diagonal roof fascia at front/back: cylinder-free real beam.
      const A=[s*(w/2+.22),H+.3,-d/2-.29], C=[0,H+.4+roofRise,-d/2-.29];
      fr('woodDark',A,C,.11,.11,.9);
      fr('woodDark',[A[0],A[1],d/2+.29],[C[0],C[1],d/2+.29],.11,.11,.9);
    }
    const angle=Math.atan2(roofRise,w/2), roofLen=Math.hypot(w/2+.24,roofRise+.12);
    for(let side of [-1,1]){
      // Smooth textured under-roof. Individual strips / terracotta tiles add
      // physical thickness and varying color, not merely painted seams.
      bx(col==='red'?'roofWood':'roofDeep',side*(w/4+.06),H+.44+roofRise/2,0,roofLen,.12,d+.56,0,side*-angle,.95,.78);
      if(!small){
        const nrow=Math.ceil(roofLen/(col==='red'?.52:.34));const pitch=roofLen/nrow;
        for(let row=0;row<nrow;row++){
          const dist=(row+.45)*pitch, xx=side*dist*Math.cos(angle),yy=H+.44+roofRise-dist*Math.sin(angle);
          if(col==='red'){
            // Horizontal rows and individual narrow weathered boards.
            for(let k=0;k<Math.ceil((d+.52)/.62);k++){
              const z=-d/2-.23+(k+.5)*.62;
              bx('roofWood',xx,yy+.085,z,pitch+.03,.08,.607,0,-side*angle,this.rr(.76,1.16),.9);
            }
          }else{
            for(let k=0;k<Math.ceil((d+.49)/.42);k++){
              const z=-d/2-.23+(k+.5)*.42+(row%2)*.10;
              bx(this.rand()<.17?'roofDeep':'roofRed',xx,yy+.10,z,pitch+.065,.075,.413,0,-side*angle,this.rr(.83,1.16),.75);
            }
          }
        }
      }
    }
    bx(col==='red'?'woodDark':'roofRed',0,H+.48+roofRise,0,.26,.23,d+.60,0,0,.97);
    if(col==='cream'){
      const q=tr(w*.31,H+roofRise*.35+.9,d*.21);
      this.box('stone',...q,.62,1.55,.65,0,yaw,0,true,1);
      this.box('stone',q[0],q[1]+.79,q[2],.80,.16,.83,0,yaw,0,true,.87);
      this.box('dark',q[0],q[1]+.89,q[2],.47,.03,.46,0,yaw,0,true,1);
    }
    // Actual recessed windows with glass panes, wooden jamb, sill and mullions.
    for(let side of [-1,1]){
      const x=side*wx,z=-d/2-.035, h=wh*.96;
      bx('dark',x,wy,z,.98*ww,h,.12);
      bx('glass',x,wy,z-.07,ww*.80,h*.80,.06);
      for(let q of [-1,1]) bx('woodDark',x+q*ww/2,wy,z-.11,.13,h+.17,.15);
      for(let q of [-1,1]) bx('woodDark',x,wy+q*h/2,z-.11,ww+.24,.14,.16);
      bx('woodLight',x,wy-h*.49,z-.18,ww+.25,.10,.25);
      bx('woodLight',x,wy,z-.13,.085,h,.115);bx('woodLight',x,wy,z-.13,ww,.08,.11);
    }
    for(let side of [-1,1]){
      bx('dark',side*w/2,wy,0,.12,wh,1.38);
      bx('glass',side*(w/2+.07),wy,0,.06,wh*.80,1.20);
      for(let q of [-1,1]) bx('woodDark',side*(w/2+.11),wy,q*.72,.15,wh+.14,.13);
      for(let q of [-1,1]) bx('woodDark',side*(w/2+.12),wy+q*wh/2,0,.16,.13,1.55);
      bx('woodLight',side*(w/2+.135),wy,0,.12,.075,1.43);
      bx('woodLight',side*(w/2+.135),wy,0,.12,wh,.075);
    }
    // Gable hayloft hatch.
    const loftY=H+.36+roofRise*.39, loftW=Math.min(1.24,w*.18), loftH=roofRise*.58;
    bx('dark',0,loftY,-d/2-.06,loftW,loftH,.075);
    for(let s of [-1,1]) bx('woodDark',s*(loftW/2+.055),loftY,-d/2-.12,.13,loftH+.12,.14);
    for(let s of [-1,1]) bx('woodDark',0,loftY+s*(loftH/2+.055),-d/2-.12,loftW+.22,.13,.14);
    // Open workshop with visible inner depth (solid collision unchanged).
    bx('woodDark',0,doorH+.4,-d/2-.08,doorW+.32,.23,.24,0,0,.9);
    for(let side of [-1,1]){
      bx('woodDark',side*(doorW/2+.07),doorH/2+.35,-d/2-.10,.20,doorH+.12,.22);
      // Door wings hang outward, tilted into the front vestibule.
      const wingW=doorW*.48, theta=side*.48;
      const pivot=side*doorW/2;
      for(let k=0;k<Math.ceil(wingW/.25);k++){
        const lx=(k+.5)*.25,xx=pivot+side*lx*Math.cos(theta), zz=-d/2-.12-lx*Math.sin(Math.abs(theta));
        const q=tr(xx,doorH/2+.35,zz);this.box('wood',...q,.236,doorH,.105,0,yaw+side*theta,0,true,this.rr(.82,1.08),.73);
      }
      const xx=pivot+side*wingW*.5*Math.cos(theta),zz=-d/2-.21-wingW*.5*Math.sin(Math.abs(theta)),q=tr(xx,.78,zz);
      this.box('woodDark',...q,wingW,.13,.13,0,yaw+side*theta,0,true,.88);
      const q2=tr(xx,doorH-.12,zz);this.box('woodDark',...q2,wingW,.13,.13,0,yaw+side*theta,0,true,.9);
    }
    // Wooden workbench and shelves visible through opening.
    bx('woodDark',0,1.28,d*.21,w*.44,.16,.90,0,0,.78);
    for(let i=-1;i<=1;i++) bx('woodDark',i*w*.18,.80,d*.21,.16,.82,.67,0,0,.68);
    bx('woodLight',-w*.29,1.74,d*.13,.30,.115,.80,0,0,.7);
    const q=tr(-w*.27,1.43,d*.17);this.box('metal',...q,.30,.18,.38,0,yaw,0,true,.80);
    // Rain-gutters and pipe.
    if(!small){
      for(let side of [-1,1]){
        fr('iron',[side*(w/2+.44),H+.23,-d/2-.40],[side*(w/2+.44),H+.23,d/2+.42],.052,.052,.93);
        fr('iron',[side*(w/2+.32),H+.16,-d/2-.25],[side*(w/2+.32),.49,-d/2-.25],.043,.043,.9);
      }
    }
  }
  fence(a,b,h=1.08,posts=0){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),num=posts||Math.ceil(len/2.2);
    for(let i=0;i<=num;i++){
      const t=i/num,x=a[0]+dx*t,z=a[1]+dz*t;
      this.box('woodDark',x,h*.48,z,.19,h+.15,.19,0,angle,0,true,this.rr(.88,1.12),.73);
      this.box('woodLight',x,h+.06,z,.215,.075,.215,0,angle,0,true,1);
      if(i<num){const c=(i+.5)/num,xx=a[0]+dx*c,zz=a[1]+dz*c;
        for(let q of [.35,.71])this.box('wood',xx,h*q,zz,.095,.19,len/num+.04,0,angle,0,true,this.rr(.78,1.08),.66);}
    }
  }
  gate(){
    // Exact original fence collision footprints at the arrival gateway.
    this.fence([-5.28,-44],[-5.28,-37],1.11,3);this.fence([5.52,-44],[5.52,-37],1.11,3);
    this.fence([-11,-37],[-5.00,-37],1.07,3);this.fence([5.00,-37],[11,-37],1.07,3);
    for(let k of [-1,1]){
      const x=k*4.75,z=-36.85;
      this.box('stone',x,.085,z,.30,.17,.30,0,0,0,true,.83);
      this.box('woodDark',x,1.17,z,.18,2.27,.20,0,0,0,true,.88);
      this.box('woodLight',x,2.32,z,.21,.07,.22,0,0,0,true,.86);
      this.box('woodDark',x-k*.27,2.12,z,.65,.095,.10,0,0,0,true,.88);
      this.branch('wood',[x,1.65,z],[x-k*.40,2.10,z],.041,.041,true,5,.88);
      // Slim black hanging enclosure, no cones or full sphere caps. It is
      // intentionally a small scene accent rather than blocking the barn.
      const lx=x-k*.52,lz=z;
      this.box('iron',lx,2.030,lz,.031,.19,.031,0,0,0,true,.88);
      this.box('window',lx,1.79,lz,.15,.24,.15,0,0,0,true,.76);
      for(let i of [-1,1])for(let j of [-1,1]){
        this.box('iron',lx+i*.078,1.79,lz+j*.078,.016,.274,.016,0,0,0,true,.88);
      }
      this.box('iron',lx,1.65,lz,.185,.035,.185,0,0,0,true,.85);
      this.box('iron',lx,1.94,lz,.245,.047,.245,0,0,0,true,.88);
      this.box('iron',lx,1.975,lz,.16,.031,.16,0,0,0,true,.85);
    }
  }
  crate(x,z,size=.75,y=0,yaw=0){
    this.box('wood',x,y+size*.5,z,size,size,size,0,yaw,0,true,this.rr(.85,1.1),.8);
    for(let side of [-1,1])for(let h of [-1,1]){
      const q=this.local(x,z,yaw,0,side*size*.505);
      this.box('woodDark',q[0],y+size*.5+h*size*.43,q[1],size*.98,size*.095,.065,0,yaw,0,true,.88);
    }
    for(let q of [-1,1]){const a=this.local(x,z,yaw,q*size*.44,-size*.509);
      this.box('woodDark',a[0],y+size*.5,a[1],size*.10,size,.07,0,yaw,0,true,.90);}
    const a=this.local(x,z,yaw,0,-size*.52);
    this.box('woodLight',a[0],y+size*.5,a[1],size*.10,size*1.25,.075,0,yaw,-.77,true,.9);
  }
  barrel(x,z,r=.35,h=.82){
    const n=12;
    for(let k=0;k<n;k++){
      const a=k/n*6.283,xx=x+Math.sin(a)*r*.91,zz=z+Math.cos(a)*r*.91;
      this.box('wood',xx,h*.5,zz,r*.42,h,.07,0,a,0,true,this.rr(.76,1.15),1.1);
    }
    this.branch('woodDark',[x,.025,z],[x,h+.02,z],r*.87,r*.87,true,12,.86);
    for(let y of [.15,h-.17])this.branch('iron',[x,y,z],[x,y+.067,z],r,r,true,12,.95);
    this.box('woodDark',x,h+.019,z,r*.32,.05,.04,0,.9,0,true,.9);
  }
  looseStraw(x,z,r=.7,amount=16,baseY=.02){
    // Scattered very small incidental straw, never a decorative fake bale.
    for(let n=0;n<amount;n++){
      const a=this.rand()*Math.PI*2,rr=Math.sqrt(this.rand())*r,px=x+Math.cos(a)*rr,pz=z+Math.sin(a)*rr,dir=this.rand()*6.28,len=this.rr(.10,.49);
      this.branch('straw',[px,baseY+this.rr(.0,.04),pz],[px+Math.cos(dir)*len,baseY+this.rr(.018,.10),pz+Math.sin(dir)*len],.012,.004,false,3,this.rr(.82,1.2));
    }
  }
  props(){
    for (const p of [[-11.7,-27.8],[-15.5,-27.6],[16.8,-27.7],[10.6,-27.7],[22,-15.1],[27.4,-14.3]]) this.barrel(...p);
    for(const p of [[-16.5,-29,.83,0,.16],[-17.35,-28.8,.67,0,-.12],[-16.5,-29,.66,.83,-.17],[17.5,-27.9,.76,0,.21],[17.7,-27.8,.57,.76,.03],[22.1,-16.6,.68,0,.30]])this.crate(...p);
    // Cart in matching blocked box [-9.1,-38.5,2.2,1.5].
    const x=-8,z=-37.75;
    this.box('wood',x,.70,z,1.72,.16,1.23,0,.02,0,true,.95);
    for(let s of [-1,1]){this.box('woodDark',x+s*.84,.89,z,.14,.30,1.24,0,0,0,true,.92);this.box('wood',x+s*.54,.43,z,.13,.16,1.56,0,0,0,true,.86);}
    for(let s of [-1,1]){
      const xx=x+s*.92;
      this.branch('woodDark',[xx-.08,.46,z],[xx+.08,.46,z],.46,.46,true,16,.85);
      this.branch('metal',[xx-.10,.46,z],[xx+.10,.46,z],.08,.08,true,6,1);
      for(let j=0;j<8;j++){const a=j/8*6.28;this.branch('wood',[xx,.46,z],[xx,.46+.40*Math.cos(a),z+.40*Math.sin(a)],.034,.034,true,5,.87);}
    }
    // Some packed loose straw in the cart and scattered near workshop doors.
    for(let i=0;i<5;i++)this.sphere('straw',x+this.rr(-.64,.64),.85,z+this.rr(-.40,.40),.50,.23,.39,this.rr(0,6.28),true,this.rr(.93,1.1),false,.11);
    for(let q of [[-16.4,-30.8],[-10.4,-29.2],[-7.8,-36], [7.8,-34.2],[18,-29.6],[12.1,-28.5],[20,-17]]) this.looseStraw(...q,.65,22);
    // Real farm wash buckets and leaning spades by facades.
    for(let [xx,zz] of [[-10.3,-27.8],[18.3,-27.7]]){
      this.branch('metal',[xx,.05,zz],[xx,.48,zz],.19,.25,true,10,1);
      this.branch('iron',[xx,.48,zz],[xx,.50,zz],.25,.25,true,10,.75);
      this.branch('wood',[xx+.55,.19,zz],[xx+.70,1.74,zz+.18],.028,.028,true,6,1);
      this.box('metal',xx+.54,.11,zz,.27,.27,.055,.17,.1,-.1,true,.94);
    }
  }
  pasture(){
    // Background field fence is outside normal walking area. Keeps the
    // orchard framed without changing the user's route to the heap.
    this.fence([-53,48],[-22,48],.86,14);this.fence([22,48],[53,48],.86,14);
    this.fence([-53,48],[-53,2],.86,18);this.fence([53,48],[53,2],.86,18);
    // Winding outer tracks/field ridges on the rolling landscape.
    for(let side of [-1,1])for(let k=0;k<8;k++){
      const z0=62+k*10;
      const pts=[];
      for(let t=0;t<=20;t++){
        const x=side*(22+t*7.5),z=z0+Math.sin(t*.23+k*.20)*3+x*.018,y=this.elevation(x,z)+.04;
        pts.push([x,y,z-1.0],[x,y,z+1.0]);
      }
      for(let t=0;t<20;t++){
        const a=pts[t*2],b=pts[t*2+1],c=pts[(t+1)*2+1],d=pts[(t+1)*2];
        // Dirt field bands only above terrain, far from interactive farm.
        const q=[a,b,c,d];if(side<0)q.reverse();
        this.quad('field',q,false,.86,.20);
      }
    }
  }
  tree(x,z,scale=1,far=false){
    const y=Math.max(0,this.elevation(x,z)),h=3.9*scale;
    const leanX=this.rr(-.44,.44)*scale,leanZ=this.rr(-.44,.44)*scale;
    this.branch('trunk',[x,y,z],[x+leanX,y+h*.80,z+leanZ],.28*scale,.09*scale,!far,8,.88);
    for(let i=0;i<(far?3:5);i++){
      const a=i/(far?3:5)*6.28+this.rr(-.31,.31),r=this.rr(.9,1.75)*scale,by=y+h*this.rr(.47,.72),tY=y+h*this.rr(.86,1.20),bx=x+Math.cos(a)*r,bz=z+Math.sin(a)*r;
      this.branch('trunk',[x+leanX*.62,by,z+leanZ*.62],[bx,tY-.48*scale,bz],.115*scale,.026*scale,!far,5,.88);
      // Layered overlapping lobes create the asymmetrical crown profile.
      const n=far?2:3;
      for(let k=0;k<n;k++){
        const ph=a+k*1.8,rr=this.rr(.10,.78)*scale,xx=bx+Math.cos(ph)*rr,zz=bz+Math.sin(ph)*rr,yy=tY+this.rr(-.6,.9)*scale;
        const mat=k===0?'leafDark':k===n-1?'leafLight':'leafMid';
        this.sphere(mat,xx,yy,zz,this.rr(1.7,2.52)*scale,this.rr(1.45,2.16)*scale,this.rr(1.7,2.49)*scale,ph,!far,this.rr(.90,1.10),far,.18);
      }
    }
    this.sphere('leafMid',x+leanX,y+h*1.15,z+leanZ,2.35*scale,2.14*scale,2.18*scale,.3,!far,1,far,.17);
  }
  orchard(){
    this.region='foreground trees';
    for(const p of [[-22,-35,1.48],[22,-36,1.32],[-31,-14,1.40],[29,-4,1.24],[-39,10,1.13],[39,9,1.48],[-41,31,1.31],[40,33,1.29],[-30,29,1.12],[27,34,1.20],[-24,22,1.04]])this.tree(...p,false);
    // Behind the barns, tall broad crowns emerge against the sky.
    this.region='orchard backdrop';
    for(const p of [[-24,-11,1.96],[-30,-4,1.67],[-22,12,1.54],[-29,17,1.73],[-21,30,1.63],[24,-12,1.92],[30,-1,1.76],[23,12,1.68],[29,20,1.57],[23,35,1.79]])this.tree(...p,true);
    for(let side of [-1,1]){
      this.region='orchard '+side;
      for(let j=0;j<3;j++)for(let i=0;i<6;i++){
        const x=side*(26+i*8.5)+this.rr(-1.8,1.8),z=8+j*11.1+this.rr(-1.3,1.3);
        if(Math.abs(x)<34&&z<16)continue;
        this.tree(x,z,this.rr(.72,1.13),i>2||j>1);
      }
    }
    // Long landscape rows of scattered trees, silhouette layer on the
    // hills. Low detail geometry, not flat images, cost shared batches.
    for(let side of [-1,1]){
      this.region='far hills';
      for(let i=0;i<19;i++){
        let x=side*this.rr(27,140),z=this.rr(70,126),sc=this.rr(1.2,2.0);
        this.tree(x,z,sc,true);
      }
      for(let i=0;i<7;i++) this.tree(side*this.rr(67,142),this.rr(-116,43),this.rr(.95,1.5),true);
    }
  }
  grassClump(x,z,scale,far=false){
    const y=Math.max(.012,this.elevation(x,z)+.06),n=far?4:10;
    for(let i=0;i<n;i++){
      const a=this.rand()*6.283,r=this.rr(.01,.17)*scale,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
      const height=this.rr(.085,.31)*scale,width=this.rr(.009,.023)*scale,bend=this.rr(.06,.19)*scale;
      const u=[Math.cos(a),0,Math.sin(a)],v=[-u[2],0,u[0]];
      const A=[xx-width*v[0],y,zz-width*v[2]],B=[xx+width*v[0],y,zz+width*v[2]],
            C=[xx+bend*.42*u[0]+width*.60*v[0],y+height*.61,zz+bend*.42*u[2]+width*.60*v[2]],
            D=[xx+bend*.42*u[0]-width*.60*v[0],y+height*.61,zz+bend*.42*u[2]-width*.60*v[2]],
            E=[xx+bend*u[0],y+height,zz+bend*u[2]];
      const g=this.batch('grassMid',false),off=g.pos.length/3,tone=this.rr(.76,1.05);
      const sunTip=this.rand()<.21;
      [A,B,C,D,E].forEach((p,j)=>{
        g.pos.push(...p);
        // A mildly upward normal creates consistent diffuse leaf response.
        g.nor.push(u[0]*.48,.877,u[2]*.48);
        g.uv.push(j%2,j<2?0:j<4?.6:1);
        const f=(j<2?.32:j<4?.65:.93)*tone;
        const c=j===4&&sunTip?[f*1.25,f*.95,f*.72,1]:[f*.91,f*1.08,f*.88,1];
        g.col.push(...c);
      });
      g.idx.push(off,off+2,off+1,off,off+3,off+2,off+3,off+4,off+2);
    }
  }
  groundMask(x,z){
    // Same approximate mask as the farm texture generator.
    const px=Math.sin((z+39)*.14)*1.25;
    const road=Math.abs(x-px)<(z<-28?3.2:4.6)&&z<-14;
    const yard=(x*x)/(19.7*19.7)+(z+1)*(z+1)/(17.7*17.7)<1;
    const barn=(Math.abs(z+26.0)<4.0&&Math.abs(x)>5.5&&Math.abs(x)<20.1)||(Math.abs(x-23.2)<5.6&&Math.abs(z+10.5)<5.1);
    return road||yard||barn;
  }
  grass(){
    this.region='near grass';
    for(let i=0;i<930;i++){
      const x=this.rr(-44,44),z=this.rr(-45,45);if(this.groundMask(x,z)||Math.hypot(x,z)<18)continue;
      if(Math.abs(x)>7&&Math.abs(x)<20&&z>-28&&z<-19)continue;
      this.grassClump(x,z,this.rr(.8,1.3),Math.abs(x)>31||z>25);
      if(this.rand()<.09){const y=.16+this.rr(.04,.13),mat=this.rand()<.74?'creamFlower':'goldFlower';
        this.branch('grassMid',[x,0,z],[x+.02,y,z+.03],.009,.005,false,3,.95);
        for(let a=0;a<4;a++){
          const ph=a*Math.PI*.5;
          const px=x+.02,pz=z+.03,ux=Math.cos(ph),uz=Math.sin(ph),vx=-uz,vz=ux; this.triangle(mat,[px,y+.005,pz],[px+ux*.052+vx*.024,y+.006,pz+uz*.052+vz*.024],[px+ux*.069,y+.009,pz+uz*.069],false,1);this.triangle(mat,[px,y+.005,pz],[px+ux*.069,y+.009,pz+uz*.069],[px+ux*.052-vx*.024,y+.006,pz+uz*.052-vz*.024],false,1);
        }
        this.sphere('goldFlower',x+.02,y+.012,z+.03,.035,.022,.035,0,false,1,true);
      }
    }
    // Dense tufts flanking arrival track: hand-placed rows, irregular edge.
    for(let side of [-1,1])for(let k=0;k<195;k++){
      const z=-44.8+this.rr(0,21),x=side*this.rr(3.35,6.85)+Math.sin((z+39)*.14)*1.25;
      if(this.groundMask(x,z))continue;this.grassClump(x,z,this.rr(.9,1.6),false);
    }
    // Crop/stubble texture broken by incidental 3D straw pieces on borders.
    for(let k=0;k<75;k++){let a=this.rr(-Math.PI,Math.PI),r=this.rr(17.3,20.0);this.looseStraw(Math.cos(a)*r,Math.sin(a)*r,.42,this.rr(4,8)|0);}
  }
  makeWindmill(){
    // Distant farm ventilation tower with actual continuously turning blades.
    const B=this.B,x=30,z=52,y=Math.max(0,this.elevation(x,z));
    const group=new B.TransformNode('farm windmill',this.scene); group.position.set(x,y,z);this.nodes.push(group);
    const make=(name,w,h,d,px,py,pz,mat,rot=0,parent=group)=>{
      const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},this.scene);m.parent=parent;m.position.set(px,py,pz);m.rotation.z=rot;m.material=this.materials[mat];m.isPickable=false;this.meshes.push(m);m.receiveShadows=true;return m;
    };
    for(let i=0;i<4;i++){
      const a=i/4*Math.PI*2+Math.PI*.25;
      const beam=make('windmill tower leg',.18,5.8,.18,Math.sin(a)*.60,2.9,Math.cos(a)*.60,'woodDark');
      beam.rotation.x=Math.cos(a)*.10;beam.rotation.z=-Math.sin(a)*.10;
    }
    for(let k=1;k<4;k++){
      for(let side of [-1,1]){make('windmill crossbeam',1.7,.13,.18,0,k*1.4,side*.56,'wood');make('windmill crossbeam',.18,.13,1.7,side*.56,k*1.4,0,'wood');}
    }
    make('windmill nacelle',1.08,.67,.84,0,5.70,-.06,'woodDark');
    const rotor=new B.TransformNode('farm wind rotor',this.scene);rotor.parent=group;rotor.position.set(0,5.7,-.55);this.nodes.push(rotor);
    for(let k=0;k<4;k++){
      const blade=new B.TransformNode('wind blade '+k,this.scene);blade.parent=rotor;blade.rotation.z=k*Math.PI/2;this.nodes.push(blade);
      make('windmill sail spine',.14,2.48,.10,0,1.30,0,'woodDark',0,blade);
      for(let j=0;j<8;j++)make('windmill sail beam',.60+.055*j,.075,.09,.14, .45+j*.25,0,'woodLight',-.08,blade);
      make('windmill sail',.66,1.78,.075,.21,1.36,.028,'cream',-.055,blade);
    }
    const hub=B.MeshBuilder.CreateSphere('windmill bronze hub',{diameter:.33,segments:8},this.scene);hub.parent=rotor;hub.material=this.materials.gold;hub.isPickable=false;this.meshes.push(hub);
    this.anim.push({node:rotor,rate:.75});
  }
  makeBirds(){
    // Single updatable mesh for a small genuinely 3D distant bird flock.
    // No sprite cards, no separate draw calls per bird.
    const B=this.B,n=5,ctx=this.scene,m=new B.Mesh('farm bird flock',ctx),p=[],idx=[],norm=[],uv=[];
    for(let k=0;k<n;k++) for(let j=0;j<15;j++) {p.push(0,0,0);norm.push(0,1,0);uv.push(0,0);idx.push(k*15+j);}
    const v=new B.VertexData();v.positions=p;v.indices=idx;v.normals=norm;v.uvs=uv;v.applyToMesh(m,true);
    const mat=new B.PBRMaterial('farm-bird-feathers',ctx); mat.albedoColor=B.Color3.FromHexString('#705848');mat.roughness=.93;mat.metallic=0;mat.backFaceCulling=false;
    m.material=mat;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;
    this.materials.birds=mat;this.meshes.push(m);this.birds={m,pos:p,n};
    this.updateBirds(0);
  }
  updateBirds(t){
    if(!this.birds)return;const {m,pos,n}=this.birds;
    for(let k=0;k<n;k++){
      const x=-48+((t*2.4+k*7.2+160)%112),z=39+k*3.0+Math.sin(t*.24+k)*3.4,y=12.6+k*.68+Math.sin(t*.42+k*.7)*.60;
      const s=.46+(k%3)*.05, flap=Math.sin(t*6.2+k*.73)*s*.70;
      const a=[x+s*.28,y,z],b=[x-s*.20,y,z+s*.10],c=[x-s*.20,y,z-s*.10],
      Wl=[x-s*.17,y+flap,z-s*1.21],Wr=[x-s*.17,y+flap,z+s*1.21],
      ul=[x-s*.45,y+flap*.53,z-s*.66],ur=[x-s*.45,y+flap*.53,z+s*.66],
      tail=[x-s*.58,y+.025,z];
      const q=[a,b,c,a,c,Wl,c,ul,Wl,a,Wr,b,b,Wr,ur];
      let i=k*45;for(const v of q){pos[i++]=v[0];pos[i++]=v[1];pos[i++]=v[2];}
    }
    m.updateVerticesData(this.B.VertexBuffer.PositionKind,pos,false,false);
  }
  update(p,s,time,quality){
    for(const a of this.anim) a.node.rotation.z=time*a.rate;
    this.updateBirds(time);
    if(this.materials.window)this.materials.window.emissiveIntensity=.15+.02*Math.sin(time*3.1)+.01*Math.sin(time*7.2);
  }
  dispose(){
    for(const m of this.meshes)m.dispose(false,false);
    for(const m of this.nodes)m.dispose(false,false);
    for(const m of Object.values(this.materials))m.dispose(false,false);
    for(const t of this.textures)t.dispose();
    this.meshes.length=this.nodes.length=this.textures.length=0;
  }
}
if(typeof globalThis !=='undefined')globalThis.BabylonFarmWorld=BabylonFarmWorld;
if(typeof module!=='undefined')module.exports=BabylonFarmWorld;
