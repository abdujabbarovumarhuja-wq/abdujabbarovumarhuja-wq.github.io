import {terrainHeight,WORLD_SPAN} from './sim.mjs';
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const wrap=x=>((x+WORLD_SPAN/2)%WORLD_SPAN+WORLD_SPAN)%WORLD_SPAN-WORLD_SPAN/2;
export const dist=(x,z,xx=0,zz=0)=>Math.hypot(wrap(x-xx),wrap(z-zz));
export const onDock=(x,z)=>dist(x,z)<6.8;
export function playerEye(x,z,level){return Math.max(level,terrainHeight(x,z))+1.8+(onDock(x,z)?.52:0)}
const REACH=[16,24,29,36,48,60,70,85,105,150];
export function intakeAt(player,level,tier){
 const {x,z,yaw,pitch}=player;
 if(!Number.isFinite(level)||pitch>=-.018)return null;
 const eye=playerEye(x,z,level),delta=eye-level;
 const flat=delta/Math.max(.001,Math.tan(-pitch)); 
 if(flat>REACH[Math.max(0,Math.min(9,tier))])return null;
 const tx=wrap(x+Math.sin(yaw)*flat),tz=wrap(z+Math.cos(yaw)*flat);
 if(onDock(tx,tz)||terrainHeight(tx,tz)>=level-.045)return null;
 // Block a visible underwater target hidden behind a nearer dry ridge.
 for(let d=1.5;d<flat-0.5;d+=1.5){
   const h=eye-d*Math.tan(-pitch),xx=wrap(x+Math.sin(yaw)*d),zz=wrap(z+Math.cos(yaw)*d);
   if(terrainHeight(xx,zz)>h-.02)return null;
 }
 return {x:tx,y:level,z:tz,distance:flat};
}
export function movePlayer(s,forward,right,dt,level,sprint=false){
 const mag=Math.hypot(forward,right);if(mag<.001)return;
 const wet=terrainHeight(s.x,s.z)<level-.2;
 const speed=(wet?9.5:5.8)*(sprint?1.55:1)*Math.min(1,mag);
 const f=forward/mag,r=right/mag;
 const dx=(Math.sin(s.yaw)*f-Math.cos(s.yaw)*r)*speed*dt;
 const dz=(Math.cos(s.yaw)*f+Math.sin(s.yaw)*r)*speed*dt;
 s.x=wrap(s.x+dx);s.z=wrap(s.z+dz);
}
