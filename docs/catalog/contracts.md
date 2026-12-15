# Contratos do catálogo e dos pedidos

Use o [guia de lançamento](product-launch-playbook.md) para cadastrar uma família. Este documento descreve o que cada etapa recebe e entrega.

## Produto e configuração

- [Categorias](../../catalog/categories.json) definem rotas e agrupamentos. Cada [manifesto](../../catalog/products/) declara o produto, o formato, a família pública, as medidas, as regras de fabricação, as imagens e as variantes. O [registro](../../lib/product-registry.js) importa os manifestos explicitamente e filtra os rascunhos.
- `parameters` define as medidas e dependências. A condição em `variants[].condition` seleciona a variante. As chaves precisam coincidir entre SKU, valores salvos, CAD e precificação. Veja o [contrato de interface](configurator-contract.md).
- As peças são vendidas por unidade. Leia `colors`, `finishes` e `leadTimeBaseDays` do produto. Se `finishes` estiver vazio, não ofereça acabamento. O [prazo de produção](../../lib/production-lead-time.js) considera o tempo de impressão do pedido inteiro e a capacidade diária.

## Pedido e pagamento

O [servidor](../../lib/order-validation.js) recebe os seguintes dados no checkout.

- `customer` com `name`, `contact`, `email` e `document` (CPF ou CNPJ obrigatório).
- `shippingAddress` com `postalCode`, `street`, `number`, `complement`, `district`, `city` e `state`.
- `items` com `categorySlug`, `formatSlug`, `values`, cor, acabamento quando aplicável e quantidade. O servidor resolve o SKU e recalcula [preço](pricing.md) e prazo.

Erros de cadastro, endereço ou cupom impedem a criação do pedido. Problemas técnicos nos itens podem gerar `needs_technical_review`. O pedido guarda o endereço em `metadata.shippingAddress`, frete e descontos em `metadata.commerce` e a previsão em `metadata.deliveryEstimate`. A preferência do Mercado Pago só é criada depois de salvar o pedido local apto a pagamento.

O fluxo `source: "special_request"` recebe um briefing em `specialRequest`. Ele gera uma revisão técnica sem itens e com total zero. O CPF/CNPJ é opcional nessa etapa.

## Dados para Grasshopper

Em `/admin/pedidos`, o [contrato CAD](../../lib/cad-contract.js) resolve a variante de cada item salvo e monta o JSON sob demanda. Na sincronização de pedidos pagos, o job guarda uma cópia imutável desse contrato em [print_jobs](../ops/print-queue.md). A preparação CAD não adiciona etapa de aprovação ao pedido.

- `configurationParameters` preserva as medidas do cliente em milímetros. `parameters` contém os valores finais dos sliders após aplicar `parameterTransforms`.
- Exemplo de tubo redondo em `tube-round-gh-v2`. Uma medida externa de 28 mm permanece 28 no pedido. O slider `diametroBase` recebe 38 mm devido ao acréscimo de 10 mm da flange, também usado na geração das amostras.
- `sourceGh` identifica o script. `technicalDefaults` guarda folgas, chanfros e tolerâncias. `outputs` define os nomes do STL e da prévia GLB opcional.

## Como adicionar um produto ao contrato CAD

1. Coloque o arquivo Grasshopper em `Produtos/Scripts-GH/` e confira os sliders no [exportador](../../Produtos/scripts/gh_export_variations.py).
2. Declare `variants[].cad` com `modelVersion`, `script`, `sliderOrder`, `sliderTransforms` quando necessário e `technicalDefaults`. A condição de seleção pertence à variante, fora de `cad`.
3. Confira o JSON de um pedido local para cada variante. Uma chave ausente em `item.values` pode virar zero silenciosamente. Compare os valores com os sliders reais e com os usados para fatiar a peça.
4. Mantenha os novos modelos nos manifestos. O mapa antigo `CAD_MODELS` cobre casos legados. A existência de um payload genérico para formatos sem contrato não valida um produto novo.
