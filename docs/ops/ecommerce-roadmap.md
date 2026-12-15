# Próximas melhorias do e-commerce

Consulte a [operação atual](operational-status.md) para saber o que já funciona. A ordem abaixo é uma proposta de prioridade, sem datas de entrega.

## Operação e confiabilidade

- Criar acessos administrativos individuais, papéis e histórico de alterações por operador.
- Cobrir com testes de ponta a ponta a compra, a confirmação do pagamento, a conta do cliente e o acompanhamento no admin. Confirmar disponibilidade e liquidação do [boleto](boleto-mercado-pago.md) na conta vendedora antes de anunciá-lo.
- Alertar sobre divergências de pagamento, falhas de e-mail e pedidos parados nas filas de produção e NF-e.
- Definir retenção e procedimento de exclusão ou anonimização dos dados de clientes, preservando as obrigações fiscais.

## Integrações

- Automatizar compra e impressão de etiquetas e atualização do rastreio. [Confirmar a postagem](shipping-integration.md) antes de disparar o aviso ao cliente.
- Homologar o [sistema externo de produção](production-system-integration.md), auditar trabalhos ativos e executar a [transição](production-system-transition.md) sem duplicar pedidos.
- Avaliar armazenamento próprio de XML e DANFE e acompanhamento de correções fiscais com o emissor em uso.

## Conforme demanda

- Avaliar regras adicionais de campanha, limites de uso e validade de cupons.
- Automatizar a recuperação de carrinhos após definir consentimento, texto e frequência.
- Avaliar envio de conversões pelo servidor para Google Ads, GA4 e Meta com consentimento e prevenção de duplicidade.
- Avaliar controle de insumos e capacidade por máquina. Se houver novos canais de venda, planejar a sincronização com o checkout próprio.
