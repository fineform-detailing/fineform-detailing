import {fixturePlate,vehicleFixture} from './helpers/plates.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare,Log,LogLevel} from 'miniflare';
import {nextMonth,todaySP} from '../worker/domain.mjs';
import {planVisitQuote} from '../dist/assets/catalog.mjs';
let mf,db,cookie,csrf,ip=1,fixtureOptions;
import {applyMigrations} from './helpers/database.mjs';
const key='test-only-64-character-admin-key-used-in-local-integration-tests-01';
const token=()=>Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
const lastBusinessDay=()=>{const d=new Date(todaySP()+'T12:00:00Z');if(d.getUTCDay()===0)d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);};
const date=lastBusinessDay();
const nextSunday=()=>{const day=new Date(todaySP()+'T12:00:00Z');day.setUTCDate(day.getUTCDate()+((7-day.getUTCDay())%7||7));return day.toISOString().slice(0,10);};
async function call(path,{method='GET',body,auth=false,cap,origin='http://localhost',address}={}){
 await vehicleFixture(db,path,body);
 const res=await mf.dispatchFetch('http://localhost'+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(auth?{Cookie:cookie,'X-FF-CSRF':csrf}:{}),...(cap?{Authorization:'Bearer '+cap}:{}),Origin:origin,'CF-Connecting-IP':address||'192.0.2.'+(ip++%250)},body:body?JSON.stringify(body):undefined});
 const data=await res.json();return {status:res.status,data,res};
}
const selection=(overrides={})=>({vehicle:'car',mode:'single',service:'premium',plate:fixturePlate(),model:'Honda Civic de teste',name:'Cliente de teste',phone:'11900000001',date:'',time:'',flexibleDate:true,treatments:[],extras:[],ack:true,submissionToken:token(),...overrides});
before(async()=>{
 const bundle=await build({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false,target:'es2022'});
 fixtureOptions={modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-07-30',cf:{country:'BR'},bindings:{ADMIN_KEY:key},d1Databases:{DB:'fine-form-test'},durableObjects:{LIVE:{className:'LiveUpdates',useSQLite:true}},log:new Log(LogLevel.ERROR)};mf=new Miniflare(fixtureOptions);
 db=await mf.getD1Database('DB');await applyMigrations(db);
 const login=await call('/api/admin/session',{method:'POST',body:{key}});assert.equal(login.status,200);cookie=login.res.headers.get('Set-Cookie').split(';')[0];csrf=login.data.csrfToken;
}, {timeout:30000});
after(async()=>{await mf?.dispose();});
test('D1 pronto, painel protegido, cookie seguro e origem validada',async()=>{
 const health=await call('/api/health');assert.equal(health.data.ready,true);
 assert.equal((await call('/api/admin/dashboard')).status,401);
 assert.equal((await call('/api/admin/dashboard',{auth:true})).status,200);
 assert.equal((await call('/api/admin/session',{method:'POST',origin:'https://outra-origem.example',body:{key}})).status,403);
 assert.equal((await call('/api/admin/session',{method:'POST',body:{key:'incorreta'}})).status,401);
 assert.match(cookie,/^ff_admin_dev=/);
});
test('domingo é rejeitado em novos orçamentos e na confirmação administrativa',async()=>{
 const sunday=nextSunday();
 for(const time of ['', '10:00']){const rejected=await call('/api/quotes',{method:'POST',body:selection({date:sunday,time,flexibleDate:true})});assert.equal(rejected.status,400);}
 const saved=await call('/api/quotes',{method:'POST',body:selection({vehicle:'moto',service:'motoPremium'})});assert.equal(saved.status,201);assert.equal(saved.data.quote.budget.total,89);
 const rejected=await call('/api/admin/quotes/'+saved.data.quote.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:sunday,scheduledTime:'10:00'}});assert.equal(rejected.status,400);
});
test('preços são calculados no servidor, reenvio não duplica e links são privados',async()=>{
 const body=selection({extras:['carpetCare','glassCare','leatherHydration'],total:1});
 const one=await call('/api/quotes',{method:'POST',body});assert.equal(one.status,201);assert.equal(one.data.quote.budget.total,457);
 const retry=await call('/api/quotes',{method:'POST',body});assert.equal(retry.status,200);assert.equal(retry.data.quote.id,one.data.quote.id);
 const id=one.data.quote.id;assert.equal((await call('/api/quotes/'+id)).status,404);assert.equal((await call('/api/quotes/'+id,{cap:token()})).status,404);
 assert.equal((await call('/api/quotes/'+id,{cap:body.submissionToken})).status,200);
 assert.equal((await call('/api/quotes',{method:'POST',body:{...body,notes:'Outra escolha'}})).status,409);
});
test('pedido muda de status, mantém histórico e rejeita edição desatualizada',async()=>{
 const body=selection(),saved=await call('/api/quotes',{method:'POST',body}),id=saved.data.quote.id;
 const accepted=await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date,message:'Seu cuidado está confirmado.'}});assert.equal(accepted.status,200);assert.equal(accepted.data.quote.status,'accepted');
 assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'declined',message:'Sem agenda.'}})).status,409);
 assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:2,status:'pending'}})).status,400);
 const timeline=await call('/api/quotes/'+id,{cap:body.submissionToken});assert.equal(timeline.data.events.length,2);
 assert.equal((await call('/api/admin/customers',{auth:true})).data.items.length>0,true);
});

test('mudar status publica automaticamente uma mensagem visível no acompanhamento privado',async()=>{
 const body=selection({name:'Ana Teste',phone:'11900000009'}),saved=await call('/api/quotes',{method:'POST',body}),id=saved.data.quote.id;
 const accepted=await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});
 assert.equal(accepted.status,200);assert.match(accepted.data.quote.message,/pedido .* foi aceito/);assert.match(accepted.data.quote.message,/confirmar a data e o horário/);
 let tracking=await call('/api/quotes/'+id,{cap:body.submissionToken});
 assert.equal(tracking.data.quote.message,accepted.data.quote.message);assert.equal(tracking.data.events.at(-1).message,accepted.data.quote.message);
 const cancelled=await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:2,status:'cancelled'}});
 assert.equal(cancelled.status,200);assert.match(cancelled.data.quote.message,/foi cancelado/);
 tracking=await call('/api/quotes/'+id,{cap:body.submissionToken});
 assert.equal(tracking.data.events.at(-1).message,cancelled.data.quote.message);assert.equal(tracking.data.events.length,3);
});

test('orientação exige valor completo antes de aceitar',async()=>{
 const saved=await call('/api/quotes',{method:'POST',body:selection({mode:'guidance',extras:['glassCare']})}),id=saved.data.quote.id;
 assert.equal(saved.data.quote.budget.hasBase,false);
 assert.equal((await call('/api/admin/quotes/'+id,{auth:true,method:'PATCH',body:{version:1,status:'accepted'}})).status,400);
 const accepted=await call('/api/admin/quotes/'+id,{auth:true,method:'PATCH',body:{version:1,status:'accepted',confirmedTotal:340.50}});assert.equal(accepted.status,200);assert.equal(accepted.data.quote.confirmedTotal,340.5);
});
test('Care requer pagamento e oferece portal privado pelo pedido original',async()=>{
 const body=selection({mode:'plan',plan:'careEssential',phone:'11900000002'}),saved=await call('/api/quotes',{method:'POST',body}),id=saved.data.quote.id;
 assert.equal(saved.data.quote.budget.recurring,229);
 assert.equal((await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:id,paidConfirmed:true}})).status,400);
 await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});
 assert.equal((await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:id}})).status,400);
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:id,paidConfirmed:true,startsOn:date}});assert.equal(active.status,201);
 const s=active.data.subscription;assert.equal(s.cycle.credits.premium.available,1);assert.equal(s.cycle.credits.essential.available,1);
 assert.equal((await call('/api/subscriptions/'+s.id)).status,404);
 assert.equal((await call('/api/subscriptions/'+s.id,{cap:body.submissionToken})).status,200);
 assert.equal((await call('/api/subscriptions/'+s.id,{cap:active.data.portalToken})).status,200);
 assert.equal((await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:id,paidConfirmed:true}})).status,409);
});
test('visita Care reserva saldo ao aceitar, extras separados, cancelamento restitui e conclusão consome',async()=>{
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Teste de saldo',phone:'11900000003',model:'Toyota teste',planId:'careEssential',paidConfirmed:true,startsOn:date}});assert.equal(active.status,201);
 const s=active.data.subscription,cap=active.data.portalToken;
 const request=selection({creditKind:'premium',extras:['glassCare']});const saved=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap,body:request});assert.equal(saved.status,201);assert.equal(saved.data.quote.budget.total,149);
 const q=saved.data.quote;
 const accepted=await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});assert.equal(accepted.status,200);
 let view=(await call('/api/subscriptions/'+s.id,{cap})).data.subscription;assert.equal(view.cycle.credits.premium.reserved,1);assert.equal(view.cycle.credits.premium.available,0);
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'premium',date,status:'completed'}})).status,409);
 const cancel=await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:2,status:'cancelled',message:'Reagendaremos outro dia.'}});assert.equal(cancel.status,200);
 view=(await call('/api/subscriptions/'+s.id,{cap})).data.subscription;assert.equal(view.cycle.credits.premium.available,1);
 const done=await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'premium',date,status:'completed'}});assert.equal(done.status,201);assert.equal(done.data.subscription.cycle.credits.premium.done,1);
});
test('dois agendamentos concorrentes não usam o mesmo crédito',async()=>{
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Concorrência teste',phone:'11900000004',model:'Fiat teste',planId:'careEssential',paidConfirmed:true,startsOn:date}}),s=active.data.subscription;
 const results=await Promise.all([1,2].map(()=>call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'essential',date,status:'completed'}})));
 assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
});
test('renova sem sobreposição, pré-pagamento não substitui saldo atual e exclusão exige cancelamento',async()=>{
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Renovação teste',phone:'11900000005',model:'Nissan teste',planId:'careEssential',paidConfirmed:true,startsOn:date}}),s=active.data.subscription;
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/renew',{method:'POST',auth:true,body:{version:1,paidConfirmed:true,startsOn:date}})).status,400);
 const renewed=await call('/api/admin/subscriptions/'+s.id+'/renew',{method:'POST',auth:true,body:{version:1,paidConfirmed:true}});assert.equal(renewed.status,200);assert.equal(renewed.data.subscription.history.length,2);assert.equal(renewed.data.subscription.cycle.starts_on,date);
 assert.equal((await call('/api/admin/subscriptions/'+s.id,{method:'DELETE',auth:true,body:{version:2,confirm:true}})).status,400);
 const paused=await call('/api/admin/subscriptions/'+s.id,{method:'PATCH',auth:true,body:{version:2,status:'paused'}});assert.equal(paused.status,200);
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'premium',date}})).status,400);
 const cancelled=await call('/api/admin/subscriptions/'+s.id,{method:'PATCH',auth:true,body:{version:3,status:'cancelled'}});assert.equal(cancelled.status,200);
 assert.equal((await call('/api/admin/subscriptions/'+s.id,{method:'DELETE',auth:true,body:{version:4,confirm:true}})).status,200);
 assert.equal((await call('/api/subscriptions/'+s.id,{cap:active.data.portalToken})).status,404);
});
test('WebSocket exige autorização e entrega atualização após mudar pedido',async()=>{
 const body=selection(),saved=await call('/api/quotes',{method:'POST',body}),q=saved.data.quote;
 assert.equal((await call('/api/realtime-ticket',{method:'POST',body:{scope:'quote',id:q.id}})).status,404);
 const ticket=await call('/api/realtime-ticket',{method:'POST',cap:body.submissionToken,body:{scope:'quote',id:q.id}});assert.equal(ticket.status,200);
 const response=await mf.dispatchFetch('http://localhost/api/realtime?ticket='+encodeURIComponent(ticket.data.ticket),{headers:{Upgrade:'websocket',Origin:'http://localhost'}});
 assert.equal(response.status,101);const ws=response.webSocket;ws.accept();
 const message=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('WebSocket não notificou')),5000);ws.addEventListener('message',event=>{if(event.data==='pong')return;clearTimeout(timer);resolve(JSON.parse(event.data));},{once:true});});
 await call('/api/admin/quotes/'+q.id,{auth:true,method:'PATCH',body:{version:1,status:'declined',message:'Vamos combinar outra data.'}});
 assert.deepEqual(await message,{type:'changed'});ws.close();
});
test('rejeita conteúdo inválido e exporta registros reais do D1',async()=>{
 assert.equal((await call('/api/quotes',{method:'POST',body:selection({website:'spam'})})).status,400);
 assert.equal((await call('/api/quotes',{method:'POST',body:selection({ack:false})})).status,400);
 assert.equal((await call('/api/quotes',{method:'POST',body:selection({extras:['inexistente']})})).status,400);
 assert.equal((await call('/api/admin/export',{auth:true})).data.version,'3.0.0');
 const list=await call('/api/admin/subscriptions',{auth:true});assert.equal(list.status,200);assert.ok(list.data.items.length);
 assert.equal((await call('/api/admin/agenda',{auth:true})).status,200);
});
test('limite de tentativas de acesso',async()=>{let last;for(let i=0;i<9;i++)last=await call('/api/admin/session',{method:'POST',body:{key:'errada'},address:'198.51.100.99'});assert.equal(last.status,429);});
test('datas de ciclo conservam dia de cobrança e crédito aplica preparação uma vez',()=>{
 assert.equal(nextMonth('2027-01-31',31),'2027-02-28');assert.equal(nextMonth('2027-02-28',31),'2027-03-31');assert.equal(nextMonth('2028-01-31',31),'2028-02-29');
 assert.equal(planVisitQuote({vehicle:'car',mode:'single',service:'premium',treatments:[],extras:['carpetCare','leatherHydration']}).total,129);
});

test('reenvio manual preserva uma lavagem e reenvio da visita aceita mantém o pedido',async()=>{
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Reenvio teste',phone:'11900000006',model:'BMW teste',planId:'careFrequent',paidConfirmed:true,startsOn:date}}),s=active.data.subscription;
 const body={operationId:crypto.randomUUID(),kind:'essential',date,status:'completed',cycleId:s.cycle.id};
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body})).status,201);
 const retry=await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body});assert.equal(retry.status,201);assert.equal(retry.data.subscription.cycle.credits.essential.done,1);assert.equal(retry.data.subscription.cycle.credits.essential.available,1);
 const visitBody=selection({creditKind:'premium'}),quote=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap:active.data.portalToken,body:visitBody});assert.equal(quote.status,201);
 const id=quote.data.quote.id;await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});
 const again=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap:active.data.portalToken,body:visitBody});assert.equal(again.status,200);assert.equal(again.data.quote.id,id);
});
test('reagendamento sincroniza visita e bloqueia conclusão futura ou fora do ciclo',async()=>{
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Agenda teste',phone:'11900000007',model:'Audi teste',planId:'careEssential',paidConfirmed:true,startsOn:date}}),s=active.data.subscription,cap=active.data.portalToken;
 const saved=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap,body:selection({creditKind:'premium'})}),id=saved.data.quote.id;
 await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});
 const next=new Date(todaySP()+'T12:00:00Z');do{next.setUTCDate(next.getUTCDate()+1);}while(next.getUTCDay()===0);const tomorrow=next.toISOString().slice(0,10);
 const changed=await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:2,scheduledDate:tomorrow,scheduledTime:'10:00'}});assert.equal(changed.status,200);
 const view=(await call('/api/subscriptions/'+s.id,{cap})).data.subscription;assert.equal(view.visits[0].date,tomorrow);assert.equal(view.visits[0].time,'10:00');
 assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:3,status:'completed'}})).status,400);
 assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:3,scheduledDate:s.cycle.ends_on}})).status,400);
});
test('cliente que retorna após intervalo ganha um mês a partir da nova data',async()=>{
 const old=String(Number(date.slice(0,4))-1)+'-01-31';
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Intervalo teste',phone:'11900000008',model:'Peugeot teste',planId:'careEssential',paidConfirmed:true,startsOn:old}}),s=active.data.subscription;
 const renewed=await call('/api/admin/subscriptions/'+s.id+'/renew',{method:'POST',auth:true,body:{version:1,paidConfirmed:true}});assert.equal(renewed.status,200);assert.equal(renewed.data.subscription.cycle.starts_on,todaySP());assert.equal(renewed.data.subscription.cycle.ends_on,nextMonth(todaySP()));
});
test('novos links revogam as capacidades anteriores e produção exige o autenticador',async()=>{
 const body=selection(),saved=await call('/api/quotes',{method:'POST',body}),id=saved.data.quote.id;
 const oldToken=body.submissionToken;
 const accepted=await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',message:'Atendimento aceito.'}});
 assert.equal(accepted.status,200);
 assert.equal((await call('/api/quotes/'+id,{cap:oldToken})).status,200,'atualizar status deve manter o link do cliente');
 assert.equal((await call('/api/admin/quotes/'+id+'/link',{method:'POST',auth:true,body:{}})).status,400,'reemitir sem confirmação não pode revogar o link');
 assert.equal((await call('/api/admin/quotes/'+id+'/link',{method:'POST',auth:true,body:{rotate:true,version:1}})).status,409,'versão antiga não pode revogar o link');
 assert.equal((await call('/api/quotes/'+id,{cap:oldToken})).status,200);
 const reissued=await call('/api/admin/quotes/'+id+'/link',{method:'POST',auth:true,body:{rotate:true,version:2}});assert.equal(reissued.status,200);
 assert.equal((await call('/api/quotes/'+id,{cap:body.submissionToken})).status,404);
 assert.equal((await call('/api/quotes/'+id,{cap:reissued.data.trackingToken})).status,200);
 const res=await mf.dispatchFetch('https://fine-form.test/api/admin/session',{method:'POST',headers:{Origin:'https://fine-form.test','Content-Type':'application/json','CF-Connecting-IP':'203.0.113.50'},body:JSON.stringify({key})});assert.equal(res.status,503);assert.equal(res.headers.get('Set-Cookie'),null);
});

test('exclusão de pedido exige painel, mesma origem, confirmação e versão atual',async()=>{
 const body=selection({phone:'11900000701'}),q=(await call('/api/quotes',{method:'POST',body})).data.quote;
 const url='/api/admin/quotes/'+q.id;
 assert.equal((await call(url,{method:'DELETE',cap:body.submissionToken,body:{version:1,confirm:true}})).status,401);
 assert.equal((await call(url,{method:'DELETE',auth:true,origin:'https://outra-origem.example',body:{version:1,confirm:true}})).status,403);
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{version:1}})).status,400);
 await call(url,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{version:1,confirm:true}})).status,409);
 const before=(await call(url,{auth:true})).data;assert.equal(before.quote.version,2);
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{version:2,confirm:true}})).status,200);
 assert.equal((await call('/api/quotes/'+q.id,{cap:body.submissionToken})).status,404);
 assert.equal((await call(url,{auth:true})).status,404);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM quote_events WHERE quote_id=?').bind(q.id).first()).n,0);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM customers WHERE id=?').bind(before.quote.customerId).first()).n,0);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM audit_events WHERE entity_id=? AND action=\'deleted\'').bind(q.id).first()).n,1);
});
test('excluir visita reservada ou concluída devolve saldo e mantém Care e outras lavagens',async()=>{
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Cliente para limpar visitas',phone:'11900000702',model:'Teste',planId:'careEssential',paidConfirmed:true,startsOn:date}})).data;
 const s=active.subscription,cap=active.portalToken;
 await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'essential',date,status:'completed'}});
 for(const completed of [false,true]){
  const q=(await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap,body:selection({creditKind:'premium'})})).data.quote;
  await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});
  if(completed)await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:2,status:'completed'}});
  assert.equal((await call('/api/subscriptions/'+s.id,{cap})).data.subscription.cycle.credits.premium.available,0);
  assert.equal((await call('/api/admin/quotes/'+q.id,{method:'DELETE',auth:true,body:{version:completed?3:2,confirm:true}})).status,200);
  const view=(await call('/api/subscriptions/'+s.id,{cap})).data.subscription;
  assert.equal(view.cycle.credits.premium.available,1);assert.equal(view.cycle.credits.premium.done,0);assert.equal(view.cycle.credits.essential.done,1);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM visits WHERE quote_id=?').bind(q.id).first()).n,0);
 }
});
test('excluir pedido que originou Care preserva assinatura, pagamento, portal e cliente',async()=>{
 const body=selection({mode:'plan',plan:'careEssential',phone:'11900000703'}),q=(await call('/api/quotes',{method:'POST',body})).data.quote;
 await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:q.id,paidConfirmed:true,startsOn:date}})).data;
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'DELETE',auth:true,body:{version:3,confirm:true}})).status,200);
 const s=(await call('/api/admin/subscriptions/'+active.subscription.id,{auth:true})).data.subscription;
 assert.equal(s.originQuoteId,null);assert.equal(s.version,2);assert.equal(Boolean(s.cycle.paid),true);assert.equal(s.history.length,1);
 assert.equal((await call('/api/subscriptions/'+s.id,{cap:active.portalToken})).status,200);
 assert.equal((await call('/api/subscriptions/'+s.id,{cap:body.submissionToken})).status,404);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM customers WHERE id=?').bind(s.customerId).first()).n,1);
});
test('cliente excluído remove todos os seus registros, inclusive pedido pendente com mesmo telefone, e preserva outros clientes',async()=>{
 const phone='11900000704',capBody=selection({phone,mode:'plan',plan:'careEssential'}),q=(await call('/api/quotes',{method:'POST',body:capBody})).data.quote;
 await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:q.id,paidConfirmed:true,startsOn:date}})).data;
 const s=active.subscription;
 await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'premium',date,status:'completed'}});
 const pending=(await call('/api/quotes',{method:'POST',body:selection({phone})})).data.quote;
 const other=(await call('/api/quotes',{method:'POST',body:selection({phone:'11900000705'})})).data.quote;
 const url='/api/admin/customers/'+s.customerId;
 assert.equal((await call(url)).status,401);
 const preview=(await call(url,{auth:true})).data;assert.deepEqual(preview.counts,{quotes:2,subscriptions:1,cycles:1,visits:1});
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{snapshot:preview.snapshot}})).status,400);
 assert.equal((await call(url,{method:'DELETE',auth:true,origin:'https://outra-origem.example',body:{snapshot:preview.snapshot,confirm:true}})).status,403);
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{snapshot:preview.snapshot,confirm:true}})).status,200);
 for(const [path,cap] of [['/api/subscriptions/'+s.id,active.portalToken],['/api/quotes/'+q.id,capBody.submissionToken]])assert.equal((await call(path,{cap})).status,404);
 assert.equal((await call('/api/admin/quotes/'+pending.id,{auth:true})).status,404);
 assert.equal((await call('/api/admin/quotes/'+other.id,{auth:true})).status,200);
 assert.equal((await call(url,{auth:true})).status,404);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM cycles WHERE subscription_id=?').bind(s.id).first()).n,0);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM visits WHERE cycle_id=?').bind(s.cycle.id).first()).n,0);
 for(const id of [q.id,pending.id])assert.equal((await db.prepare('SELECT COUNT(*) n FROM quote_events WHERE quote_id=?').bind(id).first()).n,0);
});
test('exclusão do cliente rejeita confirmação antiga quando chegam pedidos ou mudam visitas',async()=>{
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Cliente com alteração',phone:'11900000706',model:'Teste',planId:'careEssential',paidConfirmed:true,startsOn:date}})).data;
 const url='/api/admin/customers/'+active.subscription.customerId;
 const old=(await call(url,{auth:true})).data;
 await call('/api/quotes',{method:'POST',body:selection({phone:'11900000706'})});
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{confirm:true,snapshot:old.snapshot}})).status,409);
 const updated=(await call(url,{auth:true})).data;
 await call('/api/admin/subscriptions/'+active.subscription.id+'/visits',{method:'POST',auth:true,body:{kind:'premium',date,status:'completed'}});
 assert.equal((await call(url,{method:'DELETE',auth:true,body:{confirm:true,snapshot:updated.snapshot}})).status,409);
 assert.equal((await call('/api/subscriptions/'+active.subscription.id,{cap:active.portalToken})).data.subscription.cycle.credits.premium.done,1);
});
test('falha na exclusão desfaz toda a transação, sem perder visita nem alterar pedido',async()=>{
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Cliente rollback',phone:'11900000707',model:'Teste',planId:'careEssential',paidConfirmed:true,startsOn:date}})).data;
 const q=(await call('/api/subscriptions/'+active.subscription.id+'/requests',{method:'POST',cap:active.portalToken,body:selection({creditKind:'premium'})})).data.quote;
 await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});
 await db.prepare("CREATE TRIGGER block_test_deletion BEFORE DELETE ON quotes WHEN OLD.id='"+q.id+"' BEGIN SELECT RAISE(ABORT,'test rollback'); END").run();
 try{
  assert.equal((await call('/api/admin/quotes/'+q.id,{method:'DELETE',auth:true,body:{version:2,confirm:true}})).status,500);
  assert.equal((await call('/api/admin/quotes/'+q.id,{auth:true})).data.quote.version,2);
  assert.equal((await call('/api/subscriptions/'+active.subscription.id,{cap:active.portalToken})).data.subscription.cycle.credits.premium.reserved,1);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM audit_events WHERE entity_id=? AND action=\'deleted\'').bind(q.id).first()).n,0);
  const preview=(await call('/api/admin/customers/'+active.subscription.customerId,{auth:true})).data;
  assert.equal((await call('/api/admin/customers/'+active.subscription.customerId,{method:'DELETE',auth:true,body:{confirm:true,snapshot:preview.snapshot}})).status,500);
  assert.equal((await call('/api/subscriptions/'+active.subscription.id,{cap:active.portalToken})).status,200);
  assert.equal((await call('/api/admin/quotes/'+q.id,{auth:true})).data.quote.version,2);
 }finally{await db.prepare('DROP TRIGGER block_test_deletion').run();}
});
test('ativação e exclusão concorrentes não deixam assinatura com pedido de origem inexistente',async()=>{
 for(let i=0;i<3;i++){
  const q=(await call('/api/quotes',{method:'POST',body:selection({mode:'plan',plan:'careEssential',phone:'1190000071'+i})})).data.quote;
  await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});
  const results=await Promise.all([
   call('/api/admin/quotes/'+q.id,{method:'DELETE',auth:true,body:{version:2,confirm:true}}),
   call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:q.id,paidConfirmed:true,startsOn:date}})
  ]);
  assert.ok([200,409].includes(results[0].status));assert.ok([201,404,409].includes(results[1].status));
  const orphan=await db.prepare('SELECT COUNT(*) n FROM subscriptions WHERE origin_quote_id=? AND NOT EXISTS(SELECT 1 FROM quotes WHERE id=origin_quote_id)').bind(q.id).first();assert.equal(orphan.n,0);
  if(results[1].status===201)assert.equal(results[0].status,409);
 }
});
test('excluir pedido notifica acompanhamento e saldo do Care em tempo real',async()=>{
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Cliente ao vivo',phone:'11900000720',model:'Teste',planId:'careEssential',paidConfirmed:true,startsOn:date}})).data;
 const body=selection({creditKind:'premium'}),q=(await call('/api/subscriptions/'+active.subscription.id+'/requests',{method:'POST',cap:active.portalToken,body})).data.quote;
 await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}});
 const sockets=[],messages=[];
 for(const [scope,id,cap] of [['quote',q.id,body.submissionToken],['subscription',active.subscription.id,active.portalToken]]){
  const ticket=(await call('/api/realtime-ticket',{method:'POST',cap,body:{scope,id}})).data.ticket;
  const response=await mf.dispatchFetch('http://localhost/api/realtime?ticket='+encodeURIComponent(ticket),{headers:{Upgrade:'websocket',Origin:'http://localhost'}});assert.equal(response.status,101);
  const ws=response.webSocket;ws.accept();sockets.push(ws);
  messages.push(new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Exclusão não notificou '+scope)),5000);ws.addEventListener('message',event=>{clearTimeout(timer);resolve(JSON.parse(event.data));},{once:true});}));
 }
 try{assert.equal((await call('/api/admin/quotes/'+q.id,{method:'DELETE',auth:true,body:{version:2,confirm:true}})).status,200);assert.deepEqual(await Promise.all(messages),[{type:'changed'},{type:'changed'}]);}
 finally{sockets.forEach(ws=>ws.close());}
});
test('alteração entre conferência e transação bloqueia a exclusão inteira do cliente',async()=>{
 const active=(await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Cliente entre etapas',phone:'11900000721',model:'Teste',planId:'careEssential',paidConfirmed:true,startsOn:date}})).data;
 const id=active.subscription.customerId,preview=(await call('/api/admin/customers/'+id,{auth:true})).data;
 const {deleteCustomer}=await import('../worker/deletions.mjs');let batches=0,newQuote;
 const env={DB:{prepare:sql=>db.prepare(sql),batch:async statements=>{
  batches++;if(batches===3)newQuote=(await call('/api/quotes',{method:'POST',body:selection({phone:'11900000721'})})).data.quote;
  return db.batch(statements);
 }}};
 await assert.rejects(()=>deleteCustomer(env,id,{confirm:true,snapshot:preview.snapshot}),error=>error.status===409);
 assert.equal((await call('/api/subscriptions/'+active.subscription.id,{cap:active.portalToken})).status,200);
 assert.equal((await call('/api/admin/quotes/'+newQuote.id,{auth:true})).status,200);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM audit_events WHERE entity_id=? AND action=\'deleted\'').bind(id).first()).n,0);
});

test('visão geral mantém indicadores operacionais sem total financeiro e preserva os recibos',async()=>{
 const before=(await call('/api/admin/dashboard',{auth:true})).data;
 const active=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Teste visão geral',phone:'11900000983',model:'Veículo visão geral',planId:'careEssential',paidConfirmed:true,startsOn:date}});
 assert.equal(active.status,201);const sub=active.data.subscription;
 const visit=await call('/api/admin/subscriptions/'+sub.id+'/visits',{method:'POST',auth:true,body:{kind:'premium',status:'completed',date,operationId:crypto.randomUUID()}});
 assert.equal(visit.status,201);
 const quote=await call('/api/quotes',{method:'POST',body:selection({phone:'11900000984'})});assert.equal(quote.status,201);
 assert.equal((await call('/api/admin/quotes/'+quote.data.quote.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}})).status,200);
 const receipts=await db.prepare('SELECT * FROM payment_receipts ORDER BY id').all();
 const dashboard=await call('/api/admin/dashboard',{auth:true});assert.equal(dashboard.status,200);
 assert.equal(Object.hasOwn(dashboard.data,'monthlyPayments'),false);
 assert.deepEqual(Object.keys(dashboard.data).sort(),['activeSubscriptions','expiring','quotes','today','todayVisits']);
 assert.equal(dashboard.data.activeSubscriptions,before.activeSubscriptions+1);
 // Both fixture visits are on the last business day, not today when today is Sunday.
 assert.equal(dashboard.data.todayVisits,before.todayVisits+(date===todaySP()?2:0));
 assert.equal(dashboard.data.quotes.accepted,(before.quotes.accepted||0)+1);
 assert.deepEqual(dashboard.data.expiring,before.expiring);
 assert.deepEqual((await db.prepare('SELECT * FROM payment_receipts ORDER BY id').all()).results,receipts.results);
 assert.equal(receipts.results.find(r=>r.cycle_id===sub.cycle.id).amount_cents,22900);
});

test('API rejeita serviços retirados e bloqueia hidratação duplicada',async()=>{
 for(const service of ['extra','fullClean'])assert.equal((await call('/api/quotes',{method:'POST',body:selection({service})})).status,400);
 assert.equal((await call('/api/quotes',{method:'POST',body:selection({extras:['leather']})})).status,400);
 const result=await call('/api/quotes',{method:'POST',body:selection({extras:['leatherHydration','fabric','carpetCare']})});
 assert.equal(result.status,201);assert.equal(result.data.quote.budget.total,527);assert.deepEqual(result.data.quote.selection.extras,['fabric','carpetCare']);
});

test('catálogo 10/10 calcula no servidor, salva snapshot, protege acesso e exige valor confirmado',async()=>{
 const body=selection({mode:'guidance',catalogVersion:'2026-12-10-proposta',porte:'G',proposalIds:['premium','leatherHydration','exteriorPlastic','glassCare'],totalCents:1,phone:'11900000991'});
 const saved=await call('/api/quotes',{method:'POST',body});assert.equal(saved.status,201);
 const q=saved.data.quote;assert.equal(q.kind,'guidance');assert.equal(q.budget.total,499);assert.equal(q.budget.hasBase,false);assert.equal(q.budget.requiresReview,true);assert.equal(q.budget.catalogVersion,body.catalogVersion);assert.equal(q.selection.porte,'G');assert.ok(q.budget.included.some(x=>x.id==='leatherHydration'));
 assert.ok(q.budget.included.some(x=>x.id==='glassCare'));
 assert.deepEqual(q.budget.items.map(x=>x.id),['premium']);
 assert.equal((await db.prepare('SELECT total_cents FROM quotes WHERE id=?').bind(q.id).first()).total_cents,null);
 const retry=await call('/api/quotes',{method:'POST',body});assert.equal(retry.status,200);assert.equal(retry.data.quote.id,q.id);
 assert.equal((await call('/api/quotes/'+q.id,{cap:token()})).status,404);
 const read=await call('/api/quotes/'+q.id,{cap:body.submissionToken});assert.deepEqual(read.data.quote.budget,q.budget);
 assert.equal((await call('/api/admin/quotes/'+q.id,{auth:true,method:'PATCH',body:{version:q.version||1,status:'accepted'}})).status,400);
 const accepted=await call('/api/admin/quotes/'+q.id,{auth:true,method:'PATCH',body:{version:q.version||1,status:'accepted',confirmedTotal:499}});assert.equal(accepted.status,200);assert.equal(accepted.data.quote.confirmedTotal,499);
});
test('catálogo versionado rejeita PPF, legado, porte inválido, versões desconhecidas e planos',async()=>{
 const base={mode:'guidance',catalogVersion:'2026-12-10-proposta',porte:'P',proposalIds:['premium']};
 for(const bad of [{proposalIds:['ppfContact']},{proposalIds:['polishMedium']},{proposalIds:['premium','motoPremium']},{proposalIds:['ceramicReview','coating']},{porte:'X'},{catalogVersion:'outra'},{mode:'plan',plan:'careEssential'},{proposalIds:[]}]){
  const r=await call('/api/quotes',{method:'POST',body:selection({...base,...bad})});assert.equal(r.status,400,JSON.stringify(bad));
 }
 for(const bad of [{service:'polishMedium'},{service:'correction'},{treatments:['polishMedium']}]){
  const r=await call('/api/quotes',{method:'POST',body:selection(bad)});assert.equal(r.status,400);
 }
});
test('Care legado e histórico preservam os valores vigentes enquanto proposta fica isolada',async()=>{
 const old=await call('/api/quotes',{method:'POST',body:selection({mode:'plan',plan:'careEssential'})});
 assert.equal(old.status,201);assert.equal(old.data.quote.budget.recurring,229);
 const proposal=await call('/api/quotes',{method:'POST',body:selection({vehicle:'moto',mode:'guidance',catalogVersion:'2026-12-10-proposta',porte:null,proposalIds:['motoPremium']})});
 assert.equal(proposal.status,201);assert.equal(proposal.data.quote.budget.total,149);
 const read=await call('/api/quotes/'+old.data.quote.id,{cap:undefined});assert.equal(read.status,404);
});

test('Care 2.0: proposta, ativação, ciclos 1/2/3 e confirmação idempotente',async()=>{
 const body=selection({mode:'plan',plan:'careFrequent',careVersion:'care-2026-12-10',porte:'P',phone:'11900000871',priceCents:1});
 const saved=await call('/api/quotes',{method:'POST',body});assert.equal(saved.status,201);assert.equal(saved.data.quote.budget.recurring,259);
 const id=saved.data.quote.id;
 assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}})).status,200);
 assert.equal((await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:id,paidConfirmed:true,startsOn:date}})).status,400);
 const activated=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{quoteId:id,paidConfirmed:true,startsOn:date,contractConfirmed:true}});assert.equal(activated.status,201);
 const sub=activated.data.subscription;assert.equal(sub.contract.priceCents,25900);assert.equal(sub.contractReview,false);assert.equal(sub.cycle.essential_quota,1);assert.equal(sub.cycle.premium_quota,1);assert.equal(sub.cycle.paid_cycle_number,1);
 const path='/api/admin/subscriptions/'+sub.id+'/renew',op=crypto.randomUUID();
 assert.equal((await call(path,{method:'POST',auth:true,body:{version:1,paidConfirmed:true}})).status,400);
 const args={version:1,paidConfirmed:true,operationId:op};
 const two=await call(path,{method:'POST',auth:true,body:{...args}});assert.equal(two.status,200);assert.equal(two.data.subscription.history.length,2);
 const retry=await call(path,{method:'POST',auth:true,body:{...args}});assert.equal(retry.status,200);assert.equal(retry.data.subscription.history.length,2);
 const three=await call(path,{method:'POST',auth:true,body:{version:two.data.subscription.version,paidConfirmed:true,operationId:crypto.randomUUID()}});assert.equal(three.status,200);
 const hist=three.data.subscription.history;assert.equal(hist[0].paidCycleNumber,3);assert.equal(hist[0].price,259);assert.equal(hist[0].credits.premium.quota,1);assert.equal(hist[0].credits.essential.quota,1);assert.equal(hist[1].credits.premium.quota,1);assert.equal(hist[1].credits.essential.quota,1);assert.equal(hist[2].credits.premium.quota,1);assert.equal(hist[2].credits.essential.quota,1);
 const receipts=await db.prepare('SELECT amount_cents FROM payment_receipts WHERE subscription_id=?').bind(sub.id).all();assert.equal(receipts.results.length,3);assert.ok(receipts.results.every(x=>x.amount_cents===25900));
 assert.equal((await call('/api/subscriptions/'+sub.id,{cap:body.submissionToken})).status,200);
});
test('Care 2.0 rejeita portes não precificados, versão inválida e ativação sem confirmação',async()=>{
 for(const bad of [{porte:'G'},{careVersion:'unknown'},{extras:['fabric']},{treatments:['coating']}]){
  const r=await call('/api/quotes',{method:'POST',body:selection({mode:'plan',plan:'careFrequent',careVersion:'care-2026-12-10',porte:'P',...bad})});assert.equal(r.status,400);
 }
 const r=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Care sem confirmação',phone:'11900000872',model:'Compacto',planId:'careEssential',careVersion:'care-2026-12-10',porte:'P',paidConfirmed:true,startsOn:date}});assert.equal(r.status,400);
});
test('Care 2.0 Essencial e Moto mantêm duas visitas, novos adicionais e crédito sem mensalidade',async()=>{
 for(const [planId,porte,price,kind,vehicle,phone] of [['careEssential','P',16900,'essential','car','11900000873'],['careMoto',null,27900,'moto','moto','11900000874']]){
  const r=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Care teste',phone,model:'Veículo '+planId,planId,careVersion:'care-2026-12-10',porte,contractConfirmed:true,paidConfirmed:true,startsOn:date}});assert.equal(r.status,201);
  const s=r.data.subscription;assert.equal(s.contract.priceCents,price);assert.equal(s.cycle.credits[kind].quota,2);
  const saved=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap:r.data.portalToken,body:selection({vehicle,creditKind:kind,extras:['wheelIron']})});assert.equal(saved.status,201);assert.equal(saved.data.quote.budget.total,vehicle==='car'?59:49);assert.equal(saved.data.quote.budget.items[0].price,0);
  assert.equal((await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap:r.data.portalToken,body:selection({vehicle,creditKind:'premium'})})).status,400);
 }
});
test('Care 2.0 protege renovação concorrente, pausa e histórico',async()=>{
 const r=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Care concorrente',phone:'11900000875',model:'Compacto concorrente',planId:'careFrequent',careVersion:'care-2026-12-10',porte:'P',contractConfirmed:true,paidConfirmed:true,startsOn:date}});assert.equal(r.status,201);
 const s=r.data.subscription,path='/api/admin/subscriptions/'+s.id+'/renew';
 const outcomes=await Promise.all([1,2].map(()=>call(path,{method:'POST',auth:true,body:{version:s.version,paidConfirmed:true,operationId:crypto.randomUUID()}})));assert.deepEqual(outcomes.map(x=>x.status).sort(),[200,409]);
 const view=(await call('/api/admin/subscriptions/'+s.id,{auth:true})).data.subscription;
 assert.equal(view.history.length,2);
 assert.equal((await call('/api/admin/subscriptions/'+s.id,{auth:true,method:'PATCH',body:{version:view.version,status:'paused'}})).status,200);
 assert.equal((await call(path,{method:'POST',auth:true,body:{version:view.version+1,paidConfirmed:true,operationId:crypto.randomUUID()}})).status,400);
});

test('contrato legado sem evidência consistente exige reconciliação, preserva histórico e renova pelo valor confirmado',async()=>{
 const stamp=new Date().toISOString(),customerId=crypto.randomUUID(),subId=crypto.randomUUID(),cycleId=crypto.randomUUID(),plate=fixturePlate();
 await db.prepare('INSERT INTO customers(id,name,phone,vehicle,model,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').bind(customerId,'Contrato antigo','5511900008877','car','Modelo legado',stamp,stamp).run();
 await db.prepare('INSERT INTO subscriptions(id,customer_id,plan_id,vehicle,model,viewer_hash,billing_day,created_at,updated_at,plate,plate_verified_at,plate_verified_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind(subId,customerId,'careEssential','car','Modelo legado','fixture-'+subId,Number(date.slice(8)),stamp,stamp,plate,stamp,'fixture').run();
 await db.prepare('INSERT INTO cycles(id,subscription_id,starts_on,ends_on,price_cents,premium_quota,essential_quota,moto_quota,paid,created_at,confirmed_by) VALUES (?,?,?,?,?,?,?,?,1,?,?)').bind(cycleId,subId,date,nextMonth(date),22500,1,1,0,stamp,'fixture').run();
 const path='/api/admin/subscriptions/'+subId;
 assert.equal((await call(path+'/renew',{method:'POST',auth:true,body:{version:1,paidConfirmed:true}})).status,409);
 const read=await call(path,{auth:true});assert.equal(read.data.subscription.contractReview,true);assert.equal(read.data.subscription.cycle.price_cents,22500);
 const reconciliation={version:1,reconcileContract:true,confirm:true,reason:'Contrato original conferido no cadastro',contract:{priceCents:22500,essential:1,premium:1,moto:0}};
 assert.equal((await call(path,{method:'PATCH',auth:true,body:{...reconciliation,confirm:false}})).status,400);
 const fixed=await call(path,{method:'PATCH',auth:true,body:reconciliation});assert.equal(fixed.status,200);assert.equal(fixed.data.subscription.contract.priceCents,22500);assert.equal(fixed.data.subscription.contractReview,false);
 assert.equal((await call(path,{method:'PATCH',auth:true,body:{...reconciliation,version:2}})).status,409);
 const renewed=await call(path+'/renew',{method:'POST',auth:true,body:{version:2,paidConfirmed:true}});assert.equal(renewed.status,200);assert.equal(renewed.data.subscription.history[0].price,225);assert.equal(renewed.data.subscription.history[1].price,225);
});

const rewardsPath=id=>'/api/admin/customers/'+id+'/rewards';
const reward=(id,body)=>call(rewardsPath(id),{method:'POST',auth:true,body});
async function rewardsCustomer(phone){
 const body=selection({phone,mode:'single',service:'polishLight'}),r=await call('/api/quotes',{method:'POST',body});assert.equal(r.status,201);
 const accepted=await call('/api/admin/quotes/'+r.data.quote.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});assert.equal(accepted.status,200);
 const q=accepted.data.quote;
 await call('/api/admin/quotes/'+q.id+'/plate',{method:'PATCH',auth:true,body:{version:q.version,plate:body.plate,confirm:true}});
 const read=await call('/api/admin/quotes/'+q.id,{auth:true});return {id:read.data.quote.customerId,q:read.data.quote,cap:body.submissionToken};
}
async function deliverRewardOrder(q){const r=await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:q.version,status:'completed'}});assert.equal(r.status,200,JSON.stringify(r.data));return r.data.quote;}
test('Rewards opt-in, confirmação avulsa única, Passport por placa e autorização revogável',async()=>{
 const a=await rewardsCustomer('11900000881');
 assert.equal((await call(rewardsPath(a.id))).status,401);
 assert.equal((await reward(a.id,{action:'enroll',confirm:false})).status,400);
 assert.equal((await reward(a.id,{action:'enroll',confirm:true})).status,200);
 assert.equal((await reward(a.id,{action:'confirmPayment',quoteId:a.q.id,version:a.q.version,confirm:true})).status,400);
 const q=await deliverRewardOrder(a.q);
 const confirm={action:'confirmPayment',quoteId:q.id,version:q.version,confirm:true};
 const results=await Promise.all([reward(a.id,confirm),reward(a.id,confirm)]);assert.ok(results.every(x=>x.status===200));assert.equal(results[1].data.points,1);
 const b=await rewardsCustomer('11900000882');await reward(b.id,{action:'enroll',confirm:true});
 assert.equal((await reward(b.id,confirm)).status,400);
 const endpoint='/api/quotes/'+q.id+'/passport',admin='/api/admin/customers/'+a.id+'/passport';
 assert.equal((await call(endpoint,{cap:a.cap})).status,404);
 assert.equal((await call(admin,{method:'POST',auth:true,body:{source:'quote',sourceId:q.id,products:'Cera de teste',batch:'L123',guidance:'Manutenção',nextCheck:'2027-01-10'}})).status,200);
 assert.equal((await call(admin,{method:'POST',auth:true,body:{action:'access',plate:q.plate,grant:true,confirm:true}})).status,200);
 const p=await call(endpoint,{cap:a.cap});assert.equal(p.status,200);assert.equal(p.data.passport.entries.length,1);assert.equal(p.data.passport.entries[0].products,'Cera de teste');assert.equal(p.data.rewards.points,1);
 assert.equal((await call(endpoint,{cap:b.cap})).status,404);
 assert.equal((await call('/api/admin/customers/'+b.id+'/passport',{method:'POST',auth:true,body:{source:'quote',sourceId:q.id}})).status,404);
 assert.equal((await call(admin,{method:'POST',auth:true,body:{action:'access',plate:q.plate,grant:false,confirm:true}})).status,200);
 assert.equal((await call(endpoint,{cap:a.cap})).status,404);
 assert.equal((await reward(a.id,{action:'reversePayment',quoteId:q.id,confirm:true,reason:'Pagamento estornado'})).data.points,0);
});
test('Rewards Care pontua uma visita paga uma única vez, cancela ponto e não soma pedido vinculado',async()=>{
 const act=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Rewards Care teste',phone:'11900000883',model:'Care teste',planId:'careEssential',paidConfirmed:true,startsOn:date}});assert.equal(act.status,201);
 const sub=act.data.subscription,id=sub.customerId;assert.equal((await reward(id,{action:'enroll',confirm:true})).status,200);
 const request=await call('/api/subscriptions/'+sub.id+'/requests',{method:'POST',cap:act.data.portalToken,body:selection({creditKind:'premium'})});assert.equal(request.status,201);
 const q=request.data.quote;
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}})).status,200);
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:2,status:'completed'}})).status,200);
 assert.equal((await call(rewardsPath(id),{auth:true})).data.points,1);
 const v=await db.prepare('SELECT id,version FROM visits WHERE quote_id=?').bind(q.id).first();
 assert.equal((await reward(id,{action:'confirmPayment',quoteId:q.id,version:3,confirm:true})).status,400);
 assert.equal((await call('/api/admin/subscriptions/'+sub.id+'/visits',{method:'POST',auth:true,body:{kind:'essential',date,status:'completed'}})).status,201);
 assert.equal((await call(rewardsPath(id),{auth:true})).data.points,2);
 assert.equal((await call('/api/admin/visits/'+v.id,{method:'PATCH',auth:true,body:{version:v.version,status:'cancelled',reason:'Registro desfeito'}})).status,200);
 assert.equal((await call(rewardsPath(id),{auth:true})).data.points,1);
});
test('indicação concede créditos somente após pagamento, impede autoindicação e acumulação; estorno desfaz benefícios',async()=>{
 const a=await rewardsCustomer('11900000884'),b=await rewardsCustomer('11900000885');
 const ra=await reward(a.id,{action:'enroll',confirm:true}),rb=await reward(b.id,{action:'enroll',confirm:true});
 const refer={action:'refer',quoteId:b.q.id,version:b.q.version,confirm:true};
 assert.equal((await reward(b.id,{...refer,code:rb.data.code})).status,400);
 assert.equal((await reward(b.id,{...refer,code:ra.data.code})).status,200);
 assert.equal((await reward(b.id,{...refer,code:ra.data.code})).status,409);
 assert.equal((await call(rewardsPath(a.id),{auth:true})).data.creditCents,0);
 const q=await deliverRewardOrder(b.q);
 assert.equal((await reward(b.id,{action:'confirmPayment',quoteId:q.id,version:q.version,confirm:true})).status,200);
 assert.equal((await call(rewardsPath(a.id),{auth:true})).data.creditCents,2000);
 assert.equal((await call(rewardsPath(b.id),{auth:true})).data.creditCents,1000);
 assert.equal((await reward(a.id,{action:'spend',quoteId:a.q.id,version:a.q.version,amountCents:3000,confirm:true})).status,409);
 const spent=await reward(a.id,{action:'spend',quoteId:a.q.id,version:a.q.version,amountCents:2000,confirm:true});assert.equal(spent.status,200);assert.equal(spent.data.creditCents,0);
 const read=await call('/api/admin/quotes/'+a.q.id,{auth:true});assert.equal(read.data.quote.confirmedTotal,370);
 assert.equal((await call('/api/admin/quotes/'+a.q.id,{method:'PATCH',auth:true,body:{version:read.data.quote.version,confirmedTotal:390}})).status,409);
 assert.equal((await reward(b.id,{action:'reversePayment',quoteId:q.id,confirm:true,reason:'Estorno confirmado'})).status,200);
 assert.equal((await call(rewardsPath(a.id),{auth:true})).data.creditCents,-2000);
 assert.equal((await call('/api/admin/quotes/'+a.q.id,{method:'PATCH',auth:true,body:{version:read.data.quote.version,status:'cancelled'}})).status,200);
 assert.equal((await call(rewardsPath(a.id),{auth:true})).data.creditCents,0);
});
test('Rewards preserva cartão legado e exige saldo de pontos para resgate',async()=>{
 const a=await rewardsCustomer('11900000886');const q=await deliverRewardOrder(a.q);
 assert.equal((await call('/api/admin/customers/'+a.id+'/loyalty',{method:'POST',auth:true,body:{action:'issue',target:2,reward:'Prêmio legado'}})).status,200);
 assert.equal((await reward(a.id,{action:'enroll',confirm:true})).status,409);
 const b=await rewardsCustomer('11900000887');await reward(b.id,{action:'enroll',confirm:true});
 assert.equal((await reward(b.id,{action:'claim',operationId:crypto.randomUUID(),confirm:true})).status,409);
 assert.equal((await call('/api/admin/customers/'+b.id+'/loyalty',{method:'POST',auth:true,body:{action:'issue',target:2,reward:'Prêmio duplicado'}})).status,409);
});

test('dez visitas geram crédito único sob concorrência; exclusão de serviço entregue não restitui crédito consumido',async()=>{
 const r=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Rewards dez visitas',phone:'11900000888',model:'Care teste',planId:'careEssential',paidConfirmed:true,startsOn:date}});assert.equal(r.status,201);
 const sub=r.data.subscription,id=sub.customerId;
 await reward(id,{action:'enroll',confirm:true});
 const stamp=new Date(Date.now()+1000).toISOString();
 // Five paid cycles, two completed visits each. Synthetic history only in local D1.
 for(let i=0;i<5;i++){
  const start='2025-'+String(i+1).padStart(2,'0')+'-01',end='2025-'+String(i+2).padStart(2,'0')+'-01',cy=crypto.randomUUID();
  await db.prepare('INSERT INTO cycles(id,subscription_id,starts_on,ends_on,price_cents,premium_quota,essential_quota,moto_quota,paid,created_at,confirmed_by) VALUES (?,?,?,?,?,?,?,?,1,?,?)').bind(cy,sub.id,start,end,22900,1,1,0,stamp,'fixture').run();
  for(const kind of ['premium','essential'])await db.prepare("INSERT INTO visits(id,cycle_id,kind,status,visit_date,completed_at,created_at,updated_at,plate,plate_checked_at,plate_checked_by) VALUES (?,?,?,'completed',?,?,?,?,?,?,?)").bind(crypto.randomUUID(),cy,kind,start,stamp,stamp,stamp,sub.plate,stamp,'fixture').run();
 }
 assert.equal((await call(rewardsPath(id),{auth:true})).data.points,10);
 const op=crypto.randomUUID(),claim={action:'claim',operationId:op,confirm:true};
 const claims=await Promise.all([reward(id,claim),reward(id,claim)]);assert.ok(claims.every(x=>x.status===200));assert.equal(claims[1].data.creditCents,3000);assert.equal(claims[1].data.points,0);
 assert.equal((await reward(id,{...claim,operationId:crypto.randomUUID()})).status,409);
 const a=await rewardsCustomer('11900000888');assert.equal(a.id,id);
 const spent=await reward(id,{action:'spend',quoteId:a.q.id,version:a.q.version,amountCents:3000,confirm:true});assert.equal(spent.status,200);assert.equal(spent.data.creditCents,0);
 const read=await call('/api/admin/quotes/'+a.q.id,{auth:true});const q=await deliverRewardOrder(read.data.quote);
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'DELETE',auth:true,body:{version:q.version,confirm:true}})).status,200);
 assert.equal((await call(rewardsPath(id),{auth:true})).data.creditCents,0);
 assert.equal((await db.prepare('SELECT amount_cents FROM rewards_spent_archive WHERE quote_id=?').bind(q.id).first()).amount_cents,3000);
});

const opsPath='/api/admin/operations/';
const opsGet=(path)=>call(opsPath+path,{auth:true});
const opsPut=(path,body)=>call(opsPath+path,{method:'PUT',auth:true,body});
const opsDefaults={enforceSchedule:false,enforceQuality:false,opens:'08:00',closes:'18:00',productiveMinutes:390,hourlyCents:4000,taxBps:800,confirm:true};
const opsConfig=async(overrides={})=>{const d=(await opsGet('day?date='+date)).data;return opsPut('settings',{...opsDefaults,...overrides,version:d.settings.version});};
const newOpsQuote=async(service,phone)=>{const r=await call('/api/quotes',{method:'POST',body:selection({service,phone})});assert.equal(r.status,201);return r.data.quote;};
const opsSave=async(q,overrides={})=>{const p='quote/'+q.id,j=(await opsGet(p)).data;return opsPut(p,{version:j.version,plannedMinutes:null,actualMinutes:null,materialsCents:null,otherCents:null,hourlyCents:null,taxBps:null,completed:[],...overrides});};
test('agenda inteligente sinaliza e impede conflitos concorrentes quando habilitada, inclusive ocupação de vários dias',async()=>{
 const future='2027-02-01';
 assert.equal((await call(opsPath+'day?date='+future)).status,401);
 assert.equal((await opsConfig({enforceSchedule:true})).status,200);
 try{
 const a=await newOpsQuote('premium','11900000910'),b=await newOpsQuote('essential','11900000911');
 assert.equal((await opsSave(a,{plannedMinutes:1500})).status,200);
 const accept=(q,d,t)=>call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:d,scheduledTime:t}});
 assert.equal((await accept(a,future,'08:00')).status,200);
 assert.equal((await accept(b,'2027-02-02','08:00')).status,409);
 assert.equal((await accept(b,'2027-02-02','09:00')).status,200);
 const d=(await opsGet('day?date=2027-02-02')).data;assert.equal(d.entries.length,2);assert.equal(d.conflicts.length,0);assert.equal(d.occupiedMinutes,120);
 const x=await newOpsQuote('essential','11900000912'),y=await newOpsQuote('essential','11900000913');
 const results=await Promise.all([accept(x,'2027-02-03','10:00'),accept(y,'2027-02-03','10:00')]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 }finally{await opsConfig();}
});
test('checklist obrigatório por serviço, custos e margem calculados, fichas privadas e versão otimista',async()=>{
 assert.equal((await opsConfig({enforceQuality:true})).status,200);
 try{
 const q=await newOpsQuote('polishLight','11900000914'),path='quote/'+q.id;
 assert.equal((await call(opsPath+path)).status,401);
 const a=await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted'}});assert.equal(a.status,200);
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:2,status:'completed'}})).status,409);
 const j=(await opsGet(path)).data;assert.ok(j.quality.some(x=>x.id==='paint'));
 const body={version:0,plannedMinutes:300,actualMinutes:300,materialsCents:4500,otherCents:0,hourlyCents:4000,taxBps:800,completed:j.quality.map(x=>x.id)};
 assert.equal((await opsPut(path,{...body,completed:['bogus']})).status,400);
 const saved=await opsPut(path,body);assert.equal(saved.status,200);assert.equal(saved.data.qualityDone,true);assert.equal(saved.data.economics.resultCents,11380);
 assert.equal((await opsPut(path,body)).status,409);
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:2,status:'completed'}})).status,200);
 assert.equal((await opsPut(path,{...body,version:1,completed:[]})).status,409);
 const report=(await opsGet('report?month='+todaySP().slice(0,7))).data;assert.ok(report.totals.costed>=1);assert.ok(report.totals.qualityComplete>=1);
 }finally{await opsConfig();}
});
test('Care tem fonte única, rateio da mensalidade separado e bloqueio da conclusão sem checklist',async()=>{
 const act=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Ops Care',phone:'11900000915',model:'Ops Care',planId:'careEssential',paidConfirmed:true,startsOn:date}});assert.equal(act.status,201);
 const s=act.data.subscription;
 assert.equal((await opsConfig({enforceQuality:true})).status,200);
 try{
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{kind:'essential',date,status:'completed'}})).status,409);
 const req=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap:act.data.portalToken,body:selection({creditKind:'premium'})});assert.equal(req.status,201);
 const q=req.data.quote;assert.equal((await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}})).status,200);
 const j=(await opsGet('quote/'+q.id)).data;assert.equal(j.source,'visit');assert.equal(j.economics.revenueCents,16165);
 assert.equal((await opsPut('visit/'+j.id,{version:0,plannedMinutes:180,actualMinutes:180,materialsCents:1500,otherCents:0,hourlyCents:4000,taxBps:800,completed:j.quality.map(x=>x.id)})).status,200);
 assert.equal((await call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:2,status:'completed'}})).status,200);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM ops_sources WHERE quote_id=?').bind(q.id).first()).n,1);
 }finally{await opsConfig();}
});

test('agenda bloqueia conflito entre Care e avulso, e permite reabrir vaga após cancelamento',async()=>{
 const act=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Ops Care agenda',phone:'11900000916',model:'Care agenda',planId:'careEssential',paidConfirmed:true,startsOn:'2027-03-01'}});assert.equal(act.status,201);
 const s=act.data.subscription,cy=s.history[0].id;
 assert.equal((await opsConfig({enforceSchedule:true})).status,200);
 try{
 const q=await newOpsQuote('essential','11900000917'),path='/api/admin/quotes/'+q.id;
 assert.equal((await call(path,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:'2027-03-01',scheduledTime:'08:00'}})).status,200);
 const visit={kind:'essential',date:'2027-03-01',time:'08:30',status:'scheduled',cycleId:cy};
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{...visit}})).status,409);
 assert.equal((await call(path,{method:'PATCH',auth:true,body:{version:2,status:'cancelled'}})).status,200);
 assert.equal((await call('/api/admin/subscriptions/'+s.id+'/visits',{method:'POST',auth:true,body:{...visit}})).status,201);
 }finally{await opsConfig();}
});

test('Care 2.0: cancelamento solicitado bloqueia renovação e preserva visita paga e histórico',async()=>{
 const created=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Care encerramento',phone:'11900000991',model:'Compacto encerramento',planId:'careEssential',careVersion:'care-2026-12-10',porte:'P',contractConfirmed:true,paidConfirmed:true,startsOn:date}});assert.equal(created.status,201);
 const s=created.data.subscription,path='/api/admin/subscriptions/'+s.id;
 const stop=await call(path,{auth:true,method:'PATCH',body:{version:s.version,status:'cancelled'}});assert.equal(stop.status,200);assert.equal(stop.data.subscription.status,'active');assert.equal(stop.data.subscription.nonrenewalStatus,'cancelled');
 assert.equal((await call(path+'/renew',{method:'POST',auth:true,body:{version:stop.data.subscription.version,paidConfirmed:true,operationId:crypto.randomUUID()}})).status,400);
 const visit=await call('/api/subscriptions/'+s.id+'/requests',{method:'POST',cap:created.data.portalToken,body:selection({creditKind:'essential'})});assert.equal(visit.status,201);
 const id=visit.data.quote.id;assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:date}})).status,200);
 assert.equal((await call('/api/admin/quotes/'+id,{method:'PATCH',auth:true,body:{version:2,status:'completed'}})).status,200);
 const view=(await call(path,{auth:true})).data.subscription;assert.equal(view.cycle.credits.essential.available,1);
 assert.equal((await call(path,{method:'DELETE',auth:true,body:{version:view.version,confirm:true}})).status,400);
 const resumed=await call(path,{auth:true,method:'PATCH',body:{version:view.version,status:'active'}});assert.equal(resumed.status,200);assert.equal(resumed.data.subscription.nonrenewalStatus,null);assert.equal(resumed.data.subscription.cycle.credits.essential.available,1);
});

test('contingência mantém contratos Care 2.0, Rewards, pagamentos e links históricos ao reabrir o mesmo código',async()=>{
 const created=await call('/api/admin/subscriptions',{method:'POST',auth:true,body:{name:'Contingência sintética',phone:'11900000992',model:'Compacto sintético',planId:'careEssential',careVersion:'care-2026-12-10',porte:'P',contractConfirmed:true,paidConfirmed:true,startsOn:date}});assert.equal(created.status,201);
 const s=created.data.subscription;assert.equal((await reward(s.customerId,{action:'enroll',confirm:true})).status,200);
 const tables=['subscriptions','cycles','rewards_accounts','rewards_payments','rewards_claims','rewards_referrals','rewards_spends','payment_receipts','passport_access'];
 const snap=async()=>Promise.all(tables.map(name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all().then(x=>x.results)));
 const before=await snap();
 try{
  await mf.setOptions({...fixtureOptions,bindings:{ADMIN_KEY:key,FF_RELEASE_MODE:'maintenance'}});db=await mf.getD1Database('DB');
  const blocked=await mf.dispatchFetch('http://localhost/api/admin/subscriptions/'+s.id+'/renew',{method:'POST',headers:{Origin:'http://localhost',Cookie:cookie,'X-FF-CSRF':csrf,'Content-Type':'application/json'},body:'{}'});assert.equal(blocked.status,503);
  assert.deepEqual(await snap(),before);
  await mf.setOptions({...fixtureOptions,bindings:{ADMIN_KEY:key,FF_RELEASE_MODE:'hold'}});db=await mf.getD1Database('DB');
  const p=await call('/api/subscriptions/'+s.id,{cap:created.data.portalToken});assert.equal(p.status,200);
  const view=await call('/api/admin/subscriptions/'+s.id,{auth:true});assert.equal(view.status,200);assert.equal(view.data.subscription.cycle.price,created.data.subscription.cycle.price);
  const rewards=await call('/api/admin/customers/'+s.customerId+'/rewards',{auth:true});assert.equal(rewards.status,200);assert.equal(rewards.data.enrolled,true);
  assert.deepEqual(await snap(),before);
 }finally{await mf.setOptions(fixtureOptions);db=await mf.getD1Database('DB');}
});

test('jornada aprovada protege almoço, fim do expediente e capacidade de 450 minutos',async()=>{
 const day='2027-03-02',accept=(q,t)=>call('/api/admin/quotes/'+q.id,{method:'PATCH',auth:true,body:{version:1,status:'accepted',scheduledDate:day,scheduledTime:t}});
 assert.equal((await opsConfig({opens:'09:30',closes:'19:00',productiveMinutes:450,enforceSchedule:true})).status,200);
 try{
  const p=await newOpsQuote('premium','11900000871');
  assert.equal((await opsGet('quote/'+p.id)).data.estimatedMinutes,105);
  assert.equal((await accept(p,'12:00')).status,409);
  assert.equal((await accept(p,'18:00')).status,409);
  assert.equal((await accept(p,'09:00')).status,409);
  const a=await newOpsQuote('essential','11900000872'),b=await newOpsQuote('essential','11900000873'),c=await newOpsQuote('essential','11900000874');
  assert.equal((await opsSave(a,{plannedMinutes:180})).status,200);
  assert.equal((await opsSave(b,{plannedMinutes:240})).status,200);
  assert.equal((await accept(a,'09:30')).status,200);
  assert.equal((await accept(b,'13:30')).status,200);
  assert.equal((await accept(c,'17:30')).status,409);
  const d=(await opsGet('day?date='+day)).data;assert.equal(d.occupiedMinutes,420);assert.equal(d.availableMinutes,30);
 }finally{await opsConfig();}
});
