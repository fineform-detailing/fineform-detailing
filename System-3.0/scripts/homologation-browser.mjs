// Real Chromium against an isolated Miniflare instance. No remote resources or real data.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {Miniflare,Log,LogLevel} from 'miniflare';
import {applyMigrations} from '../tests/helpers/database.mjs';
const output=process.env.FF_QA_OUTPUT||'.test-build/homologation';
await mkdir(output,{recursive:true});
const require=createRequire(resolve(process.env.FF_BROWSER_TOOLS||'node_modules','../package.json'));
const {chromium}=require('playwright');
const AxeBuilder=require('@axe-core/playwright').default;
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json','.ico':'image/x-icon','.mp4':'video/mp4'};
async function asset(req){
 let path;try{path=resolve(root,'.'+decodeURIComponent(new URL(req.url).pathname));if(path!==root&&!path.startsWith(root+sep))return new Response(null,{status:403});if((await stat(path)).isDirectory())path=resolve(path,'index.html');const data=await readFile(path);return new Response(data,{headers:{'Content-Type':types[extname(path)]||'application/octet-stream'}});}catch{return new Response('Not found',{status:404});}
}
const bundled=await build({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false});
const key='homologation-only-local-test-key-000000000000000';
const mode=process.env.FF_QA_MODE||'preview';
const mf=new Miniflare({modules:true,script:bundled.outputFiles[0].text,compatibilityDate:'2026-07-30',cf:false,host:'127.0.0.1',port:0,bindings:{ADMIN_KEY:key,FF_RELEASE_MODE:mode},d1Databases:{DB:'fine-form-isolated-browser'},durableObjects:{LIVE:{className:'LiveUpdates',useSQLite:true}},serviceBindings:{ASSETS:asset},log:new Log(LogLevel.ERROR)});
let browser;const report={environment:'Chromium / local synthetic D1',mode,pages:[],failures:[]};
try{
 const db=await mf.getD1Database('DB');await applyMigrations(db);
 const origin=(await mf.ready).origin;
 browser=await chromium.launch({headless:true});
 for(const [device,width,height] of [['mobile',390,844],['desktop',1440,900]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  async function scan(name,path,ready,action){
   const start=Date.now();errors.length=0;
   try{
    const response=await page.goto(origin+path,{waitUntil:'domcontentloaded'});assert.equal(response.status(),mode==='maintenance'?503:200);await page.locator(ready).first().waitFor({state:'visible',timeout:15000});
    if(action)await action();
    await page.screenshot({path:resolve(output,device+'-'+name+'.png'),fullPage:true,animations:'disabled'});
    const metrics=await page.evaluate(()=>{const nav=performance.getEntriesByType('navigation')[0];return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,domContentLoadedMs:Math.round(nav?.domContentLoadedEventEnd||0),resources:performance.getEntriesByType('resource').length,encodedBytes:performance.getEntriesByType('resource').reduce((sum,r)=>sum+(r.encodedBodySize||0),0)};});
    const accessibility=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    const violations=accessibility.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary})).slice(0,10)}));
    const elapsed=Date.now()-start;
    report.pages.push({device,name,elapsedMs:elapsed,metrics,violations,pageErrors:[...errors]});
    if(metrics.documentWidth>width+2)report.failures.push(device+'/'+name+': horizontal overflow '+metrics.documentWidth);
    if(errors.length)report.failures.push(device+'/'+name+': '+errors.join('; '));
    if(violations.some(v=>['critical','serious'].includes(v.impact)))report.failures.push(device+'/'+name+': serious/critical axe violations');
   }catch(err){report.failures.push(device+'/'+name+': '+err.message);console.error(device+'/'+name,err.stack||err);}
   finally{await page.emulateMedia({reducedMotion:'reduce'});}
  }
  if(mode==='maintenance'){await scan('manutencao','/','h1',async()=>{assert.match(await page.locator('h1').innerText(),/manutenção/);const h=await page.request.get(origin+'/api/health');assert.equal((await h.json()).maintenance,true);const r=await page.request.post(origin+'/api/quotes',{data:{}});assert.equal(r.status(),503);});await context.close();continue;}
  await scan('home','/','body',async()=>{if(mode==='live')await page.locator('[data-proposal-service="premium"]').waitFor({state:'visible'});if(mode==='hold')await page.getByText('Novas solicitações temporariamente suspensas.',{exact:false}).first().waitFor({state:'visible'});
   const header=page.locator('header[data-header]');
   const menu=header.locator('.nav-toggle'), bell=header.locator('.ff-bell');
   await menu.waitFor({state:'visible'});
   assert.equal(await header.locator('img,.brand,.ff-wordmark').count(),0);
   const [alertsBox,menuBox,bar]=await Promise.all([bell.boundingBox(),menu.boundingBox(),header.boundingBox()]);
   assert.ok(menuBox.x>0 && menuBox.x+menuBox.width<width/2 && alertsBox.x>width/2,'centro livre');
   assert.ok(Math.abs(menuBox.x-(width-alertsBox.x-alertsBox.width))<1,'margens iguais');
   for(const box of [alertsBox,menuBox]){
    assert.ok(box.width===box.height && box.width>=44,'alvo de toque');
    assert.ok(Math.abs(box.y+box.height/2-bar.y-bar.height/2)<1,'alinhamento vertical');
   }
   async function checkPanel(panel){
    const box=await panel.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=width && box.y>=bar.y+bar.height && box.y+box.height<height,'painel no espaço visível');
   }
   await menu.click();
   await header.locator('#main-nav').waitFor({state:'visible',timeout:3000});
   await checkPanel(header.locator('#main-nav'));
   assert.equal(await menu.getAttribute('aria-expanded'),'true');
   const hours=header.getByRole('link',{name:'Horários',exact:true});
   assert.equal(await hours.getAttribute('href'),'#horarios');
   assert.equal(await page.locator('#horarios .hours-panel').count(),1);
   await bell.click();
   const alerts=header.locator('#ff-notifications');
   await alerts.waitFor({state:'visible',timeout:3000});
   await checkPanel(alerts);
   assert.equal(await menu.getAttribute('aria-expanded'),'false');
   assert.equal(await header.locator('#main-nav').isVisible(),false);
   assert.equal(await alerts.locator('a').getAttribute('href'),'./acompanhar/');
   await alerts.getByText('Nenhum pedido salvo',{exact:false}).waitFor({state:'visible',timeout:4500});
   if(mode==='live')await page.screenshot({path:resolve(output,device+'-sino.png'),animations:'disabled'});
   await page.keyboard.press('Escape');
   assert.equal(await alerts.isVisible(),false);
   assert.equal(await bell.evaluate(el=>document.activeElement===el),true);
   await menu.click();
   await page.mouse.click(width-10,Math.round(height*.68));
   assert.equal(await menu.getAttribute('aria-expanded'),'false');
   assert.equal(await page.locator('.hero-secondary,.ff-brand-gallery,#motion-toggle').count(),0);
   const disclosure=page.locator('footer .footer-information');
   await disclosure.locator('summary').click();
   assert.equal(await disclosure.evaluate(el=>el.open),true);
   const infoPanel=disclosure.locator('.footer-information-panel');
   await infoPanel.waitFor({state:'visible'});
   const infoBox=await infoPanel.boundingBox();
   assert.ok(infoBox.x>=0 && infoBox.x+infoBox.width<=width+1,'informações dentro da largura da tela');
   assert.equal(await infoPanel.evaluate(el=>getComputedStyle(el).position),'static');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sem rolagem horizontal com informações abertas');
   assert.equal(await infoPanel.locator('.footer-legal a').count(),6);
   await page.screenshot({path:resolve(output,device+'-informacoes.png'),animations:'disabled'});
   await page.keyboard.press('Escape');
   assert.equal(await disclosure.evaluate(el=>el.open),false);
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>window.scrollY===0 && !document.querySelector('.ff-dock.is-scrolling'),null,{timeout:3000});
   const dock=page.locator('.ff-dock');
   await dock.waitFor({state:'visible'});
   const initial=await dock.boundingBox();
   assert.ok(initial.x>10 && Math.abs(initial.x+initial.width/2-width/2)<1 && initial.y+initial.height<height-6,'barra flutuante centralizada');
   assert.ok(initial.height<=64 && initial.height>=44);
   if(mode==='live')await page.screenshot({path:resolve(output,device+'-cabecalho.png'),animations:'disabled'});
   // A suíte usa movimento reduzido. Mede os limites na própria rolagem.
   const moving=await page.evaluate(async()=>{
    const bar=document.querySelector('.ff-topbar'),dock=document.querySelector('.ff-dock');
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    for(let y=20;y<=240;y+=20){window.scrollTo({top:y,behavior:'instant'});await tick();}
    return [bar.getBoundingClientRect().bottom,dock.getBoundingClientRect().top,innerHeight];
   });
   assert.ok(moving[0]<=0 && moving[1]>=moving[2],'as duas barras liberam a tela durante a descida');
   await page.waitForFunction(()=>!document.querySelector('.ff-dock').classList.contains('is-scrolling'),null,{timeout:2000});
   assert.ok(Math.abs((await dock.boundingBox()).y-initial.y)<1,'barra volta ao parar');
   assert.ok((await header.boundingBox()).y<0,'topo permanece recolhido na pausa');
   await page.evaluate(()=>window.scrollBy({top:-30,behavior:'instant'}));
   await page.waitForFunction(()=>document.querySelector('.ff-topbar').getBoundingClientRect().top===0,null,{timeout:2000});
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>window.scrollY===0 && !document.querySelector('.ff-dock.is-scrolling'),null,{timeout:2000});
   if(mode==='live'){
    await page.locator('#care').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    const cards=page.locator('#plan-grid .care-pricing-card');
    assert.equal(await cards.count(),3);
    const plan=page.locator('#plan-grid [data-plan="careFrequent"]');
    assert.match(await plan.innerText(),/1 Essencial \+ 1 Premium por mês/);
    assert.match(await plan.innerText(),/259/);
    assert.doesNotMatch(await plan.innerText(),/ciclo pago/);
    assert.equal(await plan.locator('img,picture').count(),0);
    assert.equal(await plan.locator('a').getAttribute('href'),'./atendimento/?care=10-10&plan=careFrequent');
    assert.equal(await page.locator('#plan-grid img,#plan-grid picture').count(),0);
    const rail=page.locator('#plan-grid .care-pricing-grid');
    assert.equal(await page.locator('#care-title').textContent(),'Planos Fine Form Care');
    assert.equal(await page.locator('#care .care-heading p').textContent(),'Escolha o plano ideal para manter seu veículo sempre impecável.');
    const geometry=await cards.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right}}));
    for(let i=1;i<geometry.length;i++)assert.ok(geometry[i].x-geometry[i-1].right>=19,'generous horizontal gap');
    const scrolling=await rail.evaluate(el=>el.scrollWidth>el.clientWidth+1);
    if(device==='mobile')assert.ok(scrolling,'mobile native carousel');
    if(scrolling){
     await page.locator('[data-care-next]').click();
     await page.waitForFunction(()=>document.querySelector('[data-care-slide="1"]').getAttribute('aria-current')==='true');
     await page.locator('[data-care-slide="2"]').click();
     await page.waitForFunction(()=>document.querySelector('[data-care-slide="2"]').getAttribute('aria-current')==='true');
     await page.locator('[data-care-slide="0"]').click();
     await page.waitForFunction(()=>document.querySelector('[data-care-slide="0"]').getAttribute('aria-current')==='true');
    }else{
     assert.equal(await page.locator('.care-carousel-toolbar').isVisible(),false);
    }
    for(const [id,price,desc] of [['careEssential',169,'2 Essenciais por mês'],['careFrequent',259,'1 Essencial + 1 Premium por mês'],['careMoto',279,'2 Moto Premium por mês']]){
     const card=page.locator('#plan-grid [data-plan="'+id+'"]');
     assert.ok((await card.locator('.care-price strong').textContent()).includes(String(price)));
     assert.equal(await card.locator('.care-description').textContent(),desc);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
    await page.waitForFunction(()=>{const image=document.querySelector('.hero-image img');return image.complete&&image.naturalWidth>0&&image.currentSrc.includes('fineform-applicator');},null,{timeout:6000});
    await page.locator('#care').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.screenshot({path:resolve(output,device+'-assinatura.png'),animations:'disabled'});
    await page.locator('.velocity-band').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
    const track=page.locator('.ff-editorial-ticker-track');
    assert.equal(await track.evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),false);
    // Desktop scrolling can bring the ticker under the stationary mouse, which intentionally pauses it.
    await page.mouse.move(0,0);
    try{
     await page.emulateMedia({reducedMotion:'no-preference'});
     await page.waitForFunction(()=>document.querySelector('.ff-editorial-ticker-track').getAnimations().some(a=>a.playState==='running'&&a.currentTime>100),null,{timeout:6000});
     const position=await track.evaluate(el=>getComputedStyle(el).transform);
     await page.waitForFunction(previous=>getComputedStyle(document.querySelector('.ff-editorial-ticker-track')).transform!==previous,position,{timeout:3000});
     if(device==='desktop'){
      await page.locator('.ff-editorial-ticker').hover();
      await page.waitForFunction(()=>document.querySelector('.ff-editorial-ticker-track').getAnimations().some(a=>a.playState==='paused'),null,{timeout:3000});
      await page.mouse.move(0,0);
     }
    }finally{await page.emulateMedia({reducedMotion:'reduce'});}
   }
  });
  await scan('catalogo','/?catalog=10-10#cuidados','#service-grid',async()=>{assert.match(await page.locator('#service-grid').innerText(),/Premium/);await page.locator('[data-menu-vehicle="moto"]').click();assert.match(await page.locator('#service-grid').innerText(),/Moto Premium/);await page.locator('[data-menu-vehicle="car"]').click();
    const rail=page.locator('.ff-rail'), current=rail.locator('[aria-current]');
    assert.equal(await page.locator('[data-catalog-group]:visible').count(),6);
    assert.equal(await page.locator('[data-category],.ff-catalog-heading').count(),0);
    assert.match(await page.locator('[data-catalog-group="wheels"]').innerText(),/59/);
    const jump=async id=>{
     await page.locator('[data-catalog-group="'+id+'"]').evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-innerHeight*.38+24,behavior:'instant'}));
    };
    await jump('interior');
    await rail.locator('[aria-current][aria-label="Interior"]').waitFor({state:'visible',timeout:4000});
    await jump('wheels');
    await rail.locator('[aria-current][aria-label="Rodas"]').waitFor({state:'visible',timeout:4000});
    assert.equal(await current.count(),1);
    const note=rail.locator('.ff-category-note');
    await note.waitFor({state:'visible'});
    assert.match(await note.innerText(),/Rodas/);
    const box=await note.boundingBox();
    const prices=await page.locator('.ff-catalog-value').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert.ok(prices.every(p=>p.right<=box.x || p.left>=box.x+box.width || p.bottom<=box.y || p.top>=box.y+box.height),'category label overlaps price');
    await page.mouse.move(box.x+20,box.y+20);
    await page.mouse.down();
    await page.mouse.move(box.x+90,box.y+20,{steps:5});
    await page.mouse.up();
    await note.waitFor({state:'hidden',timeout:800});
    await jump('paint');
    await rail.locator('[aria-current][aria-label="Pintura"]').waitFor({state:'visible',timeout:4000});
    assert.equal(await page.locator('[data-catalog-group]:visible').count(),6);
    assert.equal(await page.locator('[data-proposal-service="premium"]').isVisible(),true);
    if (mode==='live') {
     const stem=note.locator('.ff-note-stem');
     if (await stem.isVisible()) {
      const [connector,stop]=await Promise.all([stem.boundingBox(),current.boundingBox()]);
      const center=stop.y+stop.height/2;
      assert.ok(Math.min(Math.abs(connector.y-center),Math.abs(connector.y+connector.height-center))<2,'notice must point to active category');
     }
     await page.screenshot({path:resolve(output,device+'-linha.png'),animations:'disabled'});
     await note.waitFor({state:'hidden',timeout:3600});
     assert.equal(await current.getAttribute('aria-label'),'Pintura');
    }
    const nav=page.locator('.ff-dock');
    assert.equal(await nav.locator('a').count(),5);
    await nav.locator('[data-dock="care"][aria-current]').waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.querySelector('.ff-dock.is-scrolling'),null,{timeout:2000});
    const plus=await nav.locator('.ff-dock-primary .ff-dock-icon').boundingBox();
    assert.ok(Math.abs(plus.x+plus.width/2-width/2)<1);
    assert.ok(plus.width>=44 && plus.width===plus.height);
    await nav.locator('[data-dock="care"]').click();
    await page.locator('[data-proposal-service="premium"]').click({position:{x:22,y:22}});
    await page.locator('#dialog-title').waitFor({state:'visible'});assert.match(await page.locator('#dialog-title').innerText(),/Premium/);
    const premiumScope=await page.locator('#dialog-content').innerText();
    assert.match(premiumScope,/tratamento completo dos vidros/i);
    assert.match(premiumScope,/retrovisores/i);
    assert.doesNotMatch(premiumScope,/já incluído|incluído na premium/i);
    if(mode==='live')await page.screenshot({path:resolve(output,device+'-premium.png'),animations:'disabled'});
    assert.equal(await page.locator('[data-proposal-service="fullClean"],[data-proposal-service^="ppf"]').count(),0);await page.keyboard.press('Escape');});
  await page.emulateMedia({reducedMotion:'reduce'});
  await scan('orcamento',mode==='live'?'/atendimento/?service=premium':'/atendimento/?catalog=10-10&vehicle=car&service=premium','[name="model"]',async()=>{if(mode==='preview')return;const expected=device==='mobile'?/449/:/399/;
    assert.equal(await page.locator('#step-nav,.booking-intro').count(),0);
    assert.equal(await page.locator('.booking-layout .back-link').count(),1);
    if(mode==='live')await page.screenshot({path:resolve(output,device+'-veiculo.png'),animations:'disabled'});
    await page.locator('[name="model"]').fill(device==='mobile'?'Sedan sintético':'Compacto sintético');
    if(mode==='live'&&device==='mobile')await page.locator('[data-action="category"][data-value="sedan"]').click();
    await page.locator('#next-step').click();
    if(mode==='live'){
    const quote=page.locator('.quote-box');
    const repeated=/Já incluído|Já contemplado|Incluído na Premium|Tratamento completo dos vidros/i;
    const premium=page.locator('[data-action="proposal-primary"][data-value="premium"]');
    assert.match(await premium.innerText(),/tratamento completo dos vidros e retrovisores/i);
    assert.match(await quote.innerText(),expected);
    assert.doesNotMatch(await quote.innerText(),repeated);
    assert.equal(await page.locator('[data-value="fullClean"]').count(),0);
    await page.locator('#next-step').click();
    assert.equal(await page.locator('[name="proposal-extra"][value="glassCare"],.ff-inclusions,#wizard-content details').count(),0);
    assert.doesNotMatch(await page.locator('#wizard-content').innerText(),repeated);
    assert.doesNotMatch(await quote.innerText(),/179|escolher o cuidado principal/);
    await page.locator('#wizard-content h2').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.screenshot({path:resolve(output,device+'-adicionais.png'),animations:'disabled'});
    await quote.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.screenshot({path:resolve(output,device+'-subtotal.png'),animations:'disabled'});
    assert.match(await page.locator('.quote-box').innerText(),expected);await page.locator('#next-step').click();await page.locator('#next-step').click();await page.locator('[name="name"]').fill('Cliente QA fictício');await page.locator('[name="phone"]').fill('11900000999');await page.locator('[name="ack"]').check();
    const stage=page.locator('#ff-quote-journey');
    assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true,'orçamento inicia no modo de movimento reduzido');
    if(device==='mobile'){
     await page.emulateMedia({reducedMotion:'no-preference'});
     await page.evaluate(()=>{
      const trace=window.folderTrace={};
      const observer=new MutationObserver(()=>{
       const el=document.getElementById('ff-quote-journey');
       if(el){
        trace.start??=performance.now();
        for(const name of ['packed','complete','handoff'])if(el.classList.contains('is-'+name))trace[name]??=performance.now()-trace.start;
       }else if(trace.start!=null){trace.end=performance.now()-trace.start;observer.disconnect();}
      });
      observer.observe(document.body,{childList:true,attributes:true,attributeFilter:['class'],subtree:true});
     });
    }
    await page.locator('#next-step').click();
    if(device==='mobile'){
     await stage.waitFor({state:'visible',timeout:3500});
     assert.ok(await stage.locator('.ff-journey-visual').isVisible(),'a pasta deve aparecer no celular');
     const papers=await stage.locator('.ff-folder-paper').evaluateAll(nodes=>nodes.map(el=>el.getAnimations()[0]?.effect.getComputedTiming().endTime));
     assert.equal(papers.length,5);
     report.papers=papers;
     assert.ok(papers.every((end,i)=>end<1780&&(!i||end>papers[i-1])),JSON.stringify(papers));
     await page.waitForFunction(()=>performance.now()-window.folderTrace.start>850);
     await page.screenshot({path:resolve(output,'mobile-pasta.png')});
     await page.waitForFunction(()=>performance.now()-window.folderTrace.start>2500);
     assert.ok(await stage.locator('.ff-journey-ticket .ff-journey-confirm').isVisible());
     await page.screenshot({path:resolve(output,'mobile-comprovante.png')});
     await stage.waitFor({state:'detached',timeout:5000});
     const trace=await page.evaluate(()=>window.folderTrace);
     report.folder=trace;
     assert.ok(trace.packed<trace.complete&&trace.complete<trace.handoff&&trace.handoff<trace.end,JSON.stringify(trace));
     assert.ok(trace.end>=2950&&trace.end<3450,JSON.stringify(trace));
    }
    await page.locator('#ff-digital-receipt').waitFor({state:'visible',timeout:15000});
    await stage.waitFor({state:'detached',timeout:5000});
    assert.equal(await stage.count(),0,'animação deve ser removida após emissão do comprovante');
    assert.match(await page.locator('#ff-digital-receipt').innerText(),expected);
    assert.doesNotMatch(await page.locator('#ff-digital-receipt').innerText(),repeated);
    const link=await page.locator('#ff-digital-receipt .tracking-link').getAttribute('href');await page.goto(link,{waitUntil:'domcontentloaded'});await page.locator('.status-badge').waitFor({state:'visible'});assert.match(await page.locator('#tracking-content').innerText(),expected);
    assert.doesNotMatch(await page.locator('#tracking-content').innerText(),repeated);
   }else{assert.match(await page.locator('#form-error').innerText(),/suspensas/);}});
  await page.emulateMedia({reducedMotion:'reduce'});
  await scan('care',mode==='live'?'/atendimento/?plan=careFrequent':'/atendimento/?care=10-10&plan=careFrequent','[name="model"]',async()=>{if(mode!=='live')return;await page.locator('[name="model"]').fill('Compacto sintético');await page.locator('#next-step').click();await page.locator('[data-value="careFrequent"]').waitFor({state:'visible'});assert.match(await page.locator('.quote-box').innerText(),/259/);assert.match(await page.locator('.care-terms').innerText(),/1 Essencial \+ 1 Premium por mês/);});
  await scan('painel','/painel/','#access-form',async()=>{
   await page.locator('[name="key"]').fill(key);await page.locator('#access-form button[type="submit"]').click();await page.locator('.ff-overview-hero').waitFor({state:'visible',timeout:15000});
   const header=page.locator('.ff-panel-topbar');
   await header.evaluate(el=>{el.classList.add('is-retracted');});
   assert.notEqual(await header.evaluate(el=>getComputedStyle(el).transform),'none','header deve se recolher como no site oficial');
   await header.evaluate(el=>el.classList.remove('is-retracted'));
   if(device==='desktop'){
    const sidebar=await page.locator('.admin-sidebar').boundingBox(),top=await header.boundingBox();
    assert.ok(top.x>=sidebar.x+sidebar.width-1,'header não deve cobrir a marca lateral');
    assert.equal(await page.locator('.ff-sidebar-mark').isVisible(),true);
   }
   const nav=device==='mobile'?'.admin-mobile-nav':'.admin-nav';
   await page.locator(nav+' [data-tab="quotes"]').first().click();
   await page.locator('#filter-form input[name="q"]').waitFor({state:'visible'});
   assert.equal(await page.locator('#admin-search').isVisible(),false,'apenas a busca local deve aparecer em Pedidos');
   if(device==='mobile'){
    const queryBox=await page.locator('#filter-form input[name="q"]').boundingBox(),statusBox=await page.locator('#filter-form select[name="status"]').boundingBox();
    assert.ok(queryBox.width>=width-60&&statusBox.width>=180&&statusBox.y>queryBox.y,'busca completa e filtro sem truncar o status');
   }
   await page.locator('#filter-form input[name="q"]').fill('Cliente QA');
   await page.locator('#filter-form button[type="submit"]').click();
   await page.waitForFunction(()=>document.querySelector('#admin-view')?.getAttribute('aria-busy')!=='true');
   assert.equal(await page.locator('#filter-form input[name="q"]').inputValue(),'Cliente QA');
   await page.screenshot({path:resolve(output,device+'-painel-pedidos.png'),fullPage:true,animations:'disabled'});
   if(mode==='live'){
    const order=page.locator('#admin-view [data-quote]:visible').first();await order.waitFor({state:'visible'});
    await order.click();await page.locator('#admin-dialog .ff-quote-head').waitFor({state:'visible'});
    assert.equal(await page.locator('#admin-dialog .ff-quote-services').count(),0);
    assert.equal(await page.locator('#admin-dialog #quote-location').count(),0);
    for(const section of ['summary','service','customer','history']){
     await page.locator('#admin-dialog [data-order-section="'+section+'"]').click();
     await page.locator('#admin-dialog [data-quote-panel="'+section+'"]').waitFor({state:'visible'});
     if(section==='service'){
      assert.equal(await page.locator('#admin-dialog .ff-quote-quick #quote-edit').count(),1);
      assert.doesNotMatch(await page.locator('#admin-dialog').innerText(),/Ficha operacional|Editar atendimento/);
      const label=page.locator('#admin-dialog .ff-stage-track li:not(.is-current):not(.is-complete) span').first();
      if(await label.count())assert.equal(await label.evaluate(el=>getComputedStyle(el).color),'rgb(87, 89, 96)');
     }
     await page.screenshot({path:resolve(output,device+'-painel-pedido-'+section+'.png'),animations:'disabled'});
    }
    await page.locator('#admin-dialog .ff-order-back').click();
    await page.locator('#admin-dialog').waitFor({state:'hidden'});
   }
   async function goPanel(tab,ready){
    const button=page.locator(nav+' [data-tab="'+tab+'"]:visible').first();
    if(await button.count())await button.click();
    else{await page.locator('.admin-mobile-nav [data-action="more"]').click();await page.locator('#admin-more-menu [data-tab="'+tab+'"]').click();}
    await page.locator('.admin-shell[data-active="'+tab+'"]').waitFor({state:'attached'});
    await page.waitForFunction(()=>document.querySelector('#admin-view')?.getAttribute('aria-busy')!=='true');
    await page.locator(ready).first().waitFor({state:'visible'});
    assert.equal(await page.locator('.ff-panel-footer').count(),0);
    await page.screenshot({path:resolve(output,device+'-painel-'+tab+'.png'),fullPage:true,animations:'disabled'});
   }
   await goPanel('agenda','#agenda-form');
   assert.equal(await page.locator('#ops-capacity').count(),0);
   await goPanel('customers','#customers-form');
   await goPanel('subscriptions','#filter-form input[name="q"]');
   assert.doesNotMatch(await page.locator('#admin-view').innerText(),/Cadastrar Care/);
   await goPanel('plates','#filter-form input[name="q"]');
   assert.doesNotMatch(await page.locator('#admin-view').innerText(),/Cadastrar Care|Conferir e cadastrar/);
   await goPanel('settings','#business-settings');
   assert.equal(await page.locator('#ops-settings').count(),0);
   await goPanel('dashboard','.ff-overview-hero');
  });
  await context.close();
 }
}finally{
 await browser?.close();await mf.dispose();
 await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
}
assert.equal(report.failures.length,0,report.failures.join('\n'));
