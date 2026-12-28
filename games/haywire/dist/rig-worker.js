'use strict';
// The compatibility renderer samples real articulated geometry away from the
// main UI thread. Never a bitmap/sprite; deterministic packed XYZ/UV triangles.
// Hardware renderer still evaluates high-detail live geometry independently.
importScripts('models.js?v=8');
let revision=0;
const C=s=>{if(Array.isArray(s))return s.map(n=>n/255);s=s.replace('#','');if(s.length===3)s=s.split('').map(n=>n+n).join('');return[parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255]};
function frame(request,job){
 let {tool,aspect,signal,id}=request,faces=[];
 FarmModels.tool(tool,job.time,job.active,(v,color,mat,light,group,cull,meta)=>{
  const points=v.map(q=>{let x=q[0]+(aspect-1.78)*q[2]*.45,y=q[1]-Math.max(0,1.25-aspect)*q[2]*.21;if(tool===3){x=.90*x+.075*q[2];y=.90*y-.045*q[2]}if(aspect<1.05){const narrow=Math.min(1,(1.05-aspect)/.52);if(tool===1||tool===2||tool===6)x+=.23*narrow*q[2];if(tool===4||tool===5){x=x*(1-.20*narrow)+.11*narrow*q[2];y=y*(1-.18*narrow)-.025*narrow*q[2]}}return[x,y,q[2]]});faces.push({v:points,color,mat,light,cull,uv:meta?.uv,part:meta?.part});
 },{lowDetail:true,moving:false,equipAge:job.equip??1,activeAge:job.active?job.time+FarmModels.toolPeriods[tool]:0,turn:0,signal,aspect});
 let count=0;for(let f of faces)count+=Math.max(0,f.v.length-2);
 const a=new Float32Array(count*30),flags=new Uint8Array(count),signalBars=[];let i=0,n=0;
 for(let f of faces){let rgb=C(f.color),m=f.mat??-1,l=f.light??1,start=i,signalMatch=f.part?.match(/^detector\.signal\.(\d+)(?:\.|$)/);for(let j=1;j<f.v.length-1;j++){flags[n++]=f.cull?1:0;for(let k of [0,j,j+1]){let p=f.v[k],uv=f.uv?.[k]||[0,0];a[i++]=p[0];a[i++]=p[1];a[i++]=p[2];a[i++]=uv[0];a[i++]=uv[1];a[i++]=m;a[i++]=rgb[0];a[i++]=rgb[1];a[i++]=rgb[2];a[i++]=l;}}if(signalMatch)signalBars.push([+signalMatch[1],start,i]);}
 postMessage({id,key:job.key,buffer:a.buffer,flags:flags.buffer,count:count*3,signalBars},[a.buffer,flags.buffer]);
}
onmessage=e=>{let request=e.data;if(request?.type!=='prepare')return;let version=++revision,period=FarmModels.toolPeriods[request.tool]||1;
 let jobs=[{key:'1:0',time:0,active:true},{key:'1:3',time:period*3/12,active:true},{key:'1:6',time:period*6/12,active:true},{key:'1:9',time:period*9/12,active:true},{key:'0:0',time:0,active:false}];
 for(let i of [1,4,7,10,2,5,8,11])jobs.push({key:'1:'+i,time:period*i/12,active:true});for(let i=1;i<7;i++)jobs.push({key:'0:'+i,time:2*i/7,active:false});
 for(let i=0;i<4;i++)jobs.push({key:'e:'+i,time:0,active:false,equip:i*.14});
 let pos=0;function loop(){if(version!==revision||pos>=jobs.length)return;try{frame(request,jobs[pos++])}catch(err){postMessage({id:request.id,error:String(err)});return}setTimeout(loop,4)}loop();
};
