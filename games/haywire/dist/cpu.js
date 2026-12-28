'use strict';
// Fast, depth-tested typed-array software renderer for browsers where WebGL2 is
// disabled. Same world coordinates/material atlas/meshes, not 2-D billboards.
// Geometry is retained; each pixel gets depth-tested and perspective UVs.
class FarmWorldCPU{
 constructor(canvas,materials,surfaces){
  this.isCPU=true;this.canvas=document.createElement('canvas');this.canvas.className='worldSurface';this.canvas.setAttribute('aria-hidden','true');this.ctx=this.canvas.getContext('2d',{alpha:false});if(!this.ctx)throw Error('no Canvas2D');
  canvas.parentNode.insertBefore(this.canvas,canvas);this.toolCanvas=document.createElement('canvas');this.toolCanvas.className='worldSurface rigSurface';this.toolCanvas.setAttribute('aria-hidden','true');this.toolCtx=this.toolCanvas.getContext('2d',{alpha:true});canvas.parentNode.insertBefore(this.toolCanvas,canvas);this.buffers={};this.rebuilds=0;this.upload(materials,surfaces);this.heap=null;this.gl={STATIC_DRAW:1};this.rigFrames=new Map();this.rigGeneration=0;this.rigSig='';this.rigWorker=null;if(typeof Worker!=='undefined')try{this.rigWorker=new Worker('rig-worker.js?v=8');this.rigWorker.onmessage=e=>{const d=e.data;if(d.id!==this.rigGeneration)return;if(d.error){this.rigWorker?.terminate();this.rigWorker=null;return}this.rigFrames.set(d.key,{chunks:[{array:new Float32Array(d.buffer),flags:new Uint8Array(d.flags),center:[0,0,1],radius:3}],count:d.count,worker:true,signalBars:d.signalBars||[]})};this.rigWorker.onerror=()=>{this.rigWorker?.terminate();this.rigWorker=null}}catch{}
 }
 upload(materials,surfaces){
  this.worldKey='';this.worldCamera=null;
  this.tex=materials.map((m,mi)=>{let T=256,tmp=document.createElement('canvas');tmp.width=tmp.height=T;let ctx=tmp.getContext('2d',{willReadFrequently:true});ctx.drawImage(m,0,0,T,T);let a=ctx.getImageData(0,0,T,T),s=null;
    if(surfaces?.[mi]){ctx.clearRect(0,0,T,T);ctx.drawImage(surfaces[mi],0,0,T,T);s=ctx.getImageData(0,0,T,T).data}
    let levels=[],w=T,u=new Uint32Array(a.data.buffer.slice(0));for(let i=0;i<u.length;i++){let q=u[i],k=1;if(s){let off=i*4,nx=s[off]/127.5-1,ny=s[off+1]/127.5-1,ao=s[off+2]/255,z=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),l=Math.max(.28,-nx*.32+ny*.42+z*.85);k=(.76+.24*l)*(.84+.16*ao)}if(mi===10){let y=(i/T)|0;k*=.83+.17*Math.min(1,Math.min(y,T-1-y)/21)}u[i]=0xff000000|(Math.min(255,((q>>16)&255)*k)|0)<<16|(Math.min(255,((q>>8)&255)*k)|0)<<8|(Math.min(255,(q&255)*k)|0)}
    while(w>=8){levels.push({pixels:u,w,mask:w-1});let n=w>>1,v=new Uint32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=y*w*2+x*2,e=u[i],f=u[i+1],g=u[i+w],h=u[i+w+1],R=((e&255)+(f&255)+(g&255)+(h&255))>>2,G=(((e>>8)&255)+((f>>8)&255)+((g>>8)&255)+((h>>8)&255))>>2,B=(((e>>16)&255)+((f>>16)&255)+((g>>16)&255)+((h>>16)&255))>>2;v[y*n+x]=0xff000000|B<<16|G<<8|R;}u=v;w=n;}return levels})
 }
 mesh(name,faces){
   const buckets=new Map(),isTool=name==='tool',cell=name==='static'?9:name==='pile'?5.5:7;
   for(let face of faces){if(face.v.length<3)continue;let x=0,y=0,z=0,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let q of face.v){x+=q[0];y+=q[1];z+=q[2];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k])}}let n=face.v.length,span=Math.max(hi[0]-lo[0],hi[2]-lo[2]),key=isTool?'tool':span>cell*2?'large:'+buckets.size:Math.floor(x/n/cell)+','+Math.floor(z/n/cell);if(!buckets.has(key))buckets.set(key,{faces:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],tris:0});let b=buckets.get(key);b.faces.push(face);b.tris+=n-2;for(let k=0;k<3;k++){b.lo[k]=Math.min(b.lo[k],lo[k]);b.hi[k]=Math.max(b.hi[k],hi[k])}}
   let chunks=[],count=0,cc=this.colors||(this.colors=new Map());
   for(let b of buckets.values()){
    let ar=new Float32Array(b.tris*30),flags=new Uint8Array(b.tris),idx=0,j=0;
    for(let f of b.faces){let v=f.v,mat=f.mat??-1,col=f.color,rgb=f.rgb;if(!rgb){if(Array.isArray(col))rgb=col.map(n=>n/255);else{rgb=cc.get(col);if(!rgb){rgb=cRGB(col);cc.set(col,rgb)}}}
     let l=f.light??1,uv=f.uv;let nx=0,ny=0,nz=1;
     if(mat>=0){let e=v[1].map((x,i)=>x-v[0][i]),h=v.at(-1).map((x,i)=>x-v[0][i]),u=norm(...e),n=norm(e[1]*h[2]-e[2]*h[1],e[2]*h[0]-e[0]*h[2],e[0]*h[1]-e[1]*h[0]),vv=norm(n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]),tile=FarmArt.specs[mat]?.tile||1;[nx,ny,nz]=n;
       if(!uv)uv=v.map(q=>{if(mat===2||mat===3||mat===1&&Math.abs(n[1])>.65)return[q[0]/tile,q[2]/tile];if((mat===4||mat===9)&&Math.abs(n[1])<.45)return[(Math.abs(n[0])>Math.abs(n[2])?q[2]:q[0])/tile,q[1]/tile];let d=q.map((x,i)=>x-v[0][i]);return[(d[0]*u[0]+d[1]*u[1]+d[2]*u[2])/tile,(d[0]*vv[0]+d[1]*vv[1]+d[2]*vv[2])/tile]});
       if(!isTool){let sign=f.cull?-1:ny<-.42?-1:1,day=Math.max(0,sign*(-nx*.52+ny*.72-nz*.38));l*=.83+.28*day}
     }
     for(let k=1;k<v.length-1;k++){flags[j++]=f.cull?1:0;for(let n of [0,k,k+1]){let q=v[n];ar[idx++]=q[0];ar[idx++]=q[1];ar[idx++]=q[2];ar[idx++]=uv?uv[n][0]:0;ar[idx++]=uv?uv[n][1]:0;ar[idx++]=mat;ar[idx++]=rgb[0];ar[idx++]=rgb[1];ar[idx++]=rgb[2];ar[idx++]=l;}}
    }
    let center=b.lo.map((v,i)=>(v+b.hi[i])*.5),radius=Math.hypot(...b.hi.map((v,i)=>(v-b.lo[i])*.5));chunks.push({array:ar,flags,center,radius});count+=ar.length/10;
   }
   this.buffers[name]={chunks,count,serial:++this.rebuilds};
 }
 rigPose(tool,aspect,active,time,activeAge,equipAge,signal){
  if(!this.rigWorker)return null;
  let sig=tool+':'+aspect.toFixed(2);
  if(this.rigSig!==sig){this.rigSig=sig;this.rigFrames.clear();this.rigGeneration++;this.rigWorker.postMessage({type:'prepare',id:this.rigGeneration,tool,aspect,signal});this.rigLast=null}
  let period=active?(FarmModels.toolPeriods?.[tool]??[.65,1.04,1.15,.8,.74,1,.95][tool]??1):2,steps=active?(FarmModels.animationSteps??12):7,t=active?activeAge:time,n=Math.floor((t%period)/period*steps)%steps;
  let key=!active&&equipAge<.42?'e:'+Math.min(3,Math.floor(equipAge/.14)):(active?'1:':'0:')+n,pose=this.rigFrames.get(key);
  if(!pose){for(let d=1;d<=steps&&!pose;d++)pose=this.rigFrames.get((active?'1:':'0:')+((n+d)%steps))||this.rigFrames.get((active?'1:':'0:')+((n-d+steps)%steps));}
  // Never substitute an idle or old-tool pose for an action pose.
  if(!pose&&!active)pose=this.rigFrames.get('0:0');
  if(pose&&tool===6&&pose.signalBars?.length){let ar=pose.chunks[0].array;for(let [bar,lo,hi] of pose.signalBars){let col=bar/6<signal?[209/255,247/255,182/255]:[66/255,110/255,85/255];for(let i=lo;i<hi;i+=10){ar[i+6]=col[0];ar[i+7]=col[1];ar[i+8]=col[2]}}}return pose||null
 }
 updateHeap(s){this.heap=s.pile.map((_,i)=>Hay.height(s,i))}
 resize(w,h){if(this.canvas.width===w&&this.canvas.height===h&&this.im)return;this.canvas.width=w;this.canvas.height=h;this.im=this.ctx.createImageData(w,h);this.pix=new Uint32Array(this.im.data.buffer);this.depth=new Float32Array(w*h);let tw=Math.round(w*1.40),th=Math.round(h*1.40);this.toolCanvas.width=tw;this.toolCanvas.height=th;this.toolIm=this.toolCtx.createImageData(tw,th);this.toolPixels=new Uint32Array(this.toolIm.data.buffer);this.poseRasterCache=new WeakMap();this.poseRasterCount=0;this.lastWorldDraw=-Infinity;this.toolDepth=new Float32Array(tw*th)}
 sky(view,p,w,h,f){let pixels=this.pix,baseY=h*.5+Math.tan(p.pitch)*f;for(let y=0;y<h;y++){let t=Hay.clamp((baseY-y)/Math.max(1,baseY),0,1),R=(214-109*t)|0,G=(229-76*t)|0,B=(220-25*t)|0;pixels.fill(0xff000000|B<<16|G<<8|R,y*w,(y+1)*w)}
  for(let x=0;x<w;x++){let az=p.yaw+Math.atan((x-w*.5)/f);for(let k=0;k<4;k++){let ridge=baseY-h*(.15-k*.027+.038*Math.sin(az*(3+k*.7)+k*2)+.012*Math.sin(az*8+k));let col=[0xffb1bba0,0xff95ad8a,0xff69985e,0xff557f4a][k]|0;for(let y=Hay.clamp(Math.floor(ridge),0,h);y<h;y++)pixels[y*w+x]=col}}
  // Clouds painted into the sky buffer once per frame, only a few soft ellipses.
  for(let i=0;i<8;i++){let a=i*.785+.3,rel=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw));if(Math.abs(rel)>1.5)continue;let cx=w*.5+Math.tan(rel)*f,cy=baseY-f*(.30+Hay.hash(i+9)*.56),rx=f*(.13+Hay.hash(i+7)*.12),ry=rx*.28;for(let j=0;j<4;j++){let X=cx+(j-1.5)*rx*.42,Y=cy-Math.sin(j*Math.PI/3)*ry*.51,Rx=rx*.45,Ry=ry*(.8+Hay.hash(i*13+j)*.4);if(!Rx||!Ry)continue;for(let y=Math.max(0,Math.floor(Y-Ry));y<Math.min(h,Y+Ry);y++)for(let x=Math.max(0,Math.floor(X-Rx));x<Math.min(w,X+Rx);x++){let r=(x-X)*(x-X)/(Rx*Rx)+(y-Y)*(y-Y)/(Ry*Ry);if(r<1){let alpha=Math.min(.70,(1-r)*1.4),q=pixels[y*w+x],rr=(q&255)*(1-alpha)+253*alpha,gg=((q>>8)&255)*(1-alpha)+249*alpha,bb=((q>>16)&255)*(1-alpha)+234*alpha;pixels[y*w+x]=0xff000000|(bb|0)<<16|(gg|0)<<8|(rr|0)}}}}
 }
 draw(view,p,s,w,h,f,time){
   this.resize(w,h);const cam=view.eye,rot=[view.sy,view.cy,view.sp,view.cp],near=.16,tex=this.tex,out=this.pix,outDepth=this.depth;
   const baseScale=view.graphics==='eco'?.72:view.moving?.80:.92,WF=f*baseScale,margin=Math.max(12,Math.ceil(WF*.34)),OW=Math.round(w*baseScale)+2*margin,OH=Math.round(h*baseScale)+2*margin;
   let RW=w,RH=h,RF=f,sx=w/(2*f),sy=h/(2*f);
   let worldKey=[w,h,OW,OH,this.buffers.static?.serial,this.buffers.pile?.serial].join('|'),old=this.worldCamera,dyaw=old?Math.atan2(Math.sin(p.yaw-old.yaw),Math.cos(p.yaw-old.yaw)):999,dpitch=old?p.pitch-old.pitch:999,dpos=old?Math.hypot(p.x-old.x,p.y-old.y,p.z-old.z):999,same=dpos<.012&&Math.abs(dyaw)<.001&&Math.abs(dpitch)<.001;
   let cached=!!(old&&this.worldKey===worldKey&&this.worldPixels?.length===OW*OH&&(same?time-this.worldTime<1.2:time-this.worldTime<.36&&Math.abs(dyaw)<.19&&Math.abs(dpitch)<.13&&dpos<.34));
   const A=[0,0,0,0,0],B=[0,0,0,0,0],C=[0,0,0,0,0];let ntri=0,visible=0;
   function project(a,i,tool,wx,wz,out){let x=a[i],y=a[i+1],z=a[i+2],mat=a[i+5];if(tool&&view.walking){x+=Math.sin(time*5.6)*z*.016;y+=Math.cos(time*10.9)*z*.011;}
    if(!tool){
     if(mat===-2){x+=wx*Math.max(0,y);z+=wz*Math.max(0,y)}else if(mat===-3){z+=wx*.045;}else if(mat===7){let h=Math.min(3,Math.max(0,y));x+=wx*h*.65;z+=wz*h*.65;}
     x-=cam[0];y-=cam[1];z-=cam[2];let v=x*rot[0]+z*rot[1],xx=x*rot[1]-z*rot[0];z=v*rot[3]+y*rot[2];y=y*rot[3]-v*rot[2];x=xx;
    }out[0]=x;out[1]=y;out[2]=z;out[3]=a[i+3];out[4]=a[i+4]}
   const paint=(k)=>{
     let mesh=this.buffers[k];if(!mesh)return;let tool=k==='tool';if(tool)this.depth.fill(0);
     let ordered=tool?mesh.chunks:mesh.chunks.slice().sort((a,b)=>{let q=a.center,t=b.center;return Math.hypot(q[0]-cam[0],q[2]-cam[2])-Math.hypot(t[0]-cam[0],t[2]-cam[2])});for(let chunk of ordered){
       let q=chunk.center;if(!tool){let x=q[0]-cam[0],y=q[1]-cam[1],z=q[2]-cam[2],F=x*rot[0]+z*rot[1],X=x*rot[1]-z*rot[0],Z=F*rot[3]+y*rot[2],Y=y*rot[3]-F*rot[2],r=chunk.radius;if(Z+r<near||Z-r>112||Math.abs(X)>Math.max(0,Z)*sx+r*1.5||Math.abs(Y)>Math.max(0,Z)*sy+r*1.5)continue}
       let a=chunk.array,flags=chunk.flags,wx=Math.sin(q[2]*.18+time*2.35)*.062,wz=Math.cos(q[0]*.16+time*1.9)*.041;
       for(let i=0,j=0;i<a.length;i+=30,j++){
        ntri++;project(a,i,tool,wx,wz,A);project(a,i+10,tool,wx,wz,B);project(a,i+20,tool,wx,wz,C);
        let az=A[2],bz=B[2],cz=C[2];if(az<near&&bz<near&&cz<near||az>120&&bz>120&&cz>120)continue;
        if(A[0]<-az*sx&&B[0]<-bz*sx&&C[0]<-cz*sx||A[0]>az*sx&&B[0]>bz*sx&&C[0]>cz*sx||A[1]<-az*sy&&B[1]<-bz*sy&&C[1]<-cz*sy||A[1]>az*sy&&B[1]>bz*sy&&C[1]>cz*sy)continue;
        if(flags[j]){let x=B[0]-A[0],y=B[1]-A[1],z=B[2]-A[2],X=C[0]-A[0],Y=C[1]-A[1],Z=C[2]-A[2],d=(y*Z-z*Y)*-A[0]+(z*X-x*Z)*-A[1]+(x*Y-y*X)*-A[2];if(d>.000001)continue}
        let poly;if(az>=near&&bz>=near&&cz>=near)poly=[A,B,C];else{poly=[];let src=[A,B,C];for(let j=0;j<3;j++){let u=src[j],v=src[(j+1)%3],inside=u[2]>=near,other=v[2]>=near;if(inside)poly.push(u);if(inside!==other){let t=(near-u[2])/(v[2]-u[2]);poly.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,near,u[3]+(v[3]-u[3])*t,u[4]+(v[4]-u[4])*t])}}if(poly.length<3)continue;}
        const mat=a[i+5]|0,light=a[i+9],dist=(az+bz+cz)/3,fog=tool?0:Hay.clamp((dist-34)/100,0,.65),rr=a[i+6]*light,gg=a[i+7]*light,bb=a[i+8]*light;
        let flat=mat<0?0xff000000|(Math.min(255,(bb*255*(1-fog)+185*fog))|0)<<16|(Math.min(255,(gg*255*(1-fog)+194*fog))|0)<<8|(Math.min(255,(rr*255*(1-fog)+171*fog))|0):0,m=mat>=0?tex[mat]:null;
        for(let j=1;j<poly.length-1;j++){let o0=poly[0],o1=poly[j],o2=poly[j+1],d0=1/o0[2],d1=1/o1[2],d2=1/o2[2],q0=[RW*.5+o0[0]*RF*d0,RH*.5-o0[1]*RF*d0,d0,o0[3]*d0,o0[4]*d0],q1=[RW*.5+o1[0]*RF*d1,RH*.5-o1[1]*RF*d1,d1,o1[3]*d1,o1[4]*d1],q2=[RW*.5+o2[0]*RF*d2,RH*.5-o2[1]*RF*d2,d2,o2[3]*d2,o2[4]*d2];visible+=this.raster([q0,q1,q2],RW,RH,m,rr,gg,bb,fog,flat,mat);}
       }
     }
   };
   // Keep the tool responsive independently of world detail. At a stationary
   // viewpoint, only the expensive world/effects layer needs a 12–15 Hz refresh;
   // camera input continues to update world on every render immediately.
   const worldCadence=view.averageMs>32?.090:.066;
   const drawWorld=!view.toolActive||!same||time-(this.lastWorldDraw??-Infinity)>=worldCadence||!this.worldPixels;
   if(drawWorld){
   if(!cached){
     if(!this.worldPixels||this.worldPixels.length!==OW*OH){this.worldPixels=new Uint32Array(OW*OH);this.worldDepth=new Float32Array(OW*OH)}
     this.pix=this.worldPixels;this.depth=this.worldDepth;RW=OW;RH=OH;RF=WF;sx=RW/(2*RF);sy=RH/(2*RF);this.depth.fill(0);this.sky(view,p,RW,RH,RF);
     paint('pile');paint('static');
     this.worldKey=worldKey;this.worldTime=time;this.worldCamera={x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch};
   }
   this.pix=out;this.depth=outDepth;RW=w;RH=h;RF=f;sx=w/(2*f);sy=h/(2*f);
   const prior=this.worldCamera,world=this.worldPixels,zd=this.worldDepth;
   if(!cached||same){
    const mapKey=[w,h,OW,OH,WF,f].join(':');
    if(this.rayMapKey!==mapKey){this.rayMapKey=mapKey;this.rayX=new Int32Array(w);this.rayY=new Int32Array(h);let ratio=WF/f;for(let x=0;x<w;x++)this.rayX[x]=Math.max(0,Math.min(OW-1,(OW*.5+(x-w*.5+.5)*ratio)|0));for(let y=0;y<h;y++)this.rayY[y]=Math.max(0,Math.min(OH-1,(OH*.5+(y-h*.5+.5)*ratio)|0))*OW;}
    let Xs=this.rayX,Ys=this.rayY;
    for(let y=0,j=0;y<h;y++){let i=Ys[y];for(let x=0;x<w;x++,j++){let src=i+Xs[x];out[j]=world[src];outDepth[j]=zd[src]}}
   }else{
    // Correct ray-based depth-preserving reprojection for camera rotations.
    // Overscan covers the newly exposed edges. Pile changes invalidate immediately.
    function basis(y,p){let S=Math.sin(y),C=Math.cos(y),s=Math.sin(p),c=Math.cos(p);return [[C,0,-S],[-S*s,c,-C*s],[S*c,s,C*c]]}
    let cur=basis(p.yaw,p.pitch),prev=basis(prior.yaw,prior.pitch),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],m=prev.map(a=>cur.map(b=>dot(a,b)));
    let delta=[p.x-prior.x,p.y-prior.y,p.z-prior.z],offsetX=dot(delta,prev[0])*.075,offsetY=dot(delta,prev[1])*.075;
    for(let y=0;y<h;y++){let v=(h*.5-y-.5)/f,u0=(-w*.5+.5)/f,ox=m[0][0]*u0+m[0][1]*v+m[0][2]+offsetX,oy=m[1][0]*u0+m[1][1]*v+m[1][2]+offsetY,oz=m[2][0]*u0+m[2][1]*v+m[2][2],dx=m[0][0]/f,dy=m[1][0]/f,dz=m[2][0]/f,j=y*w;
      for(let x=0;x<w;x++,j++,ox+=dx,oy+=dy,oz+=dz){let Z=Math.max(.2,oz),X=Math.max(0,Math.min(OW-1,(OW*.5+ox*WF/Z)|0)),Y=Math.max(0,Math.min(OH-1,(OH*.5-oy*WF/Z)|0)),i=Y*OW+X;out[j]=world[i];outDepth[j]=zd[i]*Z}
    }
   }
   paint('helpers');paint('effects');this.ctx.putImageData(this.im,0,0);this.lastWorldDraw=time;} 
   // Render geometry to its own transparent real-time compositing layer. The browser can smooth shoulder motion even when the background is busy.
   let mesh=this.buffers.tool,signal=s.selected===6?Math.ceil((Hay.signal(s,p)/100)*6):0;
   if(this.lastRasterTool!==s.selected){this.poseRasterCache=new WeakMap();this.poseRasterCount=0;this.lastRasterTool=s.selected;}
   let priorPose=mesh&&!view.walking?this.poseRasterCache.get(mesh):null;
   if(priorPose&&priorPose.signal===signal){this.toolCtx.putImageData(priorPose.im,0,0);}
   else{
    this.pix=this.toolPixels;this.depth=this.toolDepth;RW=this.toolCanvas.width;RH=this.toolCanvas.height;RF=f*RW/w;sx=RW/(2*RF);sy=RH/(2*RF);this.pix.fill(0);paint('tool');
    this.toolCtx.putImageData(this.toolIm,0,0);
    if(mesh?.worker&&!view.walking){if(this.poseRasterCount>=28){this.poseRasterCache=new WeakMap();this.poseRasterCount=0}let im=this.toolCtx.createImageData(RW,RH);im.data.set(this.toolIm.data);this.poseRasterCache.set(mesh,{im,signal});this.poseRasterCount++}
    this.pix=out;this.depth=outDepth;
   }this.setToolActivity(view.toolActive,s.selected);this.triangles=ntri;this.visible=visible;
 }
 raster(v,w,h,levels,rr,gg,bb,fog,flat,mat){
  const A=v[0],B=v[1],C=v[2],x0=A[0],y0=A[1],x1=B[0],y1=B[1],x2=C[0],y2=C[1],det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
  if(Math.abs(det)<.46)return 0;
  let minX=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),maxX=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)-.5)),minY=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),maxY=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)-.5));
  if(minX>maxX||minY>maxY)return 0;const inv=1/det,dbdx=(y2-y0)*inv,dbdy=(x0-x2)*inv,dcdx=(y0-y1)*inv,dcdy=(x1-x0)*inv,d0=A[2],d1=B[2]-d0,d2=C[2]-d0,u0=A[3],u1=B[3]-u0,u2=C[3]-u0,v0=A[4],v1=B[4]-v0,v2=C[4]-v0;
  // Mip level based on triangle screen size/UV density and distance.
  let L=null;if(levels){let ar=Math.abs(det),d=Math.max(.01,(d0+B[2]+C[2])/3),uvArea=Math.abs((B[3]/B[2]-A[3]/d0)*(C[4]/C[2]-A[4]/d0)-(C[3]/C[2]-A[3]/d0)*(B[4]/B[2]-A[4]/d0));let mip=Hay.clamp(Math.floor(Math.log2(Math.max(1,levels[0].w*Math.sqrt(uvArea/Math.max(.5,ar))))),0,levels.length-1);L=levels[mip]}
  const out=this.pix,zbuf=this.depth,mulR=rr*(1-fog),mulG=gg*(1-fog),mulB=bb*(1-fog),fR=171*fog,fG=194*fog,fB=185*fog;
  for(let y=minY;y<=maxY;y++){let yy=y+.5-y0,xx=minX+.5-x0,b=dbdx*xx+dbdy*yy,c=dcdx*xx+dcdy*yy,idx=y*w+minX;
   for(let x=minX;x<=maxX;x++,idx++,b+=dbdx,c+=dcdx){if(b<-.001||c<-.001||b+c>1.001)continue;let d=d0+d1*b+d2*c;if(d<=zbuf[idx])continue;zbuf[idx]=d;
    if(L){let u=(u0+u1*b+u2*c)/d,v=(v0+v1*b+v2*c)/d,tx=(Math.floor(u*L.w)&L.mask),ty=(Math.floor(v*L.w)&L.mask),q=L.pixels[ty*L.w+tx],R=Math.min(255,(q&255)*mulR+fR)|0,G=Math.min(255,((q>>8)&255)*mulG+fG)|0,B=Math.min(255,((q>>16)&255)*mulB+fB)|0;out[idx]=0xff000000|B<<16|G<<8|R}else out[idx]=flat;
   }
  }return 1;
 }
 setToolActivity(active,tool){if(this.toolCanvas){this.toolCanvas.dataset.active=active?'1':'0';this.toolCanvas.dataset.tool=String(tool)}}
 dispose(){this.toolCanvas?.remove();this.rigWorker?.terminate();this.rigWorker=null;this.canvas.remove()}
}
