import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {mountCarePlans} from '../dist/assets/care-plans.mjs';
import {plans} from '../dist/assets/catalog.mjs';

test('Care apresenta os três planos em cards comparáveis com preços e contratação preservados',async()=>{
 const dom=new JSDOM('<main><div id="plans"></div></main>');
 try{
  const host=dom.window.document.querySelector('#plans');
  mountCarePlans(host,{plans,money:value=>'R$ '+value,root:'/'});
  const cards=[...host.querySelectorAll('.care-feature')];
  assert.equal(cards.length,3);
  assert.equal(host.querySelectorAll('.care-pricing-premium').length,1);
  assert.equal(host.querySelector('.care-pricing-premium').dataset.plan,'careFrequent');
  assert.equal(host.querySelectorAll('[hidden]').length,0);
  assert.equal(host.querySelectorAll('[data-plan-index]').length,0);
  for(const [i,card] of cards.entries()){
   const p=plans[i];
   assert.equal(card.dataset.plan,p.id);
   assert.equal(card.querySelector('h3').textContent,p.name);
   assert.equal(card.querySelector('.care-price strong').textContent,'R$ '+p.price);
   assert.equal(card.querySelector('.care-description').textContent,p.description);
   assert.equal(card.querySelector('.care-interest').getAttribute('href'),'/atendimento/?plan='+p.id);
   assert.equal(card.querySelector('.care-interest').getAttribute('aria-label'),'Escolher '+p.name);
   assert.equal(card.querySelectorAll('.care-pricing-benefits li').length,3);
   assert.match(card.querySelector('.care-pricing-benefits').textContent,new RegExp(p.visits+' visitas mensais'));
   assert.equal(card.querySelector('.care-facts dd').textContent,'R$ '+p.saving);
   assert.equal(card.querySelector('img').getAttribute('loading'),'lazy');
  }
  const html=await readFile('dist/index.html','utf8');
  const css=await readFile('dist/assets/care-pricing.css','utf8');
  assert.ok(html.includes('assets/care-pricing.css'));
  assert.ok(html.includes('id="react-velocity"'));
  assert.match(css,/repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css,/@container \(min-width:1008px\)/);
  assert.match(css,/gap:clamp\(48px,4.2cqi,56px\)/);
  assert.match(css,/grid-template-columns:minmax\(0,1fr\);align-items:stretch;gap:32px/);
  assert.match(css,/padding:24px;border-radius:20px/);
  assert.match(css,/prefers-reduced-motion/);
 }finally{dom.window.close();}
});
