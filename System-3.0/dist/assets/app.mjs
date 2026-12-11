import {liveRelease,holdRelease} from './release-mode.mjs';
import {proposalPlans} from './care-versioned.mjs';
import {PREVIEW_PARAM,CATALOG,listFor,groupLabels,descriptions,proposalPrice} from './commercial-preview.mjs';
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
const brand='<a class="brand ff-header-mark" href="'+root+'" aria-label="Fine Form, página inicial"><img src="'+root+'assets/logo-transparent.svg" width="44" height="44" alt="" decoding="async"></a>';
const header=$('[data-header]');
mountHeaderGlass(header);
if(header)header.innerHTML='<div class="ff-header-menu"><button type="button" class="nav-toggle" aria-expanded="false" aria-controls="main-nav" aria-label="Abrir menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><nav class="nav-links" id="main-nav" aria-label="Navegação principal"><a href="'+root+'#cuidados">Cuidados</a><a href="'+root+'#care">Planos</a><a href="'+root+'#horarios">Horários</a><a href="'+root+'#avaliacoes">Avaliações</a><a href="'+root+'acompanhar/">Meus pedidos</a><a href="'+root+'atendimento/">Pedir orçamento</a></nav></div>'+brand;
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
$('.nav-toggle')?.addEventListener('click',e=>{const open=e.currentTarget.getAttribute('aria-expanded')!=='true';e.currentTarget.setAttribute('aria-expanded',String(open));e.currentTarget.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');$('#main-nav').classList.toggle('open',open);});
$$('.nav-links a').forEach(a=>a.addEventListener('click',()=>{$('#main-nav').classList.remove('open');$('.nav-toggle').setAttribute('aria-expanded','false');$('.nav-toggle').setAttribute('aria-label','Abrir menu');}));

document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#main-nav')?.classList.contains('open')){$('#main-nav').classList.remove('open');const toggle=$('.nav-toggle');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Abrir menu');toggle.focus();}});
document.addEventListener('click',event=>{if(!event.target.closest('[data-header]')&&$('#main-nav')?.classList.contains('open')){$('#main-nav').classList.remove('open');$('.nav-toggle').setAttribute('aria-expanded','false');$('.nav-toggle').setAttribute('aria-label','Abrir menu');}});
$$('.nav-links a').forEach(a=>{if(!a.hash&&new URL(a.href).pathname===location.pathname)a.setAttribute('aria-current','page');});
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
 if(e.target.closest('[data-all-details]')){const d=$('.area-menu');if(d){d.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}}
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
 const list=(id==='premium'?['Lavagem técnica, rodas, frestas e secagem.','Interior: aspiração e limpeza superficial de bancos, teto, cintos e acabamentos.','Cera duradoura, proteção de vidros e plásticos; couro compatível.','Inspeção final, aroma opcional e brinde.']:(s.scope||[])).map(item=>'<li>'+escape(item)+'</li>').join('');
 const available=!holdCatalog&&s.status!=='future'&&s.priceCents!==null&&(!liveCatalog||s.status==='proposed');
 showDialog('<p class="eyebrow dark">'+(liveCatalog?'CUIDADO FINE FORM':holdCatalog?'SOLICITAÇÕES TEMPORARIAMENTE SUSPENSAS':'CATÁLOGO EM HOMOLOGAÇÃO')+'</p><h2 id="dialog-title">'+escape(s.label)+'</h2><p>'+escape(descriptions[id])+'</p>'+(list?'<ul>'+list+'</ul>':'')+(id==='premium'?'<p class="ff-scope-note">Não inclui extração profunda, polimento ou vitrificação.</p>':'')+(available?'<p>Valores iniciais sujeitos à avaliação.</p><a class="button dark-button" href="'+root+'atendimento/?catalog='+PREVIEW_PARAM+'&vehicle='+menuVehicle+'&service='+encodeURIComponent(id)+'">Solicitar avaliação ↗</a>':'<p>'+(holdCatalog?'Novas solicitações temporariamente suspensas.': 'Em breve, após capacitação ou validação técnica. Não disponível para contratação.')+'</p>'));
}
function renderPreviewMenu(vehicle,grid){
 const rows=listFor(vehicle);grid.classList.add('ff-new-catalog');
 const cards=(items)=>items.map((s,i)=>'<article class="service-row '+(s.id==='premium'?'service-featured':'')+'"><span class="menu-number">'+String(i+1).padStart(2,'0')+'</span><div class="menu-row-copy"><h3>'+escape(s.label)+'</h3><p>'+escape(descriptions[s.id])+'</p></div><div class="menu-row-price"><small>'+ (s.priceCents===null||liveCatalog&&s.status==='validation'?'STATUS':'A PARTIR DE')+'</small><strong>'+(s.priceCents===null||liveCatalog&&s.status==='validation'?(s.status==='future'?'Em breve':'Sob validação'):money(proposalPrice(s.id,vehicle)))+'</strong></div><button class="service-open" type="button" data-proposal-service="'+s.id+'" aria-label="Ver detalhes de '+escape(s.label)+'"><span>Ver detalhes</span><b aria-hidden="true">↗</b></button></article>').join('');
 grid.innerHTML=(holdCatalog?'<p class="booking-inline-notice">Novas solicitações temporariamente suspensas. Consulte seus pedidos existentes.</p>':'')+cards(rows.filter(s=>s.group==='wash'));
 const treatments=$('#paint-treatments');if(treatments)treatments.hidden=true;
 const extraMenu=$('#extra-menu');if(extraMenu){extraMenu.classList.add('ff-new-catalog');extraMenu.innerHTML=Object.entries(groupLabels).filter(([group])=>group!=='wash').map(([group,label])=>{const entries=rows.filter(s=>s.group===group);return entries.length?'<section class="ff-treatment-group" aria-label="'+escape(label)+'"><h3>'+escape(label)+'</h3><div class="ff-treatment-cards">'+cards(entries)+'</div></section>':'';}).join('');}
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
