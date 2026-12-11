import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,VERSION,WASH_PRICES,quoteProposal,contractSnapshot,cycleTerms,loyaltyEligible} from '../proposals/commercial-10-10.mjs';
import {proposalBudget,proposalPrice,coveredIds} from '../dist/assets/commercial-preview.mjs';
import {careVisitExtras,careVisitBudget} from '../dist/assets/care-versioned.mjs';
const car=(ids,porte='P')=>quoteProposal({vehicle:'car',porte,ids});
const moto=ids=>quoteProposal({vehicle:'moto',ids});
test('proposta permanece isolada, sem contratação automática',()=>{
 const q=car(['premium']);assert.equal(q.version,VERSION);assert.equal(q.bookable,false);assert.equal(q.requiresReview,true);
 assert.ok(Object.isFrozen(q));assert.ok(Object.isFrozen(q.lines));assert.ok(Object.isFrozen(CATALOG.premium.scope));
});
test('quatro portes calculados em centavos inteiros',()=>{
 for(const [p,prices] of Object.entries(WASH_PRICES)){
  assert.equal(car(['essential'],p).subtotalCents,prices.essential);
  assert.equal(car(['premium'],p).subtotalCents,prices.premium);
 }
 assert.equal(car(['premium'],'P').subtotalCents,39900);
 assert.equal(car(['premium'],'GG').subtotalCents,54900);
});
test('preço informado pelo cliente não altera subtotal',()=>{
 assert.equal(quoteProposal({vehicle:'car',porte:'P',ids:['premium'],totalCents:1,priceCents:1}).subtotalCents,39900);
});
test('inclusões Premium removem cobrança duplicada',()=>{
 const q=car(['premium','essential','leatherHydration','exteriorPlastic','premium']);
 assert.equal(q.subtotalCents,39900);
 assert.deepEqual(q.included,['essential','exteriorPlastic','leatherHydration']);
});
test('Premium inclui o tratamento completo em todos os portes, mesmo com seleção antiga ou invertida',()=>{
 for(const [porte,prices] of Object.entries(WASH_PRICES)){
  for(const ids of [['premium'],['glassCare','premium'],['premium','glassCare','glassCare']]){
   const q=proposalBudget({vehicle:'car',porte,proposalIds:ids});
   assert.equal(q.total,prices.premium/100);
   assert.deepEqual(q.items.map(x=>x.id),['premium']);
   assert.equal(q.included.filter(x=>x.id==='glassCare').length,1);
   assert.equal(q.reviewReasons.length,1);
  }
  assert.equal(car(['essential','glassCare'],porte).subtotalCents,prices.essential+17900);
 }
 assert.equal(car(['glassCare']).subtotalCents,17900);
 assert.throws(()=>moto(['glassCare']),RangeError);
});
test('cada serviço incluído no catálogo é retirado do subtotal e da lista de extras',()=>{
 for(const [id,service] of Object.entries(CATALOG)){
  for(const extra of coveredIds([id])){
   const quote=service.vehicle==='moto'?moto:car;
   assert.equal(quote([id,extra]).subtotalCents,quote([id]).subtotalCents,id+' + '+extra);
   assert.deepEqual(quote([extra,id]).included,[extra]);
  }
 }
 assert.equal(proposalPrice('polishPremium','car','P',['coating']),500);
});
test('Care 2.0 inclui os vidros na visita Premium e permite o tratamento avulso na Essencial',()=>{
 const contract=contractSnapshot('proposal:careFrequent:P');
 assert.ok(!careVisitExtras('car','premium').includes('glassCare'));
 assert.ok(careVisitExtras('car','essential').includes('glassCare'));
 const visit=careVisitBudget(contract,'car','premium');
 assert.equal(visit.total,0);
 assert.ok(visit.included.some(x=>x.id==='glassCare'));
 assert.equal(careVisitBudget(contract,'car','essential',['glassCare']).total,179);
});
test('a vitrificação de plásticos exige revisão e os vidros permanecem incluídos',()=>{
 const q=car(['premium','glassCare','plasticCoating','exteriorPlastic']);
 assert.equal(q.subtotalCents,59800);
 assert.equal(q.bookable,false);
 assert.ok(q.included.includes('glassCare'));
 assert.ok(!q.reviewReasons.some(x=>x.startsWith('Vidros:')));
 assert.ok(q.reviewReasons.some(x=>x.startsWith('Plásticos:')));
 assert.ok(q.included.includes('exteriorPlastic'));
});
test('vitrificação com realce custa 1290 e correção Premium 1790 em qualquer ordem',()=>{
 for(const ids of [['coating','polishLight'],['polishLight','coating']])assert.equal(car(ids).subtotalCents,129000);
 for(const ids of [['coating','polishPremium'],['polishPremium','coating'],['polishPremium','polishLight','coating','paintIron']])assert.equal(car(ids).subtotalCents,179000);
});
test('dois polimentos não são cobrados juntos',()=>{
 assert.equal(car(['polishLight','polishPremium']).subtotalCents,89000);
});
test('revisão substitui manutenção e Essencial; nova preparação é incompatível',()=>{
 assert.equal(car(['ceramicReview','ceramicMaintenance','essential','paintIron']).subtotalCents,18900);
 assert.equal(car(['ceramicMaintenance','essential']).subtotalCents,12900);
 for(const id of ['polishLight','polishPremium','coating'])assert.throws(()=>car(['ceramicMaintenance',id]),/incompatível/);
});
test('higienização completa substitui itens abrangidos, crédito Premium não aprovado fica em revisão',()=>{
 assert.equal(car(['fullClean','fabric','carpetCare']).subtotalCents,49900);
 const q=car(['premium','fullClean']);
 assert.equal(q.subtotalCents,89800);
 assert.ok(q.reviewReasons.some(x=>x.includes('R$ 99')));
 assert.equal(q.bookable,false);
});
test('PPF futuro, legado, IDs desconhecidos, protótipo e veículo incompatível são rejeitados',()=>{
 for(const id of ['polishMedium','correction','extra','ppfContact','ppfSelect','ppfFront','ppfFull','constructor','__proto__','unknown','motoPremium'])assert.throws(()=>car([id]),RangeError);
 assert.throws(()=>moto(['ppfMoto']),RangeError);
 assert.throws(()=>car(['premium'],'XX'),RangeError);
 assert.throws(()=>car([]),RangeError);
 assert.throws(()=>moto(['premium']),RangeError);
 assert.throws(()=>car(['fabric','leatherHydration']),RangeError);
});
test('Moto usa preços específicos',()=>{
 assert.equal(moto(['motoPremium','wheelIron']).subtotalCents,19800);
 assert.equal(moto(['plasticCoating','exteriorPlastic']).subtotalCents,13900);
});
test('planos antigos preservam valores, cotas e escopo',()=>{
 for(const [id,price,e,p,m] of [['careEssential',22900,1,1,0],['careFrequent',30900,2,1,0],['careMoto',15900,0,0,2]]){
  const c=contractSnapshot('legacy:'+id);
  for(const n of [1,2,3,12])assert.deepEqual(cycleTerms(c,n),{priceCents:price,essential:e,premium:p,moto:m,premiumScope:'legacy'});
 }
});
test('novo Care Premium inclui uma Essencial e uma Premium em cada ciclo confirmado',()=>{
 const c=contractSnapshot('proposal:careFrequent:P');
 let essential=0,premium=0,total=0;
 for(let i=1;i<=12;i++){
  const cycle=cycleTerms(c,i);essential+=cycle.essential;premium+=cycle.premium;total+=cycle.priceCents;
  assert.equal(cycle.essential+cycle.premium,2);
  assert.equal(cycle.essential,1);assert.equal(cycle.premium,1);
 }
 assert.equal(essential,12);assert.equal(premium,12);assert.equal(total,310800);
 assert.equal(12*8900+12*39900-total,274800);
 assert.throws(()=>cycleTerms(c,0),RangeError);
 assert.throws(()=>contractSnapshot('proposal:careFrequent:G'),RangeError);
});
test('renovação usa snapshot fornecido, não catálogo vivo',()=>{
 const c={...contractSnapshot('legacy:careEssential'),priceCents:22500};
 assert.equal(cycleTerms(c,5).priceCents,22500);
});
test('Rewards: somente atendimento pago concluído, sem compra de plano ou resgate gratuito',()=>{
 assert.equal(loyaltyEligible({paid:true,completed:true,kind:'single'}),true);
 assert.equal(loyaltyEligible({paid:true,completed:true,kind:'careVisit'}),true);
 for(const event of [{paid:false,completed:true,kind:'single'},{paid:true,completed:false,kind:'single'},{paid:true,completed:true,kind:'plan'},{paid:true,completed:true,kind:'single',rewardOnly:true}])assert.equal(loyaltyEligible(event),false);
});

test('snapshots anteriores com upgrade no terceiro ciclo permanecem válidos',()=>{
 const previous={...contractSnapshot('proposal:careFrequent:P'),essential:2,premium:0,upgradeEvery:3};
 assert.equal(cycleTerms(previous,1).premium,0);assert.equal(cycleTerms(previous,3).premium,1);
});
