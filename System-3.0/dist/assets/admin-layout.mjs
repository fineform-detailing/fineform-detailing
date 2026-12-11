// Presentation only: keep the existing forms, permissions and event handlers.
let previousReference='',previousSection='summary';
const sections=[
 ['summary','Resumo','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
 ['service','Atendimento','m5 12 4 4L19 6'],
 ['customer','Cliente','M20 21v-2a7 7 0 0 0-14 0v2 M13 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8'],
 ['history','Histórico','M3 11a9 9 0 1 1 2 7 M3 4v7h7 M12 7v5l3 2']
];
const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+path+'"/></svg>';
export function revealQuoteSection(element){
 const panel=element?.closest('[data-quote-panel]');
 if(!panel)return;
 const frame=panel.closest('.ff-quote-view');
 frame?.querySelector('[data-order-section="'+panel.dataset.quotePanel+'"]')?.click();
}
export function organizeQuoteView(detail){
 const document=detail.ownerDocument;
 const frame=detail.querySelector('.ff-quote-view');
 if(!frame||frame.querySelector('.ff-order-body'))return;
 const head=frame.querySelector('.ff-quote-head');
 if(!head)return;
 const reference=head.querySelector('h2')?.textContent||'';
 if(reference!==previousReference){previousReference=reference;previousSection='summary';}
 const body=document.createElement('div');body.className='ff-order-body';
 const footer=document.createElement('footer');footer.className='ff-order-footer';
 footer.innerHTML='<nav class="ff-order-tabs" role="tablist" aria-label="Áreas do pedido">'+sections.map(([id,label,path])=>'<button type="button" role="tab" id="ff-order-tab-'+id+'" data-order-section="'+id+'" aria-controls="ff-order-panel-'+id+'" aria-selected="false" tabindex="-1">'+icon(path)+'<span>'+label+'</span></button>').join('')+'</nav>';
 const panels={};
 for(const [id,label] of sections){
  const panel=document.createElement('section');
  panel.id='ff-order-panel-'+id;panel.dataset.quotePanel=id;panel.className='ff-order-panel';
  panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','ff-order-tab-'+id);
  panel.tabIndex=0;panel.hidden=true;panels[id]=panel;body.append(panel);
 }
 // Move live nodes instead of cloning: typed values and all listeners survive.
 for(const node of [...frame.children]){
  if(node===head)continue;
  let section='service';
  if(node.matches('.ff-quote-facts,.ff-quote-services'))section='summary';
  else if(node.matches('#ff-quote-vehicle,.ff-order-customer-profile')||node.querySelector('[data-loyalty]'))section='customer';
  else if(node.matches('.ff-quote-security,.ff-quote-history'))section='history';
  if(node.matches('hr')){node.remove();continue;}
  if(node.matches('.ff-quote-services,.ff-quote-history'))node.open=true;
  panels[section].append(node);
 }
 const quick=panels.service.querySelector('.ff-quote-quick'),edit=panels.service.querySelector('#ff-quote-edit');
 if(quick&&edit)quick.append(edit);
 const care=panels.service.querySelector('.ff-quote-care');if(care)panels.summary.append(care);
 // Keep the event timeline first; dangerous operations remain collapsed below it.
 const timeline=panels.history.querySelector('.ff-quote-history');
 if(timeline)panels.history.prepend(timeline);
 const profile=panels.customer.querySelector('.ff-order-customer-profile');
 if(profile)panels.customer.prepend(profile);
 const back=document.createElement('button');
 back.type='button';back.className='ff-order-back';back.dataset.closeDialog='';
 back.setAttribute('aria-label','Fechar pedido e voltar ao painel');
 back.innerHTML='<span aria-hidden="true">←</span> Painel';
 head.prepend(back);
 const context=document.createElement('p');context.className='ff-order-context';context.setAttribute('aria-live','polite');head.append(context);
 frame.append(body,footer);
 const tabs=[...footer.querySelectorAll('[role="tab"]')];
 function activate(id,{focus=false,scroll=true}={}){
  if(!panels[id])return;
  const leaving=Object.values(panels).find(panel=>!panel.hidden);
  if(leaving)leaving.dataset.scroll=String(body.scrollTop);
  for(const button of tabs){
   const active=button.dataset.orderSection===id;
   button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
   if(active&&focus)button.focus();
  }
  for(const [key,panel] of Object.entries(panels))panel.hidden=key!==id;
  frame.dataset.section=id;previousSection=id;
  context.textContent=sections.find(([key])=>key===id)[1];
  if(scroll&&leaving!==panels[id])body.scrollTop=Number(panels[id].dataset.scroll)||0;
  // A short, non-blocking transition makes the current scope legible.
  // The live DOM is not re-created: form values and handlers remain intact.
  const win=document.defaultView;
  const reduced=typeof win?.matchMedia==='function'&&win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(leaving!==panels[id]&&!reduced&&!document.body.classList.contains('motion-paused')&&typeof panels[id].animate==='function'){
   panels[id].getAnimations?.().forEach(animation=>animation.cancel());
   panels[id].animate([{opacity:.82},{opacity:1}],{duration:260,easing:'cubic-bezier(.22,1,.36,1)'});
  }
 }
 footer.addEventListener('click',event=>{
  const button=event.target.closest('[data-order-section]');
  if(button)activate(button.dataset.orderSection);
 });
 footer.addEventListener('keydown',event=>{
  const current=tabs.indexOf(event.target);
  if(current<0)return;
  let index;
  if(event.key==='ArrowRight')index=(current+1)%tabs.length;
  else if(event.key==='ArrowLeft')index=(current+tabs.length-1)%tabs.length;
  else if(event.key==='Home')index=0;
  else if(event.key==='End')index=tabs.length-1;
  else return;
  event.preventDefault();activate(tabs[index].dataset.orderSection,{focus:true});
 });
 // Native form validation must also expose a field in a currently hidden area.
 frame.addEventListener('invalid',event=>revealQuoteSection(event.target),true);
 activate(previousSection,{scroll:false});
}
