# Runbook para agentes

Use este arquivo no inicio de sessoes futuras antes de alterar checkout, pedidos, pagamento, frete, admin ou deploy.

## Fontes de verdade

- Estrutura do projeto: `docs/ai-navigation.md`.
- [Operação](operational-status.md) e [publicação e recuperação](deployment-checklist.md).
- Frete real: `docs/ops/shipping-integration.md`.
- [Emissão de NF-e pelo T3](invoice-agent.md).
- Banco de dados: `docs/ops/database.sql`.
- Migrations e ordem de deploy: `docs/ops/database-migrations.md`.
- Fila pos-pagamento: `docs/ops/post-payment-outbox.md`.
- Integracao de producao: `docs/ops/production-system-integration.md`.
- Variaveis de ambiente: `.env.example`.
- Contexto de produto/design para UI: `PRODUCT.md`.
- Privacidade, cookies e regra para novos scripts: `docs/ops/privacy-cookies.md`.

## Decisoes fixas

- Nao adicione outro checkout/plataforma externa sem pedido explicito do usuario.
- O pagamento ativo e Mercado Pago.
- O checkout proprio do site deve continuar criando pedido local antes de gerar pagamento.
- Frete real usa o adaptador Melhor Envio em `lib/shipping.js`; sem credenciais, o site deve continuar com fallback manual.
- O agente do T3 emite no Sebrae. Mantenha `INVOICE_AUTOMATION_ENABLED=false` e proteja `INVOICE_AGENT_WEBHOOK_URL`. A integração Focus NFe foi descontinuada.
- O checkout exige CPF/CNPJ do cliente (validado no servidor) porque a NF-e exige documento do destinatario.
- O admin usa `/admin` para criar sessao assinada por cookie HttpOnly; Server Actions administrativas devem validar acesso com `assertAdminAccess`. A sessao dura 180 dias e se renova com o uso; para encerrar todas de uma vez (aparelho perdido, troca de operador), troque `ADMIN_ACCESS_TOKEN` ou `ADMIN_SESSION_SECRET`.
- Cada pedido do admin tem a secao "Ajuste manual de status" (`buildAdminStatusOverride` em `lib/admin-order-workflow.js` + `applyOrderStatusOverride` em `lib/order-store.js`): altera livremente status do pedido, pagamento, producao, NF e expedicao, e pode marcar a revisao de pagamento como resolvida. Exige motivo, grava o historico em `metadata.statusOverrides` e so muda estado: nao envia e-mail, nao emite/cancela NF-e e nao altera o pagamento no Mercado Pago. Mudanca de producao continua respeitando `production_work_routes`.
- Arquivar um pedido no admin (`lib/order-archive.js`) e so organizacao de lista: nao cancela pedido, pagamento ou NF e nao deve ser usado como status operacional.
- A API externa de producao usa somente `PRODUCTION_SYSTEM_TOKEN`; nunca aceite o token/cookie humano do admin nessa fronteira.
- `print_jobs` permanece ativo ate auditoria, migracao e corte. Preserve `production_work_routes` para nao duplicar o mesmo pedido entre a ponte e o sistema externo.

Se algum branch, PR ou merge trouxer outro checkout/plataforma externa, remova antes de publicar. Tambem remova variaveis de loja externa, rotas alternativas de pagamento, webhooks de plataforma de loja, bibliotecas dedicadas a esse provedor e textos que tratem esse caminho como futuro.

## Fluxo de checkout

1. `components/cart-page.jsx` mostra carrinho, endereco, cupom, frete e cria pedido.
2. `POST /api/shipping/quote` consulta frete para preview no checkout.
3. `POST /api/orders` chama `buildOrderDraft`.
4. `lib/order-validation.js` recalcula itens, cupom e frete no servidor antes de salvar.
5. `lib/order-store.js` persiste pedido e pagamentos.
6. `POST /api/payments/mercado-pago/preference` cria a preferencia Mercado Pago.
7. `POST /api/webhooks/mercado-pago` atualiza status de pagamento e pedido.
8. A mesma transacao enfileira e-mail e NF-e em `post_payment_outbox`.
9. Em `inline`, o processador envia e-mail e trata o evento fiscal após o commit, na mesma requisição. `async` exige agenda validada. Ao registrar `manual_pending`, o site avisa o agente. Confirme a nota pelo registro no pedido.

Apos o pagamento aprovado, o fluxo operacional normal e `Aguardando producao` -> `Produzido` -> expedicao. A preparacao CAD e manual e nao cria status, gate ou bloqueio no pedido.

Nunca confie no total enviado pelo navegador. Itens, desconto, frete e total precisam ser recalculados no servidor.

Definicoes de cupons vivem somente em `lib/promotion-policy.js`. `PRIMEIRO15`, `QUINZE15`, `VOLTE5` e o
cupom privado de frete usam CPF/CNPJ pseudonimizado por HMAC e uma reserva atomica
em `promotion_redemptions`; aplique a migration antes do deploy. Configure
`PROMOTION_IDENTITY_SECRET` (com fallback operacional para `ACCOUNT_SESSION_SECRET`).

## Frete

- Ativar frete real exige `SHIPPING_PROVIDER=melhor_envio`, `SHIPPING_ORIGIN_POSTAL_CODE`, `MELHOR_ENVIO_ACCESS_TOKEN` e `MELHOR_ENVIO_USER_AGENT`.
- Para testar alterações, use `MELHOR_ENVIO_ENV=sandbox` em ambiente isolado.
- A cotacao do Melhor Envio usa produtos com dimensoes em cm, peso em kg e valor em reais.
- O peso de envio e calculado apenas no payload efemero da cotacao e nao deve ser exibido nem persistido como estado operacional do pedido.
- O Melhor Envio cota o frete. A equipe faz a postagem manualmente.
- A equipe compra e imprime etiquetas externamente e informa o rastreio no admin. A conta exibe o código salvo.
- Teste `POST /api/shipping/quote` com `SHIPPING_PROVIDER=manual` para a tabela local e com `melhor_envio` sem token para a contingência.

## Deploy

- O remoto Git e `origin` em `https://github.com/Guicduc/site-sapatas`.
- A branch de publicacao e `main`.
- `vercel.json` habilita deploy apenas para `main`:
  - `main`: `true`
  - `*`: `false`
- O Vercel CLI pode nao estar instalado no ambiente local. Nesse caso, o deploy deve ser disparado por commit e push para `origin/main`.
- Com o CLI instalado, confirme a sessao com `vercel whoami` e o destino com `vercel project inspect site-sapatas --scope guicducs-projects --non-interactive`. Se a credencial estiver ausente ou invalida, renove pelo fluxo oficial de `vercel login`; nao altere a protecao do projeto. Variaveis de producao do tipo Secret nao sao devolvidas por `env pull`: execute tarefas que precisam delas no ambiente protegido da Vercel, sem imprimir valores nem criar rotas administrativas temporarias.
- Antes de pushar, rode `npm run build`.
- Quando houver migration nova, rode `npm run db:migrate` no banco alvo antes do push para `main`.
- Se `git push origin main` for recusado por remoto adiantado, use:
  1. `git fetch origin main`
  2. inspecione `git log --oneline --decorate --graph --max-count=8 --all`
  3. integre o remoto sem reintroduzir checkout externo
  4. rode `npm run build`
  5. faça push novamente

Nao use `git reset --hard` para resolver divergencia remota. Preserve mudancas locais e resolva conflitos arquivo a arquivo.

## Demonstracao para testadores

- O link `/demonstracao/[token]` ativa uma sessao isolada quando o token coincide com `DEMO_ACCESS_TOKEN`.
- Pedidos de demonstracao sao recalculados no servidor, mas ficam apenas no `localStorage` do navegador do testador.
- O modo nao grava pedidos ou leads, nao chama o Mercado Pago, nao envia e-mails e nao aciona nota fiscal ou producao.
- A faixa amarela identifica a sessao; `/conta` mostra somente os pedidos simulados daquele dispositivo.
- Nunca use esse modo para liberar as rotas administrativas reais.

## Validacao minima

Rode sempre:

```bash
npm run build
```

Para mudanças de frete, rode `node --test test/shipping-dimensions.test.js` e confira a [origem da cotação](shipping-integration.md) no carrinho de teste. Antes de publicar, siga a [checklist](deployment-checklist.md) para os serviços afetados.

## Arquivos sensiveis por area

- Checkout: `components/cart-page.jsx`, `lib/order-validation.js`, `app/api/orders/route.js`.
- Pagamento: `lib/mercado-pago.js`, `app/api/payments/mercado-pago/preference/route.js`, `app/api/webhooks/mercado-pago/route.js`, `lib/order-store.js`.
- Frete: `lib/shipping.js`, `app/api/shipping/quote/route.js`, `lib/commerce-adjustments.js`.
- Conta do cliente: `app/conta/page.js`, `components/account-dashboard.jsx`, `lib/account-session.js`, `lib/account-auth.js`, `lib/password-policy.js`, `lib/account-view.js`.
- Admin: `app/admin/*`, `components/admin-*`, `lib/admin-session.js`, `lib/fulfillment.js`, `lib/order-analytics.js`.
- Banco: `lib/order-store.js`, `docs/ops/database.sql`.

## Cuidados de merge

- `origin/main` ja recebeu historico externo que tentou migrar o checkout para uma plataforma de loja externa. Essa direcao esta cancelada.
- Ao aceitar arquivos remotos de catalogo, imagens ou precificacao, confira se eles nao alteram o checkout/pagamento para outro provedor.
- Depois de qualquer merge, rode:

```bash
rg -n "DRAFT_ORDER|draft-order|STORE_DOMAIN|SHOP_|draftOrder|invoiceUrl" .env.example app lib components package.json
```

Nao deve haver rota de pagamento alternativa nem variaveis de plataforma externa, exceto as explicitamente documentadas para Mercado Pago e Melhor Envio.
