# Homologação Fine Form 10/10 — etapa 08
Status: em execução. Não autoriza publicação.
- Branch `reformulacao/10-10-20261210`, PR #22 em rascunho. Produção, secrets e banco remoto não acessados nem alterados.
- CI: testes unitários/integração, build e verificação de assets, auditoria integral de dependências, Chromium em mobile e desktop, axe WCAG 2.1 A/AA, métricas locais e screenshots com dados sintéticos, exercício de backup/restauração de D1 local.
- O backup local usa persistência física do Miniflare com instância encerrada, não equivale a um backup D1 remoto nem à recuperação de produção. Antes do lançamento, criar e verificar backup remoto com autorização, ensaiar importação em D1 separado e comparar contratos reais em ambiente sanitizado.
- Bloqueios comerciais: tabela e termos de Care/Rewards, preços de portes M/G/GG do Care, tempos, custos, políticas de cancelamento/estorno, consentimento de Passport, disponibilidade PPF. Ativar controles operacionais apenas depois de reconciliar a agenda.
- Não mesclar: a main dispara deploy. O workflow de deploy manual fica restrito à main. Aprovação final exige decisão explícita do proprietário, evidências de CI e plano de retorno compatível com migrações aditivas. Não executar `db:remote` nesta etapa.

## Evidências intermediárias
- CI #314: 306/306 e restauração local aprovadas; runner Ubuntu 26.04 incompatível com Playwright, fixado em 24.04.
- CI #315 e #316: identificados e corrigidos contraste, nomes de botões e seletor do catálogo; mudança para Miniflare 5 rejeitada por incompatibilidade da API de testes; tentativa de overrides duplicados rejeitada por auditoria Sharp.
- CI #317: navegador Chromium aprovado nas 10 combinações de tela/página, sem violações axe detectadas ou erro JS; métricas locais DOMContentLoaded 110–217 ms; [capturas e relatório](https://github.com/fineform-detailing/fineform-detailing/actions/runs/48584550683/artifacts/16422248814). Candidato de dependências com Miniflare 4, Wrangler 4.173.0 e overrides revisados: 0 vulnerabilidades; 305/306 testes, falha em teste estático com recorte anterior à função alvo. Corrigido o recorte preservando as asserções. Lockfile gerado pelo npm no runner e reconstruído por delta verificado; nova execução obrigatória com npm ci e auditoria completa.
