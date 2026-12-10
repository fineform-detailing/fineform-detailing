import {wrangler} from './cloudflare.mjs';
import {authorizePhase} from './release-authorize.mjs';
try{
 const {phase,sha}=await authorizePhase(['freeze','hold','live']);
 const mode=phase==='freeze'?'maintenance':phase;
 await import('./build.mjs');
 wrangler(['deploy','--var','FF_RELEASE_MODE:'+mode,'--var','FF_RELEASE_SHA:'+sha]);
 console.log('Fase '+phase+' executada. Confirme estado e propagação antes do próximo passo.');
}catch(error){console.error(error.message);process.exitCode=1;}
