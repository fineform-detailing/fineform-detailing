import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('menu à esquerda e sino à direita, sem marca central',()=>{
 const app=read('../dist/assets/app.mjs');
 const css=read('../dist/assets/studio.css');
 const bar=app.slice(app.indexOf('function mountCustomerHeader'),app.indexOf('const footer='));
 assert.doesNotMatch(bar,/ff-wordmark|ff-header-mark|fine-form-header\.png|<img/);
 assert.match(bar,/class="ff-header-menu"[\s\S]*class="ff-header-alerts"/);
 assert.match(bar,/aria-expanded="false" aria-controls="main-nav"/);
 assert.match(bar,/aria-controls="ff-notifications" aria-label="Notificações"/);
 assert.match(css,/\.ff-topbar\{[^}]*grid-template-columns:1fr 1fr/);
 assert.match(css,/\.ff-topbar\.is-retracted\{[^}]*pointer-events:none/);
 assert.match(css,/\.nav-links\.open\{display:flex\}/);
});
test('Logo mantém o header separado e a transição branca',()=>{
 const css=read('../src/intro/intro.css');
 assert.match(css,/ff-logo-fade 2\.375s/);
 assert.match(css,/\.ff-drive-white/);
 const html=read('../dist/index.html');
 assert.match(html,/id="ff-intro"/);
});
