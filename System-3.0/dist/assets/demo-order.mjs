import {quoteFor} from './catalog.mjs';
const key='ff-demo-order-v1';
export function demoRequest(path,{method,body,token}){
 if(path==='/api/quotes'&&method==='POST'){
  const selection={vehicle:body.vehicle==='moto'?'moto':'car',mode:body.mode,service:body.service,plan:body.plan,porte:body.porte,vehicleCategory:body.vehicleCategory,catalogVersion:body.catalogVersion,careVersion:body.careVersion,proposalIds:Array.isArray(body.proposalIds)?body.proposalIds.slice(0,20):[],extras:[],treatments:[],goals:[],date:body.date||'',time:body.time||'',flexibleDate:body.flexibleDate!==false,model:'Veículo de teste',name:'Cliente Demonstração',phone:'11900000000',notes:''};
  const budget=quoteFor(selection);if(!budget.items.length)throw Error('Escolha um cuidado disponível.');
  const id='demo-'+crypto.randomUUID(),reference='DEMO-'+id.slice(5,13).toUpperCase(),createdAt=new Date().toISOString(),quote={id,reference,createdAt,selection,budget,model:selection.model,vehicle:selection.vehicle,name:selection.name,status:'pending',kind:selection.mode==='plan'?'plan':'guidance',preferredDate:selection.date,preferredTime:selection.time,confirmedTotal:null,scheduledDate:null,scheduledTime:null,plateVerified:false};
  const order={quote,events:[{status:'pending',message:'Pedido fictício criado neste navegador. Nada foi enviado à Fine Form.',created_at:createdAt}],token:body.submissionToken};
  sessionStorage.setItem(key,JSON.stringify(order));return {quote};
 }
 if(method==='GET'){let saved;try{saved=JSON.parse(sessionStorage.getItem(key)||'null')}catch{}if(saved&&path==='/api/quotes/'+saved.quote.id&&token===saved.token)return {quote:saved.quote,events:saved.events};}
 const error=Error('Pedido fictício não encontrado neste navegador.');error.status=404;throw error;
}