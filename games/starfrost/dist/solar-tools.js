/* STARFROST solar operations — original, real 3D first-person tools and bounded cooling FX.
 * No external assets, no network, compatible with a bundled Three.js runtime. */
export const TOOL_IDS = Object.freeze(['bucket','lance','foam','gel','drill','siphon','pulse','projector','mortar','core']);
const PI=Math.PI, TAU=PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const between=(a,b,t)=>a+(b-a)*t;
const easing=x=>x*x*(3-2*x);
export function createToolRig(THREE,camera,scene){
  const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Y=vec(0,1,0), Z=vec(0,0,1);
  const group=new THREE.Group(); group.name='First person thermal operations rig'; camera.add(group);
  const rim=new THREE.PointLight(0xaacfff,2.1,1.8,1.5);rim.position.set(-0.35,0.15,-0.38);group.add(rim);
  const geo=[], mats=[], tex=[];
  const g=(s)=>{geo.push(s);return s;};
  const std=(c,metal=0.1,rough=.45,em=0x000000,ei=0)=>{const m=new THREE.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,emissive:em,emissiveIntensity:ei});mats.push(m);return m;};
  const basic=(c,opt={})=>{const m=new THREE.MeshBasicMaterial({color:c,...opt});mats.push(m);return m;};
  const M={ceramic:std(0xe4e9e8,.3,.38,0x526272,.07),dark:std(0x202d39,.25,.63,0x172635,.08),rubber:std(0x101e28,.08,.79,0x1e303c,.04),metal:std(0x91aebd,.74,.31,0x384757,.06),chrome:std(0xc8dae0,.83,.24,0x2b4a59,.05),amber:std(0xfbc14e,.45,.42,0x9d500c,.13),blue:std(0x156f97,.46,.27,0x087db4,.27),ice:std(0x7eeaeb,.28,.22,0x38cfff,.65),light:std(0xaefeff,.1,.25,0x60f9ff,2.6),red:std(0xf77249,.33,.4,0xe63d17,.28),glove:std(0x353f50,.04,.78,0x29303a,.06),cloth:std(0x697d91,.16,.62,0x213b4b,.04),skin:std(0x7288a3,.12,.52,0x3b506a,.08)};
  const waterMat=new THREE.MeshPhysicalMaterial({color:0x4ed8ff,metalness:.04,roughness:.11,transparent:true,opacity:.84,side:THREE.DoubleSide,emissive:0x07668f,emissiveIntensity:.32,depthWrite:false});mats.push(waterMat);
  const iceMat=std(0x9df5ff,.1,.16,0x1b9bab,.5);
  const boxGeo=g(new THREE.BoxGeometry(1,1,1)), sphereGeo=g(new THREE.SphereGeometry(1,14,9));
  function mesh(p,geometry,material,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);p.add(m);m.castShadow=false;m.receiveShadow=false;return m;}
  function box(p,x,y,z,sx,sy,sz,mat){let m=mesh(p,boxGeo,mat,x,y,z);m.scale.set(sx,sy,sz);return m;}
  function ell(p,x,y,z,sx,sy,sz,mat){let m=mesh(p,sphereGeo,mat,x,y,z);m.scale.set(sx,sy,sz);return m;}
  function cylinder(p,a,b,r1,r2,mat,segments=14,open=false){const av=Array.isArray(a)?vec(...a):a,bv=Array.isArray(b)?vec(...b):b; const d=bv.clone().sub(av);let m=mesh(p,g(new THREE.CylinderGeometry(r2,r1,Math.max(.0001,d.length()),segments,1,open)),mat);m.position.copy(av).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(Y,d.normalize());return m;}
  function ring(p,x,y,z,r,t,mat,axis='z',arc=TAU){let m=mesh(p,g(new THREE.TorusGeometry(r,t,7,24,arc)),mat,x,y,z);if(axis==='y')m.rotation.x=PI/2;else if(axis==='x')m.rotation.y=PI/2;return m;}
  function lineTube(p,points,r,mat,closed=false){let path=new THREE.CatmullRomCurve3(points.map(a=>vec(...a)),closed,'centripetal');return mesh(p,g(new THREE.TubeGeometry(path,24,r,7,closed)),mat);}
  function cap(p,z,r,mat){return cylinder(p,[0,0,z+.02],[0,0,z-.02],r,r,mat,20);}
  function band(p,z,r,mat,w=.028){return cylinder(p,[0,0,z+w/2],[0,0,z-w/2],r,r,mat,20);}
  function bolt(p,x,y,z,axis='z'){const a=vec(x,y,z),b=a.clone();b[axis]+=.013;cylinder(p,a,b,.014,.014,M.chrome,6);}
  function vent(p,x,y,z,side=1){for(let i=0;i<5;i++)box(p,x,y+i*.027,z+side*.004,.07,.012,.026,M.rubber);}
  function stripe(p,x,y,z,len=.17,dir=1){for(let i=0;i<4;i++){let b=box(p,x+(i-1.5)*len/5,y,z,len/7,.009,.042,M.dark);b.rotation.y=dir*.5;}}
  function label(p,txt,x,y,z,w=.13,h=.07,orientation='face'){
    if(typeof document==='undefined')return;
    const c=document.createElement('canvas');c.width=256;c.height=128;const q=c.getContext('2d');q.fillStyle='#142630';q.fillRect(0,0,256,128);q.strokeStyle='#76e3ed';q.lineWidth=4;q.strokeRect(7,7,242,114);q.fillStyle='#67cbd7';q.font='600 19px monospace';q.fillText('STARFROST  /  OPS',17,32);q.fillStyle='#f2f6f5';q.font='bold 38px monospace';q.fillText(txt,17,78);q.fillStyle='#ffce73';q.fillRect(17,91,220,7);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;tex.push(t);let m=new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide});mats.push(m);const obj=mesh(p,g(new THREE.PlaneGeometry(w,h)),m,x,y,z);if(orientation==='top')obj.rotation.x=-PI/2;if(orientation==='side')obj.rotation.y=PI/2;return obj;
  }
  function frame(p,x,y,z,w,h,d,mat=M.dark){box(p,x,y,z,w,h,d,mat);for(const dx of [-1,1])for(const dy of [-1,1])bolt(p,x+dx*w*.39,y+dy*h*.37,z+d/2);}
  function handle(p,x,y,z,width=.105,len=.17){const h=new THREE.Group();h.position.set(x,y,z);p.add(h);cylinder(h,[0,.05,0],[0,-len,0],width*.34,width*.39,M.rubber,10);for(let i=0;i<5;i++)cylinder(h,[0,-i*.023,0],[0,-i*.023-.009,0],width*.45,width*.45,M.metal,10);return h;}
  function glove(p,x,y,z,spread=.0,side=1,scale=1){
    const h=new THREE.Group();h.name=side===1?'Thermal right glove':'Thermal left glove';h.position.set(x,y,z);h.scale.setScalar(scale);p.add(h);
    // Long sleeve ends off-camera; collar, layered gauntlet, thumb and curled fingers.
    cylinder(h,[side*.04,-.33,.16],[0,-.12,.025],.092,.072,M.cloth,12);
    cylinder(h,[0,-.18,.04],[0,-.10,.016],.09,.085,M.dark,12);
    cylinder(h,[0,-.14,.035],[0,-.115,.025],.094,.094,M.amber,12);
    ell(h,0,-.045,.018,.077,.104,.053,M.glove);
    box(h,0,-.022,.047,.109,.084,.034,M.dark);
    for(let i=0;i<3;i++){let x2=(i-1)*.032;ell(h,x2,.026,.046,.014,.023,.02,M.chrome);}
    for(let i=0;i<4;i++){
      const xx=(i-1.5)*.035, yy=.038-Math.abs(i-1.5)*.008; const digit=new THREE.Group();digit.position.set(xx,yy,-.005);digit.rotation.x=.14+spread;h.add(digit);
      cylinder(digit,[0,0,0],[0,.057,-.032],.018,.018,M.glove,8);ell(digit,0,.056,-.033,.021,.023,.021,M.glove);
      cylinder(digit,[0,.053,-.027],[0,.018,-.066],.017,.017,M.glove,8);ell(digit,0,.018,-.067,.018,.022,.02,M.rubber);
    }
    cylinder(h,[-side*.064,-.012,0],[-side*.096,.033,-.033],.024,.022,M.glove,8);
    ell(h,-side*.096,.038,-.035,.022,.025,.026,M.rubber);
    box(h,side*.008,-.16,.12,.060,.046,.025,M.blue);box(h,side*.008,-.16,.135,.032,.015,.006,M.light);
    return h;
  }
  function twinSupport(p,size=1){const r=glove(p,.10,-.14,.12,.04,1,size);r.rotation.z=-.36;r.rotation.x=.18;const l=glove(p,-.15,-.08,-.31,.04,-1,size);l.rotation.z=.8;l.rotation.x=.18;return [l,r];}
  function housing(p,length=.35,wide=.19){box(p,0,.008,-.045,wide,.15,length,M.ceramic);box(p,0,.09,-.04,wide*.79,.036,length*.81,M.dark);box(p,0,-.06,-.04,wide*1.03,.03,length*.83,M.metal);for(const s of [-1,1]){box(p,s*wide*.51,.024,-.035,.012,.091,length*.82,M.blue);box(p,s*wide*.53,.027,.02,.014,.034,.091,M.amber);}}
  function bucket(){const p=new THREE.Group();p.name='10 L galvanized water pail'; const a=[0,-.15,0],b=[0,.12,0];
    const wall=std(0x95b6bc,.77,.32,0x324452,.10);wall.side=THREE.DoubleSide;cylinder(p,a,b,.144,.195,wall,36,true);
    cylinder(p,[0,-.165,0],[0,-.147,0],.145,.145,M.dark,36);cylinder(p,[0,-.156,0],[0,-.14,0],.14,.14,M.chrome,36);ring(p,0,.125,0,.195,.017,M.chrome,'y');ring(p,0,-.13,0,.151,.013,M.chrome,'y');ring(p,0,-.09,0,.159,.009,M.dark,'y');
    const level=mesh(p,g(new THREE.CircleGeometry(.172,40)),waterMat,0,.078,0);level.rotation.x=-PI/2;const wave=ring(p,0,.081,0,.134,.0045,M.ice,'y');wave.scale.set(1,.91,1);wave.rotation.z=.3;
    for(let i=0;i<8;i++){let ang=i*TAU/8;lineTube(p,[[Math.cos(ang)*.145,-.14,Math.sin(ang)*.145],[Math.cos(ang)*.164,-.04,Math.sin(ang)*.164],[Math.cos(ang)*.192,.105,Math.sin(ang)*.192]],.006,M.chrome);}
    const handleCurve=[];for(let i=0;i<=16;i++){const t=i/16*PI;handleCurve.push([.20*Math.cos(t),.095+.258*Math.sin(t),.015*Math.sin(t)]);}lineTube(p,handleCurve,.015,M.dark);cylinder(p,[-.082,.333,0],[.082,.333,0],.027,.027,M.rubber,12);ell(p,-.195,.09,0,.026,.027,.026,M.amber);ell(p,.195,.09,0,.026,.027,.026,M.amber);
    const tag=frame(p,0,-.017,.169,.116,.07,.012,M.dark);label(p,'H₂O',0,-.017,.177,.10,.055);
    const hold=glove(p,.05,.295,.055,.12,1,.98);hold.rotation.z=-1.13;hold.rotation.x=-.54;hold.rotation.y=-.45;
    const supporting=glove(p,-.135,-.12,.092,.35,-1,.86);supporting.rotation.z=.8;supporting.rotation.x=.42;
    return {p,level,wave,body:p,hands:[hold,supporting],mode:'throw',muzzle:vec(0,.13,-.06)};
  }
  function lance(){const p=new THREE.Group();p.name='Pressure water lance with hose';housing(p,.28,.15);
    cylinder(p,[0,0,.18],[0,0,-.47],.064,.037,M.chrome,16);band(p,-.18,.078,M.dark);band(p,-.25,.055,M.amber);band(p,-.36,.047,M.rubber);cylinder(p,[0,0,-.44],[0,0,-.58],.048,.032,M.dark);ring(p,0,0,-.58,.031,.006,M.light);
    let gage=mesh(p,g(new THREE.CylinderGeometry(.046,.046,.023,24)),M.dark,.0,.105,-.045);const dial=mesh(p,g(new THREE.CircleGeometry(.035,24)),M.ice,0,.118,-.045);dial.rotation.x=-PI/2;box(p,0,.12,-.045,.009,.004,.057,M.rubber);label(p,'JET 04',0,.098,.075,.115,.076,'top');handle(p,.03,-.05,.07);lineTube(p,[[.06,-.11,.20],[.12,-.21,.25],[.28,-.30,.18],[.28,-.27,.55]],.037,M.blue);twinSupport(p);return {p,mode:'jet',muzzle:vec(0,0,-.59)};
  }
  function foam(){const p=new THREE.Group();p.name='Foam suppression sprayer';housing(p,.34,.235);
    for(const x of [-.16,.16]){cylinder(p,[x,-.04,.17],[x,-.04,-.16],.064,.064,M.ceramic,14);bandOnX(p,x,.0,.10,.068,M.amber);bandOnX(p,x,0,-.095,.068,M.dark);lineTube(p,[[x,-.04,-.17],[x,-.01,-.26],[0,0,-.25]],.019,M.blue);}
    cylinder(p,[0,0,-.20],[0,0,-.39],.065,.13,M.chrome,24);ring(p,0,0,-.387,.13,.015,M.blue);const disc=mesh(p,g(new THREE.CircleGeometry(.112,24)),M.dark,0,0,-.392);disc.rotation.y=PI;for(let n=0;n<7;n++){let ang=n*TAU/7;ell(p,Math.cos(ang)*.07,Math.sin(ang)*.07,-.40,.015,.015,.012,M.light);}
    label(p,'FOAM+',0,.112,.015,.17,.08,'top');handle(p,0,-.08,.12);twinSupport(p);return {p,mode:'foam',muzzle:vec(0,0,-.40)};
  }
  function bandOnX(p,x,y,z,r,mat,w=.026){return cylinder(p,[x,y,z+w/2],[x,y,z-w/2],r,r,mat,16);}
  function gel(){const p=new THREE.Group();p.name='Hydrogel cooling applicator';housing(p,.30,.225);
    // Large clear cylindrical tank, blue hydrogel interior, visible agitator.
    cylinder(p,[0,.15,.11],[0,.15,-.17],.084,.084,waterMat,24);cylinder(p,[0,.15,.12],[0,.15,.075],.088,.088,M.chrome,24);cylinder(p,[0,.15,-.15],[0,.15,-.2],.09,.09,M.chrome,24);cylinder(p,[0,.15,.07],[0,.15,-.15],.054,.054,M.ice,20);
    for(const x of [-.079,.079]){lineTube(p,[[x,.15,.07],[x,.16,-.14],[x,.02,-.24]],.014,M.chrome);}
    cylinder(p,[0,0,-.19],[0,0,-.36],.077,.11,M.dark,15);ring(p,0,0,-.365,.115,.013,M.amber);for(let i=0;i<6;i++)ell(p,Math.cos(i*TAU/6)*.07,Math.sin(i*TAU/6)*.07,-.38,.017,.017,.02,M.ice);
    label(p,'GEL 8',0,.093,.10,.165,.066,'top');handle(p,.025,-.075,.10);twinSupport(p);return {p,mode:'gel',muzzle:vec(0,0,-.39)};
  }
  function drill(){const p=new THREE.Group();p.name='Cryogenic sample and cooling drill';housing(p,.36,.22);for(const s of [-1,1]){box(p,s*.13,.02,-.02,.046,.135,.26,M.metal);for(let i=0;i<4;i++)box(p,s*.158,.02,-.11+i*.055,.013,.095,.019,M.dark);}
    cap(p,-.25,.12,M.dark);ring(p,0,0,-.275,.10,.012,M.light);const rotor=new THREE.Group();p.add(rotor);rotor.position.z=-.29;cylinder(rotor,[0,0,.03],[0,0,-.26],.065,.02,M.chrome);const helix=[];for(let i=0;i<=36;i++){let t=i/36;helix.push([Math.sin(t*TAU*3)*between(.075,.026,t),Math.cos(t*TAU*3)*between(.075,.026,t),-.28*t]);}lineTube(rotor,helix,.019,M.ice);for(let j=0;j<3;j++)ring(rotor,0,0,-.07*j,.072-.01*j,.008,M.chrome);label(p,'CRYO',0,.103,-.055,.157,.085,'top');handle(p,.04,-.075,.105);twinSupport(p);return {p,rotor,mode:'drill',muzzle:vec(0,0,-.59)};
  }
  function siphon(){const p=new THREE.Group();p.name='Magnetic heat siphon';housing(p,.28,.22);cylinder(p,[0,0,-.15],[0,0,-.32],.075,.12,M.dark);ring(p,0,0,-.33,.14,.023,M.chrome);ring(p,0,0,-.32,.11,.015,M.light);const rotor=new THREE.Group();rotor.position.z=-.343;p.add(rotor);
    for(let i=0;i<5;i++){const a=i*TAU/5;let f=box(rotor,Math.sin(a)*.052,Math.cos(a)*.052,0,.037,.083,.019,M.blue);f.rotation.z=-a+.56;}for(let i=0;i<8;i++){const a=i*TAU/8;ell(p,Math.sin(a)*.15,Math.cos(a)*.15,-.33,.023,.023,.024,M.amber);}for(const s of [-1,1])lineTube(p,[[s*.12,0,.13],[s*.18,.055,.04],[s*.16,.1,-.22],[s*.10,.07,-.28]],.028,M.blue);label(p,'SIPHON',0,.105,-.024,.17,.083,'top');handle(p,0,-.07,.11);twinSupport(p);return {p,rotor,mode:'siphon',muzzle:vec(0,0,-.36)};
  }
  function pulse(){const p=new THREE.Group();p.name='Phased cryogenic pulse generator';housing(p,.39,.23);cylinder(p,[0,0,-.18],[0,0,-.47],.064,.065,M.dark);for(let i=0;i<4;i++){ring(p,0,0,-.23-i*.073,.12-.006*i,.016,M.chrome);ring(p,0,0,-.243-i*.073,.103-.006*i,.007,M.light);}for(const s of [-1,1]){cylinder(p,[s*.105,.06,.08],[s*.105,.06,-.42],.016,.016,M.chrome,12);cylinder(p,[s*.12,-.065,.06],[s*.12,-.065,-.38],.021,.021,M.blue,12);}cap(p,-.47,.067,M.ice);label(p,'PHASE',0,.105,.035,.15,.085,'top');handle(p,0,-.07,.105);twinSupport(p);return {p,mode:'pulse',muzzle:vec(0,0,-.49)};
  }
  function projector(){const p=new THREE.Group();p.name='Heliostat cooling array';housing(p,.34,.235);
    cylinder(p,[0,0,-.15],[0,0,-.28],.08,.09,M.metal);let panel=new THREE.Group();panel.position.set(0,0,-.31);p.add(panel);box(panel,0,0,0,.24,.20,.034,M.dark);box(panel,0,0,-.025,.22,.18,.008,M.ice);
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)box(panel,u*.065,v*.049,-.033,.044,.029,.008,M.light);
    const wings=[];for(const s of [-1,1]){let wing=new THREE.Group();wing.position.x=s*.12;wing.rotation.y=-s*.23;panel.add(wing);box(wing,s*.095,0,.03,.19,.20,.038,M.metal);box(wing,s*.095,0,.006,.17,.18,.014,M.blue);for(let i=0;i<3;i++)box(wing,s*.095,-.06+i*.06,-.006,.15,.017,.006,M.ice);wings.push(wing);}label(p,'HELIO',0,.105,.03,.16,.084,'top');handle(p,0,-.075,.10);twinSupport(p);return {p,wings,mode:'beam',muzzle:vec(0,0,-.34)};
  }
  function mortar(){const p=new THREE.Group();p.name='Comet chill-cell dispenser';
    // Bright orange and white safety-orange refrigeration hopper, not a weapon.
    box(p,0,-.035,.015,.315,.19,.33,M.ceramic);box(p,0,.078,.015,.338,.045,.35,M.amber);box(p,0,.103,.015,.285,.018,.293,M.dark);for(const s of [-1,1]){box(p,s*.142,-.047,.02,.028,.155,.29,M.dark);lineTube(p,[[s*.145,.03,.14],[s*.20,.04,.17],[s*.22,-.035,.035],[s*.19,-.04,-.12]],.02,M.chrome);}for(let i=0;i<4;i++){let z=.09-.06*i;const m=ell(p,0,.128,z,.085,.045,.042,M.ice);m.scale.x*=i%2?1:.75;}
    const lid=new THREE.Group();lid.position.set(0,.112,.15);p.add(lid);lid.rotation.x=-.41;box(lid,0,.015,-.14,.32,.036,.29,M.chrome);box(lid,0,.037,-.14,.25,.014,.235,M.amber);stripe(lid,0,.047,-.08,.20);label(p,'ICE CELLS',0,-.016,.186,.22,.088);const r=glove(p,.19,-.055,.10,0,1,1);r.rotation.z=-.7;const l=glove(p,-.19,-.055,.10,0,-1,1);l.rotation.z=.7;return {p,lid,mode:'mortar',muzzle:vec(0,.16,-.11)};
  }
  function core(){const p=new THREE.Group();p.name='Stellar core extractor';housing(p,.42,.27);cylinder(p,[0,0,-.18],[0,0,-.47],.10,.115,M.dark);ring(p,0,0,-.33,.15,.018,M.chrome);ring(p,0,0,-.47,.16,.022,M.chrome);ring(p,0,0,-.48,.135,.015,M.light);
    const rotor=new THREE.Group();rotor.position.z=-.47;p.add(rotor);const crystal=ell(rotor,0,0,.004,.087,.087,.13,M.ice);for(let i=0;i<6;i++){const a=i*TAU/6;let x=Math.cos(a)*.135,y=Math.sin(a)*.135;lineTube(p,[[x,y,-.25],[x*1.35,y*1.35,-.38],[x*1.4,y*1.4,-.52],[x*.8,y*.8,-.61]],.02,M.chrome);ell(p,x*.80,y*.8,-.61,.023,.023,.023,M.light);let br=box(rotor,Math.cos(a)*.09,Math.sin(a)*.09,.015,.08,.022,.033,M.blue);br.rotation.z=a;}
    for(const s of [-1,1])lineTube(p,[[s*.14,.08,.13],[s*.22,.08,-.1],[s*.17,.02,-.32]],.03,M.blue);label(p,'CORE  Ω',0,.109,.008,.19,.087,'top');handle(p,0,-.07,.12);twinSupport(p);return {p,rotor,crystal,mode:'core',muzzle:vec(0,0,-.62)};
  }
  // Bake static assembly pieces by material into a small batch of actual geometry.
  // Dynamic water, lids, rotors, wings and crystals remain distinct; all 3D silhouettes survive.
  function bakeStatic(r){
    const p=r.p,buckets=new Map(),keep=new Set([r.level,r.wave,r.rotor,r.lid,r.crystal,...(r.wings||[])].filter(Boolean));
    p.updateMatrixWorld(true);const inv=p.matrixWorld.clone().invert();let parts=0;
    p.traverse(o=>{if(!o.isMesh)return;parts++;let a=o;while(a&&a!==p){if(keep.has(a))return;a=a.parent;}
      if(Array.isArray(o.material)||!o.geometry.attributes.position||!o.geometry.attributes.normal||!o.geometry.attributes.uv)return;
      const key=o.material.uuid;if(!buckets.has(key))buckets.set(key,{material:o.material,meshes:[]});buckets.get(key).meshes.push(o);
    });
    p.userData.originalMeshCount=parts;
    for(const {material,meshes} of buckets.values()){
      if(meshes.length===1)continue;
      let total=0;const data=[];for(const m of meshes){const b=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();b.applyMatrix4(inv.clone().multiply(m.matrixWorld));data.push(b);total+=b.attributes.position.count;}
      const positions=new Float32Array(total*3),normals=new Float32Array(total*3),uvs=new Float32Array(total*2);let offset=0;
      for(const b of data){const n=b.attributes.position.count;positions.set(b.attributes.position.array,offset*3);normals.set(b.attributes.normal.array,offset*3);uvs.set(b.attributes.uv.array,offset*2);offset+=n;b.dispose();}
      const merged=g(new THREE.BufferGeometry());merged.setAttribute('position',new THREE.BufferAttribute(positions,3));merged.setAttribute('normal',new THREE.BufferAttribute(normals,3));merged.setAttribute('uv',new THREE.BufferAttribute(uvs,2));merged.computeBoundingBox();merged.computeBoundingSphere();
      for(const m of meshes)m.parent?.remove(m);const combined=mesh(p,merged,material);combined.name='Batched rigid cooling-tool surface';
    }
    return r;
  }
  const builders={bucket,lance,foam,gel,drill,siphon,pulse,projector,mortar,core};
  let current=null, currentId='', time=0, phase=0, refillPhase=0, lastFx=-999, lastSteam=-999, bob=0, active=false, lastActive=false, gain=0;
  const built=new Map();let disposed=false;const scheduled=[];
  const later=(delay,fn)=>{if(scheduled.length<72)scheduled.push({at:time+delay,fn});};
  const fxMeshes={}, fx={water:[],foam:[],frost:[],steam:[],energy:[],cell:[]};
  const FX={water:{cap:160,geometry:g(new THREE.SphereGeometry(1,7,4)),material:basic(0x74dcfc,{transparent:true,opacity:.86,depthWrite:false})},foam:{cap:115,geometry:g(new THREE.SphereGeometry(1,7,5)),material:basic(0xe5fcfa,{transparent:true,opacity:.81,depthWrite:false})},frost:{cap:130,geometry:g(new THREE.OctahedronGeometry(1,0)),material:basic(0x9cecff,{transparent:true,opacity:.9,depthWrite:false})},steam:{cap:140,geometry:g(new THREE.SphereGeometry(1,7,5)),material:basic(0xbdd6e6,{transparent:true,opacity:.2,depthWrite:false})},energy:{cap:90,geometry:g(new THREE.OctahedronGeometry(1,0)),material:basic(0x79f2ff,{transparent:true,opacity:.86,depthWrite:false,blending:THREE.AdditiveBlending})},cell:{cap:16,geometry:g(new THREE.IcosahedronGeometry(1,0)),material:iceMat}};
  for(const [id,f] of Object.entries(FX)){const im=new THREE.InstancedMesh(f.geometry,f.material,f.cap);im.name='Cooling effects '+id;im.count=0;im.frustumCulled=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(im);fxMeshes[id]=im;}
  const o=new THREE.Object3D(),vdir=vec();
  const ringGeo=g(new THREE.TorusGeometry(1,.045,6,42));const ringMats=[];const waveRings=[];
  for(let i=0;i<6;i++){let m=basic(0x64f9ff,{transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});ringMats.push(m);let r=new THREE.Mesh(ringGeo,m);r.visible=false;r.rotation.x=-PI/2;scene.add(r);waveRings.push({mesh:r,age:99,max:1,size:1});}
  function select(id){id=typeof id==='string'?id:id?.id||'bucket';if(!builders[id])id='bucket';if(id===currentId)return; if(current)current.p.visible=false;if(!built.has(id)){let r=bakeStatic(builders[id]());group.add(r.p);built.set(id,r);}current=built.get(id);current.p.visible=true; currentId=id;phase=0;}
  function worldMuzzle(){camera.updateWorldMatrix(true,false);group.updateWorldMatrix(true,false);current.p.updateWorldMatrix(true,false);return current.p.localToWorld(current.muzzle.clone());}
  function getTarget(target){if(target&&Number.isFinite(target.x)&&Number.isFinite(target.y)&&Number.isFinite(target.z))return vec(target.x,target.y,target.z); return camera.getWorldPosition(vec()).add(camera.getWorldDirection(vec()).multiplyScalar(7)).add(vec(0,-1.6,0));}
  function emit(type,item){const list=fx[type];if(list.length>=FX[type].cap)list.shift();list.push(item);}
  function flow(type,start,end,count,life,spread,gravity=0,size=.08){
    for(let j=0;j<count;j++){const dur=life*(.82+Math.random()*.32),a=start.clone().add(vec((Math.random()-.5)*spread,(Math.random()-.5)*spread,(Math.random()-.5)*spread)),b=end.clone().add(vec((Math.random()-.5)*spread,(Math.random()-.5)*spread*.45,(Math.random()-.5)*spread)),v=b.clone().sub(a).multiplyScalar(1/dur);v.y+=gravity*dur/2;emit(type,{p:a,v,t:0,max:dur,gravity,s:size*(.55+Math.random()*.9),seed:Math.random()*TAU});}
  }
  function burst(target,kind='steam',count=12,spread=1){
    for(let i=0;i<count;i++){let a=Math.random()*TAU,r=Math.random()*spread;emit(kind,{p:target.clone().add(vec(Math.cos(a)*r,.12+Math.random()*.14,Math.sin(a)*r)),v:vec(Math.cos(a)*.3,.55+Math.random()*1.4,Math.sin(a)*.3),t:0,max:.65+Math.random()*1.1,gravity:kind==='frost'?2.0:-.10,s:(kind==='steam'?.13:.06)*(1+Math.random()*1.5),seed:a});}
  }
  function flashRing(target,size=3){const r=waveRings.find(x=>!x.mesh.visible)||waveRings.reduce((a,b)=>a.age>b.age?a:b);r.age=0;r.max=.72;r.size=size;r.mesh.position.copy(target).add(vec(0,.09,0));r.mesh.scale.setScalar(.18);r.mesh.visible=true;}
  // Sound effects only: shaped noise bursts and a water blip. No musical composition.
  let audioCtx=null, noisy=null, master=null,lastSound=-999;
  function enableAudio(){if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});return;}const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;try{audioCtx=new AC();master=audioCtx.createGain();master.gain.value=.32;master.connect(audioCtx.destination);const frames=Math.ceil(audioCtx.sampleRate*.7);noisy=audioCtx.createBuffer(1,frames,audioCtx.sampleRate);const arr=noisy.getChannelData(0);for(let i=0;i<frames;i++)arr[i]=Math.random()*2-1;if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});}catch{audioCtx=null;}}
  let soundEnabled=true;
  function sound(mode,force=false){if(!soundEnabled)return;if(!audioCtx&&typeof navigator!=='undefined'&&navigator.userActivation?.isActive)enableAudio();if(!audioCtx||audioCtx.state!=='running')return;if(!force&&time-lastSound<.20)return;lastSound=time;
    try{const now=audioCtx.currentTime,duration=mode==='throw'?.37:mode==='mortar'?.45:mode==='core'?.32:.16;const src=audioCtx.createBufferSource();src.buffer=noisy;const f=audioCtx.createBiquadFilter();f.type=mode==='throw'||mode==='foam'?'lowpass':'bandpass';f.frequency.setValueAtTime(mode==='throw'?950:mode==='foam'?430:mode==='drill'?240:mode==='siphon'?300:mode==='jet'?1450:mode==='gel'?650:mode==='core'?750:1100,now);f.Q.value=.7;const env=audioCtx.createGain();env.gain.setValueAtTime(.001,now);env.gain.exponentialRampToValueAtTime(mode==='throw'?.27:.11,now+.024);env.gain.exponentialRampToValueAtTime(.001,now+duration);src.connect(f).connect(env).connect(master);src.start(now);src.stop(now+duration+.025);
      if(['throw','mortar','pulse','core','siphon','beam','gel'].includes(mode)){let osc=audioCtx.createOscillator(),g=audioCtx.createGain();osc.type=mode==='throw'?'sine':'triangle';osc.frequency.setValueAtTime(mode==='throw'?140:mode==='mortar'?100:mode==='core'?160:280,now);osc.frequency.exponentialRampToValueAtTime(mode==='throw'?55:mode==='core'?260:90,now+duration);g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.04,now+.03);g.gain.exponentialRampToValueAtTime(.001,now+duration);osc.connect(g).connect(master);osc.start(now);osc.stop(now+duration+.025);}
    }catch{}
  }
  function action({target,tool,refill=false,strength=1,animateOnly=false}={}){
    if(disposed)return;if(tool)select(tool);if(!current)select('bucket');
    if(refill){refillPhase=1;return;}
    const mode=current.mode,discrete=['throw','mortar','pulse'].includes(mode); if(discrete){if(phase<=.22)phase=1;} else phase=Math.max(phase,.42);
    const minInterval=mode==='throw'?.38:mode==='mortar'?.75:mode==='pulse'?.26:.095;
    if(time-lastFx<minInterval)return;lastFx=time;if(animateOnly){sound(mode,discrete);return;}
    const start=worldMuzzle(),end=getTarget(target),distance=start.distanceTo(end),dur=clamp(distance/(mode==='throw'?12:mode==='mortar'?17:32),.15,1.1),s=clamp(Number(strength)||1,.4,2);
    const impact=(fn)=>later(Math.max(.04,dur*.92),fn);
    switch(mode){
      case 'throw':flow('water',start,end,28,dur,.7,8,.065);impact(()=>burst(end,'steam',16,.6));break;
      case 'jet':flow('water',start,end,11,dur,.24,2,.045);impact(()=>burst(end,'steam',4,.2));break;
      case 'foam':flow('foam',start,end,12,dur,.6,2,.095);impact(()=>{burst(end,'foam',12,.55);burst(end,'steam',5,.4);});break;
      case 'gel':flow('water',start,end,10,dur,.32,4,.09);flow('frost',start,end,5,dur,.5,4,.075);impact(()=>burst(end,'frost',5,.7));break;
      case 'drill':flow('frost',start,end,5,dur,.17,.5,.045);impact(()=>burst(end,'frost',10,.45));if(time-lastSteam>.3){impact(()=>burst(end,'steam',5,.5));lastSteam=time;}break;
      case 'siphon':flow('energy',end,start,14,dur,.8,0,.075);burst(end,'steam',4,.8);break;
      case 'pulse':flow('energy',start,end,15,dur,.5,0,.075);impact(()=>{flashRing(end,3.7*s);burst(end,'frost',13,1);});break;
      case 'beam':flow('energy',start,end,14,dur,.88,0,.052);if(time-lastSteam>.31){impact(()=>{flashRing(end,4.5*s);burst(end,'steam',12,.9);});lastSteam=time;}break;
      case 'mortar':flow('cell',start,end,5,Math.max(.65,dur),.7,9,.14);later(Math.max(.65,dur)*.92,()=>{burst(end,'frost',22,1.4);flashRing(end,6*s);});break;
      case 'core':flow('energy',end,start,18,dur,1.2,0,.09);flow('frost',start,end,8,dur,.75,0,.09);if(time-lastSteam>.3){impact(()=>{flashRing(end,6*s);burst(end,'frost',13,1.6);});lastSteam=time;}break;
    }
    sound(mode,discrete);
  }
  function update(dt,state={}){
    if(disposed)return;dt=clamp(Number(dt)||0,0,.1);time+=dt;for(let i=scheduled.length-1;i>=0;i--){if(scheduled[i].at<=time){scheduled[i].fn();scheduled.splice(i,1);}}select(state.tool||currentId||'bucket');active=!!state.active;const walking=typeof state.moving==='number'?clamp(state.moving,0,1):(state.moving?1:0);const speed=state.sprinting?1.45:1;gain=between(gain,walking,Math.min(1,dt*8));bob+=dt*(6+gain*3)*speed;
    const motion=state.refilling?1:0;if(motion&&refillPhase<=.1)refillPhase=1;else refillPhase=Math.max(0,refillPhase-dt*1.45);
    phase=Math.max(0,phase-dt*(current.mode==='throw'?1.65:current.mode==='mortar'?1.2:3.7));
    const swing=phase>0?Math.sin((1-phase)*PI):0, hand=group.position;
    // More central, low and wide position on portrait: relative to FOV and camera aspect.
    const aspect=Number(camera.aspect)||1, narrow=clamp(aspect/.9,.44,1);const bucketMode=currentId==='bucket';
    hand.set((bucketMode?.31:.27)*narrow*narrow + Math.sin(bob*.5)*.016*gain, (bucketMode?-.355:-.29)+Math.cos(bob)*.019*gain+Math.sin(time*2.1)*.008, bucketMode?-.79:-.78);
    group.scale.setScalar(narrow<.8?between(.65,1,narrow):1);
    group.rotation.set(.012+Math.cos(bob)*.014*gain,Math.sin(bob*.5)*.014*gain,Math.sin(bob)*.023*gain);
    current.p.position.set(0,0,0);current.p.rotation.set(bucketMode?.09:.012,-.14, .015);
    if(current.mode==='throw'){
      current.p.position.y+=swing*.11;current.p.position.z-=swing*.17;current.p.rotation.x-=swing*1.11;current.p.rotation.z+=swing*.18;
      if(current.level){current.level.scale.x=between(1,.86,swing);current.level.scale.y=between(1,.78,swing);current.level.position.y=.071-.033*swing;current.level.rotation.x=-PI/2 + Math.sin(time*4)*.045 + swing*.21;current.level.rotation.y=Math.sin(bob)*.038*gain;current.wave.position.y=current.level.position.y+.006;current.wave.rotation.x=PI/2-Math.sin(time*4)*.045;current.wave.scale.setScalar(.82+.13*Math.sin(time*3.2));}
    }else{
      current.p.position.z+=swing*.047;current.p.position.y-=swing*.018;current.p.rotation.x+=swing*.065;
      if(active){current.p.position.x+=Math.sin(time*61)*.003;current.p.position.y+=Math.cos(time*49)*.003;}
      if(current.rotor){current.rotor.rotation.z+=dt*(active?(current.mode==='drill'?22:current.mode==='core'?7.5:12):1.1);}
      if(current.wings){current.wings[0].rotation.y=between(current.wings[0].rotation.y,active?.02:.54,Math.min(1,dt*7));current.wings[1].rotation.y=between(current.wings[1].rotation.y,active?-.02:-.54,Math.min(1,dt*7));}
      if(current.lid){current.lid.rotation.x=between(-.24,-1.12,swing);current.p.position.y+=swing*.085;current.p.rotation.x-=swing*.34;}
      if(current.crystal){const k=active?1.08+.05*Math.sin(time*12):1;current.crystal.scale.set(.087*k,.087*k,.13*k);}
    }
    if(refillPhase>0){const r=Math.sin((1-refillPhase)*PI);group.position.y-=r*.15;group.position.z+=r*.06;group.rotation.z+=r*.24;current.p.rotation.x+=r*.44;}
    // Frame updates on small pooled batches; no unbounded allocations based on elapsed playtime.
    for(const [id,list] of Object.entries(fx)){
      let n=0;for(let i=list.length-1;i>=0;i--){let p=list[i];p.t+=dt;if(p.t>=p.max){list.splice(i,1);continue;}p.v.y-=p.gravity*dt;p.p.addScaledVector(p.v,dt);const t=p.t/p.max;let s=p.s;
        if(id==='steam')s*=.55+t*2.4;else if(id==='cell')s*=1-t*.18;else s*=.8+.2*Math.sin(t*PI);
        o.position.copy(p.p);o.rotation.set(p.seed+t*4,p.seed+t*5,t*2);if(id==='water'||id==='energy'){o.quaternion.setFromUnitVectors(Y,vdir.copy(p.v).normalize());o.scale.set(s*.58,s*(id==='energy'?3.7:2.3),s*.58);}else if(id==='steam')o.scale.set(s,s*1.38,s);else o.scale.setScalar(s);o.updateMatrix();fxMeshes[id].setMatrixAt(n++,o.matrix);
      }fxMeshes[id].count=n;fxMeshes[id].instanceMatrix.needsUpdate=true;
    }
    for(const r of waveRings){if(!r.mesh.visible)continue;r.age+=dt;if(r.age>=r.max){r.mesh.visible=false;continue;}const t=r.age/r.max;r.mesh.scale.setScalar(between(.2,r.size,easing(t)));r.mesh.material.opacity=.68*(1-t);}
    lastActive=active;
  }
  function dispose(){if(disposed)return;disposed=true;scheduled.length=0;camera.remove(group);for(const m of Object.values(fxMeshes))scene.remove(m);for(const r of waveRings)scene.remove(r.mesh);for(const x of geo)x.dispose();for(const m of mats)m.dispose();for(const t of tex)t.dispose();try{audioCtx?.close()}catch{}}
  function setSoundEnabled(enabled){soundEnabled=!!enabled;}
  function debug(){return {tool:currentId,phase,refillPhase,particles:Object.fromEntries(Object.entries(fx).map(([id,a])=>[id,a.length])),queuedImpacts:scheduled.length,originalMeshCount:current?.p.userData.originalMeshCount||0,drawMeshCount:(()=>{let n=0;current?.p.traverse(o=>{if(o.isMesh)n++;});return n;})(),cachedTools:built.size,objectCount:group.children.length};}
  select('bucket');return {update,action,dispose,setSoundEnabled,enableAudio,debug,getMuzzleWorld(toolId){if(toolId)select(toolId);if(!current)select('bucket');const p=worldMuzzle();return {x:p.x,y:p.y,z:p.z};}};
}
