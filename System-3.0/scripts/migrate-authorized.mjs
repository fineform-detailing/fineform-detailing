import {wrangler} from './cloudflare.mjs';
import {authorizePhase} from './release-authorize.mjs';
try{await authorizePhase(['migrate']);wrangler(['d1','migrations','apply','DB','--remote']);console.log('Migrações executadas; Worker continua em manutenção.');}catch(error){console.error(error.message);process.exitCode=1;}
