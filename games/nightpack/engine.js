/* Midnight market • deterministic, offline inventory combat
 * No DOM, clock or network dependencies in battles. Public API: PackEngine.
 * Board coords integer 0..4, origin top-left, r = clockwise quarter-turns.
 * Time in seconds; internally battles are simulated in 0.1 s steps.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PackEngine = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const SIZE = 5, COST = 2, HEARTS = 3, GOAL = 10, BASE_HP = 70;
  const ITEMS = {};
  function def(id, name, enName, kind, price, w, h, cd, bonus, desc, enDesc) {
    const shape = Array.from({ length: w*h }, (_,i) => Object.freeze([i%w, Math.floor(i/w)]));
    ITEMS[id] = Object.freeze({id,name,enName,kind,price,w,h,cd,shape:Object.freeze(shape),
      damage:0, stamina:0, armor:0, hp:0, heal:0, poison:0, energy:0, initial:0, ...bonus, desc, enDesc});
  }
  def('sword','Меч','Sword','weapon',5,1,3,2,{damage:6, stamina:1.5},
    '6 урона раз в 2 с. Расход: 1,5 энергии.', '6 damage every 2s. Costs 1.5 energy.');
  def('dagger','Кинжал','Dagger','weapon',4,1,2,1.3,{damage:3, stamina:1.1},
    '3 урона раз в 1,3 с. Расход: 1,1 энергии.', '3 damage every 1.3s. Costs 1.1 energy.');
  def('bow','Лук','Bow','weapon',6,2,3,2.8,{damage:15,stamina:1.8},
    '15 урона раз в 2,8 с. Расход: 1,8 энергии.', '15 damage every 2.8s. Costs 1.8 energy.');
  def('shield','Щит','Shield','defense',4,2,2,3.5,{initial:3,hp:10,armor:5},
    '3 брони на старте, ещё 5 каждые 3,5 с.', '3 starting armor, then +5 every 3.5s.');
  def('helm','Шлем','Helm','defense',3,2,1,0,{initial:10,hp:4},
    '10 брони в начале боя. Яд обходит её.', 'Start with 10 armor. Poison bypasses it.');
  def('armor','Доспех','Plate','defense',6,2,3,4.5,{initial:12,hp:16,armor:8},
    '12 брони на старте, ещё 8 каждые 4,5 с.', '12 starting armor, then +8 every 4.5s.');
  def('apple','Яблоко','Apple','supply',2,1,1,4,{heal:5},
    'Восстанавливает 5 здоровья раз в 4 с.', 'Restore 5 health every 4s.');
  def('banana','Банан','Banana','supply',3,2,1,3,{energy:2},
    'Возвращает 2 энергии раз в 3 с.', 'Restore 2 energy every 3s.');
  def('poison','Яд','Venom','supply',4,1,2,3,{poison:1},
    'Раз в 3 с: +1 яд врагу. Каждые 2 с весь яд наносит урон сквозь броню.', 'Add 1 poison every 3s. All poison damages health through armor every 2s.');
  def('stone','Точило','Whetstone','mod',3,1,1,0,{},
    '+2 к урону каждого оружия слева или справа.', '+2 damage to each weapon on its left or right.');
  def('rune','Руна','Rune','mod',4,1,1,0,{},
    'Соседям по стороне: −20% времени перезарядки. Максимум −40%.', 'Edge neighbors: −20% cooldown, up to −40%.');
  def('crystal','Кристалл','Crystal','mod',3,1,1,0,{},
    '+6 брони на старте за каждый соседний предмет защиты по стороне.', '+6 starting armor for each adjacent defensive item.');
  Object.freeze(ITEMS);
  const ids = Object.keys(ITEMS);
  const validId = id => typeof id === 'string' && Object.hasOwn(ITEMS,id);
  const validRot = r => Number.isInteger(r) && r >= 0 && r <= 3;
  const onBoard = v => Number.isInteger(v) && v >= 0 && v < SIZE;
  const round1 = x=>Math.round(x*10)/10;
  function cells(id,x=0,y=0,r=0) {
    if (!validId(id) || !validRot(r) || !Number.isInteger(x) || !Number.isInteger(y)) return [];
    const {shape,w,h} = ITEMS[id];
    return shape.map(([a,b]) => {
      if (r===1) return [x+h-1-b,y+a];
      if (r===2) return [x+w-1-a,y+h-1-b];
      if (r===3) return [x+b,y+w-1-a];
      return [x+a,y+b];
    });
  }
  function occupies(p) { return cells(p.id,p.x,p.y,p.r); }
  function canPlace(board,id,x,y,r=0,ignoreUid) {
    if(!Array.isArray(board) || !onBoard(x) || !onBoard(y) || !validId(id) || !validRot(r)) return false;
    const tiles = cells(id,x,y,r);
    if (tiles.some(([a,b]) => !onBoard(a) || !onBoard(b))) return false;
    const occupied = new Set();
    for(const p of board) {
      if(ignoreUid!=null && p.uid===ignoreUid) continue;
      for(const [a,b] of occupies(p)) occupied.add(a+b*SIZE);
    }
    return tiles.every(([a,b])=>!occupied.has(a+b*SIZE));
  }
  function findSpace(board,id,r=0,ignoreUid) {
    if(!validId(id)||!validRot(r))return null;
    for(const rot of ITEMS[id].w===ITEMS[id].h ? [r] : [r,(r+1)%4])
      for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++)
        if(canPlace(board,id,x,y,rot,ignoreUid)) return {x,y,r:rot};
    return null;
  }
  function sale(id,star=false) { return validId(id) ? Math.floor(ITEMS[id].price/2)*(star?2:1) : 0; }
  function canFight(s) {
    return !!s && !s.done && Array.isArray(s.board) &&
      s.board.some(p=>validId(p.id) && ITEMS[p.id].kind==='weapon');
  }
  function buy(s,i,x,y,r=0) {
    if (!s||s.done|| !Number.isInteger(i)||i<0||i>=4||!validId(s.shop[i])) return null;
    const id=s.shop[i];
    if(s.gold<ITEMS[id].price) return null;
    if(x===undefined && y===undefined){
      const place=findSpace(s.board,id,r);
      if(!place)return null;
      ({x,y,r}=place);
    }
    if(!canPlace(s.board,id,x,y,r))return null;
    const item={uid:'p'+s.next++,id,x,y,r};
    s.board.push(item);s.shop[i]=null;s.gold-=ITEMS[id].price;
    return item;
  }
  function move(s,uid,x,y,r) {
    if(!s||s.done)return false;
    const item=s.board.find(p=>p.uid===uid);
    if(!item)return false;
    if(r===undefined)r=item.r;
    if(!canPlace(s.board,item.id,x,y,r,uid))return false;
    Object.assign(item,{x,y,r});
    return true;
  }
  function sell(s,uid) {
    if(!s||s.done)return false;
    const i=s.board.findIndex(p=>p.uid===uid);
    if(i===-1)return false;
    const item=s.board[i];
    if(ITEMS[item.id].kind==='weapon' && !s.board.some(p=>p.uid!==uid && ITEMS[p.id].kind==='weapon'))return false;
    s.gold+=sale(item.id,item.star);s.board.splice(i,1);return true;
  }
  // Stateless streams: looking at fights, browsing the shop and rearranging 
  // a bag never change a future opponent or eat a random number.
  function randomFor(seed,round,roll,salt) {
    let t=(seed^Math.imul(round,0x9e3779b1)^Math.imul(roll,0x7f4a7c15)^salt)>>>0;
    return ()=>{
      t=(t+0x6D2B79F5)>>>0;
      let z=Math.imul(t^(t>>>15),1|t);
      z^=z+Math.imul(z^(z>>>7),61|z);
      return ((z^(z>>>14))>>>0)/4294967296;
    };
  }
  function draw(seed,round,roll) {
    if(round===1 && roll===0)return ['stone','shield','dagger','apple'];
    const rand=randomFor(seed,round,roll,0xafe69294);
    const options=ids.slice(), offers=[];
    function choose(arr) {
      const id=arr[Math.floor(rand()*arr.length)];
      offers.push(id);options.splice(options.indexOf(id),1);
    }
    choose(['sword','dagger','bow']);
    choose(['shield','helm','armor','apple']);
    choose(['poison','stone','banana','rune','crystal']);
    choose(options);
    return offers;
  }
  function stock(seed,round,roll) {
    let offers=draw(seed,round,0);
    for(let k=1;k<=roll;k++){
      const next=draw(seed,round,k);
      if(next.every(id=>offers.includes(id))) {
        // Keep the three category slots. The wildcard guarantees a new option.
        const fresh=ids.filter(id=>!offers.includes(id));
        next[3]=fresh[(seed+round+k)%fresh.length];
      }
      offers=next;
    }
    return offers;
  }
  function reroll(s) {
    if(!s||s.done||s.gold<COST)return false;
    s.gold-=COST;
    s.shop=stock(s.seed,s.round,++s.roll);
    return true;
  }


  function boardMap(board) {
    const matrix=new Array(SIZE*SIZE).fill(null);
    for(const p of board)for(const [x,y] of occupies(p))matrix[x+y*SIZE]=p;
    return matrix;
  }
  function neighbors(matrix,p,horizontal=false) {
    const found=new Set(), d=horizontal?[[-1,0],[1,0]]:[[-1,0],[1,0],[0,-1],[0,1]];
    for(const [x,y] of occupies(p))for(const [dx,dy] of d) {
      const a=x+dx,b=y+dy;
      if(onBoard(a)&&onBoard(b)){
        const q=matrix[a+b*SIZE]; if(q && q.uid!==p.uid)found.add(q);
      }
    }
    return found;
  }
  function fusions(board) {
    const used=new Set(), pairs=[],matrix=boardMap(board);
    for(const p of board) {
      if(used.has(p.uid)||p.star||ITEMS[p.id].kind==='mod')continue;
      for(const q of neighbors(matrix,p)) {
        if(q.id===p.id && !used.has(q.uid) && !q.star) {
          used.add(q.uid);used.add(p.uid);pairs.push([p.uid,q.uid]);break;
        }
      }
    }
    return pairs;
  }
  // The same formula applies to any legal player or rival board, at every round.
  function stats(board) {
    const items=Object.create(null),links=[],matrix=boardMap(board);
    let armor=0, gearHp=0;
    for(const p of board) {
      const d=ITEMS[p.id], boost=!!p.star&&d.kind!=='mod';
      const row=items[p.uid]={id:p.id,cd:d.cd,stamina:d.stamina,buffs:[],enBuffs:[]};
      for(const key of ['damage','heal','initial','armor','energy','poison'])row[key]=boost?Math.ceil(d[key]*1.8):d[key];
      // A star combines two items without sacrificing either item's HP.
      // Armor, healing and other active effects retain their old ×1.8 rule.
      row.hp = d.hp * (boost ? 2 : 1);
      if(boost){
        row.buffs.push('★ Базовая сила ×1,8 с округлением вверх');
        row.enBuffs.push('★ Base power ×1.8, rounded up');
        if(row.hp){
          row.buffs.push('★ Бонус здоровья ×2');
          row.enBuffs.push('★ Health bonus ×2');
        }
      }
    }
    for(const p of board) {
      if(ITEMS[p.id].kind!=='mod')continue;
      for(const q of neighbors(matrix,p,p.id==='stone')) {
        const a=items[q.uid],base=ITEMS[q.id];
        let text,enText;
        if(p.id==='stone' && base.kind==='weapon') {
          a.damage+=2; text='+2 урона';enText='+2 damage';
        } else if(p.id==='rune' && base.cd>0 && (a.haste||0)<2) {
          a.haste=(a.haste||0)+1;
          a.cd=round1(base.cd*(1-.2*a.haste));
          text='−20% перезарядки';enText='−20% cooldown';
        } else if(p.id==='crystal' && base.kind==='defense') {
          a.initial+=6;text='+6 брони';enText='+6 armor';
        } else continue;
        a.buffs.push(ITEMS[p.id].name+': '+text);
        a.enBuffs.push(ITEMS[p.id].enName+': '+enText);
        links.push({from:p.uid,to:q.uid,text,enText});
      }
    }
    for(const p of board){armor+=items[p.uid].initial;gearHp+=items[p.uid].hp;}
    return {maxHp:BASE_HP+gearHp,baseHp:BASE_HP,gearHp,maxStamina:5,regen:1,armor,links,items};
  }
  const RIVALS = [
    ['cat','Никс','Nix','Кошка-травница','Herbalist Cat'],
    ['hare','Тик','Tick','Заяц-гонец','Courier Hare'],
    ['badger','Бруно','Bruno','Барсук-страж','Guardian Badger'],
    ['owl','Ива','Ivy','Сова-чародейка','Mystic Owl']
  ];

  // Each competitor occupies a legal 5×5 bag. Later rounds add gear and,
  // eventually, visible gold-star upgrades. No hidden stat multipliers.
  const LOADOUTS=[
    // type, grid x/y, rotation, first round, first upgraded round
    [ // Nix: poison builds up, especially dangerous in long battles.
      ['sword',2,0,0,2],['poison',1,1,0,2,7],['stone',1,0,0,2],
      ['apple',3,0,0,3,9],['helm',3,1,0,3],['dagger',0,0,0,4],
      ['banana',3,4,0,5],['shield',0,3,0,6],['rune',0,2,0,8],
      ['poison',4,2,0,9],['apple',4,0,0,10],['crystal',2,3,0,10]
    ],[ // Tick: lots of attacks but limited armor.
      ['dagger',0,0,0,2,9],['dagger',2,0,0,2],['banana',3,0,0,2,8],
      ['stone',1,0,0,3],['helm',3,1,0,3],['shield',3,2,0,4],
      ['rune',1,1,0,5],['apple',1,2,0,6],['sword',0,2,0,7],
      ['stone',1,3,0,8],['helm',3,4,0,10],
    ],[ // Bruno: defensive attrition.
      ['sword',2,1,0,2],['shield',0,0,0,2,9],['helm',3,1,0,2],
      ['stone',1,2,0,3],['apple',2,4,0,3,8],['poison',0,2,0,4],
      ['armor',3,2,0,5],['crystal',2,0,0,6],['banana',3,0,0,8],
      ['dagger',1,3,0,7],['rune',0,4,0,10]
    ],[ // Ivy: accelerated bows supported by energy.
      ['bow',0,0,0,2],['helm',0,3,0,2,9],['apple',2,3,0,2,8],
      ['stone',2,1,0,3],['shield',3,3,0,3,10],['rune',2,2,0,5],
      ['banana',0,4,0,4],['bow',3,0,0,6],['stone',2,0,0,8],
      ['crystal',2,4,0,7],
    ]
  ];
  function enemyFor(seed,round) {
    const idx=round===1?0:(round-2+(seed%4))%4;
    const [id,name,enName,title,enTitle]=RIVALS[idx];
    const board=round===1 ? [{id:'sword',x:2,y:1,r:0,uid:'e0'},{id:'helm',x:0,y:0,r:0,uid:'e1'}]
      : LOADOUTS[idx].filter(p=>p[4]<=Math.min(10,round)).map(([key,x,y,r,_,star],i)=>{
        const w=r%2?ITEMS[key].h:ITEMS[key].w;
        const h=r%2?ITEMS[key].w:ITEMS[key].h;
        // Reflections keep horizontal stone links valid.
        return {id:key,uid:'e'+i,x:(seed&8)?SIZE-x-w:x,y:(seed&16)?SIZE-y-h:y,r,...(star<=round?{star:true}:{})};
      });
    return {id,name,enName,title,enTitle,board};
  }
  function newRun(seed) {
    if(!Number.isFinite(seed))seed=Math.floor(Math.random()*4294967296);
    seed=seed>>>0;
    return {v:1,seed,round:1,wins:0,hearts:HEARTS,gold:10,roll:0,next:1,
      board:[{uid:'p0',id:'sword',x:2,y:1,r:0}], shop:stock(seed,1,0), enemy:enemyFor(seed,1),done:false};
  }


  function fightKey(s) {
    return JSON.stringify(['gear-hp/v1',s.seed,s.round,s.wins,s.hearts,s.gold,s.roll,s.next,s.shop,
      s.board.map(p=>[p.uid,p.id,p.x,p.y,p.r,!!p.star]),
      s.enemy.board.map(p=>[p.uid,p.id,p.x,p.y,p.r,!!p.star])]);
  }
  function fight(s) {
    if(!canFight(s))return null;
    const boards=[s.board,s.enemy.board], sheets=boards.map(board=>stats(board));
    const actors=sheets.map(st=>({hp:st.maxHp,maxHp:st.maxHp,armor:st.armor,
      stamina:st.maxStamina,maxStamina:st.maxStamina,poison:0}));
    const snapshot=()=>actors.map(a=>({...a,hp:Math.max(0,a.hp)}));
    const initial=snapshot(),events=[];
    const summary=[0,1].map(()=>({damage:0,blocked:0,healed:0,starved:0,poisonDamage:0,mvp:null}));
    const score=[Object.create(null),Object.create(null)];
    const queue=boards.map((bag,i)=>bag.map(p=>{
      const d=sheets[i].items[p.uid], wait=Math.round(d.cd*10);
      score[i][p.uid]=0;
      return {uid:p.uid,item:ITEMS[p.id],d,wait,next:wait,tired:false};
    }).filter(job=>job.wait>0));
    let tick=0;
    function emit(side,uid,kind,amount,text,enText,blocked=0) {
      events.push({t:tick/10,side,uid,kind,amount,blocked,text,enText,actors:snapshot()});
    }
    // All effects due on a tick resolve, even on simultaneous lethal hits.
    // Recovery and protection trigger first. No initiative advantage from FPS.
    for(tick=1;tick<=500;tick++) {
      for(const a of actors)a.stamina=Math.min(a.maxStamina,round1(a.stamina+0.1));
      for(let step=0;step<2;step++)for(let side=0;side<2;side++){
        const own=actors[side],other=actors[1-side],sum=summary[side];
        for(const j of queue[side]) {
          if(tick<j.next || (j.d.damage>0)!==(step===1))continue;
          const {d,uid,item}=j;
          if(own.stamina<d.stamina) {
            if(!j.tired){
              sum.starved++;j.tired=true;
              emit(side,uid,'tired',0,item.name+': мало энергии',item.enName+': low energy');
            }
            continue;
          }
          j.tired=false;j.next=tick+j.wait;
          if(d.damage) {
            if(other.hp<=0)continue;
            own.stamina=round1(own.stamina-d.stamina);
            const blocked=Math.min(other.armor,d.damage),raw=d.damage-blocked;
            const damage=Math.min(raw,Math.max(0,other.hp));
            other.armor-=blocked;other.hp-=raw;
            sum.damage+=damage;summary[1-side].blocked+=blocked;
            score[side][uid]+=damage+blocked;
            emit(side,uid,'attack',damage,item.name+': −'+damage+' здоровья'+(blocked?' · блок '+blocked:''),
              item.enName+': −'+damage+' health'+(blocked?' · '+blocked+' blocked':''),blocked);
          } else if(d.armor){
            own.armor+=d.armor;score[side][uid]+=d.armor;
            emit(side,uid,'armor',d.armor,item.name+': +'+d.armor+' брони',item.enName+': +'+d.armor+' armor');
          } else if(d.heal){
            const amount=Math.min(d.heal,own.maxHp-own.hp);
            own.hp+=amount;sum.healed+=amount;score[side][uid]+=amount;
            emit(side,uid,'heal',amount,item.name+': +'+amount+' здоровья',item.enName+': +'+amount+' health');
          } else if(d.energy) {
            const amount=round1(Math.min(d.energy,own.maxStamina-own.stamina));
            own.stamina=round1(own.stamina+amount);score[side][uid]+=amount*2;
            emit(side,uid,'energy',amount,item.name+': +'+amount+' энергии',item.enName+': +'+amount+' energy');
          } else if(d.poison) {
            other.poison+=d.poison;
            emit(side,uid,'venom',d.poison,'Яд: +'+d.poison+' на враге','Venom: +'+d.poison+' on rival');
          }
        }
      }
      if(tick%20===0) for(let side=0;side<2;side++) {
        const other=actors[1-side];
        if(!other.poison||other.hp<=0)continue;
        const hit=Math.min(Math.max(0,other.hp),other.poison);
        other.hp-=other.poison;summary[side].poisonDamage+=hit;summary[side].damage+=hit;
        const sources=queue[side].filter(j=>j.d.poison&&j.next>j.wait);
        for(const j of sources)score[side][j.uid]+=hit/sources.length;
        emit(side,null,'poison',hit,'Яд сквозь броню: −'+hit,'Poison bypasses armor: −'+hit);
      }
      if(tick>200 && tick%10===0)for(let i=0;i<2;i++){
        if(actors[i].hp<=0)continue;
        const fatigue=tick/10-20,hit=Math.min(Math.max(0,actors[i].hp),fatigue);
        actors[i].hp-=fatigue;
        emit(i,null,'fatigue',hit,'Усталость: −'+hit,'Fatigue: −'+hit);
      }
      if(actors.some(a=>a.hp<=0))break;
    }
    const duration=Math.min(tick,500)/10,final=snapshot();
    // In a genuine draw the adventurer holds the tie-break.
    const won=final[0].hp>=final[1].hp;
    const draw=final[0].hp===final[1].hp;
    for(const i of [0,1]){
      const top=Object.keys(score[i]).sort((a,b)=>score[i][b]-score[i][a])[0];
      if(score[i][top]>0)summary[i].mvp=top;
    }
    const reward= won ? 5 : 7;
    const player=summary[0],rival=summary[1], bag=s.board;
    const best=bag.find(p=>p.uid===player.mvp), item=best?ITEMS[best.id]:null;
    const unusedStone=bag.some(p=>p.id==='stone'&&!sheets[0].links.some(l=>l.from===p.uid));
    let tip,enTip;
    if(draw){
      tip='При равном результате победа за тобой.';enTip='Equal finish: you win the tie.';
    }else if(unusedStone){
      tip='Точило простаивает. Положи его слева или справа от оружия.';enTip='Unused whetstone. Place it to the left or right of a weapon.';
    }else if(!won && rival.poisonDamage>=12){
      tip='Яд обошёл броню: −'+rival.poisonDamage+' здоровья. Нужны лечение или быстрый урон.';enTip='Poison bypassed armor for '+rival.poisonDamage+'. Try healing or faster damage.';
    }else if(player.starved>=2){
      tip='Нехватка энергии задержала атаки: '+player.starved+'. Добавь банан или сними лишнее оружие.';
      enTip='Low energy delayed '+player.starved+' attacks. Add a banana or remove a weapon.';
    }else if(!won && rival.blocked>15){
      tip='Соперник отразил '+rival.blocked+' урона. Яд проходит сквозь броню.';
      enTip='Opponent blocked '+rival.blocked+' damage. Poison bypasses armor.';
    }else if(!won){
      tip='Добавь щит или усили оружие: точило действует по горизонтали.';
      enTip='Add a shield or power up weapons with a whetstone on the same row.';
    }else if(player.poisonDamage>=15){
      tip='Яд пробился сквозь броню и снял '+player.poisonDamage+' здоровья.';
      enTip='Poison bypassed armor for '+player.poisonDamage+' damage.';
    }else if(item){
      tip='Ключевой предмет: '+item.name+'. '+(player.blocked?'Броня поглотила '+player.blocked+' урона.':'Смещай предметы для новых связей.');
      enTip='Key item: '+item.enName+'. '+(player.blocked?'Armor blocked '+player.blocked+' damage.':'Move items to reveal new links.');
    }else{
      tip='Новые предметы уже в лавке.';enTip='Fresh gear has reached the market.';
    }
    return {key:fightKey(s),won,draw,duration,reward,events,initial,final,tip,enTip,summary};
  }


  function advance(s,result) {
    if(!canFight(s)||!result||result.key!==fightKey(s))return false;
    const verified=fight(s);
    if(verified.won!==result.won || verified.reward!==result.reward)return false;
    if(verified.won)s.wins++;else s.hearts--;
    s.done=(s.wins>=GOAL||s.hearts===0);
    s.gold+=verified.reward;
    if(s.done)return true;
    for(const [keep,remove] of fusions(s.board)){
      s.board.find(p=>p.uid===keep).star=true;
      s.board.splice(s.board.findIndex(p=>p.uid===remove),1);
    }
    s.round++;s.roll=0;
    s.shop=stock(s.seed,s.round,0);
    s.enemy=enemyFor(s.seed,s.round);
    return true;
  }
  function inRange(v,min,max) {return Number.isInteger(v)&&v>=min&&v<=max;}
  function restore(saved) {
    // Parse plain storage, not executable data. Only validated independent
    // fields are copied; opponent, labels, shop ids and stats come from code.
    try {
      if(typeof saved==='string') saved=JSON.parse(saved);
      if(!saved || saved.v!==1)return null;
      const {seed,round,wins,hearts,gold,roll,next,board,shop,done}=saved;
      if(!inRange(seed,0,4294967295)||!inRange(round,1,GOAL+HEARTS-1)||
         !inRange(wins,0,GOAL)||!inRange(hearts,0,HEARTS)||
         done!==(wins===GOAL||hearts===0)||round!==wins+(HEARTS-hearts)+(done?0:1)||
         !inRange(roll,0,50)||!inRange(next,1,160)||
         !Array.isArray(board)||board.length>25||!Array.isArray(shop)||shop.length!==4)return null;
      const expected=stock(seed,round,roll);
      for(let i=0;i<4;i++)if(shop[i]!==null && shop[i]!==expected[i])return null;
      const run={v:1,seed,round,wins,hearts,gold,roll,next,board:[],shop:shop.slice(),
        enemy:enemyFor(seed,round),done};
      let cost=0;
      if(!inRange(gold,0,100))return null;
      for(const p of board) {
        const {uid,id,x,y,r,star}=p;
        if(typeof uid!=='string'||!/^p(0|[1-9][0-9]{0,2})$/.test(uid)||Number(uid.slice(1))>=next||
           (uid==='p0'&&id!=='sword')||run.board.some(q=>q.uid===uid)||!validId(id)||!validRot(r)||
           !canPlace(run.board,id,x,y,r)|| (star!==undefined&&typeof star!=='boolean')||
           (star&&(round===1||ITEMS[id].kind==='mod')))return null;
        run.board.push({uid,id,x,y,r,...(star?{star:true}:{})});
        cost+=ITEMS[id].price*(star?2:1);
      }
      if(next-1+gold+roll*COST>12+wins*5+(HEARTS-hearts)*7||!run.board.some(p=>ITEMS[p.id].kind==='weapon') ||
        cost+gold+roll*COST>15+wins*5+(HEARTS-hearts)*7)return null;
      return run;
    }catch{return null;}
  }


  return Object.freeze({SIZE,GOAL,HEARTS,BASE_HP,REROLL_COST:COST,ITEMS, cells,canPlace,findSpace,sale,
    canFight,buy,move,sell,reroll,stats,fusions,newRun,enemyFor,fight,advance,restore});
});


