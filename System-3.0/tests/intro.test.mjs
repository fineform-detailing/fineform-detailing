import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {JSDOM} from 'jsdom';import {INTRO,introMode} from '../src/intro/config.mjs';const origin='https://fine-form.test',shell=await readFile('src/intro/shell.html','utf8'),source=await readFile('src/intro/index.mjs','utf8');
test('Logo em cada abertura de cada site, respeitando acessibilidade',()=>{const base={location:new URL(origin),reduced:false,paused:false,seen:null,navigationType:'navigate',saveData:false};assert.equal(introMode(base),'first');for(const path of ['/links/','/painel/','/admin/'])assert.equal(introMode({...base,location:new URL(origin+path)}),'first');for(const path of ['/atendimento/','/acompanhar/','/assinatura/','/avaliar/','/financeiro/'])assert.equal(introMode({...base,location:new URL(origin+path)}),null);for(const o of [{reduced:true},{paused:true},{saveData:true},{navigationType:'back_forward'}])assert.equal(introMode({...base,...o}),null);for(const o of [{seen:'1'},{navigationType:'reload'},{location:new URL(origin+'/?pedido=x')},{location:new URL(origin+'/#cuidados')}])assert.equal(introMode({...base,...o}),'first');assert.equal(INTRO.activeDeadline,2375)});
test('shell usa símbolo original sem botões de áudio ou saída',()=>{const dom=new JSDOM(shell);try{assert.ok(dom.window.document.querySelector('[data-drive-mark] svg path'));assert.equal(dom.window.document.querySelector('[data-intro-skip],[data-drive-sound],.ff-drive-fallback'),null);assert.equal(dom.window.document.querySelectorAll('svg').length,1);assert.ok(dom.window.document.querySelector('[data-drive-smoke]'));new Function(source)}finally{dom.window.close()}});
test('aplicativos referenciam o loader local, sem CDN',async()=>{for(const page of ['','atendimento/','links/','painel/','acompanhar/','assinatura/','avaliar/','financeiro/']){const html=await readFile('dist/'+page+'index.html','utf8');assert.ok(html.includes('/assets/intro-loader.mjs?v='));assert.ok(html.includes('id="ff-intro"'))}const js=await readFile('dist/assets/intro-loader.mjs','utf8');const css=await readFile('dist/assets/intro-loader.css','utf8');assert.match(css,/2\.375s/);assert.doesNotMatch(js,/canvas\.getContext/);assert.doesNotMatch(js,/WebGLRenderer|ff-drive-three|gsap|import\(/);assert.ok(!js.includes('cdn.jsdelivr.net'))});
test('foto da capa tem identidade própria e é servida localmente', async () => {
  const html = await readFile('dist/index.html', 'utf8');
  const dom = new JSDOM(html);
  try {
    const src = dom.window.document.querySelector('.hero-image img').getAttribute('src');
    assert.equal(src,'assets/fineform-applicator.webp');
    assert.ok(!src.startsWith('http'));
    assert.ok((await readFile('dist/' + src)).byteLength > 2000, 'imagem deve estar incluída nos assets locais');
    for (const galleryImage of ['fineform-polish.webp','fineform-interior.webp','fineform-wheels.webp','fineform-facade.webp']) {
      assert.ok(!src.endsWith(galleryImage), 'capa não pode repetir fotos de outras seções');
    }
  } finally {dom.window.close();}
});
