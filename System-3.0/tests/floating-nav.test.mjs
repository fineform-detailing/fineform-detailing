import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import {mountFloatingNav} from '../dist/assets/floating-nav.mjs';

function setup(page = 'home') {
  const dom = new JSDOM(`<body data-page="${page}"><main id="conteudo"><section id="cuidados"></section><section id="care"></section><input aria-label="Modelo"></main><footer data-footer></footer></body>`, {url: `https://fineform.test/${page === 'home' ? '' : 'atendimento/'}`, pretendToBeVisual: true});
  const {window} = dom;
  let scroll = 0, nextFrame;
  window.requestAnimationFrame = callback => {nextFrame = callback; return 1;};
  window.document.getElementById('cuidados').getBoundingClientRect = () => ({top: 900 - scroll, bottom: 1800 - scroll});
  window.document.getElementById('care').getBoundingClientRect = () => ({top: 2200 - scroll, bottom: 3200 - scroll});
  const nav = mountFloatingNav({window, root: page === 'home' ? './' : '../'});
  return {window, nav, scrollTo(value) {scroll = value; window.dispatchEvent(new window.Event('scroll')); nextFrame?.();}};
}

test('barra acompanha a seção visível, inclusive ao voltar ao início', () => {
  const {window, nav, scrollTo} = setup();
  const current = () => nav.querySelector('[aria-current]')?.dataset.dock;
  assert.equal(current(), 'home');
  scrollTo(1000); assert.equal(current(), 'care');
  scrollTo(2300); assert.equal(current(), 'plans');
  scrollTo(3400); assert.equal(current(), undefined);
  scrollTo(0); assert.equal(current(), 'home');
  assert.equal(nav.querySelector('[data-dock="home"]').hash, '#conteudo');
  window.close();
});

test('atalhos resolvem a partir de páginas internas e orçamento mantém a etapa atual', () => {
  const {window, nav} = setup('booking');
  const link = key => nav.querySelector(`[data-dock="${key}"]`);
  assert.equal(link('home').href, 'https://fineform.test/');
  assert.equal(link('care').href, 'https://fineform.test/#cuidados');
  assert.equal(link('quote').href, 'https://fineform.test/atendimento/#conteudo');
  assert.equal(link('orders').href, 'https://fineform.test/acompanhar/');
  assert.equal(link('quote').getAttribute('aria-current'), 'page');
  assert.equal(nav.parentElement.matches('[data-footer]'), true);
  mountFloatingNav({window});
  assert.equal(window.document.querySelectorAll('.ff-dock').length, 1);
  window.close();
});

test('barra libera espaço ao digitar no celular e retorna ao sair do campo', async () => {
  const {window, nav} = setup('booking');
  window.innerWidth = 390;
  const input = window.document.querySelector('input');
  input.focus(); assert.equal(nav.classList.contains('ff-dock-keyboard'), true);
  input.blur(); await Promise.resolve();
  assert.equal(nav.classList.contains('ff-dock-keyboard'), false);
  window.close();
});

test('cinco atalhos preservam seleção e acesso por teclado durante a rolagem',()=>{
 const {window, nav, scrollTo} = setup();
 const css = readFileSync(new URL('../dist/assets/studio.css', import.meta.url), 'utf8');
 const links=[...nav.querySelectorAll('.ff-dock-link')];
 const dot=nav.querySelector('.ff-dock-indicator');
 assert.deepEqual(links.map(x=>x.dataset.dock),['home','care','quote','plans','orders']);
 assert.ok(links.every(x=>x.querySelector('svg') && x.getAttribute('aria-label')));
 assert.match(css,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/\.ff-dock\.is-scrolling\{[^}]*translateY\([^}]*pointer-events:none/);
 for(const [y,name,position] of [[0,'home',0],[1000,'care',100],[2300,'plans',300],[0,'home',0]]) {
  window.scrollY=y;
  scrollTo(y);
  assert.equal(nav.dataset.active,name);
  assert.equal(nav.querySelectorAll('[aria-current]').length,1);
  assert.equal(dot.style.transform,'translateX('+position+'%)');
  assert.equal(dot.hidden,false);
  assert.ok(links.every(link=>link.tabIndex===0));
 }
 scrollTo(3400);
 assert.equal(dot.hidden,true);
 window.close();
});

test('na página inicial a navegação preserva a URL do catálogo sem recarregar',()=>{
 const {window,nav}=setup();
 window.history.replaceState(null,'','/?catalog=10-10');
 const care=nav.querySelector('[data-dock="care"]');
 assert.equal(care.href,'https://fineform.test/?catalog=10-10#cuidados');
 care.click();
 assert.equal(nav.dataset.active,'care');
 assert.equal(care.getAttribute('aria-current'),'location');
 assert.ok(care.classList.contains('is-selected'));
 window.close();
});

test('o botão central permanece no orçamento e o último atalho identifica pedidos',()=>{
 for (const [page,key] of [['booking','quote'],['tracking','orders']]) {
  const {window,nav}=setup(page);
  assert.equal(nav.querySelector('[aria-current]').dataset.dock,key);
  assert.equal(nav.querySelector('.ff-dock-indicator').hidden,page==='booking');
  assert.equal(nav.querySelector('.ff-dock-primary').getAttribute('aria-label'),'Orçar atendimento');
  window.close();
 }
});

test('Cuidados recebe destaque mesmo quando a seção Care aparece antes no documento', () => {
 const {window,nav,scrollTo}=setup('home');
 window.document.querySelector('#care').getBoundingClientRect=()=>({top:200-1000,bottom:600-1000});
 window.document.querySelector('#cuidados').getBoundingClientRect=()=>({top:900-1000,bottom:1800-1000});
 scrollTo(1000);
 assert.equal(nav.dataset.active,'care');
 assert.equal(nav.querySelector('[aria-current]').dataset.dock,'care');
 window.close();
});
test('avaliação tem navegação própria e nunca monta o dock sobre os campos',()=>{const {window,nav}=setup('review');assert.equal(nav,undefined);assert.equal(window.document.querySelector('.ff-dock'),null);assert.equal(window.document.body.classList.contains('has-ff-dock'),false);window.close();});

test('barra volta na pausa inclusive nas páginas internas e ao receber foco',()=>{
 for (const page of ['home','booking','tracking']) {
  const {window,nav,scrollTo}=setup(page);
  const timers=new Map();
  let id=0;
  window.setTimeout=fn=>{timers.set(++id,fn);return id;};
  window.clearTimeout=key=>timers.delete(key);
  const moving=()=>nav.classList.contains('is-scrolling');
  scrollTo(120);
  assert.equal(moving(),true);
  const first=id;
  scrollTo(85);
  assert.equal(timers.has(first),false);
  assert.equal(moving(),true);
  timers.get(id)();
  assert.equal(moving(),false);
  scrollTo(240);
  nav.querySelector('a').focus();
  assert.equal(moving(),false);
  scrollTo(340);
  window.dispatchEvent(new window.Event('pageshow'));
  assert.equal(moving(),false);
  window.close();
 }
});
