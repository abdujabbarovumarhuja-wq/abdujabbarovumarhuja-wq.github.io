// Pure visual pulsation. Never mutates the sun's collision radius, heat grid,
// physical contact coordinates or the deck. The cold surface has no pulse.
import {WALK_COLD_THRESHOLD} from './solar-walk-v5.js';
export const BREATH_PERIOD=7.4;
export const BREATH_OMEGA=Math.PI*2/BREATH_PERIOD;
export const BREATH_PHASES=Object.freeze([0,Math.PI*2/3,Math.PI*4/3]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function hotVisualStrength(cold){return 1-clamp((Number(cold)||0)/WALK_COLD_THRESHOLD,0,1);}
export function breathWaveWeights(t){
 const phase=(Number(t)||0)*BREATH_OMEGA;
 const inhale=.55+.45*Math.sin(phase);
 return BREATH_PHASES.map(p=>(.04+.14*(.5+.5*Math.sin(phase-p)))*(.70+.30*inhale));
}
// Broad pressure wave arcs, sampled in actual world-space, with slightly
// different local phase: the frozen boundary itself does not advect.
export function breathMaskPhase(x,y,z){
 return 33*x+19*y-27*z + .68*Math.sin(13*x-16*y+8*z);
}
export function breathMaskAlpha(hot,phase,layer){
 const g=Math.max(0,.5+.5*Math.sin(phase+BREATH_PHASES[layer]));
 return Math.round(255*.69*hot*g*g);
}
