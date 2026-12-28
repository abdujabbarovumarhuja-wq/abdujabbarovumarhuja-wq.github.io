const badge=document.getElementById('renderMode');
try{
  // A failed graphics initialization leaves the original demo untouched.
  await import('./main3d.js');
}catch(err){
  console.error('Snowbound 3D initialization failed; using compatibility view',err);
  const old=document.getElementById('world');const canvas=old.cloneNode(false);old.replaceWith(canvas);
  badge.textContent='COMPATIBILITY · 2D';badge.style.color='#f4c580';
  document.getElementById('zoomBtn').textContent='＋';
  const script=document.createElement('script');script.src='./compat.js';document.body.append(script);
}
