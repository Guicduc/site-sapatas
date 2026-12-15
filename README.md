# Baseforma

Loja de sapatas e ponteiras de TPU sob medida para mobiliário. O cliente escolhe a família, configura as medidas e compra pelo checkout próprio. O servidor recalcula preço, descontos e frete antes de salvar o pedido e gerar o pagamento no Mercado Pago.

## Desenvolvimento local

Com Node.js e npm, instale as dependências e inicie o Next.js.

```sh
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000). Use [.env.example](.env.example) como referência para configurar apenas os serviços necessários em `.env.local`. Nunca copie credenciais de produção para o repositório. Sem `DATABASE_URL`, o desenvolvimento usa arquivos locais para pedidos e carrinhos. Produção exige Postgres.

Rode `npm test` para verificar as regras e `npm run build` antes de enviar alterações. Para executar a versão compilada, use `npm run start`.

## Onde começar

| Objetivo | Referência |
| --- | --- |
| Entender a loja e o atendimento | [Operação atual](docs/ops/operational-status.md) e [próximas melhorias](docs/ops/ecommerce-roadmap.md) |
| Alterar o site | [Instruções](AGENTS.md), [mapa do código](docs/ai-navigation.md), [produto](PRODUCT.md) e [design](DESIGN.md) |
| Criar ou alterar uma peça | [Lançamento](docs/catalog/product-launch-playbook.md), [manifestos do catálogo](catalog/README.md) e [precificação](docs/catalog/pricing.md) |
| Melhorar descoberta e divulgação | [SEO](docs/seo/strategy.md), [Merchant Center](docs/ops/merchant-center.md) e [campanhas](docs/marketing/paid-traffic-launch.md) |
| Publicar ou investigar uma falha | [Procedimentos para agentes](docs/ops/agent-runbook.md) e [checklist de publicação](docs/ops/deployment-checklist.md) |

## Percursos principais

- **Compra** — `/catalogo` e `/familias/[slug]` ajudam a escolher a peça. `/medidas` reúne exemplos que abrem `/configurar/[categoria]` com as medidas preenchidas. As mesmas ofertas alimentam `/feeds/google-merchant.xml`.
- **Conta** — em `/conta`, e-mail e número do pedido permitem solicitar um código. Depois de confirmar o acesso, o cliente pode cadastrar senha, revogar sessões e acompanhar pagamentos e entregas.
- **Operação** — `/admin/pedidos` reúne pagamento, produção, NF-e e expedição. `/admin/relatorios` apresenta indicadores.
- **Atendimento** — `/como-funciona`, `/faq` e `/projeto-especial` orientam a compra. Consulte também `/termos`, `/trocas` e `/privacidade`.
