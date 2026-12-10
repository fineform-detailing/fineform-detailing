import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {Miniflare} from 'miniflare';
import {applyMigrations} from './helpers/database.mjs';
import {storedContract,termsForReconciliation} from '../worker/care-contracts.mjs';
import {cycleTerms} from '../dist/assets/commercial-10-10.mjs';
test('migração aditiva preserva condições pagas reais, recibos, visitas, hashes e sinaliza divergência',async()=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',compatibilityDate:'2026-07-30',d1Databases:{DB:'care-migration'}});
 try{
 const db=await mf.getD1Database('DB'),files=(await readdir('migrations')).filter(x=>x.endsWith('.sql')&&!x.startsWith('0010_'));
 await applyMigrations(db,{files});
 const stamp='2026-10-01T12:00:00Z';
 for(const [i,price] of [[1,22500],[2,30900],[3,15900]]){
  const vehicle=i===3?'moto':'car',plan=i===1?'careEssential':i===2?'careFrequent':'careMoto';
  await db.prepare('INSERT INTO customers(id,name,phone,vehicle,model,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').bind('c'+i,'Cliente fixture','5511900000'+i,vehicle,'Modelo '+i,stamp,stamp).run();
  await db.prepare('INSERT INTO subscriptions(id,customer_id,plan_id,vehicle,model,viewer_hash,billing_day,created_at,updated_at,plate,plate_verified_at,plate_verified_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind('s'+i,'c'+i,plan,vehicle,'Modelo '+i,'hash'+i,1,stamp,stamp,'TST000'+i,stamp,'fixture').run();
  await db.prepare('INSERT INTO cycles(id,subscription_id,starts_on,ends_on,price_cents,premium_quota,essential_quota,moto_quota,paid,created_at,confirmed_by) VALUES (?,?,?,?,?,?,?,?,1,?,?)').bind('cy'+i,'s'+i,'2026-10-01','2026-11-01',price,i===3?0:1,i===3?0:i,i===3?2:0,stamp,'fixture').run();
 }
 await db.prepare('INSERT INTO cycles(id,subscription_id,starts_on,ends_on,price_cents,premium_quota,essential_quota,moto_quota,paid,created_at,confirmed_by) VALUES (?,?,?,?,?,?,?,?,1,?,?)').bind('cy2b','s2','2026-11-01','2026-12-01',31000,1,2,0,stamp,'fixture').run();
 await db.prepare('INSERT INTO visits(id,cycle_id,kind,status,visit_date,created_at,updated_at,plate,plate_checked_at,plate_checked_by) VALUES (?,?,?,?,?,?,?,?,?,?)').bind('visit1','cy1','premium','completed','2026-10-02',stamp,stamp,'TST0001',stamp,'fixture').run();
 const receiptsBefore=(await db.prepare('SELECT * FROM payment_receipts ORDER BY id').all()).results;
 const visitsBefore=(await db.prepare('SELECT * FROM visits ORDER BY id').all()).results;
 const originalCycles=(await db.prepare('SELECT * FROM cycles ORDER BY id').all()).results;
 await applyMigrations(db,{files:['0010_care_contract_versions.sql']});
 const rows=(await db.prepare('SELECT * FROM subscriptions ORDER BY id').all()).results;
 assert.equal(rows[0].viewer_hash,'hash1');assert.equal(rows[0].contract_review,0);assert.equal(cycleTerms(storedContract(rows[0]),4).priceCents,22500);assert.equal(storedContract(rows[0]).premiumScope,'legacy');
 assert.equal(rows[1].contract_review,1);assert.equal(rows[1].contract_json,null);assert.throws(()=>storedContract(rows[1]),/conferência/);
 assert.equal(rows[2].contract_review,0);assert.equal(cycleTerms(storedContract(rows[2]),4).moto,2);
 assert.deepEqual((await db.prepare('SELECT * FROM payment_receipts ORDER BY id').all()).results,receiptsBefore);assert.deepEqual((await db.prepare('SELECT * FROM visits ORDER BY id').all()).results,visitsBefore);
 const after=(await db.prepare('SELECT * FROM cycles ORDER BY id').all()).results.map(({contract_version,paid_cycle_number,renewal_operation,...x})=>x);assert.deepEqual(after,originalCycles);
 await assert.rejects(db.prepare("UPDATE subscriptions SET contract_json='{}' WHERE id='s1'").run(),/immutable/);
 const reconciled=termsForReconciliation(rows[1],{priceCents:30900,essential:2,premium:1,moto:0});assert.equal(reconciled.priceCents,30900);
 }finally{await mf.dispose();}
});
