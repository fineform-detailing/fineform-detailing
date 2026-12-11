// Manual navigation keeps each plan readable without advancing while someone reads.
export function mountCarePlans(host, {plans, money, root}) {
 const photos=[['fineform-studio.webp','Carro preto no estúdio ilustrativo Fine Form, com carrinho de detalhamento',1280,720],['fineform-facade.webp','BMW preta com reflexos da iluminação geométrica no estúdio ilustrativo Fine Form',1280,720],['fineform-wheels.webp','Moto esportiva preta e verde no estúdio ilustrativo Fine Form',1280,720]];
 const choices=plans.map((p,i)=>
  '<button type="button" data-plan-index="'+i+'" aria-label="'+p.name+'" aria-pressed="'+(i===0)+'">'+p.name.replace(/^Care /,'')+'</button>'
 ).join('');
 const features=plans.map((p,i)=>{
  const [photo,alt,width,height]=photos[i];
  const src=root+'assets/'+photo;
  const href=root+'atendimento/?'+(p.careVersion?'care=10-10&':'')+'plan='+p.id;
  return '<article class="care-feature" data-plan="'+p.id+'" aria-labelledby="plan-title-'+p.id+'"'+(i?' hidden':'')+'>'+
   '<div class="care-photo"><img src="'+src+'" srcset="'+src.replace('.webp','-mobile.webp')+' 720w, '+src+' '+width+'w" sizes="(max-width:812px) calc(100vw - 44px), 760px" width="'+width+'" height="'+height+'" decoding="async" alt="'+alt+'" loading="lazy" draggable="false">'+
   '<div class="care-caption"><h3 id="plan-title-'+p.id+'">'+p.name+'</h3><p class="care-description">'+p.description+'</p></div></div>'+
   '<div class="care-copy"><div class="care-price"><strong>'+money(p.price)+'</strong><span>/ mês</span></div>'+
   (p.saving>0?'<p class="care-facts">Economize '+money(p.saving)+'</p>':'')+
   '<a class="button dark-button care-interest" aria-label="Escolher '+p.name+'" href="'+href+'">Escolher <span aria-hidden="true">↗</span></a></div></article>';
 }).join('');
 host.innerHTML='<div class="care-controls"><div class="care-selectors" role="group" aria-label="Escolher plano">'+choices+'</div></div>'+
  '<div class="care-stage" role="region" aria-roledescription="carrossel" aria-label="Planos Fine Form Care" tabindex="0">'+features+'</div>'+
  '<p class="care-status sr-only" role="status" aria-live="polite" aria-atomic="true"></p>';
 const stage=host.querySelector('.care-stage'), cards=[...host.querySelectorAll('.care-feature')], selectors=[...host.querySelectorAll('[data-plan-index]')];
 let active=0, gesture=null;
 function select(index){
  const next=(index+plans.length)%plans.length;if(next===active)return;
  const moveFocus=cards[active].contains(host.ownerDocument.activeElement);
  active=next;
  cards.forEach((card,i)=>{card.hidden=i!==active;});
  selectors.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===active)));
  host.querySelector('.care-status').textContent=plans[active].name+', '+money(plans[active].price)+' por mês. Plano '+(active+1)+' de '+plans.length+'.';
  if(moveFocus)cards[active].querySelector('a').focus({preventScroll:true});
  host.dispatchEvent(new host.ownerDocument.defaultView.CustomEvent('ff:plan',{detail:{id:plans[active].id}}));
 }
 host.querySelectorAll('[data-plan-step]').forEach(button=>button.addEventListener('click',()=>select(active+Number(button.dataset.planStep))));
 selectors.forEach(button=>button.addEventListener('click',()=>select(Number(button.dataset.planIndex))));
 host.addEventListener('keydown',event=>{
  const keys={ArrowRight:active+1,ArrowLeft:active-1,Home:0,End:plans.length-1};
  if(!(event.key in keys)||event.altKey||event.ctrlKey||event.metaKey)return;
  event.preventDefault();select(keys[event.key]);
  if(event.target.closest('[data-plan-index]'))selectors[active].focus({preventScroll:true});
 });
 stage.addEventListener('pointerdown',event=>{
  if(event.isPrimary===false||event.button>0||event.target.closest('a,button'))return;
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
  try{stage.setPointerCapture(event.pointerId);}catch{}
 });
 stage.addEventListener('pointerup',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;gesture=null;
  if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)select(active+(dx<0?1:-1));
 });
 stage.addEventListener('pointercancel',()=>{gesture=null;});
 stage.addEventListener('lostpointercapture',()=>{gesture=null;});
 return {select};
}
