import {liveRelease,holdRelease} from './release-mode.mjs';
import {proposalPlans} from './care-versioned.mjs';
import {mountCatalog} from './catalog-explorer.mjs';
import {PREVIEW_PARAM,CATALOG,descriptions,proposalPrice} from './commercial-preview.mjs';
import {mountPublicBusiness} from './public-business.mjs';
import {mountCarePlans} from './care-plans.mjs';
import {renderFooter} from './footer.mjs';
import {mountFloatingNav} from './floating-nav.mjs';
import {mountHeaderGlass} from './header-glass.mjs';
import {services,extras,plans,findService,money,extraPrice,polishIds} from './catalog.mjs';
import {socialContacts,emailMessage,preferredContact,whatsappMessage} from './contacts.mjs';
const cfg=window.FINE_FORM_CONFIG||{};
const liveCatalog=liveRelease(),holdCatalog=holdRelease();
const previewCatalog=liveCatalog||holdCatalog||new URLSearchParams(location.search).get('catalog')===PREVIEW_PARAM;
const root=document.body.dataset.root||'./';
const $=(s,scope=document)=>scope.querySelector(s);
const $$=(s,scope=document)=>[...scope.querySelectorAll(s)];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const socialIcons={whatsapp:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18 3 21l5-1a9 9 0 1 0-3-2Z"/><path d="M9 7c-2 3 2 7 5 8l2-2-2-1-1 1c-2-1-3-2-3-4l1-1-2-1Z"/></svg>',instagram:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.5"/><circle class="icon-dot" cx="17" cy="7" r="1"/></svg>',tiktok:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v12a4 4 0 1 1-4-4M14 4c1 3 3 4 6 4"/></svg>',email:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg>'};
function socialMarkup(){return socialContacts(cfg).map(s=>'<a class="social-link" data-social="'+s.key+'" href="'+escape(s.url)+'"'+(s.key!=='email'?' target="_blank" rel="noopener noreferrer"':'')+'>'+socialIcons[s.key]+'<span>'+s.label+'</span></a>').join('');}
const header=$('[data-header]');
mountHeaderGlass(header);
if(header) mountCustomerHeader(header);

function mountCustomerHeader(host){
 const home=document.body.dataset.page==='home';
 const section=home?'':root;
 host.classList.add('ff-topbar');
 host.innerHTML=`<div class="ff-header-menu">
  <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="main-nav" aria-label="Abrir menu">
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M4 6.5h16"/><path d="M4 12h16"/><path d="M4 17.5h16"/>
   </svg>
  </button>
  <nav class="nav-links" id="main-nav" aria-label="Navegação principal" hidden>
   <a href="${section}#cuidados">Cuidados</a><a href="${section}#care">Planos</a>
   <a href="${section}#horarios">Horários</a><a href="${section}#avaliacoes">Avaliações</a>
   <a href="${root}acompanhar/">Meus pedidos</a><a href="${root}atendimento/">Pedir orçamento</a>
  </nav>
 </div>
 <a class="brand ff-header-mark" href="${home?'#conteudo':root}" aria-label="Fine Form, página inicial">
  <img src="${root}assets/fine-form-header.png" width="384" height="81" alt="" decoding="async">
 </a>
 <div class="ff-header-alerts">
  <button type="button" class="ff-bell" aria-expanded="false" aria-controls="ff-notifications" aria-label="Notificações">
   <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M10.45 3.42a1.55 1.55 0 0 1 3.1 0C17 4.13 19 6.93 19 10.54v1.09c0 1.75.54 2.82 1.63 4.1.95 1.11.23 2.77-1.35 2.77H4.72c-1.58 0-2.3-1.66-1.35-2.77C4.46 14.45 5 13.38 5 11.63v-1.09c0-3.61 2-6.41 5.45-7.12ZM9.15 20h5.7a3.01 3.01 0 0 1-5.7 0Z"/>
   </svg>
  </button>
  <section id="ff-notifications" aria-label="Notificações" hidden>
   <h2>Notificações</h2>
   <p role="status"></p>
   <a class="ff-order-link" href="${root}acompanhar/">Meus pedidos</a>
  </section>
 </div>`;
 const menu=$('.nav-toggle',host), bell=$('.ff-bell',host);
 const notices=$('#ff-notifications',host);
 const message=$('[role="status"]',notices), link=$('a',notices);
 let active=null, request;
 function resetNotices(){
  request?.abort();
  request=null;
  link.href=root+'acompanhar/';
  link.textContent='Meus pedidos';
  message.textContent='';
 }
 async function loadNotice(signal){
  const demo=!!$('meta[name="ff-demo"]');
  message.textContent='Buscando atualizações…';
  try{
   let latest;
   if(demo){
    const saved=JSON.parse(sessionStorage.getItem('ff-demo-order-v1')||'null');
    if(saved?.quote?.id && saved.token)latest={id:saved.quote.id,token:saved.token};
   }else{
    const {readOrders}=await import('./privacy-storage.mjs');
    if(signal.aborted)return;
    latest=readOrders(localStorage)[0];
   }
   if(!latest){
    message.textContent='Nenhum pedido salvo neste aparelho. Abra o link do seu pedido para acompanhar as novidades.';
    return;
   }
   const {api,trackingUrl,statusLabel}=await import('./system.mjs');
   if(signal.aborted)return;
   const {quote}=await api('/api/quotes/'+encodeURIComponent(latest.id),{token:latest.token,signal});
   if(signal.aborted)return;
   message.textContent=(demo?'Pedido de demonstração':'Último pedido')+' · '+(statusLabel[quote.status]||'Consulte o acompanhamento');
   link.href=trackingUrl(latest.id,latest.token);
   link.textContent='Acompanhar pedido';
  }catch{
   if(!signal.aborted)message.textContent='Não foi possível consultar as atualizações agora. Tente novamente mais tarde.';
  }
 }
 function close(restore=false){
  if(!active)return;
  const last=active;
  active=null;
  const panel=document.getElementById(last.getAttribute('aria-controls'));
  panel.hidden=true;
  panel.classList.remove('open');
  last.setAttribute('aria-expanded','false');
  if(last===menu)menu.setAttribute('aria-label','Abrir menu');
  else resetNotices();
  if(restore)last.focus({preventScroll:true});
 }
 for(const button of [menu,bell]){
  button.addEventListener('click',()=>{
   if(active===button){close();return;}
   close();
   active=button;
   const panel=document.getElementById(button.getAttribute('aria-controls'));
   button.setAttribute('aria-expanded','true');
   panel.hidden=false;
   panel.classList.add('open');
   if(button===menu)menu.setAttribute('aria-label','Fechar menu');
   else{
    request=new AbortController();
    loadNotice(request.signal);
   }
  });
 }
 document.addEventListener('click',e=>{
  if(!active)return;
  if(e.target.closest('a')&&notices.contains(e.target)){
   // Complete native navigation before removing a private tracking URL.
   window.setTimeout(()=>close(),0);
  }else if(!host.contains(e.target)||e.target.closest('a'))close();
 });
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape')close(true);});
 document.addEventListener('focusin',e=>{if(active&&!active.parentElement.contains(e.target))close();});
 window.addEventListener('ff:saved-data-cleared',()=>close());
 window.addEventListener('pagehide',()=>close());
 $$('.nav-links a',host).forEach(a=>{
  if(!a.hash&&new URL(a.href).pathname===location.pathname)a.setAttribute('aria-current','page');
 });
}
const footer=$('[data-footer]');
if(footer && document.body.dataset.page==='home'){
 footer.className='site-footer ff-footer-redesign';
 footer.innerHTML=renderFooter({root,config:cfg});
}

mountFloatingNav({root});
if(footer && document.body.dataset.page!=='home'){
 // O dock permanece flutuante e acessível; o rodapé editorial é exclusivo da Home.
 const dock=footer.querySelector('.ff-dock');
 if(dock)document.body.append(dock);
 footer.remove();
}
mountPublicBusiness();

$$('[data-social-links]').forEach(nav=>nav.innerHTML=socialMarkup());
const dialogs=$('#shared-dialogs');
if(dialogs)dialogs.innerHTML='<dialog id="content-dialog" class="dialog" aria-labelledby="dialog-title"><button class="dialog-close" aria-label="Fechar">×</button><div id="dialog-content"></div></dialog>';
const dialog=$('#content-dialog');
function showDialog(html){if(!dialog)return;$('#dialog-content').innerHTML=html;if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}dialog.scrollTop=0;$('#dialog-content').scrollTop=0;$('.dialog-close')?.focus({preventScroll:true});}
function closeDialog(){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
$('.dialog-close')?.addEventListener('click',closeDialog);
dialog?.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
let toastTimer;
function toast(message){const t=$('#toast');if(!t)return;t.textContent=message;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),4500);}
function contact(text='Olá, Mateus! Quero descobrir o cuidado indicado para meu veículo na Fine Form. Pode me orientar sobre as opções e a disponibilidade?'){
 if(document.querySelector('meta[name="ff-demo"]')){toast('Demonstração: nenhum contato real será enviado.');return false;}
 const route=preferredContact(cfg);
 if(route.kind==='email'){window.open(emailMessage(cfg,text),'_self');toast('Revise o e-mail e envie pelo seu aplicativo.');return true;}
 if(route.kind==='unavailable'){
  showDialog('<p class="eyebrow dark">ATENDIMENTO PESSOAL</p><h2 id="dialog-title">Vamos conversar.</h2><p>O canal de contato será disponibilizado em breve. Enquanto isso, você pode preparar seu resumo e baixá-lo para conversar com Mateus.</p><a class="button dark-button" href="'+root+'atendimento/">Preparar meu resumo ↗</a>');return false;
 }
 window.open(whatsappMessage(cfg,text),'_blank','noopener,noreferrer');
 toast('Revise a mensagem e toque em enviar no WhatsApp.');return true;
}
function emailContact(text){if(document.querySelector('meta[name="ff-demo"]')){toast('Demonstração: nenhum contato real será enviado.');return false;}const url=emailMessage(cfg,text);if(!url)return false;window.open(url,'_self');toast('Revise o e-mail e envie pelo seu aplicativo.');return true;}
window.ff={toast,contact,emailContact,config:cfg,escape,root,contactRoute:preferredContact(cfg)};
document.addEventListener('click',e=>{
 const contactButton=e.target.closest('[data-contact]');if(contactButton){e.preventDefault();contact();}
 if(e.target.closest('[data-privacy]'))location.href=root+'privacidade/';
 const serviceButton=e.target.closest('[data-service]');if(serviceButton)openService(serviceButton.dataset.service);
 const previewButton=e.target.closest('[data-proposal-service]');if(previewButton)openProposal(previewButton.dataset.proposalService);
 const extraButton=e.target.closest('[data-extra]');if(extraButton)openExtra(extraButton.dataset.extra);
 if(e.target.closest('[data-all-details]')){const d=previewCatalog?$('#service-grid'):$('.area-menu');if(d){d.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}}
});
function serviceDetails(service){
 if(!service.sections)return '<ul>'+service.includes.map(item=>'<li>'+escape(item)+'</li>').join('')+'</ul>';
 return '<div class="service-breakdown">'+service.sections.map(section=>'<section><h3>'+escape(section.title)+'</h3><ul>'+section.items.map(item=>'<li>'+escape(item)+'</li>').join('')+'</ul></section>').join('')+'</div>';
}
function openService(id){
 const s=findService(id);if(!s||s.id==='polishMedium')return;
 showDialog('<p class="eyebrow dark">'+'ETAPAS DO CUIDADO / '+(s.vehicle==='moto'?'MOTOS':'CARROS')+'</p><h2 id="dialog-title">'+s.label+'</h2><p>'+s.description+'</p>'+serviceDetails(s)+'<a class="button dark-button" href="'+root+'atendimento/?vehicle='+s.vehicle+'&service='+s.id+'">Solicitar este cuidado <span>↗</span></a>');
}
function openExtra(id){
 const item=extras.find(extra=>extra.id===id&&(extra.vehicle==='both'||extra.vehicle===menuVehicle));
 if(!item)return;
 showDialog('<p class="eyebrow dark">DETALHES DO TRATAMENTO / '+(menuVehicle==='moto'?'MOTOS':'CARROS')+'</p><h2 id="dialog-title">'+escape(item.label)+'</h2><p>'+escape(item.description)+'</p><a class="button dark-button" href="'+root+'atendimento/'+(item.id==='motoPolish'?'?vehicle=moto&mode=guidance&extra=motoPolish':'?vehicle='+menuVehicle+'&mode=guidance&extra='+encodeURIComponent(item.id))+'">Conversar sobre este cuidado <span aria-hidden="true">↗</span></a>');
}
let menuVehicle='car',menuAnimation=null;
const menuMotionAllowed=()=>window.ffMotion?.enabled?.()??!matchMedia('(prefers-reduced-motion: reduce)').matches;
window.addEventListener('ff:motion',event=>{if(!event.detail.enabled){menuAnimation?.cancel();menuAnimation=null;}});
function openProposal(id){
 const s=CATALOG[id];if(!Object.hasOwn(CATALOG,id)||!s||s.status!=='proposed')return;
 const list=items=>'<ul>'+items.map(item=>'<li>'+escape(item)+'</li>').join('')+'</ul>';
 const glass=id==='glassCare'||s.included?.includes('glassCare');
 const scope=id!=='glassCare'&&s.scope?list(s.scope):'';
 const glassInfo=glass?'<section class="ff-glass-scope">'+(id==='premium'?'<h3>Tratamento completo dos vidros</h3>':'')+list(CATALOG.glassCare.scope)+'<p class="ff-scope-note">A Fine Form não realiza polimento de vidros.</p></section>':'';
 const available=!holdCatalog&&s.status!=='future'&&s.priceCents!==null&&(!liveCatalog||s.status==='proposed');
 showDialog('<p class="eyebrow dark">'+(liveCatalog?'CUIDADO FINE FORM':holdCatalog?'SOLICITAÇÕES TEMPORARIAMENTE SUSPENSAS':'CATÁLOGO EM HOMOLOGAÇÃO')+'</p><h2 id="dialog-title">'+escape(s.label)+'</h2><p>'+escape(descriptions[id])+'</p>'+scope+glassInfo+(id==='premium'?'<p>Extração profunda, polimento de pintura e vitrificação são serviços à parte.</p>':'')+(available?'<p>Valores iniciais sujeitos à avaliação.</p><a class="button dark-button" href="'+root+'atendimento/?catalog='+PREVIEW_PARAM+'&vehicle='+menuVehicle+'&service='+encodeURIComponent(id)+'">Solicitar avaliação ↗</a>':'<p>'+(holdCatalog?'Novas solicitações temporariamente suspensas.': 'Em breve, após capacitação ou validação técnica. Não disponível para contratação.')+'</p>'));
}
function renderPreviewMenu(vehicle,grid){
 document.body.classList.add('ff-catalog-active');
 mountCatalog(grid,{vehicle,money,escape,hold:holdCatalog});
 const treatments=$('#paint-treatments');if(treatments)treatments.hidden=true;
 const area=$('#cuidados-por-area');if(area)area.hidden=true;
 $$('[data-menu-vehicle]').forEach(b=>{b.classList.toggle('active',b.dataset.menuVehicle===vehicle);b.setAttribute('aria-pressed',String(b.dataset.menuVehicle===vehicle));});
 const selector=$('.menu-tabs .segmented');if(selector)selector.dataset.vehicle=vehicle;
 menuVehicle=vehicle;window.dispatchEvent(new CustomEvent('ff:menu',{detail:{vehicle}}));
}
function renderMenu(vehicle='car',slide=false){
 const grid=$('#service-grid');if(!grid)return;
 if(previewCatalog){if(grid.children.length&&menuVehicle===vehicle)return;renderPreviewMenu(vehicle,grid);if(slide&&menuMotionAllowed()&&grid.animate){menuAnimation?.cancel();menuAnimation=grid.animate([{opacity:.72,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'ease-out'});}return;}
 if(vehicle===menuVehicle&&grid.children.length)return;
 menuAnimation?.cancel();menuAnimation=null;
 const ids=vehicle==='car'?['essential','premium']:['motoPremium'];
 grid.innerHTML=ids.map((id,i)=>{const s=findService(id);return '<article class="service-row '+(id==='premium'&&vehicle==='car'?'service-featured':'')+'"><span class="menu-number">0'+(i+1)+'</span><div class="menu-row-copy"><h3>'+s.label+'</h3><p class="service-positioning">'+escape(s.tag)+'</p><p>'+escape(s.description)+'</p></div><div class="menu-row-price"><small>ATENDIMENTO AVULSO</small><strong>'+money(s.price)+'</strong></div><button class="service-open" type="button" data-service="'+id+'" aria-label="Ver o que está incluído no '+s.label+'"><span>Ver etapas</span><b aria-hidden="true">↗</b></button></article>';}).join('');
 if(vehicle==='moto'){const motoPolish=extras.find(x=>x.id==='motoPolish');grid.innerHTML+='<article class="service-row"><span class="menu-number">02</span><div class="menu-row-copy"><h3>'+escape(motoPolish.label)+'</h3><p>'+escape(motoPolish.description)+'</p></div><div class="menu-row-price"><small>ATENDIMENTO AVULSO</small><strong>'+money(extraPrice(motoPolish,'moto'))+'</strong></div><button class="service-open" type="button" data-extra="motoPolish" aria-label="Ver detalhes do Polimento Premium para motos"><span>Ver detalhes</span><b aria-hidden="true">↗</b></button></article><article class="service-row service-featured care-moto-featured"><span class="menu-number">03</span><div class="menu-row-copy"><h3>Care Moto</h3><p>Duas lavagens Moto Premium por mês, para manter sua moto em dia.</p></div><div class="menu-row-price"><small>POR MÊS</small><strong>'+money(plans.find(p=>p.id==='careMoto').price)+'</strong></div><a class="service-open" href="'+root+'atendimento/?plan=careMoto"><span>Ver plano</span><b aria-hidden="true">↗</b></a></article>';}
 const treatments=$('#paint-treatments');
 if(treatments){treatments.hidden=vehicle!=='car';$('#treatment-grid').innerHTML=['polishLight','polishPremium','coating','ceramicMaintenance','ceramicReview'].map((id,i)=>{const s=findService(id);return '<article class="treatment-item"><span class="treatment-number">0'+(i+1)+'</span><div><h4>'+s.label+'</h4><p>'+escape(s.description)+'</p><button class="text-link" type="button" data-service="'+id+'">Ver o cuidado ↗</button></div><span class="treatment-price">'+money(s.price)+'</span></article>';}).join('');}
 $('#extra-menu').innerHTML=extras.filter(x=>(x.vehicle===vehicle||x.vehicle==='both')&&!(vehicle==='moto'&&x.id==='motoPolish')).map(x=>'<div class="extra-item"><div class="extra-title"><h4>'+x.label+'</h4><span>'+money(extraPrice(x,vehicle))+'</span></div><p>'+escape(x.description)+'</p><button class="text-link" type="button" data-extra="'+x.id+'" aria-label="Ver detalhes de '+escape(x.label)+'">Ver detalhes ↗</button></div>').join('');
 $$('[data-menu-vehicle]').forEach(b=>{b.classList.toggle('active',b.dataset.menuVehicle===vehicle);b.setAttribute('aria-pressed',String(b.dataset.menuVehicle===vehicle));});
 const selector=$('.menu-tabs .segmented');if(selector)selector.dataset.vehicle=vehicle;
 menuVehicle=vehicle;
 window.dispatchEvent(new CustomEvent('ff:menu',{detail:{vehicle}}));
 if(slide&&menuMotionAllowed()&&typeof grid.animate==='function'){
  const direction=vehicle==='moto'?1:-1;
  menuAnimation=grid.animate([{opacity:.35,transform:'translateX('+direction*18+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:360,easing:'cubic-bezier(.22,1,.36,1)'});
 }
}
$$('[data-menu-vehicle]').forEach(b=>b.addEventListener('click',()=>renderMenu(b.dataset.menuVehicle,true)));
renderMenu();
if($('#service-grid')&&!previewCatalog){const a=document.createElement('a');a.className='text-link';a.href=root+'?catalog='+PREVIEW_PARAM+'#cuidados';a.textContent='Conheça a proposta Fine Form 10/10 (homologação) ↗';$('#service-grid').after(a);}
if($('#plan-grid'))mountCarePlans($('#plan-grid'),{plans:previewCatalog?proposalPlans:plans,money,root});
if(holdCatalog)$$('.care-interest').forEach(a=>{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.textContent='Novas adesões suspensas';});

document.addEventListener('click',e=>{if(e.target.closest('[data-credits]'))showDialog('<h2 id="dialog-title">Créditos de imagem.</h2><p>As imagens ilustrativas da Fine Form foram fornecidas para este projeto em um pacote com seis composições. Não representam necessariamente instalações, veículos atendidos ou resultados reais.</p><p>Identidade visual e logotipo Fine Form mantidos. <a href="'+root+'creditos/">Ver todos os créditos ↗</a></p>');});
