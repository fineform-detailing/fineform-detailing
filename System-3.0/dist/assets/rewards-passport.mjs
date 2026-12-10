import {api,escape as e,copyText} from './system.mjs';
import {money} from './catalog.mjs';
export function passportHTML(p){return '<section class="system-card"><h2>Fine Form Passport</h2><p class="system-muted">Histórico do veículo conferido · '+e(p.plate||'')+'</p>'+(p.entries.length?p.entries.map(x=>'<article class="system-row"><div><strong>'+e(x.date.split('-').reverse().join('/'))+' · '+e(x.services.join(' · '))+'</strong>'+[['Produtos',x.products],['Lote',x.batch],['Cuidados',x.guidance],['Garantia',x.warranty],['Próxima avaliação',x.nextCheck]].filter(([,v])=>v).map(([k,v])=>'<small>'+e(k)+': '+e(v)+'</small>').join('')+'</div></article>').join(''):'<p>Nenhum atendimento concluído disponível.</p>')+'</section>';}
export function rewardsHTML(r){return r.enrolled?'<section class="system-card"><h2>Fine Form Rewards</h2><p><strong>'+e(r.points)+' pontos</strong> · Crédito '+money(r.creditCents/100)+'</p><p class="system-muted">10 pontos = R$ 30. Saldo sujeito à confirmação e regras do programa.</p><p>Código de indicação: <strong>'+e(r.code)+'</strong></p></section>':'';}
export async function mountPassport(host,scope,id,token){
 try{const d=await api('/api/'+scope+'/'+encodeURIComponent(id)+'/passport',{token});host.innerHTML=passportHTML(d.passport)+rewardsHTML(d.rewards);}catch(err){if(err.status!==404)host.textContent='Não foi possível consultar o Passport.';}
}
