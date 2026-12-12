import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {mountCarePlans} from '../dist/assets/care-plans.mjs';
import {plans} from '../dist/assets/catalog.mjs';
import {proposalPlans} from '../dist/assets/care-versioned.mjs';

test('Care mostra três cards em carrossel sem imagens, valores e links de ambos os catálogos',async()=>{
 for(const catalog of [plans,proposalPlans]){
  const dom=new JSDOM('<main><div id="plans"></div></main>');
  try{
   const host=dom.window.document.querySelector('#plans');
   mountCarePlans(host,{plans:catalog,money:n=>'R$ '+n,root:'/'});
   const cards=[...host.querySelectorAll('.care-pricing-card')];
   assert.equal(cards.length,3);
   assert.equal(host.querySelectorAll('[hidden]').length,0);
   assert.equal(host.querySelectorAll('[data-plan-index]').length,0);
   assert.equal(host.querySelectorAll('.care-pricing-premium').length,1);
   assert.equal(host.querySelectorAll('img,picture').length,0);
   assert.equal(host.querySelectorAll('[data-care-slide]').length,3);
   host.querySelector('[data-care-next]').click();
   assert.equal(host.querySelector('[data-care-slide="1"]').getAttribute('aria-current'),'true');
   host.querySelector('[data-care-prev]').click();
   assert.equal(host.querySelector('[data-care-slide="0"]').getAttribute('aria-current'),'true');
   for(const [i,card] of cards.entries()){
    const p=catalog[i];assert.equal(card.dataset.plan,p.id);
    assert.equal(card.querySelector('h3').textContent,p.name);
    assert.equal(card.querySelector('.care-price strong').textContent,'R$ '+p.price);
    assert.equal(card.querySelector('.care-description').textContent,p.description);
    assert.equal(card.querySelector('.care-interest').getAttribute('href'),'/atendimento/?'+(p.careVersion?'care=10-10&':'')+'plan='+p.id);
    assert.equal(card.querySelectorAll('img,picture').length,0);
    if(p.saving>0)assert.equal(card.querySelector('.care-facts dd').textContent,'R$ '+p.saving);
    else assert.equal(card.querySelector('.care-facts'),null);
   }
  }finally{dom.window.close();}
 }
 const css=await readFile('dist/assets/care-pricing.css','utf8');
 assert.match(css,/overflow-x:auto/);
 assert.match(css,/scroll-snap-type:x mandatory/);
 assert.match(css,/grid-auto-flow:column/);
 assert.match(css,/gap:32px/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(await readFile('dist/index.html','utf8'),/care-pricing\.css\?v=care19/);
});
