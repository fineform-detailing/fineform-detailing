import {CATALOG,VERSION,WASH_PRICES,quoteProposal,coveredIds,servicePriceCents} from './commercial-10-10.mjs';
export {CATALOG,VERSION,WASH_PRICES,coveredIds};
export const PREVIEW_PARAM='10-10';
export const isProposal=state=>state?.catalogVersion===VERSION;
export const groupLabels={wash:'Lavagem e detalhamento',interior:'Estética interna',correction:'Correção de pintura',coating:'Vitrificação',ceramic:'Manutenção cerâmica',protection:'Proteção',treatment:'Tratamentos',ppf:'PPF — em breve'};
export const compatible=(id,vehicle)=>Object.hasOwn(CATALOG,id)&&(CATALOG[id].vehicle===vehicle||CATALOG[id].vehicle==='both');
export const selectable=(id,vehicle)=>compatible(id,vehicle)&&CATALOG[id].status==='proposed'&&CATALOG[id].priceCents!==null;
export const listFor=(vehicle,{includeFuture=false}={})=>Object.entries(CATALOG).filter(([id])=>selectable(id,vehicle)).map(([id,s])=>({id,...s}));
export const descriptions={
 essential:'Lavagem externa, rodas, aspiração e limpeza de manutenção do interior e dos vidros.',
 premium:'Detalhamento interno e externo com cera, proteção de plásticos e tratamento completo dos vidros e retrovisores.',
 motoPremium:'Detalhamento das superfícies acessíveis, rodas, tanque, banco, painel, frestas e proteção compatível. Sem motor, transmissão ou pretinho.',
 polishLight:'Descontaminação e polimento da pintura em uma etapa, após inspeção e teste.',
 polishPremium:'Descontaminação e correção da pintura com corte, refino e lustro conforme avaliação.',
 coating:'Descontaminação, polimento de realce e revestimento cerâmico da pintura.',
 ceramicMaintenance:'Lavagem Essencial e manutenção da proteção cerâmica existente.',
 ceramicReview:'Lavagem Essencial, manutenção cerâmica, inspeção e descontaminação da pintura quando indicada.',
 leatherHydration:'Limpeza superficial e condicionamento do couro compatível.',
 fabric:'Extração dos bancos de tecido compatíveis; secagem a combinar.',
 carpetCare:'Higienização profunda de carpete e porta-malas vazio.',
 fullClean:'Higienização profunda do interior acessível e proteção; sem desmontagem.',
 fabricProtection:'Proteção de tecidos compatíveis, limpos e secos; depende de validação.',
 exteriorPlastic:'Limpeza e proteção de manutenção dos plásticos externos.',
 plasticCoating:'Revestimento cerâmico de plásticos externos compatíveis.',
 wheelIron:'Descontaminação ferrosa das rodas acessíveis.',
 paintIron:'Remoção de contaminantes aderidos à pintura, conforme avaliação.',
 glassCare:'Antiembaçante interno, proteção externa e cuidado dos retrovisores. Já incluído na lavagem Premium.',
 motoPolish:'Polimento de áreas pintadas elegíveis da moto.',
 motoCoating:'Proteção cerâmica de pintura de moto, após validação.',
 ppfContact:'Maçanetas, bordas e soleiras.',ppfSelect:'Peças selecionadas.',ppfFront:'Proteção frontal.',ppfFull:'Cobertura integral elegível.',ppfMoto:'Áreas selecionadas da motocicleta.'
};
export function proposalPrice(id,vehicle,porte='P',ids=[]){
 if(!compatible(id,vehicle))return null;
 const n=servicePriceCents(id,vehicle,porte,ids);
 return n===null?null:n/100;
}
const includedLabels={essential:'Etapas da lavagem Essencial',leatherHydration:'Hidratação do couro compatível'};
export const includedLabel=id=>includedLabels[id]||CATALOG[id].label;
export function proposalBudget(state){
 if(!Array.isArray(state.proposalIds)||state.proposalIds.length===0)return {items:[],gross:0,discount:0,total:0,recurring:0,additional:0,hasBase:false,requiresReview:true,catalogVersion:VERSION};
 const q=quoteProposal({vehicle:state.vehicle,porte:state.vehicle==='car'?state.porte:undefined,ids:state.proposalIds});
 return {items:q.lines.map(x=>({id:x.id,label:x.label,price:x.priceCents/100,kind:x.label===CATALOG[x.id].label?'service':'complement'})),gross:q.subtotalCents/100,discount:0,total:q.subtotalCents/100,recurring:0,additional:0,hasBase:false,requiresReview:true,bookable:false,catalogVersion:VERSION,porte:q.porte,requested:q.requested.map(id=>({id,label:CATALOG[id].label})),included:[...new Set([...q.included,...coveredIds(q.lines.map(x=>x.id))])].filter(id=>!q.lines.some(x=>x.id===id)).sort().map(id=>({id,label:includedLabel(id)})),reviewReasons:q.reviewReasons};
}
export function proposalSummary(state,money,budget){
 const b=budget||proposalBudget(state);
 const clean=s=>String(s||'').replace(/[\r\n]+/g,' ').trim();
 return ['Olá, Mateus! Gostaria de uma avaliação da Fine Form.','Sou '+clean(state.name)+'.','Veículo: '+clean(state.model)+(state.porte?' · Porte '+state.porte:''),'Orçamento sujeito à confirmação.',...b.items.map(x=>x.label+' — '+money(x.price)),...(b.included||[]).map(x=>x.label+' — incluído'), 'Subtotal estimado: '+money(b.total),...(b.reviewReasons||[]).slice(1), 'Data: '+(state.date?state.date.split('-').reverse().join('/'):'A combinar')+(state.time?' · '+state.time:''),...(state.notes?['Observações: '+clean(state.notes)]:[])].join('\n');
}
