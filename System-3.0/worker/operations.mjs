import {all,first,stmt,uuid,now,audit,checkVersion} from './store.mjs';
import {fail,text,validDate,todaySP} from './domain.mjs';
const settings=env=>first(env,'SELECT * FROM ops_settings WHERE id=1');
const integer=(v,min,max,label,{nullable=false}={})=>{if(nullable&&(v===null||v===undefined))return null;if(!Number.isSafeInteger(v)||v<min||v>max)fail(400,label+' inválido.');return v;};
const timeOk=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const minOf=v=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
export async function saveOpsSettings(env,body){
 const cfg=await settings(env);checkVersion(body,cfg);
 if(body.confirm!==true||typeof body.enforceSchedule!=='boolean'||typeof body.enforceQuality!=='boolean'||!timeOk(body.opens)||!timeOk(body.closes)||body.opens>=body.closes)fail(400,'Confirme as regras e horários do estúdio.');
 const productive=integer(body.productiveMinutes,60,minOf(body.closes)-minOf(body.opens),'Capacidade produtiva diária'),hourly=integer(body.hourlyCents,1,1000000,'Custo por hora',{nullable:true}),tax=integer(body.taxBps,0,5000,'Taxa variável',{nullable:true});
 const r=await stmt(env,'UPDATE ops_settings SET version=version+1,enforce_schedule=?,enforce_quality=?,opens=?,closes=?,productive_minutes=?,hourly_cents=?,tax_bps=? WHERE id=1 AND version=?',body.enforceSchedule?1:0,body.enforceQuality?1:0,body.opens,body.closes,productive,hourly,tax,cfg.version).run();
 if(!r.meta.changes)fail(409,'Configuração alterada. Atualize a página.');
 await audit(env,'operations','settings','updated','Capacidade, custo/hora e controles de agenda/qualidade.');return settings(env);
}
function serviceIds(row){
 let ids=[];try{ids=JSON.parse(row.budget||'{}').items?.filter(x=>x.kind!=='monthly'&&x.kind!=='credit').map(x=>x.id)||[];}catch{}
 if(row.visit_kind)ids.unshift(row.visit_kind==='moto'?'motoPremium':row.visit_kind);
 return [...new Set(ids)];
}
export function checklistFor(row){
 const ids=serviceIds(row),has=(...keys)=>keys.some(k=>ids.includes(k)),checks=[['inspection','Inspeção e escopo contratado conferidos'],['surfaces','Superfícies trabalhadas sem resíduos'],['safety','Controles, pedais, freios e superfícies de contato seguros'],['delivery','Resultado e orientações de entrega conferidos']];
 if(has('essential','premium','motoPremium','polishLight','polishMedium','polishPremium','coating','ceramicMaintenance','ceramicReview'))checks.push(['wash','Lavagem, rodas e secagem conferidas']);
 if(has('essential','premium','fullClean','fabric','carpetCare','leatherHydration'))checks.push(['interior','Interior, bancos, carpetes e vidros conferidos']);
 if(has('premium'))checks.push(['details','Frestas, emblemas e vãos conferidos'],['protection','Proteções compatíveis, acabamento e brinde conforme versão contratada']);
 if(has('fabric','carpetCare','fullClean','fabricProtection'))checks.push(['dry','Extração, secagem e cura conforme escopo']);
 if(has('polishLight','polishMedium','polishPremium','motoPolish','coating'))checks.push(['paint','Teste, correção elegível e inspeção da pintura']);
 if(has('coating','plasticCoating','ceramicMaintenance','ceramicReview'))checks.push(['ceramic','Compatibilidade, nivelamento/inspeção e orientação de cura']);
 if(has('glassCare'))checks.push(['glass','Vidros, transparência e proteção conferidos']);
 if(has('motoPremium','motoPolish'))checks.push(['moto','Sem acabamento escorregadio em pneus, banco ou comandos']);
 if(has('wheelIron','paintIron','exteriorPlastic'))checks.push(['treatment','Tratamento específico e acabamento conferidos']);
 return checks.map(([id,label])=>({id,label}));
}
async function sourceRow(env,source,id){
 if(!['quote','visit'].includes(source))fail(400,'Origem inválida.');
 let row=await first(env,'SELECT * FROM ops_estimates WHERE source=? AND id=?',source,id);
 if(!row&&source==='quote')row=await first(env,"SELECT * FROM ops_estimates WHERE source='visit' AND quote_id=?",id);
 if(!row)fail(404,'Atendimento não encontrado. Para Care, aceite a solicitação antes de registrar qualidade.');return row;
}
function economics(r){
 const ready=[r.actual_minutes,r.materials_cents,r.other_cents,r.hourly_cents,r.tax_bps,r.revenue_cents].every(x=>Number.isSafeInteger(x));
 if(!ready)return {known:false,revenueCents:r.revenue_cents??null};
 const labor=Math.round(r.actual_minutes*r.hourly_cents/60),tax=Math.round(r.revenue_cents*r.tax_bps/10000),cost=labor+r.materials_cents+r.other_cents+tax,result=r.revenue_cents-cost;
 return {known:true,revenueCents:r.revenue_cents,laborCents:labor,taxCents:tax,costCents:cost,resultCents:result,margin:r.revenue_cents?result/r.revenue_cents:null};
}
function jobView(row,cfg){
 const template=checklistFor(row),saved=row.checklist_json?JSON.parse(row.checklist_json):{},quality=template.map(x=>({...x,done:saved[x.id]===true}));
 return {source:row.source,id:row.id,status:row.status,model:row.model,vehicle:row.vehicle,day:row.day,time:row.time,services:serviceIds(row),version:row.job_version||0,plannedMinutes:row.planned_minutes,estimatedMinutes:row.duration_minutes,needsDuration:!!row.needs_duration,actualMinutes:row.actual_minutes,materialsCents:row.materials_cents,otherCents:row.other_cents,hourlyCents:row.hourly_cents??cfg.hourly_cents,taxBps:row.tax_bps??cfg.tax_bps,quality,qualityDone:quality.every(x=>x.done),note:row.note||'',economics:economics(row)};
}
export async function getOpsJob(env,source,id){return jobView(await sourceRow(env,source,id),await settings(env));}
export async function saveOpsJob(env,source,id,body){
 const row=await sourceRow(env,source,id),cfg=await settings(env);
 if(!Number.isInteger(body.version)||body.version!==(row.job_version||0))fail(409,'Ficha alterada. Atualize antes de salvar.');
 if(['cancelled','declined'].includes(row.status))fail(409,'Atendimento encerrado sem execução.');
 const planned=integer(body.plannedMinutes,15,10080,'Tempo de ocupação',{nullable:true}),actual=integer(body.actualMinutes,1,10080,'Tempo técnico real',{nullable:true}),materials=integer(body.materialsCents,0,10000000,'Consumíveis',{nullable:true}),other=integer(body.otherCents,0,10000000,'Outros custos',{nullable:true});
 // Explicit capture of a cost basis; do not infer a real rate from planning assumptions.
 const hourly=integer(body.hourlyCents,1,1000000,'Custo hora',{nullable:true}),tax=integer(body.taxBps,0,5000,'Taxa variável',{nullable:true});
 const template=checklistFor(row);
 if(!Array.isArray(body.completed)||body.completed.some(k=>!template.some(x=>x.id===k)))fail(400,'Checklist incompatível com o atendimento.');
 const completed=new Set(body.completed),checks=Object.fromEntries(template.map(x=>[x.id,completed.has(x.id)])),done=template.every(x=>completed.has(x.id));
 if(row.status==='completed'&&cfg.enforce_quality&&!done&&row.quality_done)fail(409,'Não é possível desfazer checklist obrigatório após entrega.');
 const key=row.source==='quote'?'quote_id':'visit_id',jobId=row.job_id||uuid(),args=[planned,actual,materials,other,hourly,tax,JSON.stringify(checks),done?1:0,text(body.note,600),now(),env.ADMIN_SESSION.id];
 const result=row.job_id?await stmt(env,'UPDATE ops_jobs SET planned_minutes=?,actual_minutes=?,materials_cents=?,other_cents=?,hourly_cents=?,tax_bps=?,checklist_json=?,quality_done=?,note=?,updated_at=?,actor_id=?,version=version+1 WHERE id=? AND version=?',...args,jobId,row.job_version).run():await stmt(env,'INSERT INTO ops_jobs(id,'+key+',planned_minutes,actual_minutes,materials_cents,other_cents,hourly_cents,tax_bps,checklist_json,quality_done,note,updated_at,actor_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT('+key+') DO NOTHING',jobId,row.id,...args).run();
 if(!result.meta.changes)fail(409,'Ficha alterada. Atualize antes de salvar.');
 await audit(env,'operations',jobId,'job_saved',JSON.stringify({source:row.source,id:row.id,qualityDone:done}));return getOpsJob(env,row.source,row.id);
}
export async function opsDay(env,day){
 if(!validDate(day))fail(400,'Data inválida.');
 const cfg=await settings(env),rows=await all(env,'SELECT * FROM ops_calendar WHERE starts_at<datetime(?||\' 23:59:59\',\'+1 second\') AND ends_at>datetime(?||\' 00:00\') ORDER BY starts_at',day,day);
 const unresolved=await all(env,"SELECT source,id,model,status FROM ops_estimates WHERE day=? AND status IN ('accepted','scheduled','in_progress','ready','completed') AND (time IS NULL OR needs_duration=1)",day);
 const start=Date.parse(day+'T'+cfg.opens+':00Z'),end=Date.parse(day+'T'+cfg.closes+':00Z'),intervals=rows.map(r=>[Math.max(start,Date.parse(r.starts_at.replace(' ','T')+'Z')),Math.min(end,Date.parse(r.ends_at.replace(' ','T')+'Z'))]).filter(([a,b])=>b>a);
 let reserved=0,union=0,last=-Infinity;for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){reserved+=(b-a)/60000;union+=Math.max(0,b-Math.max(a,last))/60000;last=Math.max(last,b);}
 const conflicts=rows.flatMap((r,i)=>rows.slice(i+1).filter(x=>x.starts_at<r.ends_at&&x.ends_at>r.starts_at).map(x=>({a:r.id,b:x.id})));
 return {day,settings:cfg,bookedMinutes:reserved,occupiedMinutes:union,availableMinutes:Math.max(0,cfg.productive_minutes-union),occupancy:union/cfg.productive_minutes,conflicts,unresolved,entries:rows.map(r=>({source:r.source,id:r.id,model:r.model,time:r.time,start:r.starts_at,end:r.ends_at,durationMinutes:r.duration_minutes,qualityDone:!!r.quality_done,needsDuration:!!r.needs_duration}))};
}
export async function opsReport(env,month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail(400,'Mês inválido.');
 const rows=await all(env,"SELECT * FROM ops_estimates WHERE status='completed' AND substr(performed_day,1,7)=? ORDER BY performed_day,id LIMIT 5001",month);
 if(rows.length>5000)fail(413,'Período excede o limite do relatório.');
 const grouped=Object.create(null),totals={completed:rows.length,revenueKnown:0,qualityComplete:0,costed:0,actualMinutes:0,analyzedMinutes:0,recordedRevenueCents:0,analyzedRevenueCents:0,costCents:0,resultCents:0};
 for(const r of rows){const ec=economics(r),label=serviceIds(r).sort().join(' + ')||'orientacao',g=grouped[label]||={service:label,completed:0,costed:0,actualMinutes:0,revenueCents:0,costCents:0,resultCents:0};g.completed++;totals.qualityComplete+=r.quality_done?1:0;if(Number.isSafeInteger(r.revenue_cents)){totals.revenueKnown++;totals.recordedRevenueCents+=r.revenue_cents;}if(r.actual_minutes){totals.actualMinutes+=r.actual_minutes;g.actualMinutes+=r.actual_minutes;}if(ec.known){totals.costed++;totals.analyzedMinutes+=r.actual_minutes;g.costed++;totals.analyzedRevenueCents+=ec.revenueCents;totals.costCents+=ec.costCents;totals.resultCents+=ec.resultCents;g.revenueCents+=ec.revenueCents;g.costCents+=ec.costCents;g.resultCents+=ec.resultCents;}}
 const paid=await first(env,"SELECT COALESCE(SUM(amount_cents),0) cents,COUNT(*) n FROM payment_receipts WHERE strftime('%Y-%m',received_at,'-3 hours')=?",month);
 const recurring=await first(env,"SELECT COUNT(*) n FROM subscriptions s WHERE status='active' AND EXISTS(SELECT 1 FROM cycles c WHERE c.subscription_id=s.id AND c.paid=1 AND c.starts_on<=? AND c.ends_on>?)",todaySP(),todaySP());
 const funnel=await first(env,"SELECT COUNT(*) requested,COALESCE(SUM(CASE WHEN status IN ('accepted','in_progress','ready','completed') THEN 1 ELSE 0 END),0) accepted FROM quotes WHERE kind IN ('single','guidance') AND strftime('%Y-%m',created_at,'-3 hours')=?",month);
 const repeat=await first(env,"SELECT COUNT(*) customers,COALESCE(SUM(CASE WHEN EXISTS(SELECT 1 FROM ops_estimates previous WHERE previous.customer_id=m.customer_id AND previous.status='completed' AND substr(previous.performed_day,1,7)<?) THEN 1 ELSE 0 END),0) returning_count FROM (SELECT DISTINCT customer_id FROM ops_estimates WHERE status='completed' AND customer_id IS NOT NULL AND substr(performed_day,1,7)=?) m",month,month);
 return {month,totals,funnel,repeat:{customers:repeat.customers,returning:repeat.returning_count},ticketCents:totals.revenueKnown?Math.round(totals.recordedRevenueCents/totals.revenueKnown):null,revenuePerHourCents:totals.analyzedMinutes?Math.round(totals.analyzedRevenueCents*60/totals.analyzedMinutes):null,groups:Object.values(grouped),careReceiptsCents:paid.cents,careReceiptsCount:paid.n,activeCareToday:recurring.n,margin:totals.analyzedRevenueCents?totals.resultCents/totals.analyzedRevenueCents:null};
}
