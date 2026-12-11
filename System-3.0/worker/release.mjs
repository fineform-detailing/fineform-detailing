import {isLocal} from './security.mjs';
import {fail} from './domain.mjs';
import {VERSION,CATALOG} from '../dist/assets/commercial-10-10.mjs';
import {CARE_VERSION} from '../dist/assets/care-versioned.mjs';
export const RELEASE='2026-12-10-fine-form-10-10';
export function releaseMode(req,env){
 const mode=env.FF_RELEASE_MODE;
 if(['live','hold','maintenance'].includes(mode))return mode;
 // Never expose the experimental policy by query string on a public production URL.
 if(isLocal(req)&&(mode===undefined||mode==='preview'))return 'preview';
 // An explicitly configured, reserved test hostname supports realistic HTTPS/MFA fixtures.
 // Remote preview resources must use live/hold with a separately verified isolated binding.
 if(mode==='preview'&&typeof env.FF_PREVIEW_HOST==='string'&&env.FF_PREVIEW_HOST.endsWith('.test')&&new URL(req.url).hostname===env.FF_PREVIEW_HOST)return 'preview';
 return 'hold';
}
export function allowNewQuote(req,env,body){
 const mode=releaseMode(req,env);
 if(mode==='hold'||mode==='maintenance')fail(503,'Novas solicitações temporariamente indisponíveis. Seus pedidos e contratos existentes permanecem disponíveis.');
 if(mode==='live'){
  if(body?.careVersion===CARE_VERSION&&body.mode==='plan'&&body.catalogVersion===undefined)return;
  if(body?.catalogVersion!==VERSION||body.mode!=='guidance'||body.careVersion!==undefined)fail(409,'O catálogo foi atualizado. Reabra o orçamento para conferir os preços atuais.');
  if(Array.isArray(body.proposalIds)&&body.proposalIds.some(id=>Object.hasOwn(CATALOG,id)&&CATALOG[id].status!=='proposed'))fail(400,'Este serviço ainda depende de validação técnica e não está disponível para contratação.');
 }
}
export function allowManualContract(req,env,body){
 if(releaseMode(req,env)==='maintenance')fail(503,'Manutenção temporária.');
 if(body.quoteId)return; // already accepted historical requests are honored, also during hold
 const mode=releaseMode(req,env);
 if(mode==='hold')fail(503,'Novas assinaturas temporariamente suspensas.');
 if(mode==='live'&&body.careVersion!==CARE_VERSION)fail(409,'Para uma nova assinatura, use o Care 2.0. Contratos anteriores continuam com suas condições originais.');
}
