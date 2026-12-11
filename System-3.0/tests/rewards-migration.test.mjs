import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {Miniflare} from 'miniflare';
import {applyMigrations} from './helpers/database.mjs';
test('migração Rewards mantém cartão, pontos, prêmios e registros existentes sem adesão automática',async()=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',compatibilityDate:'2026-07-30',d1Databases:{DB:'rewards-migration'}});
 try{
 const db=await mf.getD1Database('DB'),files=(await readdir('migrations')).filter(x=>x.endsWith('.sql')&&x<'0011_');await applyMigrations(db,{files});
 const stamp='2026-10-01T12:00:00Z';
 await db.prepare("INSERT INTO customers(id,name,phone,vehicle,model,created_at,updated_at) VALUES ('c','Teste','5511900000001','car','Modelo',?,?)").bind(stamp,stamp).run();
 await db.prepare("INSERT INTO loyalty_cards(id,customer_id,target,reward,created_at) VALUES ('card','c',10,'Prêmio original',?)").bind(stamp).run();
 await db.prepare("INSERT INTO loyalty_stamps(id,card_id,quote_id,reference,created_at,actor_id) VALUES ('point','card','old-order','FF-OLD',?,'fixture')").bind(stamp).run();
 await db.prepare("INSERT INTO loyalty_events(id,card_id,action,detail,created_at,actor_id) VALUES ('event','card','stamped','FF-OLD',?,'fixture')").bind(stamp).run();
 const tables=['customers','loyalty_cards','loyalty_stamps','loyalty_events'];const before=await Promise.all(tables.map(t=>db.prepare('SELECT * FROM '+t).all()));
 await applyMigrations(db,{files:['0011_rewards_passport.sql']});
 const after=await Promise.all(tables.map(t=>db.prepare('SELECT * FROM '+t).all()));assert.deepEqual(after.map(x=>x.results),before.map(x=>x.results));
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM rewards_accounts').first()).n,0);assert.equal((await db.prepare('SELECT COUNT(*) n FROM passport_access').first()).n,0);
 }finally{await mf.dispose();}
});
