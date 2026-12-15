# Operação da Baseforma

Referência de 15/12/2026. Este mapa descreve o fluxo esperado. Para diagnosticar uma falha, confira o pedido e os registros do serviço envolvido. O [roadmap](ecommerce-roadmap.md) reúne apenas trabalho futuro.

## Da escolha à entrega

| Etapa | Como funciona | Onde conferir |
| --- | --- | --- |
| Catálogo | O registro carrega os manifestos ativos. Medidas de referência alimentam páginas comerciais e o feed do Google. | [Catálogo](../../catalog/README.md) e [Merchant Center](merchant-center.md) |
| Preço e prazo | As amostras do Orca alimentam o cálculo. O prazo considera o tempo de impressão e a capacidade diária. | [Precificação](../catalog/pricing.md) e [prazo](../../lib/production-lead-time.js) |
| Checkout | O servidor valida CPF/CNPJ, itens, endereço, frete e promoções. A política de cupons e seus limites ficam no código. Carrinhos identificados podem ser recuperados sem disparo automático. | [Validação](../../lib/order-validation.js) e [promoções](../../lib/promotion-policy.js) |
| Frete | Melhor Envio cota o transporte. Quando a consulta falha, o pedido guarda a origem da estimativa manual. | [Cotação e postagem](shipping-integration.md) |
| Pagamento | O pedido existe antes da preferência do Mercado Pago. Webhook e conciliação atualizam o pagamento. Boleto pendente pode ser reaberto quando disponível. | [Boleto](boleto-mercado-pago.md) e [fila pós-pagamento](post-payment-outbox.md) |
| NF-e | Após a aprovação, o agente de IA do T3 emite no Sebrae e registra a nota. A equipe acompanha “NF a emitir” e assume pendências. | [Emissão e contingência](invoice-agent.md) |
| Produção | A equipe acompanha os pedidos no admin. A fila técnica de arquivos é separada do andamento comercial. A integração externa fica desativada por padrão. | [Fila de impressão](print-queue.md) e [transição](production-system-transition.md) |
| Expedição | A equipe compra a etiqueta, posta, registra o rastreio e salva a expedição para avisar o cliente. Confirma a entrega após verificar o recebimento. | [Expedição](shipping-integration.md) |

## Serviços de apoio

- **Dados e publicação** — Postgres no Neon, [migrações versionadas](database-migrations.md) e publicação pela Vercel a partir de `main`. Consulte a [checklist de publicação](deployment-checklist.md).
- **Conta e e-mail** — Resend envia códigos e avisos transacionais. A caixa de atendimento recebe respostas. O cliente pode encerrar sessões em `/conta`.
- **Aquisição** — [Analytics](analytics.md) e [publicidade](ads-tracking.md) dependem das respectivas [preferências de cookies](privacy-cookies.md). Relatórios do admin incluem origem das vendas e exportação de conversões.
- **Histórico** — [decisões de implantação](../archive/implantacao.md) registram mudanças que ainda ajudam a investigar pedidos antigos.
