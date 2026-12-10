// Called only by explicit protected deployment jobs. All preflight Cloudflare calls are reads.
import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {config,databaseReady} from './cloudflare.mjs';
import {verifyEvidence,compareHistorical,tableQuery,columnQuery,ledgerQuery,rowsQuery,fingerprint,schemaQuery,schemaProof,sequenceQuery,sequenceExistsQuery} from './release-evidence.mjs';
export async function verifyRemote({phase,sha,cfg,evidence,request}){
 const db=cfg.d1_databases.find(x=>x.binding==='DB'),base='/accounts/'+cfg.account_id,worker=base+'/workers/scripts/'+encodeURIComponent(cfg.name);
 const settings=await request(worker+'/settings');
 const bindings=settings.bindings||[],binding=bindings.find(x=>x.name==='DB');
 if(binding?.id!==db.database_id)throw Error('Binding D1 não corresponde à configuração autorizada.');
 if(phase==='freeze')return; // Emergency freeze does not depend on an available backup.
 const variable=name=>bindings.find(x=>x.name===name&&x.type==='plain_text')?.text;
 if(variable('FF_RELEASE_MODE')!=='maintenance'||variable('FF_RELEASE_SHA')!==sha)throw Error('A versão candidata deve estar em manutenção antes de prosseguir.');
 const dep=await request(worker+'/deployments'),latest=(dep.deployments??dep)[0];
 if(!latest||latest.versions?.length!==1||latest.versions[0].percentage!==100)throw Error('Implantação fracionada ou não verificada.');
 if(!evidence||!Number.isFinite(Date.parse(latest.created_on))||Date.parse(evidence.capturedAt)<Date.parse(latest.created_on))throw Error('Backup deve ser capturado depois da ativação de manutenção.');
 const q=async sql=>{const result=await request(base+'/d1/database/'+db.database_id+'/query',{sql});if(result.length!==1||!result[0].success||result[0].meta?.changed_db||result[0].meta?.rows_written)throw Error('Falha de leitura de verificação.');return result[0].results;};
 const ledger=(await q(ledgerQuery)).map(r=>r.name),names=(await q(tableQuery)).map(r=>r.name),integrity=(await q('PRAGMA quick_check'))[0]?.quick_check,foreignKeys=(await q('PRAGMA foreign_key_check')).length,tables=Object.create(null),schema=schemaProof(await q(schemaQuery)),sequences=(await q(sequenceExistsQuery))[0]?.n?await q(sequenceQuery):[];
 const migrated=phase!=='migrate',expected=readdirSync(new URL('../migrations/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort();
 if(evidence.ledger.some(n=>!expected.includes(n)))throw Error('Backup não corresponde ao histórico de migrações do repositório.');
 const pending=expected.filter(n=>!evidence.ledger.includes(n));if(pending.some(n=>!/^001[0-3]_/.test(n)))throw Error('Há migrações históricas não reconciliadas.');
 const targetLedger=[...evidence.ledger,...pending];
 for(const t of evidence.tables){if(migrated&&t.name==='d1_migrations')continue;const cols=(await q(columnQuery(t.name))).filter(c=>c.hidden===0).map(c=>c.name);if(t.columns.some((n,i)=>cols[i]!==n)||!migrated&&cols.length!==t.columns.length)throw Error('Colunas históricas divergem.');tables[t.name]=fingerprint(await q(rowsQuery(t.name,t.columns)),t.columns);}
 compareHistorical(evidence,{ledger,names,integrity,foreignKeys,tables,schema,sequences},{migrated,expectedLedger:migrated?targetLedger:evidence.ledger});
 if(migrated){const ops=await q('SELECT enforce_quality,enforce_schedule FROM ops_settings WHERE id=1');if(ops.length!==1)throw Error('Configuração operacional ausente.');for(const sql of ['SELECT contract_json,nonrenewal_status FROM subscriptions LIMIT 1','SELECT paid_cycle_number FROM cycles LIMIT 1','SELECT customer_id FROM rewards_balances LIMIT 1','SELECT customer_id FROM passport_access LIMIT 1','SELECT id FROM ops_jobs LIMIT 1'])await q(sql);}
}
export async function authorizePhase(allowed){
 const env=process.env,phase=env.FF_PHASE,sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),cfg=config();
 if(!allowed.includes(phase)||env.GITHUB_ACTIONS!=='true'||env.GITHUB_REF!=='refs/heads/main'||env.FF_RELEASE_AUTHORIZED_SHA!==sha||env.FF_CONFIRMATION!=='FINE FORM '+phase||!databaseReady(cfg)||!env.CLOUDFLARE_PREFLIGHT_TOKEN)throw Error('Fase não autorizada: exige workflow main, SHA, confirmação e credencial de leitura.');
 const db=cfg.d1_databases.find(x=>x.binding==='DB');let evidence;
 if(phase!=='freeze')evidence=verifyEvidence(env.FF_RELEASE_ATTESTATION,env.FF_RELEASE_VERIFY_KEY,{releaseSha:sha,databaseId:db.database_id});
 const request=async(path,body)=>{const res=await fetch('https://api.cloudflare.com/client/v4'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.CLOUDFLARE_PREFLIGHT_TOKEN,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});if(!res.ok)throw Error('Cloudflare preflight recusado.');const data=await res.json();if(!data.success)throw Error('Cloudflare preflight inválido.');return data.result;};
 await verifyRemote({phase,sha,cfg,evidence,request});return {phase,sha};
}
