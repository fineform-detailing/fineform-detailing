import {CATALOG,VERSION,WASH_PRICES,quoteProposal} from './commercial-10-10.mjs';
export {CATALOG,VERSION,WASH_PRICES};
export const PREVIEW_PARAM='10-10';
export const isProposal=state=>state?.catalogVersion===VERSION;
export const groupLabels={wash:'Lavagem e detalhamento',interior:'Estética interna',correction:'Correção de pintura',coating:'Vitrificação',ceramic:'Manutenção cerâmica',protection:'Proteção',treatment:'Tratamentos',ppf:'PPF — em breve'};
export const compatible=(id,vehicle)=>Object.hasOwn(CATALOG,id)&&(CATALOG[id].vehicle===vehicle||CATALOG[id].vehicle==='both');
export const selectable=(id,vehicle)=>compatible(id,vehicle)&&CATALOG[id].status!=='future'&&CATALOG[id].priceCents!==null;
export const listFor=(vehicle,{includeFuture=false}={})=>Object.entries(CATALOG).filter(([id])=>includeFuture?compatible(id,vehicle):selectable(id,vehicle)).map(([id,s])=>({id,...s}));
export const descriptions={
 essential:'Lavagem segura, rodas, aspiração, painel, console, tapetes e vidros. Conservação periódica, sem proteção avançada.',
 premium:'Detalhamento interno e externo minucioso, cera de longa duração, proteção dos vidros e plásticos, acabamento e brinde. Não inclui extração profunda, polimento ou vitrificação.',
 motoPremium:'Detalhamento das superfícies acessíveis, rodas, tanque, banco, painel, frestas e proteção compatível. Sem motor, transmissão ou pretinho.',
 polishLight:'Realce de brilho em uma etapa, após inspeção e teste da pintura.',
 polishPremium:'Correção aprofundada da pintura elegível, com corte, refino e lustro conforme avaliação.',
 coating:'Preparação, polimento de realce e revestimento cerâmico compatível.',
 ceramicMaintenance:'Essencial e avaliação/manutenção da proteção existente.',
 ceramicReview:'Essencial, inspeção aprofundada e descontaminação compatível quando indicada.',
 leatherHydration:'Limpeza superficial e condicionamento do couro compatível.',
 fabric:'Extração dos bancos de tecido compatíveis; secagem a combinar.',
 carpetCare:'Higienização profunda de carpete e porta-malas vazio.',
 fullClean:'Higienização profunda do interior acessível e proteção; sem desmontagem.',
 fabricProtection:'Proteção de tecidos compatíveis, limpos e secos; depende de validação.',
 exteriorPlastic:'Limpeza e proteção de manutenção dos plásticos externos.',
 plasticCoating:'Revestimento cerâmico de plásticos externos compatíveis.',
 wheelIron:'Descontaminação ferrosa das rodas acessíveis.',
 paintIron:'Descontaminação da pintura quando indicada.',
 glassCare:'Tratamento técnico e remoção de marcas removíveis, com proteção compatível.',
 motoPolish:'Polimento de áreas pintadas elegíveis da moto.',
 motoCoating:'Proteção cerâmica de pintura de moto, após validação.',
 ppfContact:'Maçanetas, bordas e soleiras.',ppfSelect:'Peças selecionadas.',ppfFront:'Proteção frontal.',ppfFull:'Cobertura integral elegível.',ppfMoto:'Áreas selecionadas da motocicleta.'
};
export function proposalPrice(id,vehicle,porte='P'){
 if(!compatible(id,vehicle))return null;
 const s=CATALOG[id];
 if(vehicle==='car'&&Object.hasOwn(WASH_PRICES,porte)&&Object.hasOwn(WASH_PRICES[porte],id))return WASH_PRICES[porte][id]/100;
 const n=vehicle==='moto'&&s.motoPriceCents!=null?s.motoPriceCents:s.priceCents;
 return n===null?null:n/100;
}
export function coveredIds(ids){
 const selected=new Set(ids||[]),covered=new Set();
 for(const id of selected)if(Object.hasOwn(CATALOG,id))for(const included of CATALOG[id].included||[])if(Object.hasOwn(CATALOG,included))covered.add(included);
 if(selected.has('premium'))covered.add('essential');
 return [...covered].sort();
}
export function proposalBudget(state){
 if(!Array.isArray(state.proposalIds)||state.proposalIds.length===0)return {items:[],gross:0,discount:0,total:0,recurring:0,additional:0,hasBase:false,requiresReview:true,catalogVersion:VERSION};
 const q=quoteProposal({vehicle:state.vehicle,porte:state.vehicle==='car'?state.porte:undefined,ids:state.proposalIds});
 return {items:q.lines.map(x=>({id:x.id,label:x.label,price:x.priceCents/100,kind:x.label===CATALOG[x.id].label?'service':'complement'})),gross:q.subtotalCents/100,discount:0,total:q.subtotalCents/100,recurring:0,additional:0,hasBase:false,requiresReview:true,bookable:false,catalogVersion:VERSION,porte:q.porte,requested:q.requested.map(id=>({id,label:CATALOG[id].label})),included:[...new Set([...q.included,...coveredIds(q.lines.map(x=>x.id))])].filter(id=>!q.lines.some(x=>x.id===id)).sort().map(id=>({id,label:CATALOG[id].label})),reviewReasons:q.reviewReasons};
}
export function proposalSummary(state,money,budget){
 const b=budget||proposalBudget(state);
 const clean=s=>String(s||'').replace(/[\r\n]+/g,' ').trim();
 return ['Olá, Mateus! Gostaria de uma avaliação da Fine Form.','Sou '+clean(state.name)+'.','Veículo: '+clean(state.model)+(state.porte?' · Porte '+state.porte:''),'Catálogo em homologação — orçamento sujeito à confirmação.',...b.items.map(x=>x.label+' — '+money(x.price)),...(b.included||[]).map(x=>x.label+' — contemplado'), 'Subtotal estimado: '+money(b.total),...(b.reviewReasons||[]).slice(1), 'Data: '+(state.date?state.date.split('-').reverse().join('/'):'A combinar')+(state.time?' · '+state.time:''),...(state.notes?['Observações: '+clean(state.notes)]:[])].join('\n');
}
