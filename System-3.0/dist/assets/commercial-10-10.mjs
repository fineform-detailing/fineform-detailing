// Versioned commercial policy for the explicitly selected 10/10 review flow.
export const VERSION='2026-12-10-proposta';
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const WASH_PRICES=freeze({P:{essential:8900,premium:39900},M:{essential:9900,premium:44900},G:{essential:11900,premium:49900},GG:{essential:13900,premium:54900}});
const row=(label,vehicle,priceCents,options={})=>({label,vehicle,priceCents,status:'proposed',...options});
const glassScope=[
 'Por dentro, usamos Shark Glass, pincel e microfibra também nas bordas e guias dos vidros. Finalizamos com o antiembaçante Anti Flog.',
 'Por fora, usamos Shark Glass, pincel, microfibra e Lady Bug. Aplicamos SiO3 para proteger os vidros.',
 'Nos retrovisores, aplicamos Glaco Spray.'
];
export const CATALOG=freeze({
 essential:row('Essencial','car',8900,{group:'wash',minutes:[60,60]}),
 premium:row('Premium','car',39900,{
  group:'wash',minutes:[105,105],included:['essential','glassCare','leatherHydration','exteriorPlastic','wax','interiorPlastic'],
  scope:[
   'Pré-lavagem e lavagem manual de carroceria, rodas, pneus e caixas de roda acessíveis. Detalhamento de frestas, emblemas, maçanetas e vãos.',
   'Secagem com microfibra e ar, acabamento dos pneus e cera de longa duração compatível com a pintura.',
   'Aspiração e limpeza de painéis, console, portas, saídas de ar, carpete e tapetes. Limpeza superficial de bancos, teto e cintos.',
   'Proteção dos plásticos internos e externos e hidratação do couro compatível.',
   'Inspeção final, orientações, aroma Sweet opcional e brinde.'
  ]
 }),
 motoPremium:row('Moto Premium','moto',14900,{group:'wash',minutes:[60,60],included:['wax']}),
 polishLight:row('Polimento de realce','car',39000,{group:'correction',minutes:[150,150],included:['paintIron','wax']}),
 polishPremium:row('Polimento Premium','car',89000,{group:'correction',minutes:[210,210],included:['paintIron','wax','polishLight']}),
 coating:row('Vitrificação de pintura','car',129000,{group:'coating',minutes:[240,240],included:['paintIron','polishLight']}),
 ceramicMaintenance:row('Manutenção cerâmica','car',12900,{group:'ceramic',included:['essential']}),
 ceramicReview:row('Revisão cerâmica semestral','car',18900,{group:'ceramic',included:['essential','ceramicMaintenance','paintIron']}),
 leatherHydration:row('Hidratação de couro','car',6900,{group:'interior'}),
 fabric:row('Higienização dos bancos de tecido','car',24900,{group:'interior'}),
 carpetCare:row('Higienização de carpete e porta-malas','car',15900,{group:'interior'}),
 fullClean:row('Higienização interna completa','car',49900,{group:'interior',status:'validation',included:['fabric','carpetCare','leatherHydration','interiorPlastic']}),
 fabricProtection:row('Impermeabilização de tecidos','car',24900,{group:'interior',status:'validation'}),
 exteriorPlastic:row('Revitalização de plásticos externos','both',6900,{group:'protection',motoPriceCents:4900}),
 plasticCoating:row('Vitrificação de plásticos externos','both',19900,{group:'protection',motoPriceCents:13900,included:['exteriorPlastic']}),
 wheelIron:row('Descontaminação das rodas','both',5900,{group:'treatment',motoPriceCents:4900}),
 paintIron:row('Descontaminação da pintura','car',11900,{group:'treatment'}),
 glassCare:row('Tratamento completo dos vidros','car',17900,{group:'treatment',scope:glassScope}),
 motoPolish:row('Polimento Premium Moto','moto',33900,{group:'correction'}),
 motoCoating:row('Vitrificação de pintura Moto','moto',null,{status:'validation',group:'coating'}),
 ppfContact:row('PPF Contact','car',null,{status:'future',group:'ppf'}),
 ppfSelect:row('PPF Select','car',null,{status:'future',group:'ppf'}),
 ppfFront:row('PPF Front','car',null,{status:'future',group:'ppf'}),
 ppfFull:row('PPF Full','car',null,{status:'future',group:'ppf'}),
 ppfMoto:row('PPF Moto','moto',null,{status:'future',group:'ppf'})
});
const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
const assert=(condition,msg)=>{if(!condition)throw new RangeError(msg);};
export const LEGACY_SERVICE_IDS=freeze(['polishMedium','correction','extra']);
// Only separately priced services become credits. Scope-only steps such as wax stay descriptive.
export function coveredIds(ids){
 const covered=new Set();
 for(const id of ids||[]){
  if(!own(CATALOG,id))continue;
  for(const item of CATALOG[id].included||[])if(own(CATALOG,item))covered.add(item);
 }
 return [...covered].sort();
}
export function servicePriceCents(id,vehicle,porte,ids=[]){
 const service=CATALOG[id];
 if(id==='polishPremium'&&ids.includes('coating'))return 50000;
 if(vehicle==='car'&&own(WASH_PRICES,porte)&&own(WASH_PRICES[porte],id))return WASH_PRICES[porte][id];
 return vehicle==='moto'&&service.motoPriceCents!=null?service.motoPriceCents:service.priceCents;
}
export function quoteProposal({vehicle,porte,ids}={}){
 assert(vehicle==='car'||vehicle==='moto','Veículo inválido');
 assert(vehicle==='car'?own(WASH_PRICES,porte):porte==null,'Porte inválido');
 assert(Array.isArray(ids)&&ids.length>0&&ids.length<=20,'Seleção inválida');
 const selected=new Set(ids);
 for(const id of selected){
  assert(own(CATALOG,id),'Serviço inválido ou legado');
  const s=CATALOG[id];
  assert(s.vehicle===vehicle||s.vehicle==='both','Serviço incompatível com veículo');
  assert(s.status!=='future'&&s.priceCents!==null,'Serviço não disponível para orçamento');
 }
 const original=[...selected].sort();
 const included=new Set(),review=new Set(['Valor final e condições dependem de confirmação do atendimento']);
 const credit=(id)=>{selected.delete(id);included.add(id);};
 const has=id=>selected.has(id);
 assert(!(has('leatherHydration')&&has('fabric')),'Escolha tratamento conforme material dos bancos');
 assert(!((has('ceramicMaintenance')||has('ceramicReview'))&&(has('coating')||has('polishLight')||has('polishPremium'))),'Manutenção de revestimento incompatível com nova preparação');
 for(const id of coveredIds(original))if(has(id))credit(id);
 if(has('premium')&&has('plasticCoating'))review.add('Plásticos: validar crédito pela proteção convencional substituída');
 if(has('premium')&&has('fullClean'))review.add('Interior: validar crédito de etapas compartilhadas; não aplicar R$ 99 automaticamente');
 if(has('premium')&&(has('polishLight')||has('polishPremium')||has('coating')||has('ceramicReview')||has('ceramicMaintenance')))review.add('Premium + tratamento: validar preparação, proteção substituída e crédito de etapas');
 if(has('essential')&&(has('polishLight')||has('polishPremium')||has('coating')))review.add('Lavagem + tratamento: validar etapas compartilhadas');
 if(has('motoPremium')&&has('motoPolish'))review.add('Moto: validar etapas compartilhadas');
 if(has('fabricProtection'))review.add('Tecidos: validar limpeza, secagem, produto e cura');
 if(vehicle==='car'&&porte!=='P'&&[...selected].some(id=>!own(WASH_PRICES.P,id)))review.add('Porte e complexidade dos tratamentos adicionais a confirmar');
 for(const id of selected)if(CATALOG[id].status==='validation')review.add('Validação operacional obrigatória: '+CATALOG[id].label);
 const lines=[...selected].sort().map(id=>{
  const s=CATALOG[id];
  const cents=servicePriceCents(id,vehicle,porte,original);
  const label=id==='polishPremium'&&has('coating')?'Complemento de correção Premium':s.label;
  return {id,label,priceCents:cents};
 });
 return freeze({version:VERSION,vehicle,porte:porte??null,requested:original,lines,included:[...included].sort(),subtotalCents:lines.reduce((n,x)=>n+x.priceCents,0),requiresReview:true,bookable:false,reviewReasons:[...review]});
}
// Contracts must be snapshotted at activation/migration, not resolved from the live catalog.
// Legacy entries describe default original terms; reconcile actual signed terms before migration.
export const PLAN_VERSIONS=freeze({
 'legacy:careEssential':{vehicle:'car',priceCents:22900,essential:1,premium:1,moto:0,premiumScope:'legacy'},
 'legacy:careFrequent':{vehicle:'car',priceCents:30900,essential:2,premium:1,moto:0,premiumScope:'legacy'},
 'legacy:careMoto':{vehicle:'moto',priceCents:15900,essential:0,premium:0,moto:2,premiumScope:'legacy'},
 'proposal:careEssential:P':{vehicle:'car',porte:'P',priceCents:16900,essential:2,premium:0,moto:0,premiumScope:VERSION},
 'proposal:careFrequent:P':{vehicle:'car',porte:'P',priceCents:25900,essential:2,premium:0,moto:0,upgradeEvery:3,premiumScope:VERSION},
 'proposal:careMoto':{vehicle:'moto',priceCents:27900,essential:0,premium:0,moto:2,premiumScope:VERSION}
});
export function contractSnapshot(key){
 assert(own(PLAN_VERSIONS,key),'Plano/porte não aprovado ou versão desconhecida');
 return freeze({key,...PLAN_VERSIONS[key]});
}
export function cycleTerms(contract,paidCycleNumber){
 assert(contract&&Number.isSafeInteger(contract.priceCents)&&contract.priceCents>0,'Snapshot contratual inválido');
 assert(Number.isSafeInteger(paidCycleNumber)&&paidCycleNumber>=1,'Ciclo pago inválido');
 for(const key of ['essential','premium','moto'])assert(Number.isSafeInteger(contract[key])&&contract[key]>=0,'Cota inválida');
 assert(contract.upgradeEvery==null||(Number.isSafeInteger(contract.upgradeEvery)&&contract.upgradeEvery>0&&contract.essential>0),'Regra de upgrade inválida');
 const upgrade=contract.upgradeEvery!=null&&paidCycleNumber%contract.upgradeEvery===0?1:0;
 return freeze({priceCents:contract.priceCents,essential:contract.essential-upgrade,premium:contract.premium+upgrade,moto:contract.moto,premiumScope:contract.premiumScope});
}
// Persistence layer must enforce UNIQUE canonical service event id; this function is pure policy only.
export function loyaltyEligible({paid,completed,kind,rewardOnly}={}){
 return paid===true&&completed===true&&['single','careVisit'].includes(kind)&&rewardOnly!==true;
}
