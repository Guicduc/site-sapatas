# Frete, expedição e entrega

## Cotação no checkout

O checkout chama `POST /api/shipping/quote`. O servidor consulta o Melhor Envio em `POST /api/v2/me/shipment/calculate` e recalcula o frete antes de salvar o pedido. O valor enviado pelo navegador não determina a cobrança.

O pedido guarda serviço escolhido, alternativas, origem, destino e valor segurado quando disponíveis. Peso e dimensões são usados apenas na consulta. A postagem é manual (`fulfillmentMode: "manual_posting"`). O cliente vê em `/conta` o rastreio registrado pela equipe.

## Como identificar a origem da cotação

Confira `metadata.commerce.shipping.source` no pedido. A [amostra de cotações em produção](merchant-center.md) registra tanto consultas ao Melhor Envio quanto estimativas de contingência.

- `melhor_envio` indica cotação do provedor. Não aplique o limite de frete grátis da tabela manual.
- `manual_fallback` indica uso da tabela por falta de configuração ou falha na consulta. Confira também `status`.
- `manual` indica seleção explícita da tabela, inclusive no desenvolvimento local.

A [regra comercial](../../lib/commerce-adjustments.js) define valores, prazos por UF e limite de gratuidade da tabela. Ao alterar essa regra, confira as estimativas do Merchant Center.

## Postagem e aviso ao cliente

Em `/admin/pedidos`, confira embalagem, endereço, serviço e registro da NF-e. Compre e imprima a etiqueta externamente. Após a postagem, informe transportadora e rastreio quando disponíveis.

Selecione “Expedido” e clique em “Salvar expedição” após a postagem real. A ação registra a saída e tenta enviar o e-mail “Pedido enviado” pelo Resend. Salvar produção ou NF-e não dispara o aviso. O e-mail inclui transportadora, serviço e rastreio quando disponíveis e informa quando não há código.

Uma falha de envio preserva a expedição. Confira `metadata.fulfillment.shipment.notification` no pedido. O admin mostra o motivo sem expor o destinatário nos logs. Falhas transitórias ficam em `failed`. Configuração ausente, dados recusados ou conflito de idempotência geram `blocked`. Após corrigir a causa, salve a expedição outra vez. O campo `sentAt` e a chave `order-shipped-{orderId}` protegem contra duplicidades.

### Recusa do e-mail pelo Resend

Para conferir o domínio e os remetentes do Resend, consulte o [diagnóstico de e-mail](deployment-checklist.md).

Um pedido salvo como expedido pode ter o aviso recusado pelo provedor. Isso nao desfaz a postagem. O admin distingue falha transitoria, que permite nova tentativa, de bloqueio que exige correcao primeiro. O resultado `sent` confirma aceite pelo Resend; nao comprova entrega na caixa do cliente.

- `resend_domain_not_verified`: conferir no Resend a verificacao do dominio usado em `TRANSACTIONAL_EMAIL_FROM`, com fallback para `ACCOUNT_EMAIL_FROM`. O dominio raiz e um subdominio como `send.baseforma.com.br` precisam corresponder ao dominio autorizado; ter uma caixa no Google Workspace nao autoriza esse remetente no Resend.
- `resend_testing_restricted`: o provedor permite apenas destinatarios de teste. Verificar um dominio no Resend e usar um remetente desse dominio para envio a clientes.
- `resend_forbidden` (HTTP 403): conferir dominio, restricoes de teste e permissoes da chave no painel do Resend. Uma resposta sem mensagem reconhecida nao permite afirmar qual dessas configuracoes esta errada.
- `resend_unauthorized`: conferir a credencial `RESEND_API_KEY`.
- `resend_validation_failed`: conferir remetente e endereco do cliente.
- `send_rejected`: recusa generica, inclusive em registros antigos. Conferir a configuracao e o registro do provedor antes de repetir.
- `idempotency_conflict`: o Resend ja recebeu conteudo diferente com a mesma chave. Conferir o registro antes de reenviar; a primeira tentativa pode ter sido aceita. Nao trocar automaticamente a chave para contornar a protecao contra duplicidade.

Depois de corrigir a configuracao, publicar o ambiente atualizado se necessario e salvar a expedicao novamente. O reenvio de aviso pendente tambem funciona depois da confirmacao manual de entrega; notificacoes ja aceitas continuam protegidas por `sentAt` e pela chave de idempotencia. A resposta original do provedor pode conter enderecos de e-mail: somente motivos conhecidos sao convertidos em codigos, sem persistir ou registrar o texto livre.

## Confirmacao manual de entrega

Na aba "Expedidos", abra o pedido e use "Confirmar entrega" na secao "Expedicao" somente depois de verificar o recebimento pelo cliente. A acao exige pedido pago e ja expedido, sem cancelamento, reembolso ou revisao pendente. O servidor registra `shipment.status: "delivered"`, a data de confirmacao em `deliveredAt` e um evento `admin_delivery_confirmed` no historico, preservando rastreio, NF e notificacao. Formularios desatualizados sao rejeitados.

Sem pendencias, o admin mostra "Pedido concluido · entregue". Pendencias fiscais ou de notificacao continuam visiveis mesmo depois da entrega. A confirmacao nao envia e-mail; se houver um aviso de expedicao pendente, "Salvar expedicao" continua permitindo a tentativa de envio. A entrega nao e confirmada automaticamente pelo Melhor Envio.

## Bloqueio para evento automatico do Melhor Envio

A API atualmente integrada e apenas `/me/shipment/calculate`; ela retorna cotacao, nao uma etiqueta comprada nem confirmacao de postagem. Por isso, esta entrega nao inventa um webhook ou status do Melhor Envio: o evento confiavel continua sendo a confirmacao manual `shipped` feita pela operacao depois da postagem real.

Quando compra de etiqueta e webhook de rastreio forem implementados, o mesmo disparador deve ser chamado apenas apos persistir um evento autenticado que comprove a postagem. Criacao/pagamento/impressao de etiqueta, por si sos, nao devem marcar o pedido como enviado.

## Variaveis necessarias

- `SHIPPING_PROVIDER=melhor_envio`
- `SHIPPING_ORIGIN_POSTAL_CODE`: CEP de postagem/remetente.
- `MELHOR_ENVIO_ENV=sandbox` ou `production`.
- `MELHOR_ENVIO_ACCESS_TOKEN`: token de acesso da conta Melhor Envio.
- `MELHOR_ENVIO_USER_AGENT`: nome da aplicacao e e-mail tecnico.
- `MELHOR_ENVIO_SERVICE_IDS`: IDs de servico permitidos, separados por virgula, se quiser restringir a cotacao.
- `MELHOR_ENVIO_PREFERRED_SERVICE_IDS`: IDs preferidos para escolha automatica, separados por virgula.

## Parametros de embalagem

Como os produtos sao parametricos, o codigo transforma as medidas da peca em dados de envio:

- dimensoes enviadas em centimetros;
- peso enviado em quilogramas;
- peso por unidade vem de `priceBreakdown.materialGrams`;
- valor segurado vem do preco unitario recalculado no servidor;
- `SHIPPING_PACKAGING_WEIGHT_GRAMS` adiciona peso de embalagem por unidade;
- `SHIPPING_PRODUCT_PADDING_CM` adiciona folga dimensional;
- `SHIPPING_MIN_PRODUCT_DIMENSION_CM` e `SHIPPING_MIN_PRODUCT_WEIGHT_KG` impedem valores zerados ou pequenos demais.

Esses valores sao usados apenas durante a chamada de cotacao. O resumo comercial salvo no pedido nao inclui peso, pacotes ou dimensoes retornadas pelo provedor.

## Validar alterações na cotação

1. Use um ambiente isolado com `MELHOR_ENVIO_ENV=sandbox`.
2. Confira o token do ambiente de testes.
3. Definir CEP de origem real.
4. Testar carrinhos com pecas pequenas, medias, grandes e multiplos itens.
5. Comparar preco e prazo exibidos no site com a cotacao do painel Melhor Envio.
6. Ajustar folga e peso de embalagem.
7. Definir servicos permitidos e preferidos.
8. Ao publicar, confira o ambiente de produção e compare uma cotação com o painel. A postagem continua manual.
