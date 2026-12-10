import {createHash,createPublicKey,verify} from 'node:crypto';
export const sha256=x=>createHash('sha256').update(x).digest('hex');
const hex=/^[a-f0-9]{64}$/,sha=/^[a-f0-9]{40}$/,uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export const quoteId=s=>'"'+s.replaceAll('"','""')+'"';
export const quoteString=s=>"'"+s.replaceAll("'","''")+"'";
export const tableQuery="SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name";
export const columnQuery=t=>'SELECT name,hidden FROM pragma_table_xinfo('+quoteString(t)+') ORDER BY cid';
export const ledgerQuery='SELECT name FROM d1_migrations ORDER BY id';
export const schemaQuery="SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type,name";
export const sequenceQuery='SELECT name,CAST(seq AS TEXT) seq FROM sqlite_sequence ORDER BY name';
export const sequenceExistsQuery="SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name='sqlite_sequence'";
export function schemaProof(rows){return rows.map(r=>({type:r.type,name:r.name,table:r.tbl_name,sha256:sha256(r.sql.trim().replace(/;$/,''))}));}
export function rowsQuery(table,columns){
 return 'SELECT '+columns.map((c,i)=>{const n=quoteId(c);return "CASE WHEN typeof("+n+") IN ('text','blob') THEN typeof("+n+")||':'||hex("+n+") ELSE typeof("+n+")||':'||quote("+n+") END AS "+quoteId('v'+i)}).join(',')+' FROM '+quoteId(table)+' LIMIT 5001';
}
export function fingerprint(rows,columns){
 if(rows.length>5000)throw Error('Limite de verificação excedido; use verificador paginado revisado antes de publicar.');
 const encoded=rows.map(r=>JSON.stringify(columns.map((_,i)=>{const v=r['v'+i];if(typeof v!=='string')throw Error('Resposta de fingerprint inválida.');return v;}))).sort();
 return {count:rows.length,sha256:sha256(JSON.stringify(encoded))};
}
export function verifyEvidence(token,publicKey,{releaseSha,databaseId,now=Date.now(),maxAgeMs=2*60*60*1000}){
 if(typeof token!=='string'||token.length>60000)throw Error('Atestado ausente ou excede o limite.');
 const parts=token.trim().split('.');if(parts.length!==2||parts.some(x=>!/^[A-Za-z0-9_-]+$/.test(x)))throw Error('Formato de atestado inválido.');
 const bytes=Buffer.from(parts[0],'base64url'),sig=Buffer.from(parts[1],'base64url'),key=createPublicKey(publicKey);
 if(key.asymmetricKeyType!=='ed25519'||sig.length!==64||!verify(null,bytes,key,sig))throw Error('Assinatura do atestado inválida.');
 const e=JSON.parse(bytes.toString('utf8'));
 if(!e||typeof e!=='object')throw Error('Atestado inválido.');
 if(e.version!==1||!sha.test(e.releaseSha)||!uuid.test(e.databaseId)||e.releaseSha!==releaseSha||e.databaseId!==databaseId||!hex.test(e.encryptedSha256)||!hex.test(e.sqlSha256)||e.cipher!=='AES-256-GCM'||e.restoreVerified!==true||e.independentCopyVerified!==true)throw Error('Atestado incompatível com a publicação.');
 const issued=Date.parse(e.issuedAt),captured=Date.parse(e.capturedAt);if(!Number.isFinite(issued)||!Number.isFinite(captured)||captured>issued||issued>now+30000||now-captured>maxAgeMs)throw Error('Atestado de backup fora da janela de validade.');
 if(!Array.isArray(e.ledger)||!e.ledger.length||e.ledger.some(n=>typeof n!=='string'||!/^\d{4}_[a-z_]+\.sql$/.test(n))||new Set(e.ledger).size!==e.ledger.length)throw Error('Histórico de migração inválido.');
 if(!Array.isArray(e.tables)||!e.tables.length||e.tables.length>100||new Set(e.tables.map(t=>t.name)).size!==e.tables.length||!e.tables.some(t=>t.name==='d1_migrations'))throw Error('Inventário de tabelas inválido.');
 for(const t of e.tables)if(!/^[a-z_][a-z0-9_]*$/i.test(t.name)||!Array.isArray(t.columns)||!t.columns.length||t.columns.length>100||new Set(t.columns).size!==t.columns.length||t.columns.some(c=>!/^[a-z_][a-z0-9_]*$/i.test(c))||!Number.isSafeInteger(t.count)||t.count<0||t.count>5000||!hex.test(t.sha256))throw Error('Fingerprint inválido.');
 if(!Array.isArray(e.schema)||!e.schema.length||e.schema.length>500||new Set(e.schema.map(x=>x.type+':'+x.name)).size!==e.schema.length||e.schema.some(x=>!['table','index','view','trigger'].includes(x.type)||typeof x.name!=='string'||typeof x.table!=='string'||!hex.test(x.sha256)))throw Error('Prova de estrutura inválida.');
 if(!Array.isArray(e.sequences)||e.sequences.some(x=>typeof x.name!=='string'||typeof x.seq!=='string'||!/^\d+$/.test(x.seq)))throw Error('Prova de sequências inválida.');
 return e;
}
export function compareHistorical(e,actual,{migrated=false,expectedLedger=e.ledger}={}){
 if(JSON.stringify(actual.ledger)!==JSON.stringify(expectedLedger))throw Error('Histórico de migrações diverge.');
 if(actual.integrity!=='ok'||actual.foreignKeys!==0)throw Error('Integridade do banco não aprovada.');
 if(!migrated&&JSON.stringify(actual.names)!==JSON.stringify(e.tables.map(t=>t.name)))throw Error('Inventário de tabelas diverge.');
 if(!migrated&&JSON.stringify(actual.schema)!==JSON.stringify(e.schema))throw Error('Estrutura original diverge.');
 if(migrated)for(const x of e.schema.filter(v=>v.type!=='table')){if(!actual.schema.some(y=>JSON.stringify(y)===JSON.stringify(x)))throw Error('Índice, view ou trigger histórico diverge.');}
 const sequences=x=>x.filter(s=>!migrated||s.name!=='d1_migrations');if(JSON.stringify(sequences(actual.sequences))!==JSON.stringify(sequences(e.sequences)))throw Error('Sequências históricas divergem.');
 for(const t of e.tables){
  if(migrated&&t.name==='d1_migrations')continue;
  const got=actual.tables[t.name];if(!got||got.count!==t.count||got.sha256!==t.sha256)throw Error('Dados históricos divergem da cópia restaurada.');
 }
 return true;
}
