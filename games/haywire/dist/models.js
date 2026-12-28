'use strict';
// HAYWIRE — original solid low-poly farm helpers and first-person equipment.
// Every surface is a triangle/convex polygon in 3-D, not a billboard or an image.
const FarmModels=(()=>{
 const TAU=Math.PI*2, PI=Math.PI, add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>{let d=Math.hypot(...a)||1;return mul(a,1/d)}, clamp=(a,l,h)=>Math.max(l,Math.min(h,a)), lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
 const avg=a=>mul(a.reduce((s,p)=>add(s,p),[0,0,0]),1/a.length);
 const I=[1,0,0],J=[0,1,0],K=[0,0,1];
 const worldSun=norm([-.51,.79,-.41]), modelSun=norm([-.59,.78,-.36]);
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const fract=x=>x-Math.floor(x);
 function curve(t,keys){if(t<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){let a=keys[i-1],b=keys[i],u=ease((t-a[0])/(b[0]-a[0]));return Array.isArray(a[1])?lerp(a[1],b[1],u):a[1]+(b[1]-a[1])*u}return keys.at(-1)[1]}
 function rotate(q,rx=0,ry=0,rz=0){let [x,y,z]=q,c=Math.cos(rx),s=Math.sin(rx);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(ry);s=Math.sin(ry);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(rz);s=Math.sin(rz);[x,y]=[x*c-y*s,x*s+y*c];return[x,y,z]}
 const around=(pivot,rx=0,ry=0,rz=0,delta=[0,0,0])=>q=>add(add(pivot,rotate(sub(q,pivot),rx,ry,rz)),delta);
 // Painter scopes let motion parts retain consistent geometry and explicit tags.
 const scope=(P,F)=>Object.assign(F,{detail:P.detail});
 const tag=(P,name)=>scope(P,(v,c,C,l,b,part,normal)=>P(v,c,C,l,b,part?name+'.'+part:name,normal));
 const mapped=(P,F)=>scope(P,(v,c,C,l,b,part,normal)=>P(v.map(F),c,C?F(C):null,l,b,part,normal?sub(F(normal),F([0,0,0])):null));
 function material(c,part,group){
   const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),p=part.toLowerCase();
   if(/light|signal|sweepline|needle|pivot|beacon|status|powerring|horn|jaw|eye|ear|hoof|bundle|payload|heldhay|tail/.test(p))return -1;
   if(p.startsWith('goat.'))return r>160&&r>=g&&g>=b&&r-b<100?11:-1;
   if(/hand|finger|arm\.cuff|arm\.forearm|worker\.leg.*boot/.test(p))return 12;
   if(/worker\.head|worker\.arm|worker\.torso|worker\.leg|robot\.track.*tire|wood|tread/.test(p))return -1;
   if(['#a87a46','#d0a373','#8f6840','#b48662','#b3835d','#674e37'].includes(c.toLowerCase()))return -1;
   if(['#86968a','#b5beb0','#475b52','#d4dcd0','#9eb0a2','#97a99d'].includes(c.toLowerCase()))return 13;
   if(r>g*1.08&&g>b*1.13&&r>120&&g>87&&g<215)return 14;
   if(g>r*1.07&&g>=b*.92&&g>65)return 15;
   if(Math.max(r,g,b)-Math.min(r,g,b)<43&&r>105)return 13;
   return -1;
 }

 function frame(origin,axis=K,up=J){let z=norm(axis),x=norm(cross(up,z));if(Math.hypot(...x)<.5)x=norm(cross(I,z));let y=norm(cross(z,x));return q=>add(origin,add(mul(x,q[0]),add(mul(y,q[1]),mul(z,q[2]))))}
 function pose(x,y,z,yaw){let c=Math.cos(yaw),s=Math.sin(yaw);return p=>[x+c*p[0]+s*p[2],y+p[1],z-s*p[0]+c*p[2]]}
 // Closed meshes use inward winding for FarmView.face(cull=true), but illumination
 // uses the outward normal. Open surfaces (ears, straps, blades) are double sided.
 function painter(emit,t,sun,group,detail=false){
   return Object.assign((pts,color,center=null,k=1,closed=true,part='body',normal=null)=>{
     let a=pts.map(t),N=null;for(let i=1;i<a.length-1;i++){let n=cross(sub(a[i],a[0]),sub(a[i+1],a[0]));if(Math.hypot(...n)>1e-7){N=norm(n);break}}if(!N)return;
     let inn=false;if(center){let C=t(center),d=dot(N,sub(avg(a),C));if(d<0){N=mul(N,-1);inn=true}}
     else if(dot(N,sun)<0)N=mul(N,-1);
     if(normal&&detail){let sn=norm(sub(t(normal),t([0,0,0])));if(dot(sn,N)<0)sn=mul(sn,-1);N=norm(add(mul(N,.28),mul(sn,.72)))}
     let light=clamp(((detail?.58:.67)+(detail?.49:.42)*Math.max(0,dot(N,sun))+.08*Math.max(0,N[1]))*k,.45,1.23);
     const mat=detail?material(color,part,group):-1,meta={part};
     if(mat>=0){let n=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))),abs=n.map(Math.abs),dom=abs.indexOf(Math.max(...abs)),axes=dom===0?[2,1]:dom===1?[0,2]:[0,1],tile=mat===11?.18:mat===12?.22:mat===13?.37:mat===14?.28:.34;meta.uv=pts.map(p=>axes.map(i=>p[i]/tile));}
     if(center&&!inn){a.reverse();if(meta.uv)meta.uv.reverse()}
     emit(a,color,mat,light,group,!!(center&&closed),meta);
   },{detail})
 }
 function ellipsoid(P,c,r,color,sides=8,rings=4,rot=null){
   if(P.detail){sides=Math.max(sides,r.some(x=>x>.12)?20:r.some(x=>x>.055)?16:12);rings=Math.max(rings,sides>=20?10:sides>=16?7:5)}
   let T=q=>rot?rot(add(c,q)):add(c,q),C=T([0,0,0]),rows=[];
   for(let i=1;i<rings;i++){let lat=-PI/2+i*PI/rings,l=Math.cos(lat),row=[];for(let k=0;k<sides;k++){let a=k*TAU/sides;row.push(T([Math.cos(a)*r[0]*l,Math.sin(lat)*r[1],Math.sin(a)*r[2]*l]))}rows.push(row)}
   const low=T([0,-r[1],0]),high=T([0,r[1],0]);
   let col=(k,i)=>typeof color==='function'?color(k,i,sides,rings):color;
   let E=(pts,color)=>{let x=avg(pts),delta=sub(x,C),normal=norm(delta.map((q,i)=>q/(r[i]*r[i])));P(pts,color,C,1,true,undefined,normal)};
   for(let k=0;k<sides;k++){let n=(k+1)%sides;E([low,rows[0][n],rows[0][k]],col(k,0));for(let i=0;i<rows.length-1;i++)E([rows[i][k],rows[i][n],rows[i+1][n],rows[i+1][k]],col(k,i+1));E([rows[rows.length-1][k],rows[rows.length-1][n],high],col(k,rings-1))}
 }
 function box(P,c,s,color,rot=null){
   let V=(x,y,z)=>rot?rot([c[0]+x*s[0]/2,c[1]+y*s[1]/2,c[2]+z*s[2]/2]):[c[0]+x*s[0]/2,c[1]+y*s[1]/2,c[2]+z*s[2]/2],C=rot?rot(c):c;
   let a=V(-1,-1,-1),b=V(1,-1,-1),d=V(1,1,-1),e=V(-1,1,-1),f=V(-1,-1,1),g=V(1,-1,1),h=V(1,1,1),i=V(-1,1,1);
   const col=k=>Array.isArray(color)?color[k%color.length]:color;
   [[a,b,d,e],[f,i,h,g],[a,e,i,f],[b,g,h,d],[e,d,h,i],[a,f,g,b]].forEach((v,k)=>P(v,col(k),C))
 }
 // Tube or taper between two 3D points, with optional caps. Independent of axis.
 function taper(P,a,b,rA,rB,color,n=8,caps=true,ratio=1,band=1){
   if(P.detail)n=Math.max(n,rA>.12?20:rA>.04?14:rA>.012?10:6);
   let z=norm(sub(b,a)),x=norm(cross(Math.abs(z[1])>.91?I:J,z)),y=norm(cross(z,x));
   let ring=(c,r)=>Array.from({length:n},(_,k)=>{let t=TAU*k/n;return add(c,add(mul(x,r*Math.cos(t)),mul(y,r*ratio*Math.sin(t))))}),A=ring(a,rA),B=ring(b,rB),C=avg([a,b]);
   for(let k=0;k<n;k++){let j=(k+1)%n,col=typeof color==='function'?color(k,n):color;P([A[k],A[j],B[j],B[k]],col,C,band)}
   if(caps){P(A,typeof color==='function'?color(0,n):color,C,band);P(B,typeof color==='function'?color(n-1,n):color,C,band)}
 }
 function tube(P,points,radii,color,n=6,cap=true){
   for(let i=0;i<points.length-1;i++)taper(P,points[i],points[i+1],radii[i],radii[i+1],typeof color==='function'?color(i):color,n,cap&&i===0||cap&&i===points.length-2)
 }
 function cylinder(P,a,b,r,col,n=8,caps=true){taper(P,a,b,r,r,col,n,caps)}
 // Ring around z-axis, every face a real annular quad. Center shifted radially
 // for correct back-face normals on the band and inner bore.
 function annulus(P,c,r,ri,t,col,n=12,axis=K){
   if(P.detail)n=Math.max(n,r>.10?24:16);
   let F=frame(c,axis),rings=[[-t/2,r],[-t/2,ri],[t/2,r],[t/2,ri]].map(([z,rad])=>Array.from({length:n},(_,k)=>F([rad*Math.cos(k*TAU/n),rad*Math.sin(k*TAU/n),z])));
   for(let k=0;k<n;k++){let j=(k+1)%n,o=rings[0],i=rings[1],b=rings[2],u=rings[3],C=F([Math.cos((k+.5)*TAU/n)*(r+ri)/2,Math.sin((k+.5)*TAU/n)*(r+ri)/2,0]);P([o[k],o[j],b[j],b[k]],col,C);P([o[k],i[k],i[j],o[j]],col,C);P([b[k],b[j],u[j],u[k]],col,C);P([i[k],u[k],u[j],i[j]],col,C)}
 }
 // Chamfered octagonal-planned body prism, for the rounded machine housings.
 function bevelBox(P,c,s,color,ch=.12){
   let [w,h,d]=s.map(v=>v/2),q=Math.min(w,d)*ch,pts=[[-w+q,-d],[w-q,-d],[w,-d+q],[w,d-q],[w-q,d],[-w+q,d],[-w,d-q],[-w,-d+q]];
   let B=pts.map(p=>[c[0]+p[0],c[1]-h,c[2]+p[1]]),Y=pts.map(p=>[c[0]+p[0],c[1]+h*.70,c[2]+p[1]]),T=pts.map(p=>[c[0]+p[0]*.84,c[1]+h,c[2]+p[1]*.86]);let get=(k)=>Array.isArray(color)?color[k%color.length]:color;
   for(let i=0;i<8;i++){let j=(i+1)%8;P([B[i],B[j],Y[j],Y[i]],get(0),c);P([Y[i],Y[j],T[j],T[i]],get(1),c)}P(T,get(2),c);P(B,get(0),c)
 }
 function goat(P,t,lod,opts={}){
   const n=lod===2?20:lod===1?8:6,r=lod===2?10:lod===1?4:3,legN=lod===2?14:lod===1?5:4;
   const coat=lod===2?'#decaa8':'#e8dec1',belly=lod===2?'#c5af89':'#d9c8a8',neck=lod===2?'#dfcfae':'#eadfc3',muzzle=lod===2?'#bca68b':'#c7b59a',sock='#a08f71',hoof='#51483d',horn='#8d7a5c',brow='#c5b49a',ear='#b4866d';
   let work=opts.working!==false,phase=fract(t*.275),grazing=work?curve(phase,[[0,0],[.19,0],[.38,1],[.74,1],[.92,0],[1,0]]):0;
   let strideRate=typeof opts.speed==='number'?clamp(opts.speed,0,1):1,walk=(opts.moving!==false?strideRate:0)*(1-grazing*.93);
   let gait=t*4.8,sway=Math.sin(gait)*.025*walk+.009*Math.sin(t*1.7),chew=(.5+.5*Math.sin(t*11))*grazing;
   const BP=tag(P,'goat.body'),bodyColor=(k,i,s,r)=>{let a=k/s*TAU;
     if(lod!==2)return (i<r*.36&&Math.cos(a)>.50)?belly:(i===Math.floor(r*.52)&&Math.sin(a)<-.80)?'#c5ac8a':(i>=r*.69&&Math.sin(a)>.45)?'#e0d2ad':coat;
     // Broad saddle patches, organic rather than individual random polygons.
     let y=i/r,p1=Math.max(0,Math.cos(a+.38))*(1-Math.abs(y-.68)*1.8),p2=Math.max(0,Math.cos(a+2.65))*(1-Math.abs(y-.57)*2.4),bellyMask=clamp((.46-y)*3.3,0,1),patch=ease(clamp((Math.max(p1,p2)-.43)*3.4,0,1));let warm=[219,200,172],dark=[158,112,72],under=[188,169,134];
     let color=warm.map((v,j)=>Math.round(v*(1-patch)+dark[j]*patch));color=color.map((v,j)=>Math.round(v*(1-bellyMask*.55)+under[j]*bellyMask*.55));return '#'+color.map(v=>v.toString(16).padStart(2,'0')).join('')};
   ellipsoid(BP,[0,.82+sway,-.05],lod===2?[.365,.37,.73]:[.36,.34,.73],bodyColor,n,r);
   if(lod>0)ellipsoid(BP,[0,.87+sway,.33],[.30,.34,.37],coat,n,r-1);
   ellipsoid(BP,[0,.81+sway,-.59],[.31,.30,.28],lod>0?'#d1b997':coat,Math.max(6,n-2),lod===2?8:3);
   // Four independently jointed diagonal legs. Gait decays before the goat bends to eat.
   for(let fore of [-1,1])for(let side of [-1,1]){
     let z=fore===1?.36:-.49,ph=gait+(fore===side?0:PI),step=Math.sin(ph)*.17*walk,lift=Math.max(0,Math.cos(ph))*.095*walk,L=tag(P,'goat.leg.'+(fore>0?'front':'rear')+(side>0?'R':'L'));
     let hip=[side*.225,.77+sway,z],knee=[side*.244,.43+(fore<0?.05:0)+lift*.28,z+(fore<0?-.10:.075)-step*.38],ankle=[side*.235,.12+lift,z+step+(fore<0?.025:.0)];
     taper(tag(L,'thigh'),hip,knee,fore>0?.104:.13,.065,coat,legN,true,.95);
     taper(tag(L,'shin'),knee,ankle,.066,.037,sock,legN,true,.90);
     if(lod===2){ellipsoid(tag(L,'fetlock'),ankle,[.052,.071,.063],sock,12,6);for(let toe of [-1,1]){let h=[ankle[0]+toe*.028,.055+lift,ankle[2]+.041];ellipsoid(tag(L,'hoof'),h,[.031,.051,.083],'#413b30',12,6);taper(tag(L,'hoofRim'),[h[0],h[1]-.040,h[2]],[h[0],h[1]-.030,h[2]],.031,.033,'#76654f',10,true,1.8)}}else if(lod>0){for(let toe of [-1,1])bevelBox(tag(L,'hoof'),[ankle[0]+toe*.028,.052+lift,ankle[2]+.035],[.053,.100,.15],hoof,.35)}
     else box(tag(L,'hoof'),[ankle[0],.052+lift,ankle[2]+.035],[.112,.105,.14],hoof);
   }
   let tail=[0,.93+sway,-.71],tailTip=[Math.sin(t*5.7)*(.045+.05*grazing),1.10+sway,-.92];taper(tag(P,'goat.tail'),tail,tailTip,.071,.023,'#d2c19c',Math.max(5,legN),true);
   // Shoulder pivot rotates the whole neck and skull down toward the hay.
   // Horns, eyes, ears and collar follow that parent; lower jaw has its own pivot.
   let pivot=[0,.89+sway,.34],headRig=around(pivot,.91*grazing+.035*Math.sin(t*2),.08*Math.sin(t*2.3)*(1-grazing),.025*Math.sin(t*3.1)),N=mapped(tag(P,'goat.neck'),headRig),G=mapped(tag(P,'goat.head'),headRig),headY=1.20+sway;
   taper(N,[0,.88+sway,.36],[0,1.19+sway,.66],.265,.162,neck,n,true,.94);
   ellipsoid(G,[0,1.16+sway,.70],[.205,.248,.25],coat,n,lod===2?10:4);
   taper(G,[0,headY,.66],[0,headY-.096,.96],.167,.108,(k,N)=>k<N*.42?brow:coat,n,true,.82);
   ellipsoid(G,[0,headY-.082,.993],[.118,.083,.139],muzzle,Math.max(n-2,6),3);
   ellipsoid(G,[0,headY-.13,1.104],[.095,.044,.047],'#5c5545',lod>0?8:5,3);
   let jawRig=around([0,headY-.107,.82],.19*chew,.035*Math.sin(t*11)*grazing,0),jaw=mapped(mapped(tag(P,'goat.jaw'),headRig),jawRig);
   ellipsoid(jaw,[0,headY-.145,.984],[.093,.041,.116],'#bda888',Math.max(6,n-2),3);
   let B=[[-.064,headY-.155,.94],[.064,headY-.155,.94],[.045,headY-.190,.878],[-.045,headY-.190,.878]],beardTip=[.012,headY-.351,.886],C=[0,headY-.22,.917];for(let i=0;i<4;i++)jaw([B[i],B[(i+1)%4],beardTip],i%2?'#c9b59b':'#bca78e',C,.98);
   for(let s of [-1,1]){
     const a=[s*.135,headY+.07,.715],eRig=around(a,.07*Math.sin(t*5.2+s),s*.19*Math.sin(t*3.6+s),s*.115*Math.sin(t*4.2)),E=mapped(mapped(tag(P,'goat.ear.'+(s>0?'R':'L')),headRig),eRig);
     const b=[s*.34,headY+.055,.69],c=[s*.29,headY-.015,.61],d=[s*.14,headY-.06,.68],e=[s*.235,headY+.005,.685];
     E([a,b,e,d],coat,null,.99,false);E([b,c,d,e],brow,null,.93,false);
     if(lod===2){ellipsoid(E,[s*.218,headY+.008,.688],[.114,.042,.070],brow,14,6);ellipsoid(E,[s*.240,headY+.019,.721],[.071,.028,.036],ear,12,5)}
     if(lod>0)E([[s*.17,headY+.045,.74],[s*.31,headY+.045,.703],[s*.23,headY-.027,.703]],ear,null,1,false);
     let pts=[[s*.11,headY+.175,.70],[s*.145,headY+.30,.665],[s*.15,headY+.40,.57],[s*.125,headY+.437,.46],[s*.096,headY+.429,.375]];
     if(lod===0)pts=[pts[0],pts[2],pts[4]];let rad=lod===0?[.046,.028,.005]:[.052,.043,.032,.018,.003],R=tag(G,'horn.'+(s>0?'R':'L'));
     tube(R,pts,rad,i=>i%2?'#998669':horn,lod===2?7:5,true);
     if(lod===2)for(let i=0;i<3;i++){let A=lerp(pts[i],pts[i+1],.30),B=lerp(pts[i],pts[i+1],.38),r2=(rad[i]+rad[i+1])*.51;taper(R,A,B,r2*1.13,r2*1.11,'#715d45',7,false)}
     if(lod===2){ellipsoid(G,[s*.163,headY+.025,.79],[.042,.049,.056],'#b69c77',16,6);ellipsoid(tag(G,'eye'),[s*.198,headY+.024,.804],[.022,.024,.036],'#56472b',12,6);ellipsoid(tag(G,'eye'),[s*.216,headY+.023,.805],[.008,.018,.030],'#d7a74d',12,6);ellipsoid(tag(G,'eye'),[s*.221,headY+.025,.808],[.005,.007,.023],'#20251d',10,4);ellipsoid(tag(G,'eye'),[s*.222,headY+.032,.817],[.004,.005,.008],'#fff1cf',6,4);ellipsoid(tag(G,'nose'),[s*.059,headY-.114,1.145],[.031,.019,.018],'#39352d',10,5)}else if(lod>0){ellipsoid(G,[s*.158,headY+.016,.79],[.025,.035,.044],'#8f744a',6,3);ellipsoid(G,[s*.177,headY+.017,.796],[.012,.019,.028],'#c9a35c',6,3);box(G,[s*.186,headY+.018,.80],[.008,.009,.031],'#252d24');if(lod===2)ellipsoid(G,[s*.064,headY-.115,1.144],[.026,.013,.016],'#2d3028',5,2)}
   }
   if(lod>0){let a=[0,1.087+sway,.561],b=[0,1.142+sway,.604];taper(N,a,b,.218,.208,'#795d3e',n,false,.93);box(N,[.190,1.10+sway,.59],[.055,.075,.09],'#b89b59');if(lod===2){let a2=[0,.82+sway,-.08],b2=[0,.82+sway,-.005];taper(BP,a2,b2,.367,.368,'#937250',10,false,.96);box(BP,[.367,.82+sway,-.045],[.025,.095,.09],'#c09b58')}}
 }
 function wheel(P,x,y,z,r,width,lod,spin=0){
   let n=lod===2?12:lod===1?9:6,side=Math.sign(x),a=[x-width/2,y,z],b=[x+width/2,y,z];
   cylinder(tag(P,'tire'),a,b,r,'#42473e',n,true);let end=[x+side*width*.51,y,z],end2=[end[0]+side*.023,y,z];
   cylinder(tag(P,'rim'),end,end2,r*.76,'#8c8d75',n,true);
   let cap=[end2[0]+side*.019,y,z];cylinder(tag(P,'hub'),end2,cap,r*.34,'#d2ae67',n,true);
   // Raised asymmetrical spokes visibly rotate around the axle, unlike a solid painted circle.
   for(let j=0;j<(lod?4:3);j++){let a=spin+j*TAU/(lod?4:3),x2=end2[0]+side*.012,p=[x2,y+Math.sin(a)*r*.28,z+Math.cos(a)*r*.28],q=[x2,y+Math.sin(a)*r*.66,z+Math.cos(a)*r*.66];cylinder(tag(P,'spokes'),p,q,r*.07,'#544f3c',lod===2?6:4,false);if(lod>0)cylinder(tag(P,'bolt'),q,[q[0]+side*.012,q[1],q[2]],r*.085,'#bfad87',5,true)}
 }
 function tread(P,side,y,lod,t,speed=1){
   const x=side*.57,wide=.22,R=.235,co=.43,N=lod===2?7:lod===1?5:4,P2=tag(P,'robot.track.'+(side>0?'R':'L'));
   let prof=[];for(let i=0;i<=N;i++){let a=-PI/2+i*PI/N;prof.push([y+.26+Math.sin(a)*R,co+Math.cos(a)*R])}
   for(let i=0;i<=N;i++){let a=PI/2+i*PI/N;prof.push([y+.26+Math.sin(a)*R,-co+Math.cos(a)*R])}
   let A=prof.map(k=>[x-wide/2,k[0],k[1]]),B=prof.map(k=>[x+wide/2,k[0],k[1]]),C=[x,y+.26,0],dist=[0];
   for(let k=0;k<prof.length;k++){let j=(k+1)%prof.length;P2([A[k],A[j],B[j],B[k]],k%2?'#394038':'#454a40',C);dist.push(dist[k]+Math.hypot(prof[j][0]-prof[k][0],prof[j][1]-prof[k][1]))}
   P2(A,'#303a34',C);P2(B,'#303a34',C);
   let spin=t*4.7*speed;for(let z of (lod===0?[-.43,.43]:[-.43,0,.43]))wheel(tag(P2,'wheel.'+(z+.43).toFixed(2)),x,y+.26,z,R*.81,wide+.026,lod,spin);
   // Actual physical tread bars travel along the complete rounded track loop.
   if(lod>0){let count=lod===2?26:19,total=dist.at(-1);for(let k=0;k<count;k++){let d=fract(k/count+t*.29*speed)*total,i=0;while(i<prof.length-1&&d>dist[i+1])i++;let j=(i+1)%prof.length,alpha=(d-dist[i])/Math.max(.001,dist[i+1]-dist[i]),p=[x,prof[i][0]+(prof[j][0]-prof[i][0])*alpha,prof[i][1]+(prof[j][1]-prof[i][1])*alpha],tangent=norm([0,prof[j][0]-prof[i][0],prof[j][1]-prof[i][1]]),out=norm(cross(I,tangent));if(dot(out,sub(p,C))<0)out=mul(out,-1);p=add(p,mul(out,.008));let length=total/count*.23,depth=mul(tangent,length),half=mul(I,wide*.57);tag(P2,'movingTread')([sub(sub(p,half),depth),add(sub(p,depth),half),add(add(p,half),depth),add(sub(p,half),depth)],'#6e7768',null,.86,false)}}
 }
 function robot(P,t,lod,opts={}){
   const teal='#5a918a',tealDark='#35706c',tealLite='#7fb3a6',metal='#a1b1a0',dark='#374842',brass='#cfaa5f';
   let phase=fract(t*.215),work=opts.working!==false,move=opts.moving!==false?(typeof opts.speed==='number'?clamp(opts.speed,0,1):1):0;
   let travel=work?move*(Math.floor(t*.215)*1.15+curve(phase,[[0,0],[.20,.64],[.81,.64],[1,1.15]])):t*move;
   for(let side of [-1,1])tread(P,side,0,lod,travel,1);
   let body=tag(P,'robot.chassis');
   bevelBox(body,[0,.47,-.06],[.96,.38,1.13],[tealDark,teal,tealLite],.32);bevelBox(body,[0,.75,-.34],[.86,.37,.66],[teal,tealLite,'#a0c1b0'],.30);
   box(body,[0,.82,-.66],[.48,.225,.025],'#304c45');if(lod>0)for(let k=0;k<5;k++)box(body,[-.17+k*.085,.83,-.682],[.035,.155,.015],'#6b8b77');
   bevelBox(body,[0,.87,.06],[.58,.27,.42],['#47857e','#70a99a','#94b8a6'],.24);box(body,[0,.89,.282],[.35,.125,.025],'#27433c');box(tag(P,'robot.status'),[0,.905,.297],[.25,.035,.015],work?'#c4efba':'#7ca7a0');
   let floor=[[-.39,.54,-.48],[.39,.54,-.48],[.33,.54,.25],[-.33,.54,.25]],lip=[[-.50,.90,-.61],[.50,.90,-.61],[.44,.90,.39],[-.44,.90,.39]];
   for(let k of [0,1,3]){let j=(k+1)%4;body([floor[k],floor[j],lip[j],lip[k]],k===0?tealDark:teal,null,.95,false);cylinder(body,lip[k],lip[j],.025,tealLite,5,false)}
   body(floor,'#76674b',null,.87,false);
   let payload=work?curve(phase,[[0,.7],[.60,.7],[.76,1],[.92,1],[1,.7]]):.7;
   if(lod>0){let hay=tag(P,'robot.payload');ellipsoid(hay,[0,.86,-.24],[.37,.13*payload,.31],'#d3b367',lod===2?8:6,3);for(let k=0;k<(lod===2?9:4);k++){let a=k*2.4,x=.31*Math.cos(a),z=-.25+.23*Math.sin(a);hay([[x,.86+.10*payload,z],[x+.018,.88+.10*payload,z+.01],[x+.11*Math.sin(a),.94+.10*payload,z+.13*Math.cos(a)]],k%2?'#f3d98d':'#b28d4c',null,1.06,false)}}
   // 4.6-second loader cycle: lower, scoop with tilt, raise, tip backward above hopper, return.
   let a1=work?curve(phase,[[0,.95],[.18,.36],[.35,.42],[.62,1.42],[.80,1.68],[1,.95]]):.95;
   let a2=work?curve(phase,[[0,-1.02],[.18,-.68],[.35,-.52],[.62,.12],[.80,2.58],[1,-1.02]]):-1.02;
   let bucketTilt=work?curve(phase,[[0,-.03],[.18,.04],[.35,-.28],[.62,-.43],[.80,.67],[1,-.03]]):-.03;
   let base0=[0,.75,-.21],elbow0=add(base0,[0,Math.sin(a1)*.74,Math.cos(a1)*.74]),tip0=add(elbow0,[0,Math.sin(a2)*.72,Math.cos(a2)*.72]);tip0[1]=Math.max(.32,tip0[1]);
   for(let side of [-1,1]){
     let A=tag(P,'robot.boom.'+(side>0?'R':'L')),base=[side*.35,base0[1],base0[2]],elbow=[side*.40,elbow0[1],elbow0[2]],tip=[side*.44,tip0[1],tip0[2]];
     taper(tag(A,'upper'),base,elbow,.095,.088,teal,6,true,.87);taper(tag(A,'forearm'),elbow,tip,.083,.070,tealLite,6,true,.85);
     let ramBase=[side*.31,.65,-.37],ramEnd=lerp(base,elbow,.73),ramMid=lerp(ramBase,ramEnd,.55);
     taper(tag(A,'hydraulicCylinder'),ramBase,ramMid,.054,.047,dark,6,true);taper(tag(A,'hydraulicRod'),ramMid,ramEnd,.032,.032,metal,6,true);
     for(let [p,r] of [[base,.11],[elbow,.132],[tip,.09]]){let start=[p[0]-side*.06,p[1],p[2]],end=[p[0]+side*.065,p[1],p[2]];cylinder(A,start,end,r,'#486d5d',lod>0?9:6);cylinder(A,end,[end[0]+side*.032,end[1],end[2]],r*.44,brass,6)}
   }
   const bucketRig=q=>add(tip0,rotate(q,bucketTilt,0,0)),Kp=mapped(tag(P,'robot.bucket'),bucketRig);
   let A=[[-.45,-.11,-.08],[.45,-.11,-.08],[.54,-.20,.42],[-.54,-.20,.42]],B=[[-.45,.24,-.08],[.45,.24,-.08],[.54,-.17,.43],[-.54,-.17,.43]];
   Kp(A,'#5d8274',null,.95,false);Kp([A[0],A[1],B[1],B[0]],tealDark,null,.99,false);Kp([A[0],A[3],B[0]],teal,null,1,false);Kp([A[1],B[1],A[2]],tealLite,null,1,false);cylinder(Kp,A[2],A[3],.035,metal,6,false);
   for(let x of [-.39,-.195,0,.195,.39])Kp([[x-.046,-.19,.40],[x+.046,-.19,.40],[x+.025,-.224,.55],[x-.02,-.224,.55]],'#b1b5a1',null,1,false);
   let load=work?curve(phase,[[0,.05],[.19,.05],[.35,.88],[.68,.88],[.80,.03],[1,.05]]):.1;
   ellipsoid(tag(Kp,'heldHay'),[0,-.08,.14],[.32,.095*load,.195], '#d2ac62',lod===2?8:6,3);
   if(lod>0)for(let side of [-1,1]){box(body,[side*.484,.48,-.08],[.016,.20,.27],tealLite);for(let a of [-.165,.01])cylinder(body,[side*.49,.51,a],[side*.51,.51,a],.022,'#c6c3ac',5)}
   cylinder(body,[0,.997,-.48],[0,1.043,-.48],.105,'#5b6751',8,true);taper(tag(P,'robot.beacon'),[0,1.04,-.48],[0,1.175,-.48],.082,.068,Math.sin(t*7)>0?'#ffdb6d':'#cba24d',lod>0?9:6,true,1,1.18);
 }
 function worker(P,t,lod,opts={}){
   let n=lod>0?8:6,work=opts.working!==false,phase=fract(t*.24),bend=work?curve(phase,[[0,0],[.20,.56],[.40,.57],[.65,.08],[.84,.03],[1,0]]):0,lift=work?curve(phase,[[0,.70],[.2,.23],[.4,.23],[.67,1],[.85,.87],[1,.7]]):.85;
   let walking=opts.moving!==false?(1-bend*.85):0,gait=t*5;
   let pelvis=[0,.76+.015*Math.sin(gait)*walking,0],bodyRig=around(pelvis,bend,0,.024*Math.sin(gait)*walking),torso=mapped(tag(P,'worker.torso'),bodyRig);
   for(let s of [-1,1]){
     let ph=gait+(s>0?0:PI),step=Math.sin(ph)*.175*walking,footLift=Math.max(0,Math.cos(ph))*.07*walking,L=tag(P,'worker.leg.'+(s>0?'R':'L')),hip=[s*.14,.77,0],knee=[s*.139,.43,.06-step*.34],ankle=[s*.13,.13+footLift,step];taper(tag(L,'thigh'),hip,knee,.12,.086,'#566c52',n,true);taper(tag(L,'shin'),knee,ankle,.086,.069,'#4e664d',n,true);bevelBox(tag(L,'boot'),[s*.13,.066+footLift,step+.065],[.20,.135,.30],'#52483a',.30)
   }
   bevelBox(torso,[0,1.03,0],[.55,.60,.35],['#79916c','#8da67d','#b6a176'],.23);
   for(let s of [-1,1])box(torso,[s*.14,1.105,.182],[.065,.39,.021],'#56694c');box(torso,[0,.93,.191],[.23,.20,.030],'#5b724f');
   let headRig=around([0,1.23,0],-.26*bend,.08*Math.sin(t*2.3),0),head=mapped(mapped(tag(P,'worker.head'),bodyRig),headRig);
   ellipsoid(head,[0,1.40,.015],[.18,.21,.17],'#d6af81',n,4);ellipsoid(head,[0,1.41,.156],[.045,.043,.065],'#c69b71',6,3);
   if(lod>0){for(let s of [-1,1]){ellipsoid(head,[s*.071,1.454,.153],[.023,.022,.012],'#ddd4ba',6,3);ellipsoid(head,[s*.071,1.453,.168],[.011,.012,.006],'#3b4035',5,2)}box(head,[0,1.338,.166],[.095,.014,.012],'#946b53')}
   cylinder(head,[0,1.54,0],[0,1.58,0],.28,'#d0bb74',12,true);taper(head,[0,1.58,0],[0,1.76,0],.17,.135,'#e0c680',10,true);cylinder(head,[0,1.587,0],[0,1.617,0],.171,'#927d53',10,false);
   // Bundle rises from the ground to chest while both elbows bend independently.
   let bundle=[0,.32+lift*.64,.47+.14*bend],amount=work?curve(phase,[[0,.80],[.20,.22],[.39,.95],[.70,1],[.84,.90],[1,.67]]):.8;
   for(let s of [-1,1]){let shoulder=bodyRig([s*.28,1.19,0]),wrist=add(bundle,[s*.26,.00,.015]),elbow=add(lerp(shoulder,wrist,.5),[s*.13,-.10,-.025]),A=tag(P,'worker.arm.'+(s>0?'R':'L'));taper(tag(A,'upper'),shoulder,elbow,.092,.068,'#c2a579',n,true);taper(tag(A,'forearm'),elbow,wrist,.068,.054,'#d5b293',n,true);ellipsoid(tag(A,'hand'),wrist,[.068,.057,.065],'#b7946c',n,3)}
   let payload=tag(P,'worker.bundle');bevelBox(payload,bundle,[.57*amount,.31*amount,.31*amount],['#bd914f','#d8b36a','#f1cf83'],.15);
   if(lod>0)for(let x of [-.17,.17]){let z=bundle[2]+.153*amount,y=bundle[1],X=bundle[0]+x*amount;box(payload,[X,y,z],[.02,.32*amount,.011],'#917449')}
 }
 function drone(P,t,lod,opts={}){
   let work=opts.working!==false,turn=opts.moving!==false?1:.15,B=around([0,.1,0],.055*Math.sin(t*2.3)*turn,.035*Math.sin(t*1.4),.075*Math.sin(t*1.7)*turn),body=mapped(tag(P,'drone.body'),B);
   bevelBox(body,[0,.10,0],[.76,.29,.68],['#527f6f','#80a793','#bfceba'],.35);
   bevelBox(body,[0,-.105,0],[.36,.15,.34],['#4c6457','#899d87','#b8c3a5'],.28);box(body,[0,.10,.353],[.23,.08,.025],'#7acaae');
   for(let s of [-1,1])for(let u of [-1,1]){
     let a=[s*.27,.11,u*.24],b=[s*.66,.13,u*.59];cylinder(body,a,b,.054,'#647f6c',7,true);cylinder(body,[b[0],.10,b[2]],[b[0],.25,b[2]],.095,'#52685c',9,true);
     let R=mapped(mapped(tag(P,'drone.propeller.'+(s>0?'R':'L')+(u>0?'F':'B')),B),frame([b[0],.273,b[2]],J)),spin=t*(work?23:13)*s*u;
     cylinder(R,[0,0,-.028],[0,0,.031],.068,'#869b89',8,true);
     for(let j=0;j<3;j++){let alpha=spin+j*TAU/3,c=Math.cos(alpha),d=Math.sin(alpha),x1=c*.047,y1=d*.047,x2=c*.31,y2=d*.31;let Blade=tag(R,'blade.'+j);Blade([[x1,y1,-.007],[x1-d*.026,y1+c*.026,.015],[x2-d*.047,y2+c*.047,.009],[x2+d*.017,y2-c*.017,-.013]],'#9cafa0',null,.94,false);Blade([[x1,y1,-.007],[x2+d*.017,y2-c*.017,-.013],[x2+d*.014,y2-c*.014,-.022]],'#658075',null,.96,false)}
     box(body,[b[0],.072,b[2]],[.046,.035,.045],s>0?(Math.sin(t*9)>0?'#a6eb9c':'#4b9269'):'#df9b58');
   }
   // Intake turbine under the craft spins independently from the flight rotors.
   annulus(body,[0,-.19,0],.153,.114,.028,'#b7bca3',12,J);
   let R=mapped(mapped(tag(P,'drone.intakeRotor'),B),frame([0,-.198,0],[0,-1,0]));
   for(let j=0;j<5;j++){let a=t*18+j*TAU/5,c=Math.cos(a),s=Math.sin(a);R([[c*.027,s*.027,0],[c*.108,s*.108,.012],[c*.105-s*.028,s*.105+c*.028,.003],[c*.030-s*.02,s*.030+c*.02,-.006]],'#728b7f',null,1,false)}
 }
 function helper(k,x,y,z,yaw,time,lod,emit,opts={}){
   lod=clamp(Math.floor(Number(lod)||0),0,2);let P=painter(emit,pose(x,y,z,yaw),worldSun,2,lod===2);if(k===0)goat(P,time,lod,opts);else if(k===1)worker(P,time,lod,opts);else if(k===2)robot(P,time,lod,opts);else if(k===3)drone(P,time,lod,opts)
 }
 // Camera equipment. Nominal 16:9 framing; the integration may lower the
 // entire projected viewmodel on portrait screens (shift y proportional to z).
 const leath='#94724b',leathHi='#b3976a',leathDark='#674e37',wood='#a87a46',woodHi='#d0a373',brass='#b48a45',brassHi='#e3bf72',steel='#86968a',steelHi='#b5beb0',steelDark='#475b52',olive='#517c61',oliveHi='#8eab82',oliveDark='#2f5746',rim='#d4bd82';
 let staticTools=new Map();
 function grip(P,base,axis=K,opts={}){
   const F=frame(base,axis),G=mapped(tag(P,'hand'),F),pressure=clamp(opts.pressure??.5,0,1),trigger=clamp(opts.trigger??0,0,1),walking=opts.walking??0,t=opts.time??0;
   ellipsoid(tag(G,'palm'),[.071,-.052,-.015],[.080,.092,.058],leathHi,10,4);
   for(let i=0;i<4;i++){
     let y=.021-i*.040,r=.021-(i===3?.003:0),squeeze=(pressure*.014+(i===0?trigger*.026:0)),L=tag(G,'finger.'+i);
     let p0=[.069,y,.020],p1=[.025-squeeze*.22,y,.052-squeeze*.22],p2=[-.022-squeeze*.42,y-.004*squeeze,.038-squeeze],p3=[-.035-squeeze*.10,y-.004,.006-squeeze];
     taper(tag(L,'proximal'),p0,p1,r*1.18,r,leath,7,true);taper(tag(L,'middle'),p1,p2,r,r*.9,leath,7,true);taper(tag(L,'distal'),p2,p3,r*.9,r*.8,leath,7,true);
     ellipsoid(tag(L,'knuckle'),p1,[r*1.06,r*.95,r*.98],leathHi,6,3);if(P.detail){ellipsoid(tag(L,'tip'),p3,[r*.80,r*.70,r*.79],leath,10,5);ellipsoid(tag(L,'knucklePad'),add(p1,[0,0,.009]),[r*.82,r*.74,r*.62],leathDark,8,4)}
   }
   tube(tag(G,'thumb'),[[.091,.025,-.028],[.058,.062-pressure*.009,.013],[.022+pressure*.01,.043-trigger*.018,.048-pressure*.012]],[.034,.027,.017],leathHi,8,true);
   let wrist=F([.115,-.122,-.045]),elbow=[.725+walking*.014*Math.cos(t*7.2),-.591+walking*.016*Math.sin(t*7.2),.53],mid=lerp(wrist,elbow,.39);
   taper(tag(P,'arm.cuff'),wrist,mid,.075,.094,leathDark,9,true,.89);taper(tag(P,'arm.cuffEdge'),lerp(wrist,elbow,.30),lerp(wrist,elbow,.48),.092,.108,'#a98d62',9,true,.86);taper(tag(P,'arm.forearm'),lerp(wrist,elbow,.48),elbow,.104,.132,'#b48662',10,true,.90);
   tube(tag(G,'seam'),[[.109,-.105,-.036],[.134,-.058,-.004],[.119,-.011,.022]],[.006,.006,.005],'#d1b28d',5,false);
 }
 function makeVacuum(P,F){
   // The central olive turbine is a solid barrel with open flared intake mouth.
   const n=P.detail?24:12,PP=mapped(P,F);
   taper(PP,[0,0,.00],[0,0,.075],.125,.193,oliveDark,n,true,.94);
   taper(PP,[0,0,.075],[0,0,.34],.193,.20,olive,n,true,.94);
   taper(PP,[0,0,.34],[0,0,.425],.20,.133,oliveHi,n,true,.95);
   // Two solid bronze engine flanges, with inset steel cap at the rear.
   cylinder(PP,[0,0,.016],[0,0,.075],.201,brass,20,true);cylinder(PP,[0,0,.008],[0,0,.027],.153,brassHi,20,true);cylinder(PP,[0,0,-.008],[0,0,.014],.119,steelDark,20,true);
   annulus(PP,[0,0,-.018],.107,.077,.023,steel,12);
   cylinder(PP,[0,0,-.027],[0,0,-.014],.064,'#253932',10,true);
   cylinder(PP,[0,0,.394],[0,0,.444],.145,brass,20,true);
   // Ribbed cylindrical intake coupling.
   taper(PP,[0,0,.425],[0,0,.66],.116,.109,steelDark,20,true);
   for(let i=0;i<7;i++){let z=.462+i*.025;cylinder(PP,[0,0,z],[0,0,z+.009],.124-i*.001,i%2?steel:brass,20,true)}
   cylinder(PP,[0,0,.625],[0,0,.669],.129,brassHi,20,true);
   // Open silver flared bell, inside surface set slightly inward; real hollow bore.
   let mouth=[0,0,.81],throat=[0,0,.651],R=.192,r=.119,ri=.174;
   taper(PP,throat,mouth,r,R,steelHi,20,false);
   // Inner frustum faces use double sided normals for the concavity.
   let ring=(z,rad)=>Array.from({length:20},(_,k)=>[Math.cos(k*TAU/20)*rad,Math.sin(k*TAU/20)*rad,z]),A=ring(.668,.101),B=ring(.813,.174);
   for(let k=0;k<20;k++){let j=(k+1)%20;PP([A[k],B[k],B[j],A[j]],k%2?'#56665c':'#657568',null,.82,false)}
   annulus(PP,[0,0,.814],.200,.171,.028,brassHi,20);annulus(PP,[0,0,.827],.190,.171,.013,steelHi,20);
   cylinder(PP,[0,0,.665],[0,0,.666],.102,'#2c4238',20,true);
   // Side turbine plates, amber illuminated ring and dark center impeller.
   for(let s of [-1,1]){
     let a=[s*.158,0,.245],b=[s*.207,0,.245],c=[s*.226,0,.245];cylinder(PP,a,b,.150,brass,20,true);
     annulus(PP,b,.130,.106,.025,brassHi,20,I);
     cylinder(PP,[s*.189,0,.245],[s*.205,0,.245],.086,'#223d32',16,true);
     for(let k=0;k<5;k++){let a=k*TAU/5,y=Math.sin(a)*.13,z=.245+Math.cos(a)*.13;cylinder(PP,[s*.207,y,z],[s*.216,y,z],.013,steelHi,6,true)}
   }
   // Sturdy overhead arch, brass fittings and a wood carrying handle.
   for(let z of [.095,.32]){cylinder(PP,[0,.164,z],[0,.205,z],.055,brass,9,true);tube(PP,[[0,.197,z],[0,.263,z],[0,.281,z+.008*(z<.2?1:-1)]],[.026,.024,.023],steelHi,9,true)}
   cylinder(PP,[0,.281,.099],[0,.281,.315],.042,leathDark,10,true);cylinder(PP,[0,.282,.122],[0,.282,.29],.043,wood,10,true);
   for(let z of [.148,.193,.238,.274])annulus(PP,[0,.281,z],.043,.036,.004,'#8f6840',10);
   // Recessed pressure dial on rear top, shell screw caps and vent slots.
   cylinder(PP,[.028,.177,.044],[.028,.205,.044],.053,brass,20,true);cylinder(PP,[.028,.202,.044],[.028,.208,.044],.043,'#dddfb1',12,true);
   
   for(let s of [-1,1])for(let z of [.12,.34])cylinder(PP,[s*.145,.12,z],[s*.159,.132,z],.012,steelHi,6);
   for(let i=0;i<3;i++)box(PP,[.085,.167,.226+i*.033],[.035,.015,.013],oliveDark);
   // Ergonomic rear pistol grip, held from the right, lower braided power lead.
   tube(PP,[[.061,-.055,.012],[.119,-.129,-.006],[.151,-.209,-.041]],[.050,.047,.043],leathDark,10,true);
   for(let i=0;i<3;i++)cylinder(PP,[.104+i*.014,-.103-i*.027,-.011],[.11+i*.014,-.112-i*.027,-.019],.050,steelDark,8,true);

 }
 function makeFork(P,F,k){
   const PP=mapped(P,F);
   taper(PP,[0,0,-.02],[0,0,.73],.035,.026,wood,10,true);
   taper(PP,[.006,.014,.02],[.006,.014,.65],.014,.010,woodHi,6,true);
   cylinder(PP,[0,0,.66],[0,0,.79],.042,steelDark,10,true);cylinder(PP,[0,0,.727],[0,0,.777],.043,steelHi,10,true);
   if(k===1){
     // Four individually curved forged tines, with tapered spear tips.
     cylinder(PP,[-.145,0,.79],[.145,0,.79],.031,steel,8,true);
     for(let i=0;i<4;i++){let x=(i-1.5)*.09;let pts=[[x,0,.80],[x*1.07,.011,.865],[x*1.20,.03,1.04],[x*1.24,.055,1.125]];tube(PP,pts,[.023,.020,.014,.002],steelHi,7,true)}
   }else{
     taper(PP,[0,0,.78],[0,0,.845],.039,.06,olive,8,true,.7);
   }
 }

 function makeDetector(P,F){
   const PP=mapped(P,F);
   taper(PP,[0,0,.01],[0,-.08,.81],.027,.019,steelDark,9,true);
   cylinder(PP,[0,0,.06],[0,-.008,.23],.035,oliveDark,9,true);
   bevelBox(PP,[0,.074,.16],[.158,.09,.18],[oliveDark,olive,oliveHi],.28);
   box(PP,[0,.122,.16],[.117,.011,.135],'#8ab598');
   for(let x of [-.03,.035])cylinder(PP,[x,.119,.238],[x,.126,.238],.015,brassHi,7,true);
 }
 function makeHand(P,T,state){
   let o=T([.365,-.305,.89]),axis=norm(sub(T([.125,-.015,1.84]),o)),F=frame(o,axis),PP=mapped(tag(P,'hand'),F),grab=state.grab,time=state.time;
   ellipsoid(tag(PP,'palm'),[0,0,.015],[.087,.10,.057],leathHi,10,5);
   // Four articulated phalanges per digit, bending around natural hinges.
   for(let i=0;i<4;i++){
     let x=(i-1.5)*.041,scale=1-Math.abs(i-1.5)*.13,L=tag(PP,'finger.'+i),angles=[.22+grab*(.87+i*.044),.35+grab*.92,.46+grab*.88],lengths=[.053*scale,.041*scale,.030*scale],r=.026*Math.sqrt(scale),p=[x,.046,.021],angle=angles[0];
     for(let j=0;j<3;j++){if(j>0)angle+=angles[j]*(.34+.60*grab);let next=[p[0]+(i-1.5)*.002*(1-grab),p[1]+Math.cos(angle)*lengths[j],p[2]+Math.sin(angle)*lengths[j]];taper(tag(L,['proximal','middle','distal'][j]),p,next,r*(1-.13*j),r*(.92-.15*j),leath,7,true);if(j<2)ellipsoid(tag(L,'knuckle.'+j),next,[r*(.8-.085*j),r*(.72-.08*j),r*(.80-.08*j)],leathHi,6,3);if(P.detail&&j===2)ellipsoid(tag(L,'tip'),next,[r*.72,r*.72,r*.78],leath,12,6);p=next}
   }
   let thumb0=[.065,-.015,.018],thumb1=[.104-grab*.023,.016+grab*.025,.065+grab*.012],thumb2=[.096-grab*.065,.045+grab*.034,.101-grab*.019];tube(tag(PP,'thumb'),[thumb0,thumb1,thumb2],[.038,.029,.019],leathHi,8,true);
   let wrist=F([.021,-.09,-.026]),elbow=[.72+state.walking*.012*Math.cos(time*7),-.60+state.walking*.017*Math.sin(time*7),.51];taper(tag(P,'arm.cuff'),wrist,lerp(wrist,elbow,.25),.081,.09,leathDark,10,true,.9);taper(tag(P,'arm.cuffEdge'),lerp(wrist,elbow,.23),lerp(wrist,elbow,.40),.090,.105,'#c3a373',10,true,.87);taper(tag(P,'arm.forearm'),lerp(wrist,elbow,.40),elbow,.101,.128,'#b3835d',10,true,.91);
 }
 function makeVehicle(P,k){
   let big=k===5,wide=big?.84:.70;
   // Camera sees the solid bonnet, fascia and steering wheel rather than a gun.
   let c=[.32,-.46,.90];bevelBox(P,c,[wide,.24,.72],[big?'#a87d36':'#bc9450',big?'#e2b657':'#d7b24e','#f0cd76'],.30);
   bevelBox(P,[.32,-.405,1.00],[wide*.70,.075,.40],['#456957','#709378','#a6c29a'],.24);
   box(P,[.32,-.347,1.02],[wide*.61,.012,.12],'#344a38');
   for(let i=0;i<5;i++)box(P,[.32-wide*.26+i*wide*.125,-.335,1.02],[wide*.07,.008,.103],steel);
   bevelBox(P,[.32,-.35,.71],[.29,.09,.20],[steelDark,olive,oliveHi],.31);
   for(let x of [.24,.40]){cylinder(P,[x,-.305,.707],[x,-.275,.707],.044,steelDark,12,true);cylinder(P,[x,-.276,.707],[x,-.270,.707],.034,'#e1e0b4',12,true);}
   if(big){for(let s of [-1,1]){let a=[.32+s*.40,-.56,.68],b=[.32+s*.42,.14,1.2];cylinder(P,a,b,.027,oliveDark,7,true)}}
 }
 // A real impeller: each curved vane is a closed, bevel-like extruded blade.
 // The rotor rotates about its own shaft independently of the tool housing.
 function impeller(P,center,axis,r,spin,blades=6,color='#a5b3a5'){
   let F=frame(center,axis),R=mapped(P,F);cylinder(tag(R,'hub'),[0,0,-.014],[0,0,.020],r*.25,steelDark,10,true);cylinder(tag(R,'shaft'),[0,0,.020],[0,0,.026],r*.12,brassHi,8,true);
   for(let k=0;k<blades;k++){
     let a=spin+k*TAU/blades,spinF=q=>rotate(q,0,0,a),B=mapped(tag(R,'blade.'+k),spinF);
     let v=[[r*.24,-r*.12],[r*.77,-r*.19],[r*.98,r*.02],[r*.91,r*.23],[r*.31,r*.13]],lo=v.map(([x,y])=>[x,y,-.007]),hi=v.map(([x,y])=>[x,y,.008+Math.max(0,x/r)*.009]),C=avg(lo.concat(hi));
     B(lo,steelDark,C);B(hi,k===0?'#e4d3a1':color,C);for(let j=0;j<v.length;j++){let i=(j+1)%v.length;B([lo[j],lo[i],hi[i],hi[j]],j%2?steel:color,C)}
   }
 }
 function vacuumMechanics(P,F,state){
   const Q=mapped(P,F),spin=state.active?state.angle*3:state.time*.30,pulse=state.active?.76+.24*Math.sin(state.angle*2):.12;
   for(let s of [-1,1]){
     let R=tag(Q,'vacuum.sideRotor.'+(s>0?'R':'L'));
     // The open brass side cover reveals vanes, not a painted/static center cap.
     annulus(tag(Q,'vacuum.powerRing.'+(s>0?'R':'L')),[s*.226,0,.245],.107,.092,.017,state.active?(pulse>.70?'#fff1b5':'#e1b65e'):'#947c50',16,I);
     annulus(tag(R,'retainer'),[s*.238,0,.245],.090,.079,.012,steelHi,14,I);
     impeller(R,[s*.239,0,.245],[s,0,0],.077,spin*s,6,'#9eb0a2');
   }
   // Recessed intake fan also exists inside the open bell.
   impeller(tag(Q,'vacuum.intakeRotor'),[0,0,.690],K,.084,spin,7,'#97a99d');
   // Gauge needle sweeps under power; amber witness light and real trigger action.
   let needleAngle=-.92+state.trigger*1.95+.09*Math.sin(state.angle*2)*state.trigger;
   let N=mapped(tag(Q,'vacuum.gaugeNeedle'),around([.028,.211,.044],0,needleAngle,0));
   N([[.024,.211,.039],[.032,.211,.039],[.028,.212,.009]],'#976033',null,1.08,false);cylinder(tag(Q,'vacuum.gaugePivot'),[.028,.209,.044],[.028,.214,.044],.006,'#624f38',6,true);
   cylinder(tag(Q,'vacuum.witnessLight'),[-.048,.174,.120],[-.048,.183,.120],.017,state.active?'#ffe19b':'#967746',9,true);
   // Braided lead flexes at intermediate joints while both mounting ends stay fixed.
   let q=state.active?Math.sin(state.angle*2)*.019:Math.sin(state.time*Math.PI)*.004;
   let hose=[[-.063,-.175,.31],[-.08+q,-.236+q*.6,.24],[-.035-q,-.229-q*.35,.13],[.027,-.182,.08]];
   tube(tag(Q,'vacuum.hose'),hose,[.034,.035,.035,.031],steelDark,9,true);
   for(let i=0;i<hose.length-1;i++)for(let u of [.22,.50,.78]){let a=lerp(hose[i],hose[i+1],u),b=lerp(hose[i],hose[i+1],u+.08);taper(tag(Q,'vacuum.hoseRib'),a,b,.038,.038,steel,8,false)}
   grip(P,F([.117,-.116,-.006]),sub(F([0,0,1]),F([0,0,0])),{pressure:.58+state.trigger*.28,trigger:state.trigger,walking:state.walking,time:state.time});
 }
 function rakeSpring(P,F,state){
   let Q=mapped(P,F),previous=null,bend=state.comb;
   for(let i=0;i<11;i++){let d=(i-5)/5,x=d*.265,z=.967-.06*d*d,a=[x*.59,.005,.837],b=[x*(1+.055*bend),.007-.039*bend,z-.014*bend],c=[x*(1+.06*bend),-.035-.054*bend,z+.072-.032*bend],T=tag(Q,'rake.springTine.'+i);tube(T,[a,b,c],[.0105,.0105,.003],steelHi,5,true);if(previous)cylinder(tag(Q,'rake.headBrace'),previous,a,.013,steel,5,false);previous=a}
 }
 function detectorHead(P,F,state){
   const Q=mapped(P,F),C=[0,-.088,.90],coilRig=around(C,-state.rx*.55,0,-state.rz*.64),R=mapped(tag(Q,'detector.coil'),coilRig);
   annulus(R,C,.226,.184,.029,steelDark,14,J);annulus(R,[0,-.070,.90],.221,.186,.014,steelHi,14,J);
   for(let i=0;i<4;i++){let a=i*PI/2;cylinder(R,[0,-.083,.90],[Math.cos(a)*.184,-.083,.90+Math.sin(a)*.184],.016,'#738678',6,true)}
   // Live signal display: independent scanning pips and sweep column, no embedded image.
   let raw=Number.isFinite(state.signal)?(state.signal>1?state.signal/100:state.signal):.40+.48*Math.sin(state.time*3.0)*state.trigger,signal=clamp(raw,0,1);
   for(let i=0;i<6;i++){let h=.023+i*.016;box(tag(Q,'detector.signal.'+i),[-.044+i*.018,.131,.112+h/2],[.013,.005,h],i/6<signal?'#d1f7b6':'#426e55')}
   let sweep=.104+.106*fract(state.time*(state.active?1.6:.7));box(tag(Q,'detector.sweepLine'),[0,.135,sweep],[.105,.003,.006],'#f1f8c1');
   grip(P,F([0,-.018,.04]),sub(F([0,0,1]),F([0,0,0])),{pressure:.52+state.trigger*.18,trigger:state.trigger*.7,walking:state.walking,time:state.time});
 }
 function mowerDeck(P,T,state){
   let Q=mapped(P,T),D=tag(Q,'mower.deck'),spin=state.active?state.angle*2:state.time*.30,z=1.33,y=-.35;
   bevelBox(D,[.24,y-.045,z],[.81,.09,.35],['#947139','#cba75d','#e0be78'],.28);
   // Open guarded pair of rotary cutters. Side edge teeth and rotating vanes
   // remain visible above the forward deck; they do not animate as one mesh.
   for(let x of [.035,.445]){
     let center=[x,y+.027,z+.014],K=tag(Q,'mower.cutter.'+(x<.1?'L':'R'));
     annulus(tag(D,'guard'),[x,y+.017,z],.177,.157,.020,'#c6a15b',14,J);
     cylinder(tag(D,'bearing'),[x,y-.010,z],[x,y+.019,z],.047,steelDark,9,true);
     impeller(K,center,J,.151,spin*(x<.1?1:-1),4,'#d4dcd0');
     for(let j=0;j<3;j++){let a=j*TAU/3+spin,x1=x+Math.cos(a)*.123,z1=z+Math.sin(a)*.123;box(tag(K,'cutterTip'),[x1,y+.028,z1],[.027,.017,.039],'#e7ebdb')}
   }
   for(let x of [-.13,.06,.24,.42,.61])box(D,[x,y-.051,z+.19],[.062,.033,.066],'#755b38');
 }
 function harvesterHead(P,T,state){
   let Q=mapped(P,T),head=tag(Q,'harvester.header'),c=[.19,-.235,1.31],width=.94,R=.153,spin=state.active?state.angle:state.time*.18;
   bevelBox(head,[c[0],c[1]-.165,c[2]+.025],[width+.13,.105,.28],['#967746','#cba65d','#dfbe78'],.22);
   // Guarded toothed floor under the reel, and full 3-D reel axle side bearings.
   for(let i=0;i<10;i++){let x=c[0]-width*.48+i*width*.106;head([[x-.022,c[1]-.137,c[2]+.135],[x+.022,c[1]-.137,c[2]+.135],[x+.012,c[1]-.16,c[2]+.247],[x-.012,c[1]-.16,c[2]+.247]],steelHi,null,1,false)}
   cylinder(head,[c[0]-width*.5,c[1],c[2]],[c[0]+width*.5,c[1],c[2]],.030,steelDark,10,true);
   let reel=tag(Q,'harvester.reel');
   for(let s of [-1,1]){
     let x=c[0]+s*width*.49,center=[x,c[1],c[2]];
     annulus(tag(reel,'sideRing.'+s),center,R,.124,.018,brass,16,I);
     for(let j=0;j<6;j++){let a=spin+j*TAU/6;let tip=[x,c[1]+Math.cos(a)*R,c[2]+Math.sin(a)*R];cylinder(tag(reel,'spoke.'+s),center,tip,.011,steelDark,6,true)}
     // Separate side drive wheel and rotating hub stripes.
     cylinder(head,center,[x+s*.035,c[1],c[2]],.048,steelDark,10,true);for(let j=0;j<3;j++){let a=spin+j*TAU/3;let p=[x+s*.04,c[1]+Math.cos(a)*.025,c[2]+Math.sin(a)*.025],q=[x+s*.04,c[1]+Math.cos(a)*.045,c[2]+Math.sin(a)*.045];cylinder(tag(reel,'driveWheel'),p,q,.008,brassHi,5,false)}
   }
   for(let j=0;j<6;j++){
     let a=spin+j*TAU/6,yy=c[1]+Math.cos(a)*R,zz=c[2]+Math.sin(a)*R;
     cylinder(tag(reel,'slat.'+j),[c[0]-width*.49,yy,zz],[c[0]+width*.49,yy,zz],.014,j===0?'#e7c992':j%2?steelHi:oliveHi,7,true);
     // Each comb tooth follows its reed bar in 3D.
     for(let i=0;i<9;i++){let x=c[0]-width*.44+i*width*.11;let p=[x,yy,zz],q=[x,yy+Math.cos(a)*.070-Math.sin(a)*.029,zz+Math.sin(a)*.070+Math.cos(a)*.029];taper(tag(reel,'tooth.'+j),p,q,.009,.0019,steelHi,4,true)}
   }
 }
 function steering(P,T,k,state){
   let big=k===5,c=[.35,-.38,.61],axis=norm([0,.61,-.79]),F=frame(c,axis),Q=mapped(P,T),S=mapped(tag(Q,'vehicle.steering'),F),angle=(state.walking||state.active)?(.34*Math.sin(state.active?state.angle:state.time*2.7)+(state.turn||0)*.22):.025*Math.sin(state.time*.9),rad=big?.167:.143;
   annulus(S,[0,0,0],rad,rad-.032,.039,'#2e4438',16);
   cylinder(S,[0,0,-.022],[0,0,.025],.040,steelDark,10,true);
   for(let i=0;i<3;i++){let a=angle+i*TAU/3;cylinder(tag(S,'spoke'),[Math.cos(a)*.025,Math.sin(a)*.025,0],[Math.cos(a)*(rad-.019),Math.sin(a)*(rad-.019),0],.017,steel,7,true)}
   // Hand follows an actual grip point on the rotating wheel. Forearm is independent.
   let a=.08+angle,gripPoint=T(F([Math.cos(a)*rad,Math.sin(a)*rad,-.008]));grip(P,gripPoint,norm(sub(T([.17,-.36,1.56]),T([.476,-.405,.64]))),{pressure:.58,trigger:state.trigger*.3,walking:state.walking,time:state.time});
   for(let i=0;i<2;i++){let c=[i?.40:.24,-.264,.707],needleAngle=-.85+state.trigger*1.85+.15*Math.sin((state.active?state.angle*2:state.time*6)+i);let R=mapped(tag(Q,'vehicle.consoleNeedle.'+i),around(c,0,needleAngle,0));R([[c[0]-.004,c[1],c[2]+.004],[c[0]+.004,c[1],c[2]+.004],[c[0],c[1]+.002,c[2]-.033]],'#a56a3f',null,1,false)}
 }
 // Each action has a distinctive, readable action arc. Angles and travel
 // are deliberately measured at the camera rather than only inside subparts:
 // the active silhouette is obvious even on a small portrait viewport.
 // Periods are shared with the CPU rig worker and renderer's 12-pose cache.
 const toolPeriods=[.65,1.04,1.15,.8,.74,1,.95];
 function toolState(k,t,active,opts){
   const walking=typeof opts.moving==='number'?clamp(opts.moving,0,1):opts.moving?1:0;
   const age=Number.isFinite(opts.activeAge)?Math.max(0,opts.activeAge):Number.isFinite(opts.useSince)?Math.max(0,t-opts.useSince):Math.max(0,t);
   const phase=fract(age/toolPeriods[k]),a=phase*TAU,cycle=Math.sin(a),alt=Math.cos(a),idleWave=Math.sin(t*Math.PI),trigger=active?Math.max(.44,ease(age/.09)):0;
   const equipAge=Number.isFinite(opts.equipAge)?opts.equipAge:Number.isFinite(opts.equipSince)?Math.max(0,t-opts.equipSince):1;
   let rise=ease(equipAge/.40),down=-(1-rise)*.31;
   let dx=Math.sin(t*5.6)*.025*walking,dy=Math.cos(t*10.9)*.019*walking+.009*idleWave+down,dz=Math.sin(t*5.6)*.016*walking;
   let rx=.012*Math.sin(t*Math.PI),ry=.010*Math.cos(t*Math.PI),rz=.009*idleWave;
   let grab=.07+.025*Math.sin(t*Math.PI),comb=0,pressure=.52;
   if(k===0&&active){
     // Arm reaches into the hay, fingers close, then pull down and right.
     const reach=curve(phase,[[0,.27],[.18,.81],[.36,1],[.52,.90],[.76,.23],[1,.27]]);
     grab=curve(phase,[[0,.15],[.34,.10],[.54,1],[.79,.94],[1,.15]]);
     dx-=reach*.245;dy+=reach*.13-.045*grab;dz+=reach*.32;rx+=reach*.14;ry-=reach*.12;rz-=grab*.13;
   }else if(k===1&&active){
     // Strong open arc: raise fork, thrust, then lever it back toward the hand.
     const stroke=curve(phase,[[0,.13],[.18,-.20],[.39,1],[.53,.94],[.77,.16],[1,.13]]);
     const lift=curve(phase,[[0,.42],[.19,1],[.39,-.46],[.55,-.64],[.78,.22],[1,.42]]);
     dx-=.08+Math.max(0,stroke)*.15;dy+=.03+lift*.17;dz+=stroke*.33;rx+=lift*-.25+stroke*.10;ry-=stroke*.12;rz+=lift*.15;
     pressure=.60+.34*Math.max(0,stroke);
   }else if(k===2&&active){
     // Broad comb-over sweep and lift return. Spring tines flex under load.
     const pull=curve(phase,[[0,.05],[.28,1],[.43,.95],[.73,-.60],[.91,-.28],[1,.05]]);
     const dip=curve(phase,[[0,.15],[.24,.23],[.44,1],[.72,.95],[.91,.08],[1,.15]]);
     dx-=.09+pull*.18;dy+=.10-dip*.14;dz+=.06+pull*.23;rx+=dip*.23;ry-=pull*.28;rz+=pull*.18;comb=dip*.90;pressure=.57+.38*dip;
   }else if(k===3){
     // Intake rises into work position, sweeps and breathes under motor load.
     // Body motion is visible and the exposed rotors independently spin.
     const kick=active?Math.exp(-age*9):0;
     if(active){dx-=.105+.11*cycle;dy+=.105+.048*alt+.017*Math.sin(2*a);dz+=.075*alt-.04*kick;rx-=.095+.055*cycle;ry+=.12*cycle;rz+=.075*cycle-.06*kick;}
   }else if(k===4||k===5){
     // Cab rocks on suspension; cutters lower under load and rise on recovery.
     // Steering, reel/linkages and hood stay physically connected to the frame.
     if(active){dx-=.035+.060*cycle;dy+=.085+.040*alt+.012*Math.sin(2*a);dz+=.05*alt;rx+=.065+.065*cycle;ry+=.065*cycle;rz+=.060*cycle;}
     else if(walking){dx+=.025*Math.sin(t*4);dy+=.036*Math.sin(t*8);rx+=.045*Math.sin(t*4);rz+=.035*Math.sin(t*4);}
   }else if(k===6){
     // Broad low sweeping search arc, not a tiny wrist twitch.
     if(active){dx-=.10+.11*cycle;dy+=.070+.035*alt;dz+=.05*alt;ry+=.43*cycle;rx+=.13*alt;rz+=.14*cycle;}
     else {ry+=.10*idleWave;rz+=.025*idleWave;}
   }
   rx+=-.30*(1-rise);rz+=.12*(1-rise);
   return {time:t,age,phase,angle:a,active,walking,trigger,grab,comb,pressure,rx,ry,rz,turn:opts.turn||0,signal:opts.signal,T:around([.43,-.31,.79],rx,ry,rz,[dx,dy,dz])};
 }
 const neutralFrame=frame([.49,-.305,.79],[-.40,.17,.77]);
 function bodyMesh(k,detail){
   let cacheKey=k+':'+detail,mesh=staticTools.get(cacheKey);if(mesh)return mesh;
   let out=[],P=painter((v,c,m,l,g,cul,meta)=>out.push({v,c,m,l,g,cul,meta}),p=>p,modelSun,3,detail),B=tag(P,'tool.rigidBody');
   if(k===1||k===2)makeFork(B,neutralFrame,k);else if(k===3)makeVacuum(B,neutralFrame);else if(k===4||k===5)makeVehicle(B,k);else if(k===6)makeDetector(B,neutralFrame);
   staticTools.set(cacheKey,out);return out;
 }
 function tool(k,time,active,emit,opts={}){
   k=clamp(Math.floor(Number(k)||0),0,6);time=Number.isFinite(time)?time:0;opts=opts||{};
   let state=toolState(k,time,!!active,opts),T=state.T,F=q=>T(neutralFrame(q));
   // Cached rigid body polygons, transformed as a physically coherent tool.
   // The dynamic articulation is emitted separately and receives fresh lighting.
   let detail=!opts.lowDetail;
   for(let f of bodyMesh(k,detail)){
     let v=f.v.map(T),light=f.l;
     if(f.cul){let N=norm(cross(sub(v[1],v[0]),sub(v[2],v[0])));light=clamp(.43*light+.57*(.67+.42*Math.max(0,dot(mul(N,-1),modelSun))+.08*Math.max(0,-N[1])),.45,1.23)}
     emit(v,f.c,f.m,light,3,f.cul,f.meta)
   }
   let P=painter(emit,p=>p,modelSun,3,detail),axis=norm(sub(F([0,0,1]),F([0,0,0])));
   if(k===0)makeHand(P,T,state);
   else if(k===1||k===2){
     if(k===2)rakeSpring(P,F,state);
     grip(P,F([0,-.015,.10]),axis,{pressure:state.pressure,trigger:state.trigger*.5,walking:state.walking,time});
   }else if(k===3)vacuumMechanics(P,F,state);
   else if(k===4||k===5){if(k===4)mowerDeck(P,T,state);else harvesterHead(P,T,state);steering(P,T,k,state)}
   else detectorHead(P,F,state);
 }
 return {helper,tool,toolPeriods:Object.freeze(toolPeriods.slice())};
})();
if(typeof module!=='undefined')module.exports=FarmModels;
