'use strict';
// HAYWIRE: original hand-crafted procedural materials, perspective geometry,
// GPU depth renderer with a fully textured canvas fallback (no network dependencies).
const FarmArt=(()=>{
 const T=512,S=Math.PI*2, clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
 function rand(seed){return()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}}
 const specs=[
 {name:'Compressed golden straw',rgb:[193,145,62],tile:0.86},
 {name:'Loose golden straw',rgb:[216,175,83],tile:1.25},
 {name:'Meadow',rgb:[113,133,67],tile:2.6},
 {name:'Packed dirt',rgb:[171,132,82],tile:3.25},
 {name:'Weathered spruce planks',rgb:[156,107,65],tile:1.4},
 {name:'Terracotta roofing',rgb:[137,70,45],tile:2.2},
 {name:'Fieldstone',rgb:[141,135,109],tile:2.3},
 {name:'Leaf canopy',rgb:[69,109,58],tile:2.4},
 {name:'Cream plaster',rgb:[212,190,140],tile:2.3},
 {name:'Red weathered barn boards',rgb:[148,77,51],tile:1.45},
 {name:'Compact bale stack',rgb:[204,160,71],tile:1.6},
 {name:'Fine goat fur',rgb:[240,235,222],tile:.27},
 {name:'Glove leather',rgb:[238,233,224],tile:.16},
 {name:'Brushed steel',rgb:[235,236,235],tile:.24},
 {name:'Brushed brass',rgb:[238,235,225],tile:.20},
 {name:'Worn enamel',rgb:[238,237,234],tile:.28}
 ];
 function make(i){
  const c=document.createElement('canvas');c.width=c.height=T;const ctx=c.getContext('2d'),r=rand(1937461+i*997),spec=specs[i],im=ctx.createImageData(T,T);
  let noise=Array.from({length:32*32},()=>r());function sample(x,y,step){let n=32/step,ax=x/T*n,ay=y/T*n,u=Math.floor(ax),v=Math.floor(ay),fx=ax-u,fy=ay-v;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);let at=(a,b)=>noise[((b*step+32)%32)*32+(a*step+32)%32];return at(u,v)*(1-fx)*(1-fy)+at(u+1,v)*fx*(1-fy)+at(u,v+1)*(1-fx)*fy+at(u+1,v+1)*fx*fy}
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){let k=(y*T+x)*4,n=(sample(x,y,4)-.5)*25+(sample(x,y,1)-.5)*19+(r()-.5)*16,base=spec.rgb;for(let ch=0;ch<3;ch++)im.data[k+ch]=clamp(base[ch]+n,0,255);im.data[k+3]=255}
  ctx.putImageData(im,0,0);
  function stroke(x,y,len,angle,width,color,curve=0){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';let ex=Math.cos(angle)*len,ey=Math.sin(angle)*len;for(let dx of [-T,0,T])for(let dy of [-T,0,T]){if(x+dx+Math.min(0,ex)>T+3||x+dx+Math.max(0,ex)<-3||y+dy+Math.min(0,ey)>T+3||y+dy+Math.max(0,ey)<-3)continue;ctx.beginPath();ctx.moveTo(x+dx,y+dy);ctx.quadraticCurveTo(x+dx+ex*.48+curve,y+dy+ey*.5-curve,x+dx+ex,y+dy+ey);ctx.stroke()}}
  if(i===0||i===1){
   // Build dense fiber bundles, dark under-strands and warm individual highlights.
   const pal=['#82501d','#a26927','#b37d32','#c99b4e','#dfb75e','#efcf80','#f6df9a','#a78040'];
   for(let j=0;j<1700;j++){let x=r()*T,y=r()*T,ang=i===0?(r()-.5)*.75:(r()-.5)*2.1,len=8+r()*(j<220?54:28),w=.48+r()*2,co=pal[Math.floor(r()*pal.length)];ctx.globalAlpha=.46+r()*.45;stroke(x,y,len,ang,w,co,(r()-.5)*6)}
   ctx.globalAlpha=1;
   if(i===0){let grad=ctx.createLinearGradient(0,0,0,T);grad.addColorStop(0,'#ffe7a833');grad.addColorStop(.12,'#fff0a500');grad.addColorStop(.83,'#6b3c1010');grad.addColorStop(1,'#57300c55');ctx.fillStyle=grad;ctx.fillRect(0,0,T,T)}
  }else if(i===2){
   const cols=['#4b702f','#819d46','#a2af5c','#6c8c36','#c0b76a','#465c31'];for(let j=0;j<1300;j++){let x=r()*T,y=r()*T;ctx.globalAlpha=.5+r()*.4;stroke(x,y,2+r()*9,r()*S,.5+r()*1.25,cols[Math.floor(r()*cols.length)],1.5*(r()-.5))}ctx.globalAlpha=1;
  }else if(i===3){
   for(let j=0;j<420;j++){let x=r()*T,y=r()*T,a=1+r()*3.5;ctx.fillStyle=j%3===0?'#d1ae8155':'#6e563b35';ctx.beginPath();ctx.ellipse(x,y,a,a*.44,r()*S,0,S);ctx.fill()}for(let j=0;j<100;j++)stroke(r()*T,r()*T,2+r()*12,r()*S,.7,'#cbb37b77');
  }else if(i===4){
   for(let j=0;j<5;j++){let y=j*T/5;ctx.fillStyle=['#a9774c33','#6c452c30','#dba57544'][j%3];ctx.fillRect(0,y,T,T/5);ctx.fillStyle='#56351fc0';ctx.fillRect(0,y,T,2);ctx.fillStyle='#dfb28499';ctx.fillRect(0,y+2,T,1.5)}
   for(let j=0;j<140;j++)stroke(r()*T,r()*T,15+r()*110,(r()-.5)*.09,.45+r()*1.4,j%3===0?'#56391e77':'#e1b17a66',(r()-.5)*2);
   for(let j=0;j<6;j++){let x=r()*T,y=r()*T;ctx.strokeStyle='#67432988';for(let a=1;a<5;a++){ctx.beginPath();ctx.ellipse(x,y,a*2.5,a*.8,.1,0,S);ctx.stroke()}}
  }else if(i===5){
   for(let y=-32;y<T;y+=32)for(let x=-64;x<T;x+=64){let xx=x+(Math.floor(y/32)%2===0?0:32);ctx.fillStyle=['#a2593e','#995239','#b26244','#8d4433'][Math.floor(r()*4)];ctx.fillRect(xx,y,63,30);ctx.fillStyle='#d48554aa';ctx.fillRect(xx,y,63,2);ctx.fillStyle='#59312688';ctx.fillRect(xx,y+29,64,3)}for(let j=0;j<180;j++)stroke(r()*T,r()*T,1+r()*7,.1,.8,'#c7895744');
  }else if(i===6){
   for(let row=-1;row<7;row++)for(let x=-1;x<6;x++){let xx=x*54+(row%2)*22,yy=row*43;ctx.fillStyle=['#a4a08d','#918c79','#b1a790','#8d8777'][Math.floor(r()*4)];ctx.fillRect(xx+2,yy+2,50,39);ctx.fillStyle='#d4cbb069';ctx.fillRect(xx+2,yy+2,50,2);ctx.fillStyle='#53543d77';ctx.fillRect(xx+2,yy+40,50,2)}
  }else if(i===7){
   for(let j=0;j<900;j++){ctx.fillStyle=['#537b38b8','#345f2fa0','#9cb3598c','#6d9148c8'][Math.floor(r()*4)];ctx.beginPath();ctx.ellipse(r()*T,r()*T,2+r()*7,1+r()*3,r()*S,0,S);ctx.fill()}
  }else{
   for(let j=0;j<250;j++){ctx.fillStyle=j%2?'#eee0bc55':'#9a77502d';ctx.beginPath();ctx.arc(r()*T,r()*T,.3+r()*2,0,S);ctx.fill()}
  }
  return c;
 }
 return {T,specs,make,rand}
})();

const fColor=(a)=>'rgb('+a.map(x=>Math.round(Math.min(255,Math.max(0,x)))).join(',')+')';
const cRGB=(str)=>{if(Array.isArray(str))return str.map(x=>x/255);let t=str.replace('#','');if(t.length===3)t=t.split('').map(x=>x+x).join('');return [parseInt(t.slice(0,2),16)/255,parseInt(t.slice(2,4),16)/255,parseInt(t.slice(4,6),16)/255]};
const norm=(x,y,z)=>{let h=Math.hypot(x,y,z)||1;return [x/h,y/h,z/h]};
const de=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
class LegacyFarmView{
 constructor(canvas){this.c=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.faces=[];this.particles=[];this.frame=0;this.mat=FarmArt.specs.map((spec)=>{let c=document.createElement('canvas');c.width=c.height=FarmArt.T;let p=c.getContext('2d');p.fillStyle='rgb('+spec.rgb.join(',')+')';p.fillRect(0,0,c.width,c.height);return c});this.gpu=null;try{this.gpu=new FarmWorldGPU(canvas,this.mat)}catch(e){this.gpu=null;console.info('WebGL renderer unavailable:',e.message);try{this.gpu=new FarmWorldCPU(canvas,this.mat)}catch{}}this.c.dataset.renderer=this.gpu?(this.gpu.isCPU?'cpu-depth':'webgl2-native'):'canvas-textured';if(!this.gpu){this.bakeVariants();this.makePatterns()}this.static=[];this.animatedLanterns=[];this.generateFarm();this.chunks=new Map();for(let f of this.static){let n=f.v.length,x=f.v.reduce((a,b)=>a+b[0],0)/n,z=f.v.reduce((a,b)=>a+b[2],0)/n,k=Math.floor(x/10)+','+Math.floor(z/10);if(!this.chunks.has(k))this.chunks.set(k,{x:Math.floor(x/10)*10+5,z:Math.floor(z/10)*10+5,fs:[]});let y=f.v.reduce((a,b)=>a+b[1],0)/n;f.center=[x,y,z];f.radius=Math.max(...f.v.map(a=>de(a,f.center)));this.chunks.get(k).fs.push(f)}this.lastY=0;this.averageMs=0;this.quality=1;this.slowFrames=0;this.fastFrames=0;this.materialRevision=0;this.skyCache=null;this.skyKey='';this.staticKey='';this.cachedStaticFaces=[];this.surface=null;this.loadArtAtlas();this.gpuStaticDirty=true;this.lastPileBuild=-Infinity;this.lastHelperBuild=-Infinity;this.lastToolBuild=-Infinity;this.cachedGround=[];this.lastGroundKey='';this.staticCamera=null;}
 bakeVariants(){this.patternTile=256;this.variants=this.mat.map(src=>[.62,.76,.90,1.04,1.16].map(b=>{let t=document.createElement('canvas');t.width=t.height=this.patternTile;let c=t.getContext('2d');c.drawImage(src,0,0,t.width,t.height);if(b<1){c.fillStyle='rgba(31,28,19,'+(1-b)+')';c.fillRect(0,0,t.width,t.height)}else{c.fillStyle='rgba(255,238,182,'+(b-1)+')';c.fillRect(0,0,t.width,t.height)}return t}))}
 loadArtAtlas(){
   const load=src=>new Promise((ok,bad)=>{let im=new Image();im.onload=()=>ok(im);im.onerror=bad;im.src=src});
   const neutral=(surface=false)=>{let t=document.createElement('canvas');t.width=t.height=FarmArt.T;let c=t.getContext('2d');c.fillStyle=surface?'rgba(128,128,255,.82)':'#ededdf';c.fillRect(0,0,t.width,t.height);return t};
   const layer=(im,i,columns)=>{if(!im)return null;let t=document.createElement('canvas');t.width=t.height=FarmArt.T;let c=t.getContext('2d');let T=im.width/columns;c.drawImage(im,(i%columns)*T,Math.floor(i/columns)*T,T,T,0,0,t.width,t.height);return t};
   const apply=(mat,surface,label)=>{this.mat=mat;this.surface=surface;for(let i=0;i<mat.length;i++){let pixels=mat[i].getContext('2d').getImageData(0,0,FarmArt.T,FarmArt.T).data,avg=[0,0,0],n=0;for(let a=0;a<pixels.length;a+=512){for(let j=0;j<3;j++)avg[j]+=pixels[a+j];n++}FarmArt.specs[i].rgb=avg.map(v=>Math.round(v/n))}
    if(!this.gpu){this.bakeVariants();this.makePatterns()}if(this.gpu)try{this.gpu.upload(this.mat,this.surface)}catch{this.recoverBackend()}this.materialRevision++;this.c.dataset.materials=label;};
   Promise.all([load('assets/materials-albedo.webp?v=8'),load('assets/materials-surface.webp?v=8').catch(()=>null),load('assets/model-albedo.webp?v=8').catch(()=>null),load('assets/model-surface.webp?v=8').catch(()=>null)]).then(([a,b,c,d])=>{
    let maps=FarmArt.specs.map((_,i)=>i<11?layer(a,i,4):layer(c,i-11,3)||neutral()),details=FarmArt.specs.map((_,i)=>i<11?layer(b,i,4)||neutral(true):layer(d,i-11,3)||neutral(true));apply(maps,details,'living-pbr-512'+(c&&d?'-model':''));
   }).catch(()=>{load('assets/material-atlas.jpg?v=8').then(im=>{let T=im.width/3;let v=FarmArt.specs.map((_,i)=>{if(i>=11)return neutral();let t=document.createElement('canvas');t.width=t.height=FarmArt.T;let c=t.getContext('2d'),k=i===9?4:i===10?0:i;c.drawImage(im,(k%3)*T+2,Math.floor(k/3)*T+2,T-4,T-4,0,0,t.width,t.height);return t});apply(v,null,'reference-atlas-fallback')}).catch(()=>apply(FarmArt.specs.map((_,i)=>FarmArt.make(i)),null,'procedural-fallback'));});
 }
 recoverBackend(){let old=this.gpu;old?.dispose();this.gpu=null;if(!old?.isCPU){try{this.gpu=new FarmWorldCPU(this.c,this.mat,this.surface)}catch{}}this.c.dataset.renderer=this.gpu?'cpu-depth':'canvas-textured';if(!this.gpu){this.bakeVariants();this.makePatterns()}this.gpuStaticDirty=true;this.lastPileMass=undefined;this.lastPileBuild=-Infinity;this.lastHelperPhase=undefined;this.lastHelperCounts='';this.lastTool=-1;this.lastToolAspect=-1;this.staticCamera=null;this.toolPoseCache?.clear();}
 makePatterns(){this.patterns=this.variants.map(v=>v.map(c=>this.ctx.createPattern(c,'repeat')))}
 cam(p){this.eye=[p.x,p.y+1.64,p.z];this.sy=Math.sin(p.yaw);this.cy=Math.cos(p.yaw);this.sp=Math.sin(p.pitch);this.cp=Math.cos(p.pitch)}
 local(v){let x=v[0]-this.eye[0],y=v[1]-this.eye[1],z=v[2]-this.eye[2],f=x*this.sy+z*this.cy;return [x*this.cy-z*this.sy,y*this.cp-f*this.sp,f*this.cp+y*this.sp]}
 project(v){return [this.w*.5+v[0]*this.f/v[2],this.h*.5-v[1]*this.f/v[2]]}
 clip(a){let o=[],n=.13;for(let i=0;i<a.length;i++){let p=a[i],q=a[(i+1)%a.length],A=p[2]>=n,B=q[2]>=n;if(A)o.push(p);if(A!==B){let t=(n-p[2])/(q[2]-p[2]);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,n])}}return o}
 face(v,color,mat=-1,light=1,hit=false,group=2,cull=false){if(this.raw){this.faces.push({v,color,mat,light,group,cull});return}if(cull){let a=v[0],b=v[1],c=v[2],u=b.map((q,i)=>q-a[i]),w=c.map((q,i)=>q-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(n[0]*(this.eye[0]-a[0])+n[1]*(this.eye[1]-a[1])+n[2]*(this.eye[2]-a[2])>0.0001)return}let l=v.map(a=>this.local(a));if(l.every(a=>a[2]<.13)||l.every(a=>a[2]>142))return;let d=l.reduce((a,b)=>a+b[2],0)/l.length,clip=this.clip(l);if(clip.length<3)return;let pts=clip.map(v=>this.project(v));if(pts.every(p=>p[0]<-3)||pts.every(p=>p[0]>this.w+3)||pts.every(p=>p[1]<-3)||pts.every(p=>p[1]>this.h+3))return;
 if(!this.gpu&&group===2){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let q of pts){x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1])}let area=(x1-x0)*(y1-y0);if(area<(d>20?40:d>8?13:4)&&mat!==0&&mat!==1&&mat!==10)return}
 let uv=[[0,0],[1,0],[1,1],[0,1]].slice(0,v.length),tile=mat>=0?FarmArt.specs[mat].tile:1;let a=de(v[0],v[1])/tile,b=de(v[0],v[v.length-1])/tile;uv=uv.map(q=>[q[0]*a,q[1]*b]);if(v.length>4)uv=v.map(q=>[(q[0]-v[0][0])/tile,(q[2]-v[0][2])/tile]);const rgb=cRGB(color);
 this.faces.push({v,local:l,pts,d,uv,mat,rgb,light,hit,group,clipped:clip.length!==l.length||l.some(p=>p[2]<.13)});
 }
 put(v,color,mat=-1,light=1,group=2,cull=false){this.static.push({v,color,mat,light,group,cull})}
 box(x,y,z,w,h,d,color,mat=-1,collector=this.put.bind(this)){
  let X=x+w,Y=y+h,Z=z+d,colors=typeof color==='string'?[color,color,color]:color;
  for(let [v,c,k] of [
   [[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],colors[0],1.05],
   [[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],colors[1],.91],
   [[[X,y,Z],[x,y,Z],[x,Y,Z],[X,Y,Z]],colors[1],.78],
   [[[x,y,Z],[x,y,z],[x,Y,z],[x,Y,Z]],colors[2],.72],
   [[[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],colors[2],.92]
  ])collector(v,c,mat,k,2,true);
 }
 faceBox(x,y,z,w,h,d,color,mat=-1){this.box(x,y,z,w,h,d,color,mat,(v,c,m,l,_g,cul)=>this.face(v,c,m,l,false,2,cul))}
 // Cheap, faceted elliptical meshes. The texture follows the world surface rather than screen-space lines.
 oval(x,y,z,rx,ry,rz,col,mat,seed,collect=this.put.bind(this),sides=9,rings=4){
  let r=FarmArt.rand(seed+17),verts=[];for(let j=0;j<=rings;j++){let lat=-Math.PI/2+j/rings*Math.PI,ring=[];for(let k=0;k<sides;k++){let a=k/sides*Math.PI*2,rr=.91+r()*.16;ring.push([x+Math.cos(lat)*Math.cos(a)*rx*rr,y+Math.sin(lat)*ry,z+Math.cos(lat)*Math.sin(a)*rz*rr])}verts.push(ring)}
  for(let j=0;j<rings;j++)for(let k=0;k<sides;k++){let n=(k+1)%sides,A=verts[j][k],B=verts[j][n],C=verts[j+1][n],D=verts[j+1][k],sun=.72+.29*Math.max(0,Math.sin(k/sides*Math.PI*2+.7))+.09*j/rings;collect([A,B,C,D],col,mat,sun,2,true)}
 }
 roof(x,z,w,d,h,peak,c,material=5,wall='#d1b792',wallMat=4){
  let A=[x-.34,h,z-.34],B=[x+w+.34,h,z-.34],K=[x+w/2,peak,z-.34],a=[x-.34,h,z+d+.34],b=[x+w+.34,h,z+d+.34],k=[x+w/2,peak,z+d+.34];
  this.put([A,a,k,K],c,material,.88);this.put([K,k,b,B],c,material,1.04);
  this.put([A,K,B],wall,wallMat,.94);this.put([a,b,k],wall,wallMat,.82);
  // Exposed late-summer timber truss and small upper vent.
  this.box(x+w*.5-.075,h-.045,z-.39,.15,peak-h,.12,'#d6b38a',4);this.box(x-.18,h-.08,z-.39,w+.36,.14,.13,'#e0c19a',4);this.box(x+w*.5-.35,h+.27,z-.44,.70,.43,.11,'#44382b');this.box(x+w*.5-.41,h+.25,z-.50,.82,.08,.13,'#d6b78e',4);this.box(x+w*.5-.03,h+.27,z-.50,.06,.43,.13,'#d6b78e',4);
  this.box(x+w/2-.11,peak-.10,z-.38,.22,.17,d+.76,'#865134',4);
  this.box(x-.40,h-.11,z-.4,.19,.18,d+.8,'#b8945e',4);this.box(x+w+.21,h-.11,z-.4,.19,.18,d+.8,'#b8945e',4);
 }
 barrel(x,z,r=.48,h=1.05){
  const K=this.gpu?.isCPU?7:12;for(let j=0;j<K;j++){let a=j/K*Math.PI*2,b=(j+1)/K*Math.PI*2,lo=[x+Math.cos(a)*r*.83,.03,z+Math.sin(a)*r*.83],LL=[x+Math.cos(b)*r*.83,.03,z+Math.sin(b)*r*.83],A=[x+Math.cos(a)*r,h*.48,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,h*.48,z+Math.sin(b)*r],C=[x+Math.cos(a)*r*.87,h,z+Math.sin(a)*r*.87],D=[x+Math.cos(b)*r*.87,h,z+Math.sin(b)*r*.87];let sun=.71+.25*Math.max(0,Math.cos(a+.6));this.put([lo,LL,B,A],'#e4c9a0',4,sun);this.put([A,B,D,C],'#e3c5a0',4,sun*1.05);
   for(let y of [h*.22,h*.74])this.put([[x+Math.cos(a)*r*.99,y,z+Math.sin(a)*r*.99],[x+Math.cos(b)*r*.99,y,z+Math.sin(b)*r*.99],[x+Math.cos(b)*r*.99,y+.08,z+Math.sin(b)*r*.99],[x+Math.cos(a)*r*.99,y+.08,z+Math.sin(a)*r*.99]],'#777463',-1,sun);
  }
  let pts=[];for(let j=0;j<K;j++){let a=j/K*Math.PI*2;pts.push([x+Math.cos(a)*r*.87,h+.005,z+Math.sin(a)*r*.87])}this.put(pts,'#b88e5d',-1,1.1);
 }
 crate(x,y,z,w=.84,h=.70,d=.8){
  this.box(x,y,z,w,h,d,'#d2ad7b',4);if(this.gpu?.isCPU)return;
  for(let xx of [x-.015,x+w-.075])for(let zz of [z-.025,z+d-.055])this.box(xx,y,zz,.10,h,.095,'#efc38c',4);
  for(let yy of [y+.03,y+h-.10]){this.box(x,yy,z-.035,w,.10,.08,'#edc38d',4);this.box(x,yy,z+d-.035,w,.10,.08,'#edc38d',4)}
  this.put([[x+.08,y+.09,z-.05],[x+.16,y+.09,z-.05],[x+w-.08,y+h-.10,z-.05],[x+w-.17,y+h-.10,z-.05]],'#d8b080',4,1)
 }
 shed(x,z,w,d,h,kind=0,yaw=0){
  const begin=this.static.length;const wall=kind===0?'#caa17f':kind===1?'#e9d9b7':'#c3c3a4';
  this.box(x-.12,0,z-.12,w+.24,.48,d+.24,'#c4c0a5',6);
  let wm=kind===1?8:kind===0?9:4,th=.18;
  this.box(x,.43,z,th,h-.43,d,wall,wm);this.box(x+w-th,.43,z,th,h-.43,d,wall,wm);this.box(x+th,.43,z+d-th,w-2*th,h-.43,th,wall,wm);
  this.box(x+th,.43,z,w*.30-th,h-.43,th,wall,wm);this.box(x+w*.70,.43,z,w*.30-th,h-.43,th,wall,wm);this.box(x+w*.30,h*.73,z,w*.40,h*.27,th,wall,wm);
  this.box(x+th,.43,z+th,w-2*th,.075,d-2*th,'#9b7b52',4);
  this.roof(x,z,w,d,h,h+(kind===1?2.75:2.35),kind===2?'#899f83':'#f0c4a2',kind===0?4:5,wall,kind===0?9:kind===1?8:4);
  for(let dx of [0,w-.17])for(let dz of [-.05,d-.12])this.box(x+dx,.40,z+dz,.17,h-.30,.20,'#e5ceb0',4);
  // Window recess, contrasting lintel and four panes.
  const facing=z-.025;
  let doorW=w*.40,doorX=x+w*.30;
  // Actual open portal: shadowed rear timber wall, a workbench and crates in an accessible-looking interior.
  this.box(x+.45,.50,z+d*.70,w-.9,h*.73,.16,'#594931',4);
  this.box(x+w*.20,1.04,z+d*.46,w*.60,.16,1.0,'#b99d76',4);
  for(let xx of [x+w*.22,x+w*.75])this.box(xx,.5,z+d*.54,.13,.54,.17,'#856844',4);
  this.crate(x+w*.35,.58,z+d*.40,.67,.66,.69);this.barrel(x+w*.74,z+d*.35,.4,.78);
  this.box(x+w*.34,1.5,z+d*.67,.04,.72,.41,'#d99e67',4);this.box(x+w*.4,1.5,z+d*.67,.5,.72,.035,'#d9bf7d',4);
  // Sturdy open door planks angle outward from the entry; warm dark recess, threshold and support beams.
  const dz=.96;this.put([[doorX,.50,z-.12],[doorX-.45,.50,z-dz],[doorX-.45,h*.71,z-dz],[doorX,h*.71,z-.12]],'#d1b28a',4,.94);
  this.put([[doorX+doorW,.50,z-.12],[doorX+doorW+.45,.50,z-dz],[doorX+doorW+.45,h*.71,z-dz],[doorX+doorW,h*.71,z-.12]],'#d0b083',4,.92);
  this.box(doorX-.20,.1,z-.80,doorW+.4,.28,.95,'#c4bba1',6);
  this.box(doorX-.23,h*.72,z-.49,doorW+.46,.19,.45,'#e4c99d',4);
  this.box(doorX+.09,.62,z-.17,.33,.76,.12,'#8d714c',4);
  this.box(doorX-.14,.43,facing-.12,.14,h*.73,.20,'#e3c7a4',4);this.box(doorX+doorW,.43,facing-.12,.14,h*.73,.20,'#e3c7a4',4);this.box(doorX-.14,h*.73,facing-.12,doorW+.28,.15,.20,'#e3c7a4',4);
  // Diagonal bracing on barn doors.
  for(let side of [0,1]){let X=doorX+side*doorW,dir=side?1:-1;this.put([[X,.62,z-.145],[X+dir*.06,.62,z-.25],[X+dir*.45,h*.69,z-dz-.025],[X+dir*.39,h*.69,z-dz+.06]],'#c69e6c',4,.95)}
  for(let X of [x+.5,x+w-.99]){
   this.box(X,1.55,facing-.04,.60,.68,.09,'#40545b');this.box(X-.09,1.48,facing-.09,.78,.09,.16,'#e8d2aa',4);this.box(X-.09,2.24,facing-.09,.78,.09,.16,'#e8d2aa',4);this.box(X+.28,1.5,facing-.10,.06,.78,.12,'#e8d2aa',4);this.box(X,1.86,facing-.10,.60,.06,.12,'#e8d2aa',4);
  }
  this.box(x+w*.67,h+.15,z+d*.68,.41,.81,.45,'#b1a48d',6);
  // Timber-framed side windows break up blank walls and emphasize depth.
  for(let side of [0,1])for(let t of (this.gpu?.isCPU?[.5]:[.27,.72])){let X=x+(side?w+.035:-.115),Z=z+d*t;this.box(X,1.43,Z-.34,.09,.70,.68,'#536870');this.box(X-.04,1.35,Z-.43,.16,.09,.86,'#e5c49b',4);this.box(X-.04,2.12,Z-.43,.16,.09,.86,'#e5c49b',4);this.box(X-.04,1.43,Z-.4,.16,.7,.075,'#d7b789',4);this.box(X-.04,1.43,Z+.325,.16,.7,.075,'#d7b789',4);this.box(X-.04,1.43,Z-.025,.16,.7,.055,'#d7b789',4);this.box(X-.04,1.78,Z-.34,.16,.055,.68,'#d7b789',4)}
  // Framed sidewall structure, wheel, bunch of flax and planters make the
  // building read as working farm infrastructure rather than a blank box.
  for(let xx of [x+w*.18,x+w*.82])this.box(xx,h*.86,z-.08,.10,h*.11,.14,'#d6b48a',4);
  if(kind!==2){let X=x+w*.80,Z=z-.17,y=1.08,rr=.42,N=this.gpu?.isCPU?8:12;
    for(let j=0;j<N;j++){let a=j/N*6.283,b=(j+1)/N*6.283,rr2=.33;this.put([[X+Math.cos(a)*rr,y+Math.sin(a)*rr,Z-.05],[X+Math.cos(b)*rr,y+Math.sin(b)*rr,Z-.05],[X+Math.cos(b)*rr2,y+Math.sin(b)*rr2,Z-.065],[X+Math.cos(a)*rr2,y+Math.sin(a)*rr2,Z-.065]],'#897155',4,.91);
      if(j%2===0)this.put([[X-.025*Math.sin(a),y+.025*Math.cos(a),Z-.075],[X+.025*Math.sin(a),y-.025*Math.cos(a),Z-.075],[X+Math.cos(a)*rr2,y+Math.sin(a)*rr2,Z-.075]],'#b49165',4,.93);}
    this.oval(X,y,Z-.1,.08,.08,.04,'#9e8d6c',6,433+kind,undefined,8,2);
  }
  // Racks, crates, planters and lean-to carts.
  this.crate(x+w*.79,0,z-1.04,.84,.76,.86);this.crate(x+.05,0,z-1.28,.97,.79,.85);if(kind===0)this.crate(x+.16,.80,z-1.18,.69,.66,.68);this.barrel(x+w*.16,z-.63,.46,.91);this.barrel(x+w-.18,z-.83,.43,.95);
  // Glazed upper window framed with timber and diagonal boards.
  this.box(x+w*.5-.32,h*.78,z-.06,.64,.68,.10,'#43372a');this.box(x+w*.5-.38,h*.76,z-.11,.76,.10,.14,'#e4ce9d',4);this.box(x+w*.5-.38,h*.76+.67,z-.11,.76,.09,.14,'#e4ce9d',4);this.box(x+w*.5-.06,h*.80,z-.12,.12,.57,.14,'#bc9264',4);
  if(yaw){let cx=x+w*.5,cz=z+d*.5,co=Math.cos(yaw),si=Math.sin(yaw);for(let i=begin;i<this.static.length;i++)this.static[i].v=this.static[i].v.map(v=>{let a=v[0]-cx,b=v[2]-cz;return[cx+a*co-b*si,v[1],cz+a*si+b*co]})}
 }
 shadow(x,z,rx,rz,seed=0){let v=[];for(let k=0;k<12;k++){let a=k/12*Math.PI*2;v.push([x+Math.cos(a)*rx,.016,z+Math.sin(a)*rz])}this.put(v,'#646b42',-1,.94,1)}
 tree(x,z,h,seed){
  if(!this.gpu||this.gpu.isCPU)this.shadow(x+1.4,z+.8,h*.32,h*.24,seed);
  this.oval(x,h*.29,z,h*.045,h*.32,h*.042,'#ae9470',4,seed,undefined,8,3);
  for(let k=0;k<(this.gpu&&!this.gpu.isCPU?3:1);k++){let a=k*2.1;let A=[x,h*.32,z],B=[x+Math.cos(a)*h*.22,h*.73,z+Math.sin(a)*h*.22];let rr=.10;this.put([[A[0]-rr,A[1],A[2]],[A[0]+rr,A[1],A[2]],[B[0]+rr,B[1],B[2]],[B[0]-rr,B[1],B[2]]],'#785b40',4,.85)}
  const r=FarmArt.rand(seed+400),far=Math.max(Math.abs(x),Math.abs(z))>44,detail=this.gpu&&!this.gpu.isCPU&&!far;for(let j=0;j<(detail?10:far?1:3);j++){let a=j*2.399,rr=h*(j===0?0:.065+r()*.23),H=h*(j===0?.85:.58+(j%4)*.07);this.oval(x+Math.cos(a)*rr,H,z+Math.sin(a)*rr,h*(.145+r()*.075),h*(.125+r()*.10),h*(.15+r()*.06),['#d8dfa9','#b7c888','#e9e0b1','#beca82'][j%4],7,seed+j*93,undefined,detail?9:6,detail?4:2)}
 }
 fence(x,z,axis,len=4){
  for(let k=0;k<=len;k++){let X=x+(axis===0?k*3.3:0),Z=z+(axis===1?k*3.3:0),far=this.gpu?.isCPU&&(Math.abs(X)>35||Math.abs(Z)>45);this.box(X,0,Z,.24,1.34,.24,'#d5be96',4);if(!far)this.box(X-.04,1.31,Z-.04,.32,.12,.32,'#e0bf88',4);if(k<len){for(let y of (far?[.82]:[.53,1.0]))this.box(X+(axis===0?.16:.03),y,Z+(axis===1?.16:.03),axis===0?3.35:.16,.16,axis===1?3.35:.16,'#d1b68b',4)}}
 }
 generateFarm(){
  // Surrounding orchard and warm rural buildings form a believable scale reference.
  this.shed(-17,-27,7,6,3.75,0,.20);this.shed(10.5,-27,8,6.8,4,1,-.10);this.shed(21,-13,7,6,4.2,0,-.55);
  for(let [x,z,w,d,h,k] of [[-38,-31,10,8,5.2,0],[32,-41,9,11,4.9,1],[34,20,11,8,5.1,2]]){
    if(this.gpu?.isCPU){let mat=k===0?9:k===1?8:4,wall=k===0?'#d4b092':'#e9ddc2';this.box(x,0,z,w,h,d,wall,mat);this.roof(x,z,w,d,h,h+2.4,'#ddbb96',k===0?4:5,wall,mat)}
    else this.shed(x,z,w,d,h,k);
  }
  if(!this.gpu||this.gpu.isCPU){this.shadow(-13,-23,4,3);this.shadow(15,-23,5,3)}
  // Road entry posts and modest signboard, blue-tinted iron lanterns.
  for(let x of [-4.75,4.75]){let sign=x<0?1:-1,lx=x+sign*.68,z=-37;
    this.box(x-.13,0,z-.15,.26,2.66,.30,'#b59a73',4);this.box(Math.min(x,lx)-.07,2.47,z-.10,.83,.16,.19,'#bda47d',4);
    this.box(x-.06,2.23,z-.06,.12,.25,.12,'#806446',4);let movingStart=this.static.length;this.box(lx-.035,2.25,z-.035,.07,.28,.07,'#4b4638');
    this.box(lx-.20,1.69,z-.18,.4,.07,.36,'#5a5140');this.box(lx-.16,1.76,z-.14,.32,.39,.28,'#d2c69c',8);
    for(let a of [-.19,.15])for(let b of [-.17,.13])this.box(lx+a,1.70,z+b,.045,.47,.045,'#45463d');
    this.box(lx-.22,2.14,z-.20,.44,.065,.40,'#4d5044');this.put([[lx-.22,2.205,z-.20],[lx+.22,2.205,z-.20],[lx,2.34,z]],'#42493f',-1,.9);
    this.put([[lx-.22,2.205,z+.20],[lx+.22,2.205,z+.20],[lx,2.34,z]],'#595545',-1,1.05);
    this.put([[lx-.22,2.205,z-.20],[lx-.22,2.205,z+.20],[lx,2.34,z]],'#595545',-1,.86);this.put([[lx+.22,2.205,z-.20],[lx+.22,2.205,z+.20],[lx,2.34,z]],'#6c6450',-1,1.02);this.animatedLanterns??=[];this.animatedLanterns.push({faces:this.static.splice(movingStart),x:lx,y:2.54,z})
  }
  this.fence(-11,-37,0,2);this.fence(5,-37,0,2);this.fence(-5.4,-44,1,2);this.fence(5.4,-44,1,2);this.fence(-46,-18,1,12);this.fence(48,-18,1,12);this.fence(-46,48,0,26);
  for(let j=0;j<(this.gpu?.isCPU?14:25);j++){let a=j/(this.gpu?.isCPU?14:25)*Math.PI*2,x=Math.cos(a)*53+(Hay.hash(j+11)-.5)*9,z=Math.sin(a)*53+(Hay.hash(j+22)-.5)*9;this.tree(x,z,5+Hay.hash(j+33)*4,99+j*117)}
  this.tree(-22,-24,10.6,3619);this.tree(23,-25,11.4,3621);this.tree(-19,-22,9.4,3701);this.tree(19,-21,10.0,3711);this.tree(-23,-13,8.1,3721);this.tree(24,-10,8.6,3731);
  for(let z=-17;z<=33;z+=(this.gpu?.isCPU?21:11)){this.tree(-40,z,5.2+Hay.hash(z+100)*2,130+z);this.tree(40,z,5.5+Hay.hash(z+112)*2,314+z)}
  // Tiny actual 3-D grasses and flowers in the foreground, concentrated at lane shoulders.
  for(let i=0;i<(this.gpu&&!this.gpu.isCPU?420:65);i++){let side=i%2?1:-1,z=-47+Hay.hash(i*31+8)*27,x=side*(3.15+Hay.hash(i*71+11)*2.0)+.42*Math.sin(z*.20),q=Hay.hash(i*17+2);
   for(let k=0;k<3;k++){let a=(k*2.1+q)*1.5,dx=Math.cos(a),dz=Math.sin(a),h=.09+.21*Hay.hash(i*7+k);this.put([[x-.025*dz,.018,z+.025*dx],[x+.025*dz,.018,z-.025*dx],[x+dx*.11,h,z+dz*.11]],q>.7?'#b7c477':q>.4?'#739957':'#527c3a',-2,1.06,1)}
   if(q>.86){this.put([[x-.045,.17,z],[x+.05,.17,z],[x,.23,z+.035]],'#fff0bd',-1,1.12,1);this.put([[x-.025,.015,z],[x+.025,.015,z],[x,.20,z]],'#678b48',-2,.9,1)}
  }
  // Meadow banks: actual curved blade fans, seeded flowering patches, and
  // quiet tufts against building plinths, rather than sparse isolated spikes.
  const gpuDetail=this.gpu&&!this.gpu.isCPU;
  for(let i=0;i<(gpuDetail?230:35);i++){
    let a=Hay.hash(i*893+21)*Math.PI*2,rad=17.1+Hay.hash(i*137+16)*9.2,x=Math.sin(a)*rad,z=Math.cos(a)*rad;
    if(Math.abs(x)<3.6&&z<0||Hay.sceneryBlocked(x,z))continue;
    let c=Hay.hash(i*71+53),h=.08+c*.34,kmax=gpuDetail?6:2;
    for(let k=0;k<kmax;k++){
      let a1=k*2.399+c*7.2,dx=Math.cos(a1),dz=Math.sin(a1),X=x+(Hay.hash(i*13+k*5)-.5)*.33,Z=z+(Hay.hash(i*11+k*17)-.5)*.33,
       t=.15+.10*Hay.hash(i*87+k),w=.017+.018*Hay.hash(i*41+k),H=h*(.60+.45*Hay.hash(i*91+k));
      let A=[X-w*dz,.012,Z+w*dx],B=[X+w*dz,.012,Z-w*dx],M=[X+dx*t*.33,H*.6,Z+dz*t*.33],T=[X+dx*t,H,Z+dz*t];
      this.put([A,B,M],['#789c50','#96ab60','#b9bf77','#597d42'][k%4],-2,1.02,1);this.put([B,M,T],['#b4bf77','#849e50','#d5ca87','#8baa58'][k%4],-2,1.00,1);
    }
    if(c>.83){let H=.16+.08*c;for(let q=0;q<5;q++){let t=q*1.257;this.put([[x,.015,z],[x+.012,.015,z],[x,H,z]],'#739246',-2,.96,1);this.put([[x,H,z],[x+Math.cos(t)*.051,H+.012,z+Math.sin(t)*.051],[x+Math.cos(t+.65)*.034,H+.014,z+Math.sin(t+.65)*.034]],'#fff2cf',-1,1.17,1)}this.put([[x-.015,H+.01,z],[x+.015,H+.01,z],[x,H+.028,z]],'#ebbc5d',-1,1.13,1)}
  }
  // Original wooden cart with geometric wheels and stacked crates, off the walking path.
  this.box(-9.1,.6,-38.5,2.2,.22,1.5,'#b89b72',4);this.box(-9.1,.81,-38.5,2.2,.54,.12,'#bd9766',4);this.box(-9.1,.81,-37.12,2.2,.54,.12,'#bd9766',4);
  for(let x of [-8.9,-7.3])for(let z of [-38.65,-36.91])this.oval(x,.48,z,.55,.55,.12,'#554638',-1,Math.round(x*113+z*17),undefined,10,3);
  this.box(-9,.83,-38.33,.9,.56,.64,'#e0b982',4);this.box(-8,.83,-38.33,.9,.48,.64,'#c0a779',4);
  this.crate(-10.8,0,-34.7,1.0,.8,.9);this.crate(-10.6,.81,-34.6,.72,.58,.67);this.barrel(-11.6,-33.8,.48,1.10);this.barrel(10.8,-33.0,.52,1.05);
  for(let j=0;j<9;j++){let x=(j%2?-1:1)*(3.8+Hay.hash(j*97)*1.8),z=-42+Hay.hash(j+19)*17;this.oval(x,.08,z,.45+Hay.hash(j)*.38,.20+.12*Hay.hash(j*43),.33+Hay.hash(j*2)*.3,'#e4cd98',1,700+j,undefined,7,3)}
  // Far land is actual rolling 3-D terrain outside the navigable square.
  const hilly=(x,z)=>{let d=Math.max(Math.abs(x),Math.abs(z))-53,t=Hay.clamp(d/24,0,1),q=.52+.24*Math.sin(x*.062+z*.044)+.22*Math.sin(z*.091-x*.039);return t*t*(8+q*9)};
  const step=this.gpu&&!this.gpu.isCPU?8:14;
  for(let z=-96;z<96;z+=step)for(let x=-96;x<96;x+=step){if(Math.max(Math.abs(x+step/2),Math.abs(z+step/2))<56)continue;let y=[hilly(x,z),hilly(x+step,z),hilly(x+step,z+step),hilly(x,z+step)];if(!y.some(q=>q>.05))continue;let c=Hay.hash(x*319+z*15);this.put([[x,y[0]+.025,z],[x+step,y[1]+.025,z],[x+step,y[2]+.025,z+step],[x,y[3]+.025,z+step]],c>.5?'#c6d1a0':'#dae0af',2,.97,0)}
  for(let i=0;i<(this.gpu&&!this.gpu.isCPU?24:8);i++){let angle=i/24*6.283+.12,r=65+Hay.hash(i*31+91)*15,x=Math.cos(angle)*r,z=Math.sin(angle)*r,base=hilly(x,z),before=this.static.length;this.tree(x,z,4.1+Hay.hash(i*21)*2.8,7640+i*11);for(let j=before;j<this.static.length;j++)this.static[j].v=this.static[j].v.map(v=>[v[0],v[1]+base,v[2]])}
  // Farm wind pump has a real articulated four-blade mechanism in effectMesh.
  this.box(-29-.11,0,-7-.11,.22,6.35,.22,'#9f9683',6);
  for(let side of [-1,1])this.put([[-29+side*.95,0,-7],[-29+side*.82,0,-7],[-29+side*.13,6.1,-7],[-29+side*.04,6.1,-7]],'#b1a58c',4,.9);
  this.oval(-29,6.28,-7.12,.29,.25,.30,'#d7c9a8',6,6114,undefined,9,3);
  // Burlap red pennant at a path-side fence, flexed by the same world wind.
  this.box(-7.1,0,-30.1,.12,2.7,.12,'#a78968',4);
  for(let j=0;j<6;j++){let a=j/6,b=(j+1)/6,A=-7.02+a*.95,B=-7.02+b*.95;this.put([[A,2.58,-30.06],[B,2.58,-30.06],[B,2.02+.20*b,-30.06],[A,2.02+.20*a,-30.06]],'#ae593c',-3,1.02,2)}
  // Far grain silos and metal water tank.
  this.oval(43,2.7,-13,1.8,2.7,1.8,'#98aaab',-1,534,undefined,12,5);
  this.oval(43,5.4,-13,1.85,.72,1.85,'#c3c3ae',-1,835,undefined,12,3);
 }
 drawCanvas(f){
  const c=this.ctx;if(f.sprite){c.drawImage(f.sprite,...f.rect);return}const p=f.pts;
  let base=f.mat>=0?FarmArt.specs[f.mat].rgb.map((n,i)=>n*f.rgb[i]):f.rgb.map(n=>n*255),fog=Hay.clamp((f.d-30)/115,0,.72),sh=f.light;
  base=base.map((n,i)=>n*sh*(1-fog)+[189,201,171][i]*fog);
  c.beginPath();c.moveTo(...p[0]);for(let q of p.slice(1))c.lineTo(...q);c.closePath();let textured=false;
  let variant=Hay.clamp(Math.round((sh*f.rgb.reduce((a,b)=>a+b,0)/3-.62)/.14),0,4),pattern=f.mat>=0?this.patterns[f.mat]?.[variant]:null;
  if(pattern&&f.d<(f.mat===0||f.mat===1||f.mat===10?65:54)&&(p.length===4||p.length===3)&&pattern.setTransform&&typeof DOMMatrix!=='undefined'){
   let P=p[0],Q=p[1],R=p.length===4?p[3]:[P[0]+p[2][0]-Q[0],P[1]+p[2][1]-Q[1]],ux=f.uv[1][0]||1,uy=(f.uv[p.length===4?3:2]||[0,1])[1]||1;
   let xs=Math.hypot(Q[0]-P[0],Q[1]-P[1]),ys=Math.hypot(R[0]-P[0],R[1]-P[1]);
   if(xs*ys>([0,1,10].includes(f.mat)?55:380)&&xs>3&&ys>3&&!f.clipped){
    let scale=1/(this.patternTile||FarmArt.T);pattern.setTransform(new DOMMatrix([(Q[0]-P[0])/ux*scale,(Q[1]-P[1])/ux*scale,(R[0]-P[0])/uy*scale,(R[1]-P[1])/uy*scale,P[0],P[1]]));c.fillStyle=pattern;c.fill();textured=true;
   }else if(f.clipped&&f.group<.5){pattern.setTransform(new DOMMatrix([.65,0,0,.37,0,this.h*.5]));c.fillStyle=pattern;c.fill();textured=true}
  }
  if(!textured){c.fillStyle=fColor(base);c.fill()}
  if(f.hit){c.fillStyle='rgba(255,230,149,.19)';c.fill();c.strokeStyle='#fff3c8a0';c.lineWidth=1.25;c.stroke()}
 }
 // Conservative screen tile occlusion: only mark tiles whose four corners lie
 // inside a nearer opaque quad. Avoid drawing entire concealed layers of the mound.
 visibleCanvasFaces(faces){
  const C=32,R=24,dx=this.w/C,dy=this.h/R,mask=new Uint8Array(C*R),out=[];
  let near=faces.filter(f=>f.group===2).sort((a,b)=>a.d-b.d);
  const inside=(p,x,y)=>{let pos=false,neg=false;for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],cross=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);if(cross>.02)pos=true;if(cross<-.02)neg=true;if(pos&&neg)return false}return true};
  for(let f of near){if(f.sprite){out.push(f);continue}let p=f.pts,ax=Infinity,ay=Infinity,bx=-Infinity,by=-Infinity;for(let q of p){ax=Math.min(ax,q[0]);ay=Math.min(ay,q[1]);bx=Math.max(bx,q[0]);by=Math.max(by,q[1])}
   let x0=Hay.clamp(Math.floor(ax/dx),0,C-1),x1=Hay.clamp(Math.floor(bx/dx),0,C-1),y0=Hay.clamp(Math.floor(ay/dy),0,R-1),y1=Hay.clamp(Math.floor(by/dy),0,R-1),occluded=true;for(let y=y0;y<=y1&&occluded;y++)for(let x=x0;x<=x1;x++)if(!mask[y*C+x]){occluded=false;break}
   if(occluded&&!f.hit&&![0,1,10].includes(f.mat))continue;out.push(f);
   // Mark hay and large solid structures (not thin planes or foliage).
   if(f.mat<0||f.clipped||f.mat===7||(x1-x0<1&&y1-y0<1))continue;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){let A=x*dx,B=y*dy;if(!mask[y*C+x]&&inside(p,A,B)&&inside(p,A+dx,B)&&inside(p,A,B+dy)&&inside(p,A+dx,B+dy))mask[y*C+x]=1}
  }
  return faces.filter(f=>f.group!==2).concat(out).sort((a,b)=>a.group-b.group||b.d-a.d)
 }
 sky(p,time){
  let c=this.ctx,w=this.w,h=this.h,f=this.f,horizon=h*.5+Math.tan(p.pitch)*f;let sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#538eb9');sky.addColorStop(.39,'#9ac7d5');sky.addColorStop(.68,'#e1dfb9');sky.addColorStop(1,'#ddbd7f');c.fillStyle=sky;c.fillRect(0,0,w,h);
  const sunAz=-.78,rel=Math.atan2(Math.sin(sunAz-p.yaw),Math.cos(sunAz-p.yaw));if(Math.abs(rel)<1.4){let x=w/2+Math.tan(rel)*f,y=horizon-f*.70,rad=Math.max(12,h*.032),g=c.createRadialGradient(x,y,rad*.3,x,y,rad*7);g.addColorStop(0,'#fff5beaa');g.addColorStop(1,'#fff5be00');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fff4c9';c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fill()}
  // Soft volumetric cloud silhouettes in world azimuth.
  for(let i=0;i<8;i++){let a=i*.44+.18,rel=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw));if(Math.abs(rel)>1.55)continue;let x=w*.5+Math.tan(rel)*f,y=horizon-f*(.30+Hay.hash(i+2)*.60),size=f*(.105+Hay.hash(i+71)*.13);for(let j=0;j<4;j++){let X=x+(j-1.5)*size*.51,Y=y-Math.sin(j*Math.PI/5)*size*.40,R=size*(.38+.23*Hay.hash(i*13+j));const g=c.createRadialGradient(X-R*.18,Y-R*.27,R*.12,X,Y,R);g.addColorStop(0,'#fff9e9');g.addColorStop(.50,'#f5f3dfeb');g.addColorStop(.78,'#dbe8dc9a');g.addColorStop(1,'#dbe8dc00');c.fillStyle=g;c.save();c.translate(X,Y);c.scale(1,.65);c.translate(-X,-Y);c.fillRect(X-R,Y-R,R*2,R*2);c.restore()}}
  for(let layer=0;layer<4;layer++){
    let cols=[['#b6cbb3','#91b19f'],['#a5b98b','#729376'],['#a7bf75','#6f944c'],['#92ad66','#5b8144']][layer],hill=a=>([.19,.15,.10,.055][layer]+Math.sin(a*2.4+layer)*.044+Math.sin(a*5.7+layer*2)*.027+Math.sin(a*11+layer)*.008)*h;
    let gr=c.createLinearGradient(0,horizon-h*.25,0,horizon);gr.addColorStop(0,cols[0]);gr.addColorStop(1,cols[1]);c.fillStyle=gr;c.beginPath();c.moveTo(0,horizon+4);for(let j=0;j<=48;j++){let a=p.yaw+Math.atan((j/48-.5)*w/f);c.lineTo(j*w/48,horizon-hill(a))}c.lineTo(w,horizon+4);c.closePath();c.fill();
    if(layer>0&&this.patterns[2]?.[2]?.setTransform){c.save();c.clip();let pp=this.patterns[2][2];pp.setTransform(new DOMMatrix([.48,0,0,.12,0,horizon]));c.fillStyle=pp;c.globalAlpha=.14+layer*.055;c.fillRect(0,horizon-h*.32,w,h*.34);c.restore()}
    // Distant irregular groves instead of solid flat silhouettes.
    if(layer>0)for(let j=0;j<24;j++){let az=j/24*Math.PI*2+Hay.hash(j*9+layer)*.05,rel=Math.atan2(Math.sin(az-p.yaw),Math.cos(az-p.yaw));if(Math.abs(rel)>1.33)continue;let xx=w/2+Math.tan(rel)*f,yy=horizon-hill(az)+h*.007,size=h*(.010+layer*.002+Hay.hash(j*23+layer)*.012);c.fillStyle=['','#829f89','#60834d','#517640'][layer];for(let k=0;k<3;k++){c.beginPath();c.ellipse(xx+(k-1)*size*.66,yy-Math.sin(k*Math.PI/2)*size*.45,size*.60,size*.80,0,0,Math.PI*2);c.fill()}}
   }
  let gr=c.createLinearGradient(0,Math.max(0,horizon),0,h);gr.addColorStop(0,'#a9b36f');gr.addColorStop(1,'#758a43');c.fillStyle=gr;c.fillRect(0,Math.max(0,horizon),w,h)
 }
 ground(p,s){
  const step=this.gpu?14:14;
  if(this.gpu){this.face([[-86,0,-86],[86,0,-86],[86,0,86],[-86,0,86]],'#f1f0e0',2,.98,false,0)}
  else for(let z=-81;z<81;z+=step)for(let x=-81;x<81;x+=step){
   let q=this.local([x+step/2,0,z+step/2]);if(q[2]<-12||q[2]>120||Math.abs(q[0])>Math.max(15,q[2]*this.w/(2*this.f)+step*2))continue;
   let v=Hay.hash(x*67+z*181),tint=[229+Math.round(v*22),232+Math.round(v*22),220+Math.round(v*26)];
   this.face([[x,0,z],[x+step,0,z],[x+step,0,z+step],[x,0,z+step]],tint,2,.98,false,0);
  }
  // The old square roads are replaced by gradually widening, curving dirt lanes with worn shoulders.
  let paths=[[[0,-54,2.2],[.05,-49,2.45],[.55,-44,2.35],[.35,-39,2.38],[1.3,-34,2.15],[1.9,-30,2.25],[1.4,-26,2.35],[-.9,-22,2.85],[-.5,-18,4.3],[-.4,-13,5.0]],
             [[-35,-45,1.9],[-26,-43,2.1],[-17,-41,1.8],[-8,-40,1.9],[0,-39,2.1],[9,-39,1.8],[18,-40,2.0],[27,-42,1.8],[36,-43,1.9]]];
  for(let path of paths)for(let j=0;j<path.length-1;j++){let a=path[j],b=path[j+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;for(let edge of [1.16,1]){let y=edge>1?.008:.017,aw=a[2]*edge,bw=b[2]*edge;let tint=edge>1?[198,195,155]:[244,239,221];this.face([[a[0]+nx*aw,y,a[1]+nz*aw],[a[0]-nx*aw,y,a[1]-nz*aw],[b[0]-nx*bw,y,b[1]-nz*bw],[b[0]+nx*bw,y,b[1]+nz*bw]],tint,3,.97,false,.2+(edge>1?0:.1))}}
  // Worn wagon tracks, a subtle darker pair of actual textured dirt strips.
  for(let path of paths)for(let j=0;j<path.length-1;j++){let a=path[j],b=path[j+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),nx=-dz/L,nz=dx/L;for(let side of [-1,1]){
    let wa=a[2]*.36*side,wb=b[2]*.36*side,ra=.09+.075*Hay.hash(j*11+side),rb=.11+.08*Hay.hash(j*13+side);this.face([[a[0]+nx*(wa-ra),.021,a[1]+nz*(wa-ra)],[a[0]+nx*(wa+ra),.021,a[1]+nz*(wa+ra)],[b[0]+nx*(wb+rb),.021,b[1]+nz*(wb+rb)],[b[0]+nx*(wb-rb),.021,b[1]+nz*(wb-rb)]],[244,231,201],3,.80,false,.35)
  }}
  // Loose straw & path borders blend into meadow, while the main shadow follows the mound.
  // A worn irregular patch of packed earth and loose individual straw fans,
  // sized to the physical heap rather than a featureless opaque shadow disc.
  const R=Hay.N*Hay.CELL*.48;
  for(let k=0;k<36;k++){let a=k/36*6.283,b=(k+1)/36*6.283,ra=R+2.5+Hay.hash(k*31)*1.7,rb=R+2.5+Hay.hash((k+1)%36*31)*1.7;
    const A=[Math.cos(a)*ra,.014,Math.sin(a)*ra],B=[Math.cos(b)*rb,.014,Math.sin(b)*rb];
    if(!this.gpu||this.gpu.isCPU){const C=[Math.cos(a)*(ra+1.65),.009,Math.sin(a)*(ra+1.65)],D=[Math.cos(b)*(rb+1.65),.009,Math.sin(b)*(rb+1.65)];this.face([[0,.014,0],A,B],'#e1cba2',3,.98,false,.4);this.face([A,B,D,C],'#babc8f',3,.92,false,.4);}
    if(k%2===0){let r0=R+1.5+1.3*Hay.hash(k*43),x=Math.cos(a)*r0,z=Math.sin(a)*r0,r=.7+Hay.hash(k*49)*1.28;if(this.gpu){
      const N=this.gpu.isCPU?6:9,coll=(v,c,m,l)=>this.face(v,c,m,l,false,.6);
      this.oval(x,.07,z,r,.15+.12*Hay.hash(k*91),r*.6,'#f1d9a5',1,k*139+217,coll,N,2);
      for(let j=0;j<(this.gpu.isCPU?3:13);j++){let aa=a+j*2.399,L=.19+.39*Hay.hash(k*71+j),X=x+Math.cos(aa)*r*.7,Z=z+Math.sin(aa)*r*.45,dx=Math.cos(aa),dz=Math.sin(aa);this.face([[X-dz*.018,.09,Z+dx*.018],[X+dz*.018,.07,Z-dx*.018],[X+dx*L,.035+Hay.hash(j+k)*.10,Z+dz*L]],j%4?'#eac780':'#b78e42',-1,1.05,false,.6)}
    }}
  }
  for(let x of [-4.75,4.75])this.face([[x-.15,.028,-37.2],[x+.15,.028,-37.2],[x+1.95,.028,-35.3],[x+1.47,.028,-35.3]],[120,104,70],3,.89,false,1);
  for(let j=0;j<(this.gpu&&!this.gpu.isCPU?310:70);j++){let a=Hay.hash(j*51+19)*Math.PI*2,r=17+Hay.hash(j*93+3)*40,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Hay.height(s,Hay.at(x,z))>.1||Math.abs(x)<2.6&&z<-20)continue;let q=this.local([x,.05,z]);if(!this.raw&&(q[2]<.35||q[2]>19||Math.abs(q[0])>q[2]*this.w/(2*this.f)+2))continue;
   let k=Hay.hash(j*191+4),y=.12+k*.21,g=k>.85?'#d0b867':k>.5?'#668646':'#799748';this.face([[x-.045,.015,z],[x+.045,.015,z],[x+.14,y,z+.055]],g,-2,.93,false,1);if((this.raw||q[2]<10)&&k>.4){this.face([[x-.035,.015,z+.025],[x+.035,.015,z+.025],[x-.11,y*.85,z+.06]],'#879a54',-2,1.04,false,1);if(k>.93)this.face([[x,.15,z],[x+.085,.15,z],[x+.04,.22,z+.025]],'#f4e6bf',-1,1.08,false,1)}
  }
 }
 pile(s,target){
  // The harvest grid remains the collision/mass source, but visible bale courses
  // are independent of that grid. Merge coplanar exposed strips row-by-row,
  // break them with staggered, varied seams, and bevel real outward skins.
  const N=Hay.N,C=Hay.CELL,half=C/2,cpu=!!this.gpu?.isCPU,gpu=!cpu&&this.raw;
  const planeSeedFor=(a,p,s)=>Math.round(p*100)+a*73+s*89;const surfaces=new Map(),height=s.pile.map((_,i)=>Hay.height(s,i)),peakY=Math.max(0,...height);
  const levels=[0];for(let k=0;levels.at(-1)<peakY+.1;k++)levels.push(levels.at(-1)+1.55+.50*Hay.hash(s.seed+k*421));
  const P=(axis,plane,sign,t,y,o=0)=>axis===0?[plane+sign*o,y,t]:[t,y,plane+sign*o];
  const f=(v,color,mat,light,hit=false,uv)=>{if(this.raw)this.faces.push({v,color,mat,light,group:2,uv});else this.face(v,color,mat,light,hit)};
  const fiber=(p,q,shade,length=.12)=>{let dx=q[0]-p[0],dz=q[2]-p[2],a=.012+length*.035;f([[p[0]+a,p[1],p[2]-a],[p[0]-a,p[1]+.014,p[2]+a],[q[0]+dx*.22,q[1],q[2]+dz*.18]],shade,-1,1.02);};
  let coarse=0;
  for(let i=0;i<height.length;i++){
    let Y=height[i];if(Y<=.008)continue;let x=Hay.cx(i)-half,z=Hay.cz(i)-half,X=x+C,Z=z+C,di=Math.hypot(x+half-this.eye[0],z+half-this.eye[2]),hit=i===target;
    const q=this.local([x+half,Y*.5,z+half]);if(!this.raw&&(q[2]<-10||q[2]>110||Math.abs(q[0])>Math.max(12,q[2]*this.w/(2*this.f)+12)))continue;
    let tint=hit?'#fff6d3':'#f2e1bd';
    // Continuous walkable tops. Staggered top seams and straw clumps are shallow
    // visual skin, not false walk-through platforms.
    f([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],tint,1,1.05,hit);
    if(di<(cpu?18:55)&&Y>.18){
      let axis=(i+Math.floor(Y))%2,mid=(.34+.32*Hay.hash(i*23+s.seed))*C,xx=x+mid,zz=z+mid,e=.032;
      const high=Y+.025;
      const topA=axis===0?[[x+e,high,z+e],[xx-e,high,z+e],[xx-e,high,Z-e],[x+e,high,Z-e]]:[[x+e,high,z+e],[X-e,high,z+e],[X-e,high,zz-e],[x+e,high,zz-e]];
      const topB=axis===0?[[xx+e,high,z+e],[X-e,high,z+e],[X-e,high,Z-e],[xx+e,high,Z-e]]:[[x+e,high,zz+e],[X-e,high,zz+e],[X-e,high,Z-e],[x+e,high,Z-e]];
      f(topA,'#f5e5c2',1,1.08,hit);f(topB,'#eddbac',1,1.04,hit);
      if(gpu){let n=di<22?7:2;for(let k=0;k<n;k++){let xx=x+.12+Hay.hash(i*91+k*47)*1.86,zz=z+.12+Hay.hash(i*137+k*59)*1.86,a=Hay.hash(i*31+k*2)*6.283,L=.12+Hay.hash(i*7+k*17)*.27;fiber([xx,Y+.003,zz],[xx+Math.cos(a)*L,Y+L*.55,zz+Math.sin(a)*L],k%2?'#e2be72':'#c39248',L)}}
    }
    // Soft asymmetric loose hay crown covers several neighboring high cells,
    // and disappears with their harvested mass. Density remains conserved.
    if(peakY>7&&Y>peakY*.89&&s.pile[i]>s.initial[i]*.76&&Hay.hash(i*197+s.seed)>.48){
      let r=1.20+.36*Hay.hash(i*19),yy=Y-.17,ry=.46+.26*Hay.hash(i*61);
      this.oval(x+half+.16*(Hay.hash(i)-.5),yy,z+half+.24*(Hay.hash(i*5)-.5),r,ry,r*.84,'#f7e2b7',1,1200+i*61,(v,c,m,l)=>f(v,c,m,l),cpu?7:10,cpu?2:3);
      for(let k=0;k<(cpu?5:16);k++){let a=k*2.399,L=r*(.7+.32*Hay.hash(i*13+k)),pt=[x+half+Math.cos(a)*L,yy+ry*.32,z+half+Math.sin(a)*L];fiber(pt,[pt[0]+Math.cos(a)*.26,pt[1]+.18,pt[2]+Math.sin(a)*.26],k%2?'#f3d18a':'#bb8d49',.21)}
    }
    let sides=[
      {j:i%N?i-1:-1,axis:0,plane:x,sign:-1,t0:z,t1:Z,li:.89},
      {j:i%N<N-1?i+1:-1,axis:0,plane:X,sign:1,t0:z,t1:Z,li:.97},
      {j:i>=N?i-N:-1,axis:1,plane:z,sign:-1,t0:x,t1:X,li:1.03},
      {j:i<N*(N-1)?i+N:-1,axis:1,plane:Z,sign:1,t0:x,t1:X,li:.87}
    ];
    for(let e of sides){
      let low=e.j<0?0:height[e.j];if(Y<=low+.016)continue;
      if(!this.raw&&(e.axis===0?this.eye[0]:this.eye[2])*e.sign<e.plane*e.sign)continue;
      let {axis,plane,sign,t0,t1,li}=e,point=(t,y,o)=>P(axis,plane,sign,t,y,o);
      // Opaque mass continuous on all sides, even under narrow recessed grooves.
      // Compact straw backing is dark rather than a repeating stack outline.
      const near=di<(cpu?13:62),facesEye=(axis===0?this.eye[0]:this.eye[2])*sign>=plane*sign-1.8;
      // One continuous backing face for all exposed cells; the visible skin
      // obeys the same clipped run boundaries in both render backends.
      if(cpu&&!facesEye)continue;
      if(cpu&&!near){for(let k=0;k<levels.length-1;k++){let a=Math.max(low,levels[k]),b=Math.min(Y,levels[k+1]);if(b-a<.04)continue;let d=.003,offset=(k%2)*.43+Hay.hash(i*71+e.axis*31)*.15,scale=2.2+Hay.hash(k*12+planeSeedFor(axis,plane,sign))*.8;f([point(t0,a,d),point(t1,a,d),point(t1,b,d),point(t0,b,d)],['#eddaad','#ead2a1','#f3e3bb'][k%3],10,li*(.92+.08*Hay.hash(i*11+k)),hit,[[t0/scale+offset,0],[t1/scale+offset,0],[t1/scale+offset,(b-a)/1.55],[t0/scale+offset,(b-a)/1.55]])}}else f([point(t0,low),point(t1,low),point(t1,Y),point(t0,Y)],near?'#bb975f':'#ddc18f',near?0:10,li*(near?.79:.96),hit);
      if(!near||!facesEye){coarse++;continue}
      let key=axis+':'+sign+':'+Math.round(plane*1000);
      if(!surfaces.has(key))surfaces.set(key,{axis,plane,sign,li,courses:new Map()});
      let row=surfaces.get(key).courses;
      for(let k=0;k<levels.length-1;k++){
        const lo=Math.max(low,levels[k]),hi=Math.min(Y,levels[k+1]);if(hi-lo<.075)continue;
        if(!row.has(k))row.set(k,[]);row.get(k).push({t0,t1,lo,hi,hit,i,di})
      }
      // Loose tufts at each exposed foot. Small and irregular; no giant squares.
      if(low<.08&&Y>.45&&di<(cpu?8:23)){
       let t=(t0+t1)*.5,o=.35+Hay.hash(i*97+sign)*.28;let c=point(t,.11,o);
       if(gpu||Hay.hash(i*17+axis)>.46)this.oval(c[0],c[1]-.035,c[2],.88,.27,.61,'#efd29a',1,i*113+axis*71,(v,col,m,l)=>f(v,col,m,l),cpu?6:8,cpu?2:3);
       else f([point(t0+.1,.012,.12),point(t1-.1,.012,.12),point(t,.055,o+.5)],'#dcc28c',1,li*.94);
       if(gpu)for(let j=0;j<6;j++){let T=t0+.1+Hay.hash(i*37+j)*1.9,B=point(T,.03,.04),Q=point(T+(Hay.hash(i+j)-.5)*.6,.06+Hay.hash(j*57+i)*.12,.45+Hay.hash(i*3+j)*.6);fiber(B,Q,j%2?'#ead08b':'#b99148',.3)}
      }
    }
  }
  // Main straw crown radiates from the true highest retained column.
  // Sits mostly within the existing heightfield, with only soft visual
  // fringe above walkable height. No phantom pile remains when excavated.
  if(peakY>5){
    const i=height.indexOf(peakY),ratio=s.initial[i]?s.pile[i]/s.initial[i]:0;
    if(ratio>.72){const x=Hay.cx(i),z=Hay.cz(i),L=1.28+.18*Hay.hash(i*23+s.seed),y=peakY-.43,ry=.91;
      this.oval(x,y,z,L,ry,L*.94,'#f5db9d',1,98117+i*31,(v,c,m,l)=>f(v,c,m,l),cpu?9:14,cpu?3:5);
      for(let j=0;j<(cpu?7:43);j++){let a=j*2.399,L2=L*(.48+.54*Hay.hash(i*19+j*317)),dx=Math.cos(a),dz=Math.sin(a),Y=y+ry*Math.sqrt(Math.max(.04,1-(L2/L)**2)),B=[x+dx*L2,Y,z+dz*L2*.94],Q=[B[0]+dx*.19,B[1]-.13-Hay.hash(j*531+i)*.25,B[2]+dz*.20];fiber(B,Q,j%3===0?'#bd8c42':j%3===1?'#e3ba68':'#f1d99c',.27)}
    }
  }
  for(let [key,planeData] of surfaces){
    const {axis,plane,sign,li,courses}=planeData,point=(t,y,o=0)=>P(axis,plane,sign,t,y,o),planeSeed=Math.round(plane*1000)+axis*619+sign*187+s.seed;
    for(let [row,arr] of courses){
      arr.sort((a,b)=>a.t0-b.t0);
      let merged=[];for(let strip of arr){let last=merged.at(-1);if(last&&Math.abs(last.t1-strip.t0)<.003&&Math.abs(last.lo-strip.lo)<.025&&Math.abs(last.hi-strip.hi)<.025&&last.hit===strip.hit){last.t1=strip.t1;last.di=Math.min(last.di,strip.di)}else merged.push({...strip})}
      // Globally stagger courses; seam schedule is stable while harvesting. Bale
      // widths are varied and independent of cell boundaries.
      let seam=-N*C*.54+(row%2?1.05:0)+Hay.hash(planeSeed+row*71)*1.25,segments=[],k=0;
      while(seam<N*C*.55){let r=Hay.hash(planeSeed+row*3109+k*97),w=r<.21?1.26+r*1.6:2.48+r*1.02;segments.push([seam,seam+w,r,k]);seam+=w;k++}
      for(let run of merged)for(let [start,end,r,k] of segments){
        let a=Math.max(run.t0,start),b=Math.min(run.t1,end),lo=run.lo,hi=run.hi,W=b-a,H=hi-lo;if(W<.09||H<.07)continue;
        const close=run.di<(cpu?16:34),detail=gpu&&close,seed=planeSeed+row*193+k*139,
         edge=Math.min(.26,W*.16,H*.24),gap=Math.min(.014,W*.025),o=.05+.23*Hay.hash(seed+12),lean=(Hay.hash(seed+23)-.5)*Math.min(.18,W*.09),slant=(Hay.hash(seed+45)-.5)*Math.min(.17,H*.14);
        let tintValue=.88+Hay.hash(seed+57)*.15,tint=run.hit?[255,245,209]:[Math.round(243*tintValue),Math.round(231*tintValue),Math.round(201*tintValue)],mat=cpu?(r>.82?1:10):(r<.2?10:r>.81?1:0);
        let xy=cpu?[[a+gap,lo+gap],[b-gap,lo+gap],[b-gap,hi-gap],[a+gap,hi-gap]]:[[a+gap+edge,lo+gap],[b-gap-edge,lo+gap],[b-gap,lo+gap+edge],[b-gap,hi-gap-edge],[b-gap-edge,hi-gap],[a+gap+edge,hi-gap],[a+gap,hi-gap-edge],[a+gap,lo+gap+edge]];
        // A gently slanted, real bevelled front skin. The backing physically
        // covers truncated faces when players excavate partial bales.
        let mid=(a+b)*.5,cy=(lo+hi)*.5,front=xy.map(([t,y],j)=>point(t+(y-cy)*lean,y+(t-mid)*slant,o+(Hay.hash(seed+j*77)-.5)*.05)),back=xy.map(([t,y])=>point(t,y,.004));
        let tile=FarmArt.specs[mat].tile*(mat===10?1.22:1.48),offU=Hay.hash(seed+77)*.93,offV=Hay.hash(seed+91)*.89;
        const vertical=r<.21,uv=(xy).map(([t,y])=>vertical?[(y-levels[row])/tile+offU,(t-start)/tile+offV]:[(t-start)/tile+offU,(y-levels[row])/tile+offV]);
        let light=li*(.95+.075*Hay.hash(seed+99));
        if(detail&&W>.45&&H>.35){
          let cp=point(mid,cy,o+.12+Hay.hash(seed+109)*.085),centerUV=vertical?[(cy-levels[row])/tile+offU,(mid-start)/tile+offV]:[(mid-start)/tile+offU,(cy-levels[row])/tile+offV];
          for(let c=0;c<front.length;c++){let d=(c+1)%front.length;f([front[c],front[d],cp],tint,mat,light,run.hit,[uv[c],uv[d],centerUV]);}
        }else f(front,tint,mat,light,run.hit,uv);
        // On GPU full chamfers near, four visible shoulders at intermediate
        // distances. CPU uses a single shaped front with inexpensive seams.
        if(detail){for(let c=0;c<8;c++){let d=(c+1)%8,shade=c<2?.80:c>=3&&c<=5?1.06:.91;f([back[c],back[d],front[d],front[c]],tint,mat,light*shade,run.hit)}}
        else {for(let c of (cpu?[2]:[0,2,4,6])){let d=(c+1)%front.length;f([back[c],back[d],front[d],front[c]],tint,mat,light*(c===4?1.05:.86),run.hit)}}
        if(detail&&W>.65&&H>.48&&mat!==1){
          for(let m of [.28,.73]){let T=a+W*m,tw=.014;for(let half of [0,1]){let ya=lo+H*(.04+half*.46),yb=lo+H*(.50+half*.46),da=half?(detail?.22:.015):.018,db=half?.018:(detail?.22:.015);f([point(T-tw+(ya-cy)*lean,ya,o+da),point(T+tw+(ya-cy)*lean,ya,o+da),point(T+tw+(yb-cy)*lean,yb,o+db),point(T-tw+(yb-cy)*lean,yb,o+db)],'#95652e',-1,light*.91,run.hit)}}
        }
        // Long loose eaves of real straw: scalloped tapered curtain
        // segments drape over the upper edge of some bales. No rows of
        // repeated round bumps; the overhang is strongest on large bales.
        if(W>.65&&H>.4&&Hay.hash(seed+883)>(cpu?.79:.62)&&close){
          const count=cpu?3:7,len=Math.min(W*.95,.64+W*.38+Hay.hash(seed+19)*W*.25),start=mid-len*.5+(Hay.hash(seed+513)-.5)*W*.12,dr=.21+.44*Hay.hash(seed+71);
          for(let j=0;j<count;j++){
            let u=j/count,v=(j+1)/count,A=start+u*len,B=start+v*len,shape=t=>Math.sin(Math.PI*t)**.62,
            Ar=shape(u),Br=shape(v),zA=o+.07+Ar*.15,zB=o+.07+Br*.15,
            topA=hi-.018+(Hay.hash(seed+j*73)-.5)*.13,topB=hi-.018+(Hay.hash(seed+(j+1)*73)-.5)*.13,
            a=point(A,topA,zA*.74),b=point(B,topB,zB*.74),c=point(B,topB-dr*(.27+.73*Br),zB+.055),d=point(A,topA-dr*(.27+.73*Ar),zA+.055),
            mat=1,tint=['#f4d99f','#ebd09c','#f0d39a'][j%3],uv=[[topA*.76,A*.62],[topB*.76,B*.62],[(topB-dr*(.27+.73*Br))*.76,B*.62],[(topA-dr*(.27+.73*Ar))*.76,A*.62]];
            f([a,b,c,d],tint,mat,light*1.05,run.hit,uv);
            if(!cpu)f([point(A,topA,.015),point(B,topB,.015),b,a],tint,mat,light*1.09,run.hit,uv);
            for(let n=0;n<(cpu?1:3);n++){let q=(n+.5)/(cpu?1:3),T=A+(B-A)*q,yy=topA+(topB-topA)*q-dr*(.27+.73*shape((j+q)/count)),O=zA+(zB-zA)*q+.055,L=.11+.23*Hay.hash(seed+j*91+n*29),sg=Hay.hash(seed+n*41+j*19)>.5?1:-1;fiber(point(T,yy+.03,O),point(T+sg*L*.42,yy-L*.78,O+L*.12),n%3===0?'#bb914f':'#e5bc70',.19)}
          }
        }
        if(detail||cpu&&close){let n=cpu?2:mat===10?18:14;for(let j=0;j<n;j++){let T=a+gap+Hay.hash(seed+j*57)*(W-2*gap),top=j%3!==0,Y=top?hi-edge*.52:lo+H*Hay.hash(seed+j*31),L=.23+Hay.hash(seed+j*61)*.36,sgn=Hay.hash(seed+j*67)>.5?1:-1;let B=point(T,Y,o*.88),Q=point(T+sgn*L*.73,Y+(top?L*.40:-L*.46),o+.04+L*.47);fiber(B,Q,j%3===0?'#b68742':'#e5c17a',L)}}
      }
    }
  }
  return coarse;
 }
 helper(s,time){
  if(typeof FarmModels==='undefined')return;
  const cpu=!!this.gpu?.isCPU;
  if(this.actorSeed!==s.seed){this.actorSeed=s.seed;this.actors=new Map()}
  this.actors??=new Map();let h=i=>Hay.height(s,i),jobs=s.activeHelperCells||[],mass=s.remaining/Hay.TOTAL,alive=new Set();
  const R=Hay.N*Hay.CELL*.47*Math.sqrt(Math.max(.035,mass))+1.6;
  const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  for(let k=0;k<4;k++)for(let j=0;j<Math.min(s.helpers[k],cpu?(this.averageMs>33||this.graphics==='eco'?1:2):6);j++){
    let id=k+':'+j;alive.add(id);let actor=this.actors.get(id),phase=s.phase||s.won;
    if(!actor){let a=-Math.PI/2+(j%3-1)*.34+k*.42+Math.floor(j/3)*1.6;actor={a,r:R+1.6,ta:a,tr:R,y:k===3?4.2:0,yaw:a+Math.PI,last:time,next:time+.35+Hay.hash(k*12+j)*.5,job:-1};this.actors.set(id,actor)}
    let dt=Math.min(.28,Math.max(.001,time-actor.last));actor.last=time;
    // Keep the helper close to real active mass. Job changes are infrequent;
    // actors walk/drive/fly continuously rather than teleporting to recent cells.
    if(time>=actor.next&&!phase){
      let sector=actor.a+(j%2?1:-1)*.35+(Hay.hash(Math.floor(time*.65)*19+k*97+j)-.5)*.95;
      let best=-1,bestScore=Infinity;const candidates=jobs.length?[...new Set(jobs)].filter(i=>s.pile[i]>400):[];
      if(!candidates.length)for(let i=0;i<s.pile.length;i++){if(s.pile[i]<400)continue;let x=i%Hay.N,z=(i/Hay.N)|0;if(x===0||x===Hay.N-1||z===0||z===Hay.N-1||Math.min(h(i-1),h(i+1),h(i-Hay.N),h(i+Hay.N))<.5)candidates.push(i);}
      for(let i of candidates){let a=Math.atan2(Hay.cz(i),Hay.cx(i)),d=Math.abs(diff(a,sector)),score=d*4+Math.abs(Math.hypot(Hay.cx(i),Hay.cz(i))-R)*.08;if(score<bestScore){best=i;bestScore=score}}
      if(best>=0){let x=Hay.cx(best),z=Hay.cz(best);actor.ta=Math.atan2(z,x)+(j%2?.10:-.10);actor.tr=Math.hypot(x,z)+1.5+(j%3)*.36;actor.job=best}
      else{actor.ta=sector;actor.tr=R}
      actor.next=time+1.65+Hay.hash(j*17+k+Math.floor(time))*1.4;
    }
    if(phase){actor.ta=actor.a;actor.tr=actor.r}
    // Solve a walkable position outside the current heightfield.
    let targetR=Hay.clamp(actor.tr,2,21);for(let spin=0;spin<15;spin++){let x=Math.cos(actor.ta)*targetR,z=Math.sin(actor.ta)*targetR;if(k===3||h(Hay.at(x,z))<.4)break;targetR+=.45}
    let dA=diff(actor.ta,actor.a),dR=targetR-actor.r,speed=[1.45,1.8,2.25,3.7][k],angularStep=Math.min(Math.abs(dA),dt*speed/Math.max(2,actor.r));
    actor.a+=Math.sign(dA)*angularStep;actor.r+=Hay.clamp(dR,-dt*speed,dt*speed);
    let x=Math.cos(actor.a)*actor.r,z=Math.sin(actor.a)*actor.r;
    let ground=Math.max(0,h(Hay.at(x,z)));if(k!==3&&ground>.55){for(let n=0;n<12&&ground>.55;n++){actor.r+=.15;x=Math.cos(actor.a)*actor.r;z=Math.sin(actor.a)*actor.r;ground=Math.max(0,h(Hay.at(x,z)))}}
    let working=!phase&&Math.abs(dA)<.16&&Math.abs(dR)<1.8,moving=!phase&&!working;
    let Y=k===3?Math.max(3.2,h(actor.job)+1.8)+Math.sin(time*1.7+j)*.22:ground;
    actor.y+=(Y-actor.y)*Math.min(1,dt*9);
    let y=actor.y,desired=working||phase?Math.atan2(-x,-z):Math.atan2(-Math.sin(actor.a)*Math.sign(dA),Math.cos(actor.a)*Math.sign(dA));if(Math.abs(dA)<.04&&Math.abs(dR)>.3)desired=Math.atan2(Math.cos(actor.a)*Math.sign(dR),Math.sin(actor.a)*Math.sign(dR));actor.yaw+=diff(desired,actor.yaw)*Math.min(1,dt*5);
    let distance=Math.hypot(x-this.eye[0],z-this.eye[2]),q=this.local([x,y+.65,z]);if(distance>58||q[2]<-1.3||Math.abs(q[0])>Math.max(2.5,q[2]*this.w/(2*this.f)+3))continue;
    let lod=cpu?0:distance<7&&this.quality>.78&&this.graphics!=='eco'?2:distance<16?1:0;
    if(cpu&&k!==3){let sh=[];for(let i=0;i<10;i++){let a=i/10*6.283;sh.push([x+Math.sin(a)*.53,y+.024,z+Math.cos(a)*.85])}this.face(sh,'#5c5a3d',-1,.88,false,1)}
    FarmModels.helper(k,x,y,z,actor.yaw,time+j*.42,lod,(v,c,m,l,group,cul,meta)=>{if(this.raw)this.faces.push({v,color:c,mat:m,light:l,group,cull:cul,part:id+':'+(meta?.part||''),uv:meta?.uv});else this.face(v,c,m,l,false,group,cul)},{working,moving,speed:working?0:speed,phase});
    // Working helpers throw/collect real straw fragments from the side of
    // their current job. This is cosmetic; engine remains source of yield.
    if(working&&actor.job>=0&&time-(actor.lastFX||0)>(cpu?.65:.32)+j*.027){
      actor.lastFX=time;let n=cpu?2:4,tx=Hay.cx(actor.job),tz=Hay.cz(actor.job),a2=Math.atan2(z,x);for(let d=0;d<n;d++){let rx=tx+Math.cos(a2)*1.1,rz=tz+Math.sin(a2)*1.1;this.particles.push({x:rx,y:Math.min(1.7,Math.max(.3,h(actor.job)*.25)),z:rz,dx:(x-rx)*.75+(Math.random()-.5),dz:(z-rz)*.75+(Math.random()-.5),v:1+Math.random()*1.3,life:.4,t:.4,angle:Math.random()*6.283,len:.06+Math.random()*.11,kind:'helper',suction:false})}
    }
  }
  for(let id of this.actors.keys())if(!alive.has(id))this.actors.delete(id);
 }
 burst(i,count){
  const k=this.currentState?.selected??0,heat=this.currentState?Hay.height(this.currentState,i):1.8,cy=Math.min(Math.max(.35,heat-.12),Math.max(.6,(this.eye?.[1]||1.64)+1.1)),q=[Hay.cx(i),cy,Hay.cz(i)],kind=k===3?'suction':k===4||k===5?'machine':k===6?'signal':'straw',cpu=!!this.gpu?.isCPU;
  // Pick the actual surface facing the player, not a random interior point.
  let eye=this.eye||[0,1.64,-42],d=Math.hypot(q[0]-eye[0],q[2]-eye[2])||1,dx=(eye[0]-q[0])/d,dz=(eye[2]-q[2])/d;
  let n=Math.min(cpu?19:42,count*2);for(let j=0;j<n;j++){
    let life=kind==='suction'?.44+Math.random()*.48:.32+Math.random()*.75,x=q[0]+dx*.91+(Math.random()-.5)*.9,z=q[2]+dz*.91+(Math.random()-.5)*.9;
    this.particles.push({x,y:Math.max(.24,cy+(Math.random()-.5)*.85),z,dx:dx*(.6+Math.random()*1.4)+(Math.random()-.5)*2,dz:dz*(.6+Math.random()*1.4)+(Math.random()-.5)*2,v:.6+Math.random()*2.8,life,t:life,angle:Math.random()*6.283,spin:(Math.random()-.5)*9,len:.04+Math.random()*(kind==='machine'?.19:.14),kind,suction:kind==='suction'})
  }
  // A few chunky clumps shear off in a real tumbling trajectory before
  // fragmenting (separate from straw-mass accounting).
  if(k>=1&&k<=5&&!cpu){let life=.65+Math.random()*.25;this.particles.push({x:q[0]+dx*1.07,y:cy,z:q[2]+dz*1.07,dx:dx*1.65,dz:dz*1.65,v:2.1,life,t:life,angle:Math.random()*6.283,spin:4,len:.18+Math.random()*.13,kind:'clump',suction:k===3})}
  let max=cpu?58:190;if(this.particles.length>max)this.particles.splice(0,this.particles.length-max)
 }
 animateEffects(p,dt,time){
   // Camera-relative inlet target remains stable when the player pans or walks.
   const cpu=!!this.gpu?.isCPU,max=cpu?58:190;if(this.particles.length>max)this.particles.splice(0,this.particles.length-max);
   const right=[this.cy,0,-this.sy],fwd=[this.sy*this.cp,this.sp,this.cy*this.cp],inlet=[p.x+fwd[0]*.92+right[0]*.25,p.y+1.34+fwd[1]*.83,p.z+fwd[2]*.92+right[2]*.25];
   this.particles=this.particles.filter(a=>a.t>0);for(let a of this.particles){
    a.t-=dt;a.angle+=(a.spin||2.6)*dt;if(a.suction){let K=Math.min(.62,dt*(3.4+(1-a.t)*6.2)),spiral=Math.sin(a.angle*2.2)*(a.t/a.life)*.06;a.x+=(inlet[0]-a.x)*K+right[0]*spiral;a.y+=(inlet[1]-a.y)*K+Math.cos(a.angle*2.2)*spiral;a.z+=(inlet[2]-a.z)*K+right[2]*spiral;if(Math.hypot(a.x-inlet[0],a.y-inlet[1],a.z-inlet[2])<.12)a.t=0}
    else{a.x+=a.dx*dt;a.z+=a.dz*dt;a.y+=a.v*dt;a.v-=6.8*dt;if(a.y<.038){a.y=.038;a.v=Math.max(0,-a.v*.18);a.dx*=.82;a.dz*=.82;a.t-=dt*.7}}
   }
   this.particles=this.particles.filter(a=>a.t>0);
 }
 effectMesh(time=0,s=this.currentState){
   const wind=s&&Hay.breeze(s)?1.75:1;
   for(let [i,L] of (this.animatedLanterns||[]).entries()){let ang=Math.sin(time*1.95+i)*.035*wind,co=Math.cos(ang),si=Math.sin(ang);for(let f of L.faces){let v=f.v.map(q=>{let x=q[0]-L.x,y=q[1]-L.y;return[L.x+x*co-y*si,L.y+x*si+y*co,q[2]+Math.sin(time*1.35+i)*Math.max(0,L.y-q[1])*.024*wind]});this.face(v,f.color,f.mat,f.light,false,f.group,f.cull)}}
   const turn=time*(.36*wind)+.35;
   for(let i=0;i<4;i++){let a=turn+i*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),nx=-dy,ny=dx;const P=(r,w)=>[-29+r*dx+w*nx,6.28+r*dy+w*ny,-7.43];
      this.face([P(.18,-.045),P(2.06,-.045),P(2.06,.045),P(.18,.045)],'#836e52',4,1.02,false,2);
      this.face([P(.58,-.08),P(1.90,-.08),P(1.90,.29),P(.58,.21)],'#ded1a8',4,1.04,false,2);
      for(let k=0;k<4;k++){let r=.67+k*.32;this.face([P(r,-.09),P(r+.04,-.09),P(r+.04,.30),P(r,.30)],'#9c835d',4,.91,false,2)}
   }
   // A few small swallows fly on real world paths, wing segments articulated.
   for(let j=0;j<(this.gpu?.isCPU?2:4);j++){let aa=time*.19+j*.79,x=Math.cos(aa)*34,z=Math.sin(aa)*33,y=13+Math.sin(time*.68+j)*1.45,flap=Math.sin(time*8.1+j*.8)*.22,forward=[-Math.sin(aa),0,Math.cos(aa)],right=[forward[2],0,-forward[0]],P=(dx,dy,dz)=>[x+right[0]*dx+forward[0]*dz,y+dy,z+right[2]*dx+forward[2]*dz];this.face([P(0,0,.25),P(-.09,0,-.12),P(.09,0,-.12)],'#4d5753',-1,.97,false,2);for(let d of [-1,1])this.face([P(d*.03,0,.06),P(d*.24,flap*.55,-.02),P(d*.55,flap,-.12),P(d*.23,flap*.48,-.18)],'#5b6460',-1,.98,false,2)}
   for(let a of this.particles){let life=Math.min(1,a.t/.16),l=a.len*life,co=Math.cos(a.angle),si=Math.sin(a.angle),vertical=Math.cos(a.angle*.71),A=[a.x-co*l,a.y-si*l*.48,a.z-vertical*l*.52],B=[a.x+co*l,a.y+si*l*.48,a.z+vertical*l*.52],color=a.kind==='clump'?'#dfbd76':a.kind==='signal'?'#e4ffd2':a.kind==='machine'?'#caa151':'#f0d088';
     if(a.kind==='clump'){this.oval(a.x,a.y,a.z,l*.75,l*.55,l*.6,color,1,Math.floor(a.angle*21),(v,c,m,k)=>this.face(v,c,m,k,false,2),6,2);}
     else this.face([A,[A[0]-.012,A[1]+.014,A[2]+.012],B],color,-1,1.12,false,2);
   }
 }
 render(p,s,target,time,dt){
  let begin=performance.now(),c=this.ctx,canvas=this.c,meshBegin=begin,drawBegin=begin;
  const mobile=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
  let native=this.gpu&&!this.gpu.isCPU,cap=native?(mobile?.88:1.10):(this.gpu?.isCPU?.68:.82);if(this.graphics==='eco')cap*=.78;else if(this.graphics==='high')cap*=native?1.19:1.10;
  if(this.averageMs>26||(this.gpu&&this.moving&&this.motionFrameMs>26)){this.slowFrames++;this.fastFrames=0}else if(this.averageMs<14&&(!this.gpu?.isCPU||this.moving)){this.fastFrames++;this.slowFrames=0}else{this.slowFrames=0;this.fastFrames=0}
  if(this.slowFrames>=10){this.quality=Math.max(this.graphics==='high'?.77:this.gpu?.68:.72,this.quality-.06);this.slowFrames=0}
  if(this.fastFrames>=120){this.quality=Math.min(1,this.quality+.04);this.fastFrames=0}
  let dpr=Math.max(Math.min(cap,devicePixelRatio||1)*this.quality,144/Math.max(144,Math.min(canvas.clientWidth,canvas.clientHeight))),w=Math.max(180,Math.round(canvas.clientWidth*dpr)),h=Math.max(120,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;if(!this.gpu)this.makePatterns();this.skyKey='';this.staticKey=''}
  const aspectKey=canvas.clientWidth/Math.max(1,canvas.clientHeight);this.w=w;this.h=h;this.f=Math.min(w,h)*.80;let turn=this.prevYaw===undefined?0:Math.atan2(Math.sin(p.yaw-this.prevYaw),Math.cos(p.yaw-this.prevYaw));this.prevYaw=p.yaw;this.cam(p);this.currentState=s;this.animateEffects(p,dt,time);if(this.lastTool!==s.selected)this.equipSince=time;const activeEdge=!!this.toolActive!==!!this.prevActive,toolEdge=this.lastTool!==s.selected;if(this.toolActive&&(activeEdge||toolEdge||this.lastActionSerial!==this.actionSerial))this.activeSince=time;this.prevActive=!!this.toolActive;this.lastActionSerial=this.actionSerial;
  if(this.gpu){
    try{
      this.raw=true;
      if(this.gpuStaticDirty){this.faces=[];this.ground({x:0,y:0,z:0},s);this.gpu.mesh('static',this.faces.concat(this.static),this.gpu.gl.STATIC_DRAW);this.gpuStaticDirty=false}
      let changed=this.lastPileMass===undefined||Math.abs(this.lastPileMass-s.remaining)>Math.max(this.gpu.isCPU?320:150,s.remaining*(this.gpu.isCPU?.000075:.000025))||this.lastPilePhase!==s.phase||this.lastPileWon!==s.won,far=Math.hypot((this.lastPileX??999)-p.x,(this.lastPileZ??999)-p.z)>(this.gpu.isCPU?4:6);
      if((changed||far)&&time-this.lastPileBuild>(this.gpu.isCPU?.66:.23)){this.faces=[];this.pile(s,-1);this.gpu.mesh('pile',this.faces);this.gpu.updateHeap(s);this.lastPileMass=s.remaining;this.lastPilePhase=s.phase;this.lastPileWon=s.won;this.lastPileX=p.x;this.lastPileZ=p.z;this.lastPileBuild=time}
      if(s.phase!==this.lastHelperPhase||s.helpers.join(',')!==this.lastHelperCounts||s.helpers.some(Boolean)&&(time-this.lastHelperBuild>(this.gpu.isCPU?.27:.070)||Math.abs((this.lastHelperYaw??999)-p.yaw)>.25)){this.faces=[];this.helper(s,time);this.gpu.mesh('helpers',this.faces);this.lastHelperBuild=time;this.lastHelperPhase=s.phase;this.lastHelperYaw=p.yaw;this.lastHelperCounts=s.helpers.join(',')}
      if(typeof FarmModels!=='undefined'&&(activeEdge||toolEdge||this.lastToolAspect!==aspectKey||time-this.lastToolBuild>(this.gpu.isCPU?(this.moving?.060:.120):(this.averageMs>26?.046:.034)))){
        let cpu=this.gpu.isCPU,aspect=aspectKey,equipAge=Math.max(0,time-(this.equipSince??time)),activeAge=Math.max(0,time-(this.activeSince??time)),tool=s.selected,working=!!this.toolActive;
        // Retain actual low-LOD animated mesh poses for software compatibility.
        // Each frame is still a new rig pose, not a flat image. Quantized cycles
        // keep sampling and allocation bounded on weak CPUs.
        let rigT=time,cacheKey=null,cache=this.toolPoseCache||(this.toolPoseCache=new Map());
        if(cpu){
          const cacheSig=tool+':'+aspect.toFixed(3);
          if(cacheSig!==this.toolPoseSig){this.toolPoseSig=cacheSig;cache.clear()}
          let period=working?(FarmModels.toolPeriods?.[tool]??[.65,1.04,1.15,.8,.74,1,.95][tool]):2.0,steps=working?(FarmModels.animationSteps??12):7;
          rigT=(Math.floor((working?activeAge:time)%period/period*steps)%steps)*period/steps;
          const signal=0;
          if(equipAge>.44||working)cacheKey=[working?1:0,this.walking?1:0,Math.floor(rigT/period*steps+.1),signal].join(':');
        }
        let workerPose=cpu?this.gpu.rigPose?.(tool,aspect,working,time,activeAge,equipAge,s.phase?Hay.signal(s,p)/100:0):null;
        if(workerPose){this.gpu.buffers.tool=workerPose;this.c.dataset.rigWorker='ready'}else if(cacheKey&&cache.has(cacheKey)){this.gpu.buffers.tool=cache.get(cacheKey)}
        
        else{
          this.faces=[];FarmModels.tool(tool,rigT,working,(v,col,mat,light,group,cul,meta)=>{
            let points=v.map(q=>{let x=q[0]+(aspect-1.78)*q[2]*.45,y=q[1]-Math.max(0,1.25-aspect)*q[2]*.21;if(tool===3){x=.90*x+.075*q[2];y=.90*y-.045*q[2]}if(aspect<1.05){const narrow=Math.min(1,(1.05-aspect)/.52);if(tool===1||tool===2||tool===6)x+=.23*narrow*q[2];if(tool===4||tool===5){x=x*(1-.20*narrow)+.11*narrow*q[2];y=y*(1-.18*narrow)-.025*narrow*q[2]}}return[x,y,q[2]]});
            this.faces.push({v:points,color:col,mat,light,group:3,cull:cul,part:meta?.part||'',uv:meta?.uv,meta})
          },{moving:this.walking,lowDetail:cpu||this.graphics==='eco'||!cpu&&(this.quality<.76||working&&tool>=3&&tool<=5&&(mobile||this.averageMs>26)),equipAge,activeAge:cpu?(working?(activeEdge||toolEdge?activeAge:rigT+(FarmModels.toolPeriods?.[tool]||1)):0):activeAge,turn:cpu?0:Hay.clamp(turn*2,-.45,.45),signal:s.phase?Hay.signal(s,p)/100:0,aspect,dt});
          this.gpu.mesh('tool',this.faces);if(cpu)this.c.dataset.rigWorker='live-pose';if(cacheKey){cache.set(cacheKey,this.gpu.buffers.tool);if(cache.size>30)cache.delete(cache.keys().next().value)}
        }this.lastToolBuild=time;this.lastTool=tool;this.lastToolAspect=aspect;this.c.dataset.toolAction=working?'working':'idle';this.c.dataset.toolPose=String(Math.floor(activeAge*1000));
      }
      if(time-(this.lastEffectBuild??-Infinity)>(this.gpu.isCPU?.100:.042)){this.faces=[];this.effectMesh(time,s);this.gpu.mesh('effects',this.faces);this.lastEffectBuild=time}

      this.raw=false;drawBegin=performance.now();
      this.gpu.draw(this,p,s,w,h,this.f,time);c.clearRect(0,0,w,h);canvas.dataset.faces=String(Object.values(this.gpu.buffers).reduce((n,b)=>n+b.count/3,0));canvas.dataset.drawFaces=canvas.dataset.faces;canvas.dataset.meshRebuilds=String(this.gpu.rebuilds);
      document.getElementById('toolVisual').style.visibility=typeof FarmModels!=='undefined'?'hidden':'visible';
    }catch(e){console.warn('WebGL fallback',e);this.raw=false;this.recoverBackend();this.skyKey='';this.staticKey='';this.lastGroundKey='';this.staticCamera=null;}
  }
  if(!this.gpu){
    this.raw=false;this.faces=[];
    const old=this.staticCamera,dyaw=old?Math.atan2(Math.sin(p.yaw-old.yaw),Math.cos(p.yaw-old.yaw)):999,dpitch=old?p.pitch-old.pitch:999,dpos=old?Math.hypot(p.x-old.x,p.y-old.y,p.z-old.z):999;
    const stable=old&&this.backCache&&old.w===w&&old.h===h&&old.mat===this.materialRevision&&Math.abs(dyaw)<.16&&Math.abs(dpitch)<.12&&dpos<.65&&(time-old.time<.12||Math.abs(dyaw)<.002&&Math.abs(dpitch)<.002&&dpos<.03);
    const margin=Math.round(w*.14);
    if(!stable){
      const layer=this.backCache||(this.backCache=document.createElement('canvas'));if(layer.width!==w+2*margin||layer.height!==h+2*margin){layer.width=w+2*margin;layer.height=h+2*margin}
      const oldCtx=this.ctx;this.ctx=layer.getContext('2d');this.w=w+2*margin;this.h=h+2*margin;
      this.sky(p,time);this.ground(p,s);
      for(let group of this.chunks.values()){let q=this.local([group.x,2.2,group.z]);if(q[2]<-12||q[2]>74||Math.abs(q[0])>Math.max(10,q[2]*this.w/(2*this.f)+14))continue;
        for(let f of group.fs){let q=this.local(f.center),r=f.radius;if(q[2]+r<.13||q[2]-r>76||Math.abs(q[0])>Math.max(2,q[2]*this.w/(2*this.f)+r*2))continue;if(q[2]>11&&r/q[2]*this.f<2.0)continue;
           this.face(f.v,f.color,f.mat,f.light,false,f.group,f.cull)
        }}
      this.cachedStaticFaces=this.faces.slice();this.faces.sort((a,b)=>a.group-b.group||b.d-a.d);for(let f of this.faces)this.drawCanvas(f);
      this.ctx=oldCtx;const aspectKey=canvas.clientWidth/Math.max(1,canvas.clientHeight);this.w=w;this.h=h;this.staticCamera={x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,mat:this.materialRevision,w,h,time};
      c.drawImage(layer,margin,margin,w,h,0,0,w,h);
    }else{let sx=margin+Math.round(Math.tan(dyaw)*this.f),sy=margin+Math.round(-Math.tan(dpitch)*this.f);sx=Hay.clamp(sx,0,2*margin);sy=Hay.clamp(sy,0,2*margin);c.drawImage(this.backCache,sx,sy,w,h,0,0,w,h);}
    this.faces=[];this.pile(s,target);this.helper(s,time);this.effectMesh(time,s);
    this.faces.sort((a,b)=>a.group-b.group||b.d-a.d);for(let f of this.faces)this.drawCanvas(f);canvas.dataset.drawFaces=String(this.faces.length+(stable?0:this.cachedStaticFaces.length));
    if(typeof FarmModels!=='undefined'){
      const aspect=w/h,cacheKey=[s.selected,w,h,Math.floor(time*14)].join('|');
      if(cacheKey!==this.toolCacheKey){this.toolCacheKey=cacheKey;const layer=this.toolCanvas||(this.toolCanvas=document.createElement('canvas'));layer.width=w;layer.height=h;let tc=layer.getContext('2d'),oldCtx=this.ctx;this.ctx=tc;let fs=[];
        FarmModels.tool(s.selected,time,!!this.toolActive,(v,col,mat,light,group,cul)=>{let loc=v.map(q=>[q[0]+(aspect-1.78)*q[2]*.45+((s.selected===1||s.selected===2||s.selected===6)&&aspect<1.05?.23*Math.min(1,(1.05-aspect)/.52)*q[2]:0),q[1]-Math.max(0,1.25-aspect)*q[2]*.21,q[2]]);if(cul){let a=loc[0],b=loc[1],c=loc[2],u=b.map((q,i)=>q-a[i]),v=c.map((q,i)=>q-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(n[0]*-a[0]+n[1]*-a[1]+n[2]*-a[2]>0)return}let pts=loc.map(q=>this.project(q));fs.push({pts,d:loc.reduce((n,q)=>n+q[2],0)/loc.length,mat:-1,rgb:cRGB(col),light,group:3})});fs.sort((a,b)=>b.d-a.d);for(let f of fs)this.drawCanvas(f);this.ctx=oldCtx;
      }
      let active=this.toolActive,dx=active?Math.sin(time*12)*2:Math.sin(time*2)*.5,dy=active?Math.sin(time*16)*2:0;c.drawImage(this.toolCanvas,dx,dy);document.getElementById('toolVisual').style.visibility='hidden'
    }
    canvas.dataset.faces=String(this.faces.length)
  }
  this.averageMs=this.averageMs*.90+(performance.now()-begin)*.10;let delta=this.prevFrameTime?time-this.prevFrameTime:0;this.prevFrameTime=time;if(delta>0&&delta<.50)this.observedFps=(this.observedFps||1/delta)*.90+(.10/delta);canvas.dataset.fps=String(Math.round(this.observedFps||0));canvas.dataset.target=String(target);canvas.dataset.renderMs=String(Math.round(this.averageMs));canvas.dataset.meshMs=String(Math.round(drawBegin-begin));canvas.dataset.drawMs=String(Math.round(performance.now()-drawBegin));canvas.dataset.quality=this.quality.toFixed(2);canvas.dataset.renderCount=String(this.frame=(this.frame||0)+1);
 }
}
