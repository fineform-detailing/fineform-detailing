import {all,first,stmt,uuid,now,getQuote,checkVersion} from './store.mjs';
import {fail,text,idValid,validDate,requirePlate} from './domain.mjs';
const actor=env=>env.ADMIN_SESSION?.id||fail(401,'Acesso administrativo necessário.');
const safeId=id=>{if(!idValid(id))fail(400,'Identificador inválido.');return id;};
const amount=q=>q.confirmed_total_cents??q.total_cents;
const auditStmt=(env,id,action,detail)=>stmt(env,'INSERT INTO audit_events(id,entity,entity_id,action,detail,created_at,actor_id) VALUES (?,\'rewards\',?,?,?,?,?)',uuid(),id,action,detail,now(),actor(env));
export async function rewardsView(env,id,{admin=false}={}){
 const a=await first(env,'SELECT code,enrolled_at FROM rewards_accounts WHERE customer_id=?',id);
 if(!a)return {enrolled:false};
 const b=await first(env,'SELECT points,credit_cents FROM rewards_balances WHERE customer_id=?',id);
 const result={enrolled:true,code:a.code,points:b.points,creditCents:b.credit_cents,target:10,rewardCents:3000};
 if(admin){result.payments=await all(env,"SELECT q.id,q.reference,q.status,COALESCE(q.confirmed_total_cents,q.total_cents) amount_cents,p.confirmed_at,p.reversed_at FROM quotes q LEFT JOIN rewards_payments p ON p.quote_id=q.id WHERE q.customer_id=? AND q.kind IN ('single','guidance') AND q.status IN ('accepted','completed') ORDER BY q.updated_at DESC LIMIT 100",id);result.claims=await all(env,'SELECT id,created_at FROM rewards_claims WHERE customer_id=? ORDER BY created_at DESC LIMIT 100',id);result.referrals=await all(env,'SELECT r.id,r.quote_id,CASE WHEN v.id IS NOT NULL THEN 1 ELSE 0 END AS qualified,CASE WHEN r.referrer_id=? THEN \'sent\' ELSE \'received\' END AS direction FROM rewards_referrals r LEFT JOIN rewards_valid_referrals v ON v.id=r.id WHERE r.referrer_id=? OR r.referred_id=? ORDER BY r.created_at DESC LIMIT 100',id,id,id);result.spends=await all(env,'SELECT x.quote_id,x.gross_cents,x.amount_cents,q.status FROM rewards_spends x JOIN quotes q ON q.id=x.quote_id WHERE x.customer_id=? ORDER BY x.created_at DESC LIMIT 100',id);}
 return result;
}
export async function changeRewards(env,id,body){
 const who=actor(env),stamp=now(),action=body.action;
 if(!await first(env,'SELECT id FROM customers WHERE id=?',id))fail(404,'Cliente não encontrado.');
 if(action==='enroll'){
  if(body.confirm!==true)fail(400,'Confirme a adesão ao Rewards e os termos.');
  const code=uuid().replaceAll('-','').slice(0,16).toUpperCase();
  const result=await stmt(env,"INSERT INTO rewards_accounts(customer_id,code,enrolled_at,actor_id) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM loyalty_cards WHERE customer_id=? AND status='active') ON CONFLICT(customer_id) DO NOTHING",id,code,stamp,who,id).run();
  if(!result.meta.changes&&!await first(env,'SELECT customer_id FROM rewards_accounts WHERE customer_id=?',id))fail(409,'Conclua o cartão legado antes de aderir ao Rewards.');
  if(result.meta.changes)await auditStmt(env,id,'enrolled','Adesão confirmada pelo operador.').run();
  return rewardsView(env,id,{admin:true});
 }
 if(!await first(env,'SELECT customer_id FROM rewards_accounts WHERE customer_id=?',id))fail(409,'Adesão ao Rewards necessária.');
 if(action==='claim'){
  const op=safeId(body.operationId);
  if(body.confirm!==true)fail(400,'Confirme a conversão de 10 pontos em crédito.');
  const r=await stmt(env,'INSERT INTO rewards_claims(id,customer_id,created_at,actor_id) SELECT ?,customer_id,?,? FROM rewards_balances WHERE customer_id=? AND points>=10 AND credit_cents>=0 ON CONFLICT(id) DO NOTHING',op,stamp,who,id).run();
  if(!r.meta.changes&&!await first(env,'SELECT id FROM rewards_claims WHERE id=? AND customer_id=?',op,id))fail(409,'Saldo de pontos insuficiente.');
 }else if(action==='confirmPayment'){
  const q=await getQuote(env,safeId(body.quoteId));checkVersion(body,q);
  if(q.customer_id!==id||!['single','guidance'].includes(q.kind)||q.status!=='completed'||!q.plate_verified_at||!(amount(q)>0)||body.confirm!==true)fail(400,'Confirme um atendimento avulso entregue, pago e com placa conferida.');
  const r=await stmt(env,"INSERT INTO rewards_payments(quote_id,customer_id,amount_cents,confirmed_at,actor_id) SELECT id,customer_id,COALESCE(confirmed_total_cents,total_cents),?,? FROM quotes WHERE id=? AND version=? AND customer_id=? AND status='completed' AND COALESCE(confirmed_total_cents,total_cents)>0 AND EXISTS(SELECT 1 FROM quote_events e JOIN rewards_accounts a ON a.customer_id=? WHERE e.quote_id=quotes.id AND e.status='completed' AND e.created_at>=a.enrolled_at) ON CONFLICT(quote_id) DO NOTHING",stamp,who,q.id,q.version,id,id).run();
  if(!r.meta.changes&&!await first(env,'SELECT quote_id FROM rewards_payments WHERE quote_id=? AND customer_id=? AND reversed_at IS NULL',q.id,id))fail(409,'Pagamento já revertido, pedido anterior à adesão ou registro alterado.');
 }else if(action==='reversePayment'){
  const reason=text(body.reason,300);if(body.confirm!==true||reason.length<5)fail(400,'Informe o motivo do estorno.');
  const r=await stmt(env,'UPDATE rewards_payments SET reversed_at=?,reversal_reason=? WHERE quote_id=? AND customer_id=? AND reversed_at IS NULL',stamp,reason,safeId(body.quoteId),id).run();if(!r.meta.changes)fail(409,'Pagamento não localizado ou já revertido.');
 }else if(action==='refer'){
  const q=await getQuote(env,safeId(body.quoteId));checkVersion(body,q);
  const code=text(body.code,16).toUpperCase();if(!/^[A-F0-9]{16}$/.test(code)||body.confirm!==true)fail(400,'Confirme o código e a primeira contratação.');
  if(q.customer_id!==id||!['single','guidance'].includes(q.kind)||q.status!=='accepted'||!q.plate_verified_at||!(amount(q)>=24900))fail(400,'Indicação exige o primeiro atendimento avulso aceito a partir de R$ 249.');
  const ref=await first(env,'SELECT customer_id FROM rewards_accounts WHERE code=?',code);
  if(!ref||ref.customer_id===id)fail(400,'Código inválido ou autoindicação.');
  const r=await stmt(env,"INSERT INTO rewards_referrals(id,referrer_id,referred_id,quote_id,created_at,actor_id) SELECT ?,?,?,q.id,?,? FROM quotes q WHERE q.id=? AND q.version=? AND q.customer_id=? AND q.status='accepted' AND COALESCE(q.confirmed_total_cents,q.total_cents)>=24900 AND NOT EXISTS(SELECT 1 FROM quotes x WHERE x.customer_id=? AND x.id<>q.id AND x.status IN ('accepted','in_progress','ready','completed')) AND NOT EXISTS(SELECT 1 FROM subscriptions WHERE customer_id=? OR (plate=q.plate AND q.plate IS NOT NULL)) AND NOT EXISTS(SELECT 1 FROM quotes prev WHERE prev.id<>q.id AND prev.plate=q.plate AND q.plate IS NOT NULL AND prev.status IN ('accepted','in_progress','ready','completed')) AND NOT EXISTS(SELECT 1 FROM rewards_spends WHERE quote_id=q.id) ON CONFLICT DO NOTHING",uuid(),ref.customer_id,id,stamp,who,q.id,q.version,id,id,id).run();
  if(!r.meta.changes)fail(409,'Cliente já atendido, indicação duplicada ou pedido incompatível.');
 }else if(action==='spend'){
  const q=await getQuote(env,safeId(body.quoteId));checkVersion(body,q);
  const cents=body.amountCents,gross=amount(q);if(body.confirm!==true||!Number.isSafeInteger(cents)||cents<1||cents>3000||q.customer_id!==id||q.status!=='accepted'||!['single','guidance'].includes(q.kind)||!(gross>=24900))fail(400,'Crédito de até R$ 30 em atendimento aceito a partir de R$ 249; confirme que não há outra campanha.');
  const op=uuid();
  const results=await env.DB.batch([
   stmt(env,"INSERT INTO rewards_spends(quote_id,customer_id,gross_cents,amount_cents,created_at,actor_id) SELECT q.id,q.customer_id,?,?,?,? FROM quotes q JOIN rewards_balances b ON b.customer_id=q.customer_id WHERE q.id=? AND q.version=? AND q.customer_id=? AND q.status='accepted' AND COALESCE(q.confirmed_total_cents,q.total_cents)=? AND b.credit_cents>=? AND b.points>=0 AND NOT EXISTS(SELECT 1 FROM rewards_referrals WHERE quote_id=q.id) ON CONFLICT DO NOTHING",gross,cents,stamp,who,q.id,q.version,id,gross,cents),
   stmt(env,"UPDATE quotes SET confirmed_total_cents=?,version=version+1,last_op=?,updated_at=? WHERE id=? AND version=? AND EXISTS(SELECT 1 FROM rewards_spends WHERE quote_id=? AND amount_cents=? AND created_at=?)",gross-cents,op,stamp,q.id,q.version,q.id,cents,stamp)
  ]);if(results[0].meta.changes!==1||results[1].meta.changes!==1)fail(409,'Saldo insuficiente, benefício já aplicado ou pedido alterado.');
 }else fail(400,'Ação inválida.');
 await auditStmt(env,id,action,action==='reversePayment'?text(body.reason,300):'Operação Rewards confirmada.').run();
 return rewardsView(env,id,{admin:true});
}
const serviceRows= `SELECT 'quote' AS source,q.id,q.customer_id,q.plate,q.model,q.reference,COALESCE(q.scheduled_date,substr(q.updated_at,1,10)) AS service_date,q.budget_json AS budget,NULL AS visit_kind FROM quotes q WHERE q.status='completed' AND q.kind IN ('single','guidance') AND q.plate_verified_at IS NOT NULL UNION ALL SELECT 'visit',v.id,s.customer_id,v.plate,s.model,q.reference,v.visit_date,q.budget_json,v.kind FROM visits v JOIN cycles c ON c.id=v.cycle_id JOIN subscriptions s ON s.id=c.subscription_id LEFT JOIN quotes q ON q.id=v.quote_id WHERE v.status='completed' AND c.paid=1 AND v.plate_checked_at IS NOT NULL`;
export async function passportView(env,customerId,plate,{admin=false}={}){
 if(!customerId||!plate)return {available:false,entries:[]};
 const access=await first(env,'SELECT granted_at FROM passport_access WHERE customer_id=? AND plate=?',customerId,plate);
 if(!admin&&!access)return {available:false,entries:[]};
 const rows=await all(env,`SELECT z.*,n.products,n.batch,n.guidance,n.warranty,n.next_check FROM (${serviceRows}) z LEFT JOIN passport_notes n ON n.customer_id=z.customer_id AND n.plate=z.plate AND ((z.source='quote' AND n.quote_id=z.id) OR (z.source='visit' AND n.visit_id=z.id)) WHERE z.customer_id=? AND z.plate=? ORDER BY z.service_date DESC,z.id LIMIT 100`,customerId,plate);
 return {available:true,plate,shared:Boolean(access),entries:rows.map(r=>{let labels=[];try{labels=JSON.parse(r.budget||'{}').items?.map(x=>x.label).filter(x=>typeof x==='string')||[];}catch{}if(!labels.length)labels=[{premium:'Lavagem Premium Care',essential:'Lavagem Essencial Care',moto:'Moto Premium Care'}[r.visit_kind]||'Cuidado Fine Form'];return {source:r.source,id:r.id,model:r.model,date:r.service_date,reference:r.reference,services:labels,products:r.products||'',batch:r.batch||'',guidance:r.guidance||'',warranty:r.warranty||'',nextCheck:r.next_check||null};})};
}
export async function savePassport(env,id,body){
 const who=actor(env),source=body.source,sourceId=safeId(body.sourceId);if(!['quote','visit'].includes(source))fail(400,'Atendimento inválido.');
 const row=await first(env,`SELECT * FROM (${serviceRows}) WHERE source=? AND id=? AND customer_id=?`,source,sourceId,id);
 if(!row?.plate)fail(404,'Atendimento concluído e conferido não encontrado.');
 const next=text(body.nextCheck,10)||null;if(next&&!validDate(next))fail(400,'Data de revisão inválida.');
 const column=source==='quote'?'quote_id':'visit_id';
 await stmt(env,`INSERT INTO passport_notes(id,customer_id,${column},plate,products,batch,guidance,warranty,next_check,updated_at,actor_id) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(${column}) DO UPDATE SET products=excluded.products,batch=excluded.batch,guidance=excluded.guidance,warranty=excluded.warranty,next_check=excluded.next_check,updated_at=excluded.updated_at,actor_id=excluded.actor_id`,uuid(),id,sourceId,row.plate,text(body.products,600),text(body.batch,120),text(body.guidance,600),text(body.warranty,300),next,now(),who).run();
 await auditStmt(env,id,'passport_updated',source+':'+sourceId).run();return passportView(env,id,row.plate,{admin:true});
}

export async function changePassportAccess(env,id,body){
 const who=actor(env),plate=requirePlate(body.plate);if(body.confirm!==true||typeof body.grant!=='boolean')fail(400,'Confirme a autorização ou revogação do compartilhamento.');
 const owned=await first(env,`SELECT id FROM (${serviceRows}) WHERE customer_id=? AND plate=? UNION ALL SELECT id FROM subscriptions WHERE customer_id=? AND plate=? AND plate_verified_at IS NOT NULL LIMIT 1`,id,plate,id,plate);if(!owned)fail(404,'Veículo conferido não encontrado.');
 if(body.grant)await stmt(env,'INSERT INTO passport_access(customer_id,plate,granted_at,actor_id) VALUES (?,?,?,?) ON CONFLICT(customer_id,plate) DO NOTHING',id,plate,now(),who).run();else await stmt(env,'DELETE FROM passport_access WHERE customer_id=? AND plate=?',id,plate).run();
 await auditStmt(env,id,body.grant?'passport_access_granted':'passport_access_revoked','Compartilhamento do histórico e Rewards pelo link privado.').run();return passportView(env,id,plate,{admin:true});
}
