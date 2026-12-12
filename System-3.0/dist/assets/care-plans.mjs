// Homepage comparison only. All commercial terms come from the active catalog.
export function mountCarePlans(host,{plans,money,root}){
 const photos={
  careEssential:['care-essencial',1200,675,'Vista frontal do estúdio Fine Form'],
  careFrequent:['care-premium',1200,900,'Vista frontal aproximada do estúdio Fine Form'],
  careMoto:['care-moto',1200,675,'Vista em perspectiva do estúdio Fine Form']
 };
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const check='<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.3"/><path d="m6.5 10 2.2 2.3 4.8-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 const mark='<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M0 24.4 33.8 0H100v25.5H33.8v3.1L0 54.8V24.4ZM0 65.8l33.8-23H80v22H33.8v12.8L0 100V65.8Z"/></svg>';
 host.innerHTML='<div class="care-pricing-grid" aria-label="Planos Fine Form Care">'+plans.map(p=>{
  const photo=photos[p.id],premium=p.id==='careFrequent',id=escape(p.id),title=escape(p.name);
  const href=root+'atendimento/?'+(p.careVersion?'care=10-10&':'')+'plan='+encodeURIComponent(p.id);
  const image=photo?'<div class="care-pricing-photo"><picture><source media="(max-width: 760px)" srcset="'+escape(root+'assets/'+photo[0]+'-mobile.webp')+'"><img src="'+escape(root+'assets/'+photo[0]+'.webp')+'" width="'+photo[1]+'" height="'+photo[2]+'" decoding="async" alt="'+escape(photo[3])+'" loading="lazy"></picture></div>':'';
  const benefits='<li>'+check+'<p class="care-description">'+escape(p.description)+'</p></li>'+(Number.isInteger(p.visits)&&p.visits>0?'<li>'+check+'<span>'+p.visits+' visitas mensais</span></li>':'')+'<li>'+check+'<span>1 veículo cadastrado</span></li>';
  return '<article class="care-feature care-pricing-card'+(premium?' care-pricing-premium':'')+'" data-plan="'+id+'" aria-labelledby="plan-title-'+id+'"><div class="care-pricing-panel">'+image+'<div class="care-pricing-heading"><span class="care-pricing-mark">'+mark+'</span>'+(premium?'<span class="care-pricing-badge">Destaque</span>':'')+'</div><h3 id="plan-title-'+id+'">'+title+'</h3><div class="care-price"><strong>'+escape(money(p.price))+'</strong><span>/ mês</span></div><a class="button dark-button care-interest" href="'+escape(href)+'" aria-label="Escolher '+title+'">Escolher plano <span aria-hidden="true">↗</span></a></div><div class="care-pricing-benefits"><h4>O que está incluso</h4><ul>'+benefits+'</ul>'+(p.saving>0?'<dl class="care-facts"><div><dt>Economia no plano</dt><dd>'+escape(money(p.saving))+'</dd></div></dl>':'')+'</div></article>';
 }).join('')+'</div>';
}
