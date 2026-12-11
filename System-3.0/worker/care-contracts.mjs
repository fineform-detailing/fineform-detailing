import {fail} from './domain.mjs';
import {contractSnapshot,cycleTerms,VERSION} from '../dist/assets/commercial-10-10.mjs';
import {CARE_VERSION,newPlan} from '../dist/assets/care-versioned.mjs';
export function legacyContract(plan,priceCents=plan.price*100){
 const c=contractSnapshot('legacy:'+plan.id);
 return {...c,priceCents};
}
export function requestedContract(plan,version,porte){
 if(version===undefined||version===null||version==='')return legacyContract(plan);
 if(version!==CARE_VERSION)fail(400,'Versão do Care inválida.');
 const c=newPlan(plan.id);
 if(porte!==(c.porte||null))fail(400,'Novo Care disponível em homologação apenas para porte P ou moto.');
 return c;
}
export function storedContract(s){
 if(s.contract_review||!s.contract_json)fail(409,'Contrato precisa de conferência antes de renovar. O saldo e histórico estão preservados.');
 let c;try{c=JSON.parse(s.contract_json);cycleTerms(c,1);}catch{fail(409,'Contrato precisa de conferência.');}
 if(c.vehicle!==s.vehicle||!['legacy',VERSION].includes(c.premiumScope)||c.key!==(c.premiumScope==='legacy'?'legacy:'+s.plan_id:'proposal:'+s.plan_id+(s.vehicle==='car'?':P':'')))fail(409,'Contrato incompatível. Confira as condições originais.');
 return c;
}
export function contractView(s){
 let contract=null;try{contract=storedContract(s);}catch{}
 return {contract,contractReview:!contract};
}
export function termsForReconciliation(s,raw){
 const c={key:'legacy:'+s.plan_id,vehicle:s.vehicle,premiumScope:'legacy',priceCents:raw?.priceCents,essential:raw?.essential,premium:raw?.premium,moto:raw?.moto};
 try{cycleTerms(c,1);}catch{fail(400,'Informe preço em centavos e cotas inteiras válidas.');}
 if(c.priceCents>10000000||c.essential+c.premium+c.moto>100||(s.vehicle==='car'?(c.moto!==0||c.essential+c.premium<1):(c.essential!==0||c.premium!==0||c.moto<1)))fail(400,'Condições incompatíveis com o veículo.');
 return c;
}
