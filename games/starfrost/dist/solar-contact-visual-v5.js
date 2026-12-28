// Visual-only frost morphology, rigorously clipped to the actual contacted
// numerical cell. Never modifies gameplay, cell ownership or contact amount.
import { GRID_W, GRID_H, cellIndex } from './sim-v5.js';
import { WALK_COLD_THRESHOLD } from './solar-walk-v5.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>((x%1)+1)%1;
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function hash(i,j,s){let n=(Math.imul(i|0,374761393)+Math.imul(j|0,668265263)+Math.imul(s|0,1274126177))|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function noise(x,y,seed){const i=Math.floor(x),j=Math.floor(y),a=ease(0,1,x-i),b=ease(0,1,y-j),n00=hash(i,j,seed),n10=hash(i+1,j,seed),n01=hash(i,j+1,seed),n11=hash(i+1,j+1,seed);return (n00+(n10-n00)*a)*(1-b)+(n01+(n11-n01)*a)*b;}
export class ContactVisual {
 constructor(){this.anchors=new Map();}
 clear(){this.anchors.clear();}
 record(u,v,amount=1){
  const k=cellIndex(u,v);if(k<0||!(Number(amount)>0))return -1;
  const i=k%GRID_W,j=Math.floor(k/GRID_W),fx=clamp(wrap(u)*GRID_W-i,0,1),fy=clamp(v*GRID_H-j,0,1),a={x:fx,y:fy};
  let list=this.anchors.get(k);if(!list){list=[];this.anchors.set(k,list);}
  // A short list of actual localized drop coordinates. Closely neighboring
  // drops merge into a stable center; no anchor is invented outside this cell.
  const near=list.find(p=>Math.hypot(p.x-fx,p.y-fy)<.12);
  if(near){near.x=near.x*.78+fx*.22;near.y=near.y*.78+fy*.22;}
  else if(list.length<7)list.push(a);else{let idx=0,best=Infinity;for(let i=0;i<list.length;i++){let d=Math.hypot(list[i].x-fx,list[i].y-fy);if(d<best){best=d;idx=i;}}list[idx].x=(list[idx].x+fx)*.5;list[idx].y=(list[idx].y+fy)*.5;}
  return k;
 }
 style(cold,i,j,fx,fy,field){
  // Absolute invariant: no touched-cell mask contributes ANY color to an
  // untouched cell. No interpolation across grid/longitude boundaries.
  cold=Number(cold)||0;if(cold<=0)return {mix:0,shade:1};
  fx=clamp(fx,0,1);fy=clamp(fy,0,1);const k=j*GRID_W+i,base=Math.pow(clamp(cold/WALK_COLD_THRESHOLD,0,1),.52);
  const left=field?.[j*GRID_W+(i+GRID_W-1)%GRID_W]||0,right=field?.[j*GRID_W+(i+1)%GRID_W]||0;
  const down=j>0?(field?.[(j-1)*GRID_W+i]||0):cold,up=j+1<GRID_H?(field?.[(j+1)*GRID_W+i]||0):cold;
  if(cold>=WALK_COLD_THRESHOLD-1e-7&&[left,right,down,up].every(c=>c>=WALK_COLD_THRESHOLD-1e-7))return {mix:1,shade:1};
  const irregular=noise(fx*5+i*3,fy*5+j*3,71),fine=noise(fx*13+i*7,fy*13+j*7,139);
  let nearest=Infinity,list=this.anchors.get(k);
  if(list?.length){for(const a of list)nearest=Math.min(nearest,Math.hypot(fx-a.x,fy-a.y));}
  else nearest=Math.hypot(fx-(.35+.30*hash(i,j,41)),fy-(.35+.30*hash(i,j,59)));
  // Physical impact footprints grow within numerical cell. At safe heat
  // threshold the interior always reads as frozen, not bright orange.
  const radius=.19+base*.79,dist=nearest+(irregular-.5)*.24+(fine-.5)*.055;
  const contact=(1-ease(radius-.12,radius+.13,dist)),anchor=1-ease(.03,.18,nearest);
  // Exposed perimeter softens INSIDE the touched cell. Independent side
  // widths vary along the edge, creating non-square scallops without ever
  // altering a neighboring untouched cell. Width .08–.19 cell units.
  const width=(along,side)=>.08+.11*clamp((noise(along*6+i*3+side*13,j*5+side*17,83+side*11)-.5)*1.5+.5,0,1);
  const wl=width(fy,0),wr=width(fy,1),wd=width(fx,2),wu=width(fx,3);
  const taper=(d,w)=>ease(.038+w*.34,w,d);
  let edge=1;
  if(left<=0)edge=Math.min(edge,taper(fx,wl));
  if(right<=0)edge=Math.min(edge,taper(1-fx,wr));
  if(down<=0)edge=Math.min(edge,taper(fy,wd));
  if(up<=0)edge=Math.min(edge,taper(1-fy,wu));
  // Rounded corners where two exposed edges meet. On a joined side neither
  // the edge taper nor the corner clipping is applied.
  const round=(a,b,wa,wb)=>{const r=.285+.045*irregular,x=Math.max(0,r-a),y=Math.max(0,r-b);return 1-ease(r*.55,r*.98,Math.hypot(x,y));};
  if(left<=0&&down<=0)edge=Math.min(edge,round(fx,fy,wl,wd));
  if(right<=0&&down<=0)edge=Math.min(edge,round(1-fx,fy,wr,wd));
  if(left<=0&&up<=0)edge=Math.min(edge,round(fx,1-fy,wl,wu));
  if(right<=0&&up<=0)edge=Math.min(edge,round(1-fx,1-fy,wr,wu));
  const coverage=Math.max(contact,anchor*.90,ease(.64,1,base)*.98);
  // Actual impact anchors determine where the frost first appears. The
  // narrow exposed perimeter still fades, even for hits right at the edge.
  let mix=base*Math.max(coverage,anchor*.92)*edge;
  if(cold>=WALK_COLD_THRESHOLD-1e-7)mix=edge;
  // At a boundary between two actually contacted cells, soften differences
  // in their cooling intensity inside each cell. Both sides share a common
  // boundary strength, without sending any tint into an unhit cell.
  for(const [neighbor,d] of [[left,fx],[right,1-fx],[down,fy],[up,1-fy]])if(neighbor>0){const other=Math.pow(clamp(neighbor/WALK_COLD_THRESHOLD,0,1),.52),join=1-ease(.01,.15,d);mix=mix+(edge*(base+other)*.5-mix)*join;}
  // Charcoal roughness peaks only in the partially cooled transition; at
  // the outermost edge shade=1, making unhit-side color identical to hot.
  const band=4*edge*(1-edge),shade=1-base*band*(.24+.11*fine);
  return {mix:clamp(mix,0,1),shade:clamp(shade,.60,1)};
 }
}
