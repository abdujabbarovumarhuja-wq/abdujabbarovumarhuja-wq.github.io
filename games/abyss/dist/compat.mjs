// ABYSS / adaptive software heightfield renderer. Original procedural artwork.
// Same terrain function as the physical simulation; no image impostors or network assets.
import {terrainHeight,LANDMARKS} from './sim.mjs';

const PI=Math.PI,TAU=PI*2,SIN=Math.sin,COS=Math.cos,CLAMP=(v,a,b)=>Math.max(a,Math.min(b,v));
const BHCY=.12,BHCX=-.32,BHR=.105;
const focalFor=(w,h)=>Math.min(h/(2*Math.tan(59*PI/180/2)),w/(2*Math.tan(72*PI/180/2)));
const BH=[SIN(BHCX)*COS(BHCY),SIN(BHCY),COS(BHCX)*COS(BHCY)],BR=[COS(BHCX),0,-SIN(BHCX)],BU=[-SIN(BHCX)*SIN(BHCY),COS(BHCY),-COS(BHCX)*SIN(BHCY)];
const hash=(x,z)=>{let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
const smooth=(x)=>x*x*(3-2*x);
function vn(x,z){let a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b);return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v}
function gauss(v,s){return Math.exp(-v*v/s)}
function lerp(a,b,t){return a+(b-a)*t}
const PERIOD=2048,HN=256,HM=HN-1,HSTEP=PERIOD/HN;
export function createHeightSampler(n=HN){
 const a=new Float32Array(n*n), mask=n-1, step=PERIOD/n;
 for(let z=0;z<n;z++)for(let x=0;x<n;x++)a[z*n+x]=terrainHeight(x*step,z*step);
 return (x,z)=>{let u=x/step,v=z/step,ix=Math.floor(u),iz=Math.floor(v);u-=ix;v-=iz;let i=(iz&mask)*n+(ix&mask),j=((iz+1)&mask)*n+(ix&mask);return (a[i]*(1-u)+a[(iz&mask)*n+((ix+1)&mask)]*u)*(1-v)+(a[j]*(1-u)+a[((iz+1)&mask)*n+((ix+1)&mask)]*u)*v};
}
export function waves(x,z,t){
 // Multi-scale gravity swell with crossing wind waves; physical water location is still the mean level.
 return .34*SIN(x*.109+z*.188-t*1.17)+.18*SIN(x*.311-z*.085-t*1.6)+.072*SIN(x*.69+z*.41-t*2.4)+.031*SIN(x*1.29-z*.67+t*2.9);
}
function waveNormal(x,z,t){
 let a=COS(x*.109+z*.188-t*1.17),b=COS(x*.311-z*.085-t*1.6),c=COS(x*.69+z*.41-t*2.4),d=COS(x*1.29-z*.67+t*2.9),e=COS(x*2.4+z*1.22-t*3.2);
 let dx=.037*a+.056*b+.050*c+.040*d+.027*e,dz=.064*a-.015*b+.030*c-.021*d+.019*e;
 let len=Math.hypot(dx,1,dz);return [-dx/len,1/len,-dz/len];
}
export function lensRadiance(x,y,z,out=[0,0,0]){
 let dot=x*BH[0]+y*BH[1]+z*BH[2]; if(dot<.82){out[0]=out[1]=out[2]=0;return out}
 let u=(x*BR[0]+y*BR[1]+z*BR[2])/dot/BHR, v=(x*BU[0]+y*BU[1]+z*BU[2])/dot/BHR;
 // Slightly inclined disk, lensed back face and photon ring.
 let U=u*.993+v*.118,V=v*.993-u*.118,r=Math.hypot(u,v),th=Math.atan2(v,u);
 let band=1+.19*SIN(16*th+5*r)+.11*SIN(35*th-2*r)+.09*SIN(U*31+V*47);
 let diskX=Math.abs(U),doppler=CLAMP(1.22-U*.15,.7,1.6);
 let disc=gauss(V-.015*SIN(U*2),.009)*Math.max(0,1-((diskX-.82)/2.65)**2)*(1-.12*COS(29*U))*doppler;
 if(diskX<.8)disc*=.56;
 let l=CLAMP(1-(U/2.63)**2,0,1),up=1.36*Math.sqrt(l),down=-1.17*Math.sqrt(l);
 let upper=(gauss(V-up,.0069)*.84+gauss(V-up-.10,.028)*.23+gauss(V-up+.075,.002)*.88+gauss(V-up-.19,.0047)*.22+gauss(V-up+.134,.006)*.18)*(l>0?1:0);
 let lower=(gauss(V-down,.0038)*.46+gauss(V-down-.078,.017)*.18+gauss(V-down+.045,.001)*.46)*(l>0?1:0);
 let ann=(gauss(r-1.058,.0018)*.94+gauss(r-1.11,.028)*.13)*(0.86+.18*COS(th+.8));
 let flare=gauss(V,.075)*Math.exp(-Math.max(0,diskX-1.7)*4.2)*.17+gauss(r-1.27,.26)*.105;
 let sh=r<.99&&Math.abs(V)>.076?0:1;
 let hot=(disc+.89*upper+.74*lower+ann)*band*sh;
 let soft=(flare+(disc+upper+lower+ann)*.23+gauss(V-up-.04,.041)*.13*(l>0?1:0))*sh;
 out[0]=255*(1-Math.exp(-(hot*2.3+soft*2.5)));
 out[1]=220*(1-Math.exp(-(hot*1.65+soft*.65)));
 out[2]=170*(1-Math.exp(-(hot*.75+soft*.23)));
 return out;
}
function makeStars(){
 const w=1536,h=768,a=new Uint8Array(w*h);
 // Old faint star clusters and individual points generated once, fixed in world directions.
 for(let i=0;i<6100;i++){
  const X=hash(i,19)*w|0,Y=hash(i,29)*h|0;
  const p=hash(i,37),brightness=15+245*p**4;
  a[Y*w+X]=Math.max(a[Y*w+X],brightness);
  if(p>.975){for(let j of [-1,1,-w,w]){let idx=Y*w+X+j;if(idx>=0&&idx<a.length)a[idx]=Math.max(a[idx],brightness*.23)}}
 }
 return {w,h,a};
}
function skyRadiance(dx,dy,dz,stars,out=[0,0,0]){
 let h=CLAMP(dy,0,1),mist=Math.exp(-h*19),lower=dy<0?Math.exp(dy*9):1;
 // Cold high sky, pale distant ocean haze, broad warm backscatter beneath the disk.
 let along=Math.max(0,dx*BH[0]+dz*BH[2]);
 let dust=7*gauss(dy-.29-.13*SIN(dx*6+dz),.032)*(1+SIN(dx*34+dz*18)*.28);
 let star=0;
 if(dy>-.04){let u=(Math.atan2(dx,dz)/TAU+.5),v=(.5-Math.asin(CLAMP(dy,-1,1))/PI);star=stars.a[CLAMP((v*stars.h)|0,0,stars.h-1)*stars.w+((u*stars.w)|0)%stars.w]*(1-mist*.86)}
 let r=6+mist*(88+48*along**4)*lower+dust*.57+star;
 let g=11+mist*(103+17*along**4)*lower+dust*.72+star*.91;
 let b=18+mist*(115-14*along**4)*lower+dust+star*.93;
 let bhDot=dx*BH[0]+dy*BH[1]+dz*BH[2],ring=lensRadiance(dx,dy,dz);
 if(bhDot>.975){let u=(dx*BR[0]+dy*BR[1]+dz*BR[2])/bhDot/BHR,v=(dx*BU[0]+dy*BU[1]+dz*BU[2])/bhDot/BHR,rr=u*u+v*v;if(rr<1.02){let f=smooth(CLAMP((rr-.91)/.11,0,1));r*=f;g*=f;b*=f}}
 // Tone-mapped ring emission.
 out[0]=CLAMP(r+ring[0]*(1-r/284),0,255);out[1]=CLAMP(g+ring[1]*(1-g/300),0,255);out[2]=CLAMP(b+ring[2]*(1-b/320),0,255);return out;
}
function waterColor(x,z,t,depth,d,view,normal,out){
 const vx=view[0],vy=view[1],vz=view[2],nx=normal[0],ny=normal[1],nz=normal[2],i=CLAMP(-(vx*nx+vy*ny+vz*nz),0,1);
 // Schlick Fresnel response and approximate diffuse absorption with depth.
 const f=.025+.975*(1-i)**5,rx=vx+2*i*nx,ry=vy+2*i*ny,rz=vz+2*i*nz;
 const glint=Math.max(0,rx*BH[0]+ry*BH[1]+rz*BH[2]),bright=glint**48,glow=glint**7;
 let swell=.5+.5*SIN(x*.32+z*.57-t*1.2),micro=.5+.5*SIN(x*1.41-z*2.97+t*2.5)*SIN(z*1.42+x*1.99-t*3.2),lum=.32+.44*swell+.24*micro;
 let thin=CLAMP(1-depth/12,0,1),foam=CLAMP((.5+.5*SIN(x*.891+z*.823+t*1.37)+.5+.5*SIN(z*1.43-x*.52-t*1.1)-1.79)*3.8,0,.55);
 let crest=CLAMP((waves(x,z,t)-.32)*3.3,0,1);foam*=crest*.65+thin*.55;
 let reflR=8+75*Math.exp(-Math.max(0,ry)*5.8)+54*glow;
 let reflG=17+91*Math.exp(-Math.max(0,ry)*5.8)+23*glow;
 let reflB=30+100*Math.exp(-Math.max(0,ry)*5.8);
 let r=lerp(7+lum*17+thin*22,reflR,f)+bright*161+foam*150;
 let g=lerp(25+lum*40+thin*43,reflG,f)+bright*119+foam*168;
 let b=lerp(36+lum*45+thin*39,reflB,f)+bright*74+foam*173;
 let haze=1-Math.exp(-d*.0018);
 out[0]=lerp(r,112,haze);out[1]=lerp(g,126,haze);out[2]=lerp(b,137,haze);return out;
}
function landColor(x,z,level,h,d,hS,out){
 let moisture=CLAMP(1-(h-level)/4,0,1),slope=Math.abs(hS(x+11,z)-hS(x-11,z))+Math.abs(hS(x,z+11)-hS(x,z-11));
 let grain=vn(x*.46,z*.46)*.27+vn(x*.074,z*.074)*.56+vn(x*.011,z*.011)*.17;
 let detail=.5+.5*SIN(x*.61+z*.24+Math.PI*2*grain)*SIN(z*.77-x*.35);
 let mineral=vn(x*.025+42,z*.025-18);
 let light=CLAMP(.88+(hS(x-6,z+5)-hS(x+6,z-5))*.038,.55,1.35),rock=CLAMP(slope*.019,0,1),t=grain*.7+detail*.26;
 let sediment=.5+.5*SIN(x*.9+z*.24+grain*3.4),pebble=CLAMP((vn(x*1.2,z*1.2)-.62)*3.2,0,1),strata=.5+.5*SIN(h*2.9+mineral*7),amp=(.8+.32*sediment+.22*strata)*(1-.42*pebble);
 let r=(lerp(45+mineral*27,104,rock)+t*57)*light*amp*(1-.46*moisture);
 let g=(lerp(58+mineral*15,89,rock)+t*41)*light*amp*(1-.40*moisture);
 let b=(lerp(63+mineral*9,76,rock)+t*30)*light*amp*(1-.29*moisture);
 let haze=1-Math.exp(-d*.00225);
 out[0]=lerp(r,103,haze);out[1]=lerp(g,120,haze);out[2]=lerp(b,134,haze);return out;
}
export function projectPoint(x,y,z,camera,f,w,h){
 const dx=x-camera.x,dz=z-camera.z,dy=y-camera.eye,xx=-dx*camera.cy+dz*camera.sy,zz=dx*camera.sy+dz*camera.cy;
 return {x:w*.5+f*xx/(zz*camera.cp+dy*camera.sp),y:h*.5-f*(dy*camera.cp-zz*camera.sp)/(zz*camera.cp+dy*camera.sp),d:zz*camera.cp+dy*camera.sp};
}
function path(ctx,pts,fill,stroke=null,width=1){
 if(pts.length<2)return;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
}
function rr(ctx,x,y,w,h,r,fill,stroke,width=1){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r)}if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function ellipse(ctx,x,y,rx,ry,rot,fill,stroke,width=1){ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function grad(ctx,x0,y0,x1,y1,arr){const g=ctx.createLinearGradient(x0,y0,x1,y1);for(let [p,c] of arr)g.addColorStop(p,c);return g}
function cameraCoords(p,c){let dx=p[0]-c.x,dy=p[1]-c.eye,dz=p[2]-c.z,zz=dx*c.sy+dz*c.cy;return [-dx*c.cy+dz*c.sy,dy*c.cp-zz*c.sp,zz*c.cp+dy*c.sp]}
function clipNear(ps,n=.08){let out=[];for(let i=0;i<ps.length;i++){let a=ps[i],b=ps[(i+1)%ps.length];if(a[2]>=n)out.push(a);if((a[2]>=n)!=(b[2]>=n)){let t=(n-a[2])/(b[2]-a[2]);out.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t),n])}}return out}
function box(mesh,x0,y0,z0,x1,y1,z1,top,side){
 const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y0,z1],d=[x0,y0,z1],A=[x0,y1,z0],B=[x1,y1,z0],C=[x1,y1,z1],D=[x0,y1,z1];
 mesh.push({p:[A,B,C,D],c:top},{p:[a,b,B,A],c:side[0]},{p:[b,c,C,B],c:side[1]},{p:[c,d,D,C],c:side[2]},{p:[d,a,A,D],c:side[3]});
}
function dockGeometry(level,hS){
 const ground=Math.max(level,hS(0,0)),y=ground+.43,mesh=[];
 // Octagonal industrial foundation; floating hull, deck, drainage grilles and wet edge.
 const rad=6.8,n=12,top=[],bottom=[];
 for(let i=0;i<n;i++){let a=i*TAU/n+PI/12;top.push([COS(a)*rad,y,SIN(a)*rad]);bottom.push([COS(a)*(rad-.33),y-.72,SIN(a)*(rad-.33)])}
 mesh.push({p:top,c:'#3d525a',layer:-1});
 for(let i=0;i<n;i++){let j=(i+1)%n;mesh.push({p:[top[i],top[j],bottom[j],bottom[i]],c:i%3===0?'#223239':'#192b34',layer:-2});
  let r=rad-.04,r2=rad-.38,a=i*TAU/n+PI/12,b=j*TAU/n+PI/12;mesh.push({p:[[COS(a)*r,y+.017,SIN(a)*r],[COS(b)*r,y+.017,SIN(b)*r],[COS(b)*r2,y+.017,SIN(b)*r2],[COS(a)*r2,y+.017,SIN(a)*r2]],c:i%2===0?'#bb8b46':'#5c4f3b',layer:0})
 }
 // Panel segmentation follows disk edge.
 for(let z=-6;z<=6;z+=.85){let x=Math.sqrt(Math.max(0,6.15**2-z*z))-.13; if(x>0)box(mesh,-x,y+.004,z,x,y+.014,z+.034,'#102932',['#132b32','#17333b','#132a31','#152a30'])}
 for(let x=-6;x<=6;x+=2.1){let z=Math.sqrt(Math.max(0,6.0**2-x*x))-.1;if(z>0)box(mesh,x,y+.007,-z,x+.027,y+.018,z,'#132f38',['#17323a','#17323a','#17323a','#17323a'])}

 // Weathered rectangular steel panels, recessed fasteners, and launch ramp grates.
 for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
   let xx=i+.07,zz=j+.07;if(Math.hypot(xx+.42,zz+.42)>5.97)continue;
   let v=.6*hash(i,j)+.4*hash(i+11,j+17),r=Math.floor(47+v*20),g=Math.floor(70+v*17),b=Math.floor(76+v*16);
   mesh.push({p:[[xx,y+.006,zz],[xx+.91,y+.006,zz],[xx+.91,y+.006,zz+.91],[xx,y+.006,zz+.91]],c:'rgb('+r+','+g+','+b+')',layer:0})
   if((i+j)%2===0)for(let [a,b] of [[xx+.055,zz+.055],[xx+.85,zz+.85]]){
    mesh.push({p:[[a-.037,y+.016,b-.037],[a+.037,y+.016,b-.037],[a+.037,y+.016,b+.037],[a-.037,y+.016,b+.037]],c:'#7c8f8d',layer:1})
   }
 }
 for(let q=0;q<15;q++){
  let z=4.0+q*.09;mesh.push({p:[[-1.32,y+.022,z],[1.32,y+.022,z],[1.32,y+.022,z+.036],[-1.32,y+.022,z+.036]],c:'#a6b0a6',layer:1})
 }
 for(let q=0;q<12;q++){
   let x=-1.7+q*.3,z=5.55;mesh.push({p:[[x,y+.026,z],[x+.16,y+.026,z],[x+.35,y+.026,z+.43],[x+.19,y+.026,z+.43]],c:q%2?'#d1a654':'#182b33',layer:1})
 }
 // Safety rails only behind and sideways, open water access towards the bow.
 const railing=['#776f5c','#aba18a','#6c6b58','#a59a83'];
 for(let x of [-5.35,5.35])for(let z of [-3.4,-1.3,1])box(mesh,x-.07,y,z-.07,x+.07,y+.95,z+.07,'#c9b48e',railing);
 for(let x of [-5.35,5.35]){box(mesh,x-.05,y+.91,-3.4,x+.05,y+1.0,1,'#c9b48e',railing);box(mesh,x-.043,y+.49,-3.4,x+.043,y+.54,1,'#a58f65',railing)}
 // Twin industrial compressor crates aft left and right, inset electric blue indicators.
 for(let x of [-3.8,2.35]){
 box(mesh,x,y,-4.4,x+1.4,y+1.2,-2.9,'#566775',['#2e4049','#43525a','#2e4148','#3b515d']);
 box(mesh,x+.12,y+1.19,-4.27,x+1.28,y+1.26,-3.04,'#7b8888',['#40515b','#40515b','#40515b','#40515b']);
 for(let i=0;i<4;i++)box(mesh,x+.24+i*.23,y+.19,-2.895,x+.37+i*.23,y+.69,-2.874,'#6e898c',['#113040','#1c424d','#1b4552','#1f4754']);
 box(mesh,x+.34,y+.84,-2.897,x+.93,y+.95,-2.873,'#76d1d5',['#39a9ba','#207b93','#56abb3','#176780']);
 }
 // Low central launch bollard behind player.
 box(mesh,-.56,y,-5.3,.56,y+.62,-4.63,'#e1ac5e',['#83704d','#a48e5b','#85754a','#a08c59']);box(mesh,-.4,y+.62,-5.2,.4,y+.82,-4.74,'#4b5f69',['#34454d','#41545f','#334851','#465862'])
 return mesh;
}
function drawDock(ctx,frame,c,f,w,h,sampler){
 let dist=Math.hypot(frame.x,frame.z);if(dist>280)return;
 if(dist>20){let platformY=Math.max(frame.level,sampler(0,0))+.55;for(let k=1;k<12;k++){let u=k/12;if(sampler(frame.x*(1-u),frame.z*(1-u))>lerp(c.eye,platformY,u)+.28)return}}
 let polys=[];
 for(let face of dockGeometry(frame.level,sampler)){
  const ps=clipNear(face.p.map(p=>cameraCoords(p,c)));if(ps.length<3)continue;const d=ps.reduce((v,p)=>v+p[2],0)/ps.length;let p=ps.map(v=>[w*.5+f*v[0]/v[2],h*.5-f*v[1]/v[2]]);
  if(Math.max(...p.map(v=>v[0]))<0||Math.min(...p.map(v=>v[0]))>w||Math.max(...p.map(v=>v[1]))<0||Math.min(...p.map(v=>v[1]))>h)continue;
  polys.push({p,d,c:face.c,layer:face.layer??1})
 }
 // Draw farther polygons first. Dock is only near spawn in the renderer/physics.
 polys.sort((a,b)=>a.layer-b.layer||b.d-a.d);for(let o of polys)path(ctx,o.p,o.c);
}
function drawLandmarks(ctx,frame,c,f,w,h,ht){
 const faces=[];
 for(const site of LANDMARKS){
  const x=site.x+Math.round((frame.x-site.x)/2048)*2048,z=site.z+Math.round((frame.z-site.z)/2048)*2048;
  const y=ht(x,z),d=Math.hypot(x-frame.x,z-frame.z);if(d>520||frame.level>y+.3)continue;
  let occluded=false;
  for(let k=1;k<14;k++){const u=k/14;let xx=lerp(c.x,x,u),zz=lerp(c.z,z,u);if(ht(xx,zz)>lerp(c.eye,y+3,u)+.15){occluded=true;break}}
  if(occluded)continue;
  const m=[],steel=['#3b5259','#69838a','#354950','#506b71'],warm=['#79694b','#bb9c5d','#70674b','#92825b'],cyan=['#294f5c','#64b4c5','#375a69','#4a8797'];
  const b=(ax,ay,az,bx,by,bz,top,side=steel)=>box(m,x+ax,y+ay,z+az,x+bx,y+by,z+bz,top,side);
  if(site.id==='shoal'){b(-1.4,0,-1.4,1.4,.42,1.4,'#738287');b(-.45,.4,-.4,.45,2.4,.4,'#c5b177',warm);b(-.63,2.4,-.58,.63,2.65,.58,'#a9f0fa',cyan)}
  else if(site.id==='wreck'){b(-5,0,-2.2,5,1.1,2.2,'#7c7768',warm);b(-3,1,-1.8,3,2.4,1.8,'#59676b');b(1.5,2.4,-1.1,3.4,4,1.1,'#8d9895');for(let j=-3;j<=1;j++)b(j,1.65,1.8,j+.7,2,1.84,'#71b7c4',cyan)}
  else if(site.id==='station'){b(-3,0,-3,3,1.4,3,'#53666e');b(-1.8,1.4,-1.8,1.8,3.5,1.8,'#819095');b(-.24,3.5,-.24,.24,6.5,.24,'#d8b77d',warm);b(-1,6.4,-.08,1,6.6,.08,'#a6e4ef',cyan)}
  else if(site.id==='arch'){b(-4,0,-1.3,-2.5,5.5,1.3,'#8a9392');b(2.5,0,-1.3,4,5.5,1.3,'#8a9392');b(-4,5,-1.3,4,6.8,1.3,'#a7a193',warm);b(-.5,5.15,-1.35,.5,5.8,-1.30,'#8cd9e4',cyan)}
  else{b(-4,0,-4,4,.45,4,'#687b7b');b(-2,.45,-2,2,2.9,2,'#899793');b(-1.3,1.3,2,1.3,2.1,2.05,'#80cbd8',cyan)}
  for(const face of m){const ps=clipNear(face.p.map(p=>cameraCoords(p,c)));if(ps.length<3)continue;const dd=ps.reduce((v,p)=>v+p[2],0)/ps.length,p=ps.map(v=>[w*.5+f*v[0]/v[2],h*.5-f*v[1]/v[2]]);if(Math.max(...p.map(v=>v[0]))<0||Math.min(...p.map(v=>v[0]))>w||Math.max(...p.map(v=>v[1]))<0||Math.min(...p.map(v=>v[1]))>h)continue;faces.push({p,d:dd,c:face.c})}
 }
 faces.sort((a,b)=>b.d-a.d);for(const o of faces)path(ctx,o.p,o.c);
}

function toolRank(tool){return ['cup','flask','handpump','backpack','turbine','bore','refinery','manifold','extractor','singularity'].indexOf(tool)}
function drawTool(ctx,frame,w,h,onDock,waterLevel){
 const t=frame.time||0,rank=Math.max(0,toolRank(frame.tool)),working=!!frame.working,bob=SIN(t*2.3)*2.4,act=working?(rank<2?0.5+.5*SIN(t*7):.4+.6*Math.abs(SIN(t*8))):0;
 let sc=Math.min(w/(w<h?580:730),h/440),s=CLAMP(sc,.52,1.85); // physical view model independent of render resolution
 ctx.save();ctx.translate(w*(w<h?.79:.84),h*.91+bob+act*12*s);ctx.scale(s,s);ctx.rotate(-.31+(working?-.1:0)+.012*SIN(t*2.2));
 // Sleeve and gloves, angled wrist with segmented dark fabric.
 let suit=grad(ctx,-35,0,57,8,[[0,'#12262e'],[.23,'#36525b'],[.54,'#253e47'],[.86,'#0f2028'],[1,'#07171e']]);
 path(ctx,[[3,18],[47,6],[131,128],[39,180],[-19,67]],suit,'#0a171f',2);
 path(ctx,[[25,27],[49,18],[66,48],[40,61],[19,48]],'#51636a','#142b34',2);
 path(ctx,[[21,33],[50,23],[52,37],[27,48]],'#bb964c');
 let glove=grad(ctx,-60,-20,32,24,[[0,'#253a42'],[.3,'#5a7075'],[.53,'#334b53'],[1,'#142832']]);
 rr(ctx,-44,-49,81,83,17,glove,'#152b33',2);
 for(let i=0;i<3;i++)rr(ctx,-54+13*i,-49+i*5,15,37,5,i%2?'#435c62':'#526b6d','#1b3036',1.6);
 if(rank<2){
 // Metal measuring cup / flask. Rim casts thick self-shadow; visible fill line and working scoop motion.
 let W=rank===0?73:57,H=rank===0?82:113;
 ctx.translate(-38,-78-act*5);ctx.rotate(-act*.31);
 rr(ctx,W*.24,-H*.4,W*.58,H*.59,8,null,'#293e45',10);
 rr(ctx,W*.24,-H*.4,W*.58,H*.59,8,null,'#95a9a9',3);
 let shell=grad(ctx,-W/2,0,W/2,0,[[0,'#0b232c'],[.15,'#485f68'],[.27,'#b3c8c7'],[.39,'#526a74'],[.63,'#80a0a9'],[.88,'#234651'],[1,'#112c37']]);
 path(ctx,[[-W/2,-H*.53],[W/2,-H*.53],[W*.37,H*.49],[-W*.37,H*.49]],shell,'#182b32',2);
 ellipse(ctx,0,H*.49,W*.37,10,0,'#314e56','#6c8586',2);
 ellipse(ctx,0,-H*.53,W*.51,14,0,'#071921','#d2e0db',2.2);
 let ratio=CLAMP((Number(frame.amount)||0)/(Number(frame.capacity)||1),0,1),waterY=-H*.53+11+(1-ratio)*14;
 ellipse(ctx,0,waterY,W*.43,7+(working?1.9*act:0),0,grad(ctx,-W/2,waterY,W/2,waterY,[[0,'#214e59'],[.42,'#79c7c5'],[.8,'#3c919f'],[1,'#173f4a']]),'#88bdbc',.6);
 for(let i=0;i<4;i++){ctx.fillStyle='#17303b';ctx.fillRect(-W*.3,H*.27-i*13,15+(i%2?7:0),2)}
 // Label etched on cup side.
 ctx.fillStyle='#d2e4df';ctx.font='600 10px sans-serif';ctx.fillText(rank===0?'01':'02',-W*.11,H*.33)
 } else {
 const body=grad(ctx,-84,-30,36,-24,[[0,'#142b36'],[.13,'#73868d'],[.32,'#9cacad'],[.44,'#435c65'],[.7,'#293f4b'],[1,'#0d252f']]);
 let len=rank<4?130:rank<6?160:185,wide=rank<4?36:51;
 ctx.translate(-30,-63);ctx.rotate(-.28-act*.065);
 // Actual articulated industrial intake hose fits visible hand and extends out of view.
 path(ctx,[[-wide*.6,23],[wide*.6,23],[wide*.57,-len+25],[-wide*.57,-len+25]],body,'#10252e',2.1);
 for(let i=0;i<4;i++)rr(ctx,-wide*.67,-i*28-6,wide*1.34,11,4,grad(ctx,-wide,0,wide,0,[[0,'#0c2732'],[.34,'#607b84'],[.67,'#344e5d'],[1,'#172e3b']]),'#203b45',1.5);
 rr(ctx,-wide*.79,-len-12,wide*1.58,29,6,'#243f48','#788f91',2);
 ellipse(ctx,0,-len-10,wide*.69,11,0,'#0a252c','#a9c9c5',2.5);
 ellipse(ctx,0,-len-10,wide*.47,6.2,0,working?'#75dce7':'#284e58','#142f38',1);
 rr(ctx,-wide*.29,-len+34,wide*.58,34,4,'#0f2d35','#a1a287',1.2);
 ctx.fillStyle=working?'#75d9d3':'#46777d';ctx.fillRect(-wide*.17,-len+40,wide*.34*(.4+.5*CLAMP((Number(frame.amount)||0)/(Number(frame.capacity)||1),0,1)),5)
 for(let i=0;i<(rank>5?3:1);i++){
  ctx.strokeStyle=i%2?'#60837f':'#ccad61';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-wide*.75+i*3,-52);ctx.lineTo(-wide*.75+i*3,-len+30);ctx.stroke();
 }
 if(rank===2){ctx.fillStyle='#323b3c';rr(ctx,-wide*.57,-45+act*16,wide*1.1,12,4,'#b99b62','#352f23',2)}
 }
 // Working water droplets originate at the intake, not random unrelated spray.
 if(working){ctx.save();for(let i=0;i<17;i++){let a=((i*.173+t*(rank===0?.72:1.6))%1),j=(hash(i,73)-.5),xx=-21+j*(24+42*a)+SIN(a*10+i)*5,yy=-67-a*94;ctx.globalAlpha=(1-a)*.64;ellipse(ctx,xx,yy,1.4+a*1.5,3.2+a*3.1,.13+j*.3,'#a5e0e0',null)}ctx.restore()}
 ctx.restore();
 // Skimmer's nose, visible only while afloat away from station.
 if(!onDock&&frame.level>terrainHeight(frame.x,frame.z)+.55){
   ctx.save();ctx.translate(w*.5,h*.996);let ww=Math.min(w*.42,h*.50);
   path(ctx,[[-ww*.49,0],[-ww*.46,-36*s],[-ww*.28,-57*s],[ww*.28,-57*s],[ww*.46,-36*s],[ww*.49,0]],grad(ctx,0,-55*s,0,0,[[0,'#53777a'],[.6,'#2b4651'],[1,'#142e3a']]),'#0b222e',2);
   path(ctx,[[-ww*.34,-30*s],[-ww*.22,-47*s],[ww*.22,-47*s],[ww*.34,-30*s]],'#162e3b','#7b9496',1.3);ctx.restore()
 }
}

export class OceanScene{
 constructor(canvas){
   if(!canvas||!canvas.getContext)throw new Error('CPU ocean requires a canvas');
   this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});if(!this.ctx)throw new Error('2D renderer unavailable');
   this.sampler=createHeightSampler();this.stars=makeStars();this.res=360;this.lastFrame=0;this.avg=28;this.cacheKey='';this.dead=false;this.skies=0;
   // Native browser OffscreenCanvas where available; ordinary canvas everywhere else.
   this.raster=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1,1):(typeof document!=='undefined'?document.createElement('canvas'):null);
   if(!this.raster)throw new Error('No internal raster canvas');
   this.rctx=this.raster.getContext('2d',{alpha:false});this.resize();
 }
 resize(){
   const c=this.canvas,rect=c.getBoundingClientRect?.(),w=Math.max(1,Math.round(rect?.width||c.clientWidth||c.width||800)),h=Math.max(1,Math.round(rect?.height||c.clientHeight||c.height||450));
   const dpr=CLAMP(typeof devicePixelRatio==='number'?devicePixelRatio:1,1,1.5);
   c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);this.w=c.width;this.h=c.height;
   this.aspect=this.w/this.h;this.res=CLAMP(this.res||392,258,620);this.rebuild();
 }
 rebuild(){
   let maxW=Math.min(this.w,this.res),maxH=Math.min(this.h,Math.round(this.res*.67)),scale=Math.min(maxW/this.w,maxH/this.h),w=Math.max(96,Math.round(this.w*scale)),h=Math.max(120,Math.round(this.h*scale));
   // Maintain the camera aspect ratio exactly.
   if(this.aspect<1){h=Math.round(Math.min(this.h,this.res));w=Math.round(h*this.aspect)}
   this.rw=w;this.rh=h;this.raster.width=w;this.raster.height=h;
   this.image=this.rctx.createImageData(w,h);this.sky=new Uint8ClampedArray(w*h*4);this.skyline=new Uint16Array(w);this.hqKey='';this.staticFrames=0;
   this.f=focalFor(w,h);this.rayX=new Float32Array(w);this.rayY=new Float32Array(h);
   for(let x=0;x<w;x++)this.rayX[x]=(x+.5-w*.5)/this.f;
   for(let y=0;y<h;y++)this.rayY[y]=(h*.5-y-.5)/this.f;
   let a=[],d=.37;
   while(d<1450){a.push(d);d+=.29+d*.048}this.distances=new Float32Array(a);
   this.cacheKey='';
 }
 render(frame){
   if(this.dead)return;
   const start=typeof performance!=='undefined'?performance.now():Date.now(),t=frame.time||0,x=frame.x||0,z=frame.z||0,level=CLAMP(frame.level,-120,0),yaw=frame.yaw||0,pitch=CLAMP(frame.pitch??-.35,-1.36,1.36);
   const c={x,z,eye:Number.isFinite(frame.y)?frame.y:Math.max(level,terrainHeight(x,z))+1.8+(Math.hypot(x,z)<7?.55:0),sy:SIN(yaw),cy:COS(yaw),sp:SIN(pitch),cp:COS(pitch)};
   const w=this.rw,h=this.rh,f=this.f,data=this.image.data,key=[w,h,yaw.toFixed(4),pitch.toFixed(4)].join(',');
   if(key!==this.cacheKey){this.cacheKey=key;this.staticFrames=0;this.skies++;let out=[0,0,0],i=0;
    for(let py=0;py<h;py++){let vv=this.rayY[py],Y=c.sp+vv*c.cp,Z=c.cp-vv*c.sp;
      for(let px=0;px<w;px++){let xx=this.rayX[px],dx=c.sy*Z-c.cy*xx,dz=c.cy*Z+c.sy*xx,ln=Math.sqrt(1+xx*xx+vv*vv);skyRadiance(dx/ln,Y/ln,dz/ln,this.stars,out);this.sky[i++]=out[0];this.sky[i++]=out[1];this.sky[i++]=out[2];this.sky[i++]=255}
    }
   }
   else this.staticFrames++;
   data.set(this.sky);
   const ds=this.distances,ht=this.sampler,out=[0,0,0],view=[0,-1,0];
   // Front to back vertical-span terrain renderer. Every ray sees a single shared water level.
   for(let px=0;px<w;px++){
     let uu=this.rayX[px],rx=c.sy-c.cy*uu,rz=c.cy+c.sy*uu,maxY=h;
     for(let k=0;k<ds.length&&maxY>0;k++){
       const d=ds[k],wx=x+rx*d,wz=z+rz*d,height=ht(wx,wz),depth=Math.max(0,level-height),wave=depth>0?waves(wx,wz,t)*CLAMP(depth/1.6,0,1):0;
       let yy=Math.max(height,level+wave),v=yy-c.eye,den=d*c.cp+v*c.sp;if(den<=.07)continue;
       let sy=Math.floor(h*.5-f*(v*c.cp-d*c.sp)/den);
       if(sy>=maxY)continue;
       let top=Math.max(0,sy),norm=Math.hypot(wx-x,v,wz-z),land=height>=level+wave-.011;
       view[0]=(wx-x)/norm;view[1]=v/norm;view[2]=(wz-z)/norm;
       // Remote surfaces are filtered per span. Foreground spans resample their ray-plane
       // intersection to retain continuous perspective texture instead of voxel color bands.
       // A high-resolution water/land sample at every 2-3 rendered scanlines; interpolate
       // within each vertical span. This bounds the cost while keeping the perspective continuous.
       const stride=d<14?2:d<75?3:5;
       if(d>85){
        if(land)landColor(wx,wz,level,height,d,ht,out);
        else waterColor(wx,wz,t,depth,d,view,waveNormal(wx,wz,t),out);
        for(let py=maxY-1;py>=top;py--){let i=(py*w+px)*4;data[i]=out[0];data[i+1]=out[1];data[i+2]=out[2];data[i+3]=255}
       }else{
        let R=0,G=0,B=0,lastY=maxY-1;
        for(let py=maxY-1;py>=top;){
          let vv=this.rayY[py],Y=c.sp+vv*c.cp,Z=c.cp-vv*c.sp,ln=Math.sqrt(1+uu*uu+vv*vv),rayx=c.sy*Z-c.cy*uu,rayz=c.cy*Z+c.sy*uu;
          let dd=Math.abs(Y)>.00001?(yy-c.eye)/Y:0;
          if(dd<=0||Math.abs(dd*Z-d)>Math.max(4,d*.45))dd=d/Math.max(.04,Z);
          let X=x+rayx*dd,ZZ=z+rayz*dd,dist=CLAMP(dd*Z,.05,140);
          if(land)landColor(X,ZZ,level,height,dist,ht,out);
          else{view[0]=rayx/ln;view[1]=Y/ln;view[2]=rayz/ln;waterColor(X,ZZ,t,depth,dist,view,waveNormal(X,ZZ,t),out)}
          if(py===maxY-1){R=out[0];G=out[1];B=out[2]}
          for(let iY=lastY;iY>=py;iY--){
            let frac=lastY===py?1:(lastY-iY)/(lastY-py),i=(iY*w+px)*4;
            data[i]=lerp(R,out[0],frac);data[i+1]=lerp(G,out[1],frac);data[i+2]=lerp(B,out[2],frac);data[i+3]=255;
          }
          if(py===top)break;
          R=out[0];G=out[1];B=out[2];lastY=py;py=Math.max(top,py-stride);
        }
       }
       maxY=top;
     }
     this.skyline[px]=maxY;
   }
   this.rctx.putImageData(this.image,0,0);
   const ctx=this.ctx;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(this.raster,0,0,this.w,this.h);
   // While camera aim is stationary, refine just the celestial sky to near display
   // resolution. Keep this expensive pass cached; the ocean remains fully animated.
   if(this.staticFrames===5&&this.hqKey!==key){
    const hs=Math.min(1,800/this.w,640/this.h),sw=Math.round(this.w*hs),sh=Math.round(this.h*hs);
    const skyCanvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(sw,sh):document.createElement('canvas');skyCanvas.width=sw;skyCanvas.height=sh;
    const skyCtx=skyCanvas.getContext('2d',{alpha:false}),im=skyCtx.createImageData(sw,sh),dat=im.data,sf=focalFor(sw,sh),srgb=[0,0,0];let jj=0;
    for(let py=0;py<sh;py++){let vv=(sh*.5-py-.5)/sf,Y=c.sp+vv*c.cp,Z=c.cp-vv*c.sp;
      for(let px=0;px<sw;px++){let xx=(px+.5-sw*.5)/sf,dx=c.sy*Z-c.cy*xx,dz=c.cy*Z+c.sy*xx,ln=Math.sqrt(1+xx*xx+vv*vv);skyRadiance(dx/ln,Y/ln,dz/ln,this.stars,srgb);dat[jj++]=srgb[0];dat[jj++]=srgb[1];dat[jj++]=srgb[2];dat[jj++]=255}
    }
    skyCtx.putImageData(im,0,0);this.hqSky=skyCanvas;this.hqKey=key;
   }
   if(this.hqKey===key&&this.hqSky){
    ctx.save();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(this.w,0);ctx.lineTo(this.w,this.skyline[w-1]*this.h/h);
    for(let i=w-1;i>=0;i--)ctx.lineTo(i*this.w/w,this.skyline[i]*this.h/h);
    ctx.closePath();ctx.clip();ctx.drawImage(this.hqSky,0,0,this.w,this.h);ctx.restore();
   }
   // Floating industrial deck, drawn in real world perspective, and physical tool animations.
   drawLandmarks(ctx,frame,c,focalFor(this.w,this.h),this.w,this.h,ht);
   drawDock(ctx,frame,c,focalFor(this.w,this.h),this.w,this.h,ht);
   if(!frame.finished)drawTool(ctx,frame,this.w,this.h,Math.hypot(x,z)<7,level);
   // Gentle vignette creates an optical edge without darkening the center or HUD.
   if(!this.vignette||this.vignetteW!==this.w||this.vignetteH!==this.h){this.vignette=ctx.createRadialGradient(this.w*.5,this.h*.49,this.h*.25,this.w*.5,this.h*.49,Math.hypot(this.w,this.h)*.56);this.vignette.addColorStop(0,'rgba(0,10,18,0)');this.vignette.addColorStop(.73,'rgba(0,10,18,.04)');this.vignette.addColorStop(1,'rgba(0,12,21,.35)');this.vignetteW=this.w;this.vignetteH=this.h}
   ctx.fillStyle=this.vignette;ctx.fillRect(0,0,this.w,this.h);
   if(frame.finished){ctx.fillStyle='rgba(182,220,213,.04)';ctx.fillRect(0,0,this.w,this.h)}
   const ms=(typeof performance!=='undefined'?performance.now():Date.now())-start;
   if(this.staticFrames!==5)this.avg=this.avg*.96+ms*.04;this.lastFrame++;
   if(this.lastFrame%30===0){let next=this.avg>42?Math.round(this.res*.85):this.avg<24?Math.round(this.res*1.10):this.res;next=CLAMP(next,258,620);if(Math.abs(next-this.res)>18){this.res=next;this.rebuild()}}
 }
 dispose(){this.dead=true;this.sky=this.image=this.raster=this.hqSky=null}
}
