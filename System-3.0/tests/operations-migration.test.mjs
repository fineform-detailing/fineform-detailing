import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {Miniflare} from 'miniflare';
import {applyMigrations} from './helpers/database.mjs';
test('migração operacional mantém pedidos, cartões, recebimentos e configurações de controle desativadas',async()=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',compatibilityDate:'2026-07-30',d1Databases:{DB:'ops-migration'}});
 try{
 const db=await mf.getD1Database('DB'),files=(await readdir('migrations')).filter(x=>x.endsWith('.sql')&&x<'0012_');await applyMigrations(db,{files});
 const stamp='2026-10-01T12:00:00Z';
 await db.prepare("INSERT INTO customers(id,name,phone,vehicle,model,created_at,updated_at) VALUES ('c','Teste','5511900000001','car','Modelo',?,?)").bind(stamp,stamp).run();
 await db.prepare("INSERT INTO loyalty_cards(id,customer_id,target,reward,created_at) VALUES ('card','c',10,'Prêmio original',?)").bind(stamp).run();
 await db.prepare("INSERT INTO quotes(id,reference,viewer_hash,payload_hash,customer_id,kind,name,phone,vehicle,model,selection_json,budget_json,total_cents,flexible,scheduled_date,scheduled_time,status,created_at,updated_at) VALUES ('q','FF-OLD','hash','payload','c','single','Teste','5511900000001','car','Modelo','{}',?,8900,1,'2026-10-01','09:00','accepted',?,?)").bind(JSON.stringify({items:[{id:'essential',kind:'service',price:89}]}),stamp,stamp).run();
 const tables=['customers','quotes','loyalty_cards','payment_receipts'];const before=await Promise.all(tables.map(t=>db.prepare('SELECT * FROM '+t).all()));
 await applyMigrations(db,{files:['0012_operations.sql']});
 assert.deepEqual((await Promise.all(tables.map(t=>db.prepare('SELECT * FROM '+t).all()))).map(x=>x.results),before.map(x=>x.results));
 const cfg=await db.prepare('SELECT * FROM ops_settings').first();assert.equal(cfg.enforce_schedule,0);assert.equal(cfg.enforce_quality,0);assert.equal(cfg.hourly_cents,null);
 assert.equal((await db.prepare("SELECT duration_minutes FROM ops_estimates WHERE id='q'").first()).duration_minutes,75);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM ops_jobs').first()).n,0);
 }finally{await mf.dispose();}
});
