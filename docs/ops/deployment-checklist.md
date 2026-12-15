# Publicação e resposta a incidentes

Use as verificações correspondentes à mudança. O [procedimento para agentes](agent-runbook.md) detalha comandos, acesso e integração com `main`.

## Antes de publicar

- Confirme o ambiente, a revisão e o último deploy estável. Confira as variáveis afetadas em [.env.example](../../.env.example) sem expor segredos. Variáveis `NEXT_PUBLIC_*` exigem novo build.
- Rode os testes da área alterada e `npm run build` antes do push. Após merge ou mudança de checkout ou pagamento, faça a busca por checkout externo indicada no [guia do projeto](../../AGENTS.md).
- Se houver [migrações](database-migrations.md), confirme o ponto de restauração, aplique no banco alvo e repita até obter `applied: []` antes de publicar em `main`.
- Confira a publicação da revisão esperada na Vercel e o domínio `https://www.baseforma.com.br`.

## Conferência após a publicação

| Área alterada | Evidência esperada |
| --- | --- |
| Site e catálogo | Abrir uma família e uma medida, conferir preço e configuração preenchida, adicionar ao carrinho. Verificar o [feed](merchant-center.md) quando houver mudança comercial. |
| Serviços | Consultar `GET /api/integrations/health` com acesso administrativo. Conferir Postgres, sessões, pagamento, frete e envio de e-mail. A saúde da API fiscal antiga não comprova a execução do agente. |
| Frete | Conferir valor, prazo e origem no checkout e no pedido. Testar a contingência em ambiente controlado conforme o [guia de frete](shipping-integration.md). |
| Pagamento | Testar em sandbox isolado de emissões reais. Conferir pedido local antes da preferência, assinatura, atualização por webhook, histórico, conta e [eventos pós-pagamento](post-payment-outbox.md). A demonstração não exercita integrações. |
| Conta e e-mail | Conferir código de acesso e sessão. Verificar no Resend o aceite e a entrega separadamente. |
| Operação | Conferir no admin o pagamento, a produção, o [registro fiscal](invoice-agent.md) e a expedição. Verificar o envio de avisos em pedidos apropriados, sem marcar postagem fictícia. |

## Diagnóstico e recuperação

1. Registre horário, revisão, sintoma e identificador do pedido sem expor dados pessoais. Se houver risco de nova cobrança ou perda de pedidos, interrompa os testes e contenha o fluxo afetado.
2. Compare os logs da Vercel com o histórico do pedido e o painel do serviço.
   - **Pagamento** — confira a cobrança existente antes de repetir. Compare a URL cadastrada no Mercado Pago com `https://www.baseforma.com.br/api/webhooks/mercado-pago` e confira `MERCADO_PAGO_WEBHOOK_SECRET`. O teste de disponibilidade por GET não valida o recebimento de um pagamento.
   - **Frete** — confira `source`. Se a falha persistir, o modo `SHIPPING_PROVIDER=manual` permite contingência após nova publicação e conferência da tabela.
   - **E-mail** — o domínio verificado é `baseforma.com.br`. Use `conta@baseforma.com.br` para acesso e `pedidos@baseforma.com.br` para avisos, com respostas para `atendimento@baseforma.com.br`. O prefixo DNS `send` atende SPF e Return-Path. Confira o aceite anterior antes de reenviar.
   - **NF-e** — acompanhe a fila e siga a [contingência fiscal](invoice-agent.md) para evitar duplicidade.
   - **Banco** — se não for possível persistir pedidos, interrompa o checkout e preserve os logs. Produção exige Postgres.
3. Se o deploy causou a falha, restaure a versão estável na Vercel ou reverta o commit pela `main`. Verifique compatibilidade com as migrações já aplicadas. Reverter a aplicação preserva o banco e os efeitos externos.
4. Repita as verificações afetadas e concilie pedidos, cobranças, notas e avisos pendentes antes de retomar a operação.
