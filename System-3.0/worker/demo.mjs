import app,{LiveUpdates} from './index.mjs';
export {LiveUpdates};
// Public, read-only visual demonstration. Never use this entry point for the live site.
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
export default {async fetch(req,env,ctx){
 const url=new URL(req.url);
 if(env.FF_DEMO!=='true'||url.hostname!=='fine-form-demo-1010.fineformcare.workers.dev')return new Response('Ambiente isolado indisponível.',{status:403,headers});
 if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /\n',{headers:{...headers,'Content-Type':'text/plain'}});
 if(!['GET','HEAD'].includes(req.method)||/^\/api\/(admin|finance|subscriptions|quotes|reviews\/|live|plates|notifications|auth)(\/|$)/.test(url.pathname)||/^\/(painel|financeiro|assinatura|avaliar)(\/|$)/.test(url.pathname))return new Response(JSON.stringify({error:'Demonstração visual. Nenhum cadastro, pedido, pagamento ou dado real será processado.'}),{status:403,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
 if(url.pathname.startsWith('/api/')&&!['/api/health','/api/business','/api/reviews','/api/public/business','/api/public/reviews'].includes(url.pathname))return new Response(JSON.stringify({error:'Recurso indisponível na demonstração visual.'}),{status:403,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
 const response=await app.fetch(req,env,ctx);
 const h=new Headers(response.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);
 if(response.ok&&req.method==='GET'&&h.get('Content-Type')?.includes('text/html')){
  h.delete('Content-Length');h.delete('ETag');
  return new HTMLRewriter().on('head',{element(el){el.append('<meta name="ff-demo" content="true">',{html:true});}}).on('body',{element(el){el.prepend('<div role="note" style="position:relative;z-index:9999;background:#f59e0b;color:#111;padding:8px;text-align:center;font:600 13px system-ui">DEMONSTRAÇÃO • Pedidos fictícios, sem envio real.</div>',{html:true});}}).on('a[href]',{element(el){const href=el.getAttribute('href')||'';if(/^(https?:|mailto:|tel:|whatsapp:|\/\/)/i.test(href)&&!href.startsWith(url.origin+'/')){el.removeAttribute('href');el.setAttribute('aria-disabled','true');}}}).transform(new Response(response.body,{status:response.status,headers:h}));
 }
 return new Response(response.body,{status:response.status,headers:h});
}};