import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare,Log,LogLevel} from 'miniflare';
import {applyMigrations} from './helpers/database.mjs';
import {releaseMode,allowNewQuote} from '../worker/release.mjs';
import {VERSION} from '../dist/assets/commercial-10-10.mjs';
const token=()=>Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
const base=()=>({vehicle:'car',model:'Compacto sintético',name:'Cliente sintético',phone:'11900000002',date:'',time:'',flexibleDate:true,extras:[],treatments:[],ack:true,submissionToken:token()});
const old=()=>({...base(),mode:'single',service:'premium'});
const proposal=()=>({...base(),mode:'guidance',catalogVersion:VERSION,porte:'P',proposalIds:['premium']});
test('modo ausente ou preview em host público nunca libera ofertas experimentais',()=>{
 const publicReq=new Request('https://fine-form.example/'),local=new Request('http://localhost/');
 assert.equal(releaseMode(publicReq,{}),'hold');assert.equal(releaseMode(publicReq,{FF_RELEASE_MODE:'preview'}),'hold');assert.equal(releaseMode(local,{}),'preview');assert.equal(releaseMode(publicReq,{FF_RELEASE_MODE:'preview',FF_PREVIEW_HOST:'fine-form.test'}),'hold');assert.equal(releaseMode(new Request('https://fine-form.test/'),{FF_RELEASE_MODE:'preview',FF_PREVIEW_HOST:'fine-form.test'}),'preview');assert.equal(releaseMode(publicReq,{FF_RELEASE_MODE:'preview',FF_PREVIEW_HOST:'fine-form.example'}),'hold');
 assert.throws(()=>allowNewQuote(publicReq,{},proposal()),/temporariamente/);
});
test('Worker em live aplica nova tabela, bloqueia versão antiga e serviços sem validação; hold preserva links históricos',async()=>{
 const bundled=await build({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false});
 const opts={modules:true,script:bundled.outputFiles[0].text,compatibilityDate:'2026-07-30',cf:{country:'BR'},d1Databases:{DB:'release-mode-test'},durableObjects:{LIVE:{className:'LiveUpdates',useSQLite:true}},log:new Log(LogLevel.ERROR),serviceBindings:{ASSETS:()=>new Response('<html><head></head><body>Fixture</body></html>',{headers:{'Content-Type':'text/html'}})}};
 const key='test-only-release-key-local-01234567890123456789';
 let mf=new Miniflare({...opts,bindings:{ADMIN_KEY:key,FF_RELEASE_MODE:'live'}});let ip=1;
 const call=async(path,body,cap)=>{const r=await mf.dispatchFetch('http://localhost'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost','CF-Connecting-IP':'192.0.2.'+ip++,...(body?{'Content-Type':'application/json'}:{}),...(cap?{Authorization:'Bearer '+cap}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
 try{
  const db=await mf.getD1Database('DB');await applyMigrations(db);
  const health=await call('/api/health');assert.equal(health.data.reformulation,true);assert.equal(health.data.releaseMode,'live');assert.equal(health.data.ready,true);
  const html=await mf.dispatchFetch('http://localhost/');assert.match(await html.text(),/name="ff-release-mode" content="live"/);assert.equal(html.headers.get('Cache-Control'),'no-store');
  assert.equal((await call('/api/quotes',old())).status,409);
  for(const id of ['fullClean','fabricProtection','ppfFront','polishMedium'])assert.equal((await call('/api/quotes',{...proposal(),proposalIds:[id]})).status,400);
  const p=proposal(),r=await call('/api/quotes',p);assert.equal(r.status,201);assert.equal(r.data.quote.budget.total,399);
  const care=await call('/api/quotes',{...base(),mode:'plan',plan:'careFrequent',careVersion:'care-2026-12-10',porte:'P'});assert.equal(care.status,201);assert.equal(care.data.quote.budget.recurring,259);
  // Miniflare retains local D1 state when updating only bindings.
  await mf.setOptions({...opts,bindings:{ADMIN_KEY:key,FF_RELEASE_MODE:'hold'}});
  assert.equal((await call('/api/health')).data.releaseMode,'hold');assert.equal((await call('/api/quotes',proposal())).status,503);assert.equal((await call('/api/quotes',old())).status,503);
  const read=await call('/api/quotes/'+r.data.quote.id,null,p.submissionToken);assert.equal(read.status,200);assert.equal(read.data.quote.budget.total,399);
 }finally{await mf.dispose();}
});

test('manutenção bloqueia GET com efeitos, POST, financeiro, sessão e websocket, sem escrever em D1',async()=>{
 const bundled=await build({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false});
 const mf=new Miniflare({modules:true,script:bundled.outputFiles[0].text,compatibilityDate:'2026-07-30',cf:{country:'BR'},d1Databases:{DB:'maintenance-fixture'},durableObjects:{LIVE:{className:'LiveUpdates',useSQLite:true}},bindings:{ADMIN_KEY:'test-only-release-key-local-01234567890123456789',FF_RELEASE_MODE:'maintenance'},serviceBindings:{ASSETS:()=>{throw Error('Assets must not be called');}},log:new Log(LogLevel.ERROR)});
 try{
  const db=await mf.getD1Database('DB');await applyMigrations(db);
  const snapshot=async()=>{const names=(await db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results;return Promise.all(names.map(({name})=>db.prepare('SELECT * FROM "'+name+'" ORDER BY rowid').all().then(r=>r.results)));};
  const before=await snapshot();
  for(const [method,path] of [['GET','/'],['GET','/painel/'],['GET','/api/admin/session'],['POST','/api/admin/session'],['GET','/api/finance/summary'],['POST','/api/finance/contributions'],['POST','/api/quotes'],['DELETE','/api/admin/quotes/123'],['GET','/api/realtime'],['GET','/api/quotes/123/review']]){
   const r=await mf.dispatchFetch('http://localhost'+path,{method,headers:{Origin:'http://localhost',...(method==='POST'?{'Content-Type':'application/json'}:{})},...(method==='POST'?{body:'{}'}:{})});assert.equal(r.status,503,path);assert.equal(r.headers.get('Retry-After'),'300');
  }
  const health=await mf.dispatchFetch('http://localhost/api/health');assert.equal(health.status,200);const h=await health.json();assert.equal(h.maintenance,true);assert.equal(h.ready,false);assert.equal(h.reformulation,true);
  assert.deepEqual(await snapshot(),before);
 }finally{await mf.dispose();}
});
test('cron em manutenção retorna antes de acessar qualquer binding',async()=>{
 const {default:worker}=await import('../worker/index.mjs');
 const env=new Proxy({FF_RELEASE_MODE:'maintenance'},{get(target,key){if(key==='FF_RELEASE_MODE')return target[key];throw Error('Cron accessed '+String(key));}});
 await worker.scheduled({},env);
});
