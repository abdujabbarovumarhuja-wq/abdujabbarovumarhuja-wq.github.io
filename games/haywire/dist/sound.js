'use strict';
// Original procedural game sound effects. No recordings, music or external requests.
const FarmSound=(()=>{
 let graph=null,lastStep=0,randSeed=0xab1f23;
 function rng(){randSeed^=randSeed<<13;randSeed^=randSeed>>>17;randSeed^=randSeed<<5;return(randSeed>>>0)/4294967296}
 function init(ctx){if(graph?.ctx===ctx)return graph;try{
   const out=ctx.createGain();out.gain.value=.72;out.connect(ctx.destination);
   const size=Math.round(ctx.sampleRate*1.4),buf=ctx.createBuffer(1,size,ctx.sampleRate),x=buf.getChannelData(0);let old=0;for(let i=0;i<size;i++){let v=rng()*2-1;old=old*.92+v*.08;x[i]=v*.63+old*.37}
   const air=ctx.createBufferSource(),airFilter=ctx.createBiquadFilter(),airGain=ctx.createGain();air.buffer=buf;air.loop=true;airFilter.type='bandpass';airFilter.frequency.value=680;airFilter.Q.value=.75;airGain.gain.value=0;air.connect(airFilter);airFilter.connect(airGain);airGain.connect(out);air.start();
   const motor=ctx.createOscillator(),harmonic=ctx.createOscillator(),mGain=ctx.createGain(),hGain=ctx.createGain(),filter=ctx.createBiquadFilter();motor.type='triangle';harmonic.type='sine';filter.type='lowpass';filter.frequency.value=700;mGain.gain.value=0;hGain.gain.value=0;motor.connect(filter);filter.connect(mGain);mGain.connect(out);harmonic.connect(hGain);hGain.connect(out);motor.start();harmonic.start();
   graph={ctx,out,buf,airFilter,airGain,motor,harmonic,mGain,hGain,filter};return graph
  }catch{return null}}
 function hit(ctx,k,scale=1,foot=false){if(!ctx||ctx.state!=='running')return;let q=init(ctx);if(!q)return;try{
   let now=ctx.currentTime,dur=foot?.13:[.15,.19,.18,.12,.16,.14,.07][k]||.12,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
   source.buffer=q.buf;source.playbackRate.value=.75+rng()*.7;filter.type=foot?'lowpass':'bandpass';filter.frequency.value=foot?480:[1260,770,1850,1100,540,380,1650][k];filter.Q.value=foot?.65:.95;
   g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime((foot?.075:.105)*Math.min(1,scale),now+.017);g.gain.exponentialRampToValueAtTime(.0001,now+dur);
   source.connect(filter);filter.connect(g);g.connect(q.out);source.start(now,rng()*.65,dur+.04);source.stop(now+dur+.04);
   if(foot||[1,4,5].includes(k)){let o=ctx.createOscillator(),a=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(foot?89:k===1?132:64,now);o.frequency.exponentialRampToValueAtTime(foot?51:38,now+.09);a.gain.setValueAtTime(.032,now);a.gain.exponentialRampToValueAtTime(.0001,now+.12);o.connect(a);a.connect(q.out);o.start(now);o.stop(now+.13)}
  }catch{}}
 function update(ctx,{tool=0,active=false,walking=false,breeze=false,paused=false,enabled=true,elapsed=0}={}){
   if(!ctx||ctx.state!=='running')return;let q=init(ctx);if(!q)return;const now=ctx.currentTime,live=!paused&&enabled,drive=live&&active&&tool>=2&&tool<=5;
   let g=[0,0,.009,.032,.028,.035,0][tool]||0,f=[0,0,148,295,88,62,0][tool]||90,air=live?(drive?.032:breeze?.008:.0025):0;let smooth=(a,v,t=.09)=>a.setTargetAtTime(v,now,t);
   smooth(q.mGain.gain,drive?g:0);smooth(q.hGain.gain,drive?g*.42:0);smooth(q.motor.frequency,f+(drive?Math.sin(elapsed*5)*2:0));smooth(q.harmonic.frequency,tool===3?f*2.04:f*1.82);smooth(q.filter.frequency,tool===3?1450:550);smooth(q.airGain.gain,air);smooth(q.airFilter.frequency,drive?(tool===3?1120:390):710);
   if(live&&walking&&elapsed-lastStep>.32){lastStep=elapsed;hit(ctx,0,.85,true)}
 }
 return{hit,update};
})();
