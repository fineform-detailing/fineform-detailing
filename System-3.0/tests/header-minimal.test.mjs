import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('o cabeçalho centraliza só o nome original entre o menu e as notificações',()=>{
 const app=read('../dist/assets/app.mjs');
 const css=read('../dist/assets/studio.css');
 const logo=readFileSync(new URL('../dist/assets/fine-form-header.png',import.meta.url));
 assert.match(app,/class="brand ff-header-mark"/);
 assert.match(app,/class="ff-wordmark"><img [^>]*fine-form-header\.png/);
 assert.match(css,/\.ff-wordmark\{[^}]*aspect-ratio:271\/39;overflow:hidden/);
 assert.doesNotMatch(app,/class="brand-title">FINE FORM/);
 assert.match(app,/class="ff-header-menu"/);
 assert.match(app,/aria-expanded="false" aria-controls="main-nav"/);
 assert.match(css,/grid-template-columns:1fr auto 1fr/);
 assert.match(app,/aria-controls="ff-notifications" aria-label="Notificações"/);
 assert.match(app,/class="ff-header-alerts"/);
 assert.match(css,/background:transparent;border:0;border-radius:0/);
 assert.match(css,/\.nav-links\.open\{display:flex\}/);
 assert.equal(logo.readUInt32BE(16),384);
 assert.equal(logo.readUInt32BE(20),81);
});
test('Logo mantém o header separado e a transição branca',()=>{
 const css=read('../src/intro/intro.css');
 assert.match(css,/ff-logo-fade 2\.375s/);
 assert.match(css,/\.ff-drive-white/);
 const html=read('../dist/index.html');
 assert.match(html,/id="ff-intro"/);
});
