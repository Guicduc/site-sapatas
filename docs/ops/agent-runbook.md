# Runbook para agentes

Use este arquivo no inicio de sessoes futuras antes de alterar checkout, pedidos, pagamento, frete, admin ou deploy.

## Fontes de verdade

- Estrutura do projeto: `docs/ai-navigation.md`.
- Estado operacional e backlog: `docs/ops/ecommerce-roadmap.md`.
- Frete real: `docs/ops/shipping-integration.md`.
- Nota fiscal manual e automacao Focus NFe pausada: `docs/ops/invoice-manual.md`.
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
- Nota fiscal: a emissao automatica via Focus NFe esta **pausada temporariamente**. Ela so roda com `INVOICE_PROVIDER=focus_nfe`, `FOCUS_NFE_TOKEN` e `INVOICE_AUTOMATION_ENABLED=true`; sem a flag, o pagamento aprovado registra a NF como `manual_pending` (fila "NF a emitir" em `/admin/pedidos?fila=notafiscal`) e a operacao emite no emissor e registra numero, serie e chave no pedido. Com `INVOICE_AGENT_WEBHOOK_URL`, o mesmo evento avisa um gatilho webhook do T3 que abre uma thread do Codex para emitir a nota no Emissor NF-e Sebrae (best-effort; o pedido segue na fila se o aviso falhar). Fluxo, pausa, gatilho e religamento em `docs/ops/invoice-manual.md`.
- Antes de homologar ou virar o ambiente fiscal, rode `npm run invoice:audit`; o gancho exige `FOCUS_NFE_WEBHOOK_TOKEN` e deve apontar para `/api/webhooks/focus-nfe`.
- O checkout exige CPF/CNPJ do cliente (validado no servidor) porque a NF-e exige documento do destinatario.
- Com a automacao ativa e sem `FOCUS_NFE_TOKEN`, a NF fica `api_pending` e o health check indica a pendencia; registro manual no admin e contingencia.
- O adaptador `INVOICE_PROVIDER=mercado_pago` (endpoint fiscal MP) permanece dormente; o Mercado Pago nao tem API publica de NF-e.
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
9. No modo padrao `inline`, o processador chama Resend e `lib/invoice-provider.js` apos o commit, no mesmo request. `async` exige agenda homologada antes da ativacao. Com a NF-e pausada, o evento fiscal apenas marca a NF como `manual_pending`.

Apos o pagamento aprovado, o fluxo operacional normal e `Aguardando producao` -> `Produzido` -> expedicao. A preparacao CAD e manual e nao cria status, gate ou bloqueio no pedido.

Nunca confie no total enviado pelo navegador. Itens, desconto, frete e total precisam ser recalculados no servidor.

Definicoes de cupons vivem somente em `lib/promotion-policy.js`. `PRIMEIRO15`, `QUINZE15`, `VOLTE5` e o
cupom privado de frete usam CPF/CNPJ pseudonimizado por HMAC e uma reserva atomica
em `promotion_redemptions`; aplique a migration antes do deploy. Configure
`PROMOTION_IDENTITY_SECRET` (com fallback operacional para `ACCOUNT_SESSION_SECRET`).

## Frete

- Ativar frete real exige `SHIPPING_PROVIDER=melhor_envio`, `SHIPPING_ORIGIN_POSTAL_CODE`, `MELHOR_ENVIO_ACCESS_TOKEN` e `MELHOR_ENVIO_USER_AGENT`.
- Use sandbox primeiro: `MELHOR_ENVIO_ENV=sandbox`.
- A cotacao do Melhor Envio usa produtos com dimensoes em cm, peso em kg e valor em reais.
- O peso de envio e calculado apenas no payload efemero da cotacao e nao deve ser exibido nem persistido como estado operacional do pedido.
- A integracao Melhor Envio atual e somente de cotacao; pedidos continuam com postagem manual pela operacao.
- A compra de etiqueta, impressao e rastreio ainda nao estao implementados.
- Para testar fallback manual localmente, deixe `SHIPPING_PROVIDER=manual` e chame `POST /api/shipping/quote`.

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

Para checkout/frete, com dev server ativo:

```powershell
$body = @{
  items = @(@{
    id='test-1'
    categorySlug='sapata-base-lisa'
    formatSlug='redonda'
    values=@{ diametro=28; alturaBase=6; pescoco=$false; alturaPescoco=12; diametroPescoco=8 }
    quantity=4
  })
  shippingAddress = @{ postalCode='01001000'; state='SP'; city='Sao Paulo' }
  couponCode=''
} | ConvertTo-Json -Depth 8
Invoke-RestMethod -Uri http://127.0.0.1:3002/api/shipping/quote -Method Post -ContentType 'application/json' -Body $body
```

Resultado esperado sem credenciais: resposta `200` com `shippingQuote.provider` igual a `manual` ou `source` igual a `manual_fallback`.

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
