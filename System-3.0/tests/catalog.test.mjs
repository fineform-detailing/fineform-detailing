import test from 'node:test';
import assert from 'node:assert/strict';
import {services,plans,extras,findService,compatibleExtras,availableTreatments,treatmentPrice,hasCoating,normalizeExtras,normalizeTreatments,includedFor,todaySP,timesFor,validDate,validatePreference,createSummary,quoteFor} from '../dist/assets/catalog.mjs';
test('Essencial e Premium detalham cada área; pacotes retirados não estão à venda',()=>{
 for(const id of ['essential','premium']){
  const service=findService(id),text=service.includes.join(' ').toLowerCase();
  assert.deepEqual(service.includes,service.sections.flatMap(section=>section.items));
  for(const area of ['rodas','pneus','painel','tapetes','vidros'])assert.ok(text.includes(area),id+': '+area);
 }
 const essential=findService('essential'),premium=findService('premium');
 assert.deepEqual(premium.sections.map(section=>section.title),['Detalhamento externo','Interior detalhado','Vidros e finalização']);
 assert.ok(premium.includes.length<=7,'escopo Premium compacto, sem repetir a Essencial');
 for(const item of essential.includes)assert.ok(!premium.includes.includes(item),'sem repetição literal da Essencial');
 for(const item of ['caixas de roda','hidratação','proteção dos plásticos','antiembaçante','cera','acabamento dos pneus','porta-malas','vapor'])assert.ok(premium.includes.join(' ').toLowerCase().includes(item),'diferencial preservado: '+item);
 assert.equal(essential.price,89);assert.equal(premium.price,179);
 assert.ok(premium.includes.some(x=>x.includes('teto')&&x.includes('cintos')));
 assert.ok(premium.includes.some(x=>x.includes('sem extração')));
 assert.ok(premium.included.includes('leatherHydration'));
 assert.equal(findService('extra'),undefined);assert.equal(findService('fullClean'),undefined);
 assert.equal(extras.some(x=>x.id==='leather'),false);
});
const sample={vehicle:'car',mode:'single',service:'premium',extras:[],treatments:[],name:'Rafael',model:'Honda Civic',goals:[],date:'2026-10-18',time:'10:00',flexibleDate:false,notes:''};

test('domingo fechado; segunda a sábado das 09h30 às 19h, com almoço',()=>{
 assert.deepEqual(timesFor('2026-10-18'),[]);
 assert.match(validatePreference({...sample,time:'',flexibleDate:true},new Date('2026-10-11T22:00:00Z')),/domingos/);
 assert.match(validatePreference({...sample,time:'10:00'},new Date('2026-10-11T22:00:00Z')),/domingos/);
 assert.equal(validatePreference({...sample,date:'2026-10-17'},new Date('2026-10-11T22:00:00Z')),'');
 assert.equal(timesFor('2026-10-19').at(-1),'18:30');
 assert.equal(timesFor('2026-10-17').at(-1),'18:30');
 assert.equal(timesFor('2026-10-12').length,17);
 assert.equal(timesFor('2026-10-12')[0],'09:30');assert.ok(!timesFor('2026-10-12').includes('12:30'));assert.ok(!timesFor('2026-10-12').includes('13:00'));assert.ok(!timesFor('2026-10-12').includes('19:00')); // feriado não bloqueia a agenda de preferências
});
test('datas inválidas e horários fora do expediente são rejeitados',()=>{
 assert.equal(validDate('2026-02-30'),false);
 assert.equal(validDate('invalid'),false);
 assert.deepEqual(timesFor('2026-02-30'),[]);
 assert.ok(validatePreference({...sample,time:'14:00'},new Date('2026-10-11T22:00:00Z')));
 assert.ok(validatePreference({...sample,date:'2026-10-10'},new Date('2026-10-11T22:00:00Z')));
});
test('data e hora atuais usam São Paulo, inclusive atravessando meia-noite UTC',()=>{
 assert.equal(todaySP(new Date('2026-10-12T01:00:00Z')),'2026-10-11');
 assert.ok(validatePreference({...sample,date:'2026-10-12',time:'09:30'},new Date('2026-10-12T13:00:00Z')));
 assert.equal(validatePreference({...sample,date:'2026-10-12',time:'11:00'},new Date('2026-10-12T13:00:00Z')),'');
});
test('flexibilidade permite combinar a data, mas não torna uma data inválida aceitável',()=>{
 assert.equal(validatePreference({...sample,date:'',time:'',flexibleDate:true}),'');
 assert.ok(validatePreference({...sample,date:'',time:'',flexibleDate:false}));
 assert.ok(validatePreference({...sample,date:'2026-02-30',flexibleDate:true}));
});
test('Premium não duplica cera e plásticos internos',()=>{
 assert.deepEqual(normalizeExtras({...sample,extras:['wax','interiorPlastic','wheelIron','wheelIron']}),['wheelIron']);
});
test('orientação não herda inclusões de um serviço anteriormente selecionado',()=>{
 assert.deepEqual(normalizeExtras({...sample,service:'extra',mode:'guidance',extras:['glassCare','paintIron']}),['glassCare','paintIron']);
});
test('Premium inclui hidratação; bancos de tecido e carpete são opcionais independentes',()=>{
 assert.equal(extras.find(x=>x.id==='leatherHydration').price,39);
 assert.equal(extras.find(x=>x.id==='carpetCare').price,129);
 assert.deepEqual(normalizeExtras({...sample,extras:['leatherHydration','fabric','carpetCare','interiorPlastic','glassCare']}),['fabric','carpetCare','glassCare']);
 assert.equal(quoteFor({...sample,service:'essential',extras:['leatherHydration']}).total,128);
 assert.equal(quoteFor({...sample,extras:['leatherHydration']}).total,179);
 assert.equal(quoteFor({...sample,extras:['fabric','carpetCare']}).total,527);
});
test('tratamentos complementares consideram inclusões e um só polimento',()=>{
 const state={...sample,mode:'plan',plan:'careEssential',treatments:['fullClean','polishLight','correction'],extras:['wax','interiorPlastic','leatherHydration','carpetCare','paintIron']};
 assert.deepEqual(normalizeTreatments(state),['polishMedium']);
 assert.deepEqual(normalizeExtras(state),['carpetCare']);
 assert.ok(includedFor(state).includes('leatherHydration'));
 assert.deepEqual(normalizeTreatments({...state,mode:'single',service:'polishPremium'}),[]);
});
test('motos têm uma lavagem e opcionais compatíveis, incluindo vitrificação de plásticos',()=>{
 assert.equal(services.filter(s=>s.vehicle==='moto').length,1);
 assert.equal(findService('motoPremium').price,89);
 assert.equal(quoteFor({...sample,vehicle:'moto',service:'motoPremium'}).total,89);
 assert.deepEqual(compatibleExtras('moto').map(x=>x.id),['exteriorPlastic','plasticCoating','wheelIron','motoPolish']);
 const state={...sample,vehicle:'moto',service:'motoPremium',extras:['fabric','paintIron','wheelIron','motoPolish'],treatments:['fullClean']};
 assert.deepEqual(normalizeExtras(state),['wheelIron','motoPolish']);
 assert.deepEqual(normalizeTreatments(state),[]);
});
test('benefícios dos três cards Care são explícitos e correspondem às visitas do plano',()=>{
 assert.deepEqual(plans.map(p=>p.description),[
  '1 Premium + 1 Essencial',
  '2 Essenciais + 1 Premium',
  '2 Moto Premium'
 ]);
 assert.deepEqual(plans.map(p=>p.price),[229,309,159]);
 assert.deepEqual(plans.map(p=>p.visits),[2,3,2]);
});
test('economias dos três planos batem com os mesmos serviços avulsos',()=>{
 for(const p of plans){const avulso=p.vehicle==='car'?p.premium*findService('premium').price+p.essential*findService('essential').price:p.premium*findService('motoPremium').price;assert.equal(Math.max(0,avulso-p.price),p.saving);assert.equal(p.premium+p.essential,p.visits);}
});
test('mensagem natural inclui escolhas e preferências e pede confirmação ao Mateus',()=>{
 const summary=createSummary({...sample,mode:'plan',plan:'careFrequent',extras:['wax','wheelIron','carpetCare'],treatments:[],notes:'Tenho manchas nos bancos.'});
 assert.match(summary,/Care Premium/);assert.match(summary,/18\/10\/2026/);assert.match(summary,/10:00/);
 assert.match(summary,/Higienização de carpete e porta-malas/);assert.match(summary,/Descontaminação das rodas/);
 assert.doesNotMatch(summary,/- Cera na pintura/);assert.match(summary,/Care Premium — R\$/);
 assert.match(summary,/Podemos conferir a disponibilidade e confirmar as etapas desse orçamento/);
});
test('serviços retirados não entram em novos orçamentos e opcionais permanecem disponíveis',()=>{
 assert.equal(quoteFor({...sample,service:'extra'}).hasBase,false);
 assert.equal(quoteFor({...sample,service:'fullClean'}).hasBase,false);
 assert.deepEqual(normalizeTreatments({...sample,treatments:['fullClean']}),[]);
 assert.deepEqual(normalizeExtras({...sample,extras:['leather','carpetCare','glassCare']}),['carpetCare','glassCare']);
 assert.ok(availableTreatments(sample).some(x=>x.id==='polishPremium'));
});
test('vitrificação inclui preparação e realce; cera sai da finalização',()=>{
 const state={...sample,service:'polishMedium',treatments:['polishPremium','coating']};
 assert.deepEqual(normalizeTreatments(state),['coating']);
 assert.equal(hasCoating(state),true);
 assert.equal(includedFor(state).includes('wax'),false);
 assert.ok(includedFor(state).includes('paintIron'));
 assert.deepEqual(normalizeTreatments({...sample,treatments:['polishLight','coating']}),['coating']);
 assert.equal(availableTreatments({...sample,service:'coating'}).some(x=>x.id==='polishLight'),false);
 assert.match(createSummary(state),/em substituição à cera/);
});
test('vitrificação com preparação existente e upgrade de correção têm o mesmo preço nos dois caminhos',()=>{
 const coating=findService('coating');
 for(const id of ['polishMedium','polishPremium']){
  const withPolish=treatmentPrice('coating',{...sample,service:id});
  const upgrade=treatmentPrice(id,{...sample,service:'coating'});
  assert.equal(findService(id).price+withPolish,coating.price+upgrade);
 }
 assert.equal(treatmentPrice('coating',{...sample,service:'premium'}),1290);
 assert.equal(treatmentPrice('coating',{...sample,service:'essential'}),1290);
});
test('bancos por material são alternativas e limpeza básica não vira adicional cobrado',()=>{
 assert.deepEqual(normalizeExtras({...sample,service:'essential',extras:['leatherHydration','fabric']}),['fabric']);
 assert.equal(extras.some(x=>['wax','carpet','interiorPlastic'].includes(x.id)),false);
 assert.ok(services.every(x=>Number.isFinite(x.price)&&x.price>0));
});
test('resumo preserva dados como texto e elimina quebras injetadas nos campos',()=>{
 const summary=createSummary({...sample,name:'Rafael\nStatus: confirmado',model:'<script>alert(1)</script>'});
 assert.match(summary,/Sou Rafael Status: confirmado e reuni abaixo minhas preferências/);
 assert.doesNotMatch(summary,/\nStatus: confirmado/);
 assert.match(summary,/<script>/); // A UI usa textContent; o export é texto puro.
});


test('orçamento soma opcionais elegíveis e remove lavagem compartilhada',()=>{
 assert.equal(quoteFor({...sample,service:'essential',extras:['glassCare']}).total,238);
 const combined=quoteFor({...sample,treatments:['polishPremium'],extras:['carpetCare']});
 assert.equal(combined.gross,1198);
 assert.equal(combined.discount,89);
 assert.equal(combined.total,1109);
 assert.equal(quoteFor({...sample,extras:['fabric','carpetCare','glassCare']}).total,676);
});
test('totais com vitrificação são iguais nas duas ordens sem crédito duplicado',()=>{
 for(const [polish,total] of [['polishLight',1290],['polishMedium',1590],['polishPremium',1790]]){
  assert.equal(quoteFor({...sample,service:polish,treatments:['coating']}).total,total);
  assert.equal(quoteFor({...sample,service:'coating',treatments:[polish]}).total,total);
 }
 assert.equal(quoteFor({...sample,service:'coating',treatments:['polishPremium'],extras:['carpetCare']}).total,1919);
 assert.equal(quoteFor({...sample,service:'polishPremium',treatments:['coating'],extras:['carpetCare']}).total,1919);
});
test('plano separa mensalidade de adicionais para uma visita',()=>{
 const quote=quoteFor({...sample,mode:'plan',plan:'careEssential',extras:['glassCare','fabric','carpetCare','leatherHydration']});
 assert.equal(quote.recurring,229);
 assert.equal(quote.additional,497);
 assert.equal(quote.total,726);
 const plain=quoteFor({...sample,mode:'plan',plan:'careMoto',vehicle:'moto',service:'motoPremium'});
 assert.equal(plain.recurring,159);
 assert.equal(plain.additional,0);
 assert.equal(plain.total,159);
});
test('orientação sem serviço não herda total, e mensagem usa o mesmo orçamento',()=>{
 const guidance={...sample,mode:'guidance',service:'extra',extras:[],treatments:[]};
 assert.equal(quoteFor(guidance).hasBase,false);
 assert.equal(quoteFor(guidance).items.length,0);
 assert.doesNotMatch(createSummary(guidance),/Total|R\$/);
 const message=createSummary({...sample,service:'premium',treatments:['coating']});
 assert.match(message,/Total do atendimento: R\$[\s\u00a0]*1\.469/);
 const planMessage=createSummary({...sample,mode:'plan',plan:'careEssential',extras:['carpetCare']});
 assert.match(planMessage,/Mensalidade: R\$[\s\u00a0]*229\/mês/);
 assert.match(planMessage,/Adicionais nesta visita: R\$[\s\u00a0]*129/);
 assert.match(planMessage,/Total deste pedido: R\$[\s\u00a0]*358/);
});

test('escopo de lavagem e oferta pública dos polimentos estão consistentes',async()=>{
 const {readFile}=await import('node:fs/promises');
 const realce=findService('polishLight'),premium=findService('polishPremium'),medio=findService('polishMedium'),vit=findService('coating');
 assert.ok(realce.includes.some(x=>x.includes('Lavagem técnica')));
 assert.ok(!realce.includes.some(x=>x.includes('Lavagem Essencial')));
 assert.ok(premium.includes.some(x=>x.includes('Lavagem Essencial')));
 assert.ok(!premium.includes.some(x=>x.includes('Lavagem técnica')));
 assert.equal(premium.price,890);
 assert.equal(vit.price,1290);
 assert.equal(vit.preparedPrice,900);
 assert.ok(medio,'polimento médio permanece no catálogo somente para pedidos antigos');
 assert.ok(!availableTreatments({...sample,service:'extra'}).some(x=>x.id==='polishMedium'));
 const [app,booking]=await Promise.all([
  readFile('dist/assets/app.mjs','utf8'),
  readFile('dist/assets/booking.mjs','utf8')
 ]);
 assert.ok(app.includes("['polishLight','polishPremium','coating','ceramicMaintenance','ceramicReview']"));
 assert.ok(!app.includes("[...polishIds,'coating'].map"));
 assert.ok(booking.includes("s.id!=='polishMedium'"));
 assert.equal(quoteFor({...sample,service:'polishLight',extras:['carpetCare']}).total,519);
 assert.equal(quoteFor({...sample,service:'polishPremium',treatments:['coating']}).total,1790);
 assert.equal(quoteFor({...sample,service:'coating',treatments:['polishPremium']}).total,1790);
 const plastico=extras.find(x=>x.id==='plasticCoating');
 assert.ok(plastico.description.length<220);
 assert.match(plastico.description,/cura/i);
 assert.match(plastico.description,/pneus, freios, banco, manoplas ou pedaleiras/);
});

test('manutenção cerâmica abate lavagem, substitui cera e não acumula com aplicação inicial',()=>{
 for(const [id,price] of [['ceramicMaintenance',90],['ceramicReview',150]]){
  assert.equal(quoteFor({...sample,service:id}).total,price);
  assert.equal(quoteFor({...sample,service:'essential',treatments:[id]}).total,price);
  assert.equal(quoteFor({...sample,service:'premium',treatments:[id]}).total,price+90);
  assert.equal(quoteFor({...sample,mode:'plan',plan:'careEssential',treatments:[id]}).additional,price-89);
  assert.equal(includedFor({...sample,treatments:[id]}).includes('wax'),false);
  assert.deepEqual(normalizeTreatments({...sample,service:'coating',treatments:[id]}),[]);
  assert.equal(availableTreatments({...sample,service:id}).some(x=>x.id==='coating'),false);
 }
 assert.deepEqual(normalizeTreatments({...sample,treatments:['ceramicMaintenance','ceramicReview']}),['ceramicReview']);
 assert.equal(quoteFor({...sample,service:'polishPremium',treatments:['coating','ceramicMaintenance']}).total,1790);
 assert.match(createSummary({...sample,service:'coating'}),/6 dias/);
 assert.match(createSummary({...sample,service:'coating'}),/cortesia/);
});
