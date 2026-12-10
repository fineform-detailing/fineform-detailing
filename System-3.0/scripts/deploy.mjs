import {databaseReady,wrangler,config} from './cloudflare.mjs';
import {execFileSync} from 'node:child_process';
// Separate migration and deployment. This guard is a safety interlock, not an authorization system.
try{
 const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const branch=execFileSync('git',['rev-parse','--abbrev-ref','HEAD'],{encoding:'utf8'}).trim();
 if(process.env.FF_RELEASE_AUTHORIZED_SHA!==sha||!(branch==='main'||(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REF==='refs/heads/main'))||!process.env.FF_BACKUP_REFERENCE)throw Error('Publicação bloqueada: exige main, SHA autorizado e referência de backup verificado.');
 if(!databaseReady())throw Error('Banco não configurado.');
 const mode=process.env.FF_DEPLOY_MODE;
 if(!['hold','live'].includes(mode))throw Error('Informe FF_DEPLOY_MODE hold ou live.');
 await import('./build.mjs');
 // Migration is a separately authorized step; never run it implicitly here.
 wrangler(['deploy','--var','FF_RELEASE_MODE:'+mode]);
 console.log('Worker publicado no modo '+mode+'. Confira /api/health e os fluxos autorizados.');
}catch(error){console.error(error.message);process.exitCode=1;}
