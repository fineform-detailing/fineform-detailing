import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Miniflare} from 'miniflare';
import {applyMigrations} from './helpers/database.mjs';
const stamp='2026-10-01T12:00:00Z';
const make=path=>new Miniflare({modules:true,script:'export default {fetch(){return new Response("local only")}}',compatibilityDate:'2026-07-30',d1Databases:{DB:'ff-restore-fixture'},d1Persist:path});
const snapshot=async db=>{const tables=(await db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results;const data={};for(const {name} of tables)data[name]=(await db.prepare('SELECT * FROM "'+name.replaceAll('"','""')+'" ORDER BY rowid').all()).results;return data;};
test('cópia isolada: backup físico antes das migrações 0010–0013, migração, restauração e integridade',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ff-homologation-'));const live=join(dir,'live'),backup=join(dir,'backup'),restored=join(dir,'restored'),post=join(dir,'post');
 let mf;
 try{
  mf=make(live);let db=await mf.getD1Database('DB');
  const migrations=(await readdir('migrations')).filter(x=>x.endsWith('.sql'));await applyMigrations(db,{files:migrations.filter(x=>x<'0010_')});
  await db.prepare("INSERT INTO customers(id,name,phone,vehicle,model,created_at,updated_at) VALUES ('c','Fixture','5511900000001','car','Modelo',?,?)").bind(stamp,stamp).run();
  await db.prepare("INSERT INTO loyalty_cards(id,customer_id,target,reward,created_at) VALUES ('card','c',10,'Prêmio original',?)").bind(stamp).run();
  await db.prepare("INSERT INTO quotes(id,reference,viewer_hash,payload_hash,customer_id,kind,name,phone,vehicle,model,selection_json,budget_json,total_cents,flexible,status,created_at,updated_at) VALUES ('q','FF-OLD','hash','payload','c','single','Fixture','5511900000001','car','Modelo','{}','{}',8900,1,'pending',?,?)").bind(stamp,stamp).run();
  const before=await snapshot(db);await mf.dispose();mf=null;await cp(live,backup,{recursive:true});
  mf=make(live);db=await mf.getD1Database('DB');await applyMigrations(db,{files:migrations.filter(x=>x>='0010_')});
  const after=await snapshot(db);for(const name of Object.keys(before))if(!['subscriptions','cycles'].includes(name))assert.deepEqual(after[name],before[name],name);
  assert.equal(after.ops_settings[0].enforce_quality,0);assert.equal(after.ops_settings[0].enforce_schedule,0);assert.equal(after.rewards_accounts.length,0);
  assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
  await mf.dispose();mf=null;await cp(live,post,{recursive:true});
  await cp(backup,restored,{recursive:true});mf=make(restored);db=await mf.getD1Database('DB');assert.deepEqual(await snapshot(db),before);await mf.dispose();mf=null;
  mf=make(post);db=await mf.getD1Database('DB');assert.deepEqual(await snapshot(db),after);assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
 }finally{await mf?.dispose();await rm(dir,{recursive:true,force:true});}
});
