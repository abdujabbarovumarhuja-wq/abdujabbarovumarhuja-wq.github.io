// Synthesized original environmental effects; no samples, licensed music, or external fetch.
export class SolarAudio {
  constructor(){ this.ctx=null; this.muted=false; this.last=0; this.level=0; this.nodes=[]; this.crackle=0; }
  async unlock(){
    if (this.ctx){if(this.ctx.state==='suspended')try{await this.ctx.resume()}catch{};return;}
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    try{
      const c=this.ctx=new C();
      this.master=c.createGain();this.master.gain.value=this.muted?0:0.38;
      this.compressor=c.createDynamicsCompressor();this.compressor.threshold.value=-18;this.compressor.ratio.value=3;
      this.master.connect(this.compressor).connect(c.destination);
      const len=c.sampleRate*4,b=c.createBuffer(1,len,c.sampleRate), a=b.getChannelData(0);
      let brown=0, seed=137; for(let i=0;i<len;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0; const w=(seed/4294967296)*2-1; brown=(brown+w*.025)/1.025;a[i]=brown*4+w*.08;}
      this.noise=b;
      const n=c.createBufferSource();n.buffer=b;n.loop=true;
      const lo=c.createBiquadFilter();lo.type='lowpass';lo.frequency.value=124;
      this.rumbleGain=c.createGain();this.rumbleGain.gain.value=.22;
      n.connect(lo).connect(this.rumbleGain).connect(this.master);n.start();this.nodes.push(n);
      const wind=c.createBufferSource();wind.buffer=b;wind.loop=true;
      this.windFilter=c.createBiquadFilter();this.windFilter.type='bandpass';this.windFilter.frequency.value=740;this.windFilter.Q.value=.35;
      this.windGain=c.createGain();this.windGain.gain.value=.09;
      wind.connect(this.windFilter).connect(this.windGain).connect(this.master);wind.start(.0,1.4);this.nodes.push(wind);
      const hum=c.createOscillator();hum.type='sine';hum.frequency.value=47;
      this.humGain=c.createGain();this.humGain.gain.value=0;hum.connect(this.humGain).connect(this.master);hum.start();this.nodes.push(hum);
      if(c.state==='suspended')await c.resume();
    } catch {this.ctx=null;}
  }
  setMuted(value){this.muted=!!value;if(this.ctx&&this.master)this.master.gain.setTargetAtTime(this.muted?0:.38,this.ctx.currentTime,.065);}
  update(dt,s={}){
    if(!this.ctx||!this.master)return;
    const t=this.ctx.currentTime, h=Math.max(0,Math.min(1,Number(s.heat||0)/100)),p=Math.max(0,Math.min(1,Number(s.progress||0)/100));
    const live=s.active===false?.2:1, base=s.nearBase?1:0;
    this.rumbleGain.gain.setTargetAtTime((.15+.17*h)*(1-.70*p)*live,t,.65);
    this.windGain.gain.setTargetAtTime((.09+.13*h-.035*p)*live,t,.45);
    this.windFilter.frequency.setTargetAtTime(520+630*h+90*(Number(s.sector)||0),t,.8);
    this.humGain.gain.setTargetAtTime(base*.045*live,t,.25);
    this.crackle+=Math.max(0,Math.min(.1,dt||0));
    if(this.crackle>1.8-1.1*h && live>.5){this.crackle=0;if(Math.random()>.2+.6*p)this.noiseCue(350+Math.random()*1200,.045+Math.random()*.04,.028+.05*h);}
  }
  tone(freq,end,duration,amp,type='sine',delay=0){
    const c=this.ctx;if(!c||this.muted||c.state!=='running')return;const t=c.currentTime+delay;
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(this.master);o.start(t);o.stop(t+duration+.01);
  }
  noiseCue(freq,duration,amp){
    const c=this.ctx;if(!c||!this.noise||this.muted||c.state!=='running')return;const t=c.currentTime;
    const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    n.buffer=this.noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=.45;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    n.connect(f).connect(g).connect(this.master);n.start(t,Math.random()*2,duration+.015);
  }
  cue(type){
    if(!this.ctx||this.muted)return;const x=String(type??'').toLowerCase();
    if(/purchas|upgrade|equip/.test(x)){this.tone(440,660,.14,.07);this.tone(740,990,.18,.045,'sine',.11);}
    else if(/sector|stage|finish|complete|frozen|clear/.test(x)){this.tone(220,330,.35,.09);this.tone(440,660,.55,.06,'sine',.16);this.noiseCue(1000,.7,.04);}
    else if(/rescue|overheat|danger/.test(x)){for(let i=0;i<3;i++)this.tone(390,270,.16,.07,'triangle',i*.18);}
    else if(/refill/.test(x)){this.noiseCue(710,.45,.095);this.tone(140,270,.33,.05);}
    else if(/click|open|close|ui|travel/.test(x))this.tone(260,390,.09,.035,'triangle');
  }
  dispose(){for(const n of this.nodes)try{n.stop()}catch{};this.nodes=[];if(this.ctx)try{this.ctx.close().catch(()=>{})}catch{};this.ctx=null;}
}
