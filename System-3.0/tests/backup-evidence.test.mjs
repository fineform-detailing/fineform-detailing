import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {encryptBackup,decryptBackup,inspectSql,attestBackup} from '../scripts/backup-evidence.mjs';
import {verifyEvidence,compareHistorical,sha256} from '../scripts/release-evidence.mjs';
import {verifyRemote} from '../scripts/release-authorize.mjs';
import {readdirSync} from 'node:fs';
const sha='a'.repeat(40),databaseId='11111111-1111-4111-8111-111111111111',cfg={name:'fixture',account_id:'fixture',d1_databases:[{binding:'DB',database_id:databaseId}]};
const sql=Buffer.from("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT);INSERT INTO d1_migrations VALUES(1,'0001_initial.sql');CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT,value BLOB);INSERT INTO customers VALUES(1,'Synthetic',X'0011');");
const keys=generateKeyPairSync('ed25519'),signingKey=keys.privateKey.export({type:'pkcs8',format:'pem'}),publicKey=keys.publicKey.export({type:'spki',format:'pem'}),key=randomBytes(32),now=Date.now(),capturedAt=new Date(now-60000).toISOString(),issuedAt=new Date(now).toISOString();
const sealed=encryptBackup(sql,key),receipt=attestBackup({sql,encrypted:sealed,key,signingKey,releaseSha:sha,databaseId,capturedAt,issuedAt});
const evidence=verifyEvidence(receipt,publicKey,{releaseSha:sha,databaseId,now});
test('backup AES-GCM cifrado, relido, restaurado e assinado sem dados no atestado',()=>{
 assert.deepEqual(decryptBackup(sealed,key),sql);assert.notDeepEqual(encryptBackup(sql,key),sealed);
 assert.equal(sealed.includes(Buffer.from('Synthetic')),false);assert.equal(JSON.stringify(evidence).includes('Synthetic'),false);
 assert.equal(evidence.encryptedSha256,sha256(sealed));assert.equal(evidence.sqlSha256,sha256(sql));assert.deepEqual(evidence.tables,inspectSql(sql).tables);
 const corrupted=Buffer.from(sealed);corrupted[corrupted.length-1]^=1;assert.throws(()=>decryptBackup(corrupted,key));assert.throws(()=>decryptBackup(sealed,randomBytes(32)));
 assert.throws(()=>inspectSql(Buffer.from("CREATE TABLE p(id INTEGER PRIMARY KEY);CREATE TABLE c(p INTEGER REFERENCES p(id));INSERT INTO c VALUES(9);")),/integridade/);
});
test('atestado rejeita adulteração, chave diferente, banco/commit errado e validade expirada',()=>{
 const [p,s]=receipt.split('.');const changed=JSON.parse(Buffer.from(p,'base64url'));changed.encryptedSha256='b'.repeat(64);
 assert.throws(()=>verifyEvidence(Buffer.from(JSON.stringify(changed)).toString('base64url')+'.'+s,publicKey,{releaseSha:sha,databaseId,now}),/assinatura/i);
 assert.throws(()=>verifyEvidence(receipt,generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'}),{releaseSha:sha,databaseId,now}),/assinatura/i);
 assert.throws(()=>verifyEvidence(receipt,publicKey,{releaseSha:'b'.repeat(40),databaseId,now}));
 assert.throws(()=>verifyEvidence(receipt,publicKey,{releaseSha:sha,databaseId:'22222222-2222-4222-8222-222222222222',now}));
 assert.throws(()=>verifyEvidence(receipt,publicKey,{releaseSha:sha,databaseId,now:now+3*3600000}),/validade/);
});
const actual={ledger:evidence.ledger,names:evidence.tables.map(t=>t.name),integrity:'ok',foreignKeys:0,schema:evidence.schema,sequences:evidence.sequences,tables:Object.fromEntries(evidence.tables.map(t=>[t.name,t]))};
test('comparação exige fingerprint de dados, integridade e histórico, inclusive após migração aditiva',()=>{
 assert.equal(compareHistorical(evidence,actual),true);
 assert.throws(()=>compareHistorical(evidence,{...actual,tables:{...actual.tables,customers:{...actual.tables.customers,sha256:'0'.repeat(64)}}}),/divergem/);
 assert.throws(()=>compareHistorical(evidence,{...actual,foreignKeys:1}),/integridade/i);
 assert.throws(()=>compareHistorical(evidence,{...actual,schema:[]}),/Estrutura/);
 assert.throws(()=>compareHistorical(evidence,{...actual,sequences:[{name:'x',seq:'1'}]}),/Sequências/);
 assert.throws(()=>compareHistorical(evidence,{...actual,ledger:['0002_security.sql']}),/Histórico/);
 const ledger=[...evidence.ledger,'0002_security.sql'];
 assert.equal(compareHistorical(evidence,{...actual,ledger,names:[...actual.names,'new_table']},{migrated:true,expectedLedger:ledger}),true);
});
test('preflight de migração rejeita worker errado, modo live, SHA incorreto e backup anterior à manutenção',async()=>{
 const request=(mode='maintenance',id=databaseId,commit=sha,created=new Date(now-120000).toISOString())=>async path=>{
  if(path.endsWith('/settings'))return {bindings:[{name:'DB',type:'d1',id},{name:'FF_RELEASE_MODE',type:'plain_text',text:mode},{name:'FF_RELEASE_SHA',type:'plain_text',text:commit}]};
  if(path.endsWith('/deployments'))return {deployments:[{created_on:created,versions:[{percentage:100}]}]};
  throw Error('Unexpected remote call');
 };
 await verifyRemote({phase:'freeze',sha,cfg,request:request('live')});
 for(const r of [request('live'),request('maintenance','wrong'),request('maintenance',databaseId,'wrong'),request('maintenance',databaseId,sha,new Date(now).toISOString())])await assert.rejects(verifyRemote({phase:'migrate',sha,cfg,evidence,request:r}));
});

test('preflight de leitura aceita cópia íntegra e rejeita alteração real em base sintética',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),db=new DatabaseSync(':memory:');
 try{
  db.exec(sql.toString());const migrations=readdirSync('migrations').filter(n=>n.endsWith('.sql')&&n<'0010_').sort();
  for(const name of migrations.slice(1))db.prepare('INSERT INTO d1_migrations(name) VALUES(?)').run(name);
  const {tableQuery,columnQuery,rowsQuery,fingerprint,schemaQuery,schemaProof,sequenceExistsQuery,sequenceQuery}=await import('../scripts/release-evidence.mjs');
  const snapshot={...evidence,ledger:migrations,tables:db.prepare(tableQuery).all().map(({name})=>{const columns=db.prepare(columnQuery(name)).all().filter(x=>x.hidden===0).map(x=>x.name);return {name,columns,...fingerprint(db.prepare(rowsQuery(name,columns)).all(),columns)};}),schema:schemaProof(db.prepare(schemaQuery).all()),sequences:db.prepare(sequenceExistsQuery).get().n?db.prepare(sequenceQuery).all():[]};
  const request=async(path,body)=>{if(path.endsWith('/settings'))return {bindings:[{name:'DB',type:'d1',id:databaseId},{name:'FF_RELEASE_MODE',type:'plain_text',text:'maintenance'},{name:'FF_RELEASE_SHA',type:'plain_text',text:sha}]};if(path.endsWith('/deployments'))return {deployments:[{created_on:new Date(now-120000).toISOString(),versions:[{percentage:100}]}]};assert.ok(path.endsWith('/query'));return [{success:true,meta:{changed_db:false,rows_written:0},results:db.prepare(body.sql).all()}];};
  await verifyRemote({phase:'migrate',sha,cfg,evidence:snapshot,request});
  db.prepare("UPDATE customers SET name='Changed synthetic' WHERE id=1").run();
  await assert.rejects(verifyRemote({phase:'migrate',sha,cfg,evidence:snapshot,request}),/divergem/);
 }finally{db.close();}
});
