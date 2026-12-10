import {contractSnapshot,cycleTerms,VERSION} from './commercial-10-10.mjs';
import {proposalBudget,coveredIds,selectable,proposalPrice} from './commercial-preview.mjs';
export const CARE_VERSION='care-2026-12-10';
export const names={careEssential:'Care Essencial',careFrequent:'Care Premium',careMoto:'Care Moto'};
export const newPlan=(id)=>contractSnapshot('proposal:'+id+(id==='careMoto'?'':':P'));
export const proposalPlans=Object.freeze(Object.keys(names).map(id=>{const p=newPlan(id);return Object.freeze({id,name:names[id],vehicle:p.vehicle,price:p.priceCents/100,description:id==='careFrequent'?'2 visitas/mês; no 3º ciclo pago, 1 Essencial + 1 Premium':id==='careMoto'?'2 Moto Premium por mês':'2 Essenciais por mês',saving:0,careVersion:CARE_VERSION});}));
export const isNewCare=s=>s?.contract?.premiumScope===VERSION;
export const planDisplay=s=>names[s.planId]||s.planId;
export function carePlanBudget(state){
 const c=newPlan(state.plan),p=proposalPlans.find(x=>x.id===state.plan);
 if(c.vehicle!==state.vehicle||state.porte!==(c.porte||null))throw new RangeError('Plano ou porte indisponível');
 return {items:[{id:state.plan,label:p.name+' · Care 2.0',price:p.price,kind:'monthly'}],gross:p.price,total:p.price,discount:0,recurring:p.price,additional:0,hasBase:true,careVersion:CARE_VERSION,contract:c};
}
export function carePlanSummary(state,money,budget=carePlanBudget(state)){
 return ['Olá, Mateus! Quero conhecer o '+names[state.plan]+' 2.0.', 'Veículo: '+String(state.model||'').replace(/[\r\n]+/g,' '),'Mensalidade: '+money(budget.recurring),'Plano em homologação; ativação após aprovação, conferência da placa e pagamento.'].join('\n');
}
// A paid visit is a credit, not a new sale. Only independent extras can be automatically quoted.
// Glass and plastic upgrades over Premium require a separate reviewed quotation.
export function careVisitBudget(contract,vehicle,service,ids=[]){
 if(contract.premiumScope!==VERSION||contract.vehicle!==vehicle)throw new RangeError('Contrato incompatível');
 const allowed=careVisitExtras(vehicle,service);
 if(!Array.isArray(ids)||ids.some(id=>!allowed.includes(id)))throw new RangeError('Este complemento precisa de orçamento separado.');
 const q=proposalBudget({vehicle,porte:contract.porte,proposalIds:[service,...ids]});
 const base=q.items.find(x=>x.id===service);
 if(!base)throw new RangeError('Crédito de lavagem incompatível');
 const items=[{id:'plan_credit',label:base.label+' · incluída no Care 2.0',price:0,kind:'credit'},...q.items.filter(x=>x.id!==service)];
 const total=items.reduce((n,x)=>n+Math.round(x.price*100),0)/100;
 return {items,gross:total,total,discount:0,recurring:0,additional:0,hasBase:true,careVersion:CARE_VERSION,premiumScope:contract.premiumScope,included:q.included,requiresReview:false};
}
export function careVisitExtras(vehicle,service){
 const options=['leatherHydration','fabric','carpetCare','exteriorPlastic','plasticCoating','wheelIron','paintIron','glassCare'];
 const covered=coveredIds([service]);
 return options.filter(id=>selectable(id,vehicle)&&!covered.includes(id)&&!(service==='premium'&&['glassCare','plasticCoating'].includes(id)));
}
export {cycleTerms,proposalPrice};
