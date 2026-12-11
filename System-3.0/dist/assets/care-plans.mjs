// Compare the three monthly plans without hiding any option.
export function mountCarePlans(host, {plans, money, root}) {
 const photos={
  careEssential:['fineform-studio.webp','Estúdio ilustrativo de estética automotiva, com carro cinza e iluminação de teto'],
  careFrequent:['fineform-facade.webp','Fachada angular ilustrativa de estúdio automotivo com veículo cinza'],
  careMoto:['fineform-wheels.webp','Detalhamento de uma roda de automóvel em estúdio ilustrativo']
 };
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const check='<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.3"/><path d="m6.5 10 2.2 2.3 4.8-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 const mark='<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M0 24.4 33.8 0H100v25.5H33.8v3.1L0 54.8V24.4ZM0 65.8l33.8-23H80v22H33.8v12.8L0 100V65.8Z"/></svg>';
 host.innerHTML='<div class="care-pricing-grid" aria-label="Planos Fine Form Care">'+plans.map(p=>{
  const photo=photos[p.id];
  const premium=p.id==='careFrequent';
  const id=escape(p.id), title=escape(p.name);
  const image=photo?'<div class="care-pricing-photo"><img src="'+escape(root+'assets/'+photo[0])+'" srcset="'+escape(root+'assets/'+photo[0].replace('.webp','-mobile.webp'))+' 720w, '+escape(root+'assets/'+photo[0])+' 1280w" sizes="(max-width:760px) calc(100vw - 64px), 340px" width="1280" height="720" decoding="async" alt="'+escape(photo[1])+'" loading="lazy"></div>':'';
  return '<article class="care-feature care-pricing-card'+(premium?' care-pricing-premium':'')+'" data-plan="'+id+'" aria-labelledby="plan-title-'+id+'"><div class="care-pricing-panel">'+image+'<div class="care-pricing-heading"><span class="care-pricing-mark">'+mark+'</span>'+(premium?'<span class="care-pricing-badge">Destaque</span>':'')+'</div><h3 id="plan-title-'+id+'">'+title+'</h3><div class="care-price"><strong>'+escape(money(p.price))+'</strong><span>/ mês</span></div><a class="button dark-button care-interest" href="'+escape(root+'atendimento/?plan='+encodeURIComponent(p.id))+'" aria-label="Escolher '+title+'">Escolher este Care <span aria-hidden="true">↗</span></a></div><div class="care-pricing-benefits"><h4>O que está incluso</h4><ul><li>'+check+'<p class="care-description">'+escape(p.description)+'</p></li><li>'+check+'<span>'+escape(p.visits)+' visitas mensais</span></li><li>'+check+'<span>1 veículo cadastrado</span></li></ul>'+(p.saving>0?'<dl class="care-facts"><div><dt>Economia no plano</dt><dd>'+escape(money(p.saving))+'</dd></div></dl>':'')+'</div></article>';
 }).join('')+'</div>';
}
