import {newPlan} from './care-versioned.mjs';
// Fine Form Care — native horizontal scrolling; commercial data remains in the active catalog.
export function mountCarePlans(host,{plans,money,root}){
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const check='<span class="care-check" aria-hidden="true">✓</span>';
 const arrow=direction=>'<span aria-hidden="true">'+(direction===1?'→':'←')+'</span>';
 const car='<path d="m4 15 1.7-5.3A3 3 0 0 1 8.5 8h7a3 3 0 0 1 2.8 1.7L20 15M4 15h16v5h-3v-2H7v2H4zM6.5 15.5h2M15.5 15.5h2M3 12h2m14 0h2"/>';
 const moto='<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="m5.5 17.5 5-7.5h3l5 7.5M8 10h-3m8.5 0L16 6h3m-8.5 11.5h4.5"/>';
 const captions={careEssential:'Lavagens programadas e manutenção recorrente.',careFrequent:'Mais cuidado e acabamento, mês após mês.',careMoto:'Plano pensado para motos e rotina prática.'};
 const cards=plans.map(p=>{
  const premium=p.id==='careFrequent',id=escape(p.id),title=escape(p.name),contract=p.careVersion?newPlan(p.id):null;
  const href=root+'atendimento/?'+(p.careVersion?'care=10-10&':'')+'plan='+encodeURIComponent(p.id);
  const pictogram='<span class="care-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(p.vehicle==='moto'?moto:car)+'</svg>'+(premium?'<span class="care-spark">✦</span>':'')+'</span>';
  const visits=contract?contract.essential+contract.premium+contract.moto:p.visits;
  const benefits=(Number.isInteger(visits)&&visits>0?'<li>'+check+'<span>'+visits+' visitas mensais</span></li>':'')+'<li>'+check+'<p class="care-description">'+escape(p.description)+'</p></li><li>'+check+'<span>1 veículo cadastrado'+(contract?.porte?' · porte '+escape(contract.porte):'')+'</span></li>';
  return '<article class="care-feature care-pricing-card'+(premium?' care-pricing-premium':'')+'" data-plan="'+id+'" aria-labelledby="plan-title-'+id+'"><div class="care-pricing-panel"><div class="care-pricing-heading">'+pictogram+(premium?'<span class="care-pricing-badge">✦ Destaque</span>':'')+'</div><h3 id="plan-title-'+id+'">'+title+'</h3><p class="care-plan-caption">'+escape(captions[p.id]||'Cuidado recorrente para seu veículo.')+'</p><div class="care-price"><strong>'+escape(money(p.price))+'</strong><span>/mês</span></div></div><div class="care-pricing-benefits"><ul>'+benefits+'</ul>'+(p.saving>0?'<dl class="care-facts"><div><dt>Economia no plano</dt><dd>'+escape(money(p.saving))+'</dd></div></dl>':'')+'<a class="button dark-button care-interest" href="'+escape(href)+'" aria-label="Escolher '+title+'">'+(premium?'Assinar Premium':'Quero esse plano')+'</a></div></article>';
 }).join('');
 host.innerHTML='<div class="care-carousel-toolbar"><span class="care-carousel-hint">Deslize para explorar os planos</span><div class="care-carousel-arrows"><button type="button" data-care-prev aria-label="Plano anterior" disabled>'+arrow(-1)+'</button><button type="button" data-care-next aria-label="Próximo plano">'+arrow(1)+'</button></div></div><div class="care-pricing-grid" tabindex="0" role="region" aria-roledescription="carrossel" aria-label="Planos Fine Form Care">'+cards+'</div><div class="care-carousel-footer"><div class="care-carousel-dots" role="group" aria-label="Navegar pelos planos">'+plans.map((p,i)=>'<button type="button" data-care-slide="'+i+'" aria-label="Mostrar '+escape(p.name)+'" aria-current="'+(i===0?'true':'false')+'"><span></span></button>').join('')+'</div><span class="care-carousel-count" aria-hidden="true">01 / '+String(plans.length).padStart(2,'0')+'</span><span class="care-carousel-status sr-only" role="status" aria-live="polite"></span></div>';
 const track=host.querySelector('.care-pricing-grid'),items=[...track.children],dots=[...host.querySelectorAll('[data-care-slide]')],prev=host.querySelector('[data-care-prev]'),next=host.querySelector('[data-care-next]'),count=host.querySelector('.care-carousel-count'),status=host.querySelector('.care-carousel-status'),win=host.ownerDocument.defaultView;
 let active=0;
 function offset(i){return items[i].getBoundingClientRect().left-items[0].getBoundingClientRect().left;}
 function render(i,announce=false){active=i;dots.forEach((dot,n)=>dot.setAttribute('aria-current',String(n===i)));prev.disabled=i===0;next.disabled=i===items.length-1;count.textContent=String(i+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');if(announce)status.textContent=plans[i].name;}
 function select(i){i=Math.max(0,Math.min(i,items.length-1));if(typeof track.scrollTo==='function'){const reduce=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;track.scrollTo({left:offset(i),behavior:reduce?'instant':'smooth'});}render(i,true);}
 function sync(){if(track.clientWidth===0)return;let i=0,distance=Infinity;for(let n=0;n<items.length;n++){const d=Math.abs(track.scrollLeft-offset(n));if(d<distance){distance=d;i=n;}}if(track.scrollLeft>1&&track.scrollLeft>=track.scrollWidth-track.clientWidth-2)i=items.length-1;render(i,i!==active);}
 track.addEventListener('scroll',sync,{passive:true});
 prev.addEventListener('click',()=>select(active-1));next.addEventListener('click',()=>select(active+1));dots.forEach((dot,i)=>dot.addEventListener('click',()=>select(i)));
 track.addEventListener('keydown',event=>{if(event.target!==track||event.altKey||event.ctrlKey||event.metaKey)return;const keys={ArrowRight:active+1,ArrowLeft:active-1,Home:0,End:items.length-1};if(event.key in keys){event.preventDefault();select(keys[event.key]);}});
 return {select};
}
