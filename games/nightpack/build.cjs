'use strict';
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process'), crypto = require('node:crypto');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const font=f=>fs.readFileSync(f).toString('base64');
let html=read('src/page.html');
const css=read('src/style.css').replace('%%MANROPE%%',font('fonts/manrope.ttf')).replace('%%LORA%%',font('fonts/lora.ttf'));
html=html.replace('/*STYLE*/',()=>css);
for(const [key,file] of Object.entries({ENGINE:'engine.js',ART:'art.js',AUDIO:'audio.js',MAIN:'src/main.js'})){
  const src=read(file);
  new Function(src);
  html=html.replace('/*'+key+'*/',()=>src.replace(/<\/script/gi,'<\\/script'));
}
const license=['manrope','lora'].map(p=>read('fonts/'+p+'-LICENSE.txt')).join('\n\n');
html=html.replace('<!--LICENSES-->',()=>'<script type="text/plain" id="font-licenses">'+license+'</script>');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',html);
console.log('dist/index.html', Buffer.byteLength(html), crypto.createHash('sha256').update(html).digest('hex'));
if (process.argv.includes('--zip')) {
  for(const [name,cwd,files] of [['Nightpack-Bazaar-Web.zip','dist',['index.html']],['Nightpack-Bazaar-Source.zip','.', ['README.md','build.cjs','engine.js','audio.js','art.js','src','fonts','tests']]]){
    const p=path.resolve(name);
    const proc=cp.spawnSync('zip',['-X','-q','-r','-',...files],{cwd,maxBuffer:20*1024*1024});
    if(proc.status) throw Error(proc.stderr.toString('utf8'));
    fs.writeFileSync(p,proc.stdout);
    cp.execFileSync('unzip',['-tq',p]);console.log(name,proc.stdout.length,crypto.createHash('sha256').update(proc.stdout).digest('hex'));
  }
}
