# Fine Form 3.0 — Especificação de reformulação 10/10
Data: 2026-12-10. Status: proposta técnica consolidada, em homologação; **não publicar** antes dos gates finais.
## 1. Objetivo e invariantes
Estúdio de estética automotiva premium acessível: detalhamento, proteção e conservação. Essencial conquista e conserva; Premium é o atendimento de assinatura; correção, proteção e interior atendem necessidades específicas; Care fideliza. Preservar logotipo original, paleta existente, tipografia, layout responsivo, navegação, acessibilidade, rotas, tracking, avaliações, notificações, cadastro de placas, painel, financeiro, exportações, backups, segurança e privacidade. Não redesenhar a identidade nem substituir funcionalidades sem necessidade.
## 2. Auditoria do sistema atual
- `dist/assets/catalog.mjs` é compartilhado entre frontend e worker; valores/normalização são usados em `booking.mjs`, `domain.mjs`, `quotes.mjs`, portal e admin. Não duplicar regras entre clientes e servidor.
- `polishMedium` e alias correction são legados, já ocultos na oferta pública; ainda há testes e validação de servidor que aceitam o legado. Bloquear novas solicitações, preservar snapshots e leitura de registros anteriores.
- `quotes.mjs` armazena selection_json, budget_json e total_cents; `store.mjs` lê snapshots. Não recalcular históricos; congelar versão, porte, valores e escopo na aceitação.
- `subscriptions.mjs` cria/renova ciclos com preço/quota do catálogo vigente; apenas ciclos já gravados são snapshots. Migrar assinatura para versão imutável contratada ANTES de ativar novos preços. Manter placa, token, ciclos, saldo e histórico.
- `loyalty.mjs` atribui um ponto por pedido entregue elegível; visita Care sem pedido não pontua. Unificar fonte de eventos de atendimento e deduplicar visitas com pedido.
- `security-quality.yml` executa npm ci, audit, testes e build em PR; `deploy-finance.yml` publica Worker e aplica migrações remotas a cada push elegível na main. **Não mesclar PR até aprovação explícita de publicação.**
## 3. Catálogo comercial proposto
Categorias públicas em português: Lavagem e detalhamento; Estética interna; Correção de pintura; Proteção e tratamentos; Motocicletas; Fine Form Care. Classes existentes podem permanecer como metadados internos transitórios.
| Serviço | Preço inicial BRL | Estado |
|---|---:|---|
| Essencial | 89 | previsto |
| Premium | 399 | previsto |
| Moto Premium | 149 | previsto |
| Hidratação de couro | 69 | previsto |
| Higienização de bancos de tecido | 249 | previsto |
| Higienização de carpete e porta-malas | 159 | previsto |
| Higienização interna completa | 499 | validar capacidade/secagem |
| Impermeabilização de tecidos | 249 | validar produto e processo |
| Polimento de realce | 390 | previsto |
| Polimento Premium | 890 | previsto |
| Revitalização de plásticos externos | 69 (moto 49) | previsto |
| Vitrificação de plásticos externos | 199 (moto 139) | previsto |
| Descontaminação de rodas | 59 (moto 49) | previsto |
| Descontaminação de pintura | 119 | previsto |
| Tratamento completo dos vidros | 179 | previsto |
| Vitrificação de pintura com realce | 1290 | previsto |
| Vitrificação com Polimento Premium | 1790 | previsto |
| Manutenção cerâmica | 129 | previsto |
| Revisão cerâmica semestral | 189 | previsto |
| Polimento Premium Moto | 339 | previsto |
| Vitrificação de pintura Moto | sob avaliação | validar |
| PPF Contact, Select, Front, Full e Moto | sob orçamento | futuro, não contratável |
Excluir novos pedidos de polimento médio/localizado; não ofertar restauração de faróis, lavagem de motor ou novos serviços mecânicos.
Preços por porte P/M/G/GG para Essencial: 89/99/119/139; Premium: 399/449/499/549. Confirmar manualmente porte e condição, sem inferência obrigatória por marca ou placa. Preços dos demais serviços são referências iniciais; porte/complexidade adicionais exigem orçamento confirmado. Não publicar tabela como definitiva até cronometragem, custo real e aprovação comercial.
## 4. Escopo técnico
Essencial: pré-lavagem segura, lavagem manual, rodas e pneus acessíveis, secagem, aspiração de bancos/carpete/tapetes, limpeza de manutenção do painel/console/portas/vidros. Sem cera, proteção avançada, extração ou detalhamento minucioso.
Premium: inspeção; pneus, rodas, caixas de roda acessíveis, pretinho nas laterais; pré-lavagem e lavagem manual; frestas, emblemas, maçanetas, grades, vãos, secagem com microfibra e ar; cera/selante de longa duração compatível; descontaminação de manutenção dos vidros e SiO3 externo quando compatível; aspiração, bancos, cintos e teto superficiais, painel superior/frontal, console, portas, saídas de ar, carpete, tapetes e porta-malas vazio; pincéis e microfibras específicas; proteção de plásticos externos/internos, hidratação de couro compatível, antiembaçante interno (Antiflog), perfume Sweet opcional; inspeção, orientações, brinde. Não inclui extração profunda, polimento corretivo, remoção intensiva de marcas d'água, desmontagem ou vitrificação. Não prometer meses de limpeza; durabilidade de proteção depende de produto, preparo e manutenção. Confirmar estoque Dub Boyz e referências SiO3, Antiflog, Sweet, cera e instruções do fabricante; não trocar marca automaticamente. Não aplicar produtos escorregadios em superfícies de controle.
Higienização completa: extração de tecidos acessíveis, carpete, tapetes e porta-malas, detalhe/proteção interna, secagem; sem desmontagem. Impermeabilização depende de limpeza, secagem, compatibilidade, ventilação e cura.
Polimento: realce uma etapa; Premium corte/refino/lustro conforme teste e espessura. Não garantir percentual de remoção. Vitrificação inclui realce; coating substitui cera. Manutenção/revisão sem abrasivos, conforme revestimento existente. Cortesia de primeira Essencial pós-vitrificação permanece conforme produto/agenda.
Moto: detalhamento seguro de áreas acessíveis, sem motor/chassi/transmissão/desmontagem e sem pretinho de pneus ou acabamentos escorregadios.
PPF: liberar por etapa somente após curso, fornecedores, compatibilidade, ambiente, testes, garantia e aceite do responsável; nenhum preço ou disponibilidade fictícios.
## 5. Motor de preços (centavos; versão imutável)
Servidor é autoridade. Receber IDs, versão e porte; rejeitar IDs incompatíveis, legados, desativados, porte inválido e payload adulterado. Nunca aceitar total enviado pelo cliente. Emitir linhas, inclusões, créditos, versão e sinal de avaliação manual; mesma saída em frontend/backend. Não empilhar duas correções, revisão+manutenção, nova vitrificação+manutenção antiga, cera+revestimento incompatível. Não cobrar hidratação superficial ou revitalização simples já inclusas na Premium. Cristalização de manutenção incluída não equivale à remoção intensiva de marcas d'água; complemento depende de avaliação. Vitrificação plástica substitui proteção simples. Crédito por etapa compartilhada só se tabela validada; bloquear confirmação automática se necessário. Propostas pendentes de validação: Premium+interior completo 399+499-99=799; não aplicar crédito 99 automaticamente sem validação. Polimento realce+coating=1290 e Premium+coating=1790, independente da ordem. Manutenção e revisão já incluem Essencial; impedir duplicidade. Preservar orçamentos e preços aceitos antes do corte.
## 6. Care versionado
Planos legados: manter preços/quotas do contrato e termos originais (229: 1 Premium+1 Essencial; 309: 1 Premium+2 Essenciais; 159: 2 Moto Premium). A Premium legada tem escopo original. Não migrar silenciosamente para Premium nova.
Novos planos P: Care Essencial 169/2 Essenciais; Care Premium 259/2 visitas, a cada terceira mensalidade paga elegível uma das duas visitas vira Premium (1 Essencial+1 Premium no terceiro ciclo); Care Moto 279/2 Moto Premium. Em 3 ciclos Care Premium: 5 Essenciais+1 Premium=844 avulso; 777 no plano; economia 67. Porte M/G/GG: preços a validar, não cobrar preço P automaticamente. Versão/escopo/preço/porte/quotas imutáveis por contrato. Migração aditiva: mapear cada contrato legado com último ciclo confirmado e acordo original; divergências exigem revisão manual, sem reatribuir pagamentos. Contagem de mensalidades por transação confirmada única; impedir dupla renovação, dupla reserva e dupla concessão. Definir pausa, cancelamento, expiração, transferência (não), eventual reembolso e tratamento de upgrade não usado nos termos antes de ativar. Validar capacidade dos meses com Premium, não somente média.
## 7. Rewards, indicações, Passport, experiência
Rewards proposto: 1 ponto por atendimento pago concluído (avulso ou Care), sem duplicar pedido/visita, compra do plano não pontua, resgate gratuito não pontua; 10 pontos = crédito 30 BRL, sujeito à margem e regras. Preservar cartões emitidos e seus prêmios. Indicação: primeiro serviço elegível a partir de 249 BRL, benefício 10 ao indicado, crédito 20 ao indicador após conclusão/pagamento; evitar autoindicação, abuso, reversão/refundo duplicado e acúmulo indevido. Regras de validade, elegibilidade e transparência a aprovar.
Passport por veículo: snapshots, produto/lote opcional, data, fotos autorizadas, orientação, garantia quando aplicável, próximas avaliações. Autenticação/autorização por veículo; nunca placa como senha; tokens revogáveis, minimização e exclusão/exportação conforme política existente. Sem PII em logs ou fixtures. Usar tracking/portal existente, não criar login duplicado. Brinde Premium com custo alocado; check-in, checklist específico, controle de qualidade, entrega e pós-venda; lembretes opcionais com opt-out. Preservar avaliações, notificações e preferências existentes.
## 8. Dados e implementação por PRs
A. Módulo comercial de referência isolado e testes (esta branch). B. Integrar catálogo, cards, booking, resumo, admin, validação server e compatibilidade histórica; C. Migrações aditivas de contratos versionados, ciclos, eventos de fidelidade, idempotência, snapshots e testes de dados legados; D. Passport, qualidade, agenda e custos, com autorização, consentimento e backups; E. Homologação, acessibilidade, mobile, segurança, desempenho, rollback e aprovação.
Não modificar migrações existentes, não excluir tabelas/linhas, não expor dados pessoais. Novas migrações somente após teste com cópia sanitizada e backup verificado; recursos novos inicialmente desativados. Não criar integração pública que dependa de preço não aprovado.
## 9. Aceite e testes obrigatórios
- Catálogo/combinações: quatro portes, cálculo em centavos, ordens coating/polimento, bloqueios, extras incluídos e crédito validado, status PPF, rejeição de legado ativo, preço adulterado, veículo incompatível.
- Histórico: snapshots de pedido antigos e contratos 229/309/159 sem alteração; renovação pelo contrato; exportação e restauração; nenhuma regressão de placa/token.
- Care: ciclos 1/2/3, pagamento confirmado único, reservas concorrentes, pausa/cancelamento, escopo antigo vs novo, capacidade no mês da Premium.
- Rewards: pedido/visita equivalentes pontuam uma vez; resgate único; preservação de cartão existente; indicação e reversão.
- Segurança: autenticação, CSRF, acesso a veículo alheio, rate limit, privacidade, tokens e upload seguro de fotos; regressão do financeiro, tracking e notificações.
- UI: mobile/desktop, foco, teclado, contraste, textos e preços coerentes, sem alterar logotipo; testes de ida/volta do orçamento.
- CI: npm ci, npm run audit:deps, npm test, npm run build, node scripts/verify-build-assets.mjs; npm run check (dry-run) em ambiente adequado; testes de integração D1 local e homologação em recursos isolados, nunca produção.
## 10. Gates de publicação
1. Aprovação de tabela, protocolos, produtos, custos/tempos e termos Care/Rewards; 2. Código integrado e testes completos verdes; 3. Backup/restore testado, migrações aditivas e validação de contratos; 4. Homologação em ambiente isolado, validação do dono; 5. autorização explícita de merge/deploy. Rollback de Worker/assets sem apagar dados; migrações compatíveis com versão anterior, flag de desativação para novas ofertas. Manter deploy automático da main como risco explícito: não mesclar antes do gate.
## 11. Critérios 10/10
Metas, não garantias: escopo claro, zero cobrança duplicada e conflito de agenda, checklist em 100% dos atendimentos elegíveis, 95% de entregas no prazo/satisfação, avaliação ≥4,8/5, retrabalho ≤2%, margem alvo 25–35% validada, retorno e conversão ≥50% e recorrência 20–30% quando a capacidade comportar. Medir antes de declarar a nota.

## 12. Etapa 04 — integração versionada em homologação
- Acesso no ambiente isolado: `/?catalog=10-10#cuidados` e `/atendimento/?catalog=10-10&vehicle=car&service=premium`. A home vigente permanece como padrão até aprovação e migração Care; link da proposta na home em desenvolvimento. Nenhuma publicação autorizada.
- Motor canônico em `dist/assets/commercial-10-10.mjs`; compatibilidade de importação em proposals; adapter compartilhado `commercial-preview.mjs`. O assistente, API, comprovante, acompanhamento e painel utilizam a mesma versão e orçamento calculado no servidor.
- Nova solicitação é registrada como orientação, com subtotal estimado, snapshot de versão, porte, linhas, inclusões e motivos de análise. O administrador deve confirmar o valor completo antes de aceitar. Não há reserva automática, nem preço contratado automaticamente.
- Catálogo e contratos antigos permanecem no fluxo padrão até etapa 05. O bloqueio do polimento médio/alias é aplicado a novos pedidos também no servidor; histórico e funções legadas de leitura preservados. PPF não contratável.
- Rascunhos opcionais separados, com mesma validade e mecanismo de exclusão. Nenhuma migração D1 na etapa 04; testes usam D1 local em Miniflare. Aprovação de UI real/mobile, validação de preço e produto, migrações e ativação do novo catálogo permanecem gates de publicação.

## 13. Etapa 05 — Care versionado
Migração aditiva 0010: snapshot imutável e revisão contratual, metadados dos novos ciclos e identificador de confirmação de pagamento. Congela apenas condições legadas consistentes nos ciclos pagos, confrontadas com orçamento de origem quando existente. Divergências ficam bloqueadas para renovação até conferência humana documentada; saldo e histórico continuam disponíveis. Não altera recibos ou ciclos antigos. Care 2.0 em homologação: P e moto, seleção explícita; crédito Premium substitui uma Essencial nos ciclos pagos 3, 6, 9, 12; pausa não estende ciclo, créditos não acumulam. Renovações usam snapshot, com idempotência de operação e concorrência otimista. Adicionais independentes no portal novo; tratamentos compartilhados exigem orçamento separado. Contratos antigos mantêm fluxo e escopo legado. Antes de publicar, revisar contratos reais, termos comerciais e capacidade; backup/restauração em ambiente isolado. Não executar migração remota nesta etapa.

## 14. Etapa 06 — Rewards, indicações e Passport
Adesão explícita, sem converter cartão legado ativo. 10 pontos = R$ 30; visitas Care pagas e concluídas após adesão contam automaticamente, avulsos exigem confirmação administrativa do pagamento. Pedido vinculado à visita não pontua duas vezes. Resgate em crédito e aplicação em pedido avulso aceito >= R$ 249 (até R$ 30, sem outras campanhas); cancelamento libera saldo, estorno pode gerar saldo negativo/dívida de pontos, sem emissão adicional enquanto negativo. Indicação por código, primeiro serviço avulso aceito >= R$ 249 e pago/concluído, R$ 20 ao indicador e R$ 10 ao indicado como crédito futuro (não desconto antecipado); ambas as adesões confirmadas, sem autoindicação, sem acúmulo no mesmo pedido. Passport por cliente + placa conferida, acesso privado pelo link de pedido concluído ou Care; histórico de avulsos/visitas e ficha técnica manual. Não inclui upload de fotos nesta fase. Migração 0011 apenas aditiva; exportação e exclusão de cliente incluem novos registros. Validar termos, consentimento, política de estorno e privacidade dos links antes da publicação.

Compartilhamento do Passport/Rewards exige autorização explícita por cliente e placa; revogável no painel. Créditos consumidos em pedido em execução/entregue não retornam por mera exclusão; arquivo de consumo é incluído na exportação/exclusão do cliente. Benefício de indicação futuro, não desconto antecipado, é uma decisão conservadora sujeita ao aceite comercial.
