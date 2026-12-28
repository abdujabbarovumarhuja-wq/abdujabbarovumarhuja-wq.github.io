'use strict';
// Do not download/parse the multi-megabyte game engine on browsers that
// cannot create a WebGL context. The fallback remains explicitly labelled.
(async function bootFarm(){
 const badge=document.getElementById('rendererBadge');
 const script=src=>new Promise((resolve,reject)=>{let el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=()=>reject(Error('Failed local script '+src));document.body.appendChild(el)});
 let context=null,probe=null;
 try{probe=document.createElement('canvas');context=probe.getContext('webgl2',{failIfMajorPerformanceCaveat:false})||probe.getContext('webgl',{failIfMajorPerformanceCaveat:false})||probe.getContext('experimental-webgl');}catch{}
 document.documentElement.dataset.webglCapability=context?'supported':'unavailable';
 if(context){
  // Release the disposable capability probe before the actual engine requests its own context.
  try{context.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
  try{await script('vendor/babylon.js?v=9')}catch(err){console.warn(err)}
 }else{console.info('No WebGL context: legacy compatibility selected; Babylon assets not downloaded')}
 try{await script('game.js?v=11')}catch(err){
  console.error(err);if(badge){badge.textContent='ОШИБКА ЗАГРУЗКИ';badge.dataset.status='compatibility'}
  const notice=document.getElementById('rendererNotice');if(notice){notice.hidden=false;notice.querySelector('b').textContent='Не удалось загрузить игру';notice.querySelector('span').textContent='Обнови страницу. Сохранение не изменено.';}
 }
})();
