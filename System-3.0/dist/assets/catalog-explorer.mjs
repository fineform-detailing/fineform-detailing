import {listFor,descriptions,proposalPrice} from './commercial-preview.mjs';
const categories=[
 ['wash','Lavagens','Lavagens e detalhamento',['essential','premium','motoPremium']],
 ['interior','Interior','Estética interna',['leatherHydration','fabric','carpetCare']],
 ['paint','Pintura','Brilho e proteção da pintura',['polishLight','polishPremium','coating','paintIron','ceramicMaintenance','ceramicReview','motoPolish']],
 ['wheels','Rodas','Cuidados com as rodas',['wheelIron']],
 ['glass','Vidros','Cuidados com os vidros',['glassCare']],
 ['plastics','Plásticos','Proteção dos plásticos externos',['exteriorPlastic','plasticCoating']]
];
const short={essential:'Limpeza interna e externa para o dia a dia.',premium:'Lavagem detalhada com cera e tratamento completo dos vidros.',motoPremium:'Limpeza detalhada e proteção das superfícies acessíveis.',polishLight:'Realce de brilho da pintura em uma etapa.',polishPremium:'Correção técnica e acabamento da pintura.',coating:'Revestimento cerâmico e preparação da pintura.',paintIron:'Remoção de contaminantes da pintura.',ceramicMaintenance:'Conservação da proteção cerâmica existente.',ceramicReview:'Inspeção e manutenção periódica da proteção.',leatherHydration:'Limpeza superficial e hidratação do couro.',fabric:'Extração e limpeza dos bancos de tecido.',carpetCare:'Limpeza profunda de carpete e porta-malas.',wheelIron:'Remoção de resíduos ferrosos das rodas.',glassCare:'Antiembaçante interno e proteção dos vidros e retrovisores.',exteriorPlastic:'Renovação e proteção dos plásticos externos.',plasticCoating:'Proteção cerâmica dos plásticos externos.',motoPolish:'Realce e correção das áreas pintadas elegíveis.'};
export function catalogGroups(vehicle){
 const entries=listFor(vehicle),used=new Set();
 const groups=categories.map(([id,label,title,ids])=>({id,label,title,items:ids.map(id=>entries.find(s=>s.id===id)).filter(Boolean)})).filter(g=>g.items.length);
 for(const group of groups)for(const item of group.items)used.add(item.id);
 const remaining=entries.filter(item=>!used.has(item.id));if(remaining.length)groups.push({id:'other',label:'Outros',title:'Outros cuidados',items:remaining});
 return groups;
}

// A vehicle switch replaces the whole list. Release the previous observers and timers first.
const mounted = new WeakMap();
function followCategories(grid, groups) {
 const win = grid.ownerDocument.defaultView;
 const rail = grid.querySelector('.ff-rail');
 const list = grid.querySelector('.ff-catalog-groups');
 const dots = [...rail.querySelectorAll('[data-stop]')];
 const sections = [...list.children];
 const note = rail.querySelector('.ff-category-note');
 const scope = new win.AbortController();
 const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, {...opts, signal:scope.signal});
 let active = -1, timer, frame = 0, target = -1, settleTimer, drag;
 let offsets = [], gaps = [], line = 0, near = false, entered = false;
 const hide = () => {
  win.clearTimeout(timer);
  drag = null;
  note.classList.remove('is-shown','is-dragging');
  note.style.removeProperty('--drag');
 };
 // On narrow screens the space beside the rail belongs to the services.
 // Settle the label in the nearest gap so it never rests on a price or title.
 function alignNote(index) {
  if (win.innerWidth >= 1240 || drag || !gaps.length) return;
  const rect = dots[index].getBoundingClientRect();
  const center = rect.top + rect.height/2;
  const top = list.getBoundingClientRect().top;
  let dy = Infinity;
  for (const gap of gaps) {
   const y = gap + top;
   if (y < 108 || y > win.innerHeight - 100) continue;
   if (Math.abs(y - center) < Math.abs(dy)) dy = y - center;
  }
  const lift = Number.isFinite(dy) ? Math.round(dy) : 0;
  note.style.setProperty('--lift', lift+'px');
  note.style.setProperty('--stem-length', Math.abs(lift)+'px');
  note.style.setProperty('--stem-direction', lift > 0 ? -1 : 1);
  note.classList.toggle('is-offset', Math.abs(lift) > 9);
 }
 function show(index) {
  hide();
  alignNote(index);
  note.style.setProperty('--stop', index);
  note.firstElementChild.textContent = groups[index].label;
  note.classList.add('is-shown');
  timer = win.setTimeout(hide, 2600);
 }
 function select(index, announce = true) {
  if (active !== index) {
   dots[active]?.removeAttribute('aria-current');
   dots[index].setAttribute('aria-current','location');
   active = index;
  }
  if (announce) show(index);
 }
 // Group boundaries only need recalculating after layout changes. During a scroll
 // we read one rectangle per frame, and do no work away from the catalog.
 function sync() {
  frame = 0;
  if (!near || target >= 0) return;
  const bounds = list.getBoundingClientRect();
  const pos = line - bounds.top;
  if (bounds.bottom < 90 || bounds.top > win.innerHeight * .76) {
   if (entered) hide();
   entered = false;
   return;
  }
  let i = 0;
  while (i + 1 < offsets.length && offsets[i + 1] <= pos) i++;
  if (!entered || i !== active) select(i);
  entered = true;
 }
 function schedule() {
  if (near && !frame) frame = win.requestAnimationFrame(sync);
 }
 function measure() {
  line = Math.max(104, Math.round(win.innerHeight * .38));
  offsets = sections.map(section => section.offsetTop);
  if (win.innerWidth < 1240) {
   const cards = [...list.querySelectorAll('.ff-catalog-item')];
   const space = win.innerWidth <= 700 ? 7 : 8;
   gaps = cards.map(card => card.offsetTop - space);
   gaps.push(list.offsetHeight + space);
  } else gaps = [];
  if (note.classList.contains('is-shown')) alignNote(active);
  schedule();
 }
 function settle() {
  win.clearTimeout(settleTimer);
  target = -1;
  schedule();
 }
 function scroll() {
  if (target < 0) return schedule();
  win.clearTimeout(settleTimer);
  settleTimer = win.setTimeout(settle, 140);
 }
 function watch(enabled) {
  if (near === enabled) return;
  near = enabled;
  if (enabled) {
   on(win,'scroll',scroll,{passive:true});
   measure();
  } else {
   win.removeEventListener('scroll',scroll);
   hide();
   entered = false;
   settle();
  }
 }
 on(rail,'click',event => {
  const dot = event.target.closest('[data-stop]');
  if (!dot) return;
  const index = Number(dot.dataset.stop);
  if (index === active && entered) return show(index);
  target = index;
  entered = true;
  select(index);
  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches || grid.ownerDocument.body.classList.contains('motion-paused');
  win.scrollBy({top:sections[index].getBoundingClientRect().top - line + 12, behavior:reduced?'instant':'smooth'});
  win.clearTimeout(settleTimer);
  settleTimer = win.setTimeout(settle, 450);
 });
 on(note,'click',hide);
 on(note,'pointerdown',e=>{
  if (!e.isPrimary || e.button !== 0) return;
  win.clearTimeout(timer);
  drag = {id:e.pointerId, x:e.clientX};
  note.setPointerCapture?.(e.pointerId);
  note.classList.add('is-dragging');
 });
 on(note,'pointermove',e=>{
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x;
  note.style.setProperty('--drag', Math.max(-100, Math.min(100,dx))+'px');
 });
 on(note,'pointerup',e=>{
  if (drag?.id !== e.pointerId) return;
  if (Math.abs(e.clientX - drag.x) >= 24) hide();
  else show(active);
 });
 on(note,'pointercancel',()=>{ if (drag) show(active); });
 on(grid,'keydown',e=>{ if (e.key === 'Escape') hide(); });
 on(list,'click',hide);
 on(win,'resize',measure,{passive:true});
 on(win,'pageshow',measure);
 on(win,'scrollend',()=>{
  if (target >= 0) settle();
  if (note.classList.contains('is-shown')) alignNote(active);
 });
 select(0,false);
 const size = win.ResizeObserver && new win.ResizeObserver(measure);
 sections.forEach(section=>size?.observe(section));
 const observer = win.IntersectionObserver && new win.IntersectionObserver(entries=>watch(entries.at(-1).isIntersecting));
 if (observer) observer.observe(list);
 else if (win.requestAnimationFrame) watch(true);
 return () => {
  scope.abort();
  observer?.disconnect();
  size?.disconnect();
  win.clearTimeout(timer);
  win.clearTimeout(settleTimer);
  if (frame) win.cancelAnimationFrame(frame);
 };
}

export function mountCatalog(grid,{vehicle,money,escape,hold=false}) {
 mounted.get(grid)?.();
 const groups = catalogGroups(vehicle);
 const card = s => `<article class="ff-catalog-item${['premium','motoPremium'].includes(s.id)?' ff-catalog-premium':''}">
  <div class="ff-catalog-copy"><h3>${escape(s.label)}</h3><p>${escape(short[s.id]||descriptions[s.id]||'')}</p></div>
  <div class="ff-catalog-value"><span>A partir de</span><strong>${money(proposalPrice(s.id,vehicle))}</strong></div>
  <button type="button" class="ff-catalog-open" data-proposal-service="${s.id}" aria-label="Ver detalhes de ${escape(s.label)}"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 6 6 6-6 6"/></svg></button>
 </article>`;
 grid.classList.add('ff-catalog-explorer');
 grid.innerHTML = (hold?'<p class="booking-inline-notice">Novas solicitações temporariamente suspensas. Consulte seus pedidos existentes.</p>':'')+`
 <div class="ff-timeline">
  <nav class="ff-rail" aria-label="Categorias de serviços">
   ${groups.map((g,i)=>`<button type="button" data-stop="${i}" aria-label="${escape(g.label)}" aria-controls="ff-group-${g.id}"><span aria-hidden="true"></span></button>`).join('')}
   <button type="button" tabindex="-1" class="ff-category-note" aria-label="Fechar aviso da categoria"><span></span><svg class="ff-note-stem" aria-hidden="true" viewBox="0 0 30 60" preserveAspectRatio="none" fill="none"><path d="M30 0 C4 0 26 60 0 60" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>
  </nav>
  <div class="ff-catalog-groups">${groups.map(g=>`<section id="ff-group-${g.id}" data-catalog-group="${g.id}" aria-label="${escape(g.title)}">${g.items.map(card).join('')}</section>`).join('')}</div>
 </div>`;
 mounted.set(grid,followCategories(grid,groups));
}
