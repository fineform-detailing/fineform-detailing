// Offline only. Never run in GitHub Actions. Input is a trusted D1 SQL export.
import {readFileSync,writeFileSync,realpathSync,statSync} from 'node:fs';
import {dirname,resolve,relative,isAbsolute,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createCipheriv,createDecipheriv,randomBytes,createPrivateKey,sign} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {sha256,tableQuery,columnQuery,ledgerQuery,rowsQuery,fingerprint,verifyEvidence,schemaQuery,schemaProof,sequenceQuery,sequenceExistsQuery} from './release-evidence.mjs';
const magic=Buffer.from('FFBACKUP1');
export function encryptBackup(sql,key){
 if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Chave AES deve ter 32 bytes aleatórios.');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(magic);
 const body=Buffer.concat([cipher.update(sql),cipher.final()]);return Buffer.concat([magic,iv,cipher.getAuthTag(),body]);
}
export function decryptBackup(bytes,key){
 if(bytes.length<magic.length+28||!bytes.subarray(0,magic.length).equals(magic))throw Error('Formato cifrado inválido.');
 const i=magic.length,decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(i,i+12));decipher.setAAD(magic);decipher.setAuthTag(bytes.subarray(i+12,i+28));return Buffer.concat([decipher.update(bytes.subarray(i+28)),decipher.final()]);
}
export function inspectSql(sql){
 const db=new DatabaseSync(':memory:',{allowExtension:false});
 try{
  db.exec('PRAGMA foreign_keys=OFF');db.exec(sql.toString('utf8'));
  db.exec('PRAGMA foreign_keys=ON');
  const integrity=db.prepare('PRAGMA quick_check').all(),fk=db.prepare('PRAGMA foreign_key_check').all();
  if(integrity.length!==1||integrity[0].quick_check!=='ok'||fk.length)throw Error('Restauração local sem integridade.');
  const tables=db.prepare(tableQuery).all().map(({name})=>{const columns=db.prepare(columnQuery(name)).all().filter(c=>c.hidden===0).map(c=>c.name);return {name,columns,...fingerprint(db.prepare(rowsQuery(name,columns)).all(),columns)};});
  return {tables,ledger:db.prepare(ledgerQuery).all().map(r=>r.name),schema:schemaProof(db.prepare(schemaQuery).all()),sequences:db.prepare(sequenceExistsQuery).get().n?db.prepare(sequenceQuery).all():[]};
 }finally{db.close();}
}
export function attestBackup({sql,encrypted,key,signingKey,releaseSha,databaseId,capturedAt,issuedAt=new Date().toISOString()}){
 const restored=decryptBackup(encrypted,key);if(sha256(sql)!==sha256(restored))throw Error('Arquivo cifrado não corresponde ao original.');
 const before=inspectSql(sql),after=inspectSql(restored);if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Restauração diverge.');
 const e={version:1,releaseSha,databaseId,capturedAt,issuedAt,cipher:'AES-256-GCM',encryptedSha256:sha256(encrypted),sqlSha256:sha256(sql),restoreVerified:true,independentCopyVerified:true,...after};
 const bytes=Buffer.from(JSON.stringify(e)),privateKey=createPrivateKey(signingKey);if(privateKey.asymmetricKeyType!=='ed25519')throw Error('Chave de assinatura deve ser Ed25519.');
 return bytes.toString('base64url')+'.'+sign(null,bytes,privateKey).toString('base64url');
}
function outside(path,root,existing=true){const abs=existing?realpathSync(path):resolve(realpathSync(dirname(resolve(path))),basename(path));const rel=relative(root,abs);if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Arquivos reais devem ficar fora do repositório.');return abs;}
function privateRead(path){if(process.platform!=='win32'&&(statSync(path).mode&0o077))throw Error('Arquivo privado deve ter permissão 0600.');return readFileSync(path);}
async function cli(){
 if(process.env.GITHUB_ACTIONS==='true'||process.env.CI==='true')throw Error('Backup real proibido em CI.');
 const [command,input,output,keyFile,signFile,receiptFile]=process.argv.slice(2);
 if(command!=='seal'||!receiptFile||process.env.FF_INDEPENDENT_STORAGE_CONFIRMED!=='yes')throw Error('Uso: npm run backup -- seal SQL CIFRADO CHAVE_AES CHAVE_ED25519 ATESTADO; confirme destino independente.');
 const root=realpathSync(execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim()),releaseSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const dbId=process.env.FF_BACKUP_DATABASE_ID,capturedAt=process.env.FF_BACKUP_CAPTURED_AT;
 if(!dbId||!capturedAt||!Number.isFinite(Date.parse(capturedAt)))throw Error('Identidade e horário do export obrigatório.');
 const sql=privateRead(outside(input,root)),key=privateRead(outside(keyFile,root)),signKey=privateRead(outside(signFile,root)),dest=outside(output,root,false),receipt=outside(receiptFile,root,false);
 if(dest===receipt)throw Error('Destinos devem ser distintos.');
 const sealed=encryptBackup(sql,key);writeFileSync(dest,sealed,{flag:'wx',mode:0o600});
 const persisted=privateRead(dest),token=attestBackup({sql,encrypted:persisted,key,signingKey:signKey,releaseSha,databaseId:dbId,capturedAt});
 verifyEvidence(token,(await import('node:crypto')).createPublicKey(createPrivateKey(signKey)).export({type:'spki',format:'pem'}),{releaseSha,databaseId:dbId});
 writeFileSync(receipt,token+'\n',{flag:'wx',mode:0o600});
 console.log('Backup cifrado relido, descriptografado e restaurado em memória; atestado assinado salvo. Guarde a chave separadamente.');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))cli().catch(()=>{console.error('Backup não aprovado. Confira entradas, permissões, integridade e janela; nenhum dado será exibido.');process.exitCode=1;});
