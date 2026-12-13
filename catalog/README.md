# Registry canônico de produtos

O fluxo completo, incluindo CAD, Orca, imagens, pagina e configurador, esta em
`docs/catalog/product-launch-playbook.md`. O contrato compartilhado da interface esta em
`docs/catalog/configurator-contract.md`.

Fonte única de verdade para os produtos do catálogo. Cada produto é um JSON em
`catalog/products/<productId>.json`, descrito por `catalog/product.schema.json`.
Na prática, `npm run product:check` valida atualmente apenas um subconjunto do
schema, além de invariantes entre manifests, dados de slice e o fallback legado;
o schema não deve ser tratado como validação completa executada em runtime.
As categorias (e suas rotas `/configurar/{slug}`) vivem em `catalog/categories.json`.

## Como criar um produto novo

1. Copie um manifesto existente da mesma categoria e ajuste `productId`, nome,
   parâmetros, variantes e composição de SKU. O produto nasce com `"status": "draft"`.
2. O script Grasshopper referenciado em cada variante (`variants[].cad.script`)
   precisa existir — ele é a capacidade de produção. STL/GLB pré-gerado por medida
   **não** é requisito; a peça específica continua sendo gerada manualmente no admin
   (`generationMode: "local_manual"`).
3. Gere os dados de slice das variantes públicas (`npm run export:gh` + fluxo de
   dataset). O gate para ativar é a superfície de preço, não o CAD.
4. Rode `npm run product:check` (ou `npm run product:check -- <productId>`).
   O check falha se um produto `active` tiver variante pública sem amostras de slice.
5. Quando todas as variantes públicas tiverem dados de slice válidos, mude para
   `"status": "active"`.

Fluxo resumido: **draft → slice validado → active**.

Para ver um rascunho no site antes de ativar, gere o build local com
`NEXT_PUBLIC_CATALOG_PREVIEW_DRAFTS=true`. O catálogo e o configurador passam a listar os
produtos `draft` (servidor e cliente leem a mesma variável), e o preço usa o modelo da superfície
quando ela já tem amostras. Nunca ligue a variável em produção. Produtos novos ficam só no
registry: a paridade com o array legado de `lib/configurator-data.js` só é exigida de quem está
nos dois lados.

## O que o `product:check` valida

- Estrutura obrigatória de cada manifesto (subset do schema).
- Unicidade de `productId`, `seo.familySlug`, `skuPrefix` e rota (categoria+formato).
- Parâmetros: chaves únicas, `min ≤ default ≤ max`, `dependsOn` aponta para toggle real.
- SKU: todo parâmetro numérico tem código curto e posição em `parameterOrder`.
- CAD: script `.gh` existe; `sliderOrder`/`sliderTransforms` só referenciam
  parâmetros do produto.
- Preço: `surfaceId` segue `categoria:formato:variante`; variante pública de produto
  `active` precisa de amostras no dataset canônico de slice.
- Paridade com o fallback legado (`lib/configurator-data.js`): durante a retirada
  gradual do fallback, ranges, defaults, steps, prefixo de SKU e prazo precisam bater.

## Variantes

`sem-haste`, `haste` e `com-parafuso` são os mesmos IDs em UI, CAD, dataset, imagens
e auditoria. As variantes `com-parafuso` atuais são públicas e aparecem no
configurador da categoria correspondente. A chave `pescoco` segue como entrada do
toggle que resolve `sem-haste`/`haste` (declarado em `variants[].condition`).

## Restrições de fabricação

O bloco `manufacturing` declara regras cruzadas entre medidas. Elas valem no
configurador, no preço do cliente e no servidor (`lib/product-constraints.js`). Uma
combinação inválida fica sem preço e não entra no carrinho. A mensagem diz qual
medida mudar.

- `tubeInnerSpan`: vão interno mínimo dos tubos (tamanho externo − 2 × parede).
- `screwClearance`: material mínimo ao redor do rebaixo do parafuso.
- `pinPlacement`: pinos com farpa no fundo de um canal, igualmente espaçados no
  comprimento (1 pino no centro; 2 pinos em 1/3 e 2/3). Só vale com o toggle
  `toggleKey` ligado. Uma combinação é inválida quando:
  - `diâmetro + barbExtraMm > largura do tubo − 2 × maxTubeWallMm` (a farpa não cabe
    dentro do tubo);
  - com 2 ou mais pinos, `comprimento / (pinos + 1) < diâmetro + minPinGapMm` (pinos
    perto demais).

  Na Sapata trenó quadrada: farpa +2 mm, parede do tubo até 2 mm e 4 mm entre pinos.
  O amostrador de preço precisa aplicar exatamente as mesmas regras.
