# Guia de navegacao para agentes

Este documento existe para orientar agentes de IA que precisam entender ou alterar o projeto sem depender de documentacao antiga.

Antes de alterar checkout, pagamento, frete, admin ou deploy, leia tambem `docs/ops/agent-runbook.md`. Ele registra decisoes operacionais que nao aparecem diretamente no codigo, incluindo deploy por `main`, historico de conflito remoto sobre checkout externo e validacoes minimas.

## Estrutura principal

- `app/`: rotas do Next.js App Router, metadados e APIs.
- `components/`: componentes de UI, configurador, carrinho, catalogo e paineis administrativos.
- `lib/`: dados do site, regras de catalogo, precificacao, pedidos, pagamentos e integracoes.
- `public/brand/`: logos, imagens de categoria e imagens sociais.
- `Produtos/`: scripts Grasshopper e documentacao do fluxo de exportacao 3MF.
- `docs/`: documentacao atual do projeto.

As pastas `site/` e `pricing-lab/` foram removidas do versionamento nesta reorganizacao. Se aparecerem vazias no filesystem local, nao sao parte ativa do app.

## Rotas publicas

- `/` e `/catalogo`: renderizam o catalogo configuravel com `ProductCatalog`. O `/catalogo` acrescenta o guia `CatalogChooser` (`components/catalog-chooser.jsx`, dados em `lib/catalog-guide.js`): links visiveis, tambem no mobile, para as familias agrupadas por onde a peca encaixa. Novas familias precisam entrar em `catalogGuideGroups` (o teste de `seo-internal-links` cobra). FAQ e `/como-funciona` usam `getFamilyLink`/`getCatalogGuideHref` para links contextuais.
- `/configurar/[categoria]`: abre o configurador de uma categoria de produto. Aceita `?formato=` e as medidas do formato na URL (`?formato=quadrado&tamanhoBaseX=20&tamanhoBaseY=20`), validadas por `parsePrefillValues` em `lib/configurator-prefill.js`; medida invalida e ignorada. Opcoes booleanas entram como `1`/`0` (`pescoco=1`), e `cor` e `quantidade` sao lidas por `parsePrefillOptions`. O botao "Copiar configuracao para enviar" (painel de cor e quantidade) monta esse link com `lib/configurator-share.js` e copia um texto curto com medidas, cor, quantidade e o link. O canonical continua sem query.
- `/carrinho`: exibe itens salvos no carrinho local do navegador.
- `/pedido-confirmado`: mostra o resultado do pedido/pagamento.
- `/demonstracao/[token]`: ativa por cookie o ambiente de testes isolado, sem persistencia operacional.
- `/conta`: area autenticada do cliente com historico, detalhes, pagamento, cadastro, entrega e suporte. O primeiro acesso usa codigo enviado ao e-mail vinculado ao pedido; depois o cliente pode criar uma senha opcional, sem perder o acesso por codigo.
- `/medidas` e `/medidas/[slug]`: paginas de medida popular (metalon 20x20, tubo 7/8, oblongo 16x30...). Dados e precos em `lib/measure-pages.js`, calculados pelo motor do servidor; cada pagina leva ao configurador ja preenchido. Para adicionar uma medida, acrescente uma entrada em `definitions` e rode `node --test test/measure-pages.test.js`.
- `/feeds/google-merchant.xml`: feed do Google Merchant Center gerado de `lib/measure-pages.js` por `lib/merchant-feed.js` (preco fixo por item igual ao da pagina). Imagem principal = foto `product` do formato, sem `g:mpn` (`identifier_exists=no`). O `view_item` do configurador pre-preenchido sai de `lib/configurator-view-item.js` com o mesmo preco e SKU. Ver `docs/ops/merchant-center.md`.
- `/familias/[slug]`: paginas SEO de familias de produto. Exibem a galeria da propria familia no topo e no maximo 3 familias relacionadas (mesma categoria primeiro, via `getRelatedFamilies`).
- `/como-funciona`, `/projeto-especial`, `/faq`: paginas institucionais. `/processo` foi fundida em `/como-funciona#material-tpu` (redirect permanente em `next.config.mjs`).
- `/privacidade`: inventario publico de cookies, armazenamento local e scripts, com acesso ao centro de preferencias.
- `/robots.txt` e `/sitemap.xml`: gerados por `app/robots.js` e `app/sitemap.js`. O sitemap inclui `images` absolutas nas entradas de familia e configurador e nao declara `lastModified` (sem fonte confiavel). O robots bloqueia apenas `/admin`, `/api` e `/demonstracao`; `/carrinho`, `/conta`, `/pedido-confirmado` e `/admin` (via `app/admin/layout.js`) declaram `robots: { index: false, follow: true }` no metadata.

Links internos para SEO: os cards do catalogo, o configurador (formato atual) e o rodape (secao "Produtos", derivada de `families`) apontam para `/familias/[slug]`; o rodape tambem liga `/como-funciona`. `test/seo-internal-links.test.js` garante que todo formato ativo tem pagina de familia e que o sitemap cobre todas.

## Rotas administrativas

- `/admin/pedidos`: lista pedidos, pagamentos, fila de impressao, fila manual de nota fiscal, com automacao Focus NFe pausada e expedicao. A aba "Arquivados" (`?fila=arquivados`) guarda os pedidos retirados das listas.
- `/admin/relatorios`: indicadores basicos de receita, status, pagamentos, origem e pedidos recentes.
- `/admin/operacao`: fila de producao, capacidade, fila manual de nota fiscal, com automacao Focus NFe pausada, expedicao e observacoes internas.
- `/admin`: login operacional. `ADMIN_ACCESS_TOKEN` inicia uma sessao assinada em cookie HttpOnly, valida por 180 dias e renovada com o uso.
- `lib/admin-session.js`: centraliza validacao de token, sessao e links administrativos. Server Actions devem chamar `assertAdminAccess`; as que gravam pedidos tambem chamam `renewAdminSession`. A assinatura da sessao inclui a impressao digital de `ADMIN_ACCESS_TOKEN`: trocar o token ou `ADMIN_SESSION_SECRET` encerra todas as sessoes abertas.

## APIs

- `POST /api/orders`: cria pedido a partir do carrinho usando `buildOrderDraft` e `createOrder`.
- `GET /api/orders/[id]`: consulta pedido.
- `POST/DELETE /api/account/session`: inicia ou encerra a sessao da conta.
- `POST /api/account/password`: cria ou altera a senha depois de autenticacao recente e encerra as sessoes anteriores.
- `DELETE /api/account/sessions`: encerra as outras sessoes da conta, preservando o dispositivo atual.
- `POST /api/cart-recovery`: salva ou converte lead de recuperacao de carrinho. O endpoint recalcula totais no servidor e aplica rate limit em memoria.
- `POST /api/shipping/quote`: calcula frete para o checkout. Usa `SHIPPING_PROVIDER=melhor_envio` quando configurado e fallback manual quando nao houver token/CEP de origem.
- `POST /api/payments/mercado-pago/preference`: cria preferencia de pagamento para pedido pagavel.
- `POST /api/webhooks/mercado-pago`: recebe atualizacoes de pagamento do Mercado Pago.
- `GET/POST /api/admin/outbox/process`: processa lotes dos efeitos pos-pagamento enfileirados.
- `GET/POST /api/admin/outbox`: mostra status/erros e permite retry administrativo de falhas terminais.
- `GET /api/webhooks/mercado-pago`: health check simples do webhook.
- `GET /api/integrations/health`: health check administrativo de banco, Mercado Pago, frete, e-mail, sessoes e nota fiscal. Exige cookie admin ou token administrativo.
- `GET /api/production/v1/work`: pull autenticado de snapshots pagos ainda nao reconhecidos pelo sistema externo.
- `POST /api/production/v1/work/[id]/ack`: acknowledgement idempotente que remove o trabalho de pulls posteriores.
- `POST /api/production/v1/milestones`: registra somente `accepted`, `produced` e `failed` no fulfillment comercial.
- `GET /api/production/v1/health`: estado autenticado do handoff e do roteamento; usa credencial dedicada, nunca a credencial humana do admin.
- `GET/POST /api/admin/print-jobs`: lista ou cria jobs idempotentes de geracao de arquivos. Aceita origens alem do pedido do site e exige acesso administrativo.
- `POST /api/admin/print-jobs/claim`: reserva um job com lease para um worker externo.
- `POST /api/admin/print-jobs/[id]/complete` e `/fail`: registram artefatos ou falhas/retries do worker sem executar CAD no processo web.
- A arquitetura de transicao esta em `docs/ops/production-system-transition.md` e o contrato implementado em `docs/ops/production-system-integration.md`. Ele permanece desativado ate homologacao e corte deliberado; `print_jobs` continua como ponte.
- `lib/transactional-email.js`: concentra envio via Resend para codigo de conta, pedido criado, pagamento aprovado/nao aprovado e pedido enviado. Nao instancie SDK em escopo global.
- `lib/shipment-notification.js` e `lib/shipment-notification-policy.js`: disparam e registram de forma idempotente o e-mail depois que a expedicao `shipped` foi persistida (o reenvio de aviso pendente continua possivel apos `delivered`, mas confirmar entrega nao dispara e-mail); falhas nao revertem o status operacional. Recusas deterministicas do Resend viram `blocked` com codigo seguro (`resend_*`, `send_rejected`, `idempotency_conflict`) e mensagem orientando a correcao; falhas transitorias ficam `failed`.

## Dados de catalogo

O ponto principal e `catalog/products/*.json`, carregado por `lib/product-registry.js`.

O registry e manualmente curado: os manifests sao imports explicitos e ordenados em `lib/product-registry.js`. Ao adicionar produto, atualize o manifest, o registry e o conteudo editorial relacionado; nao existe descoberta automatica de manifests.

- `catalog/categories.json`: metadados e ordem das categorias.
- `productCategories`: projecao serializavel exibida no catalogo e no configurador.
- Cada categoria contem `slug`, `name`, imagem, aplicacoes, cores, acabamentos e `formats`.
- Cada `format` define `slug`, `skuPrefix`, `drawingType`, preco base, prazo base e `parameters`.
- Parametros numericos usam `min`, `max`, `defaultValue`, `unit` e `step`.
- Parametros condicionais usam `dependsOn`.
- Produtos ativos atuais oferecem as cores `Preto`, `Branco`, `Cinza` e `Marrom`; o preto permanece como padrao. Em geral, o acabamento fica vazio ou `nao se aplica`.

Funcoes importantes:

- `getCategoryBySlug` e `getFormat`: resolvem categoria/formato por slug.
- `getInitialValues`: monta valores padrao do configurador.
- `validateConfiguration`: valida limites de medidas.
- `calculatePriceBreakdown`: calcula preco, custo e fonte da precificacao.
- `calculateLeadTime` / `calculateOrderLeadTime`: prazo de producao em dias uteis pela regra de `lib/production-lead-time.js` (piso de 7 dias; acima disso, minutos de impressao por peca x quantidade, somados no pedido, divididos pela capacidade diaria, +1 dia de folga; formato em revisao soma 3). O prazo prometido (producao + transporte) fica em `metadata.deliveryEstimate` do pedido.
- `buildConfigurationSku`: monta SKU a partir do prefixo e medidas.

`lib/configurator-data.js` preserva o motor compartilhado de validacao, SKU, prazo e preco. O array legado permanece temporariamente como fallback e teste de paridade; produtos novos nao devem ser cadastrados nele.

## Familias e conteudo do site

Use `lib/site-data.js` para conteudo editorial e SEO:

- `brand`: nome, descricao, contatos e localidade.
- `navigation`: links do header.
- `families`: paginas de familias em `/familias/[slug]`.

O FAQ publicado vive em `app/faq/page.js` (conteudo local a pagina), nao em `lib/site-data.js`.

Os precos das familias nao sao digitados. `priceFromBrl` ("A partir de" publicado) e o preco de 1 unidade numa medida real de referencia (`familyPriceReferences` em `lib/site-data.js`, rotulo em `priceFromLabel`); `priceMinBrl` e o minimo teorico e `priceToBrl` o teto, ambos de `calculatePublishedPriceRange` com o motor de preco do configurador. Pagina de familia, `components/family-card.jsx` e JSON-LD (`lowPrice`) usam `priceFromBrl`; `Produtos/scripts/audit-pricing-workflow.mjs` confere `priceMinBrl`.

## SEO: dados estruturados e imagens sociais

- `lib/structured-data.js`: builders puros de JSON-LD. `buildOrganizationJsonLd` (OnlineStore com endereco, contato, CNPJ e politica de devolucao de `/trocas`) e `buildWebSiteJsonLd` sao emitidos em `app/page.js`; `buildFamilyProductJsonLd` (Product + AggregateOffer) em `/familias/[slug]`. `components/structured-data.jsx` faz a serializacao segura. O FAQPage fica em `app/faq/page.js`.
- `buildMeasureProductJsonLd` emite Product com Offer de preco unico em `/medidas/[slug]` (elegivel a merchant listings).
- O configurador `/configurar/[categoria]` nao emite Product: a pagina de familia e a landing canonica de cada formato, e a categoria agrupa varios formatos.
- Frete e cotado por CEP, por isso nao ha `shippingDetails`. Ao mudar a politica de `/trocas`, atualize `buildMerchantReturnPolicy`.
- `lib/page-metadata.js`: `buildPageMetadata` aceita `image`; familias usam `getFamilyOgImage` e configuradores `getConfiguratorOgImage`. As imagens (1200 x 630, JPEG leve) ficam em `public/og/` e sao geradas por `node scripts/build-og-images.mjs`, que tambem reescreve `lib/og-image-manifest.js`. Rode o script ao trocar a imagem principal de uma familia/categoria ou ao criar uma; `test/structured-data.test.js` falha se faltar imagem.

### SEO e conteudo editorial

- `docs/seo/keyword-research.md`: pesquisa de palavras-chave, mapeamento termo -> pagina, nomenclatura e termos a evitar. Consulte antes de mudar titles, H1 ou nomes publicos.
- Nome operacional x nome publico: `name` em `catalog/categories.json` e nos manifests vai para carrinho, pedido, e-mail, NF-e e Mercado Pago e nao muda por SEO. Rotulos publicos ficam em `publicName`, `seoTitle`, `description`, `heading` e `lead` da categoria, e em `ui.summaryName` do manifest (resumo do configurador).
- `lib/seo-copy.js`: title e description de home, catalogo, paginas institucionais.
- `lib/family-content.js`: guia unico de cada familia (aplicacoes, como medir, tabelas de medidas, parede do tubo), renderizado por `components/family-guide.jsx`, e o texto publico das familias geradas do manifesto (`manifestFamilyCopy`). As familias editoriais continuam com o texto em `lib/site-data.js`.
- `components/content-blocks.jsx`: paragrafos com links internos, listas e tabelas editoriais sem rolagem horizontal no celular.
- `test/seo-content.test.js`: title ate 60 caracteres com a marca, description ate 155, nomes operacionais preservados e links internos validos.

O total de familias/produtos ativos deve ser derivado dos manifests ativos em `catalog/products/`, e nao hard-coded neste mapa. As paginas editoriais em `lib/site-data.js` continuam sendo responsabilidade manual e precisam ser revisadas quando um manifest novo ou alterado muda a cobertura publica.

## Componentes centrais

- `components/product-catalog.jsx`: lista categorias e formatos, com links para a pagina de familia de cada formato.
- `components/breadcrumbs.jsx`: trilha visivel (Inicio > Catalogo > pagina) que tambem emite JSON-LD `BreadcrumbList`; itens e URLs absolutas montados por `lib/breadcrumbs.js`. Usado em `/familias/[slug]` e `/configurar/[categoria]`.
- `components/product-configurator.jsx`: controla selecao de formato, medidas, cor, quantidade, preco e envio ao carrinho.
- `components/parametric-drawing.jsx`: desenho 2D interativo do produto configurado.
- `components/cart-provider.jsx`: estado do carrinho em `localStorage` com chave `baseforma-cart`.
- `components/cart-page.jsx`: checkout local, cupom, frete estimado e criacao de pedido.
- `components/order-confirmation.jsx`: status do pedido e pagamento.
- `components/pending-boleto.jsx`: link e vencimento do boleto Mercado Pago pendente, usado na confirmacao e na conta.
- `components/cookie-preferences.jsx`: aviso e revisao do consentimento persistido em `baseforma-cookie-consent`.
- `components/analytics-loader.jsx` + `lib/analytics.js` + `lib/analytics-config.js`: Google Analytics 4 opcional (`NEXT_PUBLIC_GA_MEASUREMENT_ID`), carregado so apos consentimento `analytics`, fora de `/admin` e da demonstracao; eventos de e-commerce sem PII. Ver `docs/ops/analytics.md`.
- `components/ads-loader.jsx` + `lib/ads.js` + `lib/ads-config.js` + `lib/gtag-runtime.js`: Google Ads e Meta Pixel opcionais (`NEXT_PUBLIC_GOOGLE_ADS_*`, `NEXT_PUBLIC_META_PIXEL_ID`), carregados so apos consentimento `marketing`; as funcoes `track*` de `lib/analytics.js` repassam os eventos. Ver `docs/ops/ads-tracking.md`.
- `components/campaign-attribution-capture.jsx` + `lib/campaign-attribution.js`: origem da visita (utm_*, referencia e, com `marketing`, cliques de anuncio) enviada no `POST /api/orders` e gravada em `orders.metadata.attribution`.
- A ficha expandida em `/admin/pedidos` mantem os dados parametricos e o JSON para Grasshopper como apoio ao trabalho manual, sem registrar CAD como etapa do pedido.
- `app/admin/orders-workspace.jsx`: ficha unica em todos os filtros; formularios independentes para producao, NF e expedicao. O filtro `atencao` reune revisoes, bloqueios e alertas de pagamento. Jobs de arquivos, dados CAD e ajustes de prioridade ficam recolhidos. A ficha segue a tarefa da vez: na producao, "Itens e medidas" (com "Copiar JSON do pedido") vem antes dos formularios e o card "Proxima acao" traz o botao de um clique (Iniciar producao / Marcar como produzido, `getQuickProductionAction`); em NF e expedicao o formulario da etapa vem primeiro, e a Expedicao mostra destinatario, endereco e frete contratado. "Ajuste manual de status" fica nos recolhidos do rodape, junto de Arquivar.
- `app/admin/admin.css`, `components/admin-top-bar.jsx`, `components/admin-stage-tabs.jsx` e `components/admin-submit-button.jsx`: interface visual isolada da loja, navegacao responsiva e feedback de envio. O resumo de andamento mostra pendencias; "Expedidos" nao presume entrega confirmada.
- `lib/order-archive.js`: arquivamento administrativo. O marcador fica em `orders.metadata.adminArchive` (sem migration) e so tira o pedido das listas e contadores de `/admin/pedidos`; nao cancela pedido, pagamento ou NF, nao muda a conta do cliente nem `/admin/relatorios`. O marcador guarda a situacao do pagamento: se ela mudar depois (boleto pago, reembolso, revisao ou alerta), o pedido volta sozinho as listas. `listOrders({ archive })` filtra pelo marcador e `setOrderArchived` grava sob lock.
- `lib/admin-order-workflow.js`: opcoes manuais de status, elegibilidade por etapa e patches de formulario. O store executa o montador sob lock e verifica o timestamp da secao antes de gravar; estados de integracoes e campos omitidos sao preservados.

## Pedidos e persistencia

O fluxo de pedidos fica em `lib/order-validation.js`, `lib/order-store.js` e `lib/order-status.js`.

`lib/db.js` centraliza pool e transacoes PostgreSQL. Requests nao executam DDL.
O bootstrap esta em `docs/ops/database.sql`; alteracoes usam o runner e os
arquivos versionados descritos em `docs/ops/database-migrations.md`.

`listOrders` e as listas de conta/e-mail carregam itens, pagamentos e revisoes
em tres consultas por lote, alem da consulta principal. O custo nao cresce em
tres queries extras por pedido.

`lib/outbox-store.js` grava e reserva os efeitos pos-pagamento. O webhook
persiste pagamento, transicao do pedido e eventos na mesma transacao. O
processador em `lib/outbox-processor.js` envia e-mail e solicita NF-e depois do
commit.

## Ajustes comerciais

- `lib/commerce-adjustments.js`: aritmetica publica de desconto e frete estimado, sem catalogo de cupons.
- `lib/promotion-policy.js`: modulo exclusivo do servidor com definicoes, validade e elegibilidade de promocoes; usos restritos sao reservados em `promotion_redemptions` durante a mesma transacao do pedido.
- O carrinho usa esse modulo para preview, mas `lib/order-validation.js` recalcula tudo no servidor antes de salvar o pedido.
- Quando frete/desconto alteram o total, `lib/mercado-pago.js` envia uma linha consolidada ao Mercado Pago para manter o valor cobrado igual ao `order.totalBrl`.
- `lib/cart-recovery.js`: recuperacao de carrinho com hash de token, IP hasheado, recalculo server-side dos itens e retencao por `CART_RECOVERY_RETENTION_DAYS`.
- `lib/shipping.js`: adaptador de frete. O provedor real implementado e `melhor_envio`; dimensoes e peso sao derivados dos itens apenas para montar a requisicao efemera de cotacao.

## Operacao e relatorios

- `lib/fulfillment.js`: estados e normalizacao de producao, nota fiscal operacional, expedicao e capacidade.
- `lib/invoice-config.js`: configuracao fiscal (provider, CNPJ, NCM, CFOP, ambiente) compartilhada por admin e health check.
- `lib/focus-nfe.js`: payload fiscal validado, referencia alfanumerica, rateio de desconto e URLs oficiais por ambiente.
- `lib/invoice-provider.js`: registra NF `manual_pending` apos pagamento aprovado enquanto `INVOICE_AUTOMATION_ENABLED` estiver desligado. Emissao, consulta e cancelamento via Focus NFe permanecem implementados para religamento; o adaptador `mercado_pago` segue dormente.
- `scripts/audit-focus-nfe.mjs`: auditoria segura de provider, credenciais e gancho, com verificacao de empresa/certificado quando o token expoe esse endpoint, sem imprimir segredos.
- `lib/order-analytics.js`: agregacoes usadas por `/admin/relatorios`, com dois escopos nomeados: `current` (pedidos criados na janela) e `history` (todos os pedidos carregados, ate 500). `lib/report-window.js` define a janela unica (30 dias-calendario de Brasilia) usada por cartoes, status, movimento diario, "Origem das vendas" e cobertura de atribuicao. Ticket medio = receita paga / pedidos pagos (`averageApprovedTicketBrl`); `averageCreatedOrderBrl` e o valor medio de todos os pedidos criados.
- `lib/campaign-report.js`: "Origem das vendas" (e `buildAttributionCoverage`, so contagens de pedidos pagos com origem, ID GA4 e clique consentido; o ID GA4 mostra elegibilidade, nao evento enviado) em `/admin/relatorios` e CSV de conversoes offline do Google Ads em `GET /api/admin/google-ads-conversions` (sessao admin). Rotina em `docs/marketing/paid-traffic-launch.md`.
- `docs/ops/ecommerce-roadmap.md`: fonte de verdade para prontidao operacional e backlog futuro.
- `docs/ops/print-queue.md`: regra operacional simplificada da fila de impressao.
- `docs/ops/production-system-transition.md`: limite de responsabilidade, fluxo alvo e criterios de corte para o sistema externo de producao.
- `lib/print-job.js` e `lib/print-job-store.js`: contrato, idempotencia, persistencia, lease, artefatos e retries dos jobs de geracao de arquivos.
- `docs/ops/invoice-manual.md`: emissao manual atual, fila "NF a emitir", configuracao fiscal e requisitos para religar a Focus NFe.
- `docs/ops/shipping-integration.md`: ativacao, variaveis e homologacao de frete real.
- Frete real tem adaptador Melhor Envio, mas so deve ser ativado com `SHIPPING_PROVIDER=melhor_envio`, `SHIPPING_ORIGIN_POSTAL_CODE` e `MELHOR_ENVIO_ACCESS_TOKEN`. A automacao fiscal Focus NFe esta pausada. Sem `INVOICE_AUTOMATION_ENABLED=true`, a operacao emite a NF-e no emissor e registra numero, serie e chave no admin.

- Sem `DATABASE_URL`, pedidos sao persistidos em `.local-data/orders.dev.json`.
- O armazenamento JSON e exclusivo de desenvolvimento; producao exige `DATABASE_URL`.
- Com `DATABASE_URL`, `lib/order-store.js` usa tabelas Postgres previamente criadas pelo bootstrap e pelas migrations; requests nao executam DDL.
- O schema SQL tambem esta documentado em `docs/ops/database.sql`.
- Status de pedido e pagamento ficam centralizados em `lib/order-status.js`.
- A conta usa OTP por e-mail e senha opcional. O cookie HttpOnly contem um token opaco aleatorio; somente o hash e persistido em `customer_account_sessions`. Pedidos verificados ficam associados a `customer_accounts`, e a primeira entrada migra os pedidos que ja tinham sido confirmados no fluxo anterior. O acesso temporario pos-checkout continua limitado ao pedido recem-criado.
- `lib/cad-contract.js` resolve o contrato CAD, monta o payload manual exibido no admin e participa da ingestao idempotente de `print_jobs`; o job continua separado dos status e bloqueios comerciais do pedido.

## Pagamento

O Mercado Pago fica isolado em `lib/mercado-pago.js`. `lib/mercado-pago-boleto.js` projeta para o cliente somente URL (HTTPS, hostname exato do Mercado Pago) e vencimento do boleto pendente mais recente; o payload bruto continua no servidor. Fluxo em `docs/ops/boleto-mercado-pago.md`.

- A preferencia usa `NEXT_PUBLIC_SITE_URL` ou `VERCEL_URL` para callbacks.
- `MERCADO_PAGO_ENV=sandbox` usa `sandbox_init_point` quando disponivel; `production` usa `init_point`.
- O webhook valida assinatura quando `MERCADO_PAGO_WEBHOOK_SECRET` esta definido.
- Webhook local aceita payload `type: "local_test"` fora de producao.

## Precificacao

A base de slice e precificacao foi reiniciada em uma unica tabela:

- `Produtos/datasets/slicer_pricing_dataset.csv`: parametros reais do produto, arquivos exportados e dados Orca.
- `Produtos/scripts/gh_export_variations.py`: exporta `.3mf`/`.stl` e cria linhas com parametros do configurador.
- `Produtos/scripts/orca-slice-dataset.mjs`: le essa mesma tabela e preenche `material_grams` e `print_minutes`.
- `Produtos/scripts/audit-pricing-models.mjs`: rejeita configuracoes impossiveis e geometrias incompletas antes que contaminem a precificacao.
- `Produtos/scripts/audit-pricing-coverage.mjs`: mede a cobertura das superficies publicas com leave-one-out IDW-8 e valida em cinco folds o modelo monotono realmente usado pela loja.
- `Produtos/scripts/diagnose-pricing-sweeps.mjs`: percorre todos os sliders publicos usando o motor real de `lib/configurator-data.js`.
- `lib/product-constraints.js`: concentra restricoes cruzadas de fabricacao usadas pelo configurador e pelo pedido.
- `lib/pricing-engine.js`: continua atendendo a validacao administrativa de um STL ja gerado com Orca.

Nao recrie CSV bruto separado do Orca como fonte de preco; ele nao contem medidas das pecas. O site tambem nao deve voltar a usar volume geometrico como fallback comercial.

## Produtos, Grasshopper e 3MF

`Produtos/` guarda os arquivos de produto que alimentam a evolucao do catalogo:

- `Produtos/Scripts-GH/*.gh`: scripts Grasshopper por familia/modelo.
- `Produtos/grasshopper_3mf_export_flow.md`: fluxo documentado para exportar modelos 3MF e alimentar dados de precificacao real.
- `docs/catalog/product-launch-playbook.md`: ponto de entrada para o lancamento completo de um produto.
- `docs/catalog/configurator-contract.md`: limites entre manifesto, configurador compartilhado e adaptadores de geometria.

Ao adicionar uma nova familia ou formato, atualize nesta ordem:

1. Adicione ou revise o script em `Produtos/Scripts-GH/`.
2. Crie ou atualize o manifesto em `catalog/products/` com categoria, formato e parametros.
3. Registre CAD dentro de `variants[].cad` no manifesto (script, versao, sliders, transformacoes e defaults tecnicos). Passo a passo em `docs/catalog/contracts.md`, secao "Como adicionar um produto ao contrato CAD".
4. Se houver pagina SEO, atualize `lib/site-data.js`.
5. Atualize a configuracao de produto dentro de `Produtos/scripts/gh_export_variations.py`.
6. Rode `npm run export:gh`, `npm run slice:dataset`, `npm run pricing:build-data`, `npm run pricing:check` e `npm run pricing:audit`.
7. Valide o configurador, o carrinho e o payload manual no admin (`/admin/pedidos`, secao "Dados para Grasshopper").

## Cuidados ao alterar

- Leia `docs/ops/agent-runbook.md` antes de fazer merge, deploy ou mudancas no fluxo comercial.
- Nao duplique regras de produto em componentes; prefira o manifesto e os motores compartilhados em `lib/`.
- Nao coloque chaves secretas no repositorio; use `.env.local`.
- Preserve slugs existentes quando eles ja forem usados por URLs publicas.
- Depois de alterar produto ou preco, rode `npm run build`.
- Depois de alterar UI, confira desktop e mobile no navegador.
