# Como o site calcula o preço

A Baseforma vende por unidade. O servidor recalcula cada item antes de criar o pedido. O preço exibido na página de uma medida deve coincidir com o valor da mesma configuração no carrinho, antes de descontos e frete.

## Da peça ao preço unitário

1. A variante do [manifesto](../../catalog/products/) identifica o conjunto de amostras por `pricing.surfaceId` e as dimensões relevantes por `pricing.parameterKeys`. Alguns parâmetros alteram o SKU e o desenho sem mudar o preço. É o caso do diâmetro do parafuso nas bases com furo.
2. O [fluxo Grasshopper e Orca](../../Produtos/grasshopper_3mf_export_flow.md) registra material em gramas e tempo em minutos no CSV canônico. A partir desses dados, `npm run pricing:build-data` gera [amostras e modelos](../../lib/slicer-pricing-data.js). Sem cobertura de fatiamento ou com medidas incompatíveis, a compra direta fica indisponível. Não estimar por volume geométrico.
3. O [cálculo de custo](../../lib/pricing-cost.js) soma material, energia, manutenção e desgaste da impressora. O fator de perda incide sobre material, energia e desgaste. A manutenção usa o custo anual dividido pelas horas de operação anuais. As premissas numéricas ficam em `pricingCostAssumptions`.
4. Em [calculatePriceBreakdown](../../lib/configurator-data.js), `orcaDirectUnitCostBrl` registra o custo calculado a partir de gramas e minutos. Se a superfície tem modelo, o custo comercial `directUnitCostBrl` vem do modelo monotônico, mesmo numa medida amostrada. Sem modelo, o motor usa o custo direto quando há cobertura.
5. O motor aplica o multiplicador da variante ou o padrão do formato, arredonda para cima no incremento comercial e respeita o piso unitário. A quantidade multiplica o preço unitário. A taxa de canal é calculada sobre o total e não é uma cobrança adicional ao cliente.

## Qual preço publicar

- **Referência da família** (`priceFromBrl`). Uma unidade na medida definida em [familyPriceReferences](../../lib/site-data.js). Para conferir, abra a página dessa medida, entre no configurador sem mudar opções e compare os preços.
- **Mínimo da faixa** (`priceMinBrl`). Limite inferior calculado entre as configurações vendáveis. Pode corresponder a uma peça muito menor que a referência comercial.
- **Oferta por medida**. Cada [medida cadastrada](../../lib/measure-pages.js) tem SKU e preço próprios. A página, os dados estruturados e o [feed do Merchant Center](../ops/merchant-center.md) precisam concordar para a mesma configuração.

## Como conferir

Após mudar dados ou premissas de custo, regenere os dados pelo fluxo de fatiamento e execute as verificações de preço descritas nele. Depois rode `node --test test/measure-pages.test.js test/structured-data.test.js`. Confira a configuração padrão e os extremos fabricáveis de cada variante afetada.

O histórico de concorrentes é pesquisa comercial. Ele não alimenta o motor. O fatiamento posterior de uma peça para produção também não altera o preço já cobrado.
