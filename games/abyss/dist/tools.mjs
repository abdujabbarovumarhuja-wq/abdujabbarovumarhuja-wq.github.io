// Original first-person sampling machinery for ABYSS. No image or network dependencies.
import * as THREE from './assets/three.module.min.js';

const PI = Math.PI, TAU = PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const OCEAN_TOOL_IDS=Object.freeze(['cup','flask','handpump','backpack','turbine','bore','refinery','manifold','extractor','singularity']);
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const C=(x,y,z)=>new THREE.Vector3(x,y,z);
const Y=C(0,1,0);
const mat=(color,metalness=0,roughness=.5,opts={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...opts});
function group(parent,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g}
function mesh(parent,geo,material,x=0,y=0,z=0){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m}
function box(parent,w,h,d,material,x=0,y=0,z=0){return mesh(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z)}
function cylinder(parent,r1,r2,h,material,x=0,y=0,z=0,axis='y',segments=24){
 const m=mesh(parent,new THREE.CylinderGeometry(r1,r2,h,segments),material,x,y,z);
 if(axis==='z')m.rotation.x=PI/2;else if(axis==='x')m.rotation.z=PI/2;return m;
}
function sphere(parent,rad,material,x=0,y=0,z=0,sx=1,sy=1,sz=1){
 const m=mesh(parent,new THREE.SphereGeometry(rad,16,12),material,x,y,z);m.scale.set(sx,sy,sz);return m;
}
function ring(parent,r,t,material,x=0,y=0,z=0,axis='z',arc=TAU){
 const m=mesh(parent,new THREE.TorusGeometry(r,t,8,32,arc),material,x,y,z);
 if(axis==='y')m.rotation.x=PI/2;else if(axis==='x')m.rotation.y=PI/2;return m;
}
function rod(parent,a,b,r,material,r2=r,segments=12){
 const pa=C(...a),pb=C(...b),d=pb.clone().sub(pa),m=cylinder(parent,r2,r,d.length(),material,0,0,0,'y',segments);
 m.position.copy(pa.add(pb).multiplyScalar(.5));m.quaternion.setFromUnitVectors(Y,d.normalize());return m;
}
function capsule(parent,a,b,r,material){
 const pa=C(...a),pb=C(...b),d=pb.clone().sub(pa);
 const m=mesh(parent,new THREE.CapsuleGeometry(r,Math.max(.005,d.length()-2*r),4,12),material);
 m.position.copy(pa.add(pb).multiplyScalar(.5));m.quaternion.setFromUnitVectors(Y,d.normalize());return m;
}
function hose(parent,pts,r,material){
 return mesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>C(...p))),24,r,8,false),material);
}
function lathe(parent,points,material,segments=36){
 return mesh(parent,new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),segments),material);
}
function bolt(parent,x,y,z,r,material,axis='z'){
 cylinder(parent,r,r,.018,material,x,y,z,axis,6);
}
function fins(parent,count,r,thick,material,center=[0,0,0],axis='z'){
 const g=group(parent,...center);
 for(let i=0;i<count;i++){const q=group(g);q.rotation.z=TAU*i/count;
  box(q,thick,r*.72,thick*1.3,material,0,r*.51,0).rotation.z=.28}
 if(axis==='y')g.rotation.x=PI/2;return g;
}
function shell(parent,r,length,m,x=0,y=0,z=0){
 const g=group(parent,x,y,z);
 lathe(g,[[r*.60,-length*.5],[r*.93,-length*.43],[r,-length*.25],[r,length*.30],
 [r*.89,length*.48],[r*.60,length*.5],[r*.45,length*.5],[r*.45,-length*.5],[r*.60,-length*.5]],m.steel).rotation.x=PI/2;
 for(const p of [-length*.40,length*.39])ring(g,r*.94,.022,m.dark,0,0,p,'z');
 return g;
}
function nozzle(parent,r,len,m,x=0,y=0,z=0){
 const g=group(parent,x,y,z);
 const n=lathe(g,[[r*.74,-len*.50],[r*1.15,-len*.42],[r*1.35,-len*.25],[r*1.38,-len*.04],
 [r,.50*len],[r*.72,.50*len],[r*.74,-len*.40],[r*.74,-len*.50]],m.steel);
 n.rotation.x=PI/2;
 ring(g,r*1.36,.024,m.black,0,0,-len*.05,'z');
 ring(g,r*.85,.013,m.aqua,0,0,-len*.45,'z');
 // Caged filter inlet, visible mesh rather than a solid flat disc.
 for(let i=0;i<8;i++){const a=TAU*i/8;
   rod(g,[Math.cos(a)*r*.94,Math.sin(a)*r*.94,-len*.12],[Math.cos(a)*r*.52,Math.sin(a)*r*.52,-len*.45],.013,m.dark);
 }
 cylinder(g,r*.42,r*.42,.055,m.titanium,0,0,-len*.45,'z',18);
 return g;
}
function grip(parent,m,x,y,z,side=1){
 const g=group(parent,x,y,z);
 const body=capsule(g,[0,.075,0],[.014,-.17,.025],.056,m.black);
 body.rotation.z=side*.14;
 for(let i=0;i<5;i++)ring(g,.053,.009,m.dark,.006,-.10+i*.041,.016,'y');
 return g;
}
function hand(parent,m,x,y,z,side=1,support=false){
 const g=group(parent,x,y,z);
 sphere(g,.071,m.glove,0,0,0,1.08,.82,1.29);
 for(let i=0;i<4;i++){
   const xx=(i-1.5)*.029;
   capsule(g,[xx,.018,-.038],[xx,.025,-.102-(i===1||i===2?.016:0)],.017,m.glove);
   box(g,.024,.009,.026,m.knuckle,xx,.063,-.050);
   sphere(g,.015,m.black,xx,.027,-.089,1,.75,1);
 }
 capsule(g,[side*.049,.005,.025],[side*.075,.045,-.04],.025,m.glove);
 ring(g,.06,.014,m.knuckle,0,-.015,.066,'z');
 if(support){g.rotation.x=-.72;g.rotation.z=side*.34}
 return g;
}
function arms(root,m,rx=.17,ry=-.04,rz=.14,supportX=null,supportY=-.025,supportZ=-.08){
 const g=group(root);
 capsule(g,[.39,-.36,.49],[rx,ry-.075,rz+.10],.098,m.suit);
 const cuff=group(g,rx,ry-.055,rz+.11);cuff.rotation.x=-.40;ring(cuff,.094,.018,m.knuckle,0,0,0,'z');
 hand(g,m,rx,ry,rz,1);
 if(supportX!==null){
   capsule(g,[-.54,-.44,.52],[supportX,supportY-.06,supportZ+.13],.088,m.suit);
   ring(g,.079,.012,m.knuckle,supportX,supportY-.06,supportZ+.11,'z');
   hand(g,m,supportX,supportY,supportZ,-1,true);
 }
 return g;
}
function gauge(parent,m,x,y,z,side=0){
 const g=group(parent,x,y,z);g.rotation.y=side;
 box(g,.143,.084,.028,m.black);
 box(g,.119,.061,.031,m.glassScreen,0,0,.003);
 const leds=[];
 for(let i=0;i<6;i++){
  const led=box(g,.013,.025,.032,m.inactive,-.043+i*.017,.003,.008);leds.push(led)
 }
 box(g,.082,.004,.036,m.steel,.0,-.023,.01);
 bolt(g,-.061,.035,.018,.008,m.dark);bolt(g,.061,.035,.018,.008,m.dark);
 return leds;
}
function updateGauge(leds,m,frame){
 const ratio=clamp((Number(frame.amount)||0)/Math.max(.00001,Number(frame.capacity)||1));
 const n=Math.ceil(ratio*leds.length-.0001);
 leds.forEach((l,i)=>l.material=i<n?m.aqua:m.inactive);
}
function vessel(parent,m,r=.115,h=.34,x=0,y=0,z=0){
 const g=group(parent,x,y,z),view=group(g);
 const base=lathe(view,[[0,-h*.5],[r*.78,-h*.5],[r*.97,-h*.44],[r,-h*.30],[r*.95,h*.41],[r*.80,h*.47],
 [r*.68,h*.45],[r*.77,-h*.36],[0,-h*.36]],m.steel);
 // Hollow windows are guarded with real frame struts around a transparent chamber.
 if(h>.33){
  base.visible=false;
  cylinder(g,r*.97,r*.97,h*.15,m.titanium,0,-h*.415,0,'y');
  cylinder(g,r*.90,r*.93,h*.12,m.steel,0,h*.43,0,'y');
  cylinder(g,r*.88,r*.88,h*.72,m.glass,0,0,0,'y');
  for(let i=0;i<5;i++){
   const a=i*TAU/5;rod(g,[Math.cos(a)*r, -.36*h,Math.sin(a)*r],[Math.cos(a)*r,+.38*h,Math.sin(a)*r],.018,m.steel)
  }
 }
 for(const yy of [-h*.34,h*.34])ring(g,r*.975,.016,m.dark,0,yy,0,'y');
 ring(g,r*.84,.012,m.titanium,0,h*.467,0,'y');
 const water=cylinder(g,r*.72,r*.72,1,m.water,0,0,0,'y',28);
 const level=number=>{
  const q=clamp(number,.005,.99),height=(h*.67)*q;
  water.scale.y=height;water.position.y=-h*.32+height*.5;water.visible=q>.008;
 };
 return {group:g,water,level}
}
function intakeCage(root,m,r=.13,length=.28,x=0,y=0,z=0){
 const g=group(root,x,y,z);
 shell(g,r,length,m);
 const rotor=group(g,0,0,-length*.23);
 for(let i=0;i<7;i++){
  const rG=group(rotor);rG.rotation.z=i*TAU/7;
  const blade=box(rG,r*.30,r*1.18,.026,m.titanium,0,r*.57,0);blade.rotation.z=.43
 }
 cylinder(rotor,r*.27,r*.27,.061,m.steel,0,0,0,'z');
 ring(g,r*.99,.025,m.dark,0,0,-length*.43,'z');
 ring(g,r*.78,.010,m.aqua,0,0,-length*.46,'z');
 for(let i=0;i<5;i++){
  const a=i*TAU/5;rod(g,[Math.cos(a)*r*.86,Math.sin(a)*r*.86,-length*.47],[Math.cos(a)*r*.24,Math.sin(a)*r*.24,-length*.50],.009,m.dark)
 }
 return {g,rotor};
}
function makeCup(parent,m){
 const body=group(parent);
 const h=.24,r=.132;
 // Hollow brushed alloy cup, closed base and open interior.
 lathe(body,[[0,-h*.48],[r*.76,-h*.48],[r*.90,-h*.41],[r*.99,h*.46],[r*1.05,h*.48],
 [r*1.05,h*.51],[r*.94,h*.51],[r*.86,-h*.35],[0,-h*.35]],m.titanium);
 ring(body,r*1.002,.012,m.steel,0,h*.49,0,'y');
 ring(body,r*.855,.009,m.dark,0,-h*.32,0,'y');
 for(let i=0;i<12;i++){let a=i*TAU/12;
  const p=box(body,.012,.053,.003,m.dark,Math.sin(a)*r*.95,.012,Math.cos(a)*r*.95);p.rotation.y=a
 }
 hose(body,[[r*.97,.065,0],[r+.063,.070,0],[r+.074,-.055,0],[r*.86,-.07,0]],.017,m.dark);
 cylinder(body,.018,.018,.076,m.dark,r+.069,.007,0);
 rod(body,[-r*.42,.111,0],[-r*.43,.16,0],.012,m.steel);
 ring(body,.017,.005,m.steel,-r*.43,.174,0,'z');
 const water=cylinder(body,r*.78,r*.77,1,m.water,0,-.06,0,'y',32);
 const waterSurface=mesh(body,new THREE.CircleGeometry(r*.79,32),m.waterTop,0,0,0);waterSurface.rotation.x=-PI/2;
 const setLevel=q=>{const a=clamp(q,.001,1);const v=h*.76*a;water.scale.y=v;water.position.y=-h*.34+v*.5;waterSurface.position.y=water.position.y+v*.5+.001;water.visible=a>.008;waterSurface.visible=water.visible};
 const glove=arms(parent,m,.19,.012,.06);
 return {body,glove,water,waterSurface,setLevel,intake:C(0,.10,0),kind:'cup'};
}
function makeFlask(parent,m){
 const body=group(parent);
 const flask=vessel(body,m,.115,.37,0,0,-.034);
 cylinder(body,.072,.084,.048,m.dark,0,.205,-.034);
 ring(body,.072,.010,m.aqua,0,.224,-.034,'y');
 const spout=group(body,0,.248,-.034);
 cylinder(spout,.032,.066,.043,m.steel,0,.022,0);
 ring(spout,.034,.008,m.aqua,0,.046,0,'y');
 hose(body,[[.109,.14,-.034],[.183,.12,-.034],[.172,-.12,-.034],[.106,-.15,-.034]],.012,m.black);
 const leds=gauge(body,m,0,-.11,.096);
 arms(parent,m,.145,-.03,.04);
 return {body,kind:'flask',vessels:[flask],leds,intake:C(0,.29,-.034)};
}
function handPump(parent,m){
 const body=group(parent);
 // Hand pump: transparent center chamber, pistons, telescopic polished steel shafts, real triangular handle.
 const chamber=vessel(body,m,.106,.385,-.021,.004,-.04);
 const pump=group(body,-.021,.186,-.04);
 cylinder(pump,.042,.042,.15,m.steel,0,.072,0);
 const handle=group(pump,0,.14,0);
 rod(handle,[-.13,0,0],[.13,0,0],.035,m.black);
 for(let i=0;i<3;i++)ring(handle,.035,.007,m.dark,-.08+i*.08,0,0,'x');
 rod(body,[-.135,-.15,-.04],[-.135,.15,-.04],.018,m.titanium);
 rod(body,[.095,-.15,-.04],[.095,.15,-.04],.018,m.titanium);
 sphere(body,.10,m.dark,-.02,-.22,-.04,1.2,.56,1.05);
 hose(body,[[.07,-.20,-.04],[.19,-.26,-.25],[.13,-.16,-.46],[.01,-.11,-.53]],.035,m.black);
 nozzle(body,.055,.12,m,.01,-.11,-.57);
 grip(body,m,.12,-.10,.07,1);
 const leds=gauge(body,m,.02,-.032,.095);
 // Left glove stays locked on the mechanical handle as the piston is stroked.
 const pumpGlove=hand(handle,m,-.075,.035,.073,-1,true);
 pumpGlove.rotation.z=-.50;pumpGlove.rotation.x=-.30;
 const forearm=mesh(body,new THREE.CapsuleGeometry(.071,.38,4,12),m.suit);
 arms(parent,m,.15,-.07,.15);
 return {body,pump,handle,forearm,kind:'pump',vessels:[chamber],leds,intake:C(.01,-.11,-.65)};
}
function lance(parent,m,variant){
 const body=group(parent);body.rotation.y=-.05;
 const x=0,y=0,z=-.10;
 const long=variant==='backpack'?.61:variant==='bore'?.75:.51;
 const g=group(body,0,.01,-.13);
 cylinder(g,.08,.095,long,m.titanium,0,0,-long*.15,'z');
 for(let i=0;i<4;i++)ring(g,.084,.015,m.dark,0,0,-long*.36+i*long*.16,'z');
 const inZ=-long*.70;
 const bell=nozzle(g,variant==='bore'?.095:.112,.19,m,0,0,inZ);
 const rotor=intakeCage(g,m,.081,.18,0,0,-long*.30).rotor;
 // Color-coded dorsal tool body, enclosed grip and pressure sensor.
 box(body,.24,.12,.26,variant==='bore'?m.oracle:m.orange,0,.09,.005);
 box(body,.19,.045,.20,m.dark,0,.163,-.029);
 for(let i=0;i<5;i++)box(body,.016,.019,.14,m.steel,-.079+i*.04,.184,-.019);
 const pressure=group(body,0,.105,.16);ring(pressure,.051,.009,m.steel,0,0,0,'z');cylinder(pressure,.046,.046,.014,m.black,0,0,.001,'z');
 const needle=box(pressure,.006,.038,.006,m.orange,0,.010,.015);
 grip(body,m,.02,-.075,.12);
 hose(body,[[.11,-.01,.12],[.23,-.16,.24],[.29,-.28,.41],[.32,-.38,.47]],.038,m.black);
 for(let i=0;i<3;i++)ring(body,.105,.013,m.knuckle,0,0,-.25-i*.08,'z');
 box(body,.14,.072,.21,m.black,0,-.095,-.23);
 const leds=gauge(body,m,-.035,.09,.142);
 arms(parent,m,.045,-.14,.16,-.10,-.067,-.27);
 const screw=group(g,0,0,inZ+.135);
 if(variant==='bore'){
 // Deep-water boring head: exposed helical intake and linear safety guides
 // that distinguish it from the simple backpack suction lance.
 for(let i=0;i<2;i++){
  const side=i?-1:1;
  rod(g,[side*.125,0,-.04],[side*.125,0,inZ-.05],.018,m.titanium);
  box(g,.065,.10,.065,m.dark,side*.125,0,-.04);
  box(g,.065,.10,.065,m.orange,side*.125,0,inZ-.05);
 }
 const helix=Array.from({length:37},(_,i)=>{
  const t=i/36,a=t*TAU*2.7;return [Math.cos(a)*.115,Math.sin(a)*.115,-.09+t*(inZ+.09)]
 });
 hose(g,helix,.014,m.oracle);
 for(let i=0;i<6;i++){let a=TAU*i/6;const q=group(screw,0,0,-i*.033);q.rotation.z=a;
   box(q,.075,.018,.03,m.steel,.06,0,0).rotation.y=.4}
 cylinder(screw,.036,.036,.35,m.dark,0,0,-.07,'z')}
 return {body,kind:variant,rotors:[rotor,screw],needle,leds,intake:C(0,.01,-.13+inZ-.105)};
}
function turbine(parent,m,variant){
 const body=group(parent);
 const rack=group(body,0,.025,-.035);
 const intake=intakeCage(rack,m,.176,.27,0,0,-.25);
 const rg=intake.rotor;
 ring(rack,.207,.023,m.dark,0,0,-.28,'z');
 ring(rack,.187,.016,m.orange,0,0,-.38,'z');
 box(rack,.33,.15,.28,m.titanium,0,.075,.035);
 box(rack,.285,.12,.22,m.dark,0,.15,.015);
 for(let i=0;i<6;i++)box(rack,.016,.045,.17,m.steel,-.104+i*.042,.217,.007);
 for(let i=0;i<4;i++){
  const a=TAU*i/4;box(rack,.07,.08,.18,m.orange,Math.cos(a)*.19,Math.sin(a)*.19,-.21).rotation.z=a
 }
 box(body,.16,.08,.21,m.dark,0,-.15,.04);
 grip(body,m,0,-.11,.09);
 hose(body,[[.15,.05,.15],[.24,-.11,.18],[.25,-.28,.37],[.25,-.37,.5]],.043,m.black);
 hose(body,[[-.12,.04,.16],[-.18,-.12,.23],[-.18,-.30,.44]],.021,m.aquaDark);
 const leds=gauge(body,m,0,.14,.159);
 arms(parent,m,.025,-.15,.15,-.16,-.05,-.21);
 return {body,kind:variant,rotors:[rg],leds,intake:C(0,.025,-.43)};
}
function refinery(parent,m){
 const body=group(parent);
 const can1=vessel(body,m,.092,.38,-.105,.07,-.10);
 const can2=vessel(body,m,.092,.38,+.105,.07,-.10);
 const g=intakeCage(body,m,.10,.19,0,-.105,-.29);
 box(body,.35,.085,.25,m.dark,0,-.13,-.04);box(body,.35,.075,.19,m.orange,0,.245,-.05);
 hose(body,[[-.10,.245,-.10],[-.10,.34,-.1],[.05,.35,.02],[.1,.25,-.10]],.025,m.dark);
 hose(body,[[.10,-.10,-.10],[.20,-.13,.10],[.17,-.23,.27],[.23,-.31,.42]],.034,m.black);
 hose(body,[[-.10,-.10,-.10],[-.19,-.17,-.22],[0,-.18,-.30]],.022,m.aquaDark);
 box(body,.195,.11,.10,m.steel,0,.015,.08);
 const leds=gauge(body,m,0,.028,.146);
 grip(body,m,.137,-.12,.08);
 arms(parent,m,.145,-.14,.13,-.14,-.07,-.14);
 return {body,kind:'refinery',vessels:[can1,can2],rotors:[g.rotor],leds,intake:C(0,-.105,-.40)};
}
function manifold(parent,m,variant){
 const body=group(parent);
 const rotors=[];
 // Three parallel visible intake heads, attached to a real manifold and armored transfer tank.
 for(const i of [-1,0,1]){
  const g=intakeCage(body,m,i===0?.142:.105,.22,i*.175,.0,-.25+Math.abs(i)*.07);
  rotors.push(g.rotor);
  box(body,.09,.10,.22,m.titanium,i*.175,.07,-.035);
  for(let k=0;k<3;k++)ring(body,.063,.012,m.dark,i*.175,.04,-.09+k*.073,'z');
  hose(body,[[i*.175,-.07,-.16],[i*.17,-.15,.03],[i*.08,-.17,.12]],.026,m.black);
 }
 box(body,.54,.09,.19,m.dark,0,.137,.025);
 box(body,.49,.035,.155,m.oracle,0,.20,.02);
 for(let i=0;i<8;i++)box(body,.019,.018,.11,i%2?m.dark:m.titanium,-.18+i*.052,.227,.012);
 const can=vessel(body,m,.080,.31,0,.035,.144);
 const leds=gauge(body,m,0,.126,.24);
 grip(body,m,.133,-.14,.10);arms(parent,m,.14,-.155,.17,-.22,-.037,-.13);
 return {body,kind:variant,vessels:[can],rotors,leds,intake:C(0,0,-.38)};
}
function exotic(parent,m,variant){
 const body=group(parent),sing=variant==='singularity';
 const lens=group(body,0,.035,-.27);
 ring(lens,.205,.034,m.titanium,0,0,0,'z');
 ring(lens,.177,.012,m.dark,0,0,-.026,'z');
 ring(lens,.187,.009,sing?m.violet:m.aqua,0,0,-.036,'z');
 if(sing){
  ring(lens,.251,.026,m.oracle,0,0,.015,'z');
  ring(lens,.257,.009,m.violet,0,0,-.016,'z');
  for(let i=0;i<3;i++){
   const a=i*TAU/3+PI/2,g=group(lens);
   g.rotation.z=a;
   rod(g,[0,.25,.015],[0,.312,-.09],.025,m.steel);
   box(g,.085,.055,.105,m.oracle,0,.302,-.076);
   box(g,.043,.028,.109,m.violet,0,.331,-.075);
  }
 }
 const rotor=group(lens);
 for(let i=0;i<8;i++){
 const g=group(rotor);g.rotation.z=i*TAU/8;
 box(g,.09,.036,.038,m.oracle,0,.203,0);
 const led=box(g,.049,.007,.043,sing?m.violet:m.aqua,0,.228,-.001);
 box(g,.041,.10,.033,m.titanium,0,.12,.015).rotation.z=.33;
 }
 const core=group(lens);
 sphere(core,sing?.120:.105,sing?m.abyss:m.core,0,0,0,1,1,sing?1:.66);
 const orbit1=ring(core,sing?.151:.125,.011,sing?m.violet:m.aqua,0,0,0,'z');orbit1.rotation.y=.72;
 const orbit2=ring(core,sing?.168:.137,.009,sing?m.gold:m.aqua,0,0,0,'z');orbit2.rotation.x=.82;
 for(let i=0;i<4;i++){const a=i*TAU/4+PI/4;
  const x=Math.cos(a)*.21,y=Math.sin(a)*.21;
  rod(body,[x,y,-.255],[x*.49,y*.48,.08],.04,m.dark);
  bolt(body,x,y,-.27,.027,m.steel,'z')}
 box(body,.23,.18,.29,m.dark,0,.027,.04);
 box(body,.19,.075,.22,m.titanium,0,.15,.042);
 const leds=gauge(body,m,0,.127,.207);
 hose(body,[[.16,-.03,.14],[.26,-.15,.21],[.23,-.29,.42]],.044,m.black);
 grip(body,m,.03,-.10,.135);
 arms(parent,m,.03,-.16,.20,-.20,-.06,-.11);
 return {body,kind:variant,rotors:[rotor],core,orbits:[orbit1,orbit2],leds,intake:C(0,.035,-.38)};
}
function createMaterials(){
 return {
  titanium:mat(0xc5d0cf,.63,.27,{emissive:0x71858a,emissiveIntensity:.05}),
  steel:mat(0x7b9299,.68,.23,{emissive:0x40525f,emissiveIntensity:.07}),
  dark:mat(0x263b42,.32,.49,{emissive:0x132932,emissiveIntensity:.05}),
  black:mat(0x14212a,.06,.61,{emissive:0x142a37,emissiveIntensity:.036}),
  orange:mat(0xd5a360,.28,.47,{emissive:0x8c431c,emissiveIntensity:.04}),
  oracle:mat(0x4d858b,.45,.31),
  glove:mat(0x43555b,.04,.78),
  suit:mat(0x273c43,.02,.84),
  knuckle:mat(0x8b9e9e,.32,.40),
  inactive:mat(0x19383d,.1,.48),
  glassScreen:mat(0x1b4348,.17,.24,{emissive:0x164c58,emissiveIntensity:.4}),
  aqua:mat(0x6ee6e4,.25,.26,{emissive:0x4bbee0,emissiveIntensity:.85}),
  aquaDark:mat(0x39828b,.26,.37,{emissive:0x214d5e,emissiveIntensity:.1}),
  violet:mat(0xa79dff,.28,.18,{emissive:0x6656ff,emissiveIntensity:.95}),
  gold:mat(0xcfa45c,.40,.28,{emissive:0x714917,emissiveIntensity:.32}),
  water:mat(0x5dc3df,.08,.16,{transparent:true,opacity:.83,depthWrite:false,emissive:0x16486f,emissiveIntensity:.15,side:THREE.DoubleSide}),
  waterTop:mat(0xadf4f3,.16,.08,{transparent:true,opacity:.82,depthWrite:false,emissive:0x488da4,emissiveIntensity:.2,side:THREE.DoubleSide}),
  glass:mat(0x89d3da,.08,.08,{transparent:true,opacity:.17,depthWrite:false,side:THREE.DoubleSide}),
  core:mat(0x62b5cf,.54,.18,{emissive:0x4d99ae,emissiveIntensity:.44}),
  abyss:mat(0x02070e,.1,.19,{emissive:0x26114c,emissiveIntensity:.18})
 }
}
function createModel(parent,m,id){
 let q;
 switch(id){
  case 'flask':q=makeFlask(parent,m);break;
  case 'handpump':q=handPump(parent,m);break;
  case 'backpack':q=lance(parent,m,'backpack');break;
  case 'turbine':q=turbine(parent,m,'turbine');break;
  case 'bore':q=lance(parent,m,'bore');break;
  case 'refinery':q=refinery(parent,m);break;
  case 'manifold':q=manifold(parent,m,'manifold');break;
  case 'extractor':case 'singularity':q=exotic(parent,m,id);break;
  default:q=makeCup(parent,m);
 }
 return q;
}
// Material batches keep small physically modeled detail without a hundred draw calls.
// Only opaque static pieces are combined; never detach a piston, fill volume, LED,
// needle, rotor, articulated orbital ring, or transparent tank from its animation hierarchy.
function combineGeometry(meshes,space){
 const transform=space.matrixWorld.clone().invert(),list=[];
 let nv=0,ni=0;
 for(const m of meshes){
  const g=m.geometry.clone().applyMatrix4(transform.clone().multiply(m.matrixWorld));
  const count=g.attributes.position.count,ic=g.index?.count??count;
  list.push([g,count,ic]);nv+=count;ni+=ic;
 }
 const positions=new Float32Array(nv*3),normals=new Float32Array(nv*3),uv=new Float32Array(nv*2);
 const indices=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
 let v=0,i=0;
 for(const [g,count,ic] of list){
   positions.set(g.attributes.position.array,v*3);
   if(g.attributes.normal)normals.set(g.attributes.normal.array,v*3);
   if(g.attributes.uv)uv.set(g.attributes.uv.array,v*2);
   for(let j=0;j<ic;j++)indices[i+j]=v+(g.index?g.index.array[j]:j);
   v+=count;i+=ic;g.dispose();
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 geometry.setIndex(new THREE.BufferAttribute(indices,1));
 geometry.computeBoundingSphere();
 return geometry;
}
function batchModel(root,model){
 const groups=[root,model.body,model.pump,...(model.rotors||[]),model.core].filter(Boolean);
 const preserved=new Set([...groups,model.water,model.waterSurface,model.needle,model.forearm,...(model.leds||[]),
  ...(model.orbits||[]),...(model.vessels||[]).map(q=>q.water)].filter(Boolean));
 root.updateWorldMatrix(true,true);
 for(const space of groups){
  const batches=new Map();
  function collect(o){
   if(o!==space&&preserved.has(o))return;
   if(o.isMesh&&!o.material.transparent&&o.visible&&!Array.isArray(o.material)){
    const arr=batches.get(o.material)||[];arr.push(o);batches.set(o.material,arr);
   }
   for(const c of o.children)collect(c);
  }
  collect(space);
  for(const [material,meshes] of batches){
   if(meshes.length<2)continue;
   const g=combineGeometry(meshes,space),batch=mesh(space,g,material);
   batch.name='ocean:static-detail-batch';
   for(const old of meshes){old.removeFromParent();old.geometry.dispose()}
  }
 }
}
const VS=`attribute float opacity;varying float alpha;uniform float psize;
void main(){alpha=opacity;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(psize/max(0.2,-v.z),1.1,8.5);}`;
const FS=`precision highp float;varying float alpha;
void main(){float d=length(gl_PointCoord-vec2(.5))*2.;float a=pow(max(0.,1.-d),1.8)*alpha;gl_FragColor=vec4(mix(vec3(.28,.65,.80),vec3(.86,1.,1.),max(0.,1.-d)),a);}`;

export class OceanTools {
 constructor(camera,scene){
  this.camera=camera;this.scene=scene;if(!camera.parent)scene.add(camera);
  this.mat=createMaterials();this.mount=group(camera);this.mount.name='ocean:first-person-tools';
  this.models=new Map();this.id=null;this.model=null;
  this.cameraPos=C(0,0,0);this.cameraDir=C(0,0,0);this.hit=C(0,0,0);this.nozzlePos=C(0,0,0);
  this.splashN=3;this.n=124;
  this.geo=new THREE.BufferGeometry();
  this.pos=new Float32Array(this.n*3);this.alpha=new Float32Array(this.n);
  this.geo.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));
  this.geo.setAttribute('opacity',new THREE.BufferAttribute(this.alpha,1).setUsage(THREE.DynamicDrawUsage));
  this.flowMat=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{psize:{value:13}},transparent:true,depthWrite:false});
  this.flow=new THREE.Points(this.geo,this.flowMat);this.flow.frustumCulled=false;this.flow.name='ocean:physical-intake';scene.add(this.flow);
  this.flow.visible=false;
  this.rippleMat=new THREE.MeshBasicMaterial({color:0x9edfe6,side:THREE.DoubleSide,transparent:true,opacity:.48,depthWrite:false});
  this.rings=[];
  for(let i=0;i<this.splashN;i++){
   const r=mesh(scene,new THREE.RingGeometry(.90,1,44),this.rippleMat.clone());
   r.rotation.x=-PI/2;r.visible=false;this.rings.push(r);
  }
  this.tetherGeo=new THREE.BufferGeometry().setFromPoints(Array.from({length:12},()=>C(0,0,0)));
  this.tetherMat=new THREE.LineBasicMaterial({color:0x7bb2bf,transparent:true,opacity:.58});
  this.tether=new THREE.Line(this.tetherGeo,this.tetherMat);this.tether.frustumCulled=false;this.tether.visible=false;scene.add(this.tether);
  this.work=.0;this.phase=.0;this.spin=0;this.lastTime=null;this.lastAmount=null;this.currentVolume=0;
  this.lastFrame=null;this.disposed=false;
 }
 select(id){
  if(!OCEAN_TOOL_IDS.includes(id))id='cup';
  if(this.id===id&&this.model)return;
  if(this.model)this.model.root.visible=false;
  let model=this.models.get(id);
  if(!model){const root=group(this.mount);root.name='ocean-tool:'+id;model=createModel(root,this.mat,id);model.root=root;batchModel(root,model);this.models.set(id,model)}
  this.id=id;this.model=model;model.root.visible=true;this.phase=0;this.currentVolume=0;this.lastAmount=null;
 }
 findHit(frame){
  const intake=frame.intake;
  if(intake&&Number.isFinite(intake.x)&&Number.isFinite(intake.z)){
   this.hit.set(intake.x,Number.isFinite(intake.y)?intake.y:Number(frame.level)||0,intake.z);return true;
  }
  this.camera.getWorldPosition(this.cameraPos);this.camera.getWorldDirection(this.cameraDir);
  const level=Number(frame.level)||0;
  const d=(level-this.cameraPos.y)/this.cameraDir.y;
  if(this.cameraDir.y>=-.025||!(d>.05&&d<60))return false;
  this.hit.copy(this.cameraPos).addScaledVector(this.cameraDir,d);this.hit.y=level;return true;
 }
 update(frame){
  if(this.disposed)return;
  this.lastFrame=frame;
  const time=Number.isFinite(frame.time)?frame.time:0,dt=this.lastTime===null?1/60:clamp(time-this.lastTime,0,.1);
  this.lastTime=time;
  this.select(frame.tool);
  const m=this.model,work=Boolean(frame.working&&!frame.finished),a=Number(frame.amount)||0;
  this.work+=(Number(work)-this.work)*(1-Math.exp(-dt*10));
  const w=this.work;
  if(work)this.phase+=dt;
  else if(w<.03)this.phase=0;
  const cap=Math.max(.00001,Number(frame.capacity)||1),ratio=clamp(a/cap);
  // A gentle idle sway is distinct from powered actuation.
  const aspect=Number(this.camera.aspect)||1.5;
  const narrow=clamp((aspect-.44)/.7);
  const scale=.58+.32*narrow;
  this.mount.position.set(.115+.225*narrow,-.35+.009*Math.sin(time*1.9),-1.10+.04*narrow);
  this.mount.scale.setScalar(scale);
  const bob=Math.sin(time*2.1),freq=this.id==='cup'?2.7:7.8;
  this.mount.rotation.set(.008*bob+.018*w*Math.sin(time*freq),.015*Math.cos(time*1.4),.012*bob+.022*w*Math.sin(time*7.1));
  m.body.position.set(0,0,0);m.body.rotation.set(0,0,0);
  let hit=work&&this.findHit(frame);
  this.mount.updateWorldMatrix(true,true);
  const localCup=this.id==='cup'||this.id==='flask';
  let immersion=0,sample=0;
  if(localCup){
   // Sample bucket travels toward water on its safety tether, then returns and tips into the transfer canister.
   const p=(this.phase%(1.42))/1.42;
   if(p<.25)immersion=smooth(p/.25);
   else if(p<.42)immersion=1;
   else if(p<.72)immersion=1-smooth((p-.42)/.30);
   const tipping=p>.72?Math.sin(PI*clamp((p-.72)/.28)):0;
   immersion*=w;
   if(hit&&immersion>.001){
    const world=this.hit.clone();world.y+=this.id==='cup'?.04:.06;
    const local=m.root.worldToLocal(world);
    // Move the bucket, not the forearm; the tether runs physically from hand to the deployed head.
    m.body.position.copy(local.multiplyScalar(immersion));
    m.body.rotation.x=-.55*immersion+1.33*w*tipping;
    m.body.rotation.z=-.3*immersion-.38*w*tipping;
   }else{
    m.body.position.y=-.115*w*immersion+.09*w*(1-immersion);
    m.body.rotation.x=-.57*w*immersion+1.33*w*tipping;
    m.body.rotation.z=-.21*w*immersion-.26*w*tipping;
   }
   sample=p<.29?0:p<.43?smooth((p-.29)/.14):p<.72?1:1-smooth((p-.72)/.25);
   if(!work)sample=ratio*.66;
   if(m.setLevel)m.setLevel(clamp(sample*w+ratio*(1-w)*.55));
   if(m.vessels)for(const q of m.vessels)q.level(clamp(sample*w+ratio*(1-w)));
  }else{
   const heavy=['extractor','singularity','manifold'].includes(this.id);
   m.body.rotation.x=-w*(heavy?.078:.125)+w*.012*Math.sin(time*12);
   m.body.position.z=-w*.04;m.body.position.y=w*.009*Math.sin(time*10);
   if(m.pump){
    const stroke=.5+.5*Math.sin(this.phase*TAU*1.7);
    m.pump.position.y=.186+.085*w*stroke;
    if(m.forearm){
     const lower=C(-.50,-.43,.57),upper=C(-.096,m.pump.position.y+.165,.067);
     const axis=upper.clone().sub(lower),distance=axis.length();
     m.forearm.position.copy(lower.add(upper).multiplyScalar(.5));
     m.forearm.quaternion.setFromUnitVectors(Y,axis.normalize());
     m.forearm.scale.y=distance/.522;
    }
   }
   this.spin+=dt*(.35+20*w);
   for(const r of m.rotors||[])r.rotation.z=this.spin;
   if(m.needle)m.needle.rotation.z=-.70+1.8*w+.08*Math.sin(time*8)*w;
   if(m.core){m.core.rotation.z=this.spin*.2;m.core.rotation.y=this.spin*.1;m.core.scale.setScalar(1+.045*w*Math.sin(time*6))}
   if(m.orbits){m.orbits[0].rotation.y=.7+this.spin*.3;m.orbits[1].rotation.x=.82+this.spin*.35}
   if(m.vessels)m.vessels.forEach((q,i)=>q.level(clamp(ratio+(w*.028*Math.sin(time*8+i)),.002,1)));
  }
  if(m.leds)updateGauge(m.leds,this.mat,frame);
  this.mount.updateWorldMatrix(true,true);
  this.nozzlePos.copy(m.intake);m.body.localToWorld(this.nozzlePos);
  // Sampling water always originates at the water surface that the game says was hit.
  this.flow.visible=hit&&w>.035;
  if(this.flow.visible)this.drawFlow(time,w,localCup,immersion);
  this.tether.visible=hit&&localCup&&immersion>.025;
  if(this.tether.visible){
   const anchor=m.root.localToWorld(C(.19,.015,.06)),target=m.body.localToWorld(C(-.04,.17,0));
   const arr=this.tetherGeo.attributes.position;
   for(let i=0;i<arr.count;i++){const q=i/(arr.count-1),v=anchor.clone().lerp(target,q);v.y-=.12*Math.sin(q*PI)*Math.min(1,anchor.distanceTo(target)/3);arr.setXYZ(i,v.x,v.y,v.z)}
   arr.needsUpdate=true;
  }
  for(let i=0;i<this.rings.length;i++){
   const p=(time*(localCup?.75:1.45)+i/this.rings.length)%1,r=this.rings[i];
   r.visible=hit&&w>.08;
   if(r.visible){r.position.copy(this.hit);r.position.y+=.045;r.scale.setScalar((.13+p*(localCup?.72:1.20))*(.7+w*.3));r.material.opacity=(1-p)*.37*w}
  }
  this.lastAmount=a;
 }
 drawFlow(time,w,localCup,immersion){
  const start=this.hit,end=this.nozzlePos,delta=end.clone().sub(start),len=delta.length();
  // A stream of discrete droplets along the transfer path, plus short vertical surface splashes.
  // World coordinates are shared with renderer; no fictional pickup volume is generated here.
  const n=localCup?72:124,flowCount=localCup?42:95;
  for(let i=0;i<this.n;i++){
   if(i>=n||len<.008){this.alpha[i]=0;continue}
   const k=i*3;
   if(i<flowCount){
    const q=(time*(localCup?.70:1.95)+i/flowCount)%1;
    const a=i*2.399963+q*4.3;
    const spread=Math.sin(q*PI)*(.032+.028*w);
    this.pos[k]=start.x+delta.x*q+Math.cos(a)*spread;
    this.pos[k+1]=start.y+delta.y*q+.10*Math.sin(q*PI)+Math.sin(a*1.7)*spread*.44;
    this.pos[k+2]=start.z+delta.z*q+Math.sin(a)*spread;
    this.alpha[i]=Math.sin(q*PI)*.8*w*(localCup?(immersion>.96?.35:1):1);
   }else{
    const a=i*2.39996,q=(time*1.60+i*.071)%1,rad=.02+.25*q;
    this.pos[k]=start.x+Math.cos(a)*rad;this.pos[k+1]=start.y+.33*Math.sin(q*PI);this.pos[k+2]=start.z+Math.sin(a)*rad;
    this.alpha[i]=(1-q)*w*.71;
   }
  }
  this.geo.attributes.position.needsUpdate=true;this.geo.attributes.opacity.needsUpdate=true;
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  const geos=new Set();this.mount.traverse(o=>{if(o.geometry)geos.add(o.geometry)});
  geos.forEach(g=>g.dispose());this.mount.removeFromParent();
  this.flow.removeFromParent();this.tether.removeFromParent();
  this.geo.dispose();this.flowMat.dispose();this.tetherGeo.dispose();this.tetherMat.dispose();
  for(const r of this.rings){r.removeFromParent();r.geometry.dispose();r.material.dispose()}this.rippleMat.dispose();
  Object.values(this.mat).forEach(m=>m.dispose());this.models.clear();
 }
}
