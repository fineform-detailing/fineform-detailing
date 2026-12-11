import {listFor,descriptions,proposalPrice} from './commercial-preview.mjs';
const categories=[
 ['wash','Lavagens','Lavagens e detalhamento',['essential','premium','motoPremium']],
 ['interior','Interior','Estética interna',['leatherHydration','fabric','carpetCare']],
 ['paint','Pintura','Brilho e proteção da pintura',['polishLight','polishPremium','coating','paintIron','ceramicMaintenance','ceramicReview','motoPolish']],
 ['wheels','Rodas','Cuidados com as rodas',['wheelIron']],
 ['glass','Vidros','Cuidados com os vidros',['glassCare']],
 ['plastics','Plásticos','Proteção dos plásticos externos',['exteriorPlastic','plasticCoating']]
];
const short={essential:'Limpeza interna e externa para o dia a dia.',premium:'Detalhamento completo, proteção e acabamento superior.',motoPremium:'Limpeza detalhada e proteção das superfícies acessíveis.',polishLight:'Realce de brilho da pintura em uma etapa.',polishPremium:'Correção técnica e acabamento da pintura.',coating:'Revestimento cerâmico e preparação da pintura.',paintIron:'Remoção de contaminantes da pintura.',ceramicMaintenance:'Conservação da proteção cerâmica existente.',ceramicReview:'Inspeção e manutenção periódica da proteção.',leatherHydration:'Limpeza superficial e hidratação do couro.',fabric:'Extração e limpeza dos bancos de tecido.',carpetCare:'Limpeza profunda de carpete e porta-malas.',wheelIron:'Remoção de resíduos ferrosos das rodas.',glassCare:'Tratamento de marcas e proteção dos vidros.',exteriorPlastic:'Renovação e proteção dos plásticos externos.',plasticCoating:'Proteção cerâmica dos plásticos externos.',motoPolish:'Realce e correção das áreas pintadas elegíveis.'};
export function catalogGroups(vehicle){
 const entries=listFor(vehicle),used=new Set();
 const groups=categories.map(([id,label,title,ids])=>({id,label,title,items:ids.map(id=>entries.find(s=>s.id===id)).filter(Boolean)})).filter(g=>g.items.length);
 for(const group of groups)for(const item of group.items)used.add(item.id);
 const remaining=entries.filter(item=>!used.has(item.id));if(remaining.length)groups.push({id:'other',label:'Outros',title:'Outros cuidados',items:remaining});
 return groups;
}
export function mountCatalog(grid,{vehicle,money,escape,hold=false}){
 const groups=catalogGroups(vehicle),total=groups.reduce((n,g)=>n+g.items.length,0);
 const pill=(id,label)=>'<button type="button" class="ff-catalog-chip" data-category="'+id+'" aria-pressed="'+(id==='all')+'">'+escape(label)+'</button>';
 const card=s=>'<article class="ff-catalog-item'+(s.id==='premium'?' ff-catalog-premium':'')+'"><div class="ff-catalog-copy"><h4>'+escape(s.label)+'</h4><p>'+escape(short[s.id]||descriptions[s.id]||'')+'</p></div><div class="ff-catalog-value"><span>A partir de</span><strong>'+money(proposalPrice(s.id,vehicle))+'</strong></div><button type="button" class="ff-catalog-open" data-proposal-service="'+s.id+'" aria-label="Ver detalhes de '+escape(s.label)+'"><span aria-hidden="true">↗</span></button></article>';
 grid.classList.add('ff-catalog-explorer');
 grid.innerHTML=(hold?'<p class="booking-inline-notice">Novas solicitações temporariamente suspensas. Consulte seus pedidos existentes.</p>':'')+'<div class="ff-catalog-controls"><h3>Explore os serviços</h3><div class="ff-catalog-filters" role="group" aria-label="Filtrar serviços por categoria">'+pill('all','Todos')+groups.map(g=>pill(g.id,g.label)).join('')+'</div><p class="ff-catalog-count" role="status" aria-live="polite">'+total+' serviços disponíveis</p></div><div class="ff-catalog-groups">'+groups.map(g=>'<section class="ff-catalog-group" data-catalog-group="'+g.id+'" aria-labelledby="ff-category-'+g.id+'"><div class="ff-catalog-heading"><h3 id="ff-category-'+g.id+'">'+escape(g.title)+'</h3><span>'+g.items.length+(g.items.length===1?' serviço':' serviços')+'</span></div><div class="ff-catalog-list">'+g.items.map(card).join('')+'</div></section>').join('')+'</div>';
 const chips=[...grid.querySelectorAll('[data-category]')],sections=[...grid.querySelectorAll('[data-catalog-group]')],count=grid.querySelector('.ff-catalog-count');
 for(const chip of chips)chip.addEventListener('click',()=>{const id=chip.dataset.category;for(const b of chips)b.setAttribute('aria-pressed',String(b===chip));for(const section of sections)section.hidden=id!=='all'&&section.dataset.catalogGroup!==id;const n=id==='all'?total:groups.find(g=>g.id===id).items.length;count.textContent=n+(n===1?' serviço disponível':' serviços disponíveis');});
}
