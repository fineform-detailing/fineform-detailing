// O topo reaparece antes de o cliente voltar ao início da página.
export function mountHeaderGlass(header, {win=window, threshold=24}={}) {
 if (!header) return () => {};
 const position=()=>Math.max(0,win.scrollY);
 let anchor=position(), hidden=false;
 function reveal(){
  anchor=position();
  hidden=false;
  header.classList.remove('is-retracted');
 }
 function reset(){
  reveal();
  header.classList.toggle('is-scrolled',anchor>threshold);
 }
 function update(){
  const y=position();
  header.classList.toggle('is-scrolled',y>threshold);
  if(hidden){
   // Uma leve subida intencional basta. Ignore oscilações de poucos pixels.
   anchor=Math.max(anchor,y);
   if(y<=threshold || anchor-y>=6)reveal();
   return;
  }
  anchor=Math.min(anchor,y);
  if(y<76 || y-anchor<16)return;
  anchor=y;
  if(header.querySelector('[aria-expanded="true"],:focus-visible'))return;
  hidden=true;
  header.classList.add('is-retracted');
 }
 reset();
 header.addEventListener('focusin',reveal);
 win.addEventListener('scroll',update,{passive:true});
 win.addEventListener('pageshow',reset);
 return ()=>{
  header.removeEventListener('focusin',reveal);
  win.removeEventListener('scroll',update);
  win.removeEventListener('pageshow',reset);
  reveal();
 };
}
