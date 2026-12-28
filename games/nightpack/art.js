/* Midnight Market • original cut-paper illustrations, inlined with no external assets.
   Pass optional "fit" to icon() for the backpack footprint. All images are decorative. */
;(function(root) {
'use strict';
let serial = 0;
const ink = '#1b152a', trim='#f8cc76';
const grad = {
 gold:['#fff3b5','#f8c254','#cc6332'], brass:['#f5bd6b','#c27840','#77333a'],
 copper:['#ff995c','#e15d36','#942a3b'], metal:['#fffde4','#a4d9e6','#4a7197'],
 deep:['#889dbb','#4d5d88','#303453'], leather:['#e4934f','#ae5838','#6e313c'],
 green:['#c1ffdf','#51e5b7','#138a8a'], darkgreen:['#59b4ac','#19848a','#17415f'],
 poison:['#f7ec9d','#a7e632','#38984a'], red:['#ffaf60','#fb5754','#ac194f'],
 violet:['#f5bbfe','#ae76f4','#6f41be'], blue:['#f5fffb','#72ddef','#3180d8'],
};
function svg(body,box='0 0 96 96',aspect='xMidYMid meet',more='') {
 const id = 'mkt'+(++serial).toString(36)+'-';
 let defs='';
 const colors=new Set();
 body=body.replace(/\$([a-z]+)/g,(_,a)=>{colors.add(a);return 'url(#'+id+a+')'});
 for (const key of colors) {
   const [a,b,c]=grad[key];
   defs+='<linearGradient id="'+id+key+'" x1=".15" x2=".75" y1="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".5" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true" focusable="false" viewBox="'+box+'" preserveAspectRatio="'+aspect+'" fill="none" stroke-linejoin="round" stroke-linecap="round" style="display:block;pointer-events:none">'+(defs||more?'<defs>'+defs+more.replaceAll('@',id)+'</defs>':'')+body.replaceAll('@',id)+'</svg>';
}
function p(d,c=ink,s='',w=3,e=''){return '<path d="'+d+'" fill="'+c+'"'+(s?' stroke="'+s+'" stroke-width="'+w+'"':'')+e+'/>'}
function b(d,c,w=3){return p(d,c,ink,w)}
function line(d,c=ink,w=3){return p(d,'none',c,w)}
function g(t,m,extra=''){return '<g transform="'+t+'"'+extra+'>'+m+'</g>'}
function o(x,y,r,c,s='',w=3,ry=r){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+ry+'" fill="'+c+'"'+(s?' stroke="'+s+'" stroke-width="'+w+'"':'')+'/>'}
const tr=(x,y,f=1,r=0)=>'translate('+x+' '+y+') rotate('+r+') scale('+f+')';
const twice=art=>art+g('translate(96 0) scale(-1 1)',art);
const gem=(x,y,f=1,c='$green')=>g(tr(x,y,f),b('M0-10 8 0 0 10-8 0Z',c,2.5)+p('M0-8 2-1-6 0Z','#fffdd2')+p('M0 8 6 0 0 1Z','#51469c'));
const sparkle=(x,y,f=1,c='#fff2b5')=>g(tr(x,y,f),p('M0-10 Q1-1 8 0Q1 1 0 10 Q-1 1-8 0 Q-1-1 0-10Z',c));
const icons = {
 sword: ()=>
   b('M39 65 38 21 48 3 58 21 57 65Z','$metal',3.5)+
   p('M48 7 55 22 54 61 48 57Z','#5a95b4')+p('M48 7 41 22 42 60 45 60 45 23Z','#fffeeb')+
   line('M48 52V31','#2b547e',1.8)+p('M48 18 51 24 48 28 45 24Z','#fffacc')+
   b('M42 67 54 67 53 87 43 87Z','$darkgreen')+
   line('M44 76L52 73 M44 82L52 79','#f6c175',1.8)+
   b('M36 56 43 58 48 55 53 58 60 56 64 51 67 61 54 69 48 73 42 69 29 61 32 51Z','$gold',3.2)+
   line('M33 58 43 62M53 62 63 58','#fffbb6',2)+gem(48,63,.73)+
   b('M41 85 55 85 56 90 48 94 40 90Z','$gold',2.7),
 dagger: ()=>
   b('M36 57 34 29Q34 16 29 5 Q59 15 64 35Q65 43 60 57Z','$metal',3.6)+
   p('M35 11 Q58 23 59 37 Q51 30 46 31 L48 53 L39 54Q43 32 35 11Z','#f3fffa')+
   p('M39 15Q58 24 61 35L56 56 48 56Q58 39 39 15Z','#5989aa')+
   line('M43 21 Q53 34 50 44','#316684',2)+p('M53 27 55 32 60 33 55 34 54 39 52 34 48 33 52 32Z','#effffa')+
   b('M40 62 56 62 54 84 46 89 38 81Z','$leather')+line('M42 73 53 69 M42 80 51 76','#f7ba63',3)+
   b('M28 47 39 52 46 50 59 52 68 47 65 61 55 62 46 69 38 63 27 60Z','$gold',3)+gem(47,59,.7,'$red')+
   b('M37 81 52 82 56 89 44 93 36 88Z','$gold',3),
 bow: ()=>
   line('M64 7 66 89','#ffedb6',2.7)+
   b('M65 5 63 15Q44 13 35 33 L31 49 36 65 Q44 80 62 80 L66 91 55 86 Q26 84 21 52 L21 40Q27 12 54 10Z','$leather',3.5)+
   line('M53 14Q32 20 27 38 M30 62Q37 79 54 82','#ffcc76',2.8)+
   b('M20 33 34 36 36 61 22 64 17 50Z','$darkgreen',3)+line('M22 39 33 42 M21 55 34 58','#f3b363',3)+
   b('M54 11 62 4 65 16 58 19Z','$green',2.5)+
   b('M56 77 64 78 66 91 58 88Z','$gold',2.5)+
   b('M9 48 63 45 74 36 90 46 76 57 62 51 9 53Z','$metal',3)+
   p('M70 48 86 46 76 54Z','#447ca1')+b('M6 39 17 40 26 49 16 57 5 58 11 48Z','$red',2.7)+gem(31,49,.63),
 shield: ()=>
   b('M48 5Q64 16 84 15L86 41Q86 68 48 91Q10 68 10 41L12 15Q32 16 48 5Z','$gold',4)+
   b('M48 16Q62 24 76 24L76 42Q75 62 48 80Q21 62 20 42L20 24Q34 24 48 16Z','$darkgreen',3)+
   p('M48 18Q60 26 74 26L74 41Q72 57 48 77Z','#284f70')+
   twice(p('M23 29 44 38 42 52 26 41 34 42Z','#72d4ce')+
      p('M25 41 36 45 41 54 29 48Z','#ffdb84')+o(18,20,2.2,'#fff8c3'))+
   b('M48 24 62 45 48 68 34 45Z','$gold',2.8)+gem(48,45,1.12,'$green')+
   line('M29 64 46 78 M64 16 76 18','#fff2ae',2.5),
 helm: ()=>
   b('M9 57Q12 25 41 24Q81 20 86 57L84 70 61 72 50 63 35 72 11 69Z','$metal',4)+
   p('M49 26Q74 27 81 52L74 65 50 68Z','#4c759d')+
   b('M14 48 Q47 41 82 48L82 63 58 68 49 61 30 67 13 64Z','#242440',3)+
   twice(p('M19 51 40 53 41 58 22 55Z','#ffe272'))+
   b('M16 44Q6 41 4 32Q4 55 20 57L26 43Z','$gold',3)+b('M80 44Q90 41 92 32Q92 55 76 57L70 43Z','$gold',3)+
   b('M10 42Q48 33 86 42L89 51 55 47 53 70 48 74 43 70 41 47 7 51Z','$gold',3)+
   b('M42 38 44 23 52 23 54 38Z','$gold',2.8)+gem(48,46,.8,'$red')+
   line('M24 37Q29 31 36 31','#fcffe9',3),
 armor: ()=>
   b('M20 73 23 37 15 21 27 8 39 5 48 10 57 5 69 8 81 21 73 37 76 73 68 87 49 84 28 87Z','$leather',3.6)+
   twice(b('M30 11Q20 5 14 14L7 29 22 38 34 24Z','$metal',3)+
       p('M11 28 27 14 23 31Z','#6687a1')+line('M22 12 14 20','#fbfae0',2.6))+
   b('M28 14 48 21 68 14 74 31 67 55 48 68 29 55 22 31Z','$metal',3)+
   p('M48 24 66 18 71 31 65 55 48 63Z','#53779e')+
   twice(p('M28 25 40 30 45 38 33 36 28 30 37 34Z','#fff5b8')+
     line('M30 44 43 49 M32 52 45 57','#243356',2.5))+
   b('M32 9 39 7 48 13 57 7 64 9 56 20 48 26 40 20Z','$gold',3)+
   b('M22 58 48 63 74 58 74 69 48 73 22 69Z','$leather',3)+
   gem(48,37,1,'$green')+gem(48,67,.91,'$gold')+
   twice(b('M26 71 43 74 38 89 22 83Z','$darkgreen',2.7)),
 apple: ()=>
   b('M43 26Q24 15 12 34 Q1 54 21 77 Q33 92 46 83 Q65 92 78 72 Q95 46 77 30 Q67 20 51 26Z','$red',4)+
   p('M18 42Q25 24 42 32 Q24 39 25 51 L18 58Z','#ffad64')+
   p('M79 39Q89 64 64 80 Q49 80 42 77 Q74 73 79 39Z','#b62359')+
   line('M34 28Q48 39 59 27','#7e233e',3.4)+
   line('M47 31Q42 19 34 12',ink,7)+line('M47 31Q42 19 34 12','#bf7840',3)+
   b('M44 23Q46 4 76 8 Q67 26 44 23Z','$green',3.4)+line('M50 20 64 14','#1f6664',2.5)+
   o(26,40,4,'#fff5ce','',1,6)+o(22,51,2,'#fff5ce')+sparkle(61,53,.75,'#ffcf90'),
 banana: ()=>
   b('M8 34Q27 58 56 41L68 33 75 20 84 23 83 34Q74 62 44 67 Q14 71 6 42Z','$gold',3.9)+
   b('M20 50Q59 62 74 34L81 26 87 29 84 45 Q80 69 54 73 Q30 74 17 59Z','$gold',3.8)+
   p('M24 56Q64 66 80 37 Q71 61 48 64 Q33 63 24 56Z','#fff3b5')+
   p('M24 62Q62 77 82 44 Q72 69 52 70L37 69Z','#cb7035')+
   b('M71 25 75 19 86 22 88 30 78 29Z','$darkgreen',2.9)+
   line('M9 36 10 42M20 55 22 60',ink,3)+o(55,66,1.7,'#995138')+o(61,64,1.2,'#995138'),
 poison: ()=>
   b('M36 15 60 15 59 34Q60 40 68 48Q82 61 73 80L66 89 30 89 23 80Q14 61 28 48Q36 41 37 34Z','$metal',4)+
   b('M38 23 35 5 61 5 58 23Z','$leather',3)+line('M42 8 47 8 M40 13 42 13','#ffdf8d',2)+
   b('M33 17H63L64 27 33 27Z','$gold',3)+
   p('M27 53Q35 49 46 54Q60 60 68 51 Q78 67 65 84H31Q20 68 27 53Z','$poison')+
   line('M27 53Q35 49 46 54Q60 60 68 51','#43635b',2)+
   line('M39 31 40 40 31 49 M27 59 Q24 67 29 73','#fffceb',3)+
   o(58,48,3.8,'#d8ff75','#418879',1.6)+o(49,37,2.8,'#f4ffd0')+
   p('M48 58Q33 58 37 71L42 74 43 79 53 79 54 74 59 71 Q64 58 48 58Z','#2f4352')+
   o(44,67,2.5,'#dcff73')+o(53,67,2.5,'#dcff73'),
 stone: ()=>
   b('M7 48 25 21 59 12 81 31 90 58 63 80 27 85 9 70Z','$deep',4)+
   p('M10 49 27 24 58 15 76 29 56 39 35 53Z','$metal')+
   p('M11 55 36 58 55 43 55 65 32 81 14 68Z','#485576')+
   p('M58 42 79 33 87 57 61 75 57 66Z','#324264')+
   line('M24 45 47 39 66 27 M29 50 54 43','#f6ffff',2.5)+
   b('M45 74 58 52 78 44 66 65Z','$gold',2.8)+
   line('M68 22 74 9M80 27 89 20','#ffcd68',4)+sparkle(29,31,.9),
 rune: ()=>
   b('M16 15 70 7 88 31 78 77 28 90 8 66Z','$deep',4)+
   b('M21 19 68 12 82 31 71 71 29 81 14 64Z','$darkgreen',2.7)+
   p('M21 22 69 16 72 24 28 34 18 59Z','#459b96')+
   p('M20 56 47 25 71 23 52 43 67 40 38 74 45 51Z','#153e5b')+
   p('M18 51 45 22 68 20 47 40 65 37 34 70 41 48Z','$green')+
   p('M32 46 48 24 60 24Z','#fffed4')+
   line('M24 27 30 26M65 63 62 68M76 45 73 56','#efc76c',3),
 crystal: ()=>
   b('M8 55 11 36 31 42 45 76 26 77Z','$blue',3.5)+
   b('M88 48 84 29 63 40 47 80 71 73Z','$violet',3.5)+
   b('M24 33 46 4 69 27 64 68 45 86 31 69Z','$blue',3.7)+
   p('M46 9 41 36 27 33Z','#d8fffb')+p('M47 8 66 27 41 36Z','#99f4fb')+
   p('M65 31 54 63 45 83 62 67Z','#6259d3')+
   p('M42 39 48 70 32 65 28 37Z','#5bb8e0')+
   line('M29 34 41 37 65 29 M42 39 46 72','#eaffff',2.8)+
   b('M15 66 32 70 48 77 62 70 82 66 72 80 47 91 24 82Z','$gold',3.3)+
   gem(47,79,.68,'$violet')+sparkle(56,26,1.1),
};
Object.assign(icons,{
 coin:()=>o(48,49,42,'$brass',ink,4)+o(48,44,39,'$gold',ink,3.8)+o(48,44,29,'$brass','#fff0a0',3)+b('M47 19 68 43 48 70 28 43Z','$gold',3.5)+p('M48 26 34 42 48 45Z','#fffcd8')+p('M62 44 47 63 48 45Z','#d48a3d')+sparkle(74,19,.85),
 heart:()=>b('M48 87Q5 56 5 33 C5 10 30 3 48 22C66 3 91 10 91 33Q91 56 48 87Z','$red',4.5)+p('M48 80 37 67Q73 52 83 26Q92 44 48 80Z','#b02948')+p('M14 36Q14 15 35 20L30 28Q22 26 18 39Z','#ffe2a9'),
 trophy:()=>twice(p('M30 25H9Q7 57 39 57','none',ink,14)+p('M30 25H9Q7 57 39 57','none','$gold',7))+
   b('M25 79 38 75 43 58 53 58 58 75 71 79 76 89H20Z','$gold',4)+
   b('M17 10H79L73 39Q71 58 48 67Q25 58 23 39Z','$gold',4)+
   p('M71 16 67 36Q66 55 48 62L57 41 57 16Z','#cc7732')+
   p('M24 17 29 40 37 49 32 17Z','#fff6bb')+
   b('M15 9H81V20H15Z','$gold',3)+gem(48,39,1.3)+line('M33 79H62','#ffef95',4),
 bag:()=>line('M33 28Q33 2 48 8Q65 3 65 28',ink,10)+line('M33 28Q33 2 48 8Q65 3 65 28',trim,4)+
   b('M17 37 24 24 66 23 78 39Q95 81 78 86L23 88 Q2 78 17 37Z','$leather',4.5)+
   b('M21 50 8 57V76L20 80ZM76 50 88 56V76L76 80Z','$brass',3.3)+
   b('M25 54 70 54 74 77 23 77Z','$darkgreen',3)+
   b('M12 30Q22 14 48 16Q76 14 84 30L75 53 48 60 20 53Z','$leather',4)+
   line('M24 43 48 50 73 43','#ffe59c',3)+b('M41 43H55L56 66 48 74 40 66Z','$gold',3)+gem(48,56,.7),
 reroll:()=>{const a=line('M16 47 Q19 19 46 17Q66 15 76 34',ink,17)+line('M16 47 Q19 19 46 17Q66 15 76 34','$gold',10)+b('M80 11 84 44 54 43Z','$gold',3.3);return a+g('rotate(180 48 48)',a)},
 swords:()=>{
   const blade=b('M38 60 39 21 48 1 57 21 58 60Z','$metal',4)+p('M48 9 54 21 55 58 48 56Z','#6b96b6')+b('M41 64H55V90L48 95 41 90Z','$leather',3.8)+b('M26 56 70 56 72 67 24 67Z','$gold',4)+gem(48,62,.8);
   return g('rotate(-45 48 46)',blade)+g('rotate(45 48 46)',blade);
 },
});
const fitted={
 sword:['32 0 32 96','translate(48 0) scale(.75 1) translate(-48 0)'],
 dagger:['22 -4 52 104',''],
 bow:['16 0 64 96','translate(48 0) scale(.72 1) translate(-48 0)'],
 shield:['0 0 96 96',''], helm:['-12 18 120 60',''],
 armor:['16 0 64 96','translate(48 0) scale(.74 1) translate(-48 0)'],
 banana:['-12 16 120 60',''],
 poison:['21 -6 54 108','translate(48 0) scale(.85 1) translate(-48 0)']
};
function icon(id,type='square') {
 const a=Object.hasOwn(icons,id)?icons[id]():icons.bag();
 if(type==='fit' && Object.hasOwn(fitted,id)){
   const [box,t]=fitted[id];
   return svg(t?g(t,a):a,box);
 }
 if(id==='dagger')return svg(g('translate(0 3) rotate(34 48 48) translate(48 48) scale(1.01) translate(-48 -48)',a));
 if(id==='sword')return svg(g('rotate(34 48 48) translate(48 48) scale(1.15) translate(-48 -48)',a));
 if(id==='bow')return svg(g('rotate(17 48 48)',a));
 return svg(a);
}
function mark(){
 return svg(o(48,48,43,'#211d3b','#df9a58',2.6)+
   p('M65 10A40 40 0 1 0 88 66A42 42 0 0 1 65 10Z','$gold')+
   sparkle(68,20,1.15)+sparkle(83,34,.5,'#80f4c9')+
   g('translate(17 15) rotate(-10 34 34) scale(.68)',icons.bag())+
   g('translate(48 36) scale(.62)', p('M0-10A10 10 0 1 0 10 0A9 9 0 0 1 0-10Z','#ffe59c'))+
   sparkle(18,58,.52));
}
// The night crew. Faces have a common scale so switching opponents doesn't disturb the HUD.
function hero(who='player'){
 const k=typeof who==='number'?['player','cat','owl','badger','hare'][who%5] : who;
 const cat=k==='cat', owl=k==='owl', badger=k==='badger', hare=k==='hare', fox=!(cat||owl||badger||hare);
 const pair=m=>m+g('translate(160 0) scale(-1 1)',m);
 const scarf=cat?'$violet':owl?'$red':badger?'$blue':hare?'$poison':'$green';
 const robe=cat?'#70448f':owl?'#9f3542':badger?'#30466d':hare?'#377450':'#135675';
 const cream=cat?'#918aa9':badger?'#f3dfbb':'#ffe4b4';
 const coat=cat?'#49496c':owl?'#c0743d':badger?'#8e8a96':hare?'#f9c481':'#ed6c35';
 const dark=cat?'#2e2748':owl?'#844044':badger?'#49455b':hare?'#e28d61':'#b83737';
 const light=cat?'#8179a3':owl?'#ffba61':badger?'#e2d6ca':hare?'#fff5ce':'#ffaf40';
 const torso=b('M18 147Q28 113 57 106H105Q132 113 142 147Q122 158 80 158T18 147Z',robe,4)+
   pair(p('M23 146Q30 126 48 121L61 127 46 151Z',dark)+
     line('M50 154Q47 136 38 132M29 145L34 137',trim,3))+
   b('M36 99Q83 121 124 98L126 122 80 151 35 120Z',scarf,4)+
   pair(line('M44 116 70 134',robe,3.5))+o(80,143,13,'$gold',ink,3)+gem(80,143,.93,scarf);
 let ears=fox?pair(b('M15 77Q6 48 10 7Q40 12 64 46Z',coat,4)+p('M10 32Q8 12 10 7L33 15 23 16Z',ink)+
   b('M21 63Q16 49 19 23L50 46Z','#76323d',3)+p('M20 59 21 43 37 51 29 39 48 54 30 69Z','#f29679')):
   cat?pair(b('M18 80Q7 54 17 11L67 43Z',coat,4)+b('M25 64 25 28 48 49Z','#db818d')+line('M17 20 16 43',light,3)):
   badger?pair(o(35,45,23,dark,ink,4)+o(35,45,14,'#30263e')+line('M16 42Q16 30 29 28',light,3)):
   hare?pair(b('M44 69Q9 18 31 5Q51 -6 69 65Z',coat,4)+p('M48 55Q24 11 36 14Q44 17 60 56Z','#ed786b')):
   pair(b('M17 62Q18 31 8 13Q38 16 65 37Z',dark,4)+p('M22 45 15 18 53 32Z','$gold'));
 const eyes=(x,y,iris,r=12,brow=true)=>pair(g(tr(x,y,r/12),
    o(0,0,12,iris,ink,3,14)+o(1,-1,7,ink,'',0,10)+o(-2,-6,3.7,'white')+o(5,5,1.7,'#fceac7')+
    (brow?line(cat||badger?'M-15 -16 -2 -14 10 -11':'M-12 -13Q-7 -18 7 -17',ink,4):'')));
 let head;
 if(owl){
   head=b('M18 56Q20 35 56 29L50 19 70 23Q91 12 108 22L99 29Q152 40 143 87Q137 120 80 132Q9 121 16 82Z',dark,4)+
   p('M26 55Q65 10 134 51L80 84Z',coat)+
   pair(o(50,78,36,'$gold',ink,3)+o(50,78,30,cream,ink,2)+o(50,78,23,'#68313b'))+
   pair(b('M10 26Q30 43 58 44L77 56 72 65 49 55 37 55 40 51Q23 51 10 26Z',light,3))+
   eyes(51,77,'$gold',16,false)+
   b('M67 92 80 82 93 92 80 113Z','$gold',4)+p('M70 92 80 102 80 86Z','#fff9c4')+
   pair(line('M47 114 51 119 57 117',light,2.5))+gem(80,37,.95,'$red');
 }else{
   const silhouette=hare?'M24 86Q31 41 80 42Q131 42 137 86L144 96 137 97 140 104Q119 130 80 128Q40 131 20 104L24 98 16 96Z':
    'M21 74Q26 45 54 36L52 25 73 31Q89 21 101 23L94 32Q134 40 140 75L150 80 144 85 155 92 136 101 141 106Q121 110 104 120Q80 138 57 121Q37 110 19 106L24 101 5 93 17 85 10 81Z';
   head=b(silhouette,coat,4)+
    (hare?p('M38 62Q67 30 116 58Q80 42 53 65L56 55Z',light):
     p('M30 62Q39 44 57 38L56 30 74 34 92 28 85 34 115 43Q75 39 67 52L64 44Z',light))+
    pair(p('M22 84Q30 66 43 58L44 65 61 58 69 81 51 105Z',dark))+
    (badger ?pair(p('M25 77Q52 48 77 49L69 94 44 102Z','#302f43'))+
     p('M61 38 81 36 98 42 90 51 89 100 71 100 72 57Z',cream):
     cat?pair(p('M37 48 40 56 53 46Z M49 47 51 53 65 40Z',light))+
     p('M94 48A14 14 0 1 1 72 35A15 15 0 0 0 94 48Z','$gold'):
     hare?p('M80 50L95 53 88 66 81 61 72 66 64 53Z',cream):
     p('M63 42Q79 39 95 43L82 63 77 56 72 60Z',cream))+
    pair(p('M12 93 30 93 27 85Q47 98 63 94L80 86V126Q70 127 54 116L28 106 33 100Z',cream))+
    o(80,107,25,cream,'',0,18)+
    (cat?pair(line('M115 92 149 87M116 97 148 104',light,2.4)):'')+
    eyes(hare?49:50,hare?82:76,cat?'$green':badger?'$blue':hare?'$red':'$gold',hare?10.6:12,!hare)+
    pair(o(34,93,6,cat?'#cc6c9d':'#f28269','',0,2.5))+
    line('M68 109Q73 113 80 107Q89 114 94 105M80 100V107',ink,3.3)+
    (hare?b('M73 112L86 112 84 119 75 119Z','#fff9d8',2.3):'')+
    b('M69 96Q66 90 80 90T91 96L83 103Q80 106 77 103Z',hare||cat?'#ec8072':ink,2)+
    line('M74 94 79 93',hare||cat?'#ffe6b8':'#ac8b95',2.5)+
    pair(p('M49 99h3v3h-3zM56 102h3v3h-3z','#a3645a'));
   if(cat) head+=o(21,51,6,'none',trim,3.5)+gem(20,62,.69,'$violet');
   if(badger)head+=line('M106 53 99 71 M116 56 111 67','#f1ba8c',3.2);
   if(hare)head+=g(tr(116,40,1,21),o(0,0,12,'$red',ink,3)+o(-3,-4,4,'#ffd187')+b('M0-7Q-2-18 12-20Q13-9 0-7Z','$green',2));
 }
 return svg(ears+torso+head,'0 0 160 160');
}
// A midnight bazaar, cut from layers of sky, watercolor clouds, folded roofs and lantern light.
// Shift outer silhouettes instead of cropping away the two foreground stalls on tall screens.
function background(portrait=false){
 const mobile=portrait===true||portrait==='mobile';
 const sky='<linearGradient id="@sky" x1="0" x2="0" y1="0" y2="1">'+
  '<stop stop-color="#101229"/><stop offset=".25" stop-color="#2a315a"/><stop offset=".49" stop-color="#485487"/><stop offset=".7" stop-color="#bb7084"/><stop offset="1" stop-color="#362848"/></linearGradient>';
 const glow=(id,c,opacity)=>'<radialGradient id="@'+id+'"><stop stop-color="'+c+'" stop-opacity="'+opacity+'"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient>';
 let defs=sky+glow('golden','#ff8e36',.48)+glow('cool','#65dcee',.22)+glow('aura','#a48fff',.16)+
  '<linearGradient id="@lantern" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fb744b"/><stop offset=".8" stop-color="#ffdf83"/><stop offset="1" stop-color="#fff4b1"/></linearGradient>';
 const dim=(a,m)=>'<g opacity="'+a+'">'+m+'</g>';
 const lamp=g('',o(0,0,115,'url(#@golden)')+b('M-21-27-31-16-25 19-16 27H16L25 19 31-16 21-27Z','url(#@lantern)',3)+
  p('M-20-25-27-15-23 18-14 23-20-14-13-25Z M20-25 27-15 23 18 14 23 20-14 13-25Z','#f78145')+
  b('M-24-26 0-40 24-26Z M-18 24-15 31H15L18 24Z','#995445',3)+
  line('M-17-26H17M-9 27H9','#ffce73',2)+line('M0 32V43','#eb804b',3)+
  b('M0 41-6 60H6Z','#ec5756',2)+sparkle(0,1,1.7,'#fff9bb'));
 const willow=g('',p('M-16 0Q-15-87 0-116Q12-102 16 0Z','#1a1a37')+p('M-12-5 Q-10-87-1-103L-5-32Z','#283058'));
 const house=(x,y,w,r,light)=>{
  const glass=light?'#d6866d':'#6b6593';
  let windows='';
  for(let i=0;i<3;i++)windows+=p('M'+(i*29-37)+' 20q8-18 16 0v21h-16z',glass);
  return g(tr(x,y,w),p('M-56 0 0 -51 56 0 48 0 48 288H-48V0Z',r)+windows+line('M-45 1H45','#232042',6));
 };
 const tower=(x,y,w,color)=>g(tr(x,y,w),
   line('M0-75V-119',color,4)+o(0,-102,5,'#ebad67')+sparkle(0,-117,.9,'#fcd88c')+
   p('M-37 0C-74-49-17-55 0-93C17-55 74-49 37 0H29V196H-29V0Z',color)+
   line('M-38-6H38M-34 2H34M-38 63H38','#5d5074',4)+
   p('M-15 51V24Q0 1 15 24V51Z','#bb706c')+line('M0 12V53 M-12 34H12',color,4)+
   line('M-29-18Q-40-46 -9-65','#565389',3));
 const cloud=p('M0 0 Q28-5 88-9Q106-40 144-25Q162-75 233-44Q253-30 262-19Q291-23 303-10Q344-8 387-2Q336 6 0 0Z','#9894ce')+
  line('M66 13H189 M250 14H328','#9894ce',3);
 let stars='',seed=4098;
 function rnd(){seed=(seed*48271)%2147483647;return seed/2147483647}
 let far='',mid='',low='';
 for(let i=0;i<75;i++){
  const x=Math.floor(1600*rnd()), y=Math.floor(436*rnd());
  stars+=i%8===0?sparkle(x,y,.33+i%5*.123,i%3===0?'#a8efee':'#f2c293'):o(x,y,1+i%3*.54,i%3===0?'#acb5ec':'#eec1bb');
 }
 for(let i=0;i<30;i++){
  const x=i*56,y=Math.floor(475+70*rnd());
  far+=house(x,y,.53+rnd()*.3,'#4d4c79',false);
 }
 for(let i=0;i<21;i++){
  const x=i*82,y=Math.floor(583+94*rnd());
  mid+=house(x,y,.81+rnd()*.34,'#302e56',i%4!==0);
 }
 for(let i=0;i<16;i++){
  const x=i*113,y=Math.floor(720+80*rnd());
  low+=house(x,y,1.19+rnd()*.36,'#222142',i%4===1);
 }
 const moon=g(tr(mobile?875:1400,164,mobile?.72:1,-14),
    o(0,0,312,'url(#@cool)')+o(0,0,149,'url(#@aura)')+dim(.14,o(0,0,90,'none','#ddd5fb',1.2)+o(0,0,72,'none','#ddd5fb',1.2))+
    p('M3-52A52 52 0 1 0 52 11A43 43 0 0 1 3-52Z','#ffe5a1')+sparkle(29,-21,1.25)+sparkle(50,-37,.47)+sparkle(-76,12,.6,'#ffb971'));
 const stage=p('M0 0H1600V900H0Z','url(#@sky)')+o(220,402,552,'url(#@cool)')+o(1240,440,490,'url(#@aura)')+
  dim(.67,stars)+moon+dim(.25,g(tr(1100,242,1.27),cloud)+g(tr(37,226,.91),cloud)+g(tr(291,141,.57),cloud)+g(tr(528,350,1.1),cloud))+
  p('M0 311L78 362 143 339 252 414 307 389 421 438 604 384 720 454 797 411 929 453 1095 373 1146 398 1207 352 1257 377 1314 321 1358 348 1453 299 1600 378V704H0Z','#40487b')+
  p('M0 438Q123 327 311 446T689 464T994 445T1242 441T1600 383V640H0Z','#393e6b')+
  dim(.76,far)+tower(203,431,1.15,'#353767')+tower(1428,479,1.4,'#353767')+tower(1500,449,.6,'#413a63')+
  tower(694,480,1.3,'#353767')+tower(873,481,.82,'#373965')+mid+o(1480,587,302,'url(#@golden)')+o(166,606,274,'url(#@aura)')+
  g(tr(100,724,1.9),willow)+g(tr(149,725,1.25),willow)+g(tr(1512,752,2.42),willow)+g(tr(1469,762,1.55),willow)+low+
  p('M0 808Q280 768 540 850T980 858T1600 802V900H0Z','#17172f');
 const floatLight=(x,y,s)=>g(tr(x,y,s,4),o(0,0,84,'url(#@golden)')+p('M-17-22Q0-29 17-22L20-12 14 17Q0 24-14 17L-20-12Z','url(#@lantern)')+o(0,18,13,'#d6614e','',0,3));
 const distant=floatLight(298,231,.62)+floatLight(258,259,.35)+floatLight(1341,328,.54)+floatLight(1503,275,.28)+floatLight(728,154,.44)+floatLight(878,261,.56)+floatLight(947,227,.29);
 function frame(){return line('M-8 32Q125 106 349 -17','#16152d',5)+line('M-9 38Q91 125 261-13','#282140',3)+
  p('M41 52 52 88 72 58Z M130 57 148 91 162 52Z M186 48 209 68 216 39Z','#8b4256')+
  p('M-8 613 174 706 142 724 133 900H-9Z','#131329')+
  p('M0 603Q70 666 196 702Q179 755 125 733Q82 752 44 720Q20 735-8 721Z','#29203e')+
  p('M0 605Q86 674 184 699L143 704 7 639Z','#573350')+
  p('M-12 625Q70 695 129 709Q110 739 78 725L78 712Q21 684-12 645Z','#463156')+
  line('M0 681Q84 721 191 701','#7c4358',4)+line('M130 742V900','#382544',5)+
  p('M-10 765H98L102 892H-10Z','#37203b')+p('M-8 783H82V866H-8Z','#a85751')+
  line('M17 781V869M59 781V869M-4 817H92','#37203b',7)+o(32,847,112,'url(#@golden)')+
  line('M0 842Q39 860 85 843','#f0a367',3)+p('M0 852 30 867 119 860 160 877 382 887 540 900H0Z','#100f25');
 }
 const left=mobile?548:0,right=mobile?1052:1600;
 const frameSide=(x,flip)=>g('translate('+x+' 0) scale('+(flip?-1:1)+' 1)',(mobile?g('scale(.57 1)',frame()):frame())+
   line('M'+(mobile?86:89)+' 53v75','#20162d',3)+g(tr(mobile?86:89,148,mobile?.6:.98,flip?4:-6),lamp)+
   (flip||mobile?'':line('M221 31V93','#2b203d',3)+g(tr(221,106,.48,8),lamp)));
 return svg(stage+distant+frameSide(left,false)+frameSide(right,true),
  mobile?'545 0 510 900':'0 0 1600 900','xMidYMid slice',defs);
}
const api=Object.freeze({icon,mark,hero,background});root.PackArt=api;
if(typeof module!=='undefined' && module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
